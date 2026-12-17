# Architecture, RBAC Matrix, Schema Blueprint & Zero-Trust Threat Model

**Project**: MinaDental Studio (`minadent-aistudio`)  
**Version**: `3.8.250`  
**Platform**: Offline-First Progressive Web App (React 18 + TypeScript + Vite + Dexie IndexedDB + Supabase PostgreSQL / RLS)

---

## 1. Pre-Code Domain Analysis & RBAC Access Matrix

Authoritative code sources:
- Client route & settings authorization: [`src/lib/permissions.ts`](../../src/lib/permissions.ts)
- Server-side RLS validator & SQL DDL: [`src/lib/supabaseRlsValidator.ts`](../../src/lib/supabaseRlsValidator.ts) & [`supabase/migrations/202612130001_clinic_rls_policies.sql`](../../supabase/migrations/202612130001_clinic_rls_policies.sql)

| Role | Core Modules | Financial & Payroll Boundaries | Destructive / Governance Controls |
| :--- | :--- | :--- | :--- |
| `owner` (مدیر کلینیک) | All 22 routes + `personal-finance` | Full access to payments, cheques, expenses, doctor shares | Can manage staff/roles, restore encrypted backups, manage AppLock, device sessions, & feature flags |
| `manager` (مدیر) | All clinic routes except `/personal-finance` | Full clinic financial ops except owner personal ledger | Can manage clinic workflows; `audit_log` remains append-only (UPDATE/DELETE blocked) |
| `accountant` (حسابدار) | Dashboard, Patients, Billing, DoctorShares, Insurance, Reports, Inventory, PersonalFinance, Archive, Reminders, Settings (`backup`/`errors`/`audit`) | Full access to clinic receipts, cheques, installments, expenses, shares | Cannot open clinical treatment charting or alter clinical audit trail |
| `doctor` (پزشک) | Dashboard, Patients, Appointments, Treatments, Prescriptions, Radiology, Implants, Laboratory, WaitingList, Reports, DoctorShares, Calendar, Reminders | Views own commission & treatment attribution; denied global clinic `expenses` & other doctors' payroll by Postgres RLS | Cannot access clinic cash register closing or global profit/loss ledger |
| `receptionist` (پذیرش / منشی) | Dashboard, Patients, Appointments, Treatments (reception view), Billing, Laboratory, Implants, WaitingList, Insurance, Archive (view), Calendar, SMS, Reminders | Can issue receipts, record cheques & installments; denied global clinic P&L, `expenses`, and doctor commission rates by Postgres RLS | Cannot delete financial records or view owner audit logs |
| `assistant` / `hygienist` / `lab_technician` | Scoped clinical / lab queues + Dashboard & Reminders | No clinic billing, cash drawer, or expense access | Zero admin / backup / RBAC privileges |
| `anonymous` | Public booking (`/book`) only | Zero access (HTTP 401/403 enforced by `anon_access_denied` & Postgres RLS) | Zero access |

---

## 2. Schema Blueprint & Relational Contracts

Authoritative schemas:
- Local Encrypted/Offline IndexedDB (`MinadentDB`): [`src/lib/db.ts`](../../src/lib/db.ts)
- Shared Domain Interfaces: [`src/types/index.ts`](../../src/types/index.ts)
- Postgres RLS + ACID RPC Migrations: [`supabase/migrations/`](../../supabase/migrations/)

### Core Entities & Ownership Invariants
1. **Multi-Tenant Root (`clinic_id`, `sync_version`, `created_at`, `updated_at`)**:
   - Every table carries `clinic_id` and monotonic `sync_version` (`>= 0`, `DEFAULT 1`).
   - Concurrent offline writes assert `WHERE sync_version = base_sync_version` (`src/lib/sync.ts`) and queue coalescing locks `inFlightQueueIds`.
2. **Clinical Graph**:
   - `patients (id, clinic_id, file_number, national_id, phone, family_head_id)` — referenced by `appointments`, `encounters`, `treatments`, `payments`, `cheques`, `payment_plans`, `implant_cases`, `lab_orders`, `prescriptions`, `consent_forms`, `manual_reminders`.
   - **Soft Delete / Archive Policy**: Patients, financial payments, cheques, and invoices use `is_active = false` / `status = 'cancelled' | 'voided'` rather than hard row deletion.
