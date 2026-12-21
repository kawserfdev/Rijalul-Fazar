-- Super Admin dashboard support (phase ক).
-- STATUS: written 2026-12-21, NOT yet applied. Apply before relying on
-- organizer-contact display or audit logging; app code degrades
-- gracefully (contacts null, audit no-op) until then.
--
-- Why RPCs: app_private is not exposed through PostgREST, so the
-- service-role API client cannot read contacts or write audit rows
-- directly. SECURITY DEFINER RPCs (owner rf_rpc_definer, execute only
-- service_role) are the narrow bridge, same pattern as earlier RPCs.

-- 1. Audit log (private schema, RLS on, no anon/authenticated access).
CREATE TABLE IF NOT EXISTS app_private.audit_log (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  actor_email text NOT NULL
    CONSTRAINT audit_log_actor_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(actor_email)) BETWEEN 3 AND 120),
  action text NOT NULL
    CONSTRAINT audit_log_action_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(action)) BETWEEN 1 AND 80),
  entity text NOT NULL
    CONSTRAINT audit_log_entity_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(entity)) BETWEEN 1 AND 40),
  entity_id text NOT NULL
    CONSTRAINT audit_log_entity_id_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(entity_id)) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT audit_log_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
  ON app_private.audit_log (created_at DESC);

ALTER TABLE app_private.audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE app_private.audit_log
  FROM PUBLIC, anon, authenticated, service_role, rf_view_reader;
GRANT INSERT, SELECT ON TABLE app_private.audit_log TO rf_rpc_definer;

-- 2. Admin RPC: read organizer contacts for pending mosques.
CREATE OR REPLACE FUNCTION public.admin_get_mosque_contacts(p_mosque_ids uuid[])
RETURNS TABLE (mosque_id uuid, organizer_contact text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT c.mosque_id, c.organizer_contact
  FROM app_private.mosque_submission_contacts c
  WHERE c.mosque_id = ANY (p_mosque_ids);
$$;

ALTER FUNCTION public.admin_get_mosque_contacts(uuid[]) OWNER TO rf_rpc_definer;

-- 3. Admin RPC: write an audit row.
CREATE OR REPLACE FUNCTION public.admin_write_audit_log(
  p_actor_email text,
  p_action text,
  p_entity text,
  p_entity_id text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO app_private.audit_log (actor_email, action, entity, entity_id)
  VALUES (p_actor_email, p_action, p_entity, p_entity_id);
$$;

ALTER FUNCTION public.admin_write_audit_log(text, text, text, text)
  OWNER TO rf_rpc_definer;

-- Definer needs contact read for the RPC above.
GRANT SELECT ON TABLE app_private.mosque_submission_contacts TO rf_rpc_definer;

REVOKE ALL ON FUNCTION public.admin_get_mosque_contacts(uuid[])
  FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON FUNCTION public.admin_write_audit_log(text, text, text, text)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT EXECUTE ON FUNCTION public.admin_get_mosque_contacts(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_write_audit_log(text, text, text, text)
  TO service_role;

-- 4. Service-role table privileges the admin dashboard needs.
--    (Earlier migrations granted service_role only mosques ALL and
--    district_daily_stats SELECT; pledges/daily_checkins had none, so
--    admin counts/moderation would fail despite RLS bypass.)
GRANT SELECT, UPDATE ON TABLE public.pledges TO service_role;
GRANT SELECT ON TABLE public.daily_checkins TO service_role;
