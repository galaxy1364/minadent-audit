-- MOD-SEC-010 | Security audit (task #34): revoke unauthenticated (anon) access
-- to every clinical/PHI table.
--
-- Migrations 037-042 scoped the `anon` role's access by clinic_id, on the
-- reasoning that "the anon key is public by design, so clinic_id scoping is
-- enough for a single-clinic deployment." That reasoning is wrong: this app
-- has real Supabase Auth login (src/lib/auth.ts, signInWithPassword) and
-- RBAC policies for the `authenticated` role (migrations 040-042). Because
-- clinic_id is a single hardcoded constant (app_clinic_id()), the `anon`
-- policies matched on *every row in the database*. Since the anon key ships
-- inside the public client bundle (by design, per Supabase docs), anyone —
-- with no login at all — could call the Supabase REST API directly and
-- read or write every patient's records, payments, prescriptions, and
-- radiology images.
--
-- Verified before writing this migration that the app itself never depends
-- on anon-role table access:
--   - src/lib/sync.ts only runs from initSyncEngine(), which is wired up in
--     src/components/Layout.tsx — the authenticated app shell. Once a user
--     is signed in via supabase.auth.signInWithPassword, supabase-js sends
--     that session's JWT, so these calls hit the `authenticated` RBAC
--     policies, never the `anon` ones.
--   - The public waiting-room display (src/pages/WaitingRoomDisplay.tsx)
--     reads only from the local Dexie cache (src/lib/api.ts) and never
--     calls supabase.from(...) directly.
--   - The offline sign-in fallback (offlineFallbackSignIn in src/lib/auth.ts)
--     only reads localStorage, never Supabase.
-- So `anon` policies were pure unused attack surface, not a feature.
--
-- online_booking_requests is intentionally left untouched — it has its own
-- narrow "public_can_submit_booking_request" INSERT-only policy for the
-- public appointment-request form, which is a legitimate anon use case.

DO $revoke$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'patients','appointments','encounters','treatments','payments',
    'doctors','units','procedures','laboratories','lab_orders',
    'insurance_companies','insurance_claims','prescriptions',
    'radiology_images','treatment_phases','patient_timeline',
    'waiting_list','staff','expenses','treatment_packages',
    'consent_forms','tooth_records','inventory_items',
    'inventory_categories','payment_plans','installments','cheques',
    'doctor_schedules','implant_cases','implant_components',
    'sms_templates','personal_finance_items','cash_register_sessions',
    'manual_reminders','patient_policies','implant_cost_items',
    'role_permissions','custom_roles','notification_logs',
    'otp_codes','sms_logs','users','clinic_settings'
  ]) LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=tbl) THEN
      CONTINUE;
    END IF;

    -- Drop every policy on this table that grants anything to `anon`
    -- (clinic_anon / clinic_anon_write / clinic_anon_update from migrations
    -- 038/040-042, or the older blanket clinic_all from migration 038).
    FOR pol IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND 'anon' = ANY(roles)
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.policyname, tbl);
    END LOOP;

    -- Make sure RLS is enabled so the absence of an anon policy actually
    -- denies anon access by default, rather than falling open.
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END
$revoke$;

-- clinic_settings previously had a single combined `clinic_all` policy for
-- BOTH anon and authenticated (FOR ALL). The generic drop above removed that
-- policy entirely (it matched on `anon` being present in roles), which would
-- also strip authenticated access. Recreate an authenticated-only policy so
-- signed-in staff keep read/write on clinic settings.
DO $clinic_settings_fix$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='clinic_settings') THEN
    EXECUTE 'DROP POLICY IF EXISTS clinic_authenticated_all ON clinic_settings';
    EXECUTE $pol$
      CREATE POLICY clinic_authenticated_all ON clinic_settings
        FOR ALL TO authenticated
        USING      (clinic_id = app_clinic_id())
        WITH CHECK (clinic_id = app_clinic_id())
    $pol$;
  END IF;
END
$clinic_settings_fix$;

-- Belt-and-braces: migration 037 also ran `GRANT ALL ... TO anon`, which is
-- a separate privilege layer from RLS policies. Revoke it so a future
-- `CREATE POLICY ... TO anon` mistake can't silently reopen access.
DO $revoke_grants$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'patients','appointments','encounters','treatments','payments',
    'doctors','units','procedures','laboratories','lab_orders',
    'insurance_companies','insurance_claims','prescriptions',
    'radiology_images','treatment_phases','patient_timeline',
    'waiting_list','staff','expenses','treatment_packages',
    'consent_forms','tooth_records','inventory_items',
    'inventory_categories','payment_plans','installments','cheques',
    'doctor_schedules','implant_cases','implant_components',
    'sms_templates','personal_finance_items','cash_register_sessions',
    'manual_reminders','patient_policies','implant_cost_items',
    'role_permissions','custom_roles','notification_logs',
    'otp_codes','sms_logs','users','clinic_settings'
  ]) LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=tbl) THEN
      CONTINUE;
    END IF;
    EXECUTE format('REVOKE ALL ON %I FROM anon', tbl);
  END LOOP;
END
$revoke_grants$;

-- ── Verify: no policy should grant anything to `anon` on any clinical table ──
SELECT tablename, policyname, roles, cmd
FROM pg_policies
WHERE schemaname = 'public' AND 'anon' = ANY(roles)
ORDER BY tablename;
