# Stage 1 & Stage 2 Engineering Audit, Feature Preservation Matrix & Defect Register

- **Target Project**: MinaDental Studio (`minadent-aistudio`, `v3.8.250`)
- **Production URL**: `https://minadent-audit.vercel.app` (`minadent-audit` ONLY)
- **Baseline Audited Commit**: `cde31a8` (Branch `aistudio-v3.8.250-remediation`)
- **Governance Protocols Followed**: `MD-ENG-MASTER-019` (`AGENTS.md`), `Minadental_AI_Studio_Prompt_Pack` (Stages `0–9`), `Minadental_AI_Test_Protocol` (`0–19` / `DS D0–D8`)

---

## Stage 1 — Reverse Engineering & Feature Preservation Matrix (`Q2` Lock)

### A) Application Metrics & Module Routes
- **Codebase Inventory**: `339` source files (`137,778` total lines in `src/`), `27` page views (`src/pages/`), `25` active routes in `src/components/Layout.tsx`.
- **Dexie IndexedDB Schema (`src/lib/db.ts`)**: Version `v1` -> `v18`, `47` total local tables (`43` Supabase-synced domain tables + `sync_queue`, `sync_meta`, `audit_log`, `backup_snapshots`).
- **Monetary Model (`Toman` Legacy Preservation)**: All clinical treatment fees, implant surgery/prosthesis costs, lab fees, cash/POS payments, cheques (`cheques`), promissory notes (`BoltSaftehTab`), and installments (`payment_plans` / `installments`) store exact Toman integer values (`Math.round`), protected by Zod v4 schemas (`src/lib/schemas.ts`) and independent oracle checks.

### B) Feature Preservation Matrix (All Modules Verified Active — Zero Features Dropped)
| Module ID | Domain Module | Primary Route / Source | Preservation Status |
|---|---|---|---|
| `M01` | Auth, RBAC & Audit Log | `/settings`, `permissions.ts`, `auditLogger.ts`, `deviceSessions.ts`, `appLock.ts` | Preserved + Hardened (`PBKDF2` PIN + Privacy Curtain + Device Revocation) |
| `M02` | Staff, Doctors, Units & Procedures | `/staff`, `/settings`, `doctorName.ts`, `doctorShare.ts` | Preserved + Hardened |
| `M03` | Patients & Family Billing | `/patients`, `/patients/:id`, `MinaCard.tsx`, `familyBilling.ts` | Preserved + Standardized `MinaCard` (`S0.5`) |
| `M04` | Appointments, Calendar & Waitlist | `/appointments`, `/calendar`, `/waiting-list`, `/book`, `/waiting-room` | Preserved + Zod schema |
| `M05` | Clinical Chart, Bulks, Consent & Rx | `/patients/:id`, `/treatments`, `/prescriptions`, `bulkTreatment.ts` | Preserved + Multi-tooth basket verified |
| `M06` | Finance Core, Ledger & Cash Register | `/billing`, `finance.ts`, `unifiedPayment.ts`, `posTerminal.ts`, `BillingCashRegisterTab.tsx` | Preserved + 100k-state Oracle verified |
| `M07` | Installments | `/billing`, `/patients/:id`, `installments.ts` | Preserved + 60k-combination conservation verified |
| `M08` | Sayad Cheques & Endorsements + Safteh | `/billing`, `/patients/:id`, `chequeValidation.ts`, `BoltSaftehTab.tsx` | Preserved + CSPRNG IDs + State guard verified |
| `M09` | Patient Debt & Clinic Creditor Tracking | `finance.ts`, `PatientFinanceOverview.tsx` | Preserved + Overpayment / Creditor logic verified |
| `M10` | Insurance Policies & Claims | `/insurance`, `insurance.ts`, `PatientInsuranceTab.tsx` | Preserved |
| `M11` | Dental Laboratory & Shelf Tracking | `/laboratory`, `labShelf.ts`, `LabOrderNestedDetailDrawer.tsx` | Preserved + Readiness & urgency verified |
| `M12` | Implants & Inventory (Barcode) | `/implants`, `/inventory`, `implants.ts`, `BarcodeScanner.tsx` | Preserved |
| `M13` | Reminders & SMS Campaigns | `/reminders`, `/sms`, `remindersAggregator.ts`, `smsGateway.ts` | Preserved + `ConfirmDialog` + CSPRNG IDs |
| `M14` | Reports & Doctor Shares | `/reports`, `/doctor-shares`, `doctorShareLedgerEngine.ts` | Preserved + 25k share oracle verified |
| `M15–M18` | Personal Finance, Offline Sync, Backup & PWA | `/personal-finance`, `sync.ts`, `autoBackup.ts`, `updateCheck.ts`, `sw.js` | Preserved + Local fonts zero external CDN |

