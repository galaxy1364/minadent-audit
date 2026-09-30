-- MOD-SEC-022 | Create the three tables the app syncs but the schema never had
--
-- Found by the 2026-09-30 audit. Three tables in `TABLE_NAMES`
-- (src/lib/db.ts:245) were written by the app on every device but had no
-- `CREATE TABLE` anywhere in supabase/migrations/:
--
--   manual_reminders  — exists in the LIVE database (verified 2026-09-30: the
--                       table answers with 401 permission-denied, i.e. it is
--                       present and protected) but was created outside version
--                       control, so `supabase db reset`, a staging database, or
--                       a restore from this repository loses it.
--                       send-clinical-reminders/index.ts:305-311 queries it.
--   perio_exams       — migration 20260917_037 declared it with a `sites JSONB`
--                       column, but the app's type (types/index.ts PerioExam)
--                       writes `teeth_data`. Column mismatch, and the table is
--                       absent from the live database.
--   ortho_exams       — same: absent from the live database.
--
-- Because perio_exams/ortho_exams did not exist, src/lib/sync.ts:65 listed
-- them in CONFIRMED_ABSENT_SERVER_SIDE, and src/lib/sync.ts:112-115 DELETES
-- their queued writes on every push tick. A periodontal or orthodontic exam
-- therefore lived only in one browser's IndexedDB and was destroyed the moment
-- it was queued — clear site data, a new phone, or a wiped device meant
-- permanent loss of the clinical record, with no error and no warning.
--
-- This migration creates all three with the columns the app actually writes,
-- so the guard in sync.ts can be deleted and the records can finally sync.
--
-- Security posture matches the rest of the schema: RLS enabled, `anon` has no
-- access (established by migration 20260929_045), and the authenticated role
-- is scoped to this clinic AND to the owning module's permission (the pattern
-- migration 20260928_040 established).

