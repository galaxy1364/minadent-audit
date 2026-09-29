-- 049_push_subscriptions_admin_access
--
-- WHY: migration 047 scoped push_subscriptions RLS to
-- `user_id = auth.uid()` only — a device can see/remove itself, and
-- nothing else. There was no way for an owner/manager to see the list of
-- devices registered for the whole clinic, or to revoke one remotely
-- (lost phone, staff departure, reinstalled browser). This adds a second
-- policy, alongside the existing owner-of-the-row one, granting
-- owner/manager clinic-wide SELECT + DELETE.
--
-- Only SELECT/DELETE, not INSERT/UPDATE — an admin views and revokes
-- devices, but never fabricates or edits another person's subscription
-- (the actual subscribe flow always upserts as the signed-in device's own
-- user_id, via the existing owner policy).

DROP POLICY IF EXISTS push_subscriptions_admin_read ON push_subscriptions;
CREATE POLICY push_subscriptions_admin_read ON push_subscriptions
  FOR SELECT
  TO authenticated
  USING (
    clinic_id = app_clinic_id()
    AND current_staff_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS push_subscriptions_admin_delete ON push_subscriptions;
CREATE POLICY push_subscriptions_admin_delete ON push_subscriptions
  FOR DELETE
  TO authenticated
  USING (
    clinic_id = app_clinic_id()
    AND current_staff_role() IN ('owner', 'manager')
  );
