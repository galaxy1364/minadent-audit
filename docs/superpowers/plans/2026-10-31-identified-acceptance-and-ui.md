# Identified acceptance and UI repair implementation plan

> For agentic workers: execute task by task using executing-plans; review completed changes independently.

Goal: stable evidence-backed case IDs, conservative module readiness scores, a fail-closed next-release decision and first repairs of confirmed shared UI defects.
Architecture: import immutable 3.8.13 unit/browser artifacts into a generated register; keep mandatory unexecuted live/device controls explicit; record source and artifact hashes. Do not equate this register with certification or make a new production release while mandatory acceptance is incomplete.

- [x] Establish stable case IDs and evidence hashes from actual JSON results, retaining skips and engine/run provenance.
- [x] Persist five-dimension evidence-readiness rubric and scores for all app domains; zero for missing evidence does not assert a defect.
- [x] Define phased mandatory controls and tools: functional UI+stored records, independent financial reconciliation, real accounts/RLS, two-device sync/offline, SMS receipts, encrypted restore, local volume/server load, accessibility/devices, release/rollback.
- [x] Test release-decision validation rejects failed/not-run/blocked cases or absent evidence; report missing infrastructure without fabricated approval. This is a repository decision gate, not a claimed Vercel administrative lock.
- [x] RED browser/unit cases for filter semantics and seven explicit search labels.
- [x] GREEN native toggle buttons and named filter group, accessible search names; preserve styling, data and financial rates.
- [x] Re-run scoped browser flows in four engines, relevant unit tests, type checks, lint; retain failure evidence and independent review.
- [x] Save acceptance scores and next actions permanently in versioned files; leave next release blocked until mandatory cases are accepted.

Standards references (test framework, no certification claim): OWASP ASVS 5.0.0 https://asvs.owasp.org/ ; WCAG 2.2 https://www.w3.org/TR/WCAG22/ ; ISO/IEC 25010:2023 https://www.iso.org/standard/78176.html . Full licensed ISO clauses were not supplied; do not assert ISO conformity.

Owner rules: completed own-doctor full agreed fee independent of clinic collections; unchanged rates; bulk data local only; no patient identifiers/private reminder destination in public artifacts; no replacement Android signing identity.

Execution record 2026-11-01: 2073 units/180 files, 16 scoped browser executions, 303 baseline checks, types/lint/format passed. Independent reviewer findings addressed with RED/GREEN cases. All27 comprehensive controls remain incomplete; candidate is not published. See docs/acceptance/PRE-RELEASE-FA.md and audit-output/acceptance-2026-11-01/IDENTIFIED-ACCEPTANCE-FA.md.
