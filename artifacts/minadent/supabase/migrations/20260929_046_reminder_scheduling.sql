-- 046_reminder_scheduling
--
-- WHY: an audit found every reminder category (appointments, lab pickups,
-- implant follow-ups, manual clinical alarms) only ever fired while a page
-- was open in a browser (ClinicalAlarmCenter polling, Reminders.tsx
-- recompute-on-load). The only real server-side job was
-- send-daily-reminders, and it only covered appointments. This migration
-- adds the missing plumbing so a server-side cron can reach every category,
-- track whether a reminder was actually delivered, and honour the
-- clinic-configurable lead time instead of a client-only display filter.
--
-- 1. Delivery/audit columns so staff can see whether a reminder for a
--    lab order / implant stage / manual reminder was actually sent, not
--    just displayed.
ALTER TABLE lab_orders
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_status text;

ALTER TABLE implant_cases
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_stage text,
  ADD COLUMN IF NOT EXISTS reminder_status text;

ALTER TABLE manual_reminders
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_status text;

-- 2. Clinic-wide lead-time setting: the "آستانه‌ی هشدار فوری" control in
-- Reminders.tsx used to be a purely local (per-device) display threshold.
-- It's now the same clinic_settings row the scheduler reads, so changing
-- it in the UI actually changes when the server-side reminders fire.
INSERT INTO clinic_settings (clinic_id, key, value)
VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'reminder_lead_days', '{"value": 3}')
ON CONFLICT (clinic_id, key) DO NOTHING;

-- 3. pg_cron + pg_net so Postgres itself can wake up on a schedule and
-- call the Edge Functions, instead of a scheduled trigger relying on
-- someone's Dashboard configuration that nobody can see or verify from
-- the codebase.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 4. Generic trigger: reads the project URL + service role key from
-- Supabase Vault (populated once, out of band, by the
-- apply-reminder-scheduling Edge Function so the real key never has to be
-- committed to source control — ALTER DATABASE ... SET custom GUCs is not
-- available to the non-superuser "postgres" role on managed Supabase, so
-- Vault is used instead) and POSTs to the named Edge Function.
CREATE OR REPLACE FUNCTION public.trigger_reminder_function(function_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
  project_url  text;
  service_key  text;
BEGIN
  -- Hard allow-list: this function holds the service-role key, so it must
  -- never be a generic "POST anything with our service key" primitive.
  IF function_name NOT IN ('send-daily-reminders', 'send-clinical-reminders') THEN
    RAISE EXCEPTION 'trigger_reminder_function: % is not an allowed target', function_name;
  END IF;

  SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name = 'reminder_supabase_url';
  SELECT decrypted_secret INTO service_key FROM vault.decrypted_secrets WHERE name = 'reminder_service_role_key';

  IF project_url IS NULL OR project_url = '' OR service_key IS NULL OR service_key = '' THEN
    RAISE WARNING 'trigger_reminder_function(%): vault secrets reminder_supabase_url / reminder_service_role_key not configured, skipping', function_name;
    RETURN;
  END IF;

  PERFORM net.http_post(
    url     := project_url || '/functions/v1/' || function_name,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body := '{}'::jsonb
  );
END;
$$;

-- Lock the function down: SECURITY DEFINER + Vault-held service-role key
-- means anyone able to call this (e.g. via PostgREST RPC as anon/
-- authenticated, since PostgreSQL grants EXECUTE to PUBLIC by default)
-- could trigger service-role-authenticated requests on demand. Only the
-- role that owns it (postgres, the same role pg_cron jobs run as) may
-- call it.
REVOKE ALL ON FUNCTION public.trigger_reminder_function(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trigger_reminder_function(text) FROM anon, authenticated;

-- 5. Register the actual cron jobs (idempotent — unschedule then
-- reschedule so re-running this migration doesn't duplicate jobs).
DO $$
BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'send-daily-appointment-reminders';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'send-clinical-reminders-hourly';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Appointments: once a day at 04:00 UTC (08:30 Tehran), matching the
-- window send-daily-reminders already assumes.
SELECT cron.schedule(
  'send-daily-appointment-reminders',
  '0 4 * * *',
  $$ SELECT public.trigger_reminder_function('send-daily-reminders') $$
);

-- Lab pickups, implant follow-ups, manual clinical alarms: hourly. These
-- don't have a single "the day before" moment like appointments do — a lab
-- order can arrive at any hour — so the function itself is responsible for
-- only sending once per due item (idempotency via reminder_sent_at).
SELECT cron.schedule(
  'send-clinical-reminders-hourly',
  '0 * * * *',
  $$ SELECT public.trigger_reminder_function('send-clinical-reminders') $$
);
