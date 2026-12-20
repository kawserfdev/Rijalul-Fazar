-- Go-live Migration 5: distributed fixed-window rate limiting and mosque
-- moderation submission persistence.
--
-- STATUS: applied to the live Supabase project and verified on 2026-12-20
-- (both new tables RLS-enabled, RPCs owned by rf_rpc_definer with
-- SECURITY DEFINER, anon reads of app_private denied). The first attempt
-- failed with 42601 because pg_catalog.extract(...) is invalid PostgreSQL
-- (extract cannot be schema-qualified); the live database was applied with
-- pg_catalog.date_part('epoch', ...) instead, and this file now matches it.
-- For a fresh project, apply once via the Supabase SQL Editor after review.
-- The editor will ask
-- about Row Level Security because this file creates tables; choose
-- "Run without RLS" — this migration enables RLS and installs its own
-- least-privilege policies/grants explicitly, mirroring migrations
-- 20261210000100-20261210000400. Statements are written to be safe to run
-- once on the verified post-migration-4 schema; re-running is tolerated
-- (IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS) but is not
-- the intended path.

-- 1. The RPC definer role needs USAGE on the private schema (migration 1
--    granted it only to rf_view_reader).
GRANT USAGE ON SCHEMA app_private TO rf_rpc_definer;

