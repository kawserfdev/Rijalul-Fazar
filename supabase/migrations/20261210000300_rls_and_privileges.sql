-- Phase 1B-D Migration 3: Row Level Security (RLS), explicit base-table and
-- sequence privileges, and explicit PostgreSQL enum-type USAGE privileges.

-- 1. Enable RLS on all application and internal configuration tables.
ALTER TABLE public.mosques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.district_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.privacy_thresholds ENABLE ROW LEVEL SECURITY;

-- 2. RLS policies for least-privilege NOLOGIN/NOBYPASSRLS roles.
--    anon and authenticated receive NO policies (default deny all).

-- public.mosques
CREATE POLICY mosques_select_rpc_definer
  ON public.mosques
  FOR SELECT
  TO rf_rpc_definer
  USING (is_active = true);

CREATE POLICY mosques_select_view_reader
  ON public.mosques
  FOR SELECT
  TO rf_view_reader
  USING (is_active = true);

-- public.pledges
CREATE POLICY pledges_insert_rpc_definer
  ON public.pledges
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (true);

CREATE POLICY pledges_select_rpc_definer
  ON public.pledges
  FOR SELECT
  TO rf_rpc_definer
  USING (true);

CREATE POLICY pledges_select_view_reader
  ON public.pledges
  FOR SELECT
  TO rf_view_reader
  USING (
    participant_group <> 'child_with_guardian'::public.participant_group
    AND is_public_wall_visible = true
    AND moderation_status = 'visible'::public.moderation_status
    AND removed_at IS NULL
  );

-- public.daily_checkins
CREATE POLICY daily_checkins_insert_rpc_definer
  ON public.daily_checkins
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (true);

-- public.district_daily_stats
CREATE POLICY district_daily_stats_select_rpc_definer
  ON public.district_daily_stats
  FOR SELECT
  TO rf_rpc_definer
  USING (true);

CREATE POLICY district_daily_stats_insert_rpc_definer
  ON public.district_daily_stats
  FOR INSERT
  TO rf_rpc_definer
  WITH CHECK (true);

CREATE POLICY district_daily_stats_update_rpc_definer
  ON public.district_daily_stats
  FOR UPDATE
  TO rf_rpc_definer
  USING (true)
  WITH CHECK (true);

CREATE POLICY district_daily_stats_select_view_reader
  ON public.district_daily_stats
  FOR SELECT
  TO rf_view_reader
  USING (true);

-- app_private.privacy_thresholds
CREATE POLICY privacy_thresholds_select_view_reader
  ON app_private.privacy_thresholds
  FOR SELECT
  TO rf_view_reader
  USING (true);

-- 3. Explicit base-table and sequence privilege revocation and minimal grants.
REVOKE ALL ON TABLE
  public.mosques,
  public.pledges,
  public.daily_checkins,
  public.district_daily_stats
FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

REVOKE ALL ON TABLE app_private.privacy_thresholds
FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

REVOKE ALL ON SEQUENCE public.pledges_serial_number_seq
FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

-- public.mosques
GRANT ALL ON TABLE public.mosques TO service_role;
GRANT SELECT (id, is_active, district_code, upazila_code)
  ON TABLE public.mosques TO rf_rpc_definer;
GRANT SELECT (
  id,
  slug,
  name_bn,
  name_en,
  district_code,
  upazila_code,
  area_label_bn,
  verification_status,
  verified_at,
  is_active
) ON TABLE public.mosques TO rf_view_reader;

-- public.pledges
GRANT INSERT ON TABLE public.pledges TO rf_rpc_definer;
GRANT SELECT (
  id,
  participant_group,
  district_code,
  upazila_code,
  serial_number,
  start_date
) ON TABLE public.pledges TO rf_rpc_definer;
GRANT USAGE ON SEQUENCE public.pledges_serial_number_seq TO rf_rpc_definer;

GRANT SELECT (
  serial_number,
  display_label,
  participant_group,
  district_code,
  upazila_code,
  start_date,
  created_at,
  is_public_wall_visible,
  moderation_status,
  removed_at
) ON TABLE public.pledges TO rf_view_reader;

-- public.daily_checkins
GRANT INSERT ON TABLE public.daily_checkins TO rf_rpc_definer;

-- public.district_daily_stats
GRANT SELECT ON TABLE public.district_daily_stats TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.district_daily_stats TO rf_rpc_definer;
GRANT SELECT (
  prayer_date,
  district_code,
  upazila_code,
  self_reported_count,
  verified_mosque_count
) ON TABLE public.district_daily_stats TO rf_view_reader;

-- app_private.privacy_thresholds
GRANT SELECT ON TABLE app_private.privacy_thresholds TO rf_view_reader;

-- 4. Explicit PostgreSQL enum-type privileges (do not rely on PUBLIC defaults).
REVOKE ALL ON TYPE
  public.mosque_verification_status,
  public.checkin_verification_type,
  public.participant_group,
  public.moderation_status
FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

GRANT USAGE ON TYPE public.mosque_verification_status
  TO anon, authenticated, service_role, rf_view_reader;

GRANT USAGE ON TYPE public.checkin_verification_type
  TO service_role, rf_rpc_definer;

GRANT USAGE ON TYPE public.participant_group
  TO anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

GRANT USAGE ON TYPE public.moderation_status
  TO rf_view_reader;
