-- Read-only preflight for migrations 051 and 052 only.
--
-- Companion to `2026-09-30-preflight-read-only.sql`, which covers 050/053.
-- That file does not answer the three questions this one exists to answer:
-- which migrations the server has actually recorded, whether 051's policies are
-- in place, and whether 052's CHECK constraints can be added without failing
-- validation against existing rows.
--
-- EVERY STATEMENT BELOW IS A SELECT. There is no INSERT, UPDATE, DELETE, DDL,
-- CREATE FUNCTION or SET statement in this file. Running it cannot modify a
-- record, and it does not need a service_role key: run it in the Supabase
-- Dashboard SQL Editor as `postgres`.
--
-- No patient data is selected. Section C reports counts of rows that would fail
-- a new constraint, never the values themselves.

--------------------------------------------------------------------------------
-- A. WHICH MIGRATIONS HAS THE SERVER ACTUALLY RECORDED?
--
-- This is the question `supabase migration list` answers, but only once the CLI
-- is linked, which needs a credential. Until then, read it directly.
--
-- Two outcomes matter and they lead to opposite actions:
--
--   * the history table exists and 051/052 are ABSENT from it
--       -> `supabase db push` will apply exactly 051 and 052. Safe to continue.
--   * the history table is EMPTY, missing, or has never been populated
--     -> `supabase db push` will apply ALL 49 files in supabase/migrations/,
--        starting from 002. That includes five seed migrations and six
--        backfill/UPDATE migrations (029, 030, 031, 033, 036, 040) that write
--        to production rows. DO NOT RUN `db push` in that state. Stop and tell
--        whoever owns the database.
--
-- An empty result set here is NOT a pass. It means the history is not recorded,
-- which is the dangerous state, not the clean one.
--------------------------------------------------------------------------------

-- A1. Does the history table exist at all?
SELECT
  'A1 schema_migrations present'                            AS check_name,
  (SELECT count(*) FROM pg_namespace WHERE nspname = 'supabase_migrations')
                                                         AS schema_exists,
  (SELECT count(*) FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'supabase_migrations' AND c.relname = 'schema_migrations')
                                                         AS table_exists;

-- A2. How many migrations does the server claim to have applied?
-- Expected on a healthy project: 48 (everything up to 049), because 050-053
-- have not been applied yet.
SELECT
  'A2 applied count'                                        AS check_name,
  (SELECT count(*) FROM supabase_migrations.schema_migrations)  AS applied,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version LIKE '%_051_%')                            AS has_051,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version LIKE '%_052_%')                            AS has_052,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version LIKE '%_050_%')                            AS has_050,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version LIKE '%_053_%')                            AS has_053;

-- A3. The most recent versions on record, oldest last.
-- Compare against the file list in supabase/migrations/. A gap in the middle
-- means the server skipped a migration, and `db push` will try to fill it.
SELECT
  version,
  name,
  statements,
  inserted_at
FROM supabase_migrations.schema_migrations
ORDER BY version DESC
LIMIT 10;

-- A4. Only if A2 reports fewer than 48: which expected versions are missing?
-- Generate the expected list from the repo rather than hardcoding it, then diff.
-- Run this one manually with the list pasted in, or read the filenames in
-- supabase/migrations/ and compare against A3.
--
--   SELECT unnest(ARRAY[
--     '20260624112053', '20260626200445', ... '20260930_053'
--   ]) AS expected_version
--   EXCEPT
--   SELECT left(version, 14) FROM supabase_migrations.schema_migrations;

