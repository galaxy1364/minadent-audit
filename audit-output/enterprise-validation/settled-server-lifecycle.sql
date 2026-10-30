BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM public.users WHERE role='owner' AND is_active LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $probe$
DECLARE results jsonb:='[]'; n integer;
BEGIN
BEGIN
 INSERT INTO public.doctors(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.doctors,'{"id":"b4037818-e73d-41c3-908d-7408802a5b10","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_DOCTOR"}'::jsonb) r;
 UPDATE public.doctors SET updated_at=now() WHERE id='b4037818-e73d-41c3-908d-7408802a5b10';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.doctors WHERE id='b4037818-e73d-41c3-908d-7408802a5b10';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','doctors','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','doctors','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.units(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.units,'{"id":"c72c569e-f316-463f-85d1-02f29f8853b5","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_UNIT"}'::jsonb) r;
 UPDATE public.units SET updated_at=now() WHERE id='c72c569e-f316-463f-85d1-02f29f8853b5';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.units WHERE id='c72c569e-f316-463f-85d1-02f29f8853b5';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','units','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','units','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.patients(id,clinic_id,first_name,last_name,primary_doctor_id,phone) SELECT r.id,r.clinic_id,r.first_name,r.last_name,r.primary_doctor_id,r.phone FROM jsonb_populate_record(NULL::public.patients,'{"id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","first_name":"AUDIT_ENTERPRISE","last_name":"آزمایشی","primary_doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","phone":"09000000000"}'::jsonb) r;
 UPDATE public.patients SET notes='AUDIT_UPDATED' WHERE id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.patients WHERE id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','patients','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','patients','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.staff(id,clinic_id,full_name) SELECT r.id,r.clinic_id,r.full_name FROM jsonb_populate_record(NULL::public.staff,'{"id":"2fcff9e3-21a8-4fb2-aa69-2fa56fccdfc8","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","full_name":"AUDIT_full_name"}'::jsonb) r;
 UPDATE public.staff SET updated_at=now() WHERE id='2fcff9e3-21a8-4fb2-aa69-2fa56fccdfc8';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.staff WHERE id='2fcff9e3-21a8-4fb2-aa69-2fa56fccdfc8';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','staff','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','staff','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.procedures(id,clinic_id,code,name) SELECT r.id,r.clinic_id,r.code,r.name FROM jsonb_populate_record(NULL::public.procedures,'{"id":"8ddf9c2c-810d-44c0-a5c4-67781c8847fe","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","code":"AUDIT_code","name":"AUDIT_name"}'::jsonb) r;
 UPDATE public.procedures SET updated_at=now() WHERE id='8ddf9c2c-810d-44c0-a5c4-67781c8847fe';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.procedures WHERE id='8ddf9c2c-810d-44c0-a5c4-67781c8847fe';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','procedures','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','procedures','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.laboratories(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.laboratories,'{"id":"7a05fd65-36a2-4e29-9378-557a5ca51aea","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_name"}'::jsonb) r;
 UPDATE public.laboratories SET notes='AUDIT_UPDATED' WHERE id='7a05fd65-36a2-4e29-9378-557a5ca51aea';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.laboratories WHERE id='7a05fd65-36a2-4e29-9378-557a5ca51aea';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','laboratories','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','laboratories','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.insurance_companies(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.insurance_companies,'{"id":"f9cfe97a-93bf-445f-b965-db38ee8e8330","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_name"}'::jsonb) r;
 UPDATE public.insurance_companies SET updated_at=now() WHERE id='f9cfe97a-93bf-445f-b965-db38ee8e8330';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.insurance_companies WHERE id='f9cfe97a-93bf-445f-b965-db38ee8e8330';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','insurance_companies','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','insurance_companies','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.inventory_categories(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.inventory_categories,'{"id":"b32e871b-d928-4c3c-9e86-d91120ad3da9","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_name"}'::jsonb) r;
 UPDATE public.inventory_categories SET updated_at=now() WHERE id='b32e871b-d928-4c3c-9e86-d91120ad3da9';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.inventory_categories WHERE id='b32e871b-d928-4c3c-9e86-d91120ad3da9';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','inventory_categories','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','inventory_categories','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.inventory_items(id,clinic_id,name,category_id,quantity,unit_cost) SELECT r.id,r.clinic_id,r.name,r.category_id,r.quantity,r.unit_cost FROM jsonb_populate_record(NULL::public.inventory_items,'{"id":"e6edb4fc-c07e-4ca6-a4bf-ee4a19a48c01","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_ITEM","category_id":"b32e871b-d928-4c3c-9e86-d91120ad3da9","quantity":5,"unit_cost":100000}'::jsonb) r;
 UPDATE public.inventory_items SET notes='AUDIT_UPDATED' WHERE id='e6edb4fc-c07e-4ca6-a4bf-ee4a19a48c01';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.inventory_items WHERE id='e6edb4fc-c07e-4ca6-a4bf-ee4a19a48c01';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','inventory_items','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','inventory_items','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.appointments(id,clinic_id,patient_id,date,start_time,end_time,doctor_id,unit_id,status,reminder_enabled) SELECT r.id,r.clinic_id,r.patient_id,r.date,r.start_time,r.end_time,r.doctor_id,r.unit_id,r.status,r.reminder_enabled FROM jsonb_populate_record(NULL::public.appointments,'{"id":"06512cd1-4607-4da1-9eab-af68fc391584","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","date":"2026-10-30","start_time":"09:00","end_time":"09:30","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","unit_id":"c72c569e-f316-463f-85d1-02f29f8853b5","status":"scheduled","reminder_enabled":false}'::jsonb) r;
 UPDATE public.appointments SET notes='AUDIT_UPDATED' WHERE id='06512cd1-4607-4da1-9eab-af68fc391584';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.appointments WHERE id='06512cd1-4607-4da1-9eab-af68fc391584';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','appointments','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','appointments','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.encounters(id,clinic_id,patient_id,encounter_date,appointment_id,doctor_id) SELECT r.id,r.clinic_id,r.patient_id,r.encounter_date,r.appointment_id,r.doctor_id FROM jsonb_populate_record(NULL::public.encounters,'{"id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","encounter_date":"2026-10-30","appointment_id":"06512cd1-4607-4da1-9eab-af68fc391584","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10"}'::jsonb) r;
 UPDATE public.encounters SET notes='AUDIT_UPDATED' WHERE id='f9a42f26-b235-40e3-8df9-cc8a96d73fd2';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.encounters WHERE id='f9a42f26-b235-40e3-8df9-cc8a96d73fd2';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','encounters','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','encounters','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.treatments(id,clinic_id,encounter_id,patient_id,doctor_id,lab_id,quantity,unit_price,total_price,procedure_name,status) SELECT r.id,r.clinic_id,r.encounter_id,r.patient_id,r.doctor_id,r.lab_id,r.quantity,r.unit_price,r.total_price,r.procedure_name,r.status FROM jsonb_populate_record(NULL::public.treatments,'{"id":"9e22375c-ef29-4d08-a069-879dc14819f7","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","lab_id":"7a05fd65-36a2-4e29-9378-557a5ca51aea","quantity":1,"unit_price":1200000,"total_price":1200000,"procedure_name":"AUDIT_TREATMENT","status":"completed"}'::jsonb) r;
 UPDATE public.treatments SET notes='AUDIT_UPDATED' WHERE id='9e22375c-ef29-4d08-a069-879dc14819f7';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.treatments WHERE id='9e22375c-ef29-4d08-a069-879dc14819f7';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','treatments','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','treatments','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.lab_orders(id,clinic_id,lab_id,patient_id,delivery_appointment_id,doctor_id,encounter_id,work_type,cost,stage) SELECT r.id,r.clinic_id,r.lab_id,r.patient_id,r.delivery_appointment_id,r.doctor_id,r.encounter_id,r.work_type,r.cost,r.stage FROM jsonb_populate_record(NULL::public.lab_orders,'{"id":"61d336a1-bae7-4589-839e-4db6ce89c844","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","lab_id":"7a05fd65-36a2-4e29-9378-557a5ca51aea","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","delivery_appointment_id":"06512cd1-4607-4da1-9eab-af68fc391584","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2","work_type":"AUDIT_CROWN","cost":100000,"stage":"scan_impression"}'::jsonb) r;
 UPDATE public.lab_orders SET notes='AUDIT_UPDATED' WHERE id='61d336a1-bae7-4589-839e-4db6ce89c844';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.lab_orders WHERE id='61d336a1-bae7-4589-839e-4db6ce89c844';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','lab_orders','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','lab_orders','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.implant_cases(id,clinic_id,patient_id,doctor_id,lab_order_id,prosthesis_doctor_id,stage,brand,lot_number,total_cost,paid_amount) SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id,r.lab_order_id,r.prosthesis_doctor_id,r.stage,r.brand,r.lot_number,r.total_cost,r.paid_amount FROM jsonb_populate_record(NULL::public.implant_cases,'{"id":"96cffa5b-f7ff-4bb8-9502-7b362c1a3546","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","lab_order_id":"61d336a1-bae7-4589-839e-4db6ce89c844","prosthesis_doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","stage":"surgery","brand":"AUDIT_BRAND","lot_number":"AUDIT_LOT","total_cost":1200000,"paid_amount":400000}'::jsonb) r;
 UPDATE public.implant_cases SET notes='AUDIT_UPDATED' WHERE id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.implant_cases WHERE id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','implant_cases','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','implant_cases','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.implant_components(id,clinic_id,implant_case_id,inventory_item_id,component_type,serial_number,cost) SELECT r.id,r.clinic_id,r.implant_case_id,r.inventory_item_id,r.component_type,r.serial_number,r.cost FROM jsonb_populate_record(NULL::public.implant_components,'{"id":"dbde8dec-0b0e-49db-b2e7-93d2f5133d2d","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","implant_case_id":"96cffa5b-f7ff-4bb8-9502-7b362c1a3546","inventory_item_id":"e6edb4fc-c07e-4ca6-a4bf-ee4a19a48c01","component_type":"fixture","serial_number":"AUDIT_SERIAL","cost":100000}'::jsonb) r;
 UPDATE public.implant_components SET notes='AUDIT_UPDATED' WHERE id='dbde8dec-0b0e-49db-b2e7-93d2f5133d2d';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.implant_components WHERE id='dbde8dec-0b0e-49db-b2e7-93d2f5133d2d';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','implant_components','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','implant_components','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.implant_cost_items(id,clinic_id,implant_case_id,kind,label,doctor_id,quantity,unit_price) SELECT r.id,r.clinic_id,r.implant_case_id,r.kind,r.label,r.doctor_id,r.quantity,r.unit_price FROM jsonb_populate_record(NULL::public.implant_cost_items,'{"id":"fc9afa14-c8a7-4e9b-b845-3e07e5f268cd","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","implant_case_id":"96cffa5b-f7ff-4bb8-9502-7b362c1a3546","kind":"material","label":"AUDIT_COMPONENT","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","quantity":1,"unit_price":100000}'::jsonb) r;
 UPDATE public.implant_cost_items SET notes='AUDIT_UPDATED' WHERE id='fc9afa14-c8a7-4e9b-b845-3e07e5f268cd';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.implant_cost_items WHERE id='fc9afa14-c8a7-4e9b-b845-3e07e5f268cd';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','implant_cost_items','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','implant_cost_items','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.payment_plans(id,clinic_id,patient_id,total_amount,installment_count,start_date,encounter_id) SELECT r.id,r.clinic_id,r.patient_id,r.total_amount,r.installment_count,r.start_date,r.encounter_id FROM jsonb_populate_record(NULL::public.payment_plans,'{"id":"b49054bf-9f62-4a7f-88a2-7f2db34b2b1c","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","total_amount":800000,"installment_count":2,"start_date":"2026-10-30","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2"}'::jsonb) r;
 UPDATE public.payment_plans SET notes='AUDIT_UPDATED' WHERE id='b49054bf-9f62-4a7f-88a2-7f2db34b2b1c';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.payment_plans WHERE id='b49054bf-9f62-4a7f-88a2-7f2db34b2b1c';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','payment_plans','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','payment_plans','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.installments(id,clinic_id,payment_plan_id,patient_id,installment_number,amount,due_date) SELECT r.id,r.clinic_id,r.payment_plan_id,r.patient_id,r.installment_number,r.amount,r.due_date FROM jsonb_populate_record(NULL::public.installments,'{"id":"55313663-1b0d-4b04-8e91-77182274be38","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","payment_plan_id":"b49054bf-9f62-4a7f-88a2-7f2db34b2b1c","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","installment_number":1,"amount":400000,"due_date":"2026-10-30"}'::jsonb) r;
 UPDATE public.installments SET notes='AUDIT_UPDATED' WHERE id='55313663-1b0d-4b04-8e91-77182274be38';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.installments WHERE id='55313663-1b0d-4b04-8e91-77182274be38';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','installments','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','installments','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.cheques(id,clinic_id,patient_id,amount,issue_date,due_date,installment_id,payment_plan_id,purpose,status) SELECT r.id,r.clinic_id,r.patient_id,r.amount,r.issue_date,r.due_date,r.installment_id,r.payment_plan_id,r.purpose,r.status FROM jsonb_populate_record(NULL::public.cheques,'{"id":"8d78ac64-6790-4aeb-998c-f136e16009d0","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","amount":400000,"issue_date":"2026-10-30","due_date":"2026-10-30","installment_id":"55313663-1b0d-4b04-8e91-77182274be38","payment_plan_id":"b49054bf-9f62-4a7f-88a2-7f2db34b2b1c","purpose":"payment","status":"pending"}'::jsonb) r;
 UPDATE public.cheques SET notes='AUDIT_UPDATED' WHERE id='8d78ac64-6790-4aeb-998c-f136e16009d0';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.cheques WHERE id='8d78ac64-6790-4aeb-998c-f136e16009d0';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','cheques','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','cheques','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.payments(id,clinic_id,patient_id,amount,payment_method,payment_date,doctor_id,encounter_id,implant_case_id,treatment_id,status) SELECT r.id,r.clinic_id,r.patient_id,r.amount,r.payment_method,r.payment_date,r.doctor_id,r.encounter_id,r.implant_case_id,r.treatment_id,r.status FROM jsonb_populate_record(NULL::public.payments,'{"id":"5a877b4f-2c76-4337-bcd8-5ce79a3ae119","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","amount":400000,"payment_method":"cash","payment_date":"2026-10-30","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2","implant_case_id":"96cffa5b-f7ff-4bb8-9502-7b362c1a3546","treatment_id":"9e22375c-ef29-4d08-a069-879dc14819f7","status":"completed"}'::jsonb) r;
 UPDATE public.payments SET notes='AUDIT_UPDATED' WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.payments WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','payments','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','payments','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.manual_reminders(id,clinic_id,title,due_date,patient_id,status) SELECT r.id,r.clinic_id,r.title,r.due_date,r.patient_id,r.status FROM jsonb_populate_record(NULL::public.manual_reminders,'{"id":"8ae0d57a-e282-47f5-bc09-2cdc3be072db","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","title":"AUDIT_NO_DELIVERY","due_date":"2026-10-30","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","status":"pending"}'::jsonb) r;
 UPDATE public.manual_reminders SET notes='AUDIT_UPDATED' WHERE id='8ae0d57a-e282-47f5-bc09-2cdc3be072db';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.manual_reminders WHERE id='8ae0d57a-e282-47f5-bc09-2cdc3be072db';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','manual_reminders','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','manual_reminders','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.insurance_claims(id,clinic_id,patient_id,company_id,encounter_id,amount) SELECT r.id,r.clinic_id,r.patient_id,r.company_id,r.encounter_id,r.amount FROM jsonb_populate_record(NULL::public.insurance_claims,'{"id":"c286469d-76f2-43f4-a1b6-29f613945bd6","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","company_id":"f9cfe97a-93bf-445f-b965-db38ee8e8330","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2","amount":200000}'::jsonb) r;
 UPDATE public.insurance_claims SET notes='AUDIT_UPDATED' WHERE id='c286469d-76f2-43f4-a1b6-29f613945bd6';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.insurance_claims WHERE id='c286469d-76f2-43f4-a1b6-29f613945bd6';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','insurance_claims','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','insurance_claims','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.patient_policies(id,clinic_id,patient_id,company_id,coverage_percentage) SELECT r.id,r.clinic_id,r.patient_id,r.company_id,r.coverage_percentage FROM jsonb_populate_record(NULL::public.patient_policies,'{"id":"57a0dcf7-2664-4832-aa49-423a688bab71","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","company_id":"f9cfe97a-93bf-445f-b965-db38ee8e8330","coverage_percentage":20}'::jsonb) r;
 UPDATE public.patient_policies SET notes='AUDIT_UPDATED' WHERE id='57a0dcf7-2664-4832-aa49-423a688bab71';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.patient_policies WHERE id='57a0dcf7-2664-4832-aa49-423a688bab71';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','patient_policies','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','patient_policies','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.prescriptions(id,clinic_id,patient_id,doctor_id,encounter_id) SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id,r.encounter_id FROM jsonb_populate_record(NULL::public.prescriptions,'{"id":"1a3a26e1-241c-4024-b421-93e039ba701f","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2"}'::jsonb) r;
 UPDATE public.prescriptions SET notes='AUDIT_UPDATED' WHERE id='1a3a26e1-241c-4024-b421-93e039ba701f';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.prescriptions WHERE id='1a3a26e1-241c-4024-b421-93e039ba701f';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','prescriptions','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','prescriptions','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.radiology_images(id,clinic_id,patient_id,doctor_id,encounter_id) SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id,r.encounter_id FROM jsonb_populate_record(NULL::public.radiology_images,'{"id":"a6d9b408-01d2-4aa6-a60d-dc2a4bdbc7b5","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10","encounter_id":"f9a42f26-b235-40e3-8df9-cc8a96d73fd2"}'::jsonb) r;
 UPDATE public.radiology_images SET notes='AUDIT_UPDATED' WHERE id='a6d9b408-01d2-4aa6-a60d-dc2a4bdbc7b5';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.radiology_images WHERE id='a6d9b408-01d2-4aa6-a60d-dc2a4bdbc7b5';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','radiology_images','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','radiology_images','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.consent_forms(id,clinic_id,patient_id,doctor_id) SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id FROM jsonb_populate_record(NULL::public.consent_forms,'{"id":"9c052a4d-b5ba-473a-8c9d-31e81aab7bee","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10"}'::jsonb) r;
 UPDATE public.consent_forms SET notes='AUDIT_UPDATED' WHERE id='9c052a4d-b5ba-473a-8c9d-31e81aab7bee';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.consent_forms WHERE id='9c052a4d-b5ba-473a-8c9d-31e81aab7bee';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','consent_forms','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','consent_forms','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.ortho_exams(id,clinic_id,patient_id,exam_date) SELECT r.id,r.clinic_id,r.patient_id,r.exam_date FROM jsonb_populate_record(NULL::public.ortho_exams,'{"id":"b0f7ff9a-9b72-4d8e-8648-d7222bd9ae31","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","exam_date":"AUDIT_exam_date"}'::jsonb) r;
 UPDATE public.ortho_exams SET notes='AUDIT_UPDATED' WHERE id='b0f7ff9a-9b72-4d8e-8648-d7222bd9ae31';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.ortho_exams WHERE id='b0f7ff9a-9b72-4d8e-8648-d7222bd9ae31';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','ortho_exams','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','ortho_exams','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.perio_exams(id,clinic_id,patient_id,exam_date) SELECT r.id,r.clinic_id,r.patient_id,r.exam_date FROM jsonb_populate_record(NULL::public.perio_exams,'{"id":"9656200b-2602-4f64-9b0f-94214da3d027","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","exam_date":"AUDIT_exam_date"}'::jsonb) r;
 UPDATE public.perio_exams SET notes='AUDIT_UPDATED' WHERE id='9656200b-2602-4f64-9b0f-94214da3d027';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.perio_exams WHERE id='9656200b-2602-4f64-9b0f-94214da3d027';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','perio_exams','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','perio_exams','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.perio_plastic_cases(id,clinic_id,patient_id) SELECT r.id,r.clinic_id,r.patient_id FROM jsonb_populate_record(NULL::public.perio_plastic_cases,'{"id":"cfccf103-07bc-4370-8e55-597b19647535","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9"}'::jsonb) r;
 UPDATE public.perio_plastic_cases SET notes='AUDIT_UPDATED' WHERE id='cfccf103-07bc-4370-8e55-597b19647535';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.perio_plastic_cases WHERE id='cfccf103-07bc-4370-8e55-597b19647535';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','perio_plastic_cases','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','perio_plastic_cases','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.smile_design_cases(id,clinic_id,patient_id) SELECT r.id,r.clinic_id,r.patient_id FROM jsonb_populate_record(NULL::public.smile_design_cases,'{"id":"c30cae7a-eb45-4f82-a668-f82f576c8318","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9"}'::jsonb) r;
 UPDATE public.smile_design_cases SET notes='AUDIT_UPDATED' WHERE id='c30cae7a-eb45-4f82-a668-f82f576c8318';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.smile_design_cases WHERE id='c30cae7a-eb45-4f82-a668-f82f576c8318';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','smile_design_cases','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','smile_design_cases','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.tscan_recordings(id,clinic_id,patient_id) SELECT r.id,r.clinic_id,r.patient_id FROM jsonb_populate_record(NULL::public.tscan_recordings,'{"id":"be3eecd1-4c11-4f07-a9f0-532d85852752","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9"}'::jsonb) r;
 UPDATE public.tscan_recordings SET notes='AUDIT_UPDATED' WHERE id='be3eecd1-4c11-4f07-a9f0-532d85852752';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.tscan_recordings WHERE id='be3eecd1-4c11-4f07-a9f0-532d85852752';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','tscan_recordings','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','tscan_recordings','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.treatment_packages(id,clinic_id,name) SELECT r.id,r.clinic_id,r.name FROM jsonb_populate_record(NULL::public.treatment_packages,'{"id":"ccb4f41d-c784-41f5-802d-6dce863155d8","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","name":"AUDIT_name"}'::jsonb) r;
 UPDATE public.treatment_packages SET updated_at=now() WHERE id='ccb4f41d-c784-41f5-802d-6dce863155d8';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.treatment_packages WHERE id='ccb4f41d-c784-41f5-802d-6dce863155d8';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','treatment_packages','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','treatment_packages','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.treatment_phases(id,clinic_id,patient_id,phase_number,doctor_id) SELECT r.id,r.clinic_id,r.patient_id,r.phase_number,r.doctor_id FROM jsonb_populate_record(NULL::public.treatment_phases,'{"id":"042a1a8b-e6e5-41ae-a2b5-74322951e724","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","phase_number":1,"doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10"}'::jsonb) r;
 UPDATE public.treatment_phases SET updated_at=now() WHERE id='042a1a8b-e6e5-41ae-a2b5-74322951e724';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.treatment_phases WHERE id='042a1a8b-e6e5-41ae-a2b5-74322951e724';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','treatment_phases','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','treatment_phases','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.patient_timeline(id,clinic_id,patient_id,event_type,event_date) SELECT r.id,r.clinic_id,r.patient_id,r.event_type,r.event_date FROM jsonb_populate_record(NULL::public.patient_timeline,'{"id":"71c8620e-d836-44bf-b38d-80018b5986a9","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","event_type":"AUDIT_event_type","event_date":"2026-10-30"}'::jsonb) r;
 UPDATE public.patient_timeline SET id=id WHERE id='71c8620e-d836-44bf-b38d-80018b5986a9';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.patient_timeline WHERE id='71c8620e-d836-44bf-b38d-80018b5986a9';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','patient_timeline','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','patient_timeline','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.waiting_list(id,clinic_id,patient_id,doctor_id) SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id FROM jsonb_populate_record(NULL::public.waiting_list,'{"id":"a242466f-f397-40b3-94e9-72c4136e37b3","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","doctor_id":"b4037818-e73d-41c3-908d-7408802a5b10"}'::jsonb) r;
 UPDATE public.waiting_list SET notes='AUDIT_UPDATED' WHERE id='a242466f-f397-40b3-94e9-72c4136e37b3';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.waiting_list WHERE id='a242466f-f397-40b3-94e9-72c4136e37b3';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','waiting_list','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','waiting_list','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.personal_finance_items(id,clinic_id,item_type,title) SELECT r.id,r.clinic_id,r.item_type,r.title FROM jsonb_populate_record(NULL::public.personal_finance_items,'{"id":"e9a0fb63-33dd-4134-a63f-24752a3d11f5","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","item_type":"other","title":"AUDIT_PERSONAL"}'::jsonb) r;
 UPDATE public.personal_finance_items SET notes='AUDIT_UPDATED' WHERE id='e9a0fb63-33dd-4134-a63f-24752a3d11f5';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.personal_finance_items WHERE id='e9a0fb63-33dd-4134-a63f-24752a3d11f5';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','personal_finance_items','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','personal_finance_items','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.expenses(id,clinic_id,category,amount,date) SELECT r.id,r.clinic_id,r.category,r.amount,r.date FROM jsonb_populate_record(NULL::public.expenses,'{"id":"809e459f-328a-4ece-b97e-9ea89b1b5680","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","category":"AUDIT_EXPENSE","amount":50000,"date":"2026-10-30"}'::jsonb) r;
 UPDATE public.expenses SET updated_at=now() WHERE id='809e459f-328a-4ece-b97e-9ea89b1b5680';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.expenses WHERE id='809e459f-328a-4ece-b97e-9ea89b1b5680';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','expenses','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','expenses','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.cash_register_sessions(id,clinic_id) SELECT r.id,r.clinic_id FROM jsonb_populate_record(NULL::public.cash_register_sessions,'{"id":"1682720b-6bf4-4c92-8da8-00b324d5cd27","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"}'::jsonb) r;
 UPDATE public.cash_register_sessions SET notes='AUDIT_UPDATED' WHERE id='1682720b-6bf4-4c92-8da8-00b324d5cd27';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.cash_register_sessions WHERE id='1682720b-6bf4-4c92-8da8-00b324d5cd27';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','cash_register_sessions','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','cash_register_sessions','crud','failed','error',SQLERRM); END;
