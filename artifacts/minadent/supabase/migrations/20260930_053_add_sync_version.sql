-- MOD-SYNC-006 | Add `sync_version` to every synced table
--
-- `sync_version` has been declared in 13 TypeScript interfaces
-- (src/types/index.ts) and written by every insert in src/lib/api.ts — always
-- with the literal value 1. No update path ever incremented it, and no
-- migration had ever created the column. So the field was dead in both
-- directions: the client had nothing meaningful to send, and the server had
-- nothing to compare.
--
-- The consequence was pure last-write-wins. Two doctors editing the same
-- patient on two devices both wrote, the second silently overwrote the first,
-- and nothing anywhere recorded that an edit had been lost. For a medical
-- record that is not an acceptable failure mode.
--
-- This migration gives the field real meaning: a monotonically increasing
-- per-row counter, incremented on every accepted write, which lets the client
-- detect that it edited a stale copy instead of guessing.
--
-- Existing rows start at 1, which matches what the client already sends on
-- insert, so no row needs rewriting.

DO $add_sync_version$
DECLARE
  r        RECORD;
  missing  TEXT;
BEGIN
  FOR r IN
    SELECT c.relname AS tbl
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind = 'r'
       AND c.relname IN (
         'patients','doctors','units','appointments','encounters','treatments',
         'payments','procedures','laboratories','lab_orders','insurance_companies',
         'insurance_claims','prescriptions','radiology_images','treatment_phases',
         'patient_timeline','waiting_list','staff','expenses','treatment_packages',
         'consent_forms','tooth_records','inventory_items','inventory_categories',
         'payment_plans','installments','cheques','doctor_schedules',
         'implant_cases','implant_components','implant_cost_items','sms_templates',
         'personal_finance_items','cash_register_sessions',
         'role_permissions','custom_roles','manual_reminders','patient_policies',
         'perio_exams','ortho_exams'
       )
  LOOP
    EXECUTE format(
      'ALTER TABLE %I ADD COLUMN IF NOT EXISTS sync_version INTEGER NOT NULL DEFAULT 1', r.tbl);
  END LOOP;

  -- patient_timeline is append-only, so a version counter on it is
  -- meaningless and would only mislead. Same reasoning as sync.ts's
  -- INCREMENTAL_COLUMN map, which already points that table at created_at.
  IF EXISTS (SELECT 1 FROM information_schema.tables
              WHERE table_schema='public' AND table_name='patient_timeline') THEN
    EXECUTE 'ALTER TABLE patient_timeline DROP COLUMN IF EXISTS sync_version';
  END IF;

  -- The tables that must end up with the column. Reported rather than assumed,
  -- so a table that was skipped is visible in the migration log instead of
  -- silently never getting conflict detection.
  SELECT string_agg(t, ', ') INTO missing
    FROM unnest(ARRAY[
      'patients','doctors','units','appointments','encounters','treatments',
      'payments','procedures','laboratories','lab_orders','insurance_companies',
      'insurance_claims','prescriptions','radiology_images','treatment_phases',
      'waiting_list','staff','expenses','treatment_packages',
      'consent_forms','tooth_records','inventory_items','inventory_categories',
      'payment_plans','installments','cheques','doctor_schedules',
      'implant_cases','implant_components','implant_cost_items','sms_templates',
      'personal_finance_items','cash_register_sessions',
      'role_permissions','custom_roles','manual_reminders','patient_policies',
      'perio_exams','ortho_exams'
    ]) AS t
   WHERE NOT EXISTS (
     SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t AND column_name = 'sync_version'
   );

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'MOD-SYNC-006: sync_version missing from %', missing;
  END IF;
END
$add_sync_version$;

-- Index for the incremental pull. Without it every sync tick does a sequential
-- scan per table, which is fine at 40 tables and no rows and gets slow long
-- before the clinic notices.
DO $indexes$
DECLARE
  tbl TEXT;
  has_updated_at BOOLEAN;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'patients','doctors','units','appointments','encounters','treatments',
    'payments','procedures','laboratories','lab_orders','insurance_companies',
    'insurance_claims','prescriptions','radiology_images','treatment_phases',
    'waiting_list','staff','expenses','treatment_packages',
    'consent_forms','tooth_records','inventory_items','inventory_categories',
    'payment_plans','installments','cheques','doctor_schedules',
    'implant_cases','implant_components','implant_cost_items','sms_templates',
    'personal_finance_items','cash_register_sessions',
    'perio_exams','ortho_exams'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                    WHERE table_schema='public' AND table_name=tbl) THEN
      CONTINUE;
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema='public' AND table_name=tbl AND column_name='updated_at'
    ) INTO has_updated_at;

    IF has_updated_at THEN
      -- The pull filters on clinic_id + updated_at > cursor, so the composite
      -- index matches the query exactly.
      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS %I ON %I (clinic_id, updated_at)', tbl || '_sync_idx', tbl);
    END IF;

    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON %I (id, sync_version)', tbl || '_ver_idx', tbl);
  END LOOP;
END
$indexes$;
