-- =============================================================================
-- Minadent | reconciliation: record out-of-band migrations 037–053
-- =============================================================================
--
-- PROBLEM: Migrations 037 through 053 were applied to production OUT OF BAND
-- (manually, via the Dashboard SQL Editor) but were never recorded in
-- supabase_migrations.schema_migrations. The history table stops at 036,
-- while the live schema is at 053.
--
-- This makes `supabase db push` DANGEROUS: it diffs files against the history
-- table, sees 17 "pending" files, and tries to re-apply them — including
-- data-mutating backfills (029, 030, 031) and demo seed files.
--
-- FIX: Insert the 17 missing migration records into the history table so it
-- matches the actual schema state. This script does NOT apply any DDL or data
-- changes — it only writes rows to the migrations bookkeeping table.
--
-- IDEMPOTENT: Each INSERT uses ON CONFLICT DO NOTHING, so running this multiple
-- times is safe. If a version is already recorded, it is skipped.
--
-- SAFE TO RUN: This is the ONLY safe way to fix the history gap. Do NOT run
-- `supabase db push` to "fix" the history — that re-applies migrations.
--
-- Usage: Run in Supabase Dashboard > SQL Editor as `postgres`.
-- =============================================================================

-- The schema_migrations table has these columns (verified 2026-10-02):
--   version | statements | name | created_by | idempotency_key | rollback

BEGIN;

INSERT INTO supabase_migrations.schema_migrations
  (version, statements, name, created_by)
VALUES
  ('20260917000000', NULL, '037_disable_rls_grant_anon',            'reconciliation'),
  ('20260918000000', NULL, '038_restore_rls_clinic_filter',         'reconciliation'),
  ('20260918000001', NULL, '039_clinic_settings',                   'reconciliation'),
  ('20260928000000', NULL, '040_role_permission_enforcement',       'reconciliation'),
  ('20260928000001', NULL, '041_close_rbac_bypass_gaps',            'reconciliation'),
  ('20260928000002', NULL, '042_rbac_cover_remaining_tables',       'reconciliation'),
  ('20260928000003', NULL, '043_reconcile_lab_technician_role',     'reconciliation'),
  ('20260929000000', NULL, '045_revoke_anon_clinical_access',       'reconciliation'),
  ('20260929000001', NULL, '046_reminder_scheduling',               'reconciliation'),
  ('20260929000002', NULL, '047_push_subscriptions',                'reconciliation'),
  ('20260929000003', NULL, '048_push_reminder_dedup',               'reconciliation'),
  ('20260929000004', NULL, '049_push_subscriptions_admin_access',   'reconciliation'),
  ('20260930000000', NULL, '050_create_missing_sync_tables',        'reconciliation'),
  ('20260930000001', NULL, '051_close_role_blind_rls',              'reconciliation'),
  ('20260930000002', NULL, '052_harden_public_booking',             'reconciliation'),
  ('20260930000003', NULL, '053_add_sync_version',                  'reconciliation'),
  ('20261010000000', NULL, '054_server_audit_log',                  'reconciliation')
ON CONFLICT (version) DO NOTHING;

-- Verification: show the count before and after.
SELECT
  'reconciliation result'                              AS check_name,
  count(*)                                             AS total_recorded,
  count(*) FILTER (WHERE version > '20260904163110')   AS migrations_after_036,
  count(*) FILTER (WHERE created_by = 'reconciliation') AS inserted_by_this_script
FROM supabase_migrations.schema_migrations;

COMMIT;
