BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM public.users WHERE is_active AND role='owner' LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $probe$
DECLARE own_clinic uuid := public.app_clinic_id(); pat uuid := gen_random_uuid(); pay uuid := gen_random_uuid(); blocked boolean := false;
BEGIN
 IF own_clinic IS NULL THEN RAISE EXCEPTION 'owner clinic missing'; END IF;
 INSERT INTO public.patients(id,clinic_id,first_name,last_name) VALUES(pat,own_clinic,'AUDIT TRANSACTION','ROLLBACK ONLY');
 INSERT INTO public.payments(id,clinic_id,patient_id,amount,payment_method,status,payment_date) VALUES(pay,own_clinic,pat,125000,'cash','completed',current_date);
 IF NOT EXISTS(SELECT 1 FROM public.payments WHERE id=pay AND amount=125000) THEN RAISE EXCEPTION 'payment read failed'; END IF;
 UPDATE public.patients SET first_name='AUDIT UPDATED' WHERE id=pat;
 IF NOT EXISTS(SELECT 1 FROM public.patients WHERE id=pat AND first_name='AUDIT UPDATED') THEN RAISE EXCEPTION 'patient update failed'; END IF;
 BEGIN
  INSERT INTO public.patients(id,clinic_id,first_name,last_name) VALUES(gen_random_uuid(),gen_random_uuid(),'AUDIT FOREIGN','MUST FAIL');
 EXCEPTION WHEN insufficient_privilege THEN blocked:=true;
 END;
 IF NOT blocked THEN RAISE EXCEPTION 'foreign clinic insertion was not blocked'; END IF;
 IF has_column_privilege(current_user,'public.users','role','UPDATE') OR has_column_privilege(current_user,'public.users','clinic_id','UPDATE') THEN RAISE EXCEPTION 'privilege escalation remains'; END IF;
END $probe$;
SELECT jsonb_build_object('ownerPatientCreateReadUpdate','pass','ownerPaymentCreateRead','pass','crossClinicWriteBlocked','pass','profileEscalationBlocked','pass','cleanup','transaction rollback') as live_probe;
ROLLBACK;
