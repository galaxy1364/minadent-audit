# MinaDental Studio — Supabase Staging & RLS Verification Guide

This guide documents how to apply the SQL migrations under `supabase/migrations/` to an isolated **Staging** Supabase project (never run destructive tests against production data) and verify multi-tenant Row-Level Security (RLS) + ACID RPCs directly inside PostgreSQL.

## 1. Prerequisites
- Install Supabase CLI (`npm i -g supabase` or official binary).
- Create a dedicated **Staging** Supabase project (`minadent-staging`).
- Ensure your schema tables (`patients`, `doctors`, `staff`, `treatments`, `payments`, `cheques`, `implant_cases`, `audit_log`, etc.) exist in `public`.

## 2. Apply Migrations to Staging
```bash
supabase link --project-ref <STAGING_PROJECT_REF>
supabase db push
```

The migrations apply cleanly in order:
1. `202612130001_clinic_rls_policies.sql`: Enables & forces RLS on 18 clinic tables, installs `current_clinic_id()` / `current_clinic_role()` (`SECURITY DEFINER`, `SET search_path = public`), enforces secretary/doctor/admin isolation matching `src/lib/supabaseRlsValidator.ts`, and adds an append-only `BEFORE UPDATE OR DELETE` trigger on `public.audit_log`.
2. `202612130002_atomic_financial_rpcs.sql`: Installs `record_payment_atomic`, `update_cheque_status_atomic`, and `record_bulk_treatments_atomic` with `FOR UPDATE` row locks, positive/non-negative financial validation, and `cancelled -> cleared` cheque blocking.

## 3. Verify Real Postgres RLS & Immutability in Staging SQL Editor
Run inside a transaction that rolls back after asserting:

```sql
BEGIN;

-- A. Verify secretary role is denied read access to clinic expenses
SET LOCAL role = authenticated;
SELECT set_config('request.jwt.claims', json_build_object(
  'sub', gen_random_uuid()::text,
  'app_metadata', json_build_object('clinic_id', 'clinic-a', 'role', 'secretary')
)::text, true);

SELECT count(*) FROM public.expenses; -- Should return 0 rows due to RLS policy

-- B. Verify audit_log UPDATE/DELETE raises ERRCODE 42501
-- DELETE FROM public.audit_log WHERE clinic_id = 'clinic-a'; -- Must FAIL with immutable exception

ROLLBACK;
```
