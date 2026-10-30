BEGIN;
SELECT set_config('audit.booking_clinic',(select clinic_id::text from public.users where role='owner' and is_active limit 1),true);
SET LOCAL ROLE anon;
DO $probe$
DECLARE blocked boolean:=false;
BEGIN
 IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'probe is not anonymous'; END IF;
 FOR i IN 1..3 LOOP
 INSERT INTO public.online_booking_requests(clinic_id,full_name,phone,reason,status,notes) VALUES(current_setting('audit.booking_clinic')::uuid,'AUDIT ROLLBACK','۰۹۰۰۰۰۰۰۰۰۰','audit','confirmed','must not persist');
 END LOOP;
 BEGIN
 INSERT INTO public.online_booking_requests(clinic_id,full_name,phone) VALUES(current_setting('audit.booking_clinic')::uuid,'AUDIT RATE LIMITED','09000000000');
 EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'public booking budget missing'; END IF;
 blocked:=false;
 BEGIN
 INSERT INTO public.online_booking_requests(clinic_id,full_name,phone) VALUES(gen_random_uuid(),'AUDIT FOREIGN','09000000001');
 EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'foreign booking accepted'; END IF;
 blocked:=false;
 BEGIN
 INSERT INTO public.online_booking_requests(clinic_id,full_name,phone,reason) VALUES(current_setting('audit.booking_clinic')::uuid,'AUDIT OVERSIZE','09000000002',repeat('x',501));
 EXCEPTION WHEN invalid_parameter_value THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'oversize booking accepted'; END IF;
END $probe$;
RESET ROLE;
DO $verify$ BEGIN
 IF (select count(*) from public.online_booking_requests where full_name='AUDIT ROLLBACK' and phone='09000000000' and status='pending' and notes is null)<>3 THEN RAISE EXCEPTION 'public fields not constrained'; END IF;
END $verify$;
SELECT jsonb_build_object('publicBookingValid','pass','persianPhoneNormalized','pass','staffFieldsNotForgeable','pass','foreignClinicDenied','pass','oversizeReasonDenied','pass','fourthRequestDenied','pass','cleanup','rollback') as public_booking_probe;
ROLLBACK;
