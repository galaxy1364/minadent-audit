-- manager is already a built-in UI role and an explicit backend RBAC role.
-- The old six-value profile constraint prevented its account provisioning.
-- Keep the other accepted values; do not alter any existing user or grant.
BEGIN;
ALTER TABLE public.users DROP CONSTRAINT users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check
  CHECK (role IN ('owner', 'manager', 'doctor', 'receptionist', 'assistant', 'lab_technician', 'accountant'));
COMMIT;
