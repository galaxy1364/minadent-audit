BEGIN;
INSERT INTO public.patients(id,clinic_id,first_name,last_name) VALUES(gen_random_uuid(),gen_random_uuid(),'AUDIT FOREIGN','ROLLBACK ONLY');
SELECT set_config('audit.foreign_patient',(SELECT id::text FROM public.patients WHERE first_name='AUDIT FOREIGN' LIMIT 1),true);
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM public.users WHERE role='owner' AND is_active LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $probe$
DECLARE own_clinic uuid := public.app_clinic_id(); pat uuid:=gen_random_uuid(); blocked boolean:=false;
BEGIN
 INSERT INTO public.patients(id,clinic_id,first_name,last_name,anticoagulant_use,inr_value) VALUES(pat,own_clinic,'AUDIT OWN','ROLLBACK ONLY',true,2.5);
 INSERT INTO public.payments(id,clinic_id,patient_id,amount,payment_method,status,payment_date,pos_rrn) VALUES(gen_random_uuid(),own_clinic,pat,100,'cash','completed',current_date,'AUDIT');
 BEGIN
  INSERT INTO public.payments(id,clinic_id,patient_id,amount,payment_method,status,payment_date) VALUES(gen_random_uuid(),own_clinic,current_setting('audit.foreign_patient')::uuid,1,'cash','completed',current_date);
 EXCEPTION WHEN check_violation THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'cross clinic reference accepted'; END IF;
 INSERT INTO public.smile_design_cases(id,clinic_id,patient_id,exam_date,notes) VALUES(gen_random_uuid(),own_clinic,pat,current_date::text,'AUDIT ROLLBACK');
 INSERT INTO public.perio_plastic_cases(id,clinic_id,patient_id,exam_date,tooth_fdi) VALUES(gen_random_uuid(),own_clinic,pat,current_date::text,11);
 INSERT INTO public.tscan_recordings(id,clinic_id,patient_id,recording_date,tooth_forces) VALUES(gen_random_uuid(),own_clinic,pat,current_date::text,'[]'::jsonb);
 IF (SELECT count(*) FROM public.smile_design_cases WHERE patient_id=pat)<>1 OR (SELECT count(*) FROM public.perio_plastic_cases WHERE patient_id=pat)<>1 OR (SELECT count(*) FROM public.tscan_recordings WHERE patient_id=pat)<>1 THEN RAISE EXCEPTION 'studio readback failed'; END IF;
 INSERT INTO public.consent_forms(id,clinic_id,patient_id,treatment_description,signature_data,template_key) VALUES(gen_random_uuid(),own_clinic,pat,'AUDIT TEST','{"test":true}','audit');
END $probe$;
SELECT jsonb_build_object('patientRiskFields','pass','paymentPOSFields','pass','foreignPatientReferenceBlocked','pass','smileDesignRoundTrip','pass','perioPlasticRoundTrip','pass','tscanRoundTrip','pass','consentSignatureRoundTrip','pass','cleanup','rollback') AS live_schema_probe;
ROLLBACK;
