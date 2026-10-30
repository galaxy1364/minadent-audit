-- Resolve inspected policy overlaps without widening authorization. Preserve
-- constraint-backed unique indexes; remove only the confirmed redundant copies.
BEGIN;
DROP POLICY IF EXISTS clinic_authenticated_write ON public.custom_roles;
CREATE POLICY custom_roles_insert ON public.custom_roles FOR INSERT TO authenticated
WITH CHECK (clinic_id=(SELECT public.app_clinic_id()) AND (SELECT public.current_staff_role()) IN ('owner','manager'));
CREATE POLICY custom_roles_update ON public.custom_roles FOR UPDATE TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND (SELECT public.current_staff_role()) IN ('owner','manager'))
WITH CHECK (clinic_id=(SELECT public.app_clinic_id()) AND (SELECT public.current_staff_role()) IN ('owner','manager'));
CREATE POLICY custom_roles_delete ON public.custom_roles FOR DELETE TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND (SELECT public.current_staff_role()) IN ('owner','manager'));

-- The old clinic-only ALL policy OR-ed around the module permission gate.
DROP POLICY IF EXISTS booking_requests_clinic_isolation ON public.online_booking_requests;

DROP POLICY IF EXISTS push_subscriptions_owner_all ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_admin_read ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_admin_delete ON public.push_subscriptions;
CREATE POLICY push_read ON public.push_subscriptions FOR SELECT TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND
  ((user_id=(SELECT auth.uid()) AND (SELECT public.has_module_permission('/reminders'))) OR (SELECT public.current_staff_role()) IN ('owner','manager')));
CREATE POLICY push_insert ON public.push_subscriptions FOR INSERT TO authenticated
WITH CHECK (clinic_id=(SELECT public.app_clinic_id()) AND user_id=(SELECT auth.uid()) AND (SELECT public.has_module_permission('/reminders')));
CREATE POLICY push_update ON public.push_subscriptions FOR UPDATE TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND user_id=(SELECT auth.uid()) AND (SELECT public.has_module_permission('/reminders')))
WITH CHECK (clinic_id=(SELECT public.app_clinic_id()) AND user_id=(SELECT auth.uid()) AND (SELECT public.has_module_permission('/reminders')));
CREATE POLICY push_delete ON public.push_subscriptions FOR DELETE TO authenticated
USING (clinic_id=(SELECT public.app_clinic_id()) AND
  ((user_id=(SELECT auth.uid()) AND (SELECT public.has_module_permission('/reminders'))) OR (SELECT public.current_staff_role()) IN ('owner','manager')));

DROP INDEX IF EXISTS public.manual_reminders_patient_idx;
DROP INDEX IF EXISTS public.role_permissions_clinic_role_module_uidx;

-- Every uncovered foreign key reported by the live advisor is single-column.
-- Check the leading index column, validity and predicate before adding one.
DO $indexes$
DECLARE fk record; col text;
BEGIN
  FOR fk IN SELECT c.conrelid,c.conname,c.conkey,n.nspname,t.relname FROM pg_constraint c
    JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
    WHERE c.contype='f' AND n.nspname='public' AND cardinality(c.conkey)=1
      AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid AND i.indisvalid AND i.indpred IS NULL AND i.indkey[0]=c.conkey[1])
  LOOP
    SELECT attname INTO col FROM pg_attribute WHERE attrelid=fk.conrelid AND attnum=fk.conkey[1];
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I.%I(%I)',left('audit_fk_'||fk.relname||'_'||col,63),fk.nspname,fk.relname,col);
  END LOOP;
END;
$indexes$;
COMMIT;
