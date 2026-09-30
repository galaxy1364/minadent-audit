-- MOD-SEC-024 | Harden the public booking form's anonymous INSERT
--
-- Found by the 2026-09-30 audit. `online_booking_requests` is the only table
-- in the schema that legitimately accepts writes from `anon`, and the audit
-- confirmed the write path is wide open:
--
--   src/pages/PublicBooking.tsx:73
--     supabase.from('online_booking_requests').insert({...})
--
-- reached from the browser with the anon key, whose only guard is a
-- client-side `disabled={submitting}` (PublicBooking.tsx:257) that anyone can
-- bypass by not using the form at all. The policy from migration 018 is
-- `FOR INSERT TO anon WITH CHECK (true)`, and the table has no column length
-- limits — so a single scripted request can store a multi-megabyte `reason`,
-- repeatedly, into a table the clinic has to pay to store and staff have to
-- scroll past.
--
-- What this migration fixes here:
--   1. Column length limits, so one request cannot blow up the table.
--   2. clinic_id must equal this clinic, so the public form cannot be used to
--      write into another tenant's queue.
--   3. Phone must look like a phone number, so the queue is not filled with
--      junk the reminder system will later try to SMS.
--   4. The staff policy is also tightened from USING (true) to the same
--      per-module gate the rest of the schema uses.
--
-- What this migration does NOT fix, and it would be wrong to claim it does:
-- a per-IP rate limit. Postgres cannot see the caller's address behind
-- Supabase's connection pooler — `inet_client_addr()` is the pooler, not the
-- visitor — so a real rate limit has to live in an Edge Function in front of
-- this table, or at the Vercel/WAF layer. The length caps below cap the cost
-- of any single request; they do not cap the number of requests. That work is
-- tracked in docs/AUDIT-2026-09-30.md and is not silently "done" here.

-- ── 1 & 2 & 3: length, clinic and format constraints ──────────────────────
-- Named constraints so re-running is a no-op rather than a duplicate error.
DO $limits$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_full_name_len') THEN
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_full_name_len CHECK (char_length(full_name) BETWEEN 2 AND 120);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_phone_len') THEN
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_phone_len
      CHECK (char_length(phone) BETWEEN 7 AND 24);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_phone_format') THEN
    -- Iranian mobile and landline, optionally with +98 or 0098 prefix. The
    -- reminder pipeline turns this column into an SMS, so a value it cannot
    -- dial is a value that should never have been accepted.
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_phone_format CHECK (phone ~ '^\+?98?0?9\d{9}$');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_reason_len') THEN
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_reason_len  CHECK (reason IS NULL OR char_length(reason)  <= 500);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_notes_len') THEN
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_notes_len   CHECK (notes  IS NULL OR char_length(notes)   <= 1000);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_preferred_time_len') THEN
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_preferred_time_len
      CHECK (preferred_time IS NULL OR char_length(preferred_time) <= 10);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obr_clinic') THEN
    -- The public form hardcodes this clinic's id. Rejecting anything else
    -- stops a copy of the form being pointed at a different tenant's queue.
    ALTER TABLE online_booking_requests
      ADD CONSTRAINT obr_clinic CHECK (clinic_id = app_clinic_id());
  END IF;
END
$limits$;

-- ── 4: staff policy gets the same gate as every other module ──────────────
DROP POLICY IF EXISTS "staff_manage_booking_requests" ON online_booking_requests;

CREATE POLICY "staff_manage_booking_requests" ON online_booking_requests
  FOR ALL TO authenticated
  USING      (clinic_id = app_clinic_id() AND has_module_permission('/appointments'))
  WITH CHECK (clinic_id = app_clinic_id() AND has_module_permission('/appointments'));

-- ── Verify ────────────────────────────────────────────────────────────────
DO $verify$
DECLARE
  n TEXT;
BEGIN
  SELECT string_agg(conname, ', ') INTO n
    FROM pg_constraint
   WHERE conrelid = 'online_booking_requests'::regclass
     AND conname IN (
       'obr_full_name_len','obr_phone_len','obr_phone_format','obr_reason_len',
       'obr_notes_len','obr_preferred_time_len','obr_clinic'
     );
  IF n IS NULL THEN
    RAISE EXCEPTION 'MOD-SEC-024 failed: no constraints were added to online_booking_requests';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'online_booking_requests'
       AND policyname = 'public_can_submit_booking_request'
  ) THEN
    RAISE EXCEPTION 'MOD-SEC-024 failed: the public INSERT policy was removed — the booking form would break';
  END IF;
END
$verify$;
