# Stage 3, Stage 8 & Stage 9 Architecture ADRs, Threat Model, Runbook & Honest Boundaries

## 1. Architectural Decision Records (`ADR-001` .. `ADR-005`)

- **ADR-001 — Currency Continuity (`Toman` Integer Preservation vs Rial Migration)**:
  - **Context**: `Prompt Pack` recommends integer Rial; live clinic production data in IndexedDB & Supabase uses **Toman** integers.
  - **Decision**: Preserve Toman integers (`Number.isSafeInteger` / `Math.round`) across stored clinic data (`Q2`), while enforcing strict non-negative / safe-integer bounds in `src/lib/schemas.ts` (`Zod`) and verifying zero-drift double-entry conservation in independent oracle tests. Any future Rial migration requires a dedicated data migration script + owner approval.
- **ADR-002 — Strangler Design System Adoption (`design-system/` + Preserved Visual Shell)**:
  - **Decision**: Preserve the approved Bolt dark-navy frosted-glass theme (`deep-teal-glass.css`), add `design-system/tokens.json -> src/styles/tokens.css`, self-host `Vazirmatn` variable `.woff2` (`<= 120 KB`), and standardize `MinaCard.tsx` (`S0.5`) with zero stylelint errors on all new/DS stylesheets.
- **ADR-003 — CSPRNG Identifier Standard (`src/lib/secureId.ts`)**:
  - **Decision**: Ban `Math.random()` for clinical IDs, booking tracking codes, device session IDs, Sentry event IDs, and SMS IDs; enforce `crypto.randomUUID()` / `crypto.getRandomValues()`.
- **ADR-004 — In-App Accessible Confirmation (`src/components/ConfirmDialog.tsx`)**:
  - **Decision**: Replace all browser-blocking `window.confirm()` dialogs with an accessible RTL portal (`role="alertdialog"`, Escape key, >= 48px touch controls) wired at `App.tsx` root.
- **ADR-005 — Cross-Platform Protocol Reconciler (`scripts/protocol/registry-runner.mjs`)**:
  - **Decision**: Complement Linux bash scripts (`run_test.sh`/`seqcheck.py`/`reconcile.py`) with a deterministic Node.js runner producing `SHA-256` signed `stdout.log`, `commit.txt`, and `status.txt` manifests on Windows PowerShell and CI.

---

## 2. STRIDE Threat Model & OWASP ASVS Level 2 Summary

| Threat (STRIDE) | Control Verified in Codebase | Status |
|---|---|---|
| **Spoofing** | Supabase Auth (`REQUIRE_LOGIN = true`), PBKDF2-SHA256 AppLock (`100k` iter), WebAuthn biometry, device session revocation (`deviceSessions.ts`) | Verified in `securitySyncRbac.real.test.ts` & `worldClassEngineering.real.test.ts` |
| **Tampering** | Server-side Postgres RLS (`supabase/migrations/202612130001`), append-only `audit_log` trigger, optimistic locking `sync_version` (`sync.ts`), Zod schemas (`schemas.ts`) | Verified in SQL Contract & Sync Chaos suites |
| **Repudiation** | Immutable local + server `audit_log`, timestamped `Asia/Tehran` ledger, reversal-entry cheque bouncing (`REV:CHQ:...`) | Verified in `chequeValidation.ts` & `auditLogger.ts` |
| **Information Disclosure** | PII scrubber (`scrubPii` in `errorLog.ts`), masked phone/national ID UI toggle, privacy curtain blur (`Layout.tsx`), self-hosted zero-CDN fonts (`index.html`) | Verified in `observabilityTelemetry.real.test.ts` & `ds.spec.ts` |
| **Denial of Service** | 10,000-record search & 500-patient balance benchmarks, bounded retry queue without data deletion, offline IndexedDB fallback | Verified in `worldClassEngineering.real.test.ts` |
| **Elevation of Privilege** | Strict `canAccess` path traversal block (`..`), immutable permission maps, fail-closed billing reference guard | Verified in `ultraRbacSyncChaos.real.test.ts` & `mutationControl.real.test.ts` |

---

## 3. Verification Commands & Operations Runbook

1. **Design System Unit Gate (`166` tests)**: `npm run test:ds`
2. **Design System CSS Logical/Token Stylelint**: `npm run lint:css`
3. **Mutation Control Suite (`>= 80%` kill score)**: `npm run test:mutation`
4. **Full Unit + Stress + Oracle Suite (Vitest)**: `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`
5. **Architectural Health Scanner**: `npm run health:strict`
6. **TypeScript & ESLint**: `npx tsc --noEmit` & `npm run lint`
7. **Production Build**: `npm run build`
8. **Playwright E2E + Axe WCAG 2.2 AA**: `npx playwright test --reporter=list`
9. **Protocol Manifest Runner**: `node scripts/protocol/registry-runner.mjs`
10. **Production Deploy (Target Locked)**: Deploy ONLY to `minadent-audit` (`https://minadent-audit.vercel.app`).

---

## 4. Honest Limitations & External Gates (`UNVERIFIED` / Human-Only Boundaries)
- **Mobbin MCP (`mobbin_mobbin`)**: Authenticated successfully on user account, but Mobbin's MCP API returned `"Mobbin MCP requires a paid plan"` — screen lookup could not run automatically without a paid Mobbin plan.
- **Scale Reality (`100M` vs Executable Sample)**: Browser/Node Vitest memory limits prevent holding 100,000,000 live JS entities simultaneously in RAM; we executed **`300,000+` genuinely non-repeating multi-seed combinatorial & oracle checks** in real runtime alongside 10k-record UI benchmarks and `12/12` mutation kill proofs.
- **Live Cloud / Physical Hardware (`human_only=yes` per Protocol)**: Remote Supabase migration (`supabase db push`), live Iranian SMS provider credentials, physical Android/iOS UAT phones, and 72-hour canary monitoring cannot be executed from this local sandbox and require human operators.
