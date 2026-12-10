-- Phase 1B-D Migration 4: Public read views, SECURITY DEFINER write RPCs,
-- atomic temporary CREATE ownership transfer, and final least-privilege grants.

-- 1. Public View: public.public_pledge_wall (7 approved columns)
--    Primary controls: rf_view_reader (NOLOGIN, NOBYPASSRLS), base-table RLS,
--    column-level grants, narrow projection, and zero anon/authenticated grants
--    on public.pledges. security_barrier = true is defense-in-depth only.
CREATE OR REPLACE VIEW public.public_pledge_wall
WITH (security_barrier = true, security_invoker = false) AS
SELECT
  p.serial_number,
  COALESCE(p.display_label, 'ফজরের পথিক') AS public_label,
  p.participant_group,
  p.district_code,
  p.upazila_code,
  p.start_date,
  p.created_at
FROM public.pledges AS p
WHERE p.participant_group <> 'child_with_guardian'::public.participant_group
  AND p.is_public_wall_visible = true
  AND p.moderation_status = 'visible'::public.moderation_status
  AND p.removed_at IS NULL;

-- 2. Public View: public.public_district_daily_stats (7 columns; updated_at omitted)
--    updated_at is intentionally excluded to prevent activity-timing inference
--    even when counts 1..4 are suppressed to NULL.
CREATE OR REPLACE VIEW public.public_district_daily_stats
WITH (security_barrier = true, security_invoker = false) AS
WITH cfg AS (
  SELECT COALESCE(
    (
      SELECT pt.min_public_count
      FROM app_private.privacy_thresholds AS pt
      WHERE pt.setting_key = 'district_daily_stats_min_count'
    ),
    5
  ) AS min_count
)
SELECT
  s.prayer_date,
  s.district_code,
  s.upazila_code,
  CASE
    WHEN s.self_reported_count = 0 THEN 0
    WHEN s.self_reported_count >= cfg.min_count THEN s.self_reported_count
    ELSE NULL
  END AS self_reported_display_count,
  (s.self_reported_count > 0 AND s.self_reported_count < cfg.min_count)
    AS self_reported_suppressed,
  CASE
    WHEN s.verified_mosque_count = 0 THEN 0
    WHEN s.verified_mosque_count >= cfg.min_count THEN s.verified_mosque_count
    ELSE NULL
  END AS verified_mosque_display_count,
  (s.verified_mosque_count > 0 AND s.verified_mosque_count < cfg.min_count)
    AS verified_mosque_suppressed
FROM public.district_daily_stats AS s
CROSS JOIN cfg;

-- 3. Public View: public.public_mosques (9 minimum public columns)
CREATE OR REPLACE VIEW public.public_mosques
WITH (security_barrier = true, security_invoker = false) AS
SELECT
  m.id,
  m.slug,
  m.name_bn,
  m.name_en,
  m.district_code,
  m.upazila_code,
  m.area_label_bn,
  m.verification_status,
  m.verified_at
FROM public.mosques AS m
WHERE m.is_active = true;

