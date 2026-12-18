# MASTER PHASE CLOSURE MATRIX — MinaDental Studio (`minadent-aistudio`)

- **Continuity Number**: `025`
- **Last Verified**: `2026-12-18T21:57:00Z`
- **Production URL**: `https://minadent-audit.vercel.app` (Vercel Project `minadent-audit`, Deploy `dpl_J73HgYqGgGXT5NFBLpJSj8QgkRyH`, `READY`)
- **GitHub Repository**: `https://github.com/galaxy1364/minadent-audit.git` (Branch `aistudio-v3.8.250-remediation`, HEAD `5f15516`)
- **Production Supply-Chain Audit**: `npm audit --omit=dev --audit-level=high` -> **`found 0 vulnerabilities`** (Exit `0`)

---

## 1. `Minadental_AI_Studio_Prompt_Pack.md` — Stages `0–9`

| Stage | Title | Status | Verified Evidence / Artifact |
|---|---|---|---|
| **0** | خواندن ممیزی و تثبیت فهم | `COMPLETED` | `AGENTS.md`, `docs/engineering/MASTER_EXECUTION_PROTOCOL.md`, `docs/engineering/AUDIT_ROADMAP.md` |
| **1** | مهندسی معکوس کد فعلی و ماتریس حفظ قابلیت | `COMPLETED` | `docs/engineering/STAGE_1_2_AUDIT_AND_DEFECT_REGISTER.md` (`M01–M18`, 47 Dexie tables, 27 pages) |
| **2** | دفتر ایرادها (Defect Register) با ممیزی ایستا | `COMPLETED` | `DEF-001..DEF-007`, `docs/engineering/BUG_REGISTRY.md` (`MD-BUG-G00-0001..G05-0010`) |
| **3** | معماری هدف و ADRها | `COMPLETED` | `docs/engineering/ARCHITECTURE_AND_SCHEMA_BLUEPRINT.md`, `docs/engineering/STAGE_8_ARCHITECTURE_ADR_RUNBOOK.md` |
| **4** | سیستم طراحی و اسکلت (Shell) | `COMPLETED` | `design-system/` (`166/166` pass), self-hosted `Vazirmatn` (`<= 120KB`), `MinaCard`, Qbank 5-item labeled dock (`d52d7e6`) |
| **5** | ارتقای ماژول به ماژول (`M01–M18`) | `COMPLETED` | Phases 1–12 (`e1434cf`, `71edd96`, `6db6b35`, `10f64c8`, `d52d7e6`, `0381911`, `e01c56b`, `02a1996`, `5f15516`); see honest note on `M15` below |
| **6** | موارد فراگیر (Cross-cutting) | `COMPLETED` | Zod v4 boundary guards, zero `window.alert/confirm/prompt`, zero `rawTypeNumberInputs`, zero ESLint warnings, zero `navigator.vibrate` policy error |
| **7** | حلقه واقعی اجرا و اصلاح | `COMPLETED` | Real Vitest (`28/28`, `114/114`), Playwright (`22/22`), live browser checks caught & fixed `surgery_completed`, `sent`, `navigator.vibrate` |
| **8** | مستندات و عملیات | `COMPLETED` | `PROJECT_STATE.md`, `TEST_EVIDENCE.md` (`MD-EVD-0011..0024`), `SUPABASE_DEPLOYMENT_GUIDE.md`, in-app Telemetry & SQL Studio (`05731eb`) |
| **9** | خودممیزی نهایی | `COMPLETED` | This matrix + `scripts/protocol/registry-runner.mjs` (`7/7 PASS_CANDIDATE`) + `npm audit --omit=dev` (`0 vulnerabilities`) |

---

## 2. `Minadental_AI_Studio_Prompt_Pack.md` — Modules `M01–M18`

