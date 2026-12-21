-- Super Admin phase 1: Fajr jamaat time + audit log viewer RPC.
-- STATUS: written 2026-12-21, NOT yet applied. Apply before relying on
-- jamaat-time editing or the audit viewer; app code degrades gracefully
-- (jamaat time hidden, audit section empty) until then.
-- APPLY NOTE: run first:  GRANT CREATE ON SCHEMA public TO rf_rpc_definer;
-- then this file, then:   REVOKE CREATE ON SCHEMA public FROM rf_rpc_definer;

ALTER TABLE public.mosques
  ADD COLUMN IF NOT EXISTS fajr_jamaat_time time NULL;

CREATE OR REPLACE FUNCTION public.admin_list_audit_log(p_limit integer DEFAULT 50)
RETURNS TABLE (actor_email text, action text, entity text, entity_id text, created_at timestamptz)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.actor_email, a.action, a.entity, a.entity_id, a.created_at
  FROM app_private.audit_log a
  ORDER BY a.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
$$;

ALTER FUNCTION public.admin_list_audit_log(integer) OWNER TO rf_rpc_definer;
REVOKE ALL ON FUNCTION public.admin_list_audit_log(integer)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT EXECUTE ON FUNCTION public.admin_list_audit_log(integer) TO service_role;
