-- 048_push_reminder_dedup
--
-- WHY: send-clinical-reminders pushes an alert to staff devices before
-- attempting SMS, but the only "already handled" flag (reminder_sent_at)
-- is set exclusively on SMS success. For an item whose SMS attempt fails
-- (or whose patient has no phone), reminder_sent_at never gets set, so the
-- hourly cron kept re-selecting the same row and re-pushing the same
-- clinical alert every hour indefinitely. Push delivery needs its own
-- "already sent" flag, independent of SMS outcome.
ALTER TABLE lab_orders
  ADD COLUMN IF NOT EXISTS push_sent_at timestamptz;

ALTER TABLE implant_cases
  ADD COLUMN IF NOT EXISTS push_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS push_stage text;

ALTER TABLE manual_reminders
  ADD COLUMN IF NOT EXISTS push_sent_at timestamptz;
