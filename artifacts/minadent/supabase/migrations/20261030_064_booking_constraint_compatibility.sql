-- The legacy check called a staff-only identity helper from an anonymous form.
-- Tenant authorization is now enforced by the public-booking whitelist trigger
-- for anon and by the scoped module RLS policy for authenticated staff.
BEGIN;
ALTER TABLE public.online_booking_requests DROP CONSTRAINT IF EXISTS obr_clinic;
ALTER TABLE public.online_booking_requests DROP CONSTRAINT IF EXISTS obr_phone_format;
ALTER TABLE public.online_booking_requests ADD CONSTRAINT obr_phone_format
  CHECK(phone ~ '^(09[0-9]{9}|[+]989[0-9]{9}|00989[0-9]{9})$');
COMMIT;
