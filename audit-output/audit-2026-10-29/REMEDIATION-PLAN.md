# Audit remediation implementation plan

Goal: resolve A01–A25 with regression tests and a fresh complete verification.
Spec: REPORT-FA.md and findings.json in this directory; user explicitly authorized implementation.
Architecture: deny uncertain authorization; keep patient data behind authenticated tenant-scoped reads; preserve unsent writes; detect concurrent edits rather than guessing; verify restored and signed data honestly.

Constraints: preserve existing user changes and unsent data; no production migrations, SMS, account creation or publication as a side effect of tests; work on codex/audit-remediation-2026-10-29. No automatic commits. Server-only work must be delivered as reviewable migrations/functions with local verification and explicit deployment status.

- [x] Security: A01/A03/A04/A13/A19/A20 — auth, tenant context, restricted waiting room, invitation authorization. Regression test before correction, then auth/permissions tests.
- [x] Sync: A02/A05/A06/A07/A08 — remove patient payloads from peer broadcasts; private tenant channel; guarded queue acknowledgements; complete ordered pagination. Reproduce failures first and run sync/realtime tests.
- [x] Data integrity: A09/A10/A11/A12 — atomic restore, snapshot reconciliation, UTF-8 digests, document/image binding, honest UI and persisted envelope. Run backup/signature and component tests.
- [x] Quality: A14/A15/A16/A17/A18/A21/A22/A23/A24 — safe test command, correct CI, CSP-compatible print, local day rollover, a11y colors/headings, reliable demo seeding, repair test infrastructure and genuine regressions.
- [x] Dependencies: A25 — inspect advisories, patch affected locked versions, run install and audit again.
- [x] Integration: run full typechecks, lint, format, unit tests, build, E2E; inspect every failure; test authorization and data integrity scenarios; update findings with evidence and remaining environment-specific limits.
- [x] Deliver final status mapped to all A01–A25 and upgrade app patch version only after verified changes; do not claim deployed server fixes without deployment evidence.

Verification and deployment status: see REMEDIATION-RESULTS-FA.md and verification-summary.json. All implementation work is local; migrations/functions require target staging validation and deployment.
