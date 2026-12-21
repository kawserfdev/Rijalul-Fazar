-- Super Admin phase 2: campaign management + transparent sponsor board.
-- STATUS: written 2026-12-21, NOT yet applied. App degrades gracefully
-- (no campaign banner, empty sponsor board, admin forms save nothing)
-- until applied. No RPC owner transfer needed: plain tables, RLS on,
-- service_role only (server-side reads/writes; no anon/authenticated).

CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 2 AND 160),
  announcement text NULL CHECK (announcement IS NULL OR pg_catalog.char_length(announcement) <= 2000),
  start_date date NULL,
  end_date date NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT campaigns_pkey PRIMARY KEY (id),
  CONSTRAINT campaigns_dates_check CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);
-- At most one active campaign.
CREATE UNIQUE INDEX IF NOT EXISTS campaigns_one_active
  ON public.campaigns (is_active) WHERE is_active;

CREATE TABLE IF NOT EXISTS public.sponsors (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  name text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 2 AND 160),
  note text NULL CHECK (note IS NULL OR pg_catalog.char_length(note) <= 500),
  amount_bdt numeric(14,2) NULL CHECK (amount_bdt IS NULL OR amount_bdt >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT sponsors_pkey PRIMARY KEY (id)
);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.campaigns FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON TABLE public.sponsors FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.campaigns TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sponsors TO service_role;