-- 4. RPC: public.submit_public_pledge
--    Exact signature and return contract matching src/types/database.ts.
--    Note: Preserves internal (serial_number, start_date) return contract;
--    every public/shareable API and UI response must suppress child metadata.
CREATE OR REPLACE FUNCTION public.submit_public_pledge(
  p_display_label text,
  p_participant_group public.participant_group,
  p_guardian_confirmed boolean,
  p_district_code text,
  p_upazila_code text,
  p_mosque_id uuid,
  p_dedupe_hash text,
  p_is_public_wall_visible boolean
)
RETURNS TABLE (
  serial_number bigint,
  start_date date
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start_date date;
  v_district_code text;
  v_upazila_code text;
  v_is_public_wall_visible boolean;
  v_display_label text;
  v_mosque_valid boolean;
BEGIN
  v_start_date := (pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_district_code := pg_catalog.lower(pg_catalog.btrim(p_district_code));
  v_upazila_code := CASE
    WHEN p_upazila_code IS NULL THEN NULL
    ELSE pg_catalog.lower(pg_catalog.btrim(p_upazila_code))
  END;

  -- Enforce child privacy unconditionally regardless of client input.
  IF p_participant_group = 'child_with_guardian'::public.participant_group THEN
    v_is_public_wall_visible := false;
    v_display_label := NULL;
  ELSE
    v_is_public_wall_visible := COALESCE(p_is_public_wall_visible, false);
    v_display_label := CASE
      WHEN v_is_public_wall_visible THEN p_display_label
      ELSE NULL
    END;
  END IF;

  -- Validate optional mosque reference is active and location-consistent.
  IF p_mosque_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.mosques AS m
      WHERE m.id = p_mosque_id
        AND m.is_active = true
        AND m.district_code = v_district_code
        AND (v_upazila_code IS NULL OR m.upazila_code = v_upazila_code)
    )
    INTO v_mosque_valid;

    IF NOT v_mosque_valid THEN
      RAISE EXCEPTION 'Invalid or mismatched mosque reference'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN QUERY
  INSERT INTO public.pledges (
    display_label,
    participant_group,
    guardian_confirmed,
    district_code,
    upazila_code,
    mosque_id,
    start_date,
    dedupe_hash,
    is_public_wall_visible
  )
  VALUES (
    v_display_label,
    p_participant_group,
    COALESCE(p_guardian_confirmed, false),
    v_district_code,
    v_upazila_code,
    p_mosque_id,
    v_start_date,
    p_dedupe_hash,
    v_is_public_wall_visible
  )
  RETURNING public.pledges.serial_number, public.pledges.start_date;
END;
$$;

-- 5. RPC: public.submit_self_reported_checkin
--    Exact signature and return contract matching src/types/database.ts.
--    Implements approved Item 9 Alternative A: severs child pledge_id := NULL
--    and includes the anonymous self-reported check-in in threshold-suppressed
--    district_daily_stats aggregates.
CREATE OR REPLACE FUNCTION public.submit_self_reported_checkin(
  p_district_code text,
  p_upazila_code text,
  p_mosque_id uuid,
  p_pledge_id uuid,
  p_dedupe_hash text
)
RETURNS TABLE (
  prayer_date date,
  district_code text,
  verification_type public.checkin_verification_type
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prayer_date date;
  v_district_code text;
  v_upazila_code text;
  v_verification_type public.checkin_verification_type;
  v_mosque_valid boolean;
  v_pledge_id uuid;
  v_pledge_group public.participant_group;
  v_pledge_district text;
  v_pledge_upazila text;
BEGIN
  v_prayer_date := (pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_district_code := pg_catalog.lower(pg_catalog.btrim(p_district_code));
  v_upazila_code := pg_catalog.lower(pg_catalog.btrim(p_upazila_code));
  v_verification_type := 'self_reported'::public.checkin_verification_type;
  v_pledge_id := NULL;

  -- Validate optional mosque reference is active and location-consistent.
  IF p_mosque_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.mosques AS m
      WHERE m.id = p_mosque_id
        AND m.is_active = true
        AND m.district_code = v_district_code
        AND m.upazila_code = v_upazila_code
    )
    INTO v_mosque_valid;

    IF NOT v_mosque_valid THEN
      RAISE EXCEPTION 'Invalid or mismatched mosque reference'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  -- Validate optional pledge reference:
  -- - Nonexistent pledge -> reject (23503 -> INTERNAL_ERROR).
  -- - Child pledge -> sever linkage (pledge_id := NULL) to prevent child trails.
  -- - Non-child pledge -> require location match; reject mismatches (23503).
  IF p_pledge_id IS NOT NULL THEN
    SELECT p.participant_group, p.district_code, p.upazila_code
    INTO v_pledge_group, v_pledge_district, v_pledge_upazila
    FROM public.pledges AS p
    WHERE p.id = p_pledge_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid pledge reference'
        USING ERRCODE = '23503';
    END IF;

    IF v_pledge_group = 'child_with_guardian'::public.participant_group THEN
      v_pledge_id := NULL;
    ELSE
      IF v_pledge_district <> v_district_code
         OR (v_pledge_upazila IS NOT NULL AND v_pledge_upazila <> v_upazila_code) THEN
        RAISE EXCEPTION 'Pledge location mismatch'
          USING ERRCODE = '23503';
      END IF;
      v_pledge_id := p_pledge_id;
    END IF;
  END IF;

  -- Atomic insert: duplicate (prayer_date, dedupe_hash) aborts here before stats upsert.
  INSERT INTO public.daily_checkins (
    prayer_date,
    district_code,
    upazila_code,
    mosque_id,
    pledge_id,
    verification_type,
    dedupe_hash
  )
  VALUES (
    v_prayer_date,
    v_district_code,
    v_upazila_code,
    p_mosque_id,
    v_pledge_id,
    v_verification_type,
    p_dedupe_hash
  );

  INSERT INTO public.district_daily_stats (
    prayer_date,
    district_code,
    upazila_code,
    self_reported_count,
    verified_mosque_count,
    updated_at
  )
  VALUES (
    v_prayer_date,
    v_district_code,
    v_upazila_code,
    1,
    0,
    pg_catalog.now()
  )
  ON CONFLICT (prayer_date, district_code, upazila_code)
  DO UPDATE SET
    self_reported_count = public.district_daily_stats.self_reported_count + 1,
    updated_at = pg_catalog.now();

  RETURN QUERY
  SELECT v_prayer_date, v_district_code, v_verification_type;
END;
$$;

-- 6. Atomic temporary CREATE grant -> ownership transfer -> immediate REVOKE.
GRANT CREATE ON SCHEMA public TO rf_rpc_definer, rf_view_reader;

ALTER VIEW public.public_pledge_wall OWNER TO rf_view_reader;
ALTER VIEW public.public_district_daily_stats OWNER TO rf_view_reader;
ALTER VIEW public.public_mosques OWNER TO rf_view_reader;

ALTER FUNCTION public.submit_public_pledge(
  text,
  public.participant_group,
  boolean,
  text,
  text,
  uuid,
  text,
  boolean
) OWNER TO rf_rpc_definer;

ALTER FUNCTION public.submit_self_reported_checkin(
  text,
  text,
  uuid,
  uuid,
  text
) OWNER TO rf_rpc_definer;

REVOKE CREATE ON SCHEMA public FROM rf_rpc_definer, rf_view_reader;

-- 7. Explicit final privileges on public views and RPC functions.
REVOKE ALL ON TABLE
  public.public_pledge_wall,
  public.public_district_daily_stats,
  public.public_mosques
FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer;

GRANT SELECT ON TABLE
  public.public_pledge_wall,
  public.public_district_daily_stats,
  public.public_mosques
TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_public_pledge(
  text,
  public.participant_group,
  boolean,
  text,
  text,
  uuid,
  text,
  boolean
) FROM PUBLIC, anon, authenticated, rf_view_reader;

REVOKE ALL ON FUNCTION public.submit_self_reported_checkin(
  text,
  text,
  uuid,
  uuid,
  text
) FROM PUBLIC, anon, authenticated, rf_view_reader;

GRANT EXECUTE ON FUNCTION public.submit_public_pledge(
  text,
  public.participant_group,
  boolean,
  text,
  text,
  uuid,
  text,
  boolean
) TO service_role;

GRANT EXECUTE ON FUNCTION public.submit_self_reported_checkin(
  text,
  text,
  uuid,
  uuid,
  text
) TO service_role;
