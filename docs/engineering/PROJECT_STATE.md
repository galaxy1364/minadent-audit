# PROJECT STATE — MinaDental Studio (`minadent-aistudio`)

- **Continuity Number**: `007`
- **Last Updated**: `2026-12-12T10:19:00Z`
- **Version**: `3.8.250`
- **Master Protocol**: `docs/engineering/MASTER_EXECUTION_PROTOCOL.md` (`MD-ENG-MASTER-019`, 1,668 lines locked verbatim)
- **Root Pointer**: `AGENTS.md`
- **Active Verified Changes**:
  - `MD-CHG-G03-0001`: Fixed hardcoded Dr. Mina `50%` override in `doctorShare.ts` & `doctorShareLedgerEngine.ts` so edited `share_percentage` / `share_type` / `fixed_share_amount` apply accurately everywhere (`Staff.tsx`, `DoctorShares.tsx`, `Billing.tsx`).
  - `MD-CHG-G02-0002`: Reconciled unlinked legacy `doctors` rows (`staff_id: null`) by canonical normalized Persian name (`doctorName.ts`, `api.ts`, `Staff.tsx`, `Billing.tsx`), eliminating duplicate doctor creation on edit and restoring missing treatments/lab orders.
  - `MD-CHG-G03-0003`: Fixed `Staff.tsx` share period default to true Persian Jalali month (`۱ آذر`–`۳۰ آذر`), added `ماه جاری شمسی` / `کل سوابق` toggle, hid unrelated staff list clutter on the `سهم‌بندی` tab, and added transparent diagnostics for pending treatments and attributed payments (preserving Dual Ledger isolation).
  - `MD-CHG-G04-0001`: Enabled multi-tooth + multi-procedure basket registration (`buildMultiToothBasketItems`, `ToothArchSelect` `multiSelect`, 3-mode `+` launcher & direct `چنددندانی` header CTA in `Treatments.tsx`) with per-batch/per-item status (`completed` / `in_progress` / `planned`) and proper `doctor_id` propagation into Doctor Share calculation.
  - `MD-CHG-G03-0004`: Added `describeFinancialStanding` & `calcClinicCreditTotal` in `finance.ts`, wired live overpayment/credit notices in `DentifyProPaymentModal.tsx`, added `بستانکاران` filter + credit totals to `Billing.tsx` payments & balances tabs, and replaced mislabeled `تسویه کامل` on `balance < 0` across `Billing.tsx`, `PatientDetail.tsx`, `Treatments.tsx`, `TreatmentNestedDetailDrawer.tsx`, and `ImplantNestedDossierDrawer.tsx`.
  - `MD-CHG-G05-0001`: Unified mobile root typography proportional to the `10.5px` bottom dock, refined active dock lift (`-4px`) & scale (`1.12`), restyled `EnterpriseChipToolbar.tsx` pills to `36px` Bolt-matched frosted pills, fixed Billing mobile date clipping, and added `whitespace-nowrap` to `Staff.tsx` Doctor Share table rows.
- **Verified Automated Suite**: `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> `41/41 PASS` (`11/11` files covering Phases 1–5, fuzz & stress), `npm run typecheck` -> `PASS`, `npm run lint` -> `0 errors`, `npm run build` -> `PASS`, `hoverOnlyOpacity: 0`, `invalidDirLtrClass: 0`, `hardcodedPersonalPii: 0`.
- **Next Exact Action**: All 5 remediation phases are verified (`41/41 PASS`) and live on `https://minadent-audit.vercel.app` (`Deploy #5: dpl_9SX1XW9A96Gs73Z3fqddJ38afwVd`). Ready for physical iPhone/Android acceptance testing on production.
