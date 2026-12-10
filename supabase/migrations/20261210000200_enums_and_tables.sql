-- Phase 1B-D Migration 2: PostgreSQL enums, updated_at trigger function,
-- core application tables, constraints (aligned with src/lib/security/errors.ts),
-- foreign keys, and indexes.

-- 1. Enum types (exact alignment with src/types/database.ts)
CREATE TYPE public.mosque_verification_status AS ENUM (
  'unverified',
  'pending',
  'verified'
);

CREATE TYPE public.checkin_verification_type AS ENUM (
  'self_reported',
  'verified_mosque'
);

CREATE TYPE public.participant_group AS ENUM (
  'child_with_guardian',
  'teen',
  'youth',
  'adult',
  'guardian'
);

CREATE TYPE public.moderation_status AS ENUM (
  'visible',
  'hidden',
  'removed'
);

-- 2. Trigger function (SECURITY INVOKER, empty search_path, owned by postgres)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 3. Table: public.mosques
CREATE TABLE public.mosques (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  slug text NOT NULL,
  name_bn text NOT NULL,
  name_en text NULL,
  district_code text NOT NULL,
  upazila_code text NOT NULL,
  area_label_bn text NULL,
  verification_status public.mosque_verification_status NOT NULL DEFAULT 'unverified'::public.mosque_verification_status,
  verified_at timestamptz NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT mosques_pkey PRIMARY KEY (id),
  CONSTRAINT mosques_slug_key UNIQUE (slug),
  CONSTRAINT mosques_slug_check CHECK (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    AND pg_catalog.char_length(slug) BETWEEN 3 AND 100
  ),
  CONSTRAINT mosques_name_bn_check CHECK (
    pg_catalog.char_length(pg_catalog.btrim(name_bn)) BETWEEN 2 AND 160
  ),
  CONSTRAINT mosques_district_code_check CHECK (
    district_code ~ '^[a-z0-9_-]{2,40}$'
  ),
  CONSTRAINT mosques_upazila_code_check CHECK (
    upazila_code ~ '^[a-z0-9_-]{2,60}$'
  ),
  CONSTRAINT mosques_verified_at_consistency_check CHECK (
    (verification_status = 'verified'::public.mosque_verification_status AND verified_at IS NOT NULL)
    OR (verification_status <> 'verified'::public.mosque_verification_status AND verified_at IS NULL)
  )
);

CREATE TRIGGER trg_mosques_set_updated_at
  BEFORE UPDATE ON public.mosques
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_mosques_active_location
  ON public.mosques (district_code, upazila_code, verification_status)
  WHERE is_active = true;

-- 4. Table: public.pledges
--    Never add columns for children's photos, phone numbers, home addresses,
--    precise routes, birthdates, or public individual profiles.
CREATE TABLE public.pledges (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  serial_number bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  display_label text NULL,
  participant_group public.participant_group NOT NULL,
  guardian_confirmed boolean NOT NULL DEFAULT false,
  district_code text NOT NULL,
  upazila_code text NULL,
  mosque_id uuid NULL,
  pledge_days smallint NOT NULL DEFAULT 40,
  start_date date NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date),
  dedupe_hash text NOT NULL,
  is_public_wall_visible boolean NOT NULL DEFAULT false,
  moderation_status public.moderation_status NOT NULL DEFAULT 'visible'::public.moderation_status,
  removed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT pledges_pkey PRIMARY KEY (id),
  CONSTRAINT pledges_serial_number_key UNIQUE (serial_number),
  -- Error-mapper aligned constraint (23505 -> DUPLICATE_SUBMISSION)
  CONSTRAINT pledges_start_date_dedupe_hash_key UNIQUE (start_date, dedupe_hash),
  CONSTRAINT pledges_mosque_id_fkey FOREIGN KEY (mosque_id)
    REFERENCES public.mosques (id) ON DELETE SET NULL,
  -- Error-mapper aligned constraint (23514 -> VALIDATION_ERROR)
  CONSTRAINT pledges_child_guardian_check CHECK (
    participant_group <> 'child_with_guardian'::public.participant_group
    OR (
      guardian_confirmed = true
      AND is_public_wall_visible = false
      AND display_label IS NULL
    )
  ),
  -- Error-mapper aligned constraint (23514 -> VALIDATION_ERROR)
  -- Enforces exact curated Bangla preset compatibility from src/lib/validation/labels.ts
  CONSTRAINT pledges_display_label_check CHECK (
    display_label IS NULL
    OR (
      is_public_wall_visible = true
      AND participant_group <> 'child_with_guardian'::public.participant_group
      AND (
        (
          participant_group = 'teen'::public.participant_group
          AND display_label IN ('ফজরের পথিক', 'ভোরের সাথী', 'কিশোর মুসল্লি')
        )
        OR (
          participant_group = 'youth'::public.participant_group
          AND display_label IN ('ফজরের পথিক', 'ভোরের সাথী', 'মসজিদমুখী তরুণ')
        )
        OR (
          participant_group = 'adult'::public.participant_group
          AND display_label IN ('ফজরের পথিক', 'ভোরের সাথী')
        )
        OR (
          participant_group = 'guardian'::public.participant_group
          AND display_label IN ('ফজরের পথিক', 'ভোরের সাথী', 'সচেতন অভিভাবক')
        )
      )
    )
  ),
  CONSTRAINT pledges_district_code_check CHECK (
    district_code ~ '^[a-z0-9_-]{2,40}$'
  ),
  CONSTRAINT pledges_upazila_code_check CHECK (
    upazila_code IS NULL OR upazila_code ~ '^[a-z0-9_-]{2,60}$'
  ),
  CONSTRAINT pledges_dedupe_hash_check CHECK (
    dedupe_hash ~ '^[0-9a-f]{64}$'
  ),
  CONSTRAINT pledges_pledge_days_check CHECK (
    pledge_days = 40
  ),
  CONSTRAINT pledges_removed_at_consistency_check CHECK (
    (moderation_status = 'removed'::public.moderation_status AND removed_at IS NOT NULL)
    OR (moderation_status <> 'removed'::public.moderation_status AND removed_at IS NULL)
  )
);