-- 2. Distributed rate-limit counters (internal only; never exposed to
--    PostgREST). Only HMAC-SHA256 hashes of client keys are stored — never
--    raw client tokens, organizer contacts, or IP addresses.
CREATE TABLE IF NOT EXISTS app_private.rate_limit_counters (
  scope text NOT NULL
    CONSTRAINT rate_limit_counters_scope_check
    CHECK (scope ~ '^(pledge|checkin|mosque_submission)(_ip)?$'),
  key_hash text NOT NULL
    CONSTRAINT rate_limit_counters_key_hash_check
    CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0
    CONSTRAINT rate_limit_counters_request_count_check
    CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rate_limit_counters_pkey PRIMARY KEY (scope, key_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window_start
  ON app_private.rate_limit_counters (window_start);

ALTER TABLE app_private.rate_limit_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rate_limit_counters_select_rpc_definer
  ON app_private.rate_limit_counters;
CREATE POLICY rate_limit_counters_select_rpc_definer
  ON app_private.rate_limit_counters
  FOR SELECT
  TO rf_rpc_definer
  USING (true);

DROP POLICY IF EXISTS rate_limit_counters_insert_rpc_definer
  ON app_private.rate_limit_counters;
CREATE POLICY rate_limit_counters_insert_rpc_definer
  ON app_private.rate_limit_counters
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (true);

DROP POLICY IF EXISTS rate_limit_counters_update_rpc_definer
  ON app_private.rate_limit_counters;
CREATE POLICY rate_limit_counters_update_rpc_definer
  ON app_private.rate_limit_counters
  FOR UPDATE
  TO rf_rpc_definer
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS rate_limit_counters_delete_rpc_definer
  ON app_private.rate_limit_counters;
CREATE POLICY rate_limit_counters_delete_rpc_definer
  ON app_private.rate_limit_counters
  FOR DELETE
  TO rf_rpc_definer
  USING (true);

REVOKE ALL ON TABLE app_private.rate_limit_counters
  FROM PUBLIC, anon, authenticated, service_role, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE app_private.rate_limit_counters TO rf_rpc_definer;

-- 3. Private organizer contacts for mosque moderation. Never exposed via
--    public views or APIs; service_role may read for a future moderation
--    backend, and the dashboard (postgres) can read for manual moderation.
CREATE TABLE IF NOT EXISTS app_private.mosque_submission_contacts (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_id uuid NOT NULL,
  organizer_contact text NOT NULL
    CONSTRAINT mosque_submission_contacts_contact_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(organizer_contact)) BETWEEN 5 AND 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT mosque_submission_contacts_pkey PRIMARY KEY (id),
  CONSTRAINT mosque_submission_contacts_mosque_id_fkey
    FOREIGN KEY (mosque_id) REFERENCES public.mosques (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_mosque_submission_contacts_mosque_id
  ON app_private.mosque_submission_contacts (mosque_id);

ALTER TABLE app_private.mosque_submission_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mosque_submission_contacts_insert_rpc_definer
  ON app_private.mosque_submission_contacts;
CREATE POLICY mosque_submission_contacts_insert_rpc_definer
  ON app_private.mosque_submission_contacts
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (true);

REVOKE ALL ON TABLE app_private.mosque_submission_contacts
  FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT INSERT ON TABLE app_private.mosque_submission_contacts TO rf_rpc_definer;
GRANT SELECT ON TABLE app_private.mosque_submission_contacts TO service_role;

-- 4. Mosque submission privileges for the definer role.
--    Submissions are inserted as verification_status='pending' AND
--    is_active=false so they cannot appear in public.public_mosques
--    (which lists every is_active=true row) before moderation.
GRANT USAGE ON TYPE public.mosque_verification_status TO rf_rpc_definer;

DROP POLICY IF EXISTS mosques_insert_pending_rpc_definer ON public.mosques;
CREATE POLICY mosques_insert_pending_rpc_definer
  ON public.mosques
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (
    verification_status = 'pending'::public.mosque_verification_status
    AND is_active = false
    AND verified_at IS NULL
  );

-- Narrow read of pending rows only, for duplicate-submission detection and
-- INSERT ... RETURNING inside the submission RPC.
DROP POLICY IF EXISTS mosques_select_pending_rpc_definer ON public.mosques;
CREATE POLICY mosques_select_pending_rpc_definer
  ON public.mosques
  FOR SELECT
  TO rf_rpc_definer
  USING (
    verification_status = 'pending'::public.mosque_verification_status
    AND is_active = false
  );

GRANT INSERT ON TABLE public.mosques TO rf_rpc_definer;
GRANT SELECT (name_bn, verification_status) ON TABLE public.mosques TO rf_rpc_definer;

-- 5. RPC: public.check_rate_limit
--    Atomically increments a fixed-window counter and reports the decision.
--    Expired windows for the same key are deleted opportunistically; a
--    periodic admin cleanup can delete rows older than a day using
--    idx_rate_limit_counters_window_start.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_scope text,
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS TABLE (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz;
  v_window_start timestamptz;
  v_count integer;
BEGIN
  IF p_scope IS NULL OR p_scope !~ '^(pledge|checkin|mosque_submission)(_ip)?$' THEN
    RAISE EXCEPTION 'Invalid rate-limit scope' USING ERRCODE = '23514';
  END IF;
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid rate-limit key hash' USING ERRCODE = '23514';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'Invalid rate-limit limit' USING ERRCODE = '23514';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds < 10 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid rate-limit window' USING ERRCODE = '23514';
  END IF;

  v_now := pg_catalog.now();
  v_window_start := pg_catalog.to_timestamp(
    pg_catalog.floor(pg_catalog.date_part('epoch', v_now) / p_window_seconds)
      * p_window_seconds
  );

  DELETE FROM app_private.rate_limit_counters AS c
  WHERE c.scope = p_scope
    AND c.key_hash = p_key_hash
    AND c.window_start < v_window_start;

  INSERT INTO app_private.rate_limit_counters AS c (
    scope,
    key_hash,
    window_start,
    request_count,
    updated_at
  )
  VALUES (p_scope, p_key_hash, v_window_start, 1, v_now)
  ON CONFLICT (scope, key_hash, window_start)
  DO UPDATE SET
    request_count = pg_catalog.least(c.request_count + 1, p_limit + 1),
    updated_at = v_now
  RETURNING c.request_count INTO v_count;

  IF v_count <= p_limit THEN
    RETURN QUERY SELECT true, p_limit - v_count, 0;
  ELSE
    RETURN QUERY SELECT
      false,
      0,
      pg_catalog.greatest(
        1,
        pg_catalog.ceil(
          pg_catalog.date_part(
            'epoch', (v_window_start + pg_catalog.make_interval(secs => p_window_seconds) - v_now)
          )
        )::integer
      );
  END IF;
END;
$$;

-- 6. RPC: public.submit_mosque_submission
--    Stores a pending, inactive mosque plus its private organizer contact.
--    Returns only moderation status — never the contact or internal ids.
--    An identical pending submission (same name/district/upazila) is
--    reported as already_submitted instead of creating a duplicate.
CREATE OR REPLACE FUNCTION public.submit_mosque_submission(
  p_name_bn text,
  p_district_code text,
  p_upazila_code text,
  p_area_label_bn text,
  p_organizer_contact text
)
RETURNS TABLE (
  submission_status text,
  already_submitted boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name_bn text;
  v_district_code text;
  v_upazila_code text;
  v_area_label_bn text;
  v_organizer_contact text;
  v_mosque_id uuid;
  v_slug text;
  v_attempt integer;
BEGIN
  v_name_bn := pg_catalog.btrim(COALESCE(p_name_bn, ''));
  v_district_code := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_district_code, '')));
  v_upazila_code := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_upazila_code, '')));
  v_area_label_bn := NULLIF(pg_catalog.btrim(COALESCE(p_area_label_bn, '')), '');
  v_organizer_contact := pg_catalog.btrim(COALESCE(p_organizer_contact, ''));

  IF pg_catalog.char_length(v_name_bn) NOT BETWEEN 3 AND 120 THEN
    RAISE EXCEPTION 'Invalid mosque name'
      USING ERRCODE = '23514', CONSTRAINT = 'mosques_name_bn_check';
  END IF;
  IF v_district_code !~ '^[a-z0-9_-]{2,40}$' THEN
    RAISE EXCEPTION 'Invalid district code'
      USING ERRCODE = '23514', CONSTRAINT = 'mosques_district_code_check';
  END IF;
  IF v_upazila_code !~ '^[a-z0-9_-]{2,60}$' THEN
    RAISE EXCEPTION 'Invalid upazila code'
      USING ERRCODE = '23514', CONSTRAINT = 'mosques_upazila_code_check';
  END IF;
  IF v_area_label_bn IS NOT NULL AND pg_catalog.char_length(v_area_label_bn) > 120 THEN
    RAISE EXCEPTION 'Invalid area label'
      USING ERRCODE = '23514', CONSTRAINT = 'mosques_name_bn_check';
  END IF;
  IF pg_catalog.char_length(v_organizer_contact) NOT BETWEEN 5 AND 120 THEN
    RAISE EXCEPTION 'Invalid organizer contact'
      USING ERRCODE = '23514', CONSTRAINT = 'mosque_submission_contacts_contact_check';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.mosques AS m
    WHERE pg_catalog.lower(pg_catalog.btrim(m.name_bn)) = pg_catalog.lower(v_name_bn)
      AND m.district_code = v_district_code
      AND m.upazila_code = v_upazila_code
      AND m.verification_status = 'pending'::public.mosque_verification_status
      AND m.is_active = false
  ) THEN
    RETURN QUERY SELECT 'pending_moderation'::text, true;
    RETURN;
  END IF;

  -- Random slug; moderators may rename it when verifying the mosque.
  v_attempt := 0;
  LOOP
    v_attempt := v_attempt + 1;
    v_slug := 'mosque-'
      || pg_catalog.substr(pg_catalog.md5(pg_catalog.gen_random_uuid()::text), 1, 16);
    BEGIN
      INSERT INTO public.mosques (
        slug,
        name_bn,
        district_code,
        upazila_code,
        area_label_bn,
        verification_status,
        verified_at,
        is_active
      )
      VALUES (
        v_slug,
        v_name_bn,
        v_district_code,
        v_upazila_code,
        v_area_label_bn,
        'pending'::public.mosque_verification_status,
        NULL,
        false
      )
      RETURNING public.mosques.id INTO v_mosque_id;
      EXIT;
    EXCEPTION
      WHEN unique_violation THEN
        IF v_attempt >= 5 THEN
          RAISE;
        END IF;
    END;
  END LOOP;

  INSERT INTO app_private.mosque_submission_contacts (mosque_id, organizer_contact)
  VALUES (v_mosque_id, v_organizer_contact);

  RETURN QUERY SELECT 'pending_moderation'::text, false;
END;
$$;

-- 7. Atomic temporary CREATE grant -> ownership transfer -> immediate REVOKE
--    (same pattern as migration 4).
GRANT CREATE ON SCHEMA public TO rf_rpc_definer;

ALTER FUNCTION public.check_rate_limit(text, text, integer, integer)
  OWNER TO rf_rpc_definer;
ALTER FUNCTION public.submit_mosque_submission(text, text, text, text, text)
  OWNER TO rf_rpc_definer;

REVOKE CREATE ON SCHEMA public FROM rf_rpc_definer;

-- 8. Explicit final privileges: service_role-only execute.
REVOKE ALL ON FUNCTION public.check_rate_limit(text, text, integer, integer)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON FUNCTION public.submit_mosque_submission(text, text, text, text, text)
  FROM PUBLIC, anon, authenticated, rf_view_reader;

GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, text, integer, integer)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.submit_mosque_submission(text, text, text, text, text)
  TO service_role;