3. **Financial Integrity & Terminal State Locks**:
   - `cheques`: Transitions enforced identically on client (`chequeValidation.ts`) and Postgres RPC (`update_cheque_status_atomic`) — e.g. `cancelled -> cleared` is strictly rejected (`ERRCODE 22023`).
   - `appointments`: Terminal states (`completed`, `cancelled`, `no_show`) prevent accidental mutation into active operatory chairs without explicit audit logging.
   - `audit_log`: Enforced append-only on Postgres via trigger `trg_prevent_audit_log_mutation` (`BEFORE UPDATE OR DELETE`).

---

## 3. Zero-Trust Threat Model & Security Controls

| Threat Vector | Mitigation Implemented | Verification Layer |
| :--- | :--- | :--- |
| Anonymous / Unauthenticated access | `REQUIRE_LOGIN = true`; RLS returns `401` on null `auth.uid()`; offline sign-in refused when `navigator.onLine === true` | Vitest `securitySyncRbac`, SQL contract tests |
| Cross-Tenant data leakage | Hard stop when `ctx.clinicId !== req.targetClinicId` + `FORCE ROW LEVEL SECURITY` on all 18 tables | SQL RLS policies + `supabaseRlsValidator.ts` |
| Prototype pollution / Path traversal in RBAC | `permissions.ts` rejects `..` segments, strips query strings, guards `__proto__`/`constructor` | Vitest `ultraRbacSyncChaos` |
| XSS / SVG / Breakout injection | Iterative sanitizer (`securitySanitizer.ts`) + `<\/style>` escape + strict CSP headers in `vercel.json` | Vitest `ultraRbacSyncChaos` (`50+` polyglot vectors) |
| CSV Excel Formula Injection (CWE-1236) | Centralized `sanitizeCsvCell` prefix-quoting (`=`, `+`, `-`, `@`, `\t`, `\r`) + UTF-8 BOM `\uFEFF` (`src/lib/csvExport.ts`) | Vitest `worldClassEngineering` |
| Device theft / Shoulder-surfing in clinic | **PBKDF2-SHA256** (`100,000` iter + random salt) PIN lock (`appLock.ts`), WebAuthn Biometric, 30s+ Idle/Background auto-lock + Privacy Blur Curtain (`Layout.tsx`), Paging/Counter PII masking (`privacyMask.ts`), Active Device Session revocation (`deviceSessions.ts`) | Vitest `worldClassEngineering` + Settings UI |
| Concurrent balance race conditions | Server-side Postgres `FOR UPDATE` RPCs (`record_payment_atomic`, `update_cheque_status_atomic`, `record_bulk_treatments_atomic`) | Vitest `supabaseSqlRlsContract` |
| PII leak in error logs | Automatic redaction (`scrubPii`) of National IDs, `09xx` phones, emails, Bearer/JWT before local storage or Sentry Envelope export | Vitest `observabilityTelemetry` |

---

## 4. Web / PWA Release Identity vs Native Hardware Capabilities

Because MinaDental Studio executes as a Web / Installable PWA (`https://minadent-audit.vercel.app`) rather than a compiled Kotlin Android APK:
- **PWA Identity**: `public/manifest.json` (`id: "/"`, `dir: "rtl"`, `lang: "fa"`, Adaptive/Maskable PNG icons `192/512/180`), `public/version.json` + `src/lib/updateCheck.ts` (`minSupportedVersion` force-update gate & feature flags).
- **Web Cryptographic & Transport Security**: Strict HTTPS + HSTS + `Content-Security-Policy` + `X-Frame-Options: DENY` (`vercel.json`), WebCrypto `AES-256-GCM` / `PBKDF2-SHA256` encrypted backups (`encryptedBackup.ts`), WebAuthn platform biometrics.
- **Explicit Web-Platform Boundary**: Native Android-only APIs (`FLAG_SECURE` OS-level hardware screenshot block, Android Keystore `StrongBox`, Google Play Integrity API, APK SHA-256 signing keystore, Robolectric JVM runner) do not exist in browser runtimes; their exact web-platform equivalents here are the **Visibility Privacy Blur Curtain**, **WebCrypto PBKDF2/AES-GCM**, **CSP + SRI headers**, and **Playwright Chromium Desktop + Mobile (`390×844`) + Tablet (`1024×768`) E2E**.
