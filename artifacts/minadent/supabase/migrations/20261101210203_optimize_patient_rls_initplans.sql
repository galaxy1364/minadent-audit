-- The 50k local fixture reproduced >5s denied reads and >6s owner pulls.
-- Tenant/permission helpers depend only on the request identity, not a row.
-- Cache their results once per statement without widening access or grants.
BEGIN;

ALTER POLICY clinic_authenticated_rbac ON public.patients
  USING (
    clinic_id = (SELECT public.app_clinic_id())
    AND (SELECT public.has_module_permission('/patients'::text))
  );

-- Cold imports commonly share updated_at. Include the id tie-breaker used
-- by sync.ts keyset pagination, so every page need not sort the whole clinic.
CREATE INDEX IF NOT EXISTS patients_clinic_updated_id_idx
  ON public.patients (clinic_id, updated_at, id);

COMMIT;
