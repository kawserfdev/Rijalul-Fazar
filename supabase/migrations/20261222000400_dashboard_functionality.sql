-- Dashboard functionality gaps (2026-12-22): verified attendance,
-- campaign calendar support, volunteers, sponsor logos, announcement
-- scheduling.
-- STATUS: written 2026-12-22, NOT yet applied. Apply in the Supabase SQL
-- Editor. App code degrades gracefully (honest Bangla notice, no crash,
-- verified metric shown as unavailable rather than a fake zero) until
-- this is applied. Plain tables, RLS on, service_role only — same
-- pattern as 20261221000400 / 20261221000500.
--
-- Privacy: verified attendance stores AGGREGATE counts by participant
-- group only. No child name/photo/phone/address/serial exists here;
-- children are one aggregate column. Verified attendance is a separate
-- metric from self-reported daily_checkins and is never merged with it.
-- A QR scan alone is not verified attendance: a row exists only when a
-- mosque admin confirms the counts. Volunteer contacts are private
-- (admin panels only, never public).

-- 1. Announcement scheduling on the campaign row.
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz NULL;

-- 2. Sponsor logo (validated https URL; upload target is the bucket below).
ALTER TABLE public.sponsors
  ADD COLUMN IF NOT EXISTS logo_url text NULL
  CONSTRAINT sponsors_logo_url_check
  CHECK (logo_url IS NULL OR (logo_url LIKE 'https://%' AND pg_catalog.char_length(logo_url) <= 500));

-- 3. Standalone announcements with scheduling. Public only when
--    is_active AND scheduled_at <= now() (enforced in app queries).
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 2 AND 160),
  body text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(body)) BETWEEN 2 AND 2000),
  scheduled_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  is_active boolean NOT NULL DEFAULT true,
  created_by text NULL CHECK (created_by IS NULL OR pg_catalog.char_length(created_by) <= 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT announcements_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS announcements_due_idx
  ON public.announcements (is_active, scheduled_at DESC);

-- 4. Volunteers (adult organizers). mosque_id NULL = central volunteer.
--    contact_private is never exposed publicly.
CREATE TABLE IF NOT EXISTS public.volunteers (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_id uuid NULL,
  name text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 2 AND 120),
  role_label text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(role_label)) BETWEEN 2 AND 80),
  contact_private text NULL CHECK (contact_private IS NULL OR pg_catalog.char_length(contact_private) <= 120),
  is_active boolean NOT NULL DEFAULT true,
  created_by text NULL CHECK (created_by IS NULL OR pg_catalog.char_length(created_by) <= 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT volunteers_pkey PRIMARY KEY (id),
  CONSTRAINT volunteers_mosque_id_fkey
    FOREIGN KEY (mosque_id) REFERENCES public.mosques (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS volunteers_mosque_idx
  ON public.volunteers (mosque_id, is_active);

-- 5. Mosque-admin confirmed verified attendance: aggregate counts only,
--    one record per mosque per prayer date (re-confirming corrects the
--    same row instead of double counting).
CREATE TABLE IF NOT EXISTS public.verified_attendance_records (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_id uuid NOT NULL,
  prayer_date date NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date),
  teen_count integer NOT NULL DEFAULT 0 CHECK (teen_count BETWEEN 0 AND 10000),
  youth_count integer NOT NULL DEFAULT 0 CHECK (youth_count BETWEEN 0 AND 10000),
  adult_count integer NOT NULL DEFAULT 0 CHECK (adult_count BETWEEN 0 AND 10000),
  guardian_count integer NOT NULL DEFAULT 0 CHECK (guardian_count BETWEEN 0 AND 10000),
  child_with_guardian_count integer NOT NULL DEFAULT 0
    CHECK (child_with_guardian_count BETWEEN 0 AND 10000),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('qr', 'manual')),
  confirmed_by_email text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(confirmed_by_email)) BETWEEN 3 AND 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT verified_attendance_records_pkey PRIMARY KEY (id),
  CONSTRAINT verified_attendance_records_mosque_id_fkey
    FOREIGN KEY (mosque_id) REFERENCES public.mosques (id) ON DELETE CASCADE,
  CONSTRAINT verified_attendance_records_one_per_day
    UNIQUE (mosque_id, prayer_date),
  CONSTRAINT verified_attendance_records_positive_total
    CHECK (teen_count + youth_count + adult_count + guardian_count
           + child_with_guardian_count > 0)
);
CREATE INDEX IF NOT EXISTS verified_attendance_date_idx
  ON public.verified_attendance_records (prayer_date DESC);

-- 6. RLS + least privilege: service_role only (server-side, after the
--    Super Admin allowlist / mosque-admin membership checks in app code).
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_attendance_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.announcements FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON TABLE public.volunteers FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON TABLE public.verified_attendance_records FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.announcements TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.volunteers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.verified_attendance_records TO service_role;

-- 7. Sponsor logo storage: public-read bucket (logos are public sponsor
--    transparency assets), writes only via service_role from the Super
--    Admin server action. No anon/authenticated write policy exists.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sponsor-logos',
  'sponsor-logos',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS sponsor_logos_public_read ON storage.objects;
CREATE POLICY sponsor_logos_public_read
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'sponsor-logos');
