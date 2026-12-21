-- Super Admin phase 3: Wake-Up Chain invite counter + mosque QR
-- self-reported check-in aggregates.
-- STATUS: written 2026-12-21, NOT yet applied. App degrades gracefully
-- (invite generation still works client-side, QR check-in still records
-- as a normal self-reported check-in, admin aggregates show "—")
-- until applied. Plain tables, RLS on, service_role only.
--
-- Privacy: both tables are anonymous event counters. No names, phone
-- numbers, contacts, client tokens, IP addresses, or child data are
-- stored. A QR scan is NEVER verified attendance; QR rows only count
-- self-reported check-ins that arrived via a mosque QR link.

CREATE TABLE IF NOT EXISTS public.wake_up_invite_events (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT wake_up_invite_events_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.qr_checkin_events (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_id uuid NOT NULL,
  prayer_date date NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Dhaka')::date),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT qr_checkin_events_pkey PRIMARY KEY (id),
  CONSTRAINT qr_checkin_events_mosque_id_fkey
    FOREIGN KEY (mosque_id) REFERENCES public.mosques (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS qr_checkin_events_mosque_date_idx
  ON public.qr_checkin_events (mosque_id, prayer_date);

ALTER TABLE public.wake_up_invite_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_checkin_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.wake_up_invite_events FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON TABLE public.qr_checkin_events FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT SELECT, INSERT, DELETE ON TABLE public.wake_up_invite_events TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.qr_checkin_events TO service_role;
