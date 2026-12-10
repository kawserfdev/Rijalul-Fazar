-- Phase 1B-D Migration 1: Dedicated NOLOGIN roles, internal app_private schema,
-- configurable aggregate privacy threshold, and default-privilege hardening.

-- 1. Create dedicated NOLOGIN, NOBYPASSRLS roles for least-privilege ownership.
--    Neither service_role nor postgres may own runtime-exposed SECURITY DEFINER
--    RPCs or public read views.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'rf_rpc_definer'
  ) THEN
    CREATE ROLE rf_rpc_definer
      NOLOGIN
      NOINHERIT
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOREPLICATION
      NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'rf_view_reader'
  ) THEN
    CREATE ROLE rf_view_reader
      NOLOGIN
      NOINHERIT
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOREPLICATION
      NOBYPASSRLS;
  END IF;
END
$$;

-- Ensure migration execution role (postgres) has membership required for
-- ALTER FUNCTION/VIEW ... OWNER TO across PostgreSQL 15-17.
GRANT rf_rpc_definer, rf_view_reader TO postgres;

-- 2. Internal-only schema excluded from PostgREST API exposure.
CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated, service_role, rf_rpc_definer;
GRANT USAGE ON SCHEMA app_private TO rf_view_reader;

-- Configurable privacy threshold table (internal only; never exposed to PostgREST).
CREATE TABLE IF NOT EXISTS app_private.privacy_thresholds (
  setting_key text PRIMARY KEY,
  min_public_count integer NOT NULL
    CONSTRAINT privacy_thresholds_min_public_count_check CHECK (min_public_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

INSERT INTO app_private.privacy_thresholds (setting_key, min_public_count)
VALUES ('district_daily_stats_min_count', 5)
ON CONFLICT (setting_key) DO NOTHING;

-- 3. Harden schema privileges on public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated, rf_rpc_definer, rf_view_reader;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role, rf_rpc_definer, rf_view_reader;

-- 4. Revoke default privileges for future objects created by postgres.
--    Note: ALTER DEFAULT PRIVILEGES FOR ROLE postgres applies ONLY to objects
--    created by postgres; every migration still applies explicit per-object
--    REVOKE/GRANT statements regardless of owner.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TYPES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  REVOKE ALL ON TYPES FROM PUBLIC, anon, authenticated;
