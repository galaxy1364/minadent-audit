-- MOD-SEC-023 | Close the remaining role-blind `USING (true)` policies
--
-- Found by the 2026-09-30 audit. Migrations 040/041/042 replaced the blanket
-- `clinic_all` policy with per-module RBAC — `has_module_permission('/billing')`
-- and so on — across most of the clinical schema. Six tables were missed and
-- still carry policies of the form:
--
--   TO authenticated USING (true) WITH CHECK (true)
--
-- which grants every signed-in user of the clinic full read AND write,
-- regardless of role. The UI hides those pages, but the UI is not the
-- boundary: a receptionist or a lab technician holding a valid session can
-- call PostgREST directly and read or write
--
--   payment_plans          — instalment plans, i.e. what a patient owes and
--                             on what terms
--   doctor_schedules       — the doctors' working hours and slots
--   personal_finance_items — the clinic's own personal finance records
--   lab_orders             — lab work and its cost
--   cash_register_sessions — the cash drawer: opening float, counted cash,
--                             and who closed it
--   sms_templates          — the message templates that go out to patients
--
-- plus notification_logs and sms_logs from migration 003, which record the
-- phone numbers every message was sent to.
--
-- This replaces those policies with the same per-module gate the rest of the
-- schema uses, so the server enforces the role the UI already claims to.

DO $rbac$
DECLARE
  r        RECORD;
  r2       RECORD;
  cmp      TEXT;
BEGIN
  FOR r IN
    SELECT *
      FROM (VALUES
        -- table,                 module path
        ('payment_plans',              '/billing'),
        ('doctor_schedules',           '/appointments'),
        ('personal_finance_items',     '/billing'),
        ('lab_orders',                 '/laboratory'),
        ('cash_register_sessions',     '/billing'),
        ('sms_templates',              '/patients'),
        ('notification_logs',          '/patients'),
        ('sms_logs',                   '/patients')
      ) AS t(tbl, module)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = r.tbl
    ) THEN
      CONTINUE;   -- table not in this deployment; nothing to close
    END IF;

    -- Same type-agnostic comparison as migration 050: a hand-created table
    -- may hold clinic_id as TEXT while app_clinic_id() returns uuid.
    SELECT CASE WHEN data_type = 'uuid'
                THEN 'clinic_id = app_clinic_id()'
                ELSE 'clinic_id = app_clinic_id()::text'
           END
      INTO cmp
      FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = r.tbl AND column_name = 'clinic_id';

    IF cmp IS NULL THEN
      -- No clinic_id column means these tables were never clinic-scoped, so
      -- there is nothing to filter on. The permission check alone is the gate.
      cmp := 'true';
    END IF;

    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.tbl);

    -- Drop every policy that grants to `authenticated` without a permission
    -- check.
    --
    -- `coalesce(..., '')` is NOT cosmetic and must not be removed. `pg_policies.qual`
    -- is NULL for a policy that has no USING expression — the normal shape for an
    -- INSERT-only policy (`FOR INSERT ... WITH CHECK (...)`). In SQL, `NULL NOT ILIKE
    -- 'x'` evaluates to NULL, not TRUE, so the row is filtered out and a
    -- role-blind `FOR INSERT TO authenticated WITH CHECK (true)` is invisible to
    -- this loop. Wrapping both sides in coalesce makes the comparison truth-valued
    -- and lets the loop actually see INSERT-only policies.
    FOR r2 IN
      SELECT policyname
        FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = r.tbl
         AND 'authenticated' = ANY(roles)
         AND coalesce(qual, '')      NOT ILIKE '%%has_module_permission%%'
         AND coalesce(with_check, '') NOT ILIKE '%%has_module_permission%%'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r2.policyname, r.tbl);
    END LOOP;

    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac       ON %I', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_write ON %I', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_update ON %I', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_delete ON %I', r.tbl);

    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac ON %I FOR SELECT TO authenticated '
      'USING (%s AND has_module_permission(%L))', r.tbl, cmp, r.module);
    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_write ON %I FOR INSERT TO authenticated '
      'WITH CHECK (%s AND has_module_permission(%L))', r.tbl, cmp, r.module);
    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_update ON %I FOR UPDATE TO authenticated '
      'USING (%s AND has_module_permission(%L)) WITH CHECK (%s AND has_module_permission(%L))',
      r.tbl, cmp, r.module, cmp, r.module);
    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_delete ON %I FOR DELETE TO authenticated '
      'USING (%s AND has_module_permission(%L))', r.tbl, cmp, r.module);
  END LOOP;
END
$rbac$;

-- ── Verify: no authenticated policy may grant without a permission check ──
-- This guard must FAIL loudly if anything survived, not report success. It is the
-- only thing standing between a broken migration and a wide-open INSERT path, so
-- it checks three things:
--
--   1. No role-blind policy remains on any of the eight tables. Uses
--      `coalesce(..., '')` for the same reason as the drop loop above: an
--      INSERT-only policy has qual = NULL and would otherwise be invisible here,
--      which is exactly how the previous version reported success while the
--      vulnerability it exists to close was still open.
--   2. Each table actually has the four `clinic_authenticated_rbac*` policies this
--      migration creates. A CREATE that silently failed would leave a table with
--      no gate at all, and this check would not notice.
--   3. The drop loop is asserted to have run: if a table still carries a
--      role-blind policy, the migration raises rather than continuing.
DO $verify$
DECLARE
  still_open TEXT;
  missing    TEXT;
BEGIN
  SELECT string_agg(tablename || '.' || policyname, ', ')
    INTO still_open
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN (
       'payment_plans','doctor_schedules','personal_finance_items',
       'lab_orders','cash_register_sessions','sms_templates',
       'notification_logs','sms_logs'
     )
     AND 'authenticated' = ANY(roles)
     AND coalesce(qual, '')      NOT ILIKE '%%has_module_permission%%'
     AND coalesce(with_check, '') NOT ILIKE '%%has_module_permission%%';

  IF still_open IS NOT NULL THEN
    RAISE EXCEPTION 'MOD-SEC-023 failed: role-blind policies remain on %', still_open;
  END IF;

  -- Every table must carry all four policies this migration creates. A missing
  -- one means a CREATE failed or was never reached; fail rather than pass.
  SELECT string_agg(tbl || ' has ' || count || ' of 4 rbac policies', '; ')
    INTO missing
    FROM (
      SELECT t.tbl,
             (SELECT count(*) FROM pg_policies p
              WHERE p.schemaname = 'public'
                AND p.tablename = t.tbl
                AND p.policyname IN (
                  'clinic_authenticated_rbac',
                  'clinic_authenticated_rbac_write',
                  'clinic_authenticated_rbac_update',
                  'clinic_authenticated_rbac_delete')) AS count
      FROM (VALUES
        ('payment_plans'),('doctor_schedules'),('personal_finance_items'),
        ('lab_orders'),('cash_register_sessions'),('sms_templates'),
        ('notification_logs'),('sms_logs')
      ) AS t(tbl)
    ) sub
   WHERE count <> 4;

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'MOD-SEC-023 failed: expected four clinic_authenticated_rbac policies per table, but %', missing;
  END IF;
END
$verify$;
