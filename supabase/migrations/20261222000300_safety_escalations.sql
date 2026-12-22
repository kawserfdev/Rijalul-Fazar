-- Design Module 9: safety escalation inbox (pending moderation).
-- STATUS: written 2026-12-22, NOT yet applied. App degrades gracefully
-- (form returns an honest unavailable message) until applied.
-- Plain table, RLS on, service_role only. Nothing auto-publishes.
-- No child name/photo/phone/address columns exist by design; the form
-- asks reporters not to include them and rows are private to admins.

CREATE TABLE IF NOT EXISTS public.safety_escalations (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  category text NOT NULL CHECK (category IN
    ('unsafe_practice','privacy_concern','organizer_conduct','other')),
  mosque_name text NULL CHECK (mosque_name IS NULL OR pg_catalog.char_length(mosque_name) <= 160),
  details text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(details)) BETWEEN 10 AND 1500),
  reporter_contact text NULL CHECK (reporter_contact IS NULL OR pg_catalog.char_length(reporter_contact) <= 160),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','dismissed')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT safety_escalations_pkey PRIMARY KEY (id)
);

ALTER TABLE public.safety_escalations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.safety_escalations FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.safety_escalations TO service_role;