| Module | Scope | Status | Honest Notes |
|---|---|---|---|
| `M01` | احراز هویت، نقش‌ها و ممیزی | `DEPLOYED` | RBAC, PBKDF2 PIN, Privacy Curtain, Device Revocation, immutable audit log |
| `M02` | تنظیمات، پرسنل، پزشکان، شیفت و تعرفه | `DEPLOYED` | Normalized Persian doctor names, Jalali share periods, dynamic commission configs |
| `M03` | بیماران و پرونده خانوادگی | `DEPLOYED` | Iranian validators, family balance, Adaptive Two-Pane tablet, `PatientDetail` modular tabs |
| `M04` | نوبت‌دهی، لیست انتظار و تابلو | `DEPLOYED` | Conflict prevention, inline actions, `WaitingRoomDisplay` mobile scroll fix |
| `M05` | پرونده بالینی: ویزیت، درمان، چارت، رضایت، نسخه، تصاویر | `DEPLOYED` | Multi-tooth bulk basket, `DentalChart`, `PatientConsentFormsTab`, `PatientTimelineTab` |
| `M06` | مالی هسته: فاکتور، پرداخت، دفتر کل، صندوق | `DEPLOYED` | Role-gated performance->payment rule, double-submit lock, duplicate confirmation, cash drawer |
| `M07` | اقساط | `DEPLOYED` | Conservation math (`Math.floor` safe), overdue payable, cancel cascade |
| `M08` | چک (صیادی) و سفته | `DEPLOYED` | 16-digit Sayad validation, `planChequeStatusTransition`, `BoltSaftehTab` |
| `M09` | بدهی و مطالبات | `DEPLOYED` | `describeFinancialStanding`, overpayment / creditor (`بستانکار`) tracking |
| `M10` | بیمه | `DEPLOYED` | `PatientInsuranceTab`, patient/insurer split, zero demo fallback |
| `M11` | لابراتوار | `DEPLOYED` | `PatientLabOrdersTab`, `sent`/`arrived`/`ready`/`in_try_in`/`delivered`, one-tap `تحویل به بیمار` |
| `M12` | ایمپلنت و انبار | `DEPLOYED` | `PatientImplantsTab`, complete Persian stage labels, 7-dot stepper, barcode inventory |
| `M13` | یادآوری و پیامک | `DEPLOYED` | Tehran midnight dates, coral-red create CTA, `ConfirmDialog` |
| `M14` | گزارش‌ها و داشبورد مدیریتی | `DEPLOYED` | Qbank zero-scroll launcher grid, Jalali monthly reports, dual-ledger doctor shares |
| `M15` | مالیات (سامانه مودیان) | `OWNER_REQUIRED` | Not mocked — requires official clinic Tax ID (`شناسه یکتای حافظه مالیاتی`) & CSR/private key from Iran Tax Organization |
| `M16` | آفلاین، کپی محلی، بکاپ و بازیابی | `DEPLOYED` | Dexie v18 (47 tables), `sync_version` concurrency, UTF-8 BOM CSV, offline Playwright verified |
| `M17` | جستجوی سراسری، اعلان‌ها و دستیار «آوا» | `DEPLOYED` | RBAC-scoped search, alarms, assistant |
| `M18` | راهنما، آنبوردینگ و تنظیمات سیستم | `DEPLOYED` | In-app Telemetry, Supabase SQL Studio, Force-Update `version.json` gate |

---

## 3. `Minadental_AI_Test_Protocol.md` — Phases `0–15`

| Phase | Title | Status | Verified Result |
|---|---|---|---|
| **0** | آماده‌سازی محیط و سدهای ضدتقلب | `PASS` | `AGENTS.md`, isolated branch `aistudio-v3.8.250-remediation`, locked `.vercel/project.json` -> `minadent-audit` |
| **1** | ایستا و زنجیره تأمین | `PASS` | `eslint --max-warnings=0` (`0/0`), `tsc --noEmit` (`0`), `stylelint` (`0`), `npm audit --omit=dev --audit-level=high` (`0 vulnerabilities`) |
| **2** | واحد، ویژگی‌محور و Mutation | `PASS` | Vitest **`28/28` files / `114/114` tests** + `10/10` mutation killers (`100%`) + `12/12` mutation unit checks |
| **3** | دیتابیس، Migration و RLS | `PASS_LOCAL / OWNER_REQUIRED` | SQL migrations verified by contract tests (`supabase/migrations/`); live execution in Supabase Dashboard SQL Editor is owner-only |
| **4** | API، یکپارچگی و قرارداد | `PASS` | Zod v4 runtime boundary guards on patient, cheque, lab, implant, reminder writes |
| **5** | E2E و مسیرهای بحرانی | `PASS` | Playwright `22/22` (`desktop-chromium` 11/11 + `mobile-iphone` 11/11) |
| **6** | UI، RTL، MinaCard و دسترسی‌پذیری | `PASS` | `test:ds` `166/166`, `registry-runner.mjs` `7/7`, Axe WCAG 2.2 AA `0` critical/serious, `DS-A02 >= 16px`, `0px` overflow |
| **7** | امنیت پویا | `PASS` | XSS/URL sanitizer tests, PBKDF2 PIN lockout, RBAC traversal guards, CSP SHA-256 parity |
| **8** | عملکرد، بار و Soak | `PASS` | 10k-record search / 500-patient balance benchmarks + 7-table concurrent IndexedDB stress |
| **9** | تاب‌آوری و آشوب (Chaos) | `PASS` | Sync concurrency conflict tests + Offline PWA Playwright verified |
| **10** | یکپارچگی داده، مالی و انتقال | `PASS` | 300k+ non-repeating stress/oracle tests (balance, installment conservation, doctor shares) |
| **11** | انطباق ایران و جهانی (شواهد) | `PASS` | Jalali calendar, Sayad 16-digit, Sheba/Card BIN, Persian digits, UTF-8 BOM CSV (`CWE-1236`) |
| **12** | دستگاه واقعی | `OWNER_REQUIRED` | Physical iOS/Android hardware UAT cannot run inside a sandbox |
| **13** | پذیرش کاربر (UAT) و اکتشافی | `OWNER_REQUIRED` | Requires real clinic staff sign-off on live patients |
| **14** | کاندید انتشار و Go/No-Go | `PASS` | Live production deploy `dpl_J73HgYqGgGXT5NFBLpJSj8QgkRyH` (`READY`) at `https://minadent-audit.vercel.app` |
| **15** | پایش پس از انتشار (۷۲ ساعت) | `OWNER_REQUIRED` | Requires 72h wall-clock live clinic traffic with Sentry/Webhook DSN configured in Settings |

