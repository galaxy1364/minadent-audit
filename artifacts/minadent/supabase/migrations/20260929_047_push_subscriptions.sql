-- 047_push_subscriptions
--
-- WHY: notifications.ts (see its header comment) was honest that it can
-- only show a Web Notification while the app is open or briefly
-- backgrounded — it has no way to wake a fully-closed app or reach a
-- phone that isn't actively viewing the page. This migration adds the
-- storage side of real Web Push: a table of browser push subscriptions
-- (one per device a user opted in on), so a server-side job (Edge
-- Function, using VAPID-signed Web Push) can deliver a notification to a
-- closed app the same way send-daily-reminders/send-clinical-reminders
-- already deliver SMS.

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id    uuid NOT NULL DEFAULT 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint     text NOT NULL UNIQUE,
  p256dh       text NOT NULL,
  auth_key     text NOT NULL,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_clinic_idx ON push_subscriptions (clinic_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Every login in this app is real Supabase Auth (src/lib/auth.ts), so
-- subscriptions are scoped to the signed-in user, not just the clinic — a
-- device belongs to whichever staff member registered it, and only that
-- user (or the service role, used by the sending Edge Function) should be
-- able to read/manage it. It is NOT enough to require "any authenticated
-- Supabase user": an authenticated account with no matching `users` row,
-- or an active row with no reminders access, has no business receiving
-- push notifications containing patient names/treatment details — the
-- same has_module_permission('/reminders') gate migration 040 put on
-- manual_reminders applies here for the same reason.
DROP POLICY IF EXISTS push_subscriptions_owner_all ON push_subscriptions;
CREATE POLICY push_subscriptions_owner_all ON push_subscriptions
  FOR ALL
  TO authenticated
  USING      (user_id = auth.uid() AND has_module_permission('/reminders'))
  WITH CHECK (
    user_id = auth.uid()
    AND clinic_id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
    AND has_module_permission('/reminders')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions TO authenticated;
