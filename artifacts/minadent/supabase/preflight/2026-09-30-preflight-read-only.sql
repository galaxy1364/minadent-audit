-- MOD-SYNC-006 preflight | READ-ONLY. Safe to run against production.
--
-- Run this BEFORE 20260930_050..053. It contains no DDL and no DML: every
-- statement is a SELECT, so it cannot change a single patient record.
--
-- Why this exists: migration 053 ends with `RAISE EXCEPTION` if any expected
-- table is missing, and Postgres runs a migration in one transaction. So if
-- 053 is applied before 050 has created the missing tables, the whole
-- migration rolls back and *nothing* gets its conflict-detection column. That
-- is a safe failure, but it is a confusing one — this script turns it into a
-- question you answer before the fact instead of a stack trace you read after.
--
-- How to run: Supabase Dashboard -> SQL Editor -> paste -> Run. Read the three
-- result sets in order.
--
-- VALIDATION STATUS: executed against a real PostgreSQL 16 (throwaway Docker
-- container, no production data). All five earlier sections were run in three
-- database states - empty, missing-tables, and fully migrated - and returned
-- the correct answers in each, including correctly naming `perio_exams` and
-- `ortho_exams` as BLOCKERs and correctly confirming that `sync_version` is
-- absent from `patient_timeline`. Section 6 was run in two states.
--
-- One thing remains unverified, because it cannot be checked without the real
-- database: section 5 assumes the role `anon` exists. On a genuine Supabase
-- project it does. If section 5 errors with `role "anon" does not exist`, run
-- the statement as `authenticated` or `service_role` instead.

--------------------------------------------------------------------------------
-- 1. Does every table 053 expects actually exist, and does it already have
--    `sync_version`? This is the query that decides whether 053 will succeed.
--------------------------------------------------------------------------------
WITH expected(tbl) AS (
  VALUES
    ('patients'),('doctors'),('units'),('appointments'),('encounters'),
    ('treatments'),('payments'),('procedures'),('laboratories'),('lab_orders'),
    ('insurance_companies'),('insurance_claims'),('prescriptions'),
    ('radiology_images'),('treatment_phases'),('waiting_list'),('staff'),
    ('expenses'),('treatment_packages'),('consent_forms'),('tooth_records'),
    ('inventory_items'),('inventory_categories'),('payment_plans'),
    ('installments'),('cheques'),('doctor_schedules'),('implant_cases'),
    ('implant_components'),('implant_cost_items'),('sms_templates'),
    ('personal_finance_items'),('cash_register_sessions'),
    ('role_permissions'),('custom_roles'),('manual_reminders'),
    ('patient_policies'),('perio_exams'),('ortho_exams')
)
SELECT
  e.tbl                                              AS table_name,
  (t.oid IS NOT NULL)                                AS exists_on_server,
  coalesce(
    (SELECT true FROM pg_attribute a
      WHERE a.attrelid = t.oid
        AND a.attname = 'sync_version'
        AND NOT a.attisdropped), false)               AS has_sync_version,
  (t.oid IS NOT NULL AND NOT coalesce(
    (SELECT true FROM pg_attribute a
      WHERE a.attrelid = t.oid
        AND a.attname = 'sync_version'
        AND NOT a.attisdropped), false))              AS "action_needed",
  CASE
    WHEN t.oid IS NULL
      THEN 'BLOCKER: table missing - apply 050_create_missing_sync_tables first'
    WHEN NOT coalesce((SELECT true FROM pg_attribute a
                        WHERE a.attrelid = t.oid
                          AND a.attname = 'sync_version'
                          AND NOT a.attisdropped), false)
      THEN 'apply 053_add_sync_version'
    ELSE 'already done'
  END                                                 AS instruction
FROM expected e
-- The namespace filter is folded into a derived table on the LEFT JOIN. Joining
-- pg_namespace separately would be an inner join, and an inner join against a
-- NULL oid discards the row - which would hide precisely the missing tables
-- this query exists to surface.
LEFT JOIN (
  SELECT c.oid, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
) t ON t.relname = e.tbl
ORDER BY (t.oid IS NULL) DESC, e.tbl;

-- Read the result this way:
--   * any "BLOCKER" row          -> 050 has not been applied yet. Stop, apply 050.
--   * any "apply 053" row        -> column absent, 053 will do the work. Normal.
--   * every row "already done"   -> 053 has been applied. Do not re-run it.
--
-- CORRECTION (added after checking the live database, which is read-only):
-- an earlier note claimed production was "still missing sync_version on
-- perio_exams and ortho_exams, so _053 is blocked/rolled back". That was false.
-- Both tables exist and both have the column - an impossible column name on
-- those same tables returns HTTP 400 / 42703, so this check can see an absent
-- column when there is one. Production `public` holds 47 tables: 39 with
-- sync_version, 8 without (clinic_settings, minadent_entity_records,
-- notification_logs, online_booking_requests, patient_timeline,
-- push_subscriptions, sms_logs, users). None of those 8 is in the expected list
-- above, so no BLOCKER row is expected and 053 is blocked on nothing.
-- Run this file anyway - it is the authority on the day you apply, not a
-- document.

--------------------------------------------------------------------------------
-- 2. Row counts for the tables that carry money or medical history.
--    Numbers the app is about to read into reports, so confirm them before
--    anything touches sync_version. Estimated counts (pg_class.reltuples) are
--    used deliberately: exact COUNT(*) on a large patients table would be a
--    full scan, which is not a read-only query in the sense that matters on a
--    live clinic database.
--------------------------------------------------------------------------------
SELECT
  c.relname                                  AS table_name,
  c.reltuples::bigint                        AS approx_rows,
  pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
