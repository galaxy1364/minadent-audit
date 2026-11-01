-- MD-SYNC-RT-066: match the app subscriptions; an absent publication table
-- rejects the combined Realtime subscription. RLS/grants are unchanged.
-- Tested on local isolated Supabase first; production application is separate.
BEGIN;
DO $publication$
DECLARE table_name text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION 'Expected supabase_realtime publication is missing';
  END IF;
  FOREACH table_name IN ARRAY ARRAY['patients', 'appointments', 'treatments', 'payments', 'encounters', 'doctors', 'units', 'lab_orders', 'prescriptions', 'staff', 'implant_cases', 'implant_components', 'implant_cost_items', 'waiting_list', 'tooth_records', 'doctor_schedules', 'cash_register_sessions', 'payment_plans', 'installments', 'cheques', 'perio_exams', 'ortho_exams', 'manual_reminders', 'patient_policies', 'consent_forms', 'treatment_phases', 'radiology_images', 'smile_design_cases', 'perio_plastic_cases', 'tscan_recordings', 'inventory_items', 'expenses', 'personal_finance_items']
  LOOP
    IF to_regclass(format('public.%I', table_name)) IS NULL THEN
      RAISE EXCEPTION 'Required Realtime table public.% is missing', table_name;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables p
      WHERE p.pubname = 'supabase_realtime' AND p.schemaname = 'public' AND p.tablename = table_name
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
    END IF;
  END LOOP;
END
$publication$;
COMMIT;