--------------------------------------------------------------------------------
-- B. IS 051's WORK ALREADY DONE? (role-blind policies on its eight tables)
--
-- 051 replaces blanket `TO authenticated USING (true)` policies on these tables
-- with per-module `has_module_permission()` gates. If the `clinic_*` policies
-- exist AND no unqualified authenticated policy remains, 051 has already run.
--
-- NOTE THE `coalesce(...,'')`. This is not cosmetic. Migration 051 selects the
-- policies to drop with
--
--     qual NOT ILIKE '%has_module_permission%'
--     AND with_check NOT ILIKE '%has_module_permission%'
--
-- `pg_policies.qual` is NULL for an INSERT-only policy, and `NULL NOT ILIKE ...`
-- evaluates to NULL, not to true. So an INSERT-only role-blind policy such as
-- `FOR INSERT TO authenticated WITH CHECK (true)` is invisible to both 051's
-- drop loop and its own verification block, and survives the migration
-- undetected. Wrapping both sides in coalesce closes the blind spot for this
-- check. Migration 051 itself still has it — that is a finding, not a reason to
-- skip this query.
--------------------------------------------------------------------------------
SELECT
  'B1'                                                      AS check_name,
  p.tablename,
  p.policyname,
  p.roles::text                                            AS applies_to,
  p.cmd,
  p.qual,
  p.with_check,
  CASE
    WHEN coalesce(p.qual, '')      NOT ILIKE '%has_module_permission%'
     AND coalesce(p.with_check, '') NOT ILIKE '%has_module_permission%'
      THEN 'ROLE-BLIND — 051 would drop this'
    ELSE 'gated'
  END                                                       AS verdict
FROM pg_policies p
WHERE p.schemaname = 'public'
  AND p.tablename IN (
    'payment_plans','doctor_schedules','personal_finance_items',
    'lab_orders','cash_register_sessions','sms_templates',
    'notification_logs','sms_logs')
  AND 'authenticated' = ANY(p.roles)
ORDER BY p.tablename, p.cmd, p.policyname;

-- B2. One row per table. `still_role_blind` counts the rows B1 marks ROLE-BLIND;
-- `rbac_policies_present` counts the four `clinic_authenticated_rbac*` policies
-- 051 creates. All eight rows should read 0 and 4 once 051 has run.
SELECT
  t.tbl                                                     AS table_name,
  (SELECT count(*) FROM pg_policies p
    WHERE p.schemaname='public' AND p.tablename=t.tbl
      AND 'authenticated' = ANY(p.roles)
      AND coalesce(p.qual,'')      NOT ILIKE '%has_module_permission%'
      AND coalesce(p.with_check,'') NOT ILIKE '%has_module_permission%')
                                                          AS still_role_blind,
  (SELECT count(*) FROM pg_policies p
    WHERE p.schemaname='public' AND p.tablename=t.tbl
      AND p.policyname IN ('clinic_authenticated_rbac',
                           'clinic_authenticated_rbac_write',
                           'clinic_authenticated_rbac_update',
                           'clinic_authenticated_rbac_delete'))
                                                          AS rbac_policies_present,
  (SELECT relrowsecurity FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=t.tbl)         AS rls_enabled,
  CASE
    WHEN (SELECT relrowsecurity FROM pg_class c
            JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='public' AND c.relname=t.tbl) IS DISTINCT FROM true
      THEN 'BLOCKER: RLS is not enabled on this table'
    ELSE 'ok'
  END                                                       AS rls_note
FROM (VALUES
  ('payment_plans'),('doctor_schedules'),('personal_finance_items'),
  ('lab_orders'),('cash_register_sessions'),('sms_templates'),
  ('notification_logs'),('sms_logs')
) AS t(tbl)
ORDER BY t.tbl;

-- B3. Are the two server functions 051 builds its policies on present?
-- If either is missing, 051's CREATE POLICY statements fail, no policy is
-- created, and 051's own guard raises with a message that blames the wrong
-- thing. Migrations 038 and 040 create these. Do NOT work around a missing one
-- by disabling the guard — that guard is what keeps rows scoped to their clinic.
SELECT
  'B3'                                                      AS check_name,
  p.proname,
  n.nspname                                                 AS schema,
  CASE WHEN p.proname IS NULL
       THEN 'BLOCKER: missing — apply the migration that creates it first'
       ELSE 'present' END                                   AS verdict,
  pg_get_function_identity_arguments(p.oid)                AS args
FROM (VALUES ('app_clinic_id'), ('has_module_permission')) AS w(name)
LEFT JOIN pg_proc p      ON p.proname = w.name
LEFT JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
ORDER BY w.name;

