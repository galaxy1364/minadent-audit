-- Server-side tenant integrity: an own-clinic row must not point to a foreign
-- patient's UUID or to another clinic's doctor, ledger, inventory or visit.
-- No existing rows are rewritten; the guard applies to subsequent writes.
BEGIN;
CREATE OR REPLACE FUNCTION minadent_private.check_tenant_references()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION minadent_private.check_tenant_references() FROM PUBLIC, anon, authenticated;

DO $install$
DECLARE t record; mapping record; arguments text;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'clinic_id'
  LOOP
    arguments := '';
    FOR mapping IN SELECT * FROM (VALUES
      ('patient_id','patients'), ('family_head_id','patients'),
      ('doctor_id','doctors'), ('primary_doctor_id','doctors'),
      ('unit_id','units'), ('appointment_id','appointments'),
      ('encounter_id','encounters'), ('treatment_id','treatments'),
      ('treatment_phase_id','treatment_phases'), ('lab_id','laboratories'),
      ('lab_order_id','lab_orders'), ('staff_id','staff'),
      ('inventory_item_id','inventory_items'), ('category_id','inventory_categories'),
      ('payment_plan_id','payment_plans'), ('installment_id','installments'),
      ('cheque_id','cheques'), ('implant_case_id','implant_cases'),
      ('company_id','insurance_companies'), ('insurance_company_id','insurance_companies')
    ) AS r(column_name,parent_table)
    WHERE EXISTS (SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema='public' AND c.table_name=t.table_name AND c.column_name=r.column_name)
    LOOP
      arguments := arguments || CASE WHEN arguments='' THEN '' ELSE ', ' END ||
        quote_literal(mapping.column_name || ':' || mapping.parent_table);
    END LOOP;
    IF arguments <> '' THEN
      EXECUTE format('DROP TRIGGER IF EXISTS enforce_tenant_references ON public.%I',t.table_name);
      EXECUTE format('CREATE TRIGGER enforce_tenant_references BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION minadent_private.check_tenant_references(%s)',t.table_name,arguments);
    END IF;
  END LOOP;
END;
$install$;
COMMIT;