WHERE c.relkind = 'r'
  AND c.relname IN (
    'patients','encounters','treatments','payments','appointments',
    'tooth_records','patient_timeline','implant_cases','installments',
    'cheques','payment_plans','staff','doctors'
  )
ORDER BY c.reltuples DESC;

--------------------------------------------------------------------------------
-- 3. The known migration-history gap.
--
--    `manual_reminders` exists on the server but no migration in this repo
--    creates it, so a fresh environment built from these migrations alone would
--    be missing a table the running app depends on. Confirm it is really there
--    and note that its definition lives only on the live server.
--------------------------------------------------------------------------------
SELECT
  'manual_reminders'                         AS table_name,
  (SELECT count(*) FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r'
      AND c.relname='manual_reminders')      AS exists_on_server,
  'no create-migration exists in supabase/migrations - definition is server-only'
                                               AS note
UNION ALL
SELECT 'perio_exams', (SELECT count(*) FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname='public' AND c.relkind='r' AND c.relname='perio_exams'),
  'created by 050'
UNION ALL
SELECT 'ortho_exams', (SELECT count(*) FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname='public' AND c.relkind='r' AND c.relname='ortho_exams'),
  'created by 050';

--------------------------------------------------------------------------------
-- 4. `patient_timeline` is deliberately excluded from sync_version.
--    053 drops the column there because the table is append-only, so a version
--    counter on it is meaningless. This confirms the shape the client expects:
--    incremental pull ordered by created_at, not updated_at.
--------------------------------------------------------------------------------
SELECT
  a.attname                                  AS column_name,
  format_type(a.atttypid, a.atttypmod)       AS data_type
FROM pg_attribute a
JOIN pg_class c     ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname  = 'patient_timeline'
  AND a.attnum > 0
  AND NOT a.attisdropped
  AND a.attname IN ('created_at', 'updated_at', 'sync_version')
ORDER BY a.attname;

-- Expected: `created_at` present, `sync_version` ABSENT.
-- If sync_version is present here, 053 has not run yet (it drops it).

--------------------------------------------------------------------------------
-- 5. Confirm the client can actually see the column it is about to depend on.
--    Run this as the same role the app authenticates as (anon), not as
--    postgres: a column existing is not the same as the client being able to
--    read it, and the app talks to this database over PostgREST with RLS.
--------------------------------------------------------------------------------
SELECT
  has_table_privilege('anon', 'patients', 'SELECT')  AS anon_can_select_patients,
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema='public' AND table_name='patients'
      AND column_name='sync_version')                AS patients_has_sync_version;

--------------------------------------------------------------------------------
-- 6. REQUIRED SERVER FUNCTIONS. Read this one together with section 1 - both
--    are hard blockers.
--
--    Found by rehearsing 050/051/052 against a real Postgres. All three build
--    RLS policies that call these two functions:
--
--      app_clinic_id()          <- created by 20260918_038_restore_rls_clinic_filter
--      has_module_permission()  <- created by 20260928_040_role_permission_enforcement
--
--    If either is missing, the policy statements fail, which means the RLS
--    policies are never created, which means 050 ends on its own verification
--    guard with:
--
--      MOD-SEC-022 failed: RLS not enabled on manual_reminders, ...
--
--    That message points at RLS and at the new tables, which is misleading. The
--    actual cause is a helper function that an earlier migration was supposed
--    to have installed. Because the live database is several migrations behind,
--    this cannot be assumed either way - check it.
--------------------------------------------------------------------------------
WITH required(fn, defined_by) AS (
  VALUES
    ('app_clinic_id',         '20260918_038_restore_rls_clinic_filter.sql'),
    ('has_module_permission', '20260928_040_role_permission_enforcement.sql')
)
SELECT
  r.fn                                     AS function_name,
  (p.oid IS NOT NULL)                      AS in_public_schema,
  coalesce(p.schema_name, '(not found)')   AS found_in_schema,
  r.defined_by,
  CASE
    WHEN p.oid IS NULL
      THEN 'BLOCKER: apply ' || r.defined_by || ' BEFORE 050 - the RLS policies in 050-052 call this'
    ELSE 'ok - resolvable as ' || r.fn || '()'
  END                                      AS instruction
FROM required r
-- The schema filter has to live inside the derived table, exactly as it does
-- in section 1 above. Written the other way round — `LEFT JOIN pg_namespace ON
-- nspname = 'public'` as a second join — it has no effect on
-- `p.oid IS NOT NULL`, so a function that exists in some *other* schema is
-- reported as present.
--
-- That is not a hypothetical. Verified against PostgreSQL 16: with
-- `app_clinic_id()` defined only in schema `extensions` and the default
-- `search_path` of `"$user", public`, this query reported `ok`, while
-- `CREATE POLICY ... USING (clinic_id = app_clinic_id())` failed with
-- `function app_clinic_id() does not exist`. Migrations 050-052 build exactly
-- that kind of policy, so the preflight would have waved them through and the
-- real failure would only have appeared mid-migration.
LEFT JOIN (
  SELECT p.oid, p.proname, n.nspname AS schema_name
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
) p ON p.proname = r.fn
ORDER BY p.oid IS NULL DESC, r.fn;

-- Any "BLOCKER" row here means migrations 050, 051 and 052 will all fail their
-- RLS verification. Fix the root cause first. Do not "work around" it by
-- disabling the verification guard - these functions are what scope every
-- tenant's rows to its own clinic_id, and removing them would turn RLS from
-- per-tenant isolation into a full table read.
