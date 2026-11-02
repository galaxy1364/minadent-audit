# Isolated local acceptance fixture

This schema-only snapshot was extracted read-only on 2026-11-01. It contains 52 public tables, their constraints/indexes/policies, and required private functions. It contains no clinic records. The external-provider HTTP function is deliberately excluded. It is a test fixture, not a production migration or a complete independent backup.

With the existing local Docker project `minadent` running and both its public schema and Auth users empty, run from the repository root:

```
node artifacts/minadent/scripts/init-local-acceptance.mjs
```

The initializer verifies the Docker project and refuses existing tables/accounts. It never resets them. The SQL also requires an explicit local-session setting. These are mistake-prevention guards, not administrative security boundaries. Do not apply this fixture to a hosted database.

Apply separately reviewed named migrations deliberately; the local test used private Realtime policy migration `20261029_055_private_realtime_invalidations.sql` and publication correction `20261101_066_complete_clinical_realtime_publication.sql`. Do not replay the historical migration directory, which includes seed data and superseded permission changes.

The subsequent real 50k SQL-volume loop also applied `20261101210203_optimize_patient_rls_initplans.sql` and `20261101210320_support_existing_manager_login_role.sql`, locally only. These preserve access checks and add the already supported manager profile value, respectively. See `audit-output/local-volume-2026-11-01/LIVE-VOLUME-FA.md`; neither fixture nor test evidence implies a hosted migration or comprehensive release approval.

The accountant-receipt repair deliberately applied only `20261102053927_billing_patient_directory.sql` to this local project. It exposes tenant-scoped financial identities/cost totals without clinical/contact details or changes to table grants/RLS. See `audit-output/role-workflows-2026-11-02/ROLE-WORKFLOWS-FA.md`. Two successful synthetic UI receipt iterations added two labeled payment rows to the volume clinic (1,002 receipts now); earlier 1,000-row counts describe the earlier fixture state. Do not reset or overwrite records to force the old fixture count.

Create synthetic Auth accounts through the local Auth admin API and keep their passwords outside the repository. Configure role permissions explicitly in the synthetic clinic; an empty configuration intentionally gives non-owner roles no server module access. API/WebSocket tests and UI tests must use localhost without intercepted backend responses. Keep real clinic records and provider destinations out of fixtures/reports.
