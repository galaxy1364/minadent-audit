-- Financial staff need a patient identity and clinic-ledger costs, not a
-- clinical Patient row. No table grants/policies or agreed rates are changed.
BEGIN;

CREATE FUNCTION public.billing_patient_directory(p_after uuid DEFAULT NULL, p_limit integer DEFAULT 500)
RETURNS TABLE (
  id uuid, clinic_id uuid, first_name text, last_name text,
  file_number text, is_active boolean,
  treatment_cost numeric, implant_cost numeric, implant_paid numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_clinic uuid := public.app_clinic_id();
BEGIN
  IF v_clinic IS NULL OR NOT public.has_module_permission('/billing') THEN
    RAISE EXCEPTION 'Financial permission required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    WITH page AS MATERIALIZED (
      SELECT p.id, p.clinic_id, p.first_name, p.last_name, p.file_number, p.is_active
      FROM public.patients p
      WHERE p.clinic_id = v_clinic AND (p_after IS NULL OR p.id > p_after)
      ORDER BY p.id LIMIT greatest(1, least(coalesce(p_limit, 500), 500))
    ), treatments AS (
      SELECT t.patient_id, sum(coalesce(t.patient_share, t.total_price, 0))::numeric AS cost
      FROM public.treatments t JOIN page p ON p.id = t.patient_id
      WHERE t.clinic_id = v_clinic AND t.status IS DISTINCT FROM 'cancelled'
      GROUP BY t.patient_id
    ), implants AS (
      SELECT i.patient_id, sum(coalesce(i.total_cost, 0))::numeric AS cost,
        sum(coalesce(i.paid_amount, 0))::numeric AS paid
      FROM public.implant_cases i JOIN page p ON p.id = i.patient_id
      WHERE i.clinic_id = v_clinic GROUP BY i.patient_id
    )
    SELECT p.id, p.clinic_id, p.first_name::text, p.last_name::text,
      p.file_number::text, p.is_active, coalesce(t.cost, 0::numeric),
      coalesce(i.cost, 0::numeric), coalesce(i.paid, 0::numeric)
    FROM page p LEFT JOIN treatments t ON t.patient_id = p.id
    LEFT JOIN implants i ON i.patient_id = p.id ORDER BY p.id;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_patient_directory(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.billing_patient_directory(uuid, integer) TO authenticated;
COMMENT ON FUNCTION public.billing_patient_directory(uuid, integer) IS
  'Tenant-scoped financial identity and existing clinic-ledger cost basis; excludes clinical history/contact/insurance data. Not doctor settlement.';

COMMIT;
