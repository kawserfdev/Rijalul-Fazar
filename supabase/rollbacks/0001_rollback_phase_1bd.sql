-- Phase 1B-D Manual Rollback Reference Script
-- WARNING: NON-PRODUCTION USE ONLY (local Docker or disposable Preview with synthetic data).
-- NEVER execute this destructive rollback script against a production database.
-- Kept outside supabase/migrations/ intentionally so Supabase CLI never auto-executes it.

BEGIN;

-- 1. Drop SECURITY DEFINER RPC functions
DROP FUNCTION IF EXISTS public.submit_self_reported_checkin(
  text,
  text,
  uuid,
  uuid,
  text
);

DROP FUNCTION IF EXISTS public.submit_public_pledge(
  text,
  public.participant_group,
  boolean,
  text,
  text,
  uuid,
  text,
  boolean
);

-- 2. Drop public read views
DROP VIEW IF EXISTS public.public_mosques;
DROP VIEW IF EXISTS public.public_district_daily_stats;
DROP VIEW IF EXISTS public.public_pledge_wall;

-- 3. Drop application tables in reverse dependency order
DROP TABLE IF EXISTS public.district_daily_stats;
DROP TABLE IF EXISTS public.daily_checkins;
DROP TABLE IF EXISTS public.pledges;
DROP TABLE IF EXISTS public.mosques;

-- 4. Drop trigger function
DROP FUNCTION IF EXISTS public.set_updated_at();

-- 5. Drop enum types
DROP TYPE IF EXISTS public.moderation_status;
DROP TYPE IF EXISTS public.participant_group;
DROP TYPE IF EXISTS public.checkin_verification_type;
DROP TYPE IF EXISTS public.mosque_verification_status;

-- 6. Drop internal privacy schema
DROP SCHEMA IF EXISTS app_private CASCADE;

-- Note: Custom NOLOGIN roles (rf_rpc_definer, rf_view_reader) are cluster-global.
-- Drop them manually only after confirming zero remaining owned objects or grants:
-- REVOKE USAGE ON SCHEMA public FROM rf_rpc_definer, rf_view_reader;
-- REVOKE rf_rpc_definer, rf_view_reader FROM postgres;
-- DROP ROLE IF EXISTS rf_rpc_definer;
-- DROP ROLE IF EXISTS rf_view_reader;

COMMIT;