---

## Stage 2 — Static Defect Register (`DEF-001` .. `DEF-007`) & Resolution Status

| ID | Category | Severity | Module / Evidence (`file:line`) | Remediation Applied |
|---|---|---|---|---|
| `DEF-001` | H / Fonts | `S1` | `index.html:24-27` (external `cdn.jsdelivr.net` request; missing local fonts & `fonts/LICENSE`) | Self-hosted `Vazirmatn` (`arabic` + `latin` woff2 = `80.8 KB <= 120 KB`) in `public/fonts/`, added `fonts/LICENSE`, preloaded in `index.html`, removed external CDN script (`DS-D0-01`, `DS-D0-02`, `DS-F01`). |
| `DEF-002` | G / Tokens | `S2` | Missing `design-system/` & `stylelint`; duplicate `--glass-card-bg` in `deep-teal-glass.css:19-20`; physical `pl-safe/pr-safe/px-safe/.tab-bar` in `src/index.css:808-873` | Integrated `design-system/` (`tokens.json -> tokens.css`, `5` DS unit suites `166/166`), added `src/styles/fonts.css` & `src/styles/ds-components.css` passing `stylelint` (`0` errors), converted physical props in `src/index.css` to logical properties, fixed duplicate CSS var. |
| `DEF-003` | H / Mobile | `S2` | `7` usages of Tailwind `min-h-screen` (`100vh`) in `App.tsx:59` & `Layout.tsx:2105..2438`; missing standardized `MinaCard` (`S0.5`) | Replaced `min-h-screen` with `min-h-[100dvh]`, implemented `src/components/MinaCard.tsx` (`9` fixed slots, `>= 48px` action, `data-testid="mina-card"`), integrated cleanly into `PatientDetail.tsx`, synced `dataset.theme` across dark toggles. |
| `DEF-004` | I / UX | `S2` | `8` native `window.confirm()` calls (`SMS.tsx:1207`, `Settings.tsx:2877,3002,3541,3809,4029,4296,4309`) | Created `src/components/ConfirmDialog.tsx` (`ConfirmDialogHost` + `requestConfirm`, RTL `alertdialog`, Escape + `48px` touch targets) and replaced all `8` `window.confirm` calls. |
| `DEF-005` | B / Security | `S2` | Non-cryptographic `Math.random()` in `api.ts:164`, `BoltSaftehTab.tsx:94`, `PublicBooking.tsx:91`, `bulkTreatment.ts:139`, `DentifyProSelfBookingModal.tsx:178`, `deviceSessions.ts:42`, `errorLog.ts:92,245`, `icsReminder.ts:15`, `smsGateway.ts:98` | Created `src/lib/secureId.ts` (`crypto.randomUUID` / `crypto.getRandomValues`) and replaced all ID/token/tracking generators. |
| `DEF-006` | D / Schema | `S2` | No runtime Zod contract schemas shared across clinical/financial payloads | Added `zod` v4 (`src/lib/schemas.ts`) enforcing strict integer money, FDI teeth, National ID, Mobile, Sheba, Sayad 16-digit, and appointment interval constraints. |
| `DEF-007` | J / Code Size | `S3` | Monolith pages (`PatientDetail.tsx` >7.8k lines, `Billing.tsx` >4.8k lines) and `216` `any` annotations | Strangler modular extraction initiated (`ConfirmDialog.tsx`, `MinaCard.tsx`, `schemas.ts`, `secureId.ts`); remaining full Feature-Sliced folder relocation tracked cleanly as gradual non-breaking ADR work. |
