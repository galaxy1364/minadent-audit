-- ============================================================================
-- Migration: 202612130001_clinic_rls_policies.sql
-- Purpose  : Server-side Multi-Tenant Row-Level Security (RLS) & Immutable Audit Trail
-- Project  : MinaDental Studio (minadent-aistudio)
-- Aligns   : 1:1 with src/lib/supabaseRlsValidator.ts & src/lib/permissions.ts
-- ============================================================================

-- 1. Trusted JWT / Staff Helper Functions ------------------------------------

CREATE OR REPLACE FUNCTION public.current_clinic_id()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim_clinic text;
  v_staff_clinic text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  v_claim_clinic := COALESCE(
    NULLIF(auth.jwt() -> 'app_metadata' ->> 'clinic_id', ''),
    NULLIF(auth.jwt() ->> 'clinic_id', '')
  );
  IF v_claim_clinic IS NOT NULL THEN
    RETURN v_claim_clinic;
  END IF;

  SELECT s.clinic_id INTO v_staff_clinic
  FROM public.staff s
  WHERE s.user_id = auth.uid()
    AND COALESCE(s.is_active, true) = true
  LIMIT 1;

  RETURN v_staff_clinic;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_clinic_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim_role text;
  v_staff_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN 'anonymous';
  END IF;

  v_claim_role := COALESCE(
    NULLIF(auth.jwt() -> 'app_metadata' ->> 'role', ''),
    NULLIF(auth.jwt() ->> 'clinic_role', '')
  );
  IF v_claim_role IS NOT NULL THEN
    RETURN lower(v_claim_role);
  END IF;

  SELECT lower(COALESCE(s.role, 'reception')) INTO v_staff_role
  FROM public.staff s
  WHERE s.user_id = auth.uid()
    AND COALESCE(s.is_active, true) = true
  LIMIT 1;

  RETURN COALESCE(v_staff_role, 'anonymous');
END;
$$;

-- 2. Enable & Force RLS Across All Clinic Tables -----------------------------

DO $$
DECLARE
  t text;
  clinic_tables text[] := ARRAY[
    'patients',
    'doctors',
    'units',
    'appointments',
    'encounters',
    'treatments',
    'payments',
    'cheques',
    'payment_plans',
    'installments',
    'implant_cases',
    'implant_cost_items',
    'lab_orders',
    'manual_reminders',
    'expenses',
    'staff',
    'cash_register_sessions',
    'audit_log'
  ];
BEGIN
  FOREACH t IN ARRAY clinic_tables LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
    END IF;
  END LOOP;
END $$;

-- 3. Strict Tenant Isolation & Clinical Tables -------------------------------

DO $$
DECLARE
  t text;
  clinical_tables text[] := ARRAY[
    'patients',
    'doctors',
    'units',
    'appointments',
    'encounters',
    'treatments',
    'payments',
    'cheques',
    'payment_plans',
    'installments',
    'implant_cases',
    'implant_cost_items',
    'lab_orders',
    'manual_reminders',
    'cash_register_sessions'
  ];
BEGIN
  FOREACH t IN ARRAY clinical_tables LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS clinic_tenant_select ON public.%I;', t);
      EXECUTE format(
        'CREATE POLICY clinic_tenant_select ON public.%I FOR SELECT TO authenticated USING (clinic_id = public.current_clinic_id() AND public.current_clinic_role() <> ''anonymous'');',
        t
      );

      EXECUTE format('DROP POLICY IF EXISTS clinic_tenant_insert ON public.%I;', t);
      EXECUTE format(
        'CREATE POLICY clinic_tenant_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (clinic_id = public.current_clinic_id() AND public.current_clinic_role() <> ''anonymous'');',
        t
      );

      EXECUTE format('DROP POLICY IF EXISTS clinic_tenant_update ON public.%I;', t);
      EXECUTE format(
        'CREATE POLICY clinic_tenant_update ON public.%I FOR UPDATE TO authenticated USING (clinic_id = public.current_clinic_id() AND public.current_clinic_role() <> ''anonymous'') WITH CHECK (clinic_id = public.current_clinic_id() AND public.current_clinic_role() <> ''anonymous'');',
        t
      );
    END IF;
  END LOOP;
END $$;

-- 4. Role-Gated Expenses & Staff Privacy Policies ----------------------------

DO $$
BEGIN
  IF to_regclass('public.expenses') IS NOT NULL THEN
    DROP POLICY IF EXISTS clinic_expenses_select ON public.expenses;
    CREATE POLICY clinic_expenses_select ON public.expenses
      FOR SELECT TO authenticated
      USING (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant')
      );

    DROP POLICY IF EXISTS clinic_expenses_write ON public.expenses;
    CREATE POLICY clinic_expenses_write ON public.expenses
      FOR ALL TO authenticated
      USING (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant')
      )
      WITH CHECK (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant')
      );
  END IF;

  IF to_regclass('public.staff') IS NOT NULL THEN
    DROP POLICY IF EXISTS clinic_staff_select ON public.staff;
    CREATE POLICY clinic_staff_select ON public.staff
      FOR SELECT TO authenticated
      USING (
        clinic_id = public.current_clinic_id()
        AND (
          public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant', 'secretary', 'reception')
          OR user_id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS clinic_staff_admin_write ON public.staff;
    CREATE POLICY clinic_staff_admin_write ON public.staff
      FOR ALL TO authenticated
      USING (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager')
      )
      WITH CHECK (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager')
      );
  END IF;
END $$;

-- 5. Append-Only Clinical Audit Log (RLS + Database Trigger) -----------------

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Audit log records are immutable and cannot be modified or deleted.'
    USING ERRCODE = '42501';
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.audit_log') IS NOT NULL THEN
    DROP POLICY IF EXISTS clinic_audit_select ON public.audit_log;
    CREATE POLICY clinic_audit_select ON public.audit_log
      FOR SELECT TO authenticated
      USING (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant')
      );

    DROP POLICY IF EXISTS clinic_audit_insert ON public.audit_log;
    CREATE POLICY clinic_audit_insert ON public.audit_log
      FOR INSERT TO authenticated
      WITH CHECK (
        clinic_id = public.current_clinic_id()
        AND public.current_clinic_role() <> 'anonymous'
      );

    DROP TRIGGER IF EXISTS trg_prevent_audit_log_mutation ON public.audit_log;
    CREATE TRIGGER trg_prevent_audit_log_mutation
      BEFORE UPDATE OR DELETE ON public.audit_log
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_audit_log_mutation();
  END IF;
END $$;
