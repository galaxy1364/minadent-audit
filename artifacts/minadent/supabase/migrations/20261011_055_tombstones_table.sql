-- =============================================================================
-- Migration 055: Cross-device deletion tombstones table (DEFECT-04)
-- =============================================================================
-- Ensures that allowed hard-deletes on secondary tables (e.g. doctor_schedules,
-- implant_components,implant_cost_items, manual_reminders) propagate across all
-- synced devices via incremental cursor pulls, preventing zombie records.

BEGIN;

CREATE TABLE IF NOT EXISTS public.tombstones (
  id text PRIMARY KEY,
  clinic_id uuid NOT NULL,
  table_name text NOT NULL,
  record_id text NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tombstones_clinic_deleted_at
  ON public.tombstones (clinic_id, deleted_at);

ALTER TABLE public.tombstones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tombstones_select_authenticated" ON public.tombstones;
CREATE POLICY "tombstones_select_authenticated"
  ON public.tombstones
  FOR SELECT
  TO authenticated
  USING (clinic_id = (SELECT clinic_id FROM public.staff WHERE auth_user_id = auth.uid() LIMIT 1));

DROP POLICY IF EXISTS "tombstones_insert_authenticated" ON public.tombstones;
CREATE POLICY "tombstones_insert_authenticated"
  ON public.tombstones
  FOR INSERT
  TO authenticated
  WITH CHECK (clinic_id = (SELECT clinic_id FROM public.staff WHERE auth_user_id = auth.uid() LIMIT 1));

DROP POLICY IF EXISTS "tombstones_update_authenticated" ON public.tombstones;
CREATE POLICY "tombstones_update_authenticated"
  ON public.tombstones
  FOR UPDATE
  TO authenticated
  USING (clinic_id = (SELECT clinic_id FROM public.staff WHERE auth_user_id = auth.uid() LIMIT 1))
  WITH CHECK (clinic_id = (SELECT clinic_id FROM public.staff WHERE auth_user_id = auth.uid() LIMIT 1));

COMMIT;
