-- Mosque Admin dashboard (invite-based organizer access).
-- STATUS: written 2026-12-21, NOT yet applied. Apply before relying on
-- mosque-admin login/invites; app code degrades gracefully (no mosque
-- admins, Super Admin still sees all) until then.
--
-- APPLY NOTE: earlier migrations revoked CREATE on schema public from
-- rf_rpc_definer, so ALTER FUNCTION ... OWNER TO rf_rpc_definer fails
-- with 42501 unless CREATE is granted temporarily. When applying in the
-- SQL Editor run first:
--   GRANT CREATE ON SCHEMA public TO rf_rpc_definer;
-- then this file, then finally:
--   REVOKE CREATE ON SCHEMA public FROM rf_rpc_definer;
--
-- Why RPCs: app_private is not exposed through PostgREST, so the
-- service-role API client cannot read/write mosque_admins directly.
-- SECURITY DEFINER RPCs (owner rf_rpc_definer, execute only
-- service_role) are the narrow bridge, same pattern as audit RPCs.
-- Authorization (Super Admin allowlist / mosque-admin membership) is
-- checked server-side in the app before any RPC is called.

-- 1. Mosque admin invites (private schema, RLS on, no direct access).
CREATE TABLE IF NOT EXISTS app_private.mosque_admins (
  id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  mosque_id uuid NOT NULL,
  email text NOT NULL
    CONSTRAINT mosque_admins_email_check
    CHECK (
      email = pg_catalog.lower(pg_catalog.btrim(email))
      AND pg_catalog.char_length(email) BETWEEN 3 AND 120
      AND email LIKE '%@%'
    ),
  invited_by text NOT NULL
    CONSTRAINT mosque_admins_invited_by_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(invited_by)) BETWEEN 3 AND 120),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT mosque_admins_pkey PRIMARY KEY (id),
  CONSTRAINT mosque_admins_mosque_id_fkey
    FOREIGN KEY (mosque_id) REFERENCES public.mosques (id) ON DELETE CASCADE,
  CONSTRAINT mosque_admins_mosque_email_key UNIQUE (mosque_id, email)
);

CREATE INDEX IF NOT EXISTS idx_mosque_admins_email
  ON app_private.mosque_admins (email);

ALTER TABLE app_private.mosque_admins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE app_private.mosque_admins
  FROM PUBLIC, anon, authenticated, service_role, rf_view_reader;
GRANT SELECT, INSERT, DELETE ON TABLE app_private.mosque_admins TO rf_rpc_definer;

-- 2. RPC: list admins for given mosques (Super Admin view).
CREATE OR REPLACE FUNCTION public.admin_list_mosque_admins(p_mosque_ids uuid[])
RETURNS TABLE (mosque_id uuid, email text, invited_by text, created_at timestamptz)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.mosque_id, a.email, a.invited_by, a.created_at
  FROM app_private.mosque_admins a
  WHERE a.mosque_id = ANY (p_mosque_ids)
  ORDER BY a.created_at ASC;
$$;

ALTER FUNCTION public.admin_list_mosque_admins(uuid[]) OWNER TO rf_rpc_definer;

-- 3. RPC: invite (add) a mosque admin. Returns true if a row was added.
CREATE OR REPLACE FUNCTION public.admin_add_mosque_admin(
  p_mosque_id uuid,
  p_email text,
  p_invited_by text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inserted integer;
BEGIN
  INSERT INTO app_private.mosque_admins (mosque_id, email, invited_by)
  VALUES (
    p_mosque_id,
    pg_catalog.lower(pg_catalog.btrim(p_email)),
    pg_catalog.lower(pg_catalog.btrim(p_invited_by))
  )
  ON CONFLICT (mosque_id, email) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted > 0;
END;
$$;

ALTER FUNCTION public.admin_add_mosque_admin(uuid, text, text) OWNER TO rf_rpc_definer;

-- 4. RPC: remove a mosque admin. Returns true if a row was removed.
CREATE OR REPLACE FUNCTION public.admin_remove_mosque_admin(
  p_mosque_id uuid,
  p_email text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM app_private.mosque_admins
  WHERE mosque_id = p_mosque_id
    AND email = pg_catalog.lower(pg_catalog.btrim(p_email));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

ALTER FUNCTION public.admin_remove_mosque_admin(uuid, text) OWNER TO rf_rpc_definer;

-- 5. RPC: mosque ids an email administers (login access check).
CREATE OR REPLACE FUNCTION public.mosque_admin_mosque_ids(p_email text)
RETURNS TABLE (mosque_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.mosque_id
  FROM app_private.mosque_admins a
  WHERE a.email = pg_catalog.lower(pg_catalog.btrim(p_email));
$$;

ALTER FUNCTION public.mosque_admin_mosque_ids(text) OWNER TO rf_rpc_definer;

-- 6. Execute only for service_role.
REVOKE ALL ON FUNCTION public.admin_list_mosque_admins(uuid[])
  FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON FUNCTION public.admin_add_mosque_admin(uuid, text, text)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON FUNCTION public.admin_remove_mosque_admin(uuid, text)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
REVOKE ALL ON FUNCTION public.mosque_admin_mosque_ids(text)
  FROM PUBLIC, anon, authenticated, rf_view_reader;
GRANT EXECUTE ON FUNCTION public.admin_list_mosque_admins(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_add_mosque_admin(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_remove_mosque_admin(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.mosque_admin_mosque_ids(text) TO service_role;
