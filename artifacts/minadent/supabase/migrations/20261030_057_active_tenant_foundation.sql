-- Production foundation shared by both Minadent clients.
-- Existing unattributable logs remain intact with NULL clinic_id and are not
-- exposed through the client API. Service writers must explicitly supply clinic_id.
BEGIN;

CREATE SCHEMA IF NOT EXISTS minadent_private;
REVOKE ALL ON SCHEMA minadent_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA minadent_private TO authenticated, service_role;

-- The definer lookup avoids recursively querying users through its own RLS.
-- The schema is not an exposed API schema; every lookup binds to auth.uid().
CREATE OR REPLACE FUNCTION minadent_private.active_clinic_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.clinic_id FROM public.users u
  WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
$$;
CREATE OR REPLACE FUNCTION minadent_private.active_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.role FROM public.users u
  WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
$$;
CREATE OR REPLACE FUNCTION minadent_private.module_allowed(p_module text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
      AND (u.role = 'owner' OR EXISTS (
        SELECT 1 FROM public.role_permissions rp
        WHERE rp.clinic_id = u.clinic_id AND rp.role_key = u.role
          AND rp.module_path = p_module AND rp.allowed IS TRUE
      ))
  )
$$;
REVOKE ALL ON FUNCTION minadent_private.active_clinic_id(), minadent_private.active_role(), minadent_private.module_allowed(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION minadent_private.active_clinic_id(), minadent_private.active_role(), minadent_private.module_allowed(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.app_clinic_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT minadent_private.active_clinic_id() $$;
CREATE OR REPLACE FUNCTION public.current_clinic_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT minadent_private.active_clinic_id() $$;
CREATE OR REPLACE FUNCTION public.current_user_clinic_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT minadent_private.active_clinic_id() $$;
CREATE OR REPLACE FUNCTION public.current_staff_role() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT minadent_private.active_role() $$;
CREATE OR REPLACE FUNCTION public.has_module_permission(p_module text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT minadent_private.module_allowed(p_module) $$;
REVOKE ALL ON FUNCTION public.app_clinic_id(), public.current_clinic_id(), public.current_user_clinic_id(), public.current_staff_role(), public.has_module_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_clinic_id(), public.current_clinic_id(), public.current_user_clinic_id(), public.current_staff_role(), public.has_module_permission(text) TO authenticated, service_role;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
-- Remove old permissive policies rather than OR-ing new boundaries with them.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' LOOP
    EXECUTE format('DROP POLICY %I ON public.users', p.policyname);
  END LOOP;
END $$;
REVOKE ALL ON public.users FROM PUBLIC, anon, authenticated;
-- Both clients read their own auth profile and let the owner toggle a linked
-- staff login via UPDATE(is_active). Neither client edits authorization fields.
GRANT SELECT ON public.users TO authenticated;
GRANT UPDATE (full_name, is_active) ON public.users TO authenticated;
CREATE POLICY users_read_profile ON public.users FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()) OR
  (clinic_id = (SELECT public.app_clinic_id()) AND (SELECT public.current_staff_role()) = 'owner'));
CREATE POLICY users_update_profile ON public.users FOR UPDATE TO authenticated
USING (clinic_id = (SELECT public.app_clinic_id()) AND
  (id = (SELECT auth.uid()) OR (SELECT public.current_staff_role()) = 'owner'))
WITH CHECK (clinic_id = (SELECT public.app_clinic_id()) AND
  (id = (SELECT auth.uid()) OR (SELECT public.current_staff_role()) = 'owner'));

CREATE OR REPLACE FUNCTION public.prevent_unauthorized_role_change() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  -- Use the real database role, not user-editable or absent JWT claims.
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.clinic_id IS DISTINCT FROM OLD.clinic_id
    OR NEW.role IS DISTINCT FROM OLD.role OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
    OR NEW.staff_id IS DISTINCT FROM OLD.staff_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Authorization profile fields require trusted server administration' USING ERRCODE = '42501';
  END IF;
  IF NEW.is_active IS DISTINCT FROM OLD.is_active AND
    ((SELECT public.current_staff_role()) IS DISTINCT FROM 'owner' OR OLD.id = (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'Only an active clinic owner may change another login status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.prevent_unauthorized_role_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.users;
CREATE TRIGGER trg_prevent_role_escalation BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.prevent_unauthorized_role_change();

ALTER TABLE public.sms_logs ADD COLUMN IF NOT EXISTS clinic_id uuid;
ALTER TABLE public.notification_logs ADD COLUMN IF NOT EXISTS clinic_id uuid;
CREATE INDEX IF NOT EXISTS sms_logs_clinic_sent_idx ON public.sms_logs (clinic_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS notification_logs_clinic_sent_idx ON public.notification_logs (clinic_id, sent_at DESC);
ALTER TABLE public.sms_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('sms_logs', 'notification_logs') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;
REVOKE ALL ON public.sms_logs, public.notification_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sms_logs, public.notification_logs TO authenticated;
GRANT SELECT, INSERT ON public.sms_logs, public.notification_logs TO service_role;
CREATE POLICY sms_logs_read_clinic ON public.sms_logs FOR SELECT TO authenticated
USING (clinic_id = (SELECT public.app_clinic_id()) AND
  ((SELECT public.has_module_permission('/sms')) OR (SELECT public.has_module_permission('/patients'))));
CREATE POLICY notification_logs_read_clinic ON public.notification_logs FOR SELECT TO authenticated
USING (clinic_id = (SELECT public.app_clinic_id()) AND
  ((SELECT public.has_module_permission('/sms')) OR (SELECT public.has_module_permission('/patients'))));

ALTER TABLE public.consent_forms ADD COLUMN IF NOT EXISTS signature_data text;
ALTER TABLE public.consent_forms ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
NOTIFY pgrst, 'reload schema';
COMMIT;