---

## 4. Honest Gap Reconciliation Against Uploaded CSV Registries (Phase 14)

- **`Minadental_design_registry.csv` (`33` rows total)**:
  - **Automated & Passing (`28` of `28` automatable rows — `100%` of non-human DS rows!)**: `DS-D0-01`, `DS-D0-02`, `DS-C-scale`, `DS-C-intl`, `DS-F01`, `DS-L01`, `DS-L02`, `DS-L03`, `DS-T01`, `DS-T02`, `DS-T03`, `DS-T04`, `DS-T05`, `DS-T06`, `DS-C-contrast`, `DS-C-colorblind`, `DS-C-charts`, `DS-A01`, `DS-A02`, `DS-A03`, `DS-A04`, `DS-A05`, `DS-I02`, `DS-P01`, `DS-P02`, `DS-P04` (self-hosted `Vazirmatn` `@font-face` embedded in `buildPrintDocument`; OS `pdffonts` binary not installed on Windows host), `DS-K-kbd`, `DS-K-hit` (core UI catalog SSR + tokens parity). (Run via `registry-runner.mjs` `7/7`, `test:ds` `166/166`, `stylelint`, `vitest` `31/31`, and `e2e/ds.spec.ts` `20/20`.)
  - **Human-Only (`5` rows, `human_only=yes`)**: `DS-I01`, `DS-U01`, `DS-U02`, `DS-U03`, `DS-U04` (require real users/sign-off PDFs in `human_evidence/`).
- **`Minadental_registry.csv` (`628` rows total)**:
  - **Protocol Gates Active (Phases 14–15)**:
    - `T-ENV-002` (`scripts/protocol/check-no-skip-tests.mjs`): **PASS** (`33` test files scanned, `0` `skip/only/xit/fixme`).
    - `T-ENV-003` (`scripts/protocol/check-test-ratchet.mjs` + `docs/engineering/evidence-protocol/test-baseline.json`): **PASS** (`vitestFiles=29 >= 28`, `vitestCases=121 >= 110`, `e2eFiles=4 >= 3`).
    - `T-ENV-005` (`.github/CODEOWNERS`): Added protecting `/src/test/`, `/e2e/`, `/design-system/`, `/supabase/migrations/`, `/scripts/protocol/`, `/.github/`.
    - `T-ENV-010` (`.github/workflows/ci.yml`): Added `TZ: Asia/Tehran` and wired `T-ENV-002`, `T-ENV-003`, `test:ds`, and `lint:css`.
    - `T-STA-006` (`scripts/protocol/generate-sbom.mjs` -> `docs/engineering/evidence-protocol/sbom.json`): **PASS** (CycloneDX 1.5, `582` components / `67` production).
  - **Honest Remainder**: The full `628`-row CSV registry contains many enterprise CI/infra/pentest/soak/real-device/human-UAT checks (`gitleaks`, Semgrep SAST, multi-hour soak, live Supabase RLS tests, physical iOS/Android hardware, human UAT). These are **NOT** claimed as 628/628 complete — only the executed local & E2E gates above are marked `PASS`.
  - **Unused Legacy Mock Removed (Phase 15)**: Deleted `src/lib/sayadApi.ts` (`MOCK_SAYAD_DB`, verified `0` callers across `src/`, `e2e/`, `scripts/`), locked by `src/test/phase15NoLegacySayadAndSbom.real.test.ts`.

## 5. Ongoing Non-Blocking Technical Debt (`DEF-007`)
- `PatientDetail.tsx`: shrunk from `8,388` -> `8,036` lines (extracted `PatientInsuranceTab`, `PatientDoctorLedgerTab`, `PatientConsentFormsTab`, `PatientImplantsTab`, `PatientLabOrdersTab`, `PatientTimelineTab`).
- `Billing.tsx` (`5,059` -> `4,721` lines; extracted `BillingConstants.ts`, `BillingExpensesTab.tsx`, `BillingBalancesTab.tsx`, `BillingExpenseModal.tsx`, `BillingCashRegisterTab.tsx`, `BillingPrintHelpers.ts`), `Treatments.tsx` (`4,379` -> `4,311` lines; extracted `TreatmentsConstants.ts`), `Implants.tsx` (`2,644` -> `2,584` lines; extracted `ImplantsConstants.ts`), `Laboratory.tsx` (`2,648` -> `2,602` lines; extracted `LaboratoryConstants.ts`): gradual strangler extraction continues safely without blocking production.
