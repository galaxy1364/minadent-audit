-- Align the deployed schema with the persisted application interfaces.
-- Additive only: existing rows and values are preserved.
BEGIN;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS anticoagulant_use boolean;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS inr_value numeric;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS bisphosphonate_use boolean;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS bp_systolic numeric;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS bp_diastolic numeric;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS diabetes_hba1c numeric;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS endocarditis_prophylaxis boolean;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS pregnancy_trimester numeric;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS family_head_id uuid;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS family_relationship text;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS medical_council_number text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS check_in_time timestamptz;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS chair_entry_time timestamptz;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS chair_exit_time timestamptz;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS materials_used jsonb;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS insurance_share numeric;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS patient_share numeric;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS primary_insurance_share numeric;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS supplementary_insurance_share numeric;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS franchise_amount numeric;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS plan_option text;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS prerequisite_override boolean;
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS prerequisite_override_reason text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS pos_rrn text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS pos_terminal_id text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS card_last4 text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS pos_bank_name text;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS dispatch_type text;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS courier_name text;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS courier_phone text;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS tracking_code text;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS dispatched_at timestamptz;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS expected_return_date text;
ALTER TABLE public.insurance_companies ADD COLUMN IF NOT EXISTS tier text;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS electronic_tracking_code text;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS insurance_system text;
ALTER TABLE public.treatment_phases ADD COLUMN IF NOT EXISTS plan_option text;
ALTER TABLE public.treatment_phases ADD COLUMN IF NOT EXISTS plan_name text;
ALTER TABLE public.treatment_phases ADD COLUMN IF NOT EXISTS is_accepted boolean;
ALTER TABLE public.consent_forms ADD COLUMN IF NOT EXISTS template_key text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS sayad_status text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS transferred_to_name text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS transferred_to_type text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS transferred_to_id text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS transferred_date text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS transferred_notes text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS guarantee_status text;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS guarantee_returned_at timestamptz;
ALTER TABLE public.cheques ADD COLUMN IF NOT EXISTS guarantee_return_notes text;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS torque_ncm numeric;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS isq_value numeric;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS lot_number text;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS serial_number text;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS bone_density text;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS abutment_type text;
ALTER TABLE public.implant_cases ADD COLUMN IF NOT EXISTS crown_material text;

CREATE TABLE IF NOT EXISTS public.smile_design_cases (
  id uuid PRIMARY KEY,
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid,
  exam_date text,
  gender text,
  central_incisor_width_mm numeric,
  central_incisor_length_mm numeric,
  lateral_incisor_width_mm numeric,
  canine_width_mm numeric,
  midline_deviation_mm numeric,
  incisal_canting_degrees numeric,
  incisal_display_at_rest_mm numeric,
  continuous_gingival_exposure_mm numeric,
  smile_arc text,
  target_shade text,
  golden_proportion_compliance numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sync_version integer NOT NULL DEFAULT 1
);
ALTER TABLE public.smile_design_cases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.smile_design_cases FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.smile_design_cases TO authenticated;
GRANT ALL ON public.smile_design_cases TO service_role;
CREATE INDEX IF NOT EXISTS smile_design_cases_clinic_updated_idx ON public.smile_design_cases(clinic_id, updated_at, id);
CREATE INDEX IF NOT EXISTS smile_design_cases_patient_idx ON public.smile_design_cases(patient_id);
CREATE POLICY clinic_select ON public.smile_design_cases FOR SELECT TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_insert ON public.smile_design_cases FOR INSERT TO authenticated  WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_update ON public.smile_design_cases FOR UPDATE TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments'))) WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));

CREATE TABLE IF NOT EXISTS public.perio_plastic_cases (
  id uuid PRIMARY KEY,
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid,
  exam_date text,
  tooth_fdi numeric,
  is_aesthetic_zone boolean,
  buccal_recession_depth_mm numeric,
  interproximal_loss_mm numeric,
  keratinized_tissue_width_mm numeric,
  gingival_thickness_mm numeric,
  has_nccl boolean,
  patient_is_smoker boolean,
  cairo_classification text,
  surgical_approach text,
  root_coverage_predictability text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sync_version integer NOT NULL DEFAULT 1
);
ALTER TABLE public.perio_plastic_cases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.perio_plastic_cases FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.perio_plastic_cases TO authenticated;
GRANT ALL ON public.perio_plastic_cases TO service_role;
CREATE INDEX IF NOT EXISTS perio_plastic_cases_clinic_updated_idx ON public.perio_plastic_cases(clinic_id, updated_at, id);
CREATE INDEX IF NOT EXISTS perio_plastic_cases_patient_idx ON public.perio_plastic_cases(patient_id);
CREATE POLICY clinic_select ON public.perio_plastic_cases FOR SELECT TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_insert ON public.perio_plastic_cases FOR INSERT TO authenticated  WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_update ON public.perio_plastic_cases FOR UPDATE TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments'))) WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));

CREATE TABLE IF NOT EXISTS public.tscan_recordings (
  id uuid PRIMARY KEY,
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid,
  recording_date text,
  left_side_force_percent numeric,
  right_side_force_percent numeric,
  anterior_force_percent numeric,
  posterior_force_percent numeric,
  right_lateral_dt_sec numeric,
  left_lateral_dt_sec numeric,
  protrusive_dt_sec numeric,
  is_balanced boolean,
  is_dtr_indicated boolean,
  highest_force_tooth_fdi numeric,
  highest_force_percent numeric,
  tooth_forces jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sync_version integer NOT NULL DEFAULT 1
);
ALTER TABLE public.tscan_recordings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tscan_recordings FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.tscan_recordings TO authenticated;
GRANT ALL ON public.tscan_recordings TO service_role;
CREATE INDEX IF NOT EXISTS tscan_recordings_clinic_updated_idx ON public.tscan_recordings(clinic_id, updated_at, id);
CREATE INDEX IF NOT EXISTS tscan_recordings_patient_idx ON public.tscan_recordings(patient_id);
CREATE POLICY clinic_select ON public.tscan_recordings FOR SELECT TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_insert ON public.tscan_recordings FOR INSERT TO authenticated  WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));
CREATE POLICY clinic_update ON public.tscan_recordings FOR UPDATE TO authenticated USING (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments'))) WITH CHECK (clinic_id = (select public.app_clinic_id()) AND (select public.has_module_permission('/treatments')));

NOTIFY pgrst, 'reload schema';
COMMIT;
