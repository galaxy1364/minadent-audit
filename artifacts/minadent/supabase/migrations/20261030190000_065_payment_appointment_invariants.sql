-- 065: enforce financial and appointment invariants on every API path.
-- Preflight found zero incompatible existing rows. No data is rewritten.
ALTER TABLE public.payments
 ADD CONSTRAINT payments_positive_finite_amount
 CHECK (amount > 0 AND amount NOT IN ('NaN'::numeric, 'Infinity'::numeric)) NOT VALID;
ALTER TABLE public.appointments
 ADD CONSTRAINT appointments_ordered_time
 CHECK (end_time > start_time) NOT VALID;
ALTER TABLE public.payments VALIDATE CONSTRAINT payments_positive_finite_amount;
ALTER TABLE public.appointments VALIDATE CONSTRAINT appointments_ordered_time;