-- ── 1. manual_reminders ───────────────────────────────────────────────────
-- IF NOT EXISTS because the live table was created by hand. Where it already
-- exists this is a no-op and the ALTERs below bring it up to date instead.
CREATE TABLE IF NOT EXISTS manual_reminders (
  id                 UUID PRIMARY KEY,
  clinic_id          UUID NOT NULL,
  patient_id         UUID,
  title              TEXT NOT NULL,
  amount             NUMERIC,
  due_date           TEXT NOT NULL,
  notes              TEXT,
  status             TEXT NOT NULL DEFAULT 'pending',
  reminder_sent_at   TIMESTAMPTZ,
  reminder_status    TEXT,
  push_sent_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- send-clinical-reminders dedups on reminder_sent_at / push_sent_at (columns
-- added to the other reminder tables by 046 and 048). Make sure this table
-- has them even when it was created outside version control.
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS push_sent_at     TIMESTAMPTZ;
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS reminder_status  TEXT;

-- Found by rehearsing this file against a real Postgres: when the hand-created
-- table already exists, the CREATE TABLE above is skipped, and if that existing
-- table does not have every column the CREATE declared, the statements below
-- fail. The two index definitions reference `due_date` and `patient_id`, and
-- the RLS policies further down reference `clinic_id` -- none of which the
-- ALTERs above would have added.
--
-- `manual_reminders` is exactly the table the audit flagged as having no
-- create-migration in this repo, so its real shape is defined only by whatever
-- was run by hand on the live server. Adding these defensively makes the
-- "bring it up to date" promise on line 36 actually hold.
--
-- Added nullable rather than NOT NULL: on a table that already holds rows, a
-- NOT NULL column with no meaningful backfill value would make this ALTER fail,
-- which is the outcome this whole section exists to prevent. A fresh install
-- still gets the NOT NULL constraints from the CREATE TABLE above, because
-- these ALTERs are no-ops there.
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS clinic_id  UUID;
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS patient_id UUID;
ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS due_date   TEXT;

CREATE INDEX IF NOT EXISTS manual_reminders_clinic_due_idx
  ON manual_reminders (clinic_id, due_date);
CREATE INDEX IF NOT EXISTS manual_reminders_patient_idx
  ON manual_reminders (patient_id);

-- ── 2. perio_exams ────────────────────────────────────────────────────────
-- `teeth_data` is Record<number, PerioToothData>: the 6-point periodontal
-- chart per tooth. JSONB because it is a nested per-tooth object with nothing
-- to query inside it.
CREATE TABLE IF NOT EXISTS perio_exams (
  id                 UUID PRIMARY KEY,
  clinic_id          UUID NOT NULL,
  patient_id         UUID NOT NULL,
  doctor_id          UUID,
  exam_date          TEXT NOT NULL,
  teeth_data         JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The abandoned 037 definition used `sites`. If a hand-created copy exists
-- with that column, rename it rather than stranding its data.
DO $migrate_perio_column$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'perio_exams' AND column_name = 'sites'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'perio_exams' AND column_name = 'teeth_data'
  ) THEN
    EXECUTE 'ALTER TABLE perio_exams RENAME COLUMN sites TO teeth_data';
  END IF;
END
$migrate_perio_column$;

CREATE INDEX IF NOT EXISTS perio_exams_clinic_patient_idx
  ON perio_exams (clinic_id, patient_id, exam_date DESC);

-- ── 3. ortho_exams ────────────────────────────────────────────────────────
-- Every field is a flat scalar the app filters and reports on, so they are
-- real columns rather than JSONB. The CHECK constraints mirror the unions in
-- types/index.ts. The client already enforces them; this is the second
-- enforcement point, so a hand-written API call cannot store a value the
-- reporting code has no case for.
CREATE TABLE IF NOT EXISTS ortho_exams (
  id                          UUID PRIMARY KEY,
  clinic_id                   UUID NOT NULL,
  patient_id                  UUID NOT NULL,
  doctor_id                   UUID,
  exam_date                   TEXT NOT NULL,

  molar_class_right           TEXT NOT NULL DEFAULT 'not_applicable',
  molar_class_left            TEXT NOT NULL DEFAULT 'not_applicable',
  canine_class_right          TEXT NOT NULL DEFAULT 'not_applicable',
  canine_class_left           TEXT NOT NULL DEFAULT 'not_applicable',

  overjet_mm                  NUMERIC NOT NULL DEFAULT 0,
  overbite_percent            NUMERIC NOT NULL DEFAULT 0,
  midline_shift_upper_mm      NUMERIC NOT NULL DEFAULT 0,
  midline_shift_lower_mm      NUMERIC NOT NULL DEFAULT 0,

  crossbite_anterior          BOOLEAN NOT NULL DEFAULT FALSE,
  crossbite_posterior_right   BOOLEAN NOT NULL DEFAULT FALSE,
  crossbite_posterior_left    BOOLEAN NOT NULL DEFAULT FALSE,

  crowding_upper              TEXT NOT NULL DEFAULT 'none',
  crowding_lower              TEXT NOT NULL DEFAULT 'none',
  spacing_upper               TEXT NOT NULL DEFAULT 'none',
  spacing_lower               TEXT NOT NULL DEFAULT 'none',
  diastema_mm                 NUMERIC NOT NULL DEFAULT 0,

  facial_profile              TEXT NOT NULL DEFAULT 'straight',
  lip_competence              TEXT NOT NULL DEFAULT 'competent',
  habits                      JSONB NOT NULL DEFAULT '[]'::jsonb,
  tmj_status                  TEXT NOT NULL DEFAULT 'normal',
  treatment_stage             TEXT NOT NULL DEFAULT 'initial_consult',
  appliance_type              TEXT,
  estimated_duration_months   INTEGER,

  notes                       TEXT,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT ortho_molar_class_right_chk  CHECK (molar_class_right  IN ('class_1','class_2_div_1','class_2_div_2','class_3','not_applicable')),
  CONSTRAINT ortho_molar_class_left_chk   CHECK (molar_class_left   IN ('class_1','class_2_div_1','class_2_div_2','class_3','not_applicable')),
  CONSTRAINT ortho_canine_class_right_chk CHECK (canine_class_right IN ('class_1','class_2','class_3','not_applicable')),
  CONSTRAINT ortho_canine_class_left_chk  CHECK (canine_class_left  IN ('class_1','class_2','class_3','not_applicable')),
  CONSTRAINT ortho_crowding_upper_chk     CHECK (crowding_upper     IN ('none','mild','moderate','severe')),
  CONSTRAINT ortho_crowding_lower_chk     CHECK (crowding_lower     IN ('none','mild','moderate','severe')),
  CONSTRAINT ortho_spacing_upper_chk      CHECK (spacing_upper      IN ('none','mild','moderate','severe')),
  CONSTRAINT ortho_spacing_lower_chk      CHECK (spacing_lower      IN ('none','mild','moderate','severe')),
  CONSTRAINT ortho_facial_profile_chk     CHECK (facial_profile     IN ('straight','convex','concave')),
  CONSTRAINT ortho_lip_competence_chk     CHECK (lip_competence     IN ('competent','incompetent','potentially_competent')),
  CONSTRAINT ortho_tmj_status_chk         CHECK (tmj_status         IN ('normal','clicking_right','clicking_left','clicking_bilateral','pain','limited_opening')),
  CONSTRAINT ortho_treatment_stage_chk    CHECK (treatment_stage    IN ('initial_consult','records_taken','in_treatment','retention','completed'))
);

CREATE INDEX IF NOT EXISTS ortho_exams_clinic_patient_idx
  ON ortho_exams (clinic_id, patient_id, exam_date DESC);

-- ── RLS, grants and policies ──────────────────────────────────────────────
--
-- `manual_reminders` already exists in the live database with a `clinic_id`
-- column whose type was chosen by whoever created it by hand, and it may be
-- TEXT rather than the UUID the rest of the schema uses. Comparing a TEXT
-- column to app_clinic_id() (which returns uuid) is a type error that would
-- abort the whole migration. So the comparison is generated from the column's
-- actual type, which also keeps this file correct if the two ever diverge.
DO $rls$
DECLARE
  tbl        TEXT;
  clinic_cmp TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'manual_reminders', 'perio_exams', 'ortho_exams'
  ] LOOP
    -- RLS on before any policy exists: the default is then deny, not
    -- fall-open, even if the CREATE POLICY below were to fail.
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);

    -- `anon` gets nothing. Same reasoning as migration 045: clinic_id is a
    -- single hardcoded constant, so an anon policy keyed on it would match
    -- every row in the database, and the anon key ships in the client bundle.
    EXECUTE format('REVOKE ALL ON %I FROM anon', tbl);

    SELECT CASE WHEN data_type = 'uuid'
                THEN 'clinic_id = app_clinic_id()'
                ELSE 'clinic_id = app_clinic_id()::text'
           END
      INTO clinic_cmp
      FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'clinic_id';

    IF clinic_cmp IS NULL THEN
      RAISE EXCEPTION 'MOD-SEC-022: table %.% has no clinic_id column', 'public', tbl;
    END IF;

    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac       ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_write ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_update ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS clinic_authenticated_rbac_delete ON %I', tbl);

    -- Read and write are both gated on the owning module's permission, so a
    -- receptionist with a valid session still cannot read the clinical exam
    -- tables by calling the REST API directly.
    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac ON %I FOR SELECT TO authenticated '
      'USING (%s AND has_module_permission(''/treatments''))', tbl, clinic_cmp);

    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_write ON %I FOR INSERT TO authenticated '
      'WITH CHECK (%s AND has_module_permission(''/treatments''))', tbl, clinic_cmp);

    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_update ON %I FOR UPDATE TO authenticated '
      'USING (%s AND has_module_permission(''/treatments'')) '
      'WITH CHECK (%s AND has_module_permission(''/treatments''))', tbl, clinic_cmp, clinic_cmp);

    EXECUTE format(
      'CREATE POLICY clinic_authenticated_rbac_delete ON %I FOR DELETE TO authenticated '
      'USING (%s AND has_module_permission(''/treatments''))', tbl, clinic_cmp);
  END LOOP;
END
$rls$;

-- ── Verify ────────────────────────────────────────────────────────────────
-- A failure here means the file did not apply cleanly. Every statement above
-- is IF NOT EXISTS or policy-idempotent, so re-running is safe.
DO $verify$
DECLARE
  leaked   TEXT;
  not_rls  TEXT;
BEGIN
  SELECT string_agg(tablename || '.' || policyname, ', ')
    INTO leaked
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('manual_reminders','perio_exams','ortho_exams')
     AND 'anon' = ANY(roles);

  IF leaked IS NOT NULL THEN
    RAISE EXCEPTION 'MOD-SEC-022 failed: anon policies still present on %', leaked;
  END IF;

  SELECT string_agg(t.table_name, ', ')
    INTO not_rls
    FROM information_schema.tables t
    LEFT JOIN pg_class c ON c.relname = t.table_name
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
   WHERE t.table_schema = 'public'
     AND t.table_name IN ('manual_reminders','perio_exams','ortho_exams')
     AND NOT c.relrowsecurity;

  IF not_rls IS NOT NULL THEN
    RAISE EXCEPTION 'MOD-SEC-022 failed: RLS not enabled on %', not_rls;
  END IF;
END
$verify$;
