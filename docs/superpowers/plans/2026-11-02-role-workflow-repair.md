# Repair role-specific operational workflows

Binding sources: CLINIC-RULES.md and comprehensive release policy. Bulk fixtures remain local, no provider messages, no production migrations, no widening clinical-record access to satisfy a form test.

- [x] Reproduce actual accountant login and new-payment selection without stubs: MD-FIN-ROLE-PATIENT-001 failed with zero selectable patients; no write performed.
- [x] Define minimal financial identity/cost DTO and tenant/permission-scoped server lookup, without clinical/contact data or full-record grants. Preserve an already-selected historical identity.
- [x] Capture RED/GREEN tests and actual anonymous, disabled, non-finance, cross-clinic and direct-clinical-access denials; bound pages/options and search all 50,000 identities.
- [x] Apply only the named local migration and typed client/component integration; add explicitly scoped financial reference validation, nested installment validation and empty-ledger readiness without a new time cursor.
- [x] Repeat actual accountant search/select, submit a synthetic receipt, independently read back exact stored data, reload, preserve an open form on background refresh and confirm zero clinical rows in the accountant cache. Two successful iterations retained two labeled synthetic receipts; historical volume counts remain evidence of the earlier fixture state.
- [x] Match the selected patient's before/after receivable against independent SQL; preserve unchanged doctor-work formula and existing monetary-rate tests. New monthly doctor settlement acceptance is not claimed.
- [ ] Complete UI invalid-input/double-submit/disconnect recovery and every installment/cheque/implant lifecycle; current nested installment evidence is unit/API-layer validation, not a completed role UI lifecycle.
- [x] Review and record hashes/fingerprints plus canonical denial; comprehensive controls remain mandatory and unchanged.

Next workflows: laboratory creation, implant lifecycle, installments, payment/guarantee cheques, and independent monthly doctor settlement. Each needs positive and negative actual-role evidence, not just page navigation.
