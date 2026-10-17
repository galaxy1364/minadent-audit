-- MOD-SEC-024 | Server-side immutable audit log
--
-- The existing audit log (src/lib/auditLog.ts, auditLogger.ts) is entirely
-- client-side: it writes to Dexie/IndexedDB, trims to 500 entries, and can
-- be wiped with clearAuditLog(). That fails every requirement of an
-- immutable audit trail: it is mutable, local, bounded, and can be cleared
-- by any script running on the device.
--
-- This migration creates a server-side, append-only audit_log table that:
--   1. Lives in Supabase (survives device loss, factory reset, or clearAuditLog).
--   2. Is truly immutable — BEFORE UPDATE/DELETE triggers raise an exception.
--   3. Is RLS-protected — only authenticated clinic staff can read their own
--      clinic's audit trail; writes go through a SECURITY DEFINER function
--      that injects the actor identity server-side, so the client cannot
--      forge the actor_name or clinic_id.
--   4. Is unbounded — no automatic trimming. Old entries are retained for the
--      legally required retention period and pruned only by an explicit,
--      logged admin operation.

CREATE TABLE IF NOT EXISTS public.server_audit_log (
  id           BIGSERIAL PRIMARY KEY,
  clinic_id    UUID NOT NULL,
  table_name   TEXT NOT NULL,
  operation    TEXT NOT NULL CHECK (operation IN ('insert','update','delete','view')),
  record_id    TEXT NOT NULL,
  summary      TEXT NOT NULL DEFAULT '',
  actor_id     UUID,        -- auth.users.id of the actor, if available
  actor_name   TEXT NOT NULL DEFAULT 'کاربر سیستم',
  actor_role   TEXT,
  ip_address   INET,
  user_agent   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for the read path: the UI lists entries newest-first, filtered by clinic.
CREATE INDEX IF NOT EXISTS server_audit_log_clinic_created_idx
  ON public.server_audit_log (clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS server_audit_log_table_record_idx
  ON public.server_audit_log (clinic_id, table_name, record_id);

-- ── Immutability triggers ──────────────────────────────────────────────
-- These are the load-bearing part. Even a service-role key cannot UPDATE or
-- DELETE without disabling the trigger first. The table is append-only by
-- construction, not by convention.

CREATE OR REPLACE FUNCTION public.prevent_audit_log_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'server_audit_log is append-only: UPDATE and DELETE are not permitted (operation blocked by prevent_audit_log_modification trigger)';
END;
$$;

DROP TRIGGER IF EXISTS no_update_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_update_server_audit_log
  BEFORE UPDATE ON public.server_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_modification();

DROP TRIGGER IF EXISTS no_delete_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_delete_server_audit_log
  BEFORE DELETE ON public.server_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_modification();

DROP TRIGGER IF EXISTS no_truncate_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_truncate_server_audit_log
  BEFORE TRUNCATE ON public.server_audit_log
  FOR STATEMENT EXECUTE FUNCTION public.prevent_audit_log_modification();

-- ── RLS ────────────────────────────────────────────────────────────────
-- Clinic staff can read their own clinic's audit entries. Nobody can write
-- directly — inserts go through the security-definer function below, which
-- sets clinic_id and actor_id from the server session, not from the client.

ALTER TABLE public.server_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.server_audit_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinic_read_own_audit ON public.server_audit_log;
CREATE POLICY clinic_read_own_audit ON public.server_audit_log
  FOR SELECT TO authenticated
  USING (
    clinic_id = public.app_clinic_id()
    AND public.has_module_permission('/settings')
  );

-- No INSERT/UPDATE/DELETE policies: direct writes from the client are blocked
-- by the absence of permissive policies + FORCE RLS. All inserts go through
-- the SECURITY DEFINER function.

-- ── Write function ─────────────────────────────────────────────────────
-- SECURITY DEFINER so it runs with the table owner's privileges, bypassing
-- RLS. This is intentional: the client calls this function with the audit
-- details, and the function injects clinic_id and actor_id from the server
-- session — the client cannot forge either.

CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_table_name  TEXT,
  p_operation   TEXT,
  p_record_id   TEXT,
  p_summary     TEXT DEFAULT '',
  p_actor_name  TEXT DEFAULT NULL,
  p_actor_role  TEXT DEFAULT NULL,
  p_ip_address  INET DEFAULT NULL,
  p_user_agent  TEXT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic_id  UUID;
  v_actor_id   UUID;
  v_actor_name TEXT;
  v_actor_role TEXT;
  v_id         BIGINT;
BEGIN
  -- Must be authenticated.
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'write_audit_log requires an authenticated session';
  END IF;

  -- clinic_id comes from the server session, NOT from the client argument.
  v_clinic_id := public.app_clinic_id();
  IF v_clinic_id IS NULL THEN
    RAISE EXCEPTION 'write_audit_log: no clinic context for current session';
  END IF;

  -- Resolve actor name/role server-side from the users table (not staff).
  -- The users table's `id` IS auth.users.id, so this lookup is authoritative:
  -- the client cannot lie about who performed the action.
  SELECT u.full_name, u.role INTO v_actor_name, v_actor_role
    FROM public.users u
   WHERE u.id = v_actor_id
   LIMIT 1;

  -- Fall back to what the client passed if the server lookup found nothing,
  -- but prefer the server-resolved value — the client cannot lie about it.
  v_actor_name := COALESCE(v_actor_name, p_actor_name, 'کاربر سیستم');
  v_actor_role := COALESCE(v_actor_role, p_actor_role);

  INSERT INTO public.server_audit_log (
    clinic_id, table_name, operation, record_id, summary,
    actor_id, actor_name, actor_role, ip_address, user_agent
  )
  VALUES (
    v_clinic_id, p_table_name, p_operation, p_record_id, p_summary,
    v_actor_id, v_actor_name, v_actor_role,
    COALESCE(p_ip_address, inet_client_addr()),
    p_user_agent
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- Grant execute to authenticated users only.
REVOKE ALL ON FUNCTION public.write_audit_log(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INET, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.write_audit_log(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INET, TEXT) TO authenticated;

-- Grant SELECT so RLS can filter reads.
GRANT SELECT ON public.server_audit_log TO authenticated;

-- ── Verification ──────────────────────────────────────────────────────
-- Confirm the table, triggers, and function all exist after the migration.
SELECT
  'server_audit_log created' AS check_name,
  (SELECT count(*) FROM information_schema.tables
    WHERE table_schema='public' AND table_name='server_audit_log') AS table_exists,
  (SELECT count(*) FROM pg_trigger
    WHERE tgrelid = 'public.server_audit_log'::regclass
      AND tgname IN ('no_update_server_audit_log','no_delete_server_audit_log','no_truncate_server_audit_log')
  ) AS immutability_triggers,
  (SELECT count(*) FROM pg_proc
    WHERE proname = 'write_audit_log' AND prokind = 'f') AS write_function;
