# Enterprise remediation implementation plan — 2026-10-30

Scope: existing Minadent-Audit only. User approved implementing all gap-report actions and publishing verified updates. Preserve unrelated user changes. Never claim zero bugs or certification. Production tests use marked synthetic records and rollback; actual patient records and external delivery require explicit source/authorization.

1. Clinical truthfulness: reproduce uncalibrated radiology measurement and invalid FHIR export with failing tests. Correct measurement units/claims; provide standards-shaped export or explicitly scoped internal export. Unsupported hardware must never report real capture.
2. Booking/distribution: remove invented clinic contact/location; load configured real values, withhold unavailable values. Withhold incompatible native binaries. Manual signing workflow must never generate replacement keys.
3. Operational workflow: transactional real-server probes for appointments/patients/encounters/treatments/implant/lab/reminders/payments/checks/installments/guarantees; inspect actual schema and models, rollback all writes, assert status transitions and references. Extend meaningful API/browser tests for failures uncovered.
4. Visual and accessibility: existing page/dialog scan, mobile and desktop screenshots, manual inspection of core flow, keyboard and reflow. Add real browser engines when supported; report exact engines/devices.
5. Reliability: recover backup in isolated test storage, exercise multi-client conflicts and interruption; realistic DB/API load in bounded non-disruptive scope. No production stress saturation.
6. Release: full types/lint/unit/build/browser gates; exact version synchronization, review diff, commit scoped files, GitHub checks, production deployment and actual URL smoke. Android original identity/key and Apple credentials/hardware gate native release, not web fixes.

Each step: inspect -> failing reproduction -> minimal fix -> targeted verification -> evidence. Track status and blockers in audit-output/enterprise-validation/PROGRESS-FA.md. Latest prior release 3.8.11; next verified web release 3.8.12.
