-- Append-only client-reported audit events. Identity is resolved on the server.
-- An event reports a client action; it is not proof that a database write occurred.
BEGIN;
CREATE TABLE IF NOT EXISTS public.server_audit_log (
  id bigserial PRIMARY KEY,
  clinic_id uuid NOT NULL,
  table_name text NOT NULL,
  operation text NOT NULL CHECK (operation IN ('insert','update','delete','view')),
  record_id text NOT NULL,
  summary text NOT NULL DEFAULT '',
  actor_id uuid,
  actor_name text NOT NULL DEFAULT 'کاربر سیستم',
  actor_role text,
  ip_address inet,
  user_agent text,
  event_source text NOT NULL DEFAULT 'client_reported',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.server_audit_log ADD COLUMN IF NOT EXISTS event_source text NOT NULL DEFAULT 'client_reported';
CREATE INDEX IF NOT EXISTS server_audit_log_clinic_created_idx ON public.server_audit_log(clinic_id,created_at DESC);
CREATE INDEX IF NOT EXISTS server_audit_log_table_record_idx ON public.server_audit_log(clinic_id,table_name,record_id);
ALTER TABLE public.server_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.server_audit_log FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_audit_log FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.server_audit_log TO authenticated;
DROP POLICY IF EXISTS clinic_read_own_audit ON public.server_audit_log;
CREATE POLICY clinic_read_own_audit ON public.server_audit_log FOR SELECT TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND (SELECT public.has_module_permission('/settings')));

CREATE OR REPLACE FUNCTION public.prevent_audit_log_modification() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION 'server_audit_log is append-only' USING ERRCODE='42501';
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_audit_log_modification() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS no_update_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_update_server_audit_log BEFORE UPDATE ON public.server_audit_log FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_modification();
DROP TRIGGER IF EXISTS no_delete_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_delete_server_audit_log BEFORE DELETE ON public.server_audit_log FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_modification();
DROP TRIGGER IF EXISTS no_truncate_server_audit_log ON public.server_audit_log;
CREATE TRIGGER no_truncate_server_audit_log BEFORE TRUNCATE ON public.server_audit_log FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_audit_log_modification();

CREATE OR REPLACE FUNCTION minadent_private.append_client_audit(
  p_table_name text,p_operation text,p_record_id text,p_summary text,p_user_agent text
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor public.users%ROWTYPE; event_id bigint;
BEGIN
  SELECT * INTO actor FROM public.users WHERE id=(SELECT auth.uid()) AND is_active IS TRUE;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'Active authenticated clinic profile required' USING ERRCODE='42501'; END IF;
  IF length(p_table_name)>128 OR length(p_record_id)>200 OR length(p_summary)>1000 OR length(p_user_agent)>512 THEN
    RAISE EXCEPTION 'Audit event exceeds size limit' USING ERRCODE='22001';
  END IF;
  INSERT INTO public.server_audit_log(clinic_id,table_name,operation,record_id,summary,actor_id,actor_name,actor_role,ip_address,user_agent,event_source)
  VALUES(actor.clinic_id,p_table_name,p_operation,p_record_id,coalesce(p_summary,''),actor.id,coalesce(actor.full_name,'کاربر سیستم'),actor.role,inet_client_addr(),p_user_agent,'client_reported')
  RETURNING id INTO event_id;
  RETURN event_id;
END;
$$;
REVOKE ALL ON FUNCTION minadent_private.append_client_audit(text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION minadent_private.append_client_audit(text,text,text,text,text) TO authenticated;

-- Preserve the existing RPC signature while ignoring caller-supplied identity/IP.
CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_table_name text,p_operation text,p_record_id text,p_summary text DEFAULT '',
  p_actor_name text DEFAULT NULL,p_actor_role text DEFAULT NULL,p_ip_address inet DEFAULT NULL,p_user_agent text DEFAULT NULL
) RETURNS bigint LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
  SELECT minadent_private.append_client_audit(p_table_name,p_operation,p_record_id,p_summary,p_user_agent)
$$;
REVOKE ALL ON FUNCTION public.write_audit_log(text,text,text,text,text,text,inet,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.write_audit_log(text,text,text,text,text,text,inet,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