CREATE INDEX idx_pledges_public_wall
  ON public.pledges (created_at DESC, serial_number DESC)
  WHERE participant_group <> 'child_with_guardian'::public.participant_group
    AND is_public_wall_visible = true
    AND moderation_status = 'visible'::public.moderation_status
    AND removed_at IS NULL;

CREATE INDEX idx_pledges_mosque_id
  ON public.pledges (mosque_id)
  WHERE mosque_id IS NOT NULL;

-- 5. Table: public.daily_checkins
CREATE TABLE public.daily_checkins (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  prayer_date date NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date),
  district_code text NOT NULL,
  upazila_code text NOT NULL,
  mosque_id uuid NULL,
  pledge_id uuid NULL,
  verification_type public.checkin_verification_type NOT NULL DEFAULT 'self_reported'::public.checkin_verification_type,
  dedupe_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT daily_checkins_pkey PRIMARY KEY (id),
  -- Error-mapper aligned constraint (23505 -> DUPLICATE_SUBMISSION)
  CONSTRAINT daily_checkins_prayer_date_dedupe_hash_key UNIQUE (prayer_date, dedupe_hash),
  CONSTRAINT daily_checkins_mosque_id_fkey FOREIGN KEY (mosque_id)
    REFERENCES public.mosques (id) ON DELETE SET NULL,
  CONSTRAINT daily_checkins_pledge_id_fkey FOREIGN KEY (pledge_id)
    REFERENCES public.pledges (id) ON DELETE SET NULL,
  -- Error-mapper aligned constraint (23514 -> VALIDATION_ERROR)
  CONSTRAINT daily_checkins_district_code_check CHECK (
    district_code ~ '^[a-z0-9_-]{2,40}$'
  ),
  -- Error-mapper aligned constraint (23514 -> VALIDATION_ERROR)
  CONSTRAINT daily_checkins_upazila_code_check CHECK (
    upazila_code ~ '^[a-z0-9_-]{2,60}$'
  ),
  CONSTRAINT daily_checkins_dedupe_hash_check CHECK (
    dedupe_hash ~ '^[0-9a-f]{64}$'
  )
);

CREATE INDEX idx_daily_checkins_date_location
  ON public.daily_checkins (prayer_date, district_code, upazila_code);

CREATE INDEX idx_daily_checkins_mosque_id
  ON public.daily_checkins (mosque_id)
  WHERE mosque_id IS NOT NULL;

CREATE INDEX idx_daily_checkins_pledge_id
  ON public.daily_checkins (pledge_id)
  WHERE pledge_id IS NOT NULL;

-- 6. Table: public.district_daily_stats (internal exact aggregate table)
--    updated_at is retained internally and intentionally omitted from public views.
CREATE TABLE public.district_daily_stats (
  prayer_date date NOT NULL,
  district_code text NOT NULL,
  upazila_code text NOT NULL DEFAULT '',
  self_reported_count integer NOT NULL DEFAULT 0,
  verified_mosque_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT district_daily_stats_pkey PRIMARY KEY (prayer_date, district_code, upazila_code),
  CONSTRAINT district_daily_stats_district_code_check CHECK (
    district_code ~ '^[a-z0-9_-]{2,40}$'
  ),
  CONSTRAINT district_daily_stats_upazila_code_check CHECK (
    upazila_code = '' OR upazila_code ~ '^[a-z0-9_-]{2,60}$'
  ),
  CONSTRAINT district_daily_stats_counts_non_negative_check CHECK (
    self_reported_count >= 0 AND verified_mosque_count >= 0
  )
);

CREATE INDEX idx_district_daily_stats_date_district
  ON public.district_daily_stats (prayer_date DESC, district_code);