--------------------------------------------------------------------------------
-- C. CAN 052 BE ADDED WITHOUT FAILING VALIDATION?
--
-- 052 adds seven CHECK constraints to `online_booking_requests`. Postgres
-- validates a new CHECK against every existing row immediately, so if any
-- current row violates one, the ALTER fails and the whole migration rolls back.
-- That is the safe outcome — it refuses rather than corrupting — but it has to
-- be known in advance, not discovered mid-apply.
--
-- C1 reports which constraints already exist. All seven present = 052 has run.
-- C2 reports how many rows would violate each new rule. Every count must be 0.
--
-- Only counts are selected. No phone number, name or reason text is returned.
--------------------------------------------------------------------------------

-- C1. Constraint state.
SELECT
  'C1'                                                      AS check_name,
  c.conname,
  pg_get_constraintdef(c.oid)                                AS definition,
  CASE WHEN c.oid IS NULL THEN 'absent — 052 has NOT run' ELSE 'present' END
                                                          AS verdict
FROM (VALUES
  ('obr_full_name_len'),('obr_phone_len'),('obr_phone_format'),
  ('obr_reason_len'),('obr_notes_len'),('obr_preferred_time_len'),
  ('obr_clinic')
) AS w(conname)
LEFT JOIN pg_constraint c
  ON c.conrelid = 'public.online_booking_requests'::regclass
 AND c.conname  = w.conname
ORDER BY w.conname;

-- C2. Rows that would be rejected when the constraint is added.
-- All six counts must be 0 or the migration will fail on validation.
SELECT
  'C2'                                                      AS check_name,
  (SELECT count(*) FROM public.online_booking_requests)     AS rows_in_table,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE NOT (char_length(full_name) BETWEEN 2 AND 120))   AS fail_full_name_len,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE NOT (char_length(phone) BETWEEN 7 AND 24))       AS fail_phone_len,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE NOT (phone ~ '^\+?98?0?9\d{9}$'))                 AS fail_phone_format,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE reason IS NOT NULL AND char_length(reason) > 500) AS fail_reason_len,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE notes IS NOT NULL AND char_length(notes) > 1000)  AS fail_notes_len,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE preferred_time IS NOT NULL AND char_length(preferred_time) > 10)
                                                          AS fail_preferred_time_len,
  (SELECT count(*) FROM public.online_booking_requests
     WHERE clinic_id IS DISTINCT FROM app_clinic_id())      AS fail_clinic;

-- C3. The public INSERT policy 052's verification block requires to still exist.
-- 052 raises an exception if this policy is gone, because its absence means the
-- public booking form would break on submit.
SELECT
  'C3'                                                      AS check_name,
  p.policyname,
  p.roles::text                                             AS applies_to,
  p.cmd,
  p.with_check,
  CASE WHEN p.policyname IS NULL
       THEN 'MISSING — the public booking form is already broken, and 052 will refuse to run'
       ELSE 'present — 052 will preserve it' END             AS verdict
FROM (VALUES ('public_can_submit_booking_request')) AS w(policyname)
LEFT JOIN pg_policies p
  ON p.schemaname = 'public'
 AND p.tablename  = 'online_booking_requests'
 AND p.policyname = w.policyname;

--------------------------------------------------------------------------------
-- D. SUMMARY
--
-- `db push` is safe ONLY when all of these hold:
--
--   A2  applied = 48, has_051 = 0, has_052 = 0
--   B1  no ROLE-BLIND rows on any of the eight tables
--   B2  still_role_blind = 0 and rbac_policies_present = 4 on all eight
--   B3  app_clinic_id and has_module_permission both present
--   C1  all seven obr_* constraints absent
--   C2  every fail_* count is 0
--   C3  public_can_submit_booking_request present
--
-- If A2 is not 48, stop. The reason is not a failed migration, it is that the
-- server has no migration history, and `db push` would then apply all 49 files
-- including the seed and backfill migrations. That is a different and much
-- larger operation than the one this preflight is checking.
--
-- Nothing in this file changes anything. Applying 051 and 052 is a separate,
-- deliberate step taken only after reading the output above.
--------------------------------------------------------------------------------