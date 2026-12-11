# PROJECT STATE — MinaDental Studio (`minadent-aistudio`)

- **Continuity Number**: `002`
- **Last Updated**: `2026-12-11T13:50:47Z`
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
- **Verified Automated Suite**: `npm test` (`vitest run`) -> `8/8 PASS` (`src/test/doctorShare.real.test.ts` 6/6 + `src/test/treatmentsAndBilling.real.test.ts` 2/2), `npm run build` (`tsc --noEmit && vite build`) -> `PASS`, `npm run lint` (`eslint .`) -> `0 errors`.
- **Next Exact Action**: Run real headless Playwright mobile/desktop E2E walkthrough against live dev server (`390x844` and `1280x800`) to capture verified screenshot parity if requested, and verify on physical mobile hardware.
