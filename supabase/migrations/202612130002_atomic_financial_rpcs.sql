-- ============================================================================
-- Migration: 202612130002_atomic_financial_rpcs.sql
-- Purpose  : Server-side ACID Transactional RPCs for Payments, Cheques & Treatments
-- Project  : MinaDental Studio (minadent-aistudio)
-- ============================================================================

-- 1. Atomic Payment Collection RPC -------------------------------------------
CREATE OR REPLACE FUNCTION public.record_payment_atomic(
  p_payment_id uuid,
  p_patient_id uuid,
  p_amount numeric,
  p_payment_method text,
  p_payment_date date,
  p_treatment_id uuid DEFAULT NULL,
  p_encounter_id uuid DEFAULT NULL,
  p_implant_case_id uuid DEFAULT NULL,
  p_doctor_id uuid DEFAULT NULL,
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_actor_name text DEFAULT 'clinic-user'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic_id text := public.current_clinic_id();
  v_role text := public.current_clinic_role();
  v_now timestamptz := now();
BEGIN
  IF auth.uid() IS NULL OR v_clinic_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authenticated clinic session required.' USING ERRCODE = '42501';
  END IF;

  IF v_role NOT IN ('owner', 'admin', 'manager', 'accountant', 'secretary', 'reception') THEN
    RAISE EXCEPTION 'Forbidden: role % cannot collect clinic payments.', v_role USING ERRCODE = '42501';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid payment amount: must be strictly positive.' USING ERRCODE = '22003';
  END IF;

  -- Lock patient row to serialize concurrent balance mutations
  PERFORM 1 FROM public.patients
  WHERE id = p_patient_id AND clinic_id = v_clinic_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cross-tenant or missing patient %.', p_patient_id USING ERRCODE = '42501';
  END IF;

  IF p_treatment_id IS NOT NULL THEN
    PERFORM 1 FROM public.treatments
    WHERE id = p_treatment_id AND clinic_id = v_clinic_id AND patient_id = p_patient_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Treatment % does not belong to patient or clinic.', p_treatment_id USING ERRCODE = '23503';
    END IF;
  END IF;

  IF p_implant_case_id IS NOT NULL THEN
    UPDATE public.implant_cases
    SET paid_amount = COALESCE(paid_amount, 0) + p_amount,
        updated_at = v_now,
        sync_version = COALESCE(sync_version, 0) + 1
    WHERE id = p_implant_case_id AND clinic_id = v_clinic_id AND patient_id = p_patient_id
    FOR UPDATE;
  END IF;

  INSERT INTO public.payments (
    id, clinic_id, patient_id, encounter_id, implant_case_id, treatment_id, doctor_id,
    amount, payment_method, reference, notes, status, payment_date, created_by,
    created_at, updated_at, sync_version
  ) VALUES (
    p_payment_id, v_clinic_id, p_patient_id, p_encounter_id, p_implant_case_id, p_treatment_id, p_doctor_id,
    p_amount, COALESCE(NULLIF(p_payment_method, ''), 'card'), p_reference, p_notes, 'completed',
    COALESCE(p_payment_date, current_date), auth.uid(), v_now, v_now, 1
  );

  INSERT INTO public.audit_log (
    clinic_id, table_name, operation, record_id, summary, actor_name, actor_role, created_at
  ) VALUES (
    v_clinic_id, 'payments', 'insert', p_payment_id::text,
    format('Atomic payment collected: %s (%s)', p_amount, COALESCE(p_payment_method, 'card')),
    COALESCE(p_actor_name, 'clinic-user'), v_role, v_now
  );

  RETURN jsonb_build_object(
    'ok', true,
    'payment_id', p_payment_id,
    'clinic_id', v_clinic_id,
    'amount', p_amount
  );
END;
$$;

-- 2. Atomic Cheque Status Transition RPC (Forbids cancelled -> cleared) -----
CREATE OR REPLACE FUNCTION public.update_cheque_status_atomic(
  p_cheque_id uuid,
  p_next_status text,
  p_notes text DEFAULT NULL,
  p_actor_name text DEFAULT 'clinic-user'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic_id text := public.current_clinic_id();
  v_role text := public.current_clinic_role();
  v_prev_status text;
  v_now timestamptz := now();
BEGIN
  IF auth.uid() IS NULL OR v_clinic_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authenticated clinic session required.' USING ERRCODE = '42501';
  END IF;

  SELECT status INTO v_prev_status
  FROM public.cheques
  WHERE id = p_cheque_id AND clinic_id = v_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cheque % not found in active clinic.', p_cheque_id USING ERRCODE = '42501';
  END IF;

  -- Mirrors src/lib/chequeValidation.ts transition invariant
  IF v_prev_status = 'cancelled' AND p_next_status = 'cleared' THEN
    RAISE EXCEPTION 'Cancelled cheques cannot transition directly to cleared.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.cheques
  SET status = p_next_status,
      notes = COALESCE(p_notes, notes),
      updated_at = v_now,
      sync_version = COALESCE(sync_version, 0) + 1
  WHERE id = p_cheque_id AND clinic_id = v_clinic_id;

  INSERT INTO public.audit_log (
    clinic_id, table_name, operation, record_id, summary, actor_name, actor_role, created_at
  ) VALUES (
    v_clinic_id, 'cheques', 'update', p_cheque_id::text,
    format('Cheque status %s -> %s', COALESCE(v_prev_status, 'unknown'), p_next_status),
    COALESCE(p_actor_name, 'clinic-user'), v_role, v_now
  );

  RETURN jsonb_build_object(
    'ok', true,
    'cheque_id', p_cheque_id,
    'previous_status', v_prev_status,
    'status', p_next_status
  );
END;
$$;

-- 3. Atomic Bulk Multi-Tooth Treatment Basket RPC ----------------------------
CREATE OR REPLACE FUNCTION public.record_bulk_treatments_atomic(
  p_encounter_id uuid,
  p_patient_id uuid,
  p_doctor_id uuid,
  p_items jsonb,
  p_actor_name text DEFAULT 'clinic-user'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic_id text := public.current_clinic_id();
  v_role text := public.current_clinic_role();
  v_item jsonb;
  v_total numeric;
  v_discount numeric;
  v_inserted int := 0;
  v_now timestamptz := now();
BEGIN
  IF auth.uid() IS NULL OR v_clinic_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authenticated clinic session required.' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Bulk treatments payload must be a non-empty JSON array.' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.patients
  WHERE id = p_patient_id AND clinic_id = v_clinic_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Patient % not found in active clinic.', p_patient_id USING ERRCODE = '42501';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_total := COALESCE((v_item ->> 'total_price')::numeric, 0);
    v_discount := COALESCE((v_item ->> 'discount')::numeric, 0);

    IF v_total < 0 OR v_discount < 0 OR v_discount > v_total THEN
      RAISE EXCEPTION 'Invalid treatment financials: total_price=% discount=%', v_total, v_discount
        USING ERRCODE = '22003';
    END IF;

    INSERT INTO public.treatments (
      id, encounter_id, clinic_id, patient_id, doctor_id,
      tooth_number, procedure_code, procedure_name, quantity,
      unit_price, discount, total_price, status, notes,
      created_at, updated_at, sync_version
    ) VALUES (
      COALESCE((v_item ->> 'id')::uuid, gen_random_uuid()),
      p_encounter_id,
      v_clinic_id,
      p_patient_id,
      COALESCE((v_item ->> 'doctor_id')::uuid, p_doctor_id),
      v_item ->> 'tooth_number',
      v_item ->> 'procedure_code',
      v_item ->> 'procedure_name',
      GREATEST(1, COALESCE((v_item ->> 'quantity')::int, 1)),
      COALESCE((v_item ->> 'unit_price')::numeric, v_total),
      v_discount,
      v_total,
      COALESCE(NULLIF(v_item ->> 'status', ''), 'planned'),
      v_item ->> 'notes',
      v_now,
      v_now,
      1
    );

    v_inserted := v_inserted + 1;
  END LOOP;

  INSERT INTO public.audit_log (
    clinic_id, table_name, operation, record_id, summary, actor_name, actor_role, created_at
  ) VALUES (
    v_clinic_id, 'treatments', 'insert', p_encounter_id::text,
    format('Atomic bulk treatments inserted: %s items', v_inserted),
    COALESCE(p_actor_name, 'clinic-user'), v_role, v_now
  );

  RETURN jsonb_build_object('ok', true, 'inserted_count', v_inserted);
END;
$$;
