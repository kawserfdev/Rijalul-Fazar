-- Design Modules 5-6: wall report + mosque edit suggestion moderation inbox.
-- STATUS: written 2026-12-22, NOT yet applied. App degrades gracefully
-- (report/suggest forms return an honest unavailable message) until applied.
-- Plain tables, RLS on, service_role only. Nothing auto-publishes.

CREATE TABLE IF NOT EXISTS public.content_reports (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  serial_number bigint NOT NULL CHECK (serial_number > 0),
  reason text NOT NULL CHECK (reason IN ('wrong_info','inappropriate','privacy','other')),
  note text NULL CHECK (note IS NULL OR pg_catalog.char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','dismissed')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT content_reports_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.mosque_edit_suggestions (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_slug text NOT NULL CHECK (pg_catalog.char_length(mosque_slug) BETWEEN 2 AND 120),
  field text NOT NULL CHECK (field IN ('name','area','jamaat_time','other')),
  suggestion text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(suggestion)) BETWEEN 2 AND 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','dismissed')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT mosque_edit_suggestions_pkey PRIMARY KEY (id)
);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mosque_edit_suggestions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.content_reports FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON TABLE public.mosque_edit_suggestions FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.content_reports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mosque_edit_suggestions TO service_role;