BEGIN
 INSERT INTO public.tooth_records(id,clinic_id,patient_id,tooth_number) SELECT r.id,r.clinic_id,r.patient_id,r.tooth_number FROM jsonb_populate_record(NULL::public.tooth_records,'{"id":"e70045e2-b027-46ca-8447-fa3f33c2e5a5","clinic_id":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","patient_id":"ecf95eee-9b4b-4557-b9b5-6e46b3c260f9","tooth_number":"AUDIT_tooth_number"}'::jsonb) r;
 UPDATE public.tooth_records SET notes='AUDIT_UPDATED' WHERE id='e70045e2-b027-46ca-8447-fa3f33c2e5a5';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'update not acknowledged'; END IF;
 SELECT count(*) INTO n FROM public.tooth_records WHERE id='e70045e2-b027-46ca-8447-fa3f33c2e5a5';
 IF n<>1 THEN RAISE EXCEPTION 'readback missing'; END IF;
 results:=results||jsonb_build_object('module','tooth_records','crud','pass');
 EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','tooth_records','crud','failed','error',SQLERRM); END;

BEGIN
 UPDATE public.appointments SET status='completed',check_in_time=now(),chair_entry_time=now(),chair_exit_time=now() WHERE id='06512cd1-4607-4da1-9eab-af68fc391584';
 UPDATE public.lab_orders SET stage='ready_delivery',work_done=true,delivered=true,received_at=now(),delivery_appointment_id='06512cd1-4607-4da1-9eab-af68fc391584' WHERE id='61d336a1-bae7-4589-839e-4db6ce89c844';
 UPDATE public.implant_cases SET stage='crown_delivery',crown_delivery_date='2026-10-30',lab_order_id='61d336a1-bae7-4589-839e-4db6ce89c844',warranty_years=5 WHERE id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546';
 INSERT INTO public.installments(id,clinic_id,patient_id,payment_plan_id,installment_number,amount,due_date) SELECT gen_random_uuid(),clinic_id,patient_id,payment_plan_id,2,400000,'2026-11-30' FROM public.installments WHERE id='55313663-1b0d-4b04-8e91-77182274be38';
 UPDATE public.installments SET status='paid',payment_date='2026-10-30' WHERE id='55313663-1b0d-4b04-8e91-77182274be38';
 INSERT INTO public.cheques(clinic_id,patient_id,amount,issue_date,due_date,purpose,guarantee_status,notes) VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11','ecf95eee-9b4b-4557-b9b5-6e46b3c260f9',800000,'2026-10-30','2026-11-30','guarantee','held','AUDIT_GUARANTEE');
 UPDATE public.cheques SET guarantee_status='returned',guarantee_returned_at=now() WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND purpose='guarantee';
 UPDATE public.manual_reminders SET status='completed' WHERE id='8ae0d57a-e282-47f5-bc09-2cdc3be072db';
 IF (SELECT sum(total_price) FROM public.treatments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9')<>1200000 THEN RAISE EXCEPTION 'treatment total mismatch'; END IF;
 IF (SELECT sum(amount) FROM public.payments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND status='completed')<>400000 THEN RAISE EXCEPTION 'cash receipt mismatch'; END IF;
 IF (SELECT sum(amount) FROM public.installments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9')<>800000 THEN RAISE EXCEPTION 'installment total mismatch'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.cheques WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND purpose='guarantee' AND guarantee_status='returned') THEN RAISE EXCEPTION 'guarantee return missing'; END IF;
 results:=results||jsonb_build_object('module','linked_lifecycle_and_totals','crud','pass');
EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','linked_lifecycle_and_totals','crud','failed','error',SQLERRM); END;
BEGIN
 UPDATE public.payments SET amount=-1 WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 results:=results||jsonb_build_object('module','reject_negative_payment','crud','failed','error','negative payment accepted');
EXCEPTION WHEN check_violation THEN results:=results||jsonb_build_object('module','reject_negative_payment','crud','pass'); END;
BEGIN
 UPDATE public.appointments SET end_time='08:00' WHERE id='06512cd1-4607-4da1-9eab-af68fc391584';
 results:=results||jsonb_build_object('module','reject_reversed_appointment','crud','failed','error','end before start accepted');
EXCEPTION WHEN check_violation THEN results:=results||jsonb_build_object('module','reject_reversed_appointment','crud','pass'); END;


BEGIN
 -- Receipt attribution is explicit: visit and implant are different charges.
 UPDATE public.payments SET implant_case_id=NULL WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 UPDATE public.implant_cases SET paid_amount=0 WHERE id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546';
 UPDATE public.cheques SET guarantee_status='held',guarantee_returned_at=NULL WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND purpose='guarantee';
 INSERT INTO public.payments(clinic_id,patient_id,encounter_id,treatment_id,amount,payment_method,payment_date,status,notes)
 SELECT clinic_id,patient_id,encounter_id,treatment_id,400000,'cash','2026-10-30','completed','AUDIT_INSTALLMENT_RECEIPT' FROM public.payments WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 INSERT INTO public.payments(clinic_id,patient_id,encounter_id,treatment_id,amount,payment_method,payment_date,status,notes)
 SELECT clinic_id,patient_id,encounter_id,treatment_id,400000,'cash','2026-10-30','completed','AUDIT_INSTALLMENT_RECEIPT' FROM public.payments WHERE id='5a877b4f-2c76-4337-bcd8-5ce79a3ae119';
 UPDATE public.installments SET status='paid',payment_date='2026-10-30' WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9';
 UPDATE public.payment_plans SET status='completed' WHERE id='b49054bf-9f62-4a7f-88a2-7f2db34b2b1c';
 INSERT INTO public.payments(clinic_id,patient_id,implant_case_id,amount,payment_method,payment_date,status,notes)
 VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11','ecf95eee-9b4b-4557-b9b5-6e46b3c260f9','96cffa5b-f7ff-4bb8-9502-7b362c1a3546',1200000,'cash','2026-10-30','completed','AUDIT_IMPLANT_RECEIPT');
 UPDATE public.implant_cases SET paid_amount=1200000 WHERE id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546';
 UPDATE public.cheques SET guarantee_status='returned',guarantee_returned_at=now() WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND purpose='guarantee';
 IF (SELECT sum(amount) FROM public.payments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND status='completed')<>2400000 THEN RAISE EXCEPTION 'combined receipt mismatch'; END IF;
 IF (SELECT sum(amount) FROM public.payments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND implant_case_id IS NULL AND status='completed')<>1200000 THEN RAISE EXCEPTION 'visit attribution mismatch'; END IF;
 IF (SELECT sum(amount) FROM public.payments WHERE implant_case_id='96cffa5b-f7ff-4bb8-9502-7b362c1a3546' AND status='completed')<>1200000 THEN RAISE EXCEPTION 'implant attribution mismatch'; END IF;
 IF (SELECT sum(amount) FROM public.installments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND status='paid')<>800000 THEN RAISE EXCEPTION 'settled installment mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM public.payments WHERE patient_id='ecf95eee-9b4b-4557-b9b5-6e46b3c260f9' AND notes='AUDIT_GUARANTEE') THEN RAISE EXCEPTION 'guarantee counted as income'; END IF;
 results:=results||jsonb_build_object('module','settled_visit_implant_installments_guarantee','crud','pass');
EXCEPTION WHEN OTHERS THEN results:=results||jsonb_build_object('module','settled_visit_implant_installments_guarantee','crud','failed','error',SQLERRM); END;

PERFORM set_config('audit.enterprise_result',results::text,true);
END $probe$;
SELECT current_setting('audit.enterprise_result')::jsonb as results;
ROLLBACK;
