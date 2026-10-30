-- A02: private, tenant-bound invalidation channels. No clinical rows are sent.
-- Prepared locally; deploy only after reviewing against the target database.
-- Supabase CLI is unavailable in the audit environment, so this follows the
-- repository's existing YYYYMMDD_NNN migration naming convention.
-- Realtime Settings: disable "Allow public access" separately in the dashboard.
-- Do NOT ALTER realtime.messages ENABLE ROW LEVEL SECURITY: the platform owns it.

BEGIN;

-- PostgreSQL combines permissive policies with OR. A restrictive boundary is
-- also necessary so a pre-existing broad authenticated policy cannot bypass
-- the membership/topic check below.
DROP POLICY IF EXISTS minadent_private_topic_boundary ON realtime.messages;
CREATE POLICY minadent_private_topic_boundary
  ON realtime.messages AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (
    extension = 'broadcast'
    AND EXISTS (
      SELECT 1 FROM public.users AS staff
      WHERE staff.id = (SELECT auth.uid())
        AND staff.is_active IS TRUE
        AND (SELECT realtime.topic()) = 'clinic:' || staff.clinic_id::text || ':changes'
    )
  )
  WITH CHECK (
    extension = 'broadcast'
    AND EXISTS (
      SELECT 1 FROM public.users AS staff
      WHERE staff.id = (SELECT auth.uid())
        AND staff.is_active IS TRUE
        AND (SELECT realtime.topic()) = 'clinic:' || staff.clinic_id::text || ':changes'
    )
  );

DROP POLICY IF EXISTS minadent_private_receive ON realtime.messages;
CREATE POLICY minadent_private_receive
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    extension = 'broadcast'
    AND EXISTS (
      SELECT 1 FROM public.users AS staff
      WHERE staff.id = (SELECT auth.uid())
        AND staff.is_active IS TRUE
        AND (SELECT realtime.topic()) = 'clinic:' || staff.clinic_id::text || ':changes'
    )
  );

DROP POLICY IF EXISTS minadent_private_send ON realtime.messages;
CREATE POLICY minadent_private_send
  ON realtime.messages FOR INSERT TO authenticated
  WITH CHECK (
    extension = 'broadcast'
    AND EXISTS (
      SELECT 1 FROM public.users AS staff
      WHERE staff.id = (SELECT auth.uid())
        AND staff.is_active IS TRUE
        AND (SELECT realtime.topic()) = 'clinic:' || staff.clinic_id::text || ':changes'
    )
  );

COMMIT;
