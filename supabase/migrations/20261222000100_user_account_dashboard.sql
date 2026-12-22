-- User account phase 2: optional account linked to pledge + check-in history.
-- STATUS: written 2026-12-22, NOT yet applied. App degrades gracefully
-- (device-local dashboard keeps working, account section shows unavailable)
-- until applied. Plain tables, RLS on, service_role writes from server
-- actions after auth check; authenticated users may read only own rows.
--
-- Privacy: child pledges are NEVER linked by serial. user_pledges stores
-- only participant_group + start_date for a child (pledge_id NULL, enforced
-- by check below). No child serial/label/district is stored in account tables.

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid NOT NULL,
  display_label text NULL
    CHECK (display_label IS NULL OR display_label IN
      ('ফজরের পথিক','ভোরের সাথী','কিশোর মুসল্লি','মসজিদমুখী তরুণ','সচেতন অভিভাবক')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (user_id),
  CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.user_pledges (
  user_id uuid NOT NULL,
  pledge_id uuid NULL,
  participant_group public.participant_group NOT NULL,
  start_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT user_pledges_pkey PRIMARY KEY (user_id),
  CONSTRAINT user_pledges_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES auth.users (id) ON DELETE CASCADE,
  CONSTRAINT user_pledges_pledge_id_fkey FOREIGN KEY (pledge_id)
    REFERENCES public.pledges (id) ON DELETE SET NULL,
  CONSTRAINT user_pledges_child_check CHECK (
    participant_group <> 'child_with_guardian'::public.participant_group
    OR pledge_id IS NULL
  )
);

CREATE TABLE IF NOT EXISTS public.user_checkins (
  user_id uuid NOT NULL,
  prayer_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT user_checkins_pkey PRIMARY KEY (user_id, prayer_date),
  CONSTRAINT user_checkins_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES auth.users (id) ON DELETE CASCADE
);

ALTER TABLE public.pledges
  ADD COLUMN IF NOT EXISTS user_id uuid NULL
  REFERENCES auth.users (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_pledges_user_id ON public.pledges (user_id);
ALTER TABLE public.daily_checkins
  ADD COLUMN IF NOT EXISTS user_id uuid NULL
  REFERENCES auth.users (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_id ON public.daily_checkins (user_id);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_checkins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, rf_view_reader;
REVOKE ALL ON TABLE public.user_pledges FROM PUBLIC, anon, rf_view_reader;
REVOKE ALL ON TABLE public.user_checkins FROM PUBLIC, anon, rf_view_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_pledges TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_checkins TO service_role;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.user_pledges TO authenticated;
GRANT SELECT ON TABLE public.user_checkins TO authenticated;

DROP POLICY IF EXISTS profiles_own_select ON public.profiles;
CREATE POLICY profiles_own_select ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS user_pledges_own_select ON public.user_pledges;
CREATE POLICY user_pledges_own_select ON public.user_pledges
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS user_checkins_own_select ON public.user_checkins;
CREATE POLICY user_checkins_own_select ON public.user_checkins
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
