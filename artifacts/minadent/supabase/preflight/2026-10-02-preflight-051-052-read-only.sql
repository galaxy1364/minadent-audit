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
-- ⛔ READ THIS BEFORE YOU RUN ANYTHING: `supabase db push` IS PROHIBITED against
--    this project. Do not run it, do not dry-run it, do not run it to "see what
--    it would do". See the warning at the top of docs/MIGRATION-RUNBOOK.md and
--    section 0 of docs/AGENTS.md.
--
-- The reason is visible in this very section. On production, read-only on
-- 2026-10-02, this history table holds 57 rows and stops at
-- 20260904163110 = 036_retire_implant_extras_json -- while the live schema is
-- far beyond that. Migrations 037 through 053 were applied OUT OF BAND and
-- never recorded. `supabase db push` diffs files against THIS TABLE and never
-- inspects the schema, so it sees seventeen pending files and applies all
-- seventeen, including data-mutating backfills and demo-data seed files.
--
-- `051` and `052` are ALSO ALREADY APPLIED on production, verified read-only:
-- 051's four clinic_authenticated_rbac* policies exist on all eight tables with
-- zero role-blind survivors, and all seven obr_* constraints exist. This file
-- exists to let you confirm that yourself, not to establish that they are
-- outstanding.
--
-- An empty or short result set here is NOT a pass. It means the history is
-- incomplete, which is the dangerous state, not the clean one.
--
-- Apply migration files individually, by name, deliberately. Never let a tool
-- choose the file list for you on this database.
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

-- A2. How many migrations does the server CLAIM to have applied.
-- NOTE: "claims", deliberately. This table is not a reliable record of what is
-- on the database -- on production it is 17 migrations behind the real schema.
-- Treat the B and C sections below as the source of truth for what is actually
-- applied, and this section only as evidence of how bad the history gap is.
-- Verified on production 2026-10-02: applied = 57, and has_050 / has_051 /
-- has_052 / has_053 are ALL 0 -- while 050-053 are in fact all applied.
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

-- A3. The most recent versions on record.
-- Compare against the file list in supabase/migrations/. A gap in the middle
-- means the server skipped a migration, and `db push` will try to fill it.
--
-- COLUMN NOTE (verified read-only against production 2026-10-02): this table
-- has SIX columns and NO timestamp of any kind:
--
--     version | statements | name | created_by | idempotency_key | rollback
--
-- There is no `inserted_at` and no `created_at`. An earlier version of this
-- query selected `inserted_at` and therefore raised
--     ERROR: column "inserted_at" does not exist
-- which made this whole check produce nothing while LOOKING like it had run --
-- the dangerous kind of failure, because A3 is the query that shows the
-- history gap. Ordering is by `version` (a fixed-width 14-digit timestamp
-- string, so a text sort is a correct chronological sort).
--
-- VERIFY THE COLUMN LIST YOURSELF if this ever errors again:
--     SELECT column_name, data_type FROM information_schema.columns
--      WHERE table_schema = 'supabase_migrations'
--        AND table_name   = 'schema_migrations'
--      ORDER BY ordinal_position;
SELECT
  version,
  name,
  statements,
  created_by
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
-- ⛔ There is no combination of these results under which `supabase db push` is
--    safe on this project. Do not treat any checklist below as a green light
--    for it. The prohibition is unconditional; the checklist is for deciding
--    whether an INDIVIDUAL file needs applying, by hand.
--
-- What each section actually tells you:
--
--   A2  what the history table CLAIMS. On production it is 17 migrations behind
--       the truth, so it cannot be used to decide anything on its own.
--   B1  every ROLE-BLIND policy 051 would have dropped, row by row
--   B2  still_role_blind = 0 and rbac_policies_present = 4 on all eight tables
--       -> 051 IS ALREADY APPLIED. Nothing to do. (This is what production
--          reports today, read-only, 2026-10-02.)
--   B3  app_clinic_id and has_module_permission both present
--   C1  all seven obr_* constraints present -> 052 IS ALREADY APPLIED. Nothing
--       to do. (Also what production reports today.)
--       All seven absent -> 052 has genuinely not run; apply that one file.
--   C2  every fail_* count must be 0 before 052 is applied, or the ALTER fails
--       validation. After 052 is applied this is a no-op check.
--   C3  public_can_submit_booking_request present
--
-- If A2 disagrees with B2/C1 -- which is the state production is in right now
-- -- the DATABASE is the truth and the history table is simply wrong. Do not
-- "fix" that by running `db push`; that is precisely the command that turns a
-- bookkeeping error into corrupted data. Apply files by name instead, one at a
-- time, per docs/MIGRATION-RUNBOOK.md.
--
-- Nothing in this file changes anything -- every statement above is a SELECT.
-- Applying a migration is a separate, deliberate step taken only after reading
-- all of the output above.
--------------------------------------------------------------------------------