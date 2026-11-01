-- LOCAL TEST FIXTURE ONLY. Schema-only snapshot, 2026-11-01.
-- No clinic rows or provider HTTP function. Not a production migration.
BEGIN;
DO $local_guard$ BEGIN
  IF current_setting('minadent.local_acceptance', true) IS DISTINCT FROM 'enabled' THEN
    RAISE EXCEPTION 'Use the guarded local initializer; production use is forbidden';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
    RAISE EXCEPTION 'Expected empty public schema; refusing initialization';
  END IF;
END $local_guard$;
SET LOCAL check_function_bodies = off;
CREATE SCHEMA minadent_private;
CREATE SEQUENCE public.server_audit_log_id_seq;
CREATE TABLE public."custom_roles" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"role_key" text NOT NULL,
"label" text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"is_active" boolean DEFAULT true NOT NULL);
CREATE TABLE public."clinic_settings" ("clinic_id" uuid NOT NULL,
"key" text NOT NULL,
"value" jsonb DEFAULT '{}'::jsonb NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL);
CREATE TABLE public."push_subscriptions" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid DEFAULT 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid NOT NULL,
"user_id" uuid NOT NULL,
"endpoint" text NOT NULL,
"p256dh" text NOT NULL,
"auth_key" text NOT NULL,
"user_agent" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL);
CREATE TABLE public."users" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"full_name" text,
"role" text DEFAULT 'receptionist'::text NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"doctor_id" uuid,
"staff_id" uuid);
CREATE TABLE public."patients" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"national_id" text,
"first_name" text NOT NULL,
"last_name" text NOT NULL,
"phone" text,
"phone2" text,
"email" text,
"birth_date" date,
"gender" text,
"address" text,
"medical_history" text,
"allergies" text,
"insurance_info" text,
"notes" text,
"avatar_url" text,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"file_number" text,
"file_number_manual" boolean DEFAULT false,
"file_number_assigned_at" timestamp with time zone,
"blood_type" text,
"medications" text,
"medical_conditions" text,
"credit_limit" numeric,
"referral_source" text,
"vip_level" integer,
"tags" text[],
"city" text,
"province" text,
"postal_code" text,
"insurance_number" text,
"primary_doctor_id" uuid,
"anticoagulant_use" boolean,
"inr_value" numeric,
"bisphosphonate_use" boolean,
"bp_systolic" numeric,
"bp_diastolic" numeric,
"diabetes_hba1c" numeric,
"endocarditis_prophylaxis" boolean,
"pregnancy_trimester" numeric,
"family_head_id" uuid,
"family_relationship" text);
CREATE TABLE public."payment_plans" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"encounter_id" uuid,
"total_amount" numeric NOT NULL,
"installment_count" integer NOT NULL,
"start_date" date NOT NULL,
"status" text DEFAULT 'active'::text NOT NULL,
"notes" text,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."expenses" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"category" text NOT NULL,
"amount" numeric NOT NULL,
"description" text,
"date" date NOT NULL,
"payment_method" text,
"reference" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."insurance_claims" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"company_id" uuid,
"encounter_id" uuid,
"claim_number" text,
"amount" numeric,
"approved_amount" numeric,
"status" text DEFAULT 'draft'::text NOT NULL,
"submitted_at" timestamp with time zone,
"response_at" timestamp with time zone,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"payment_recorded_at" timestamp with time zone,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."payments" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"encounter_id" uuid,
"amount" numeric NOT NULL,
"payment_method" text NOT NULL,
"reference" text,
"notes" text,
"status" text DEFAULT 'completed'::text NOT NULL,
"payment_date" date NOT NULL,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"implant_case_id" uuid,
"treatment_id" uuid,
"doctor_id" uuid,
"pos_rrn" text,
"pos_terminal_id" text,
"card_last4" text,
"pos_bank_name" text);
CREATE TABLE public."insurance_companies" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"name" text NOT NULL,
"code" text,
"phone" text,
"address" text,
"discount_percentage" numeric,
"coverage_percentage" numeric,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"tier" text);
CREATE TABLE public."installments" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"payment_plan_id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"installment_number" integer NOT NULL,
"amount" numeric NOT NULL,
"due_date" date NOT NULL,
"payment_date" date,
"status" text DEFAULT 'pending'::text NOT NULL,
"reminder_sent" boolean DEFAULT false,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."encounters" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"appointment_id" uuid,
"encounter_date" date NOT NULL,
"chief_complaint" text,
"diagnosis" text,
"treatment_plan" text,
"notes" text,
"status" text DEFAULT 'in_progress'::text NOT NULL,
"total_amount" numeric,
"paid_amount" numeric,
"discount_amount" numeric,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."doctors" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"user_id" uuid,
"clinic_id" uuid NOT NULL,
"name" text,
"specialty" text,
"license_number" text,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"staff_id" uuid,
"color" text,
"medical_council_number" text);
CREATE TABLE public."treatments" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"encounter_id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"tooth_number" text,
"tooth_surface" text,
"procedure_code" text,
"procedure_name" text,
"description" text,
"quantity" numeric DEFAULT 1,
"unit_price" numeric,
"discount" numeric DEFAULT 0,
"total_price" numeric,
"lab_id" uuid,
"lab_cost" numeric,
"status" text DEFAULT 'planned'::text NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"procedure_category" text,
"doctor_share" numeric,
"doctor_share_calculated" boolean DEFAULT false,
"materials_used" jsonb,
"insurance_share" numeric,
"patient_share" numeric,
"primary_insurance_share" numeric,
"supplementary_insurance_share" numeric,
"franchise_amount" numeric,
"plan_option" text,
"prerequisite_override" boolean,
"prerequisite_override_reason" text);
CREATE TABLE public."units" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"name" text NOT NULL,
"number" integer,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."procedures" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"code" text NOT NULL,
"name" text NOT NULL,
"category" text,
"default_price" numeric,
"description" text,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."cash_register_sessions" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
"closed_at" timestamp with time zone,
"opening_balance" numeric DEFAULT 0 NOT NULL,
"expected_closing_balance" numeric,
"counted_closing_balance" numeric,
"discrepancy" numeric,
"opened_by" uuid,
"closed_by" uuid,
"status" text DEFAULT 'open'::text NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."personal_finance_items" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"item_type" text NOT NULL,
"title" text NOT NULL,
"counterparty" text,
"total_amount" numeric DEFAULT 0 NOT NULL,
"paid_amount" numeric DEFAULT 0 NOT NULL,
"due_date" date,
"monthly_amount" numeric,
"interest_rate" numeric,
"cheque_number" text,
"bank_name" text,
"status" text DEFAULT 'active'::text NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."minadent_entity_records" ("entity_name" text NOT NULL,
"id" text DEFAULT encode(gen_random_bytes(12), 'hex'::text) NOT NULL,
"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"version" bigint DEFAULT 0 NOT NULL);
CREATE TABLE public."online_booking_requests" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"full_name" text NOT NULL,
"phone" text NOT NULL,
"preferred_date" date,
"preferred_time" text,
"reason" text,
"notes" text,
"status" text DEFAULT 'pending'::text NOT NULL,
"converted_appointment_id" uuid,
"reviewed_by" text,
"reviewed_at" timestamp with time zone,
"created_at" timestamp with time zone DEFAULT now() NOT NULL);
CREATE TABLE public."implant_cost_items" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"implant_case_id" uuid NOT NULL,
"kind" text NOT NULL,
"label" text NOT NULL,
"variant" text,
"quantity" integer DEFAULT 1 NOT NULL,
"unit_price" numeric DEFAULT 0 NOT NULL,
"doctor_id" uuid,
"notes" text,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."laboratories" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"name" text NOT NULL,
"type" text,
"contact_person" text,
"phone" text,
"email" text,
"address" text,
"default_for" text,
"is_active" boolean DEFAULT true NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."patient_policies" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"company_id" uuid,
"policy_number" text,
"start_date" date,
"end_date" date,
"coverage_percentage" numeric(5,2) DEFAULT 0 NOT NULL,
"ceiling_amount" numeric(14,0),
"is_active" boolean DEFAULT true NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."patient_timeline" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"event_type" text NOT NULL,
"event_date" date NOT NULL,
"title" text,
"description" text,
"reference_id" uuid,
"metadata" jsonb,
"created_at" timestamp with time zone DEFAULT now() NOT NULL);
CREATE TABLE public."radiology_images" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"encounter_id" uuid,
"image_type" text,
"tooth_number" text,
"image_url" text,
"description" text,
"taken_at" timestamp with time zone,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."staff" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"full_name" text NOT NULL,
"role" text,
"phone" text,
"email" text,
"hire_date" date,
"salary" numeric,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_doctor" boolean DEFAULT false,
"share_percentage" numeric,
"share_type" text,
"fixed_share_amount" numeric,
"specialty" text,
"license_number" text,
"is_clinic_owner" boolean DEFAULT false,
"user_id" uuid,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."treatment_packages" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"name" text NOT NULL,
"description" text,
"included_procedures" jsonb,
"total_price" numeric,
"discount_percentage" numeric,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."waiting_list" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"preferred_date" date,
"preferred_time" time without time zone,
"reason" text,
"priority" integer DEFAULT 0,
"status" text DEFAULT 'waiting'::text NOT NULL,
"notified_at" timestamp with time zone,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."lab_orders" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"lab_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"encounter_id" uuid,
"work_type" text,
"tooth_number" text,
"shade" text,
"material" text,
"deadline" date,
"status" text DEFAULT 'pending'::text NOT NULL,
"cost" numeric,
"received_at" timestamp with time zone,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"stage" text DEFAULT 'scan_impression'::text,
"sent_at" timestamp with time zone,
"shelf" text,
"shelf_number" text,
"shelf_space" text,
"alarm_date" date,
"work_done" boolean DEFAULT false NOT NULL,
"delivered" boolean DEFAULT false NOT NULL,
"material_returned" boolean DEFAULT false NOT NULL,
"tooth_surface" text,
"delivery_appointment_id" uuid,
"reminder_sent_at" timestamp with time zone,
"reminder_status" text,
"push_sent_at" timestamp with time zone,
"sync_version" integer DEFAULT 1 NOT NULL,
"dispatch_type" text,
"courier_name" text,
"courier_phone" text,
"tracking_code" text,
"dispatched_at" timestamp with time zone,
"expected_return_date" text);
CREATE TABLE public."prescriptions" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"encounter_id" uuid,
"medications" jsonb,
"notes" text,
"status" text DEFAULT 'active'::text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"electronic_tracking_code" text,
"insurance_system" text);
CREATE TABLE public."sms_dispatch_limits" ("clinic_id" uuid NOT NULL,
"recipient" text NOT NULL,
"bucket" timestamp with time zone NOT NULL,
"actor_id" text NOT NULL,
"dispatch_count" integer DEFAULT 0 NOT NULL);
CREATE TABLE public."sms_logs" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"recipient" text NOT NULL,
"message" text NOT NULL,
"type" text,
"status" text NOT NULL,
"provider_message_id" text,
"error" text,
"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
"clinic_id" uuid);
CREATE TABLE public."consent_forms" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"treatment_description" text,
"risks" text,
"signed_at" timestamp with time zone,
"signed_by_patient" boolean DEFAULT false,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"signature_data" text,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"template_key" text);
CREATE TABLE public."inventory_items" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"category_id" uuid,
"name" text NOT NULL,
"brand" text,
"unit" text,
"quantity" numeric DEFAULT 0,
"min_quantity" numeric DEFAULT 0,
"unit_cost" numeric,
"supplier" text,
"expiry_date" date,
"location" text,
"notes" text,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"barcode" text);
CREATE TABLE public."role_permissions" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"role_key" text NOT NULL,
"module_path" text NOT NULL,
"allowed" boolean DEFAULT false NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."implant_cases" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"tooth_number" text,
"brand" text,
"model" text,
"diameter" text,
"length" text,
"surgery_date" date,
"healing_abutment_date" date,
"impression_date" date,
"crown_delivery_date" date,
"stage" text,
"bone_graft" boolean DEFAULT false,
"gbr" boolean DEFAULT false,
"membrane_used" boolean DEFAULT false,
"extraction_needed" boolean DEFAULT false,
"sinus_lift" boolean DEFAULT false,
"immediate_loading" boolean DEFAULT false,
"total_cost" numeric,
"paid_amount" numeric,
"warranty_years" integer,
"surgery_fee_mode" text,
"surgery_fee_amount" numeric,
"surgery_settled" boolean DEFAULT false,
"prosthesis_doctor_id" uuid,
"prosthesis_fee_amount" numeric,
"prosthesis_settled" boolean DEFAULT false,
"notes" text,
"success_status" text,
"failure_reason" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"bone_graft_cost" numeric,
"sinus_lift_cost" numeric,
"healing_months" integer,
"opg_reminder_date" date,
"lab_order_id" uuid,
"extras" jsonb DEFAULT '[]'::jsonb NOT NULL,
"reminder_sent_at" timestamp with time zone,
"reminder_stage" text,
"reminder_status" text,
"push_sent_at" timestamp with time zone,
"push_stage" text,
"sync_version" integer DEFAULT 1 NOT NULL,
"torque_ncm" numeric,
"isq_value" numeric,
"lot_number" text,
"serial_number" text,
"bone_density" text,
"abutment_type" text,
"crown_material" text);
CREATE TABLE public."implant_components" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"implant_case_id" uuid NOT NULL,
"component_type" text,
"brand" text,
"model" text,
"serial_number" text,
"cost" numeric,
"placed_date" date,
"notes" text,
"include_in_doctor_share" boolean DEFAULT true,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"inventory_item_id" uuid,
"is_active" boolean DEFAULT true NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."inventory_categories" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"name" text NOT NULL,
"description" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."manual_reminders" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid,
"title" text NOT NULL,
"amount" numeric,
"due_date" date NOT NULL,
"notes" text,
"status" text DEFAULT 'pending'::text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"reminder_sent_at" timestamp with time zone,
"reminder_status" text,
"push_sent_at" timestamp with time zone);
CREATE TABLE public."doctor_schedules" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"doctor_id" uuid NOT NULL,
"day_of_week" integer NOT NULL,
"start_time" time without time zone NOT NULL,
"end_time" time without time zone NOT NULL,
"slot_duration" integer DEFAULT 30,
"break_duration" integer,
"break_start" time without time zone,
"break_end" time without time zone,
"max_appointments" integer,
"is_active" boolean DEFAULT true NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."sms_templates" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"type" text NOT NULL,
"name" text NOT NULL,
"template" text NOT NULL,
"is_active" boolean DEFAULT true NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."tooth_records" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"patient_id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"tooth_number" text NOT NULL,
"is_missing" boolean DEFAULT false,
"is_implant" boolean DEFAULT false,
"notes" text,
"surfaces" text,
"condition" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."ortho_exams" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"exam_date" text NOT NULL,
"molar_class_right" text DEFAULT 'not_applicable'::text NOT NULL,
"molar_class_left" text DEFAULT 'not_applicable'::text NOT NULL,
"canine_class_right" text DEFAULT 'not_applicable'::text NOT NULL,
"canine_class_left" text DEFAULT 'not_applicable'::text NOT NULL,
"overjet_mm" numeric DEFAULT 0 NOT NULL,
"overbite_percent" numeric DEFAULT 0 NOT NULL,
"midline_shift_upper_mm" numeric DEFAULT 0 NOT NULL,
"midline_shift_lower_mm" numeric DEFAULT 0 NOT NULL,
"crossbite_anterior" boolean DEFAULT false NOT NULL,
"crossbite_posterior_right" boolean DEFAULT false NOT NULL,
"crossbite_posterior_left" boolean DEFAULT false NOT NULL,
"crowding_upper" text DEFAULT 'none'::text NOT NULL,
"crowding_lower" text DEFAULT 'none'::text NOT NULL,
"spacing_upper" text DEFAULT 'none'::text NOT NULL,
"spacing_lower" text DEFAULT 'none'::text NOT NULL,
"diastema_mm" numeric DEFAULT 0 NOT NULL,
"facial_profile" text DEFAULT 'straight'::text NOT NULL,
"lip_competence" text DEFAULT 'competent'::text NOT NULL,
"habits" jsonb DEFAULT '[]'::jsonb NOT NULL,
"tmj_status" text DEFAULT 'normal'::text NOT NULL,
"treatment_stage" text DEFAULT 'initial_consult'::text NOT NULL,
"appliance_type" text,
"estimated_duration_months" integer,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."perio_exams" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"exam_date" text NOT NULL,
"teeth_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."notification_logs" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"appointment_id" uuid,
"patient_id" uuid,
"type" text NOT NULL,
"status" text NOT NULL,
"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
"message_content" text,
"response_data" jsonb,
"clinic_id" uuid);
CREATE TABLE public."appointments" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"unit_id" uuid,
"date" date NOT NULL,
"start_time" time without time zone NOT NULL,
"end_time" time without time zone NOT NULL,
"status" text DEFAULT 'scheduled'::text NOT NULL,
"type" text,
"notes" text,
"duration_minutes" integer,
"reminder_sent" boolean DEFAULT false,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"last_reminder_sent" timestamp with time zone,
"reminder_count" integer DEFAULT 0,
"reminder_enabled" boolean DEFAULT true,
"booking_source" text,
"confirmed_at" timestamp with time zone,
"confirmed_by" uuid,
"estimated_fee" numeric,
"check_in_time" timestamp with time zone,
"chair_entry_time" timestamp with time zone,
"chair_exit_time" timestamp with time zone);
CREATE TABLE public."treatment_phases" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"phase_number" integer NOT NULL,
"title" text,
"description" text,
"procedures" text,
"estimated_cost" numeric,
"actual_cost" numeric,
"estimated_duration_days" integer,
"status" text DEFAULT 'planned'::text NOT NULL,
"start_date" date,
"end_date" date,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"plan_option" text,
"plan_name" text,
"is_accepted" boolean);
CREATE TABLE public."smile_design_cases" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"exam_date" text,
"gender" text,
"central_incisor_width_mm" numeric,
"central_incisor_length_mm" numeric,
"lateral_incisor_width_mm" numeric,
"canine_width_mm" numeric,
"midline_deviation_mm" numeric,
"incisal_canting_degrees" numeric,
"incisal_display_at_rest_mm" numeric,
"continuous_gingival_exposure_mm" numeric,
"smile_arc" text,
"target_shade" text,
"golden_proportion_compliance" numeric,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."perio_plastic_cases" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"exam_date" text,
"tooth_fdi" numeric,
"is_aesthetic_zone" boolean,
"buccal_recession_depth_mm" numeric,
"interproximal_loss_mm" numeric,
"keratinized_tissue_width_mm" numeric,
"gingival_thickness_mm" numeric,
"has_nccl" boolean,
"patient_is_smoker" boolean,
"cairo_classification" text,
"surgical_approach" text,
"root_coverage_predictability" text,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."cheques" ("id" uuid DEFAULT gen_random_uuid() NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"amount" numeric NOT NULL,
"bank_name" text,
"branch" text,
"cheque_number" text,
"account_number" text,
"issue_date" date NOT NULL,
"due_date" date NOT NULL,
"payee_name" text,
"status" text DEFAULT 'pending'::text NOT NULL,
"notes" text,
"created_by" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL,
"sayad_id" text,
"purpose" text DEFAULT 'payment'::text NOT NULL,
"payment_plan_id" uuid,
"installment_id" uuid,
"sayad_status" text,
"transferred_to_name" text,
"transferred_to_type" text,
"transferred_to_id" text,
"transferred_date" text,
"transferred_notes" text,
"guarantee_status" text,
"guarantee_returned_at" timestamp with time zone,
"guarantee_return_notes" text);
CREATE TABLE public."tscan_recordings" ("id" uuid NOT NULL,
"clinic_id" uuid NOT NULL,
"patient_id" uuid NOT NULL,
"doctor_id" uuid,
"recording_date" text,
"left_side_force_percent" numeric,
"right_side_force_percent" numeric,
"anterior_force_percent" numeric,
"posterior_force_percent" numeric,
"right_lateral_dt_sec" numeric,
"left_lateral_dt_sec" numeric,
"protrusive_dt_sec" numeric,
"is_balanced" boolean,
"is_dtr_indicated" boolean,
"highest_force_tooth_fdi" numeric,
"highest_force_percent" numeric,
"tooth_forces" jsonb,
"notes" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"sync_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE public."server_audit_log" ("id" bigint DEFAULT nextval('server_audit_log_id_seq'::regclass) NOT NULL,
"clinic_id" uuid NOT NULL,
"table_name" text NOT NULL,
"operation" text NOT NULL,
"record_id" text NOT NULL,
"summary" text DEFAULT ''::text NOT NULL,
"actor_id" uuid,
"actor_name" text DEFAULT 'کاربر سیستم'::text NOT NULL,
"actor_role" text,
"ip_address" inet,
"user_agent" text,
"event_source" text DEFAULT 'client_reported'::text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL);
ALTER TABLE public."custom_roles" ADD CONSTRAINT "custom_roles_clinic_id_role_key_key" UNIQUE (clinic_id, role_key);
ALTER TABLE public."custom_roles" ADD CONSTRAINT "custom_roles_pkey" PRIMARY KEY (id);
ALTER TABLE public."clinic_settings" ADD CONSTRAINT "clinic_settings_pkey" PRIMARY KEY (clinic_id, key);
ALTER TABLE public."push_subscriptions" ADD CONSTRAINT "push_subscriptions_endpoint_key" UNIQUE (endpoint);
ALTER TABLE public."push_subscriptions" ADD CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY (id);
ALTER TABLE public."users" ADD CONSTRAINT "users_pkey" PRIMARY KEY (id);
ALTER TABLE public."users" ADD CONSTRAINT "users_role_check" CHECK ((role = ANY (ARRAY['owner'::text, 'doctor'::text, 'receptionist'::text, 'assistant'::text, 'lab_technician'::text, 'accountant'::text])));
ALTER TABLE public."patients" ADD CONSTRAINT "patients_pkey" PRIMARY KEY (id);
ALTER TABLE public."payment_plans" ADD CONSTRAINT "payment_plans_pkey" PRIMARY KEY (id);
ALTER TABLE public."expenses" ADD CONSTRAINT "expenses_pkey" PRIMARY KEY (id);
ALTER TABLE public."insurance_claims" ADD CONSTRAINT "insurance_claims_pkey" PRIMARY KEY (id);
ALTER TABLE public."payments" ADD CONSTRAINT "payments_pkey" PRIMARY KEY (id);
ALTER TABLE public."payments" ADD CONSTRAINT "payments_positive_finite_amount" CHECK (((amount > (0)::numeric) AND (amount <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric]))));
ALTER TABLE public."insurance_companies" ADD CONSTRAINT "insurance_companies_pkey" PRIMARY KEY (id);
ALTER TABLE public."installments" ADD CONSTRAINT "installments_pkey" PRIMARY KEY (id);
ALTER TABLE public."encounters" ADD CONSTRAINT "encounters_pkey" PRIMARY KEY (id);
ALTER TABLE public."doctors" ADD CONSTRAINT "doctors_pkey" PRIMARY KEY (id);
ALTER TABLE public."treatments" ADD CONSTRAINT "treatments_pkey" PRIMARY KEY (id);
ALTER TABLE public."units" ADD CONSTRAINT "units_pkey" PRIMARY KEY (id);
ALTER TABLE public."procedures" ADD CONSTRAINT "procedures_pkey" PRIMARY KEY (id);
ALTER TABLE public."cash_register_sessions" ADD CONSTRAINT "cash_register_sessions_pkey" PRIMARY KEY (id);
ALTER TABLE public."cash_register_sessions" ADD CONSTRAINT "cash_register_sessions_status_check" CHECK ((status = ANY (ARRAY['open'::text, 'closed'::text])));
ALTER TABLE public."personal_finance_items" ADD CONSTRAINT "personal_finance_items_item_type_check" CHECK ((item_type = ANY (ARRAY['loan'::text, 'rent'::text, 'cheque'::text, 'debt'::text, 'other'::text])));
ALTER TABLE public."personal_finance_items" ADD CONSTRAINT "personal_finance_items_pkey" PRIMARY KEY (id);
ALTER TABLE public."personal_finance_items" ADD CONSTRAINT "personal_finance_items_status_check" CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'overdue'::text, 'cancelled'::text])));
ALTER TABLE public."minadent_entity_records" ADD CONSTRAINT "minadent_entity_data_object" CHECK ((jsonb_typeof(data) = 'object'::text));
ALTER TABLE public."minadent_entity_records" ADD CONSTRAINT "minadent_entity_id_nonempty" CHECK ((length(btrim(id)) > 0));
ALTER TABLE public."minadent_entity_records" ADD CONSTRAINT "minadent_entity_name_nonempty" CHECK ((length(btrim(entity_name)) > 0));
ALTER TABLE public."minadent_entity_records" ADD CONSTRAINT "minadent_entity_records_pkey" PRIMARY KEY (entity_name, id);
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_full_name_len" CHECK (((char_length(full_name) >= 2) AND (char_length(full_name) <= 120)));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_notes_len" CHECK (((notes IS NULL) OR (char_length(notes) <= 1000)));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_phone_format" CHECK ((phone ~ '^(09[0-9]{9}|[+]989[0-9]{9}|00989[0-9]{9})$'::text));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_phone_len" CHECK (((char_length(phone) >= 7) AND (char_length(phone) <= 24)));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_preferred_time_len" CHECK (((preferred_time IS NULL) OR (char_length(preferred_time) <= 10)));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "obr_reason_len" CHECK (((reason IS NULL) OR (char_length(reason) <= 500)));
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "online_booking_requests_pkey" PRIMARY KEY (id);
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "online_booking_requests_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'converted'::text])));
ALTER TABLE public."implant_cost_items" ADD CONSTRAINT "implant_cost_items_pkey" PRIMARY KEY (id);
ALTER TABLE public."implant_cost_items" ADD CONSTRAINT "implant_cost_items_quantity_check" CHECK ((quantity > 0));
ALTER TABLE public."implant_cost_items" ADD CONSTRAINT "implant_cost_items_unit_price_check" CHECK ((unit_price >= (0)::numeric));
ALTER TABLE public."laboratories" ADD CONSTRAINT "laboratories_pkey" PRIMARY KEY (id);
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_ceiling_amount_check" CHECK (((ceiling_amount IS NULL) OR (ceiling_amount >= (0)::numeric)));
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_coverage_percentage_check" CHECK (((coverage_percentage >= (0)::numeric) AND (coverage_percentage <= (100)::numeric)));
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_date_order" CHECK (((start_date IS NULL) OR (end_date IS NULL) OR (start_date <= end_date)));
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_pkey" PRIMARY KEY (id);
ALTER TABLE public."patient_timeline" ADD CONSTRAINT "patient_timeline_pkey" PRIMARY KEY (id);
ALTER TABLE public."radiology_images" ADD CONSTRAINT "radiology_images_pkey" PRIMARY KEY (id);
ALTER TABLE public."staff" ADD CONSTRAINT "staff_pkey" PRIMARY KEY (id);
ALTER TABLE public."treatment_packages" ADD CONSTRAINT "treatment_packages_pkey" PRIMARY KEY (id);
ALTER TABLE public."waiting_list" ADD CONSTRAINT "waiting_list_pkey" PRIMARY KEY (id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_delivery_after_work" CHECK (((delivered = false) OR (work_done = true)));
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_pkey" PRIMARY KEY (id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_shelf_complete" CHECK ((((shelf IS NULL) AND (shelf_number IS NULL) AND (shelf_space IS NULL)) OR ((shelf IS NOT NULL) AND (shelf_number IS NOT NULL) AND (shelf_space IS NOT NULL))));
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_stage_check" CHECK ((stage = ANY (ARRAY['scan_impression'::text, 'sent_to_courier'::text, 'cad_cam_design'::text, 'firing_layering'::text, 'quality_control'::text, 'ready_delivery'::text])));
ALTER TABLE public."prescriptions" ADD CONSTRAINT "prescriptions_pkey" PRIMARY KEY (id);
ALTER TABLE public."sms_dispatch_limits" ADD CONSTRAINT "sms_dispatch_limits_dispatch_count_check" CHECK ((dispatch_count >= 0));
ALTER TABLE public."sms_dispatch_limits" ADD CONSTRAINT "sms_dispatch_limits_pkey" PRIMARY KEY (clinic_id, recipient, bucket, actor_id);
ALTER TABLE public."sms_logs" ADD CONSTRAINT "sms_logs_pkey" PRIMARY KEY (id);
ALTER TABLE public."consent_forms" ADD CONSTRAINT "consent_forms_pkey" PRIMARY KEY (id);
ALTER TABLE public."inventory_items" ADD CONSTRAINT "inventory_items_pkey" PRIMARY KEY (id);
ALTER TABLE public."role_permissions" ADD CONSTRAINT "role_permissions_clinic_id_role_key_module_path_key" UNIQUE (clinic_id, role_key, module_path);
ALTER TABLE public."role_permissions" ADD CONSTRAINT "role_permissions_pkey" PRIMARY KEY (id);
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_pkey" PRIMARY KEY (id);
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_surgery_fee_mode_check" CHECK ((surgery_fee_mode = ANY (ARRAY['formula'::text, 'negotiated'::text])));
ALTER TABLE public."implant_components" ADD CONSTRAINT "implant_components_pkey" PRIMARY KEY (id);
ALTER TABLE public."inventory_categories" ADD CONSTRAINT "inventory_categories_pkey" PRIMARY KEY (id);
ALTER TABLE public."manual_reminders" ADD CONSTRAINT "manual_reminders_pkey" PRIMARY KEY (id);
ALTER TABLE public."manual_reminders" ADD CONSTRAINT "manual_reminders_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text, 'cancelled'::text])));
ALTER TABLE public."doctor_schedules" ADD CONSTRAINT "doctor_schedules_pkey" PRIMARY KEY (id);
ALTER TABLE public."sms_templates" ADD CONSTRAINT "sms_templates_pkey" PRIMARY KEY (id);
ALTER TABLE public."tooth_records" ADD CONSTRAINT "tooth_records_pkey" PRIMARY KEY (id);
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_canine_class_left_chk" CHECK ((canine_class_left = ANY (ARRAY['class_1'::text, 'class_2'::text, 'class_3'::text, 'not_applicable'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_canine_class_right_chk" CHECK ((canine_class_right = ANY (ARRAY['class_1'::text, 'class_2'::text, 'class_3'::text, 'not_applicable'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_crowding_lower_chk" CHECK ((crowding_lower = ANY (ARRAY['none'::text, 'mild'::text, 'moderate'::text, 'severe'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_crowding_upper_chk" CHECK ((crowding_upper = ANY (ARRAY['none'::text, 'mild'::text, 'moderate'::text, 'severe'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_exams_pkey" PRIMARY KEY (id);
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_facial_profile_chk" CHECK ((facial_profile = ANY (ARRAY['straight'::text, 'convex'::text, 'concave'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_lip_competence_chk" CHECK ((lip_competence = ANY (ARRAY['competent'::text, 'incompetent'::text, 'potentially_competent'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_molar_class_left_chk" CHECK ((molar_class_left = ANY (ARRAY['class_1'::text, 'class_2_div_1'::text, 'class_2_div_2'::text, 'class_3'::text, 'not_applicable'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_molar_class_right_chk" CHECK ((molar_class_right = ANY (ARRAY['class_1'::text, 'class_2_div_1'::text, 'class_2_div_2'::text, 'class_3'::text, 'not_applicable'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_spacing_lower_chk" CHECK ((spacing_lower = ANY (ARRAY['none'::text, 'mild'::text, 'moderate'::text, 'severe'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_spacing_upper_chk" CHECK ((spacing_upper = ANY (ARRAY['none'::text, 'mild'::text, 'moderate'::text, 'severe'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_tmj_status_chk" CHECK ((tmj_status = ANY (ARRAY['normal'::text, 'clicking_right'::text, 'clicking_left'::text, 'clicking_bilateral'::text, 'pain'::text, 'limited_opening'::text])));
ALTER TABLE public."ortho_exams" ADD CONSTRAINT "ortho_treatment_stage_chk" CHECK ((treatment_stage = ANY (ARRAY['initial_consult'::text, 'records_taken'::text, 'in_treatment'::text, 'retention'::text, 'completed'::text])));
ALTER TABLE public."perio_exams" ADD CONSTRAINT "perio_exams_pkey" PRIMARY KEY (id);
ALTER TABLE public."notification_logs" ADD CONSTRAINT "notification_logs_pkey" PRIMARY KEY (id);
ALTER TABLE public."appointments" ADD CONSTRAINT "appointments_ordered_time" CHECK ((end_time > start_time));
ALTER TABLE public."appointments" ADD CONSTRAINT "appointments_pkey" PRIMARY KEY (id);
ALTER TABLE public."treatment_phases" ADD CONSTRAINT "treatment_phases_pkey" PRIMARY KEY (id);
ALTER TABLE public."smile_design_cases" ADD CONSTRAINT "smile_design_cases_pkey" PRIMARY KEY (id);
ALTER TABLE public."perio_plastic_cases" ADD CONSTRAINT "perio_plastic_cases_pkey" PRIMARY KEY (id);
ALTER TABLE public."cheques" ADD CONSTRAINT "cheques_pkey" PRIMARY KEY (id);
ALTER TABLE public."cheques" ADD CONSTRAINT "cheques_purpose_check" CHECK ((purpose = ANY (ARRAY['payment'::text, 'guarantee'::text])));
ALTER TABLE public."tscan_recordings" ADD CONSTRAINT "tscan_recordings_pkey" PRIMARY KEY (id);
ALTER TABLE public."server_audit_log" ADD CONSTRAINT "server_audit_log_operation_check" CHECK ((operation = ANY (ARRAY['insert'::text, 'update'::text, 'delete'::text, 'view'::text])));
ALTER TABLE public."server_audit_log" ADD CONSTRAINT "server_audit_log_pkey" PRIMARY KEY (id);
ALTER TABLE public."push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."users" ADD CONSTRAINT "users_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."users" ADD CONSTRAINT "users_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."users" ADD CONSTRAINT "users_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES staff(id);
ALTER TABLE public."patients" ADD CONSTRAINT "fk_primary_doctor" FOREIGN KEY (primary_doctor_id) REFERENCES doctors(id);
ALTER TABLE public."payment_plans" ADD CONSTRAINT "payment_plans_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."payment_plans" ADD CONSTRAINT "payment_plans_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."insurance_claims" ADD CONSTRAINT "insurance_claims_company_id_fkey" FOREIGN KEY (company_id) REFERENCES insurance_companies(id);
ALTER TABLE public."insurance_claims" ADD CONSTRAINT "insurance_claims_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."insurance_claims" ADD CONSTRAINT "insurance_claims_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."payments" ADD CONSTRAINT "payments_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."payments" ADD CONSTRAINT "payments_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."payments" ADD CONSTRAINT "payments_implant_case_id_fkey" FOREIGN KEY (implant_case_id) REFERENCES implant_cases(id) ON DELETE SET NULL;
ALTER TABLE public."payments" ADD CONSTRAINT "payments_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."payments" ADD CONSTRAINT "payments_treatment_id_fkey" FOREIGN KEY (treatment_id) REFERENCES treatments(id);
ALTER TABLE public."installments" ADD CONSTRAINT "installments_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."installments" ADD CONSTRAINT "installments_payment_plan_id_fkey" FOREIGN KEY (payment_plan_id) REFERENCES payment_plans(id) ON DELETE CASCADE;
ALTER TABLE public."encounters" ADD CONSTRAINT "encounters_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id);
ALTER TABLE public."encounters" ADD CONSTRAINT "encounters_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."encounters" ADD CONSTRAINT "encounters_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."doctors" ADD CONSTRAINT "doctors_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL;
ALTER TABLE public."treatments" ADD CONSTRAINT "treatments_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."treatments" ADD CONSTRAINT "treatments_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id) ON DELETE CASCADE;
ALTER TABLE public."treatments" ADD CONSTRAINT "treatments_lab_id_fkey" FOREIGN KEY (lab_id) REFERENCES laboratories(id);
ALTER TABLE public."treatments" ADD CONSTRAINT "treatments_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."online_booking_requests" ADD CONSTRAINT "online_booking_requests_converted_appointment_id_fkey" FOREIGN KEY (converted_appointment_id) REFERENCES appointments(id);
ALTER TABLE public."implant_cost_items" ADD CONSTRAINT "implant_cost_items_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."implant_cost_items" ADD CONSTRAINT "implant_cost_items_implant_case_id_fkey" FOREIGN KEY (implant_case_id) REFERENCES implant_cases(id);
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_company_id_fkey" FOREIGN KEY (company_id) REFERENCES insurance_companies(id) ON DELETE RESTRICT;
ALTER TABLE public."patient_policies" ADD CONSTRAINT "patient_policies_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT;
ALTER TABLE public."patient_timeline" ADD CONSTRAINT "patient_timeline_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."radiology_images" ADD CONSTRAINT "radiology_images_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."radiology_images" ADD CONSTRAINT "radiology_images_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."radiology_images" ADD CONSTRAINT "radiology_images_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."staff" ADD CONSTRAINT "staff_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public."waiting_list" ADD CONSTRAINT "waiting_list_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."waiting_list" ADD CONSTRAINT "waiting_list_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_delivery_appointment_id_fkey" FOREIGN KEY (delivery_appointment_id) REFERENCES appointments(id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_lab_id_fkey" FOREIGN KEY (lab_id) REFERENCES laboratories(id);
ALTER TABLE public."lab_orders" ADD CONSTRAINT "lab_orders_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."prescriptions" ADD CONSTRAINT "prescriptions_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."prescriptions" ADD CONSTRAINT "prescriptions_encounter_id_fkey" FOREIGN KEY (encounter_id) REFERENCES encounters(id);
ALTER TABLE public."prescriptions" ADD CONSTRAINT "prescriptions_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."consent_forms" ADD CONSTRAINT "consent_forms_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."consent_forms" ADD CONSTRAINT "consent_forms_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."inventory_items" ADD CONSTRAINT "inventory_items_category_id_fkey" FOREIGN KEY (category_id) REFERENCES inventory_categories(id);
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_lab_order_id_fkey" FOREIGN KEY (lab_order_id) REFERENCES lab_orders(id);
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."implant_cases" ADD CONSTRAINT "implant_cases_prosthesis_doctor_id_fkey" FOREIGN KEY (prosthesis_doctor_id) REFERENCES doctors(id);
ALTER TABLE public."implant_components" ADD CONSTRAINT "implant_components_implant_case_id_fkey" FOREIGN KEY (implant_case_id) REFERENCES implant_cases(id) ON DELETE CASCADE;
ALTER TABLE public."implant_components" ADD CONSTRAINT "implant_components_inventory_item_id_fkey" FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE SET NULL;
ALTER TABLE public."manual_reminders" ADD CONSTRAINT "manual_reminders_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE SET NULL;
ALTER TABLE public."doctor_schedules" ADD CONSTRAINT "doctor_schedules_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE;
ALTER TABLE public."tooth_records" ADD CONSTRAINT "tooth_records_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."appointments" ADD CONSTRAINT "appointments_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."appointments" ADD CONSTRAINT "appointments_unit_id_fkey" FOREIGN KEY (unit_id) REFERENCES units(id);
ALTER TABLE public."treatment_phases" ADD CONSTRAINT "treatment_phases_doctor_id_fkey" FOREIGN KEY (doctor_id) REFERENCES doctors(id);
ALTER TABLE public."treatment_phases" ADD CONSTRAINT "treatment_phases_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."cheques" ADD CONSTRAINT "cheques_installment_id_fkey" FOREIGN KEY (installment_id) REFERENCES installments(id) ON DELETE SET NULL;
ALTER TABLE public."cheques" ADD CONSTRAINT "cheques_patient_id_fkey" FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE;
ALTER TABLE public."cheques" ADD CONSTRAINT "cheques_payment_plan_id_fkey" FOREIGN KEY (payment_plan_id) REFERENCES payment_plans(id) ON DELETE SET NULL;
CREATE OR REPLACE FUNCTION minadent_private.active_clinic_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT u.clinic_id FROM public.users u
  WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
$function$
;
CREATE OR REPLACE FUNCTION minadent_private.active_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT u.role FROM public.users u
  WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
$function$
;
CREATE OR REPLACE FUNCTION minadent_private.module_allowed(p_module text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = (SELECT auth.uid()) AND u.is_active IS TRUE
      AND (u.role = 'owner' OR EXISTS (
        SELECT 1 FROM public.role_permissions rp
        WHERE rp.clinic_id = u.clinic_id AND rp.role_key = u.role
          AND rp.module_path = p_module AND rp.allowed IS TRUE
      ))
  )
$function$
;
CREATE OR REPLACE FUNCTION minadent_private.check_tenant_references()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  body jsonb := to_jsonb(NEW);
  mapping text;
  column_name text;
  parent_table text;
  reference_id text;
  valid_reference boolean;
BEGIN
  FOREACH mapping IN ARRAY TG_ARGV LOOP
    column_name := split_part(mapping, ':', 1);
    parent_table := split_part(mapping, ':', 2);
    reference_id := body ->> column_name;
    IF reference_id IS NULL THEN CONTINUE; END IF;
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1::uuid AND clinic_id::text = $2)', parent_table)
      INTO valid_reference USING reference_id, body ->> 'clinic_id';
    IF NOT valid_reference THEN
      RAISE EXCEPTION 'Linked % record is absent or belongs to another clinic', column_name USING ERRCODE = '23514';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION minadent_private.append_client_audit(p_table_name text, p_operation text, p_record_id text, p_summary text, p_user_agent text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor public.users%ROWTYPE; event_id bigint;
BEGIN
  SELECT * INTO actor FROM public.users WHERE id=(SELECT auth.uid()) AND is_active IS TRUE;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'Active authenticated clinic profile required' USING ERRCODE='42501'; END IF;
  IF length(p_table_name)>128 OR length(p_record_id)>200 OR length(p_summary)>1000 OR length(p_user_agent)>512 THEN
    RAISE EXCEPTION 'Audit event exceeds size limit' USING ERRCODE='22001';
  END IF;
  INSERT INTO public.server_audit_log(clinic_id,table_name,operation,record_id,summary,actor_id,actor_name,actor_role,ip_address,user_agent,event_source)
  VALUES(actor.clinic_id,p_table_name,p_operation,p_record_id,coalesce(p_summary,''),actor.id,coalesce(actor.full_name,'کاربر سیستم'),actor.role,inet_client_addr(),p_user_agent,'client_reported')
  RETURNING id INTO event_id;
  RETURN event_id;
END;
$function$
;
CREATE OR REPLACE FUNCTION minadent_private.guard_public_booking()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE stamp timestamptz:=clock_timestamp(); day_start timestamptz;
BEGIN
  IF current_setting('role',true) IN ('postgres','supabase_admin','service_role') OR
    (current_setting('role',true)='none' AND session_user IN ('postgres','supabase_admin')) OR (SELECT auth.uid()) IS NOT NULL THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM minadent_private.public_booking_clinics WHERE clinic_id=NEW.clinic_id AND enabled) THEN
    RAISE EXCEPTION 'Public booking is not enabled for this clinic' USING ERRCODE='42501';
  END IF;
  NEW.full_name:=btrim(NEW.full_name);
  NEW.phone:=regexp_replace(translate(NEW.phone,'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'),'[[:space:]-]','','g');
  NEW.phone:=regexp_replace(NEW.phone,'^(\+98|0098)','0');
  IF NEW.full_name IS NULL OR char_length(NEW.full_name) NOT BETWEEN 2 AND 120 OR NEW.phone IS NULL OR NEW.phone !~ '^09[0-9]{9}$'
    OR char_length(coalesce(NEW.reason,''))>500 OR char_length(coalesce(NEW.preferred_time,''))>10 THEN
    RAISE EXCEPTION 'Invalid public booking fields' USING ERRCODE='22023';
  END IF;
  -- Anonymous callers cannot forge staff approval, conversion or internal notes.
  NEW.status:='pending'; NEW.converted_appointment_id:=NULL; NEW.notes:=NULL;
  PERFORM pg_advisory_xact_lock(hashtextextended('public-booking:'||NEW.clinic_id::text,0));
  day_start:=date_trunc('day',stamp AT TIME ZONE 'Asia/Tehran') AT TIME ZONE 'Asia/Tehran';
  IF (SELECT coalesce(sum(request_count),0) FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND recipient=NEW.phone AND bucket>stamp-interval '1 hour')>=3
    OR (SELECT coalesce(sum(request_count),0) FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND bucket>=day_start)>=1000 THEN
    RAISE EXCEPTION 'Public booking request limit reached' USING ERRCODE='P0001';
  END IF;
  INSERT INTO minadent_private.booking_budgets(clinic_id,recipient,bucket,request_count)
  VALUES(NEW.clinic_id,NEW.phone,date_trunc('minute',stamp),1)
  ON CONFLICT(clinic_id,recipient,bucket) DO UPDATE SET request_count=booking_budgets.request_count+1;
  DELETE FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND bucket<stamp-interval '2 days';
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.has_module_permission(p_module text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT minadent_private.module_allowed(p_module) $function$
;
CREATE OR REPLACE FUNCTION public.current_clinic_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT minadent_private.active_clinic_id() $function$
;
CREATE OR REPLACE FUNCTION public.claim_sms_dispatch(p_clinic_id uuid, p_recipient text, p_actor_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_now timestamptz := clock_timestamp();
BEGIN
  IF p_clinic_id IS NULL OR p_recipient !~ '^09[0-9]{9}$' OR
     p_actor_id IS NULL OR length(p_actor_id) > 128 THEN
    RETURN false;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_clinic_id::text, 0));
  IF (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND bucket >= date_trunc('day', v_now)) >= 1000 OR
     (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND recipient = p_recipient AND bucket > v_now - interval '10 minutes') >= 5 OR
     (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND actor_id = p_actor_id AND bucket > v_now - interval '1 minute') >= 20 THEN
    RETURN false;
  END IF;
  INSERT INTO public.sms_dispatch_limits (clinic_id, recipient, bucket, actor_id, dispatch_count)
  VALUES (p_clinic_id, p_recipient, date_trunc('minute', v_now), p_actor_id, 1)
  ON CONFLICT (clinic_id, recipient, bucket, actor_id)
  DO UPDATE SET dispatch_count = sms_dispatch_limits.dispatch_count + 1;
  DELETE FROM public.sms_dispatch_limits WHERE clinic_id = p_clinic_id AND bucket < v_now - interval '2 days';
  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.app_clinic_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT minadent_private.active_clinic_id() $function$
;
CREATE OR REPLACE FUNCTION public.current_user_clinic_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT minadent_private.active_clinic_id() $function$
;
CREATE OR REPLACE FUNCTION public.current_staff_role()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT minadent_private.active_role() $function$
;
CREATE OR REPLACE FUNCTION public.prevent_unauthorized_role_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  -- Use the real database role, not user-editable or absent JWT claims.
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.clinic_id IS DISTINCT FROM OLD.clinic_id
    OR NEW.role IS DISTINCT FROM OLD.role OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
    OR NEW.staff_id IS DISTINCT FROM OLD.staff_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Authorization profile fields require trusted server administration' USING ERRCODE = '42501';
  END IF;
  IF NEW.is_active IS DISTINCT FROM OLD.is_active AND
    ((SELECT public.current_staff_role()) IS DISTINCT FROM 'owner' OR OLD.id = (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'Only an active clinic owner may change another login status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.prevent_audit_log_modification()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'server_audit_log is append-only' USING ERRCODE='42501';
END;
$function$
;
CREATE OR REPLACE FUNCTION public.write_audit_log(p_table_name text, p_operation text, p_record_id text, p_summary text DEFAULT ''::text, p_actor_name text DEFAULT NULL::text, p_actor_role text DEFAULT NULL::text, p_ip_address inet DEFAULT NULL::inet, p_user_agent text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  SELECT minadent_private.append_client_audit(p_table_name,p_operation,p_record_id,p_summary,p_user_agent)
$function$
;
CREATE INDEX idx_custom_roles_clinic ON public.custom_roles USING btree (clinic_id);
CREATE INDEX push_subscriptions_clinic_idx ON public.push_subscriptions USING btree (clinic_id);
CREATE INDEX audit_fk_push_subscriptions_user_id ON public.push_subscriptions USING btree (user_id);
CREATE INDEX audit_fk_users_doctor_id ON public.users USING btree (doctor_id);
CREATE INDEX audit_fk_users_staff_id ON public.users USING btree (staff_id);
CREATE INDEX idx_patients_clinic ON public.patients USING btree (clinic_id);
CREATE UNIQUE INDEX idx_patients_national_id_unique ON public.patients USING btree (clinic_id, national_id) WHERE ((national_id IS NOT NULL) AND (national_id <> ''::text));
CREATE INDEX patients_sync_idx ON public.patients USING btree (clinic_id, updated_at);
CREATE INDEX patients_ver_idx ON public.patients USING btree (id, sync_version);
CREATE INDEX audit_fk_patients_primary_doctor_id ON public.patients USING btree (primary_doctor_id);
CREATE INDEX payment_plans_sync_idx ON public.payment_plans USING btree (clinic_id, updated_at);
CREATE INDEX payment_plans_ver_idx ON public.payment_plans USING btree (id, sync_version);
CREATE INDEX audit_fk_payment_plans_patient_id ON public.payment_plans USING btree (patient_id);
CREATE INDEX audit_fk_payment_plans_encounter_id ON public.payment_plans USING btree (encounter_id);
CREATE INDEX expenses_sync_idx ON public.expenses USING btree (clinic_id, updated_at);
CREATE INDEX expenses_ver_idx ON public.expenses USING btree (id, sync_version);
CREATE INDEX insurance_claims_ver_idx ON public.insurance_claims USING btree (id, sync_version);
CREATE INDEX insurance_claims_sync_idx ON public.insurance_claims USING btree (clinic_id, updated_at);
CREATE INDEX audit_fk_insurance_claims_patient_id ON public.insurance_claims USING btree (patient_id);
CREATE INDEX audit_fk_insurance_claims_company_id ON public.insurance_claims USING btree (company_id);
CREATE INDEX audit_fk_insurance_claims_encounter_id ON public.insurance_claims USING btree (encounter_id);
CREATE INDEX idx_payments_patient ON public.payments USING btree (patient_id);
CREATE INDEX idx_payments_implant_case_id ON public.payments USING btree (implant_case_id);
CREATE INDEX idx_payments_treatment ON public.payments USING btree (treatment_id);
CREATE INDEX idx_payments_doctor ON public.payments USING btree (doctor_id);
CREATE INDEX payments_sync_idx ON public.payments USING btree (clinic_id, updated_at);
CREATE INDEX payments_ver_idx ON public.payments USING btree (id, sync_version);
CREATE INDEX audit_fk_payments_encounter_id ON public.payments USING btree (encounter_id);
CREATE INDEX insurance_companies_sync_idx ON public.insurance_companies USING btree (clinic_id, updated_at);
CREATE INDEX insurance_companies_ver_idx ON public.insurance_companies USING btree (id, sync_version);
CREATE INDEX idx_installments_plan ON public.installments USING btree (payment_plan_id);
CREATE INDEX installments_sync_idx ON public.installments USING btree (clinic_id, updated_at);
CREATE INDEX installments_ver_idx ON public.installments USING btree (id, sync_version);
CREATE INDEX audit_fk_installments_patient_id ON public.installments USING btree (patient_id);
CREATE INDEX idx_encounters_patient ON public.encounters USING btree (patient_id);
CREATE INDEX encounters_sync_idx ON public.encounters USING btree (clinic_id, updated_at);
CREATE INDEX encounters_ver_idx ON public.encounters USING btree (id, sync_version);
CREATE INDEX audit_fk_encounters_doctor_id ON public.encounters USING btree (doctor_id);
CREATE INDEX audit_fk_encounters_appointment_id ON public.encounters USING btree (appointment_id);
CREATE INDEX idx_doctors_staff ON public.doctors USING btree (staff_id);
CREATE INDEX doctors_sync_idx ON public.doctors USING btree (clinic_id, updated_at);
CREATE INDEX doctors_ver_idx ON public.doctors USING btree (id, sync_version);
CREATE INDEX idx_treatments_encounter ON public.treatments USING btree (encounter_id);
CREATE INDEX idx_treatments_patient ON public.treatments USING btree (patient_id);
CREATE INDEX treatments_sync_idx ON public.treatments USING btree (clinic_id, updated_at);
CREATE INDEX treatments_ver_idx ON public.treatments USING btree (id, sync_version);
CREATE INDEX audit_fk_treatments_doctor_id ON public.treatments USING btree (doctor_id);
CREATE INDEX audit_fk_treatments_lab_id ON public.treatments USING btree (lab_id);
CREATE INDEX units_sync_idx ON public.units USING btree (clinic_id, updated_at);
CREATE INDEX units_ver_idx ON public.units USING btree (id, sync_version);
CREATE INDEX procedures_sync_idx ON public.procedures USING btree (clinic_id, updated_at);
CREATE INDEX procedures_ver_idx ON public.procedures USING btree (id, sync_version);
CREATE INDEX idx_cash_register_status ON public.cash_register_sessions USING btree (status);
CREATE INDEX cash_register_sessions_sync_idx ON public.cash_register_sessions USING btree (clinic_id, updated_at);
CREATE INDEX cash_register_sessions_ver_idx ON public.cash_register_sessions USING btree (id, sync_version);
CREATE INDEX idx_personal_finance_status ON public.personal_finance_items USING btree (status);
CREATE INDEX personal_finance_items_sync_idx ON public.personal_finance_items USING btree (clinic_id, updated_at);
CREATE INDEX personal_finance_items_ver_idx ON public.personal_finance_items USING btree (id, sync_version);
CREATE INDEX minadent_entity_records_entity_updated_idx ON public.minadent_entity_records USING btree (entity_name, updated_at DESC);
CREATE INDEX minadent_entity_records_data_gin_idx ON public.minadent_entity_records USING gin (data jsonb_path_ops);
CREATE INDEX idx_booking_requests_status ON public.online_booking_requests USING btree (status);
CREATE INDEX audit_fk_online_booking_requests_converted_appointment_id ON public.online_booking_requests USING btree (converted_appointment_id);
CREATE INDEX idx_implant_cost_items_case ON public.implant_cost_items USING btree (implant_case_id);
CREATE INDEX idx_implant_cost_items_clinic ON public.implant_cost_items USING btree (clinic_id);
CREATE INDEX implant_cost_items_sync_idx ON public.implant_cost_items USING btree (clinic_id, updated_at);
CREATE INDEX implant_cost_items_ver_idx ON public.implant_cost_items USING btree (id, sync_version);
CREATE INDEX audit_fk_implant_cost_items_doctor_id ON public.implant_cost_items USING btree (doctor_id);
CREATE INDEX laboratories_sync_idx ON public.laboratories USING btree (clinic_id, updated_at);
CREATE INDEX laboratories_ver_idx ON public.laboratories USING btree (id, sync_version);
CREATE INDEX patient_policies_patient_idx ON public.patient_policies USING btree (patient_id, is_active);
CREATE INDEX patient_policies_clinic_idx ON public.patient_policies USING btree (clinic_id);
CREATE INDEX patient_policies_company_idx ON public.patient_policies USING btree (company_id);
CREATE INDEX idx_timeline_patient ON public.patient_timeline USING btree (patient_id);
CREATE INDEX idx_radiology_patient ON public.radiology_images USING btree (patient_id);
CREATE INDEX radiology_images_sync_idx ON public.radiology_images USING btree (clinic_id, updated_at);
CREATE INDEX radiology_images_ver_idx ON public.radiology_images USING btree (id, sync_version);
CREATE INDEX audit_fk_radiology_images_doctor_id ON public.radiology_images USING btree (doctor_id);
CREATE INDEX audit_fk_radiology_images_encounter_id ON public.radiology_images USING btree (encounter_id);
CREATE UNIQUE INDEX idx_staff_user_id_unique ON public.staff USING btree (user_id) WHERE (user_id IS NOT NULL);
CREATE INDEX staff_sync_idx ON public.staff USING btree (clinic_id, updated_at);
CREATE INDEX staff_ver_idx ON public.staff USING btree (id, sync_version);
CREATE INDEX audit_fk_staff_user_id ON public.staff USING btree (user_id);
CREATE INDEX treatment_packages_sync_idx ON public.treatment_packages USING btree (clinic_id, updated_at);
CREATE INDEX treatment_packages_ver_idx ON public.treatment_packages USING btree (id, sync_version);
CREATE INDEX waiting_list_sync_idx ON public.waiting_list USING btree (clinic_id, updated_at);
CREATE INDEX waiting_list_ver_idx ON public.waiting_list USING btree (id, sync_version);
CREATE INDEX audit_fk_waiting_list_patient_id ON public.waiting_list USING btree (patient_id);
CREATE INDEX audit_fk_waiting_list_doctor_id ON public.waiting_list USING btree (doctor_id);
CREATE INDEX idx_lab_orders_patient ON public.lab_orders USING btree (patient_id);
CREATE INDEX idx_lab_orders_lab ON public.lab_orders USING btree (lab_id);
CREATE INDEX idx_lab_orders_encounter ON public.lab_orders USING btree (encounter_id);
CREATE INDEX lab_orders_ready_idx ON public.lab_orders USING btree (clinic_id, alarm_date) WHERE ((delivered = false) AND (status <> 'cancelled'::text));
CREATE INDEX idx_lab_orders_delivery_appointment ON public.lab_orders USING btree (delivery_appointment_id);
CREATE INDEX lab_orders_sync_idx ON public.lab_orders USING btree (clinic_id, updated_at);
CREATE INDEX lab_orders_ver_idx ON public.lab_orders USING btree (id, sync_version);
CREATE INDEX audit_fk_lab_orders_doctor_id ON public.lab_orders USING btree (doctor_id);
CREATE INDEX idx_prescriptions_patient ON public.prescriptions USING btree (patient_id);
CREATE INDEX prescriptions_sync_idx ON public.prescriptions USING btree (clinic_id, updated_at);
CREATE INDEX prescriptions_ver_idx ON public.prescriptions USING btree (id, sync_version);
CREATE INDEX audit_fk_prescriptions_doctor_id ON public.prescriptions USING btree (doctor_id);
CREATE INDEX audit_fk_prescriptions_encounter_id ON public.prescriptions USING btree (encounter_id);
CREATE INDEX sms_logs_clinic_sent_idx ON public.sms_logs USING btree (clinic_id, sent_at DESC);
CREATE INDEX consent_forms_ver_idx ON public.consent_forms USING btree (id, sync_version);
CREATE INDEX audit_fk_consent_forms_patient_id ON public.consent_forms USING btree (patient_id);
CREATE INDEX audit_fk_consent_forms_doctor_id ON public.consent_forms USING btree (doctor_id);
CREATE INDEX idx_inventory_items_cat ON public.inventory_items USING btree (category_id);
CREATE INDEX idx_inventory_items_barcode ON public.inventory_items USING btree (barcode);
CREATE INDEX inventory_items_sync_idx ON public.inventory_items USING btree (clinic_id, updated_at);
CREATE INDEX inventory_items_ver_idx ON public.inventory_items USING btree (id, sync_version);
CREATE INDEX idx_role_permissions_clinic ON public.role_permissions USING btree (clinic_id);
CREATE INDEX idx_implant_cases_patient ON public.implant_cases USING btree (patient_id);
CREATE INDEX idx_implant_cases_lab_order ON public.implant_cases USING btree (lab_order_id);
CREATE INDEX implant_cases_sync_idx ON public.implant_cases USING btree (clinic_id, updated_at);
CREATE INDEX implant_cases_ver_idx ON public.implant_cases USING btree (id, sync_version);
CREATE INDEX audit_fk_implant_cases_doctor_id ON public.implant_cases USING btree (doctor_id);
CREATE INDEX audit_fk_implant_cases_prosthesis_doctor_id ON public.implant_cases USING btree (prosthesis_doctor_id);
CREATE INDEX idx_implant_components_case ON public.implant_components USING btree (implant_case_id);
CREATE INDEX implant_components_sync_idx ON public.implant_components USING btree (clinic_id, updated_at);
CREATE INDEX implant_components_ver_idx ON public.implant_components USING btree (id, sync_version);
CREATE INDEX audit_fk_implant_components_inventory_item_id ON public.implant_components USING btree (inventory_item_id);
CREATE INDEX inventory_categories_ver_idx ON public.inventory_categories USING btree (id, sync_version);
CREATE INDEX inventory_categories_sync_idx ON public.inventory_categories USING btree (clinic_id, updated_at);
CREATE INDEX idx_manual_reminders_clinic ON public.manual_reminders USING btree (clinic_id);
CREATE INDEX idx_manual_reminders_patient ON public.manual_reminders USING btree (patient_id);
CREATE INDEX idx_manual_reminders_due_date ON public.manual_reminders USING btree (due_date);
CREATE INDEX manual_reminders_clinic_due_idx ON public.manual_reminders USING btree (clinic_id, due_date);
CREATE INDEX doctor_schedules_sync_idx ON public.doctor_schedules USING btree (clinic_id, updated_at);
CREATE INDEX doctor_schedules_ver_idx ON public.doctor_schedules USING btree (id, sync_version);
CREATE INDEX audit_fk_doctor_schedules_doctor_id ON public.doctor_schedules USING btree (doctor_id);
CREATE INDEX sms_templates_sync_idx ON public.sms_templates USING btree (clinic_id, updated_at);
CREATE INDEX sms_templates_ver_idx ON public.sms_templates USING btree (id, sync_version);
CREATE INDEX idx_tooth_records_patient ON public.tooth_records USING btree (patient_id);
CREATE INDEX tooth_records_sync_idx ON public.tooth_records USING btree (clinic_id, updated_at);
CREATE INDEX tooth_records_ver_idx ON public.tooth_records USING btree (id, sync_version);
CREATE INDEX ortho_exams_clinic_patient_idx ON public.ortho_exams USING btree (clinic_id, patient_id, exam_date DESC);
CREATE INDEX ortho_exams_sync_idx ON public.ortho_exams USING btree (clinic_id, updated_at);
CREATE INDEX ortho_exams_ver_idx ON public.ortho_exams USING btree (id, sync_version);
CREATE INDEX perio_exams_clinic_patient_idx ON public.perio_exams USING btree (clinic_id, patient_id, exam_date DESC);
CREATE INDEX perio_exams_sync_idx ON public.perio_exams USING btree (clinic_id, updated_at);
CREATE INDEX perio_exams_ver_idx ON public.perio_exams USING btree (id, sync_version);
CREATE INDEX notification_logs_clinic_sent_idx ON public.notification_logs USING btree (clinic_id, sent_at DESC);
CREATE INDEX idx_appointments_patient ON public.appointments USING btree (patient_id);
CREATE INDEX idx_appointments_doctor ON public.appointments USING btree (doctor_id);
CREATE INDEX idx_appointments_date ON public.appointments USING btree (date);
CREATE INDEX appointments_sync_idx ON public.appointments USING btree (clinic_id, updated_at);
CREATE INDEX appointments_ver_idx ON public.appointments USING btree (id, sync_version);
CREATE INDEX audit_fk_appointments_unit_id ON public.appointments USING btree (unit_id);
CREATE INDEX idx_phases_patient ON public.treatment_phases USING btree (patient_id);
CREATE INDEX treatment_phases_sync_idx ON public.treatment_phases USING btree (clinic_id, updated_at);
CREATE INDEX treatment_phases_ver_idx ON public.treatment_phases USING btree (id, sync_version);
CREATE INDEX audit_fk_treatment_phases_doctor_id ON public.treatment_phases USING btree (doctor_id);
CREATE INDEX smile_design_cases_clinic_updated_idx ON public.smile_design_cases USING btree (clinic_id, updated_at, id);
CREATE INDEX smile_design_cases_patient_idx ON public.smile_design_cases USING btree (patient_id);
CREATE INDEX perio_plastic_cases_clinic_updated_idx ON public.perio_plastic_cases USING btree (clinic_id, updated_at, id);
CREATE INDEX perio_plastic_cases_patient_idx ON public.perio_plastic_cases USING btree (patient_id);
CREATE INDEX idx_cheques_patient ON public.cheques USING btree (patient_id);
CREATE INDEX idx_cheques_payment_plan_id ON public.cheques USING btree (payment_plan_id);
CREATE INDEX idx_cheques_installment_id ON public.cheques USING btree (installment_id);
CREATE INDEX cheques_sync_idx ON public.cheques USING btree (clinic_id, updated_at);
CREATE INDEX cheques_ver_idx ON public.cheques USING btree (id, sync_version);
CREATE INDEX tscan_recordings_clinic_updated_idx ON public.tscan_recordings USING btree (clinic_id, updated_at, id);
CREATE INDEX tscan_recordings_patient_idx ON public.tscan_recordings USING btree (patient_id);
CREATE INDEX server_audit_log_table_record_idx ON public.server_audit_log USING btree (clinic_id, table_name, record_id);
CREATE INDEX server_audit_log_clinic_created_idx ON public.server_audit_log USING btree (clinic_id, created_at DESC);
ALTER TABLE public."custom_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."clinic_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."patients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."expenses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."insurance_claims" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."insurance_companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."installments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."encounters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."doctors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."treatments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."procedures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."cash_register_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."personal_finance_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."minadent_entity_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."online_booking_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."implant_cost_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."laboratories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."patient_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."patient_timeline" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."radiology_images" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."treatment_packages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."waiting_list" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."lab_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."prescriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sms_dispatch_limits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sms_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."consent_forms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inventory_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."role_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."implant_cases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."implant_components" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inventory_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."manual_reminders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."doctor_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sms_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tooth_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ortho_exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."perio_exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."notification_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."appointments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."treatment_phases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."smile_design_cases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."perio_plastic_cases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."cheques" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tscan_recordings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."server_audit_log" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clinic_authenticated_read" ON public."custom_roles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((clinic_id = app_clinic_id()));
CREATE POLICY "custom_roles_delete" ON public."custom_roles" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text]))));
CREATE POLICY "custom_roles_insert" ON public."custom_roles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text]))));
CREATE POLICY "custom_roles_update" ON public."custom_roles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text])))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text]))));
CREATE POLICY "clinic_authenticated_all" ON public."clinic_settings" AS PERMISSIVE FOR ALL TO "authenticated" USING ((clinic_id = app_clinic_id())) WITH CHECK ((clinic_id = app_clinic_id()));
CREATE POLICY "push_delete" ON public."push_subscriptions" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT has_module_permission('/reminders'::text) AS has_module_permission)) OR (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text])))));
CREATE POLICY "push_insert" ON public."push_subscriptions" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT has_module_permission('/reminders'::text) AS has_module_permission)));
CREATE POLICY "push_read" ON public."push_subscriptions" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT has_module_permission('/reminders'::text) AS has_module_permission)) OR (( SELECT current_staff_role() AS current_staff_role) = ANY (ARRAY['owner'::text, 'manager'::text])))));
CREATE POLICY "push_update" ON public."push_subscriptions" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT has_module_permission('/reminders'::text) AS has_module_permission))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT has_module_permission('/reminders'::text) AS has_module_permission)));
CREATE POLICY "users_read_profile" ON public."users" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((id = ( SELECT auth.uid() AS uid)) OR ((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT current_staff_role() AS current_staff_role) = 'owner'::text))));
CREATE POLICY "users_update_profile" ON public."users" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ((id = ( SELECT auth.uid() AS uid)) OR (( SELECT current_staff_role() AS current_staff_role) = 'owner'::text)))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ((id = ( SELECT auth.uid() AS uid)) OR (( SELECT current_staff_role() AS current_staff_role) = 'owner'::text))));
CREATE POLICY "clinic_authenticated_rbac" ON public."patients" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."patients" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."patients" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."payment_plans" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."payment_plans" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."payment_plans" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."payment_plans" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."expenses" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."expenses" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."expenses" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."insurance_claims" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."insurance_claims" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."insurance_claims" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."payments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."payments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."payments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."insurance_companies" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."insurance_companies" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."insurance_companies" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/insurance'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."installments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."installments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."installments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."encounters" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."encounters" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."encounters" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "doctors_cfg_insert" ON public."doctors" AS PERMISSIVE FOR INSERT TO "public" WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "doctors_cfg_select" ON public."doctors" AS PERMISSIVE FOR SELECT TO "public" USING ((clinic_id = current_clinic_id()));
CREATE POLICY "doctors_cfg_update" ON public."doctors" AS PERMISSIVE FOR UPDATE TO "public" USING ((clinic_id = current_clinic_id())) WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "clinic_authenticated_rbac" ON public."treatments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."treatments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."treatments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "units_cfg_insert" ON public."units" AS PERMISSIVE FOR INSERT TO "public" WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "units_cfg_select" ON public."units" AS PERMISSIVE FOR SELECT TO "public" USING ((clinic_id = current_clinic_id()));
CREATE POLICY "units_cfg_update" ON public."units" AS PERMISSIVE FOR UPDATE TO "public" USING ((clinic_id = current_clinic_id())) WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "procedures_cfg_insert" ON public."procedures" AS PERMISSIVE FOR INSERT TO "public" WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "procedures_cfg_select" ON public."procedures" AS PERMISSIVE FOR SELECT TO "public" USING ((clinic_id = current_clinic_id()));
CREATE POLICY "procedures_cfg_update" ON public."procedures" AS PERMISSIVE FOR UPDATE TO "public" USING ((clinic_id = current_clinic_id())) WITH CHECK ((clinic_id = current_clinic_id()));
CREATE POLICY "clinic_authenticated_rbac" ON public."cash_register_sessions" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."cash_register_sessions" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."cash_register_sessions" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."cash_register_sessions" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."personal_finance_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."personal_finance_items" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."personal_finance_items" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."personal_finance_items" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "public_can_submit_booking_request" ON public."online_booking_requests" AS PERMISSIVE FOR INSERT TO "anon" WITH CHECK (true);
CREATE POLICY "staff_manage_booking_requests" ON public."online_booking_requests" AS PERMISSIVE FOR ALL TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."implant_cost_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."implant_cost_items" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."implant_cost_items" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."laboratories" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."laboratories" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."laboratories" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."patient_policies" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."patient_policies" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."patient_policies" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."patient_timeline" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."patient_timeline" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."patient_timeline" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."radiology_images" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/radiology'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."radiology_images" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/radiology'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/radiology'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."radiology_images" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/radiology'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."staff" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/staff'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."staff" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/staff'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/staff'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."staff" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/staff'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."treatment_packages" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."treatment_packages" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."treatment_packages" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."waiting_list" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/waiting-list'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."waiting_list" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/waiting-list'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/waiting-list'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."waiting_list" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/waiting-list'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."lab_orders" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."lab_orders" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."lab_orders" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."lab_orders" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/laboratory'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."prescriptions" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/prescriptions'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."prescriptions" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/prescriptions'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/prescriptions'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."prescriptions" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/prescriptions'::text)));
CREATE POLICY "sms_logs_read_clinic" ON public."sms_logs" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT has_module_permission('/sms'::text) AS has_module_permission) OR ( SELECT has_module_permission('/patients'::text) AS has_module_permission))));
CREATE POLICY "clinic_authenticated_rbac" ON public."consent_forms" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."consent_forms" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."consent_forms" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."inventory_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."inventory_items" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."inventory_items" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_delete" ON public."role_permissions" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND (current_staff_role() = 'owner'::text)));
CREATE POLICY "clinic_authenticated_read" ON public."role_permissions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((clinic_id = app_clinic_id()));
CREATE POLICY "clinic_authenticated_update" ON public."role_permissions" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND (current_staff_role() = ANY (ARRAY['owner'::text, 'manager'::text])))) WITH CHECK (((clinic_id = app_clinic_id()) AND (current_staff_role() = ANY (ARRAY['owner'::text, 'manager'::text]))));
CREATE POLICY "clinic_authenticated_write" ON public."role_permissions" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND (current_staff_role() = ANY (ARRAY['owner'::text, 'manager'::text]))));
CREATE POLICY "clinic_authenticated_rbac" ON public."implant_cases" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."implant_cases" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."implant_cases" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."implant_components" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."implant_components" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."implant_components" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/implants'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."inventory_categories" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."inventory_categories" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."inventory_categories" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/inventory'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."manual_reminders" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."manual_reminders" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."manual_reminders" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."manual_reminders" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."doctor_schedules" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."doctor_schedules" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."doctor_schedules" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."doctor_schedules" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."sms_templates" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."sms_templates" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."sms_templates" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."sms_templates" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/patients'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."tooth_records" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."tooth_records" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."tooth_records" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."ortho_exams" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."ortho_exams" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."ortho_exams" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."ortho_exams" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."perio_exams" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_delete" ON public."perio_exams" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."perio_exams" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."perio_exams" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "notification_logs_read_clinic" ON public."notification_logs" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND (( SELECT has_module_permission('/sms'::text) AS has_module_permission) OR ( SELECT has_module_permission('/patients'::text) AS has_module_permission))));
CREATE POLICY "clinic_authenticated_rbac" ON public."appointments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."appointments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."appointments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/appointments'::text)));
CREATE POLICY "clinic_authenticated_rbac" ON public."treatment_phases" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."treatment_phases" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."treatment_phases" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/treatments'::text)));
CREATE POLICY "clinic_insert" ON public."smile_design_cases" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_select" ON public."smile_design_cases" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_update" ON public."smile_design_cases" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_insert" ON public."perio_plastic_cases" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_select" ON public."perio_plastic_cases" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_update" ON public."perio_plastic_cases" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_authenticated_rbac" ON public."cheques" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_update" ON public."cheques" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text))) WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_authenticated_rbac_write" ON public."cheques" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = app_clinic_id()) AND has_module_permission('/billing'::text)));
CREATE POLICY "clinic_insert" ON public."tscan_recordings" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_select" ON public."tscan_recordings" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_update" ON public."tscan_recordings" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission))) WITH CHECK (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/treatments'::text) AS has_module_permission)));
CREATE POLICY "clinic_read_own_audit" ON public."server_audit_log" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((clinic_id = ( SELECT app_clinic_id() AS app_clinic_id)) AND ( SELECT has_module_permission('/settings'::text) AS has_module_permission)));
CREATE TRIGGER trg_prevent_role_escalation BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION prevent_unauthorized_role_change();
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('doctor_id:doctors', 'staff_id:staff');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('family_head_id:patients', 'primary_doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.payment_plans FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'encounter_id:encounters');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.insurance_claims FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'encounter_id:encounters', 'company_id:insurance_companies');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'encounter_id:encounters', 'treatment_id:treatments', 'implant_case_id:implant_cases');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.installments FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'payment_plan_id:payment_plans');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.encounters FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'appointment_id:appointments');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.doctors FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('staff_id:staff');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.treatments FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'encounter_id:encounters', 'lab_id:laboratories');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.implant_cost_items FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('doctor_id:doctors', 'implant_case_id:implant_cases');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.patient_policies FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'company_id:insurance_companies');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.patient_timeline FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.radiology_images FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'encounter_id:encounters');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.waiting_list FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.lab_orders FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'encounter_id:encounters', 'lab_id:laboratories');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'encounter_id:encounters');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.consent_forms FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('category_id:inventory_categories');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.implant_cases FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'lab_order_id:lab_orders');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.implant_components FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('inventory_item_id:inventory_items', 'implant_case_id:implant_cases');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.ortho_exams FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.manual_reminders FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.doctor_schedules FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.perio_exams FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.tooth_records FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.notification_logs FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'appointment_id:appointments');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors', 'unit_id:units');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.treatment_phases FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.smile_design_cases FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.cheques FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'payment_plan_id:payment_plans', 'installment_id:installments');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.perio_plastic_cases FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.tscan_recordings FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references('patient_id:patients', 'doctor_id:doctors');
CREATE TRIGGER no_update_server_audit_log BEFORE UPDATE ON public.server_audit_log FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();
CREATE TRIGGER no_delete_server_audit_log BEFORE DELETE ON public.server_audit_log FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();
CREATE TRIGGER no_truncate_server_audit_log BEFORE TRUNCATE ON public.server_audit_log FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_log_modification();
CREATE TRIGGER guard_public_booking BEFORE INSERT ON public.online_booking_requests FOR EACH ROW EXECUTE FUNCTION minadent_private.guard_public_booking();
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public,minadent_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA public,minadent_private TO authenticated,service_role;
GRANT INSERT ON public."custom_roles" TO "authenticated";
GRANT SELECT ON public."custom_roles" TO "authenticated";
GRANT UPDATE ON public."custom_roles" TO "authenticated";
GRANT DELETE ON public."custom_roles" TO "authenticated";
GRANT TRUNCATE ON public."custom_roles" TO "authenticated";
GRANT REFERENCES ON public."custom_roles" TO "authenticated";
GRANT TRIGGER ON public."custom_roles" TO "authenticated";
GRANT INSERT ON public."clinic_settings" TO "authenticated";
GRANT SELECT ON public."clinic_settings" TO "authenticated";
GRANT UPDATE ON public."clinic_settings" TO "authenticated";
GRANT DELETE ON public."clinic_settings" TO "authenticated";
GRANT TRUNCATE ON public."clinic_settings" TO "authenticated";
GRANT REFERENCES ON public."clinic_settings" TO "authenticated";
GRANT TRIGGER ON public."clinic_settings" TO "authenticated";
GRANT INSERT ON public."push_subscriptions" TO "authenticated";
GRANT SELECT ON public."push_subscriptions" TO "authenticated";
GRANT UPDATE ON public."push_subscriptions" TO "authenticated";
GRANT DELETE ON public."push_subscriptions" TO "authenticated";
GRANT TRUNCATE ON public."push_subscriptions" TO "authenticated";
GRANT REFERENCES ON public."push_subscriptions" TO "authenticated";
GRANT TRIGGER ON public."push_subscriptions" TO "authenticated";
GRANT SELECT ON public."users" TO "authenticated";
GRANT INSERT ON public."patients" TO "authenticated";
GRANT SELECT ON public."patients" TO "authenticated";
GRANT UPDATE ON public."patients" TO "authenticated";
GRANT DELETE ON public."patients" TO "authenticated";
GRANT TRUNCATE ON public."patients" TO "authenticated";
GRANT REFERENCES ON public."patients" TO "authenticated";
GRANT TRIGGER ON public."patients" TO "authenticated";
GRANT INSERT ON public."payment_plans" TO "authenticated";
GRANT SELECT ON public."payment_plans" TO "authenticated";
GRANT UPDATE ON public."payment_plans" TO "authenticated";
GRANT DELETE ON public."payment_plans" TO "authenticated";
GRANT TRUNCATE ON public."payment_plans" TO "authenticated";
GRANT REFERENCES ON public."payment_plans" TO "authenticated";
GRANT TRIGGER ON public."payment_plans" TO "authenticated";
GRANT INSERT ON public."expenses" TO "authenticated";
GRANT SELECT ON public."expenses" TO "authenticated";
GRANT UPDATE ON public."expenses" TO "authenticated";
GRANT DELETE ON public."expenses" TO "authenticated";
GRANT TRUNCATE ON public."expenses" TO "authenticated";
GRANT REFERENCES ON public."expenses" TO "authenticated";
GRANT TRIGGER ON public."expenses" TO "authenticated";
GRANT INSERT ON public."insurance_claims" TO "authenticated";
GRANT SELECT ON public."insurance_claims" TO "authenticated";
GRANT UPDATE ON public."insurance_claims" TO "authenticated";
GRANT DELETE ON public."insurance_claims" TO "authenticated";
GRANT TRUNCATE ON public."insurance_claims" TO "authenticated";
GRANT REFERENCES ON public."insurance_claims" TO "authenticated";
GRANT TRIGGER ON public."insurance_claims" TO "authenticated";
GRANT INSERT ON public."payments" TO "authenticated";
GRANT SELECT ON public."payments" TO "authenticated";
GRANT UPDATE ON public."payments" TO "authenticated";
GRANT DELETE ON public."payments" TO "authenticated";
GRANT TRUNCATE ON public."payments" TO "authenticated";
GRANT REFERENCES ON public."payments" TO "authenticated";
GRANT TRIGGER ON public."payments" TO "authenticated";
GRANT INSERT ON public."insurance_companies" TO "authenticated";
GRANT SELECT ON public."insurance_companies" TO "authenticated";
GRANT UPDATE ON public."insurance_companies" TO "authenticated";
GRANT DELETE ON public."insurance_companies" TO "authenticated";
GRANT TRUNCATE ON public."insurance_companies" TO "authenticated";
GRANT REFERENCES ON public."insurance_companies" TO "authenticated";
GRANT TRIGGER ON public."insurance_companies" TO "authenticated";
GRANT INSERT ON public."installments" TO "authenticated";
GRANT SELECT ON public."installments" TO "authenticated";
GRANT UPDATE ON public."installments" TO "authenticated";
GRANT DELETE ON public."installments" TO "authenticated";
GRANT TRUNCATE ON public."installments" TO "authenticated";
GRANT REFERENCES ON public."installments" TO "authenticated";
GRANT TRIGGER ON public."installments" TO "authenticated";
GRANT INSERT ON public."encounters" TO "authenticated";
GRANT SELECT ON public."encounters" TO "authenticated";
GRANT UPDATE ON public."encounters" TO "authenticated";
GRANT DELETE ON public."encounters" TO "authenticated";
GRANT TRUNCATE ON public."encounters" TO "authenticated";
GRANT REFERENCES ON public."encounters" TO "authenticated";
GRANT TRIGGER ON public."encounters" TO "authenticated";
GRANT INSERT ON public."doctors" TO "authenticated";
GRANT SELECT ON public."doctors" TO "authenticated";
GRANT UPDATE ON public."doctors" TO "authenticated";
GRANT DELETE ON public."doctors" TO "authenticated";
GRANT TRUNCATE ON public."doctors" TO "authenticated";
GRANT REFERENCES ON public."doctors" TO "authenticated";
GRANT TRIGGER ON public."doctors" TO "authenticated";
GRANT INSERT ON public."treatments" TO "authenticated";
GRANT SELECT ON public."treatments" TO "authenticated";
GRANT UPDATE ON public."treatments" TO "authenticated";
GRANT DELETE ON public."treatments" TO "authenticated";
GRANT TRUNCATE ON public."treatments" TO "authenticated";
GRANT REFERENCES ON public."treatments" TO "authenticated";
GRANT TRIGGER ON public."treatments" TO "authenticated";
GRANT INSERT ON public."units" TO "authenticated";
GRANT SELECT ON public."units" TO "authenticated";
GRANT UPDATE ON public."units" TO "authenticated";
GRANT DELETE ON public."units" TO "authenticated";
GRANT TRUNCATE ON public."units" TO "authenticated";
GRANT REFERENCES ON public."units" TO "authenticated";
GRANT TRIGGER ON public."units" TO "authenticated";
GRANT INSERT ON public."procedures" TO "authenticated";
GRANT SELECT ON public."procedures" TO "authenticated";
GRANT UPDATE ON public."procedures" TO "authenticated";
GRANT DELETE ON public."procedures" TO "authenticated";
GRANT TRUNCATE ON public."procedures" TO "authenticated";
GRANT REFERENCES ON public."procedures" TO "authenticated";
GRANT TRIGGER ON public."procedures" TO "authenticated";
GRANT INSERT ON public."cash_register_sessions" TO "authenticated";
GRANT SELECT ON public."cash_register_sessions" TO "authenticated";
GRANT UPDATE ON public."cash_register_sessions" TO "authenticated";
GRANT DELETE ON public."cash_register_sessions" TO "authenticated";
GRANT TRUNCATE ON public."cash_register_sessions" TO "authenticated";
GRANT REFERENCES ON public."cash_register_sessions" TO "authenticated";
GRANT TRIGGER ON public."cash_register_sessions" TO "authenticated";
GRANT INSERT ON public."personal_finance_items" TO "authenticated";
GRANT SELECT ON public."personal_finance_items" TO "authenticated";
GRANT UPDATE ON public."personal_finance_items" TO "authenticated";
GRANT DELETE ON public."personal_finance_items" TO "authenticated";
GRANT TRUNCATE ON public."personal_finance_items" TO "authenticated";
GRANT REFERENCES ON public."personal_finance_items" TO "authenticated";
GRANT TRIGGER ON public."personal_finance_items" TO "authenticated";
GRANT SELECT ON public."minadent_entity_records" TO "authenticated";
GRANT INSERT ON public."online_booking_requests" TO "authenticated";
GRANT SELECT ON public."online_booking_requests" TO "authenticated";
GRANT UPDATE ON public."online_booking_requests" TO "authenticated";
GRANT DELETE ON public."online_booking_requests" TO "authenticated";
GRANT TRUNCATE ON public."online_booking_requests" TO "authenticated";
GRANT REFERENCES ON public."online_booking_requests" TO "authenticated";
GRANT TRIGGER ON public."online_booking_requests" TO "authenticated";
GRANT INSERT ON public."implant_cost_items" TO "authenticated";
GRANT SELECT ON public."implant_cost_items" TO "authenticated";
GRANT UPDATE ON public."implant_cost_items" TO "authenticated";
GRANT DELETE ON public."implant_cost_items" TO "authenticated";
GRANT TRUNCATE ON public."implant_cost_items" TO "authenticated";
GRANT REFERENCES ON public."implant_cost_items" TO "authenticated";
GRANT TRIGGER ON public."implant_cost_items" TO "authenticated";
GRANT INSERT ON public."laboratories" TO "authenticated";
GRANT SELECT ON public."laboratories" TO "authenticated";
GRANT UPDATE ON public."laboratories" TO "authenticated";
GRANT DELETE ON public."laboratories" TO "authenticated";
GRANT TRUNCATE ON public."laboratories" TO "authenticated";
GRANT REFERENCES ON public."laboratories" TO "authenticated";
GRANT TRIGGER ON public."laboratories" TO "authenticated";
GRANT INSERT ON public."patient_policies" TO "authenticated";
GRANT SELECT ON public."patient_policies" TO "authenticated";
GRANT UPDATE ON public."patient_policies" TO "authenticated";
GRANT DELETE ON public."patient_policies" TO "authenticated";
GRANT TRUNCATE ON public."patient_policies" TO "authenticated";
GRANT REFERENCES ON public."patient_policies" TO "authenticated";
GRANT TRIGGER ON public."patient_policies" TO "authenticated";
GRANT INSERT ON public."patient_timeline" TO "authenticated";
GRANT SELECT ON public."patient_timeline" TO "authenticated";
GRANT UPDATE ON public."patient_timeline" TO "authenticated";
GRANT DELETE ON public."patient_timeline" TO "authenticated";
GRANT TRUNCATE ON public."patient_timeline" TO "authenticated";
GRANT REFERENCES ON public."patient_timeline" TO "authenticated";
GRANT TRIGGER ON public."patient_timeline" TO "authenticated";
GRANT INSERT ON public."radiology_images" TO "authenticated";
GRANT SELECT ON public."radiology_images" TO "authenticated";
GRANT UPDATE ON public."radiology_images" TO "authenticated";
GRANT DELETE ON public."radiology_images" TO "authenticated";
GRANT TRUNCATE ON public."radiology_images" TO "authenticated";
GRANT REFERENCES ON public."radiology_images" TO "authenticated";
GRANT TRIGGER ON public."radiology_images" TO "authenticated";
GRANT INSERT ON public."staff" TO "authenticated";
GRANT SELECT ON public."staff" TO "authenticated";
GRANT UPDATE ON public."staff" TO "authenticated";
GRANT DELETE ON public."staff" TO "authenticated";
GRANT TRUNCATE ON public."staff" TO "authenticated";
GRANT REFERENCES ON public."staff" TO "authenticated";
GRANT TRIGGER ON public."staff" TO "authenticated";
GRANT INSERT ON public."treatment_packages" TO "authenticated";
GRANT SELECT ON public."treatment_packages" TO "authenticated";
GRANT UPDATE ON public."treatment_packages" TO "authenticated";
GRANT DELETE ON public."treatment_packages" TO "authenticated";
GRANT TRUNCATE ON public."treatment_packages" TO "authenticated";
GRANT REFERENCES ON public."treatment_packages" TO "authenticated";
GRANT TRIGGER ON public."treatment_packages" TO "authenticated";
GRANT INSERT ON public."waiting_list" TO "authenticated";
GRANT SELECT ON public."waiting_list" TO "authenticated";
GRANT UPDATE ON public."waiting_list" TO "authenticated";
GRANT DELETE ON public."waiting_list" TO "authenticated";
GRANT TRUNCATE ON public."waiting_list" TO "authenticated";
GRANT REFERENCES ON public."waiting_list" TO "authenticated";
GRANT TRIGGER ON public."waiting_list" TO "authenticated";
GRANT INSERT ON public."lab_orders" TO "authenticated";
GRANT SELECT ON public."lab_orders" TO "authenticated";
GRANT UPDATE ON public."lab_orders" TO "authenticated";
GRANT DELETE ON public."lab_orders" TO "authenticated";
GRANT TRUNCATE ON public."lab_orders" TO "authenticated";
GRANT REFERENCES ON public."lab_orders" TO "authenticated";
GRANT TRIGGER ON public."lab_orders" TO "authenticated";
GRANT INSERT ON public."prescriptions" TO "authenticated";
GRANT SELECT ON public."prescriptions" TO "authenticated";
GRANT UPDATE ON public."prescriptions" TO "authenticated";
GRANT DELETE ON public."prescriptions" TO "authenticated";
GRANT TRUNCATE ON public."prescriptions" TO "authenticated";
GRANT REFERENCES ON public."prescriptions" TO "authenticated";
GRANT TRIGGER ON public."prescriptions" TO "authenticated";
GRANT SELECT ON public."sms_logs" TO "authenticated";
GRANT INSERT ON public."consent_forms" TO "authenticated";
GRANT SELECT ON public."consent_forms" TO "authenticated";
GRANT UPDATE ON public."consent_forms" TO "authenticated";
GRANT DELETE ON public."consent_forms" TO "authenticated";
GRANT TRUNCATE ON public."consent_forms" TO "authenticated";
GRANT REFERENCES ON public."consent_forms" TO "authenticated";
GRANT TRIGGER ON public."consent_forms" TO "authenticated";
GRANT INSERT ON public."inventory_items" TO "authenticated";
GRANT SELECT ON public."inventory_items" TO "authenticated";
GRANT UPDATE ON public."inventory_items" TO "authenticated";
GRANT DELETE ON public."inventory_items" TO "authenticated";
GRANT TRUNCATE ON public."inventory_items" TO "authenticated";
GRANT REFERENCES ON public."inventory_items" TO "authenticated";
GRANT TRIGGER ON public."inventory_items" TO "authenticated";
GRANT INSERT ON public."role_permissions" TO "authenticated";
GRANT SELECT ON public."role_permissions" TO "authenticated";
GRANT UPDATE ON public."role_permissions" TO "authenticated";
GRANT DELETE ON public."role_permissions" TO "authenticated";
GRANT TRUNCATE ON public."role_permissions" TO "authenticated";
GRANT REFERENCES ON public."role_permissions" TO "authenticated";
GRANT TRIGGER ON public."role_permissions" TO "authenticated";
GRANT INSERT ON public."implant_cases" TO "authenticated";
GRANT SELECT ON public."implant_cases" TO "authenticated";
GRANT UPDATE ON public."implant_cases" TO "authenticated";
GRANT DELETE ON public."implant_cases" TO "authenticated";
GRANT TRUNCATE ON public."implant_cases" TO "authenticated";
GRANT REFERENCES ON public."implant_cases" TO "authenticated";
GRANT TRIGGER ON public."implant_cases" TO "authenticated";
GRANT INSERT ON public."implant_components" TO "authenticated";
GRANT SELECT ON public."implant_components" TO "authenticated";
GRANT UPDATE ON public."implant_components" TO "authenticated";
GRANT DELETE ON public."implant_components" TO "authenticated";
GRANT TRUNCATE ON public."implant_components" TO "authenticated";
GRANT REFERENCES ON public."implant_components" TO "authenticated";
GRANT TRIGGER ON public."implant_components" TO "authenticated";
GRANT INSERT ON public."inventory_categories" TO "authenticated";
GRANT SELECT ON public."inventory_categories" TO "authenticated";
GRANT UPDATE ON public."inventory_categories" TO "authenticated";
GRANT DELETE ON public."inventory_categories" TO "authenticated";
GRANT TRUNCATE ON public."inventory_categories" TO "authenticated";
GRANT REFERENCES ON public."inventory_categories" TO "authenticated";
GRANT TRIGGER ON public."inventory_categories" TO "authenticated";
GRANT INSERT ON public."manual_reminders" TO "authenticated";
GRANT SELECT ON public."manual_reminders" TO "authenticated";
GRANT UPDATE ON public."manual_reminders" TO "authenticated";
GRANT DELETE ON public."manual_reminders" TO "authenticated";
GRANT TRUNCATE ON public."manual_reminders" TO "authenticated";
GRANT REFERENCES ON public."manual_reminders" TO "authenticated";
GRANT TRIGGER ON public."manual_reminders" TO "authenticated";
GRANT INSERT ON public."doctor_schedules" TO "authenticated";
GRANT SELECT ON public."doctor_schedules" TO "authenticated";
GRANT UPDATE ON public."doctor_schedules" TO "authenticated";
GRANT DELETE ON public."doctor_schedules" TO "authenticated";
GRANT TRUNCATE ON public."doctor_schedules" TO "authenticated";
GRANT REFERENCES ON public."doctor_schedules" TO "authenticated";
GRANT TRIGGER ON public."doctor_schedules" TO "authenticated";
GRANT INSERT ON public."sms_templates" TO "authenticated";
GRANT SELECT ON public."sms_templates" TO "authenticated";
GRANT UPDATE ON public."sms_templates" TO "authenticated";
GRANT DELETE ON public."sms_templates" TO "authenticated";
GRANT TRUNCATE ON public."sms_templates" TO "authenticated";
GRANT REFERENCES ON public."sms_templates" TO "authenticated";
GRANT TRIGGER ON public."sms_templates" TO "authenticated";
GRANT INSERT ON public."tooth_records" TO "authenticated";
GRANT SELECT ON public."tooth_records" TO "authenticated";
GRANT UPDATE ON public."tooth_records" TO "authenticated";
GRANT DELETE ON public."tooth_records" TO "authenticated";
GRANT TRUNCATE ON public."tooth_records" TO "authenticated";
GRANT REFERENCES ON public."tooth_records" TO "authenticated";
GRANT TRIGGER ON public."tooth_records" TO "authenticated";
GRANT INSERT ON public."ortho_exams" TO "authenticated";
GRANT SELECT ON public."ortho_exams" TO "authenticated";
GRANT UPDATE ON public."ortho_exams" TO "authenticated";
GRANT DELETE ON public."ortho_exams" TO "authenticated";
GRANT TRUNCATE ON public."ortho_exams" TO "authenticated";
GRANT REFERENCES ON public."ortho_exams" TO "authenticated";
GRANT TRIGGER ON public."ortho_exams" TO "authenticated";
GRANT INSERT ON public."perio_exams" TO "authenticated";
GRANT SELECT ON public."perio_exams" TO "authenticated";
GRANT UPDATE ON public."perio_exams" TO "authenticated";
GRANT DELETE ON public."perio_exams" TO "authenticated";
GRANT TRUNCATE ON public."perio_exams" TO "authenticated";
GRANT REFERENCES ON public."perio_exams" TO "authenticated";
GRANT TRIGGER ON public."perio_exams" TO "authenticated";
GRANT SELECT ON public."notification_logs" TO "authenticated";
GRANT INSERT ON public."appointments" TO "authenticated";
GRANT SELECT ON public."appointments" TO "authenticated";
GRANT UPDATE ON public."appointments" TO "authenticated";
GRANT DELETE ON public."appointments" TO "authenticated";
GRANT TRUNCATE ON public."appointments" TO "authenticated";
GRANT REFERENCES ON public."appointments" TO "authenticated";
GRANT TRIGGER ON public."appointments" TO "authenticated";
GRANT INSERT ON public."treatment_phases" TO "authenticated";
GRANT SELECT ON public."treatment_phases" TO "authenticated";
GRANT UPDATE ON public."treatment_phases" TO "authenticated";
GRANT DELETE ON public."treatment_phases" TO "authenticated";
GRANT TRUNCATE ON public."treatment_phases" TO "authenticated";
GRANT REFERENCES ON public."treatment_phases" TO "authenticated";
GRANT TRIGGER ON public."treatment_phases" TO "authenticated";
GRANT INSERT ON public."smile_design_cases" TO "authenticated";
GRANT SELECT ON public."smile_design_cases" TO "authenticated";
GRANT UPDATE ON public."smile_design_cases" TO "authenticated";
GRANT DELETE ON public."smile_design_cases" TO "authenticated";
GRANT TRUNCATE ON public."smile_design_cases" TO "authenticated";
GRANT REFERENCES ON public."smile_design_cases" TO "authenticated";
GRANT TRIGGER ON public."smile_design_cases" TO "authenticated";
GRANT INSERT ON public."perio_plastic_cases" TO "authenticated";
GRANT SELECT ON public."perio_plastic_cases" TO "authenticated";
GRANT UPDATE ON public."perio_plastic_cases" TO "authenticated";
GRANT DELETE ON public."perio_plastic_cases" TO "authenticated";
GRANT TRUNCATE ON public."perio_plastic_cases" TO "authenticated";
GRANT REFERENCES ON public."perio_plastic_cases" TO "authenticated";
GRANT TRIGGER ON public."perio_plastic_cases" TO "authenticated";
GRANT INSERT ON public."cheques" TO "authenticated";
GRANT SELECT ON public."cheques" TO "authenticated";
GRANT UPDATE ON public."cheques" TO "authenticated";
GRANT DELETE ON public."cheques" TO "authenticated";
GRANT TRUNCATE ON public."cheques" TO "authenticated";
GRANT REFERENCES ON public."cheques" TO "authenticated";
GRANT TRIGGER ON public."cheques" TO "authenticated";
GRANT INSERT ON public."tscan_recordings" TO "authenticated";
GRANT SELECT ON public."tscan_recordings" TO "authenticated";
GRANT UPDATE ON public."tscan_recordings" TO "authenticated";
GRANT DELETE ON public."tscan_recordings" TO "authenticated";
GRANT TRUNCATE ON public."tscan_recordings" TO "authenticated";
GRANT REFERENCES ON public."tscan_recordings" TO "authenticated";
GRANT TRIGGER ON public."tscan_recordings" TO "authenticated";
GRANT SELECT ON public."server_audit_log" TO "authenticated";
GRANT INSERT ON public."push_subscriptions" TO "anon";
GRANT SELECT ON public."push_subscriptions" TO "anon";
GRANT UPDATE ON public."push_subscriptions" TO "anon";
GRANT DELETE ON public."push_subscriptions" TO "anon";
GRANT TRUNCATE ON public."push_subscriptions" TO "anon";
GRANT REFERENCES ON public."push_subscriptions" TO "anon";
GRANT TRIGGER ON public."push_subscriptions" TO "anon";
GRANT INSERT ON public."online_booking_requests" TO "anon";
GRANT SELECT ON public."online_booking_requests" TO "anon";
GRANT UPDATE ON public."online_booking_requests" TO "anon";
GRANT DELETE ON public."online_booking_requests" TO "anon";
GRANT TRUNCATE ON public."online_booking_requests" TO "anon";
GRANT REFERENCES ON public."online_booking_requests" TO "anon";
GRANT TRIGGER ON public."online_booking_requests" TO "anon";
GRANT INSERT ON public."custom_roles" TO "service_role";
GRANT SELECT ON public."custom_roles" TO "service_role";
GRANT UPDATE ON public."custom_roles" TO "service_role";
GRANT DELETE ON public."custom_roles" TO "service_role";
GRANT TRUNCATE ON public."custom_roles" TO "service_role";
GRANT REFERENCES ON public."custom_roles" TO "service_role";
GRANT TRIGGER ON public."custom_roles" TO "service_role";
GRANT INSERT ON public."clinic_settings" TO "service_role";
GRANT SELECT ON public."clinic_settings" TO "service_role";
GRANT UPDATE ON public."clinic_settings" TO "service_role";
GRANT DELETE ON public."clinic_settings" TO "service_role";
GRANT TRUNCATE ON public."clinic_settings" TO "service_role";
GRANT REFERENCES ON public."clinic_settings" TO "service_role";
GRANT TRIGGER ON public."clinic_settings" TO "service_role";
GRANT INSERT ON public."push_subscriptions" TO "service_role";
GRANT SELECT ON public."push_subscriptions" TO "service_role";
GRANT UPDATE ON public."push_subscriptions" TO "service_role";
GRANT DELETE ON public."push_subscriptions" TO "service_role";
GRANT TRUNCATE ON public."push_subscriptions" TO "service_role";
GRANT REFERENCES ON public."push_subscriptions" TO "service_role";
GRANT TRIGGER ON public."push_subscriptions" TO "service_role";
GRANT INSERT ON public."users" TO "service_role";
GRANT SELECT ON public."users" TO "service_role";
GRANT UPDATE ON public."users" TO "service_role";
GRANT DELETE ON public."users" TO "service_role";
GRANT TRUNCATE ON public."users" TO "service_role";
GRANT REFERENCES ON public."users" TO "service_role";
GRANT TRIGGER ON public."users" TO "service_role";
GRANT INSERT ON public."patients" TO "service_role";
GRANT SELECT ON public."patients" TO "service_role";
GRANT UPDATE ON public."patients" TO "service_role";
GRANT DELETE ON public."patients" TO "service_role";
GRANT TRUNCATE ON public."patients" TO "service_role";
GRANT REFERENCES ON public."patients" TO "service_role";
GRANT TRIGGER ON public."patients" TO "service_role";
GRANT INSERT ON public."payment_plans" TO "service_role";
GRANT SELECT ON public."payment_plans" TO "service_role";
GRANT UPDATE ON public."payment_plans" TO "service_role";
GRANT DELETE ON public."payment_plans" TO "service_role";
GRANT TRUNCATE ON public."payment_plans" TO "service_role";
GRANT REFERENCES ON public."payment_plans" TO "service_role";
GRANT TRIGGER ON public."payment_plans" TO "service_role";
GRANT INSERT ON public."expenses" TO "service_role";
GRANT SELECT ON public."expenses" TO "service_role";
GRANT UPDATE ON public."expenses" TO "service_role";
GRANT DELETE ON public."expenses" TO "service_role";
GRANT TRUNCATE ON public."expenses" TO "service_role";
GRANT REFERENCES ON public."expenses" TO "service_role";
GRANT TRIGGER ON public."expenses" TO "service_role";
GRANT INSERT ON public."insurance_claims" TO "service_role";
GRANT SELECT ON public."insurance_claims" TO "service_role";
GRANT UPDATE ON public."insurance_claims" TO "service_role";
GRANT DELETE ON public."insurance_claims" TO "service_role";
GRANT TRUNCATE ON public."insurance_claims" TO "service_role";
GRANT REFERENCES ON public."insurance_claims" TO "service_role";
GRANT TRIGGER ON public."insurance_claims" TO "service_role";
GRANT INSERT ON public."payments" TO "service_role";
GRANT SELECT ON public."payments" TO "service_role";
GRANT UPDATE ON public."payments" TO "service_role";
GRANT DELETE ON public."payments" TO "service_role";
GRANT TRUNCATE ON public."payments" TO "service_role";
GRANT REFERENCES ON public."payments" TO "service_role";
GRANT TRIGGER ON public."payments" TO "service_role";
GRANT INSERT ON public."insurance_companies" TO "service_role";
GRANT SELECT ON public."insurance_companies" TO "service_role";
GRANT UPDATE ON public."insurance_companies" TO "service_role";
GRANT DELETE ON public."insurance_companies" TO "service_role";
GRANT TRUNCATE ON public."insurance_companies" TO "service_role";
GRANT REFERENCES ON public."insurance_companies" TO "service_role";
GRANT TRIGGER ON public."insurance_companies" TO "service_role";
GRANT INSERT ON public."installments" TO "service_role";
GRANT SELECT ON public."installments" TO "service_role";
GRANT UPDATE ON public."installments" TO "service_role";
GRANT DELETE ON public."installments" TO "service_role";
GRANT TRUNCATE ON public."installments" TO "service_role";
GRANT REFERENCES ON public."installments" TO "service_role";
GRANT TRIGGER ON public."installments" TO "service_role";
GRANT INSERT ON public."encounters" TO "service_role";
GRANT SELECT ON public."encounters" TO "service_role";
GRANT UPDATE ON public."encounters" TO "service_role";
GRANT DELETE ON public."encounters" TO "service_role";
GRANT TRUNCATE ON public."encounters" TO "service_role";
GRANT REFERENCES ON public."encounters" TO "service_role";
GRANT TRIGGER ON public."encounters" TO "service_role";
GRANT INSERT ON public."doctors" TO "service_role";
GRANT SELECT ON public."doctors" TO "service_role";
GRANT UPDATE ON public."doctors" TO "service_role";
GRANT DELETE ON public."doctors" TO "service_role";
GRANT TRUNCATE ON public."doctors" TO "service_role";
GRANT REFERENCES ON public."doctors" TO "service_role";
GRANT TRIGGER ON public."doctors" TO "service_role";
GRANT INSERT ON public."treatments" TO "service_role";
GRANT SELECT ON public."treatments" TO "service_role";
GRANT UPDATE ON public."treatments" TO "service_role";
GRANT DELETE ON public."treatments" TO "service_role";
GRANT TRUNCATE ON public."treatments" TO "service_role";
GRANT REFERENCES ON public."treatments" TO "service_role";
GRANT TRIGGER ON public."treatments" TO "service_role";
GRANT INSERT ON public."units" TO "service_role";
GRANT SELECT ON public."units" TO "service_role";
GRANT UPDATE ON public."units" TO "service_role";
GRANT DELETE ON public."units" TO "service_role";
GRANT TRUNCATE ON public."units" TO "service_role";
GRANT REFERENCES ON public."units" TO "service_role";
GRANT TRIGGER ON public."units" TO "service_role";
GRANT INSERT ON public."procedures" TO "service_role";
GRANT SELECT ON public."procedures" TO "service_role";
GRANT UPDATE ON public."procedures" TO "service_role";
GRANT DELETE ON public."procedures" TO "service_role";
GRANT TRUNCATE ON public."procedures" TO "service_role";
GRANT REFERENCES ON public."procedures" TO "service_role";
GRANT TRIGGER ON public."procedures" TO "service_role";
GRANT INSERT ON public."cash_register_sessions" TO "service_role";
GRANT SELECT ON public."cash_register_sessions" TO "service_role";
GRANT UPDATE ON public."cash_register_sessions" TO "service_role";
GRANT DELETE ON public."cash_register_sessions" TO "service_role";
GRANT TRUNCATE ON public."cash_register_sessions" TO "service_role";
GRANT REFERENCES ON public."cash_register_sessions" TO "service_role";
GRANT TRIGGER ON public."cash_register_sessions" TO "service_role";
GRANT INSERT ON public."personal_finance_items" TO "service_role";
GRANT SELECT ON public."personal_finance_items" TO "service_role";
GRANT UPDATE ON public."personal_finance_items" TO "service_role";
GRANT DELETE ON public."personal_finance_items" TO "service_role";
GRANT TRUNCATE ON public."personal_finance_items" TO "service_role";
GRANT REFERENCES ON public."personal_finance_items" TO "service_role";
GRANT TRIGGER ON public."personal_finance_items" TO "service_role";
GRANT INSERT ON public."minadent_entity_records" TO "service_role";
GRANT SELECT ON public."minadent_entity_records" TO "service_role";
GRANT UPDATE ON public."minadent_entity_records" TO "service_role";
GRANT DELETE ON public."minadent_entity_records" TO "service_role";
GRANT TRUNCATE ON public."minadent_entity_records" TO "service_role";
GRANT REFERENCES ON public."minadent_entity_records" TO "service_role";
GRANT TRIGGER ON public."minadent_entity_records" TO "service_role";
GRANT INSERT ON public."online_booking_requests" TO "service_role";
GRANT SELECT ON public."online_booking_requests" TO "service_role";
GRANT UPDATE ON public."online_booking_requests" TO "service_role";
GRANT DELETE ON public."online_booking_requests" TO "service_role";
GRANT TRUNCATE ON public."online_booking_requests" TO "service_role";
GRANT REFERENCES ON public."online_booking_requests" TO "service_role";
GRANT TRIGGER ON public."online_booking_requests" TO "service_role";
GRANT INSERT ON public."implant_cost_items" TO "service_role";
GRANT SELECT ON public."implant_cost_items" TO "service_role";
GRANT UPDATE ON public."implant_cost_items" TO "service_role";
GRANT DELETE ON public."implant_cost_items" TO "service_role";
GRANT TRUNCATE ON public."implant_cost_items" TO "service_role";
GRANT REFERENCES ON public."implant_cost_items" TO "service_role";
GRANT TRIGGER ON public."implant_cost_items" TO "service_role";
GRANT INSERT ON public."laboratories" TO "service_role";
GRANT SELECT ON public."laboratories" TO "service_role";
GRANT UPDATE ON public."laboratories" TO "service_role";
GRANT DELETE ON public."laboratories" TO "service_role";
GRANT TRUNCATE ON public."laboratories" TO "service_role";
GRANT REFERENCES ON public."laboratories" TO "service_role";
GRANT TRIGGER ON public."laboratories" TO "service_role";
GRANT INSERT ON public."patient_policies" TO "service_role";
GRANT SELECT ON public."patient_policies" TO "service_role";
GRANT UPDATE ON public."patient_policies" TO "service_role";
GRANT DELETE ON public."patient_policies" TO "service_role";
GRANT TRUNCATE ON public."patient_policies" TO "service_role";
GRANT REFERENCES ON public."patient_policies" TO "service_role";
GRANT TRIGGER ON public."patient_policies" TO "service_role";
GRANT INSERT ON public."patient_timeline" TO "service_role";
GRANT SELECT ON public."patient_timeline" TO "service_role";
GRANT UPDATE ON public."patient_timeline" TO "service_role";
GRANT DELETE ON public."patient_timeline" TO "service_role";
GRANT TRUNCATE ON public."patient_timeline" TO "service_role";
GRANT REFERENCES ON public."patient_timeline" TO "service_role";
GRANT TRIGGER ON public."patient_timeline" TO "service_role";
GRANT INSERT ON public."radiology_images" TO "service_role";
GRANT SELECT ON public."radiology_images" TO "service_role";
GRANT UPDATE ON public."radiology_images" TO "service_role";
GRANT DELETE ON public."radiology_images" TO "service_role";
GRANT TRUNCATE ON public."radiology_images" TO "service_role";
GRANT REFERENCES ON public."radiology_images" TO "service_role";
GRANT TRIGGER ON public."radiology_images" TO "service_role";
GRANT INSERT ON public."staff" TO "service_role";
GRANT SELECT ON public."staff" TO "service_role";
GRANT UPDATE ON public."staff" TO "service_role";
GRANT DELETE ON public."staff" TO "service_role";
GRANT TRUNCATE ON public."staff" TO "service_role";
GRANT REFERENCES ON public."staff" TO "service_role";
GRANT TRIGGER ON public."staff" TO "service_role";
GRANT INSERT ON public."treatment_packages" TO "service_role";
GRANT SELECT ON public."treatment_packages" TO "service_role";
GRANT UPDATE ON public."treatment_packages" TO "service_role";
GRANT DELETE ON public."treatment_packages" TO "service_role";
GRANT TRUNCATE ON public."treatment_packages" TO "service_role";
GRANT REFERENCES ON public."treatment_packages" TO "service_role";
GRANT TRIGGER ON public."treatment_packages" TO "service_role";
GRANT INSERT ON public."waiting_list" TO "service_role";
GRANT SELECT ON public."waiting_list" TO "service_role";
GRANT UPDATE ON public."waiting_list" TO "service_role";
GRANT DELETE ON public."waiting_list" TO "service_role";
GRANT TRUNCATE ON public."waiting_list" TO "service_role";
GRANT REFERENCES ON public."waiting_list" TO "service_role";
GRANT TRIGGER ON public."waiting_list" TO "service_role";
GRANT INSERT ON public."lab_orders" TO "service_role";
GRANT SELECT ON public."lab_orders" TO "service_role";
GRANT UPDATE ON public."lab_orders" TO "service_role";
GRANT DELETE ON public."lab_orders" TO "service_role";
GRANT TRUNCATE ON public."lab_orders" TO "service_role";
GRANT REFERENCES ON public."lab_orders" TO "service_role";
GRANT TRIGGER ON public."lab_orders" TO "service_role";
GRANT INSERT ON public."prescriptions" TO "service_role";
GRANT SELECT ON public."prescriptions" TO "service_role";
GRANT UPDATE ON public."prescriptions" TO "service_role";
GRANT DELETE ON public."prescriptions" TO "service_role";
GRANT TRUNCATE ON public."prescriptions" TO "service_role";
GRANT REFERENCES ON public."prescriptions" TO "service_role";
GRANT TRIGGER ON public."prescriptions" TO "service_role";
GRANT INSERT ON public."sms_dispatch_limits" TO "service_role";
GRANT SELECT ON public."sms_dispatch_limits" TO "service_role";
GRANT UPDATE ON public."sms_dispatch_limits" TO "service_role";
GRANT DELETE ON public."sms_dispatch_limits" TO "service_role";
GRANT TRUNCATE ON public."sms_dispatch_limits" TO "service_role";
GRANT REFERENCES ON public."sms_dispatch_limits" TO "service_role";
GRANT TRIGGER ON public."sms_dispatch_limits" TO "service_role";
GRANT INSERT ON public."sms_logs" TO "service_role";
GRANT SELECT ON public."sms_logs" TO "service_role";
GRANT UPDATE ON public."sms_logs" TO "service_role";
GRANT DELETE ON public."sms_logs" TO "service_role";
GRANT TRUNCATE ON public."sms_logs" TO "service_role";
GRANT REFERENCES ON public."sms_logs" TO "service_role";
GRANT TRIGGER ON public."sms_logs" TO "service_role";
GRANT INSERT ON public."consent_forms" TO "service_role";
GRANT SELECT ON public."consent_forms" TO "service_role";
GRANT UPDATE ON public."consent_forms" TO "service_role";
GRANT DELETE ON public."consent_forms" TO "service_role";
GRANT TRUNCATE ON public."consent_forms" TO "service_role";
GRANT REFERENCES ON public."consent_forms" TO "service_role";
GRANT TRIGGER ON public."consent_forms" TO "service_role";
GRANT INSERT ON public."inventory_items" TO "service_role";
GRANT SELECT ON public."inventory_items" TO "service_role";
GRANT UPDATE ON public."inventory_items" TO "service_role";
GRANT DELETE ON public."inventory_items" TO "service_role";
GRANT TRUNCATE ON public."inventory_items" TO "service_role";
GRANT REFERENCES ON public."inventory_items" TO "service_role";
GRANT TRIGGER ON public."inventory_items" TO "service_role";
GRANT INSERT ON public."role_permissions" TO "service_role";
GRANT SELECT ON public."role_permissions" TO "service_role";
GRANT UPDATE ON public."role_permissions" TO "service_role";
GRANT DELETE ON public."role_permissions" TO "service_role";
GRANT TRUNCATE ON public."role_permissions" TO "service_role";
GRANT REFERENCES ON public."role_permissions" TO "service_role";
GRANT TRIGGER ON public."role_permissions" TO "service_role";
GRANT INSERT ON public."implant_cases" TO "service_role";
GRANT SELECT ON public."implant_cases" TO "service_role";
GRANT UPDATE ON public."implant_cases" TO "service_role";
GRANT DELETE ON public."implant_cases" TO "service_role";
GRANT TRUNCATE ON public."implant_cases" TO "service_role";
GRANT REFERENCES ON public."implant_cases" TO "service_role";
GRANT TRIGGER ON public."implant_cases" TO "service_role";
GRANT INSERT ON public."implant_components" TO "service_role";
GRANT SELECT ON public."implant_components" TO "service_role";
GRANT UPDATE ON public."implant_components" TO "service_role";
GRANT DELETE ON public."implant_components" TO "service_role";
GRANT TRUNCATE ON public."implant_components" TO "service_role";
GRANT REFERENCES ON public."implant_components" TO "service_role";
GRANT TRIGGER ON public."implant_components" TO "service_role";
GRANT INSERT ON public."inventory_categories" TO "service_role";
GRANT SELECT ON public."inventory_categories" TO "service_role";
GRANT UPDATE ON public."inventory_categories" TO "service_role";
GRANT DELETE ON public."inventory_categories" TO "service_role";
GRANT TRUNCATE ON public."inventory_categories" TO "service_role";
GRANT REFERENCES ON public."inventory_categories" TO "service_role";
GRANT TRIGGER ON public."inventory_categories" TO "service_role";
GRANT INSERT ON public."manual_reminders" TO "service_role";
GRANT SELECT ON public."manual_reminders" TO "service_role";
GRANT UPDATE ON public."manual_reminders" TO "service_role";
GRANT DELETE ON public."manual_reminders" TO "service_role";
GRANT TRUNCATE ON public."manual_reminders" TO "service_role";
GRANT REFERENCES ON public."manual_reminders" TO "service_role";
GRANT TRIGGER ON public."manual_reminders" TO "service_role";
GRANT INSERT ON public."doctor_schedules" TO "service_role";
GRANT SELECT ON public."doctor_schedules" TO "service_role";
GRANT UPDATE ON public."doctor_schedules" TO "service_role";
GRANT DELETE ON public."doctor_schedules" TO "service_role";
GRANT TRUNCATE ON public."doctor_schedules" TO "service_role";
GRANT REFERENCES ON public."doctor_schedules" TO "service_role";
GRANT TRIGGER ON public."doctor_schedules" TO "service_role";
GRANT INSERT ON public."sms_templates" TO "service_role";
GRANT SELECT ON public."sms_templates" TO "service_role";
GRANT UPDATE ON public."sms_templates" TO "service_role";
GRANT DELETE ON public."sms_templates" TO "service_role";
GRANT TRUNCATE ON public."sms_templates" TO "service_role";
GRANT REFERENCES ON public."sms_templates" TO "service_role";
GRANT TRIGGER ON public."sms_templates" TO "service_role";
GRANT INSERT ON public."tooth_records" TO "service_role";
GRANT SELECT ON public."tooth_records" TO "service_role";
GRANT UPDATE ON public."tooth_records" TO "service_role";
GRANT DELETE ON public."tooth_records" TO "service_role";
GRANT TRUNCATE ON public."tooth_records" TO "service_role";
GRANT REFERENCES ON public."tooth_records" TO "service_role";
GRANT TRIGGER ON public."tooth_records" TO "service_role";
GRANT INSERT ON public."ortho_exams" TO "service_role";
GRANT SELECT ON public."ortho_exams" TO "service_role";
GRANT UPDATE ON public."ortho_exams" TO "service_role";
GRANT DELETE ON public."ortho_exams" TO "service_role";
GRANT TRUNCATE ON public."ortho_exams" TO "service_role";
GRANT REFERENCES ON public."ortho_exams" TO "service_role";
GRANT TRIGGER ON public."ortho_exams" TO "service_role";
GRANT INSERT ON public."perio_exams" TO "service_role";
GRANT SELECT ON public."perio_exams" TO "service_role";
GRANT UPDATE ON public."perio_exams" TO "service_role";
GRANT DELETE ON public."perio_exams" TO "service_role";
GRANT TRUNCATE ON public."perio_exams" TO "service_role";
GRANT REFERENCES ON public."perio_exams" TO "service_role";
GRANT TRIGGER ON public."perio_exams" TO "service_role";
GRANT INSERT ON public."notification_logs" TO "service_role";
GRANT SELECT ON public."notification_logs" TO "service_role";
GRANT UPDATE ON public."notification_logs" TO "service_role";
GRANT DELETE ON public."notification_logs" TO "service_role";
GRANT TRUNCATE ON public."notification_logs" TO "service_role";
GRANT REFERENCES ON public."notification_logs" TO "service_role";
GRANT TRIGGER ON public."notification_logs" TO "service_role";
GRANT INSERT ON public."appointments" TO "service_role";
GRANT SELECT ON public."appointments" TO "service_role";
GRANT UPDATE ON public."appointments" TO "service_role";
GRANT DELETE ON public."appointments" TO "service_role";
GRANT TRUNCATE ON public."appointments" TO "service_role";
GRANT REFERENCES ON public."appointments" TO "service_role";
GRANT TRIGGER ON public."appointments" TO "service_role";
GRANT INSERT ON public."treatment_phases" TO "service_role";
GRANT SELECT ON public."treatment_phases" TO "service_role";
GRANT UPDATE ON public."treatment_phases" TO "service_role";
GRANT DELETE ON public."treatment_phases" TO "service_role";
GRANT TRUNCATE ON public."treatment_phases" TO "service_role";
GRANT REFERENCES ON public."treatment_phases" TO "service_role";
GRANT TRIGGER ON public."treatment_phases" TO "service_role";
GRANT INSERT ON public."smile_design_cases" TO "service_role";
GRANT SELECT ON public."smile_design_cases" TO "service_role";
GRANT UPDATE ON public."smile_design_cases" TO "service_role";
GRANT DELETE ON public."smile_design_cases" TO "service_role";
GRANT TRUNCATE ON public."smile_design_cases" TO "service_role";
GRANT REFERENCES ON public."smile_design_cases" TO "service_role";
GRANT TRIGGER ON public."smile_design_cases" TO "service_role";
GRANT INSERT ON public."perio_plastic_cases" TO "service_role";
GRANT SELECT ON public."perio_plastic_cases" TO "service_role";
GRANT UPDATE ON public."perio_plastic_cases" TO "service_role";
GRANT DELETE ON public."perio_plastic_cases" TO "service_role";
GRANT TRUNCATE ON public."perio_plastic_cases" TO "service_role";
GRANT REFERENCES ON public."perio_plastic_cases" TO "service_role";
GRANT TRIGGER ON public."perio_plastic_cases" TO "service_role";
GRANT INSERT ON public."cheques" TO "service_role";
GRANT SELECT ON public."cheques" TO "service_role";
GRANT UPDATE ON public."cheques" TO "service_role";
GRANT DELETE ON public."cheques" TO "service_role";
GRANT TRUNCATE ON public."cheques" TO "service_role";
GRANT REFERENCES ON public."cheques" TO "service_role";
GRANT TRIGGER ON public."cheques" TO "service_role";
GRANT INSERT ON public."tscan_recordings" TO "service_role";
GRANT SELECT ON public."tscan_recordings" TO "service_role";
GRANT UPDATE ON public."tscan_recordings" TO "service_role";
GRANT DELETE ON public."tscan_recordings" TO "service_role";
GRANT TRUNCATE ON public."tscan_recordings" TO "service_role";
GRANT REFERENCES ON public."tscan_recordings" TO "service_role";
GRANT TRIGGER ON public."tscan_recordings" TO "service_role";
GRANT INSERT ON public."server_audit_log" TO "service_role";
GRANT SELECT ON public."server_audit_log" TO "service_role";
GRANT UPDATE ON public."server_audit_log" TO "service_role";
GRANT DELETE ON public."server_audit_log" TO "service_role";
GRANT TRUNCATE ON public."server_audit_log" TO "service_role";
GRANT REFERENCES ON public."server_audit_log" TO "service_role";
GRANT TRIGGER ON public."server_audit_log" TO "service_role";
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='has_module_permission' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='has_module_permission' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='claim_sms_dispatch' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='active_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='active_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='active_role' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='active_role' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='module_allowed' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='module_allowed' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='app_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='app_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_user_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_user_clinic_id' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_staff_role' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_staff_role' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='prevent_unauthorized_role_change' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='prevent_audit_log_modification' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='minadent_private' AND p.proname='append_client_audit' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='write_audit_log' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "authenticated"'; END LOOP; END $grant$;
DO $grant$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='write_audit_log' LOOP EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f.signature || ' TO "service_role"'; END LOOP; END $grant$;
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."patients";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."doctors";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."units";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."appointments";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."encounters";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."treatments";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."payments";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."payment_plans";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."installments";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."cheques";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."prescriptions";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."waiting_list";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."tooth_records";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."staff";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."doctor_schedules";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."implant_cases";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."lab_orders";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."cash_register_sessions";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."manual_reminders";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."patient_policies";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."perio_exams";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."ortho_exams";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;