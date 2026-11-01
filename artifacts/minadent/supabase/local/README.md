# Isolated local acceptance fixture

This schema-only snapshot was extracted read-only on 2026-11-01. It contains 52 public tables, their constraints/indexes/policies, and required private functions. It contains no clinic records. The external-provider HTTP function is deliberately excluded. It is a test fixture, not a production migration or a complete independent backup.

With the existing local Docker project `minadent` running and both its public schema and Auth users empty, run from the repository root:

```
node artifacts/minadent/scripts/init-local-acceptance.mjs
```

The initializer verifies the Docker project and refuses existing tables/accounts. It never resets them. The SQL also requires an explicit local-session setting. These are mistake-prevention guards, not administrative security boundaries. Do not apply this fixture to a hosted database.

Apply separately reviewed named migrations deliberately; the local test used private Realtime policy migration `20261029_055_private_realtime_invalidations.sql` and publication correction `20261101_066_complete_clinical_realtime_publication.sql`. Do not replay the historical migration directory, which includes seed data and superseded permission changes.

Create synthetic Auth accounts through the local Auth admin API and keep their passwords outside the repository. Configure role permissions explicitly in the synthetic clinic; an empty configuration intentionally gives non-owner roles no server module access. API/WebSocket tests and UI tests must use localhost without intercepted backend responses. Keep real clinic records and provider destinations out of fixtures/reports.
