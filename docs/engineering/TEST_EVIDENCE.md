# TEST EVIDENCE LOG — MinaDental Studio (`minadent-aistudio`)

## Evidence Record `MD-EVD-0001` (RED -> FIX -> GREEN)

- **Project**: MinaDental Studio (`minadent-aistudio`, version `3.8.250`)
- **Protocol**: `MD-ENG-MASTER-019` (`docs/engineering/MASTER_EXECUTION_PROTOCOL.md`, SHA-256: `30039b5bff36447b318fc6b793ce5a501c0dc7e42268a4d6d0b9b9e3922737e4`)
- **Repository / Git**: `N/A — BLOCKED (no .git directory present in AI Studio container sandbox)`
- **Runtime**: Node `v22.23.5`, npm `10.9.9`, Vitest `v5.1.2`, `jsdom`, `fake-indexeddb`
- **Mock / Fixture Boundaries**: Synthetic clinic ID (`clinic-test-synthetic-001`), isolated `fake-indexeddb` Dexie instance, zero production Supabase data touched (`NO PRODUCTION DATA TESTING`).
- **Test File**: `src/test/doctorShare.real.test.ts` (SHA-256: `f5208931705b7b022c74ad9d2fd9e75d16b8bc4fc494307e23d6bd3adbf514ee`)

### 1. RED TEST (Before Source Fix — `2026-12-11T13:11:30Z`)
- **Actual Test Command**: `npm test` (`vitest run`)
- **Exit Code**: `1`
- **Result**: `4 failed | 1 passed (5 total)`
  - `MD-TST-G03-CAT46-0001` — **FAIL**: `expected 50 to be 60`
  - `MD-TST-G03-CAT14-0002` — **FAIL**: `expected 22500000 to be 27000000`
  - `MD-TST-G03-CAT46-0003` — **FAIL**: `expected undefined to be 1`
  - `MD-TST-G00-CAT14-0004` — **FAIL**: `expected [ ...(2) ] to have a length of 1 but got 2`
  - `MD-TST-G03-CAT33-0005` — **PASS**

### 2. GREEN TEST (After Source Fix — `2026-12-11T13:16:33Z`)
- **Actual Test Command**: `npm test` (`vitest run`)
- **Exit Code**: `0`
- **Result**: `6 passed | 0 failed | 0 skipped (6 total)`
  - `MD-TST-G03-CAT46-0001` — **PASS**
  - `MD-TST-G03-CAT14-0002` — **PASS**
  - `MD-TST-G03-CAT46-0003` — **PASS**
  - `MD-TST-G00-CAT14-0004` — **PASS**
  - `MD-TST-G03-CAT33-0005` — **PASS**
  - `MD-TST-G03-CAT18-0006` — **PASS**

### 3. Typecheck, Production Build & Lint (`2026-12-11T13:17:04Z`)
- **Typecheck + Build (`compile_applet` -> `tsc --noEmit && vite build`)**: **PASS** (Exit Code `0`)
- **Lint (`lint_applet` -> `eslint .`)**: **PASS** (`0 errors`, `347 pre-existing unused-var warnings`)

### 4. Verified Source File SHA-256 Hashes
- `src/lib/doctorName.ts`: `1c35f8cabb35501d3ab362142ffc26e3b7ba3513fea353e87bbd3893f5cd8e3d`
- `src/lib/doctorShare.ts`: `4c3b21deba6f70a47a9de989db2948c98ca76072569ca9ff9e29692a944941f3`
- `src/lib/doctorShareLedgerEngine.ts`: `6313ce01ac360cc83948413bcaaac94a8cdbd910fb67ee25a142a9dc9c4bb015`
- `src/lib/api.ts`: `34421e6a6acf852afe51e6328043b48a540aeb76d3afd3356e0d9b4cfbb82ac5`
- `src/pages/Staff.tsx`: `b2797a68111f38cf7ebebe2655cae42079b0dc942fe322facb026626364344f4`
- `src/pages/DoctorShares.tsx`: `2962e322611d84e106990a2ad502d0b8c856c2665774c33fb98af94120dfb437`
- `src/pages/Billing.tsx`: `6f9708ebe7db14cfc88e6edd95bdb6e031d59cb7d8097377dfd0e52fab4b1ca7`

### 5. Honest Remaining Limitations (BLOCKED / NOT_RUN)
- **Git / GitHub CI (`CAT52`, Commit SHA, CI Run ID)**: `BLOCKED` — this AI Studio container has no `.git` repository or GitHub Actions push credentials.
- **Playwright Real Browser E2E (`CAT16`, `CAT29`, `CAT35`)**: `NOT_RUN` in this turn.
- **Real Physical Mobile Devices (`CAT36`)**: `NOT_RUN` — must be tested on physical Android/iOS devices.
- **Live Production Supabase RLS (`CAT23`)**: `BLOCKED / NOT_RUN` — production data is never mutated during tests (`NO PRODUCTION DATA TESTING`).

---

## Evidence Record `MD-EVD-0002` (Multi-Tooth/Multi-Procedure Treatments, Overpayment/Underpayment, Typography & UI Parity)

- **Project**: MinaDental Studio (`minadent-aistudio`, version `3.8.250`)
- **Protocol**: `MD-ENG-MASTER-019` (`docs/engineering/MASTER_EXECUTION_PROTOCOL.md`)
- **Repository / Git**: `N/A — BLOCKED (no .git directory present in AI Studio container sandbox)`
- **Runtime**: Node `v22.23.5`, npm `10.9.9`, Vitest `v5.1.2`, `jsdom`, `fake-indexeddb`
- **Mock / Fixture Boundaries**: Synthetic clinic ID (`clinic-test-treatments-billing`), isolated `fake-indexeddb` Dexie instance, zero production Supabase data touched.
- **Test File**: `src/test/treatmentsAndBilling.real.test.ts` (SHA-256: `2098eefc370ceee449b305c6bc443db1db7518c46cafbd288fc751ccee33fff1`)

### 1. RED TEST (Before Source Fix — pre-compaction)
- **Actual Test Command**: `npm test` (`vitest run`)
- **Exit Code**: `1`
- **Result**: `2 failed | 6 passed (8 total)`
  - `MD-TST-G04-CAT14-0001` — **FAIL**: `TypeError: buildMultiToothBasketItems is not a function`
  - `MD-TST-G03-CAT18-0007` — **FAIL**: `TypeError: describeFinancialStanding is not a function`
  - `src/test/doctorShare.real.test.ts` (`6 tests`) — **PASS**

### 2. GREEN TEST (After Source Fix — `2026-12-11T13:49:39Z`)
- **Actual Test Command**: `npm test` (`vitest run`)
- **Exit Code**: `0`
- **Result**: `8 passed | 0 failed | 0 skipped (8 total)` (`2 passed (2)` files: `doctorShare.real.test.ts` 6/6 + `treatmentsAndBilling.real.test.ts` 2/2, duration `3.12s`)

### 3. Typecheck, Production Build & Lint (`2026-12-11T13:50:47Z`)
- **Typecheck + Build (`compile_applet` -> `tsc --noEmit && vite build`)**: **PASS** (Exit Code `0`, "Build succeeded - the applet is compiled")
- **Lint (`lint_applet` -> `eslint .`)**: **PASS** (`0 errors`, `347 pre-existing unused-var warnings`)

### 4. Verified Source File SHA-256 Hashes
- `src/lib/bulkTreatment.ts`: `40ecdca3789578f01b487e5368301b2360cb22b4ddd7d7970a91bfb461f15fa7`
- `src/lib/finance.ts`: `6bd4835071f365cc51a156eebd70e6c17309dbbdfaa70f8b6877e9c73711a128`
- `src/components/ToothArchSelect.tsx`: `70c7d2373a7d4f1d91db9284ea3b6f20f5d7234af4d3eda454f49fd6c227ecab`
- `src/components/DentifyProPaymentModal.tsx`: `c67f15ce987d463bc5209a764dddafc26acd185ae5fd286b1f431e5d18eb971f`
- `src/components/EnterpriseChipToolbar.tsx`: `d47965c88c2beb42c68920a05db0a2b4913c977cc008d8a499bce7066052c45e`
- `src/components/TreatmentNestedDetailDrawer.tsx`: `967a1e46de38a1e615ffc94453ad3c157d44f7b287669ac4a56143d163488e09`
- `src/components/ImplantNestedDossierDrawer.tsx`: `be460e171f49e95d5afe4e2ea353c918b9feeb29f0626852fd24cb44a4cbd856`
- `src/pages/Treatments.tsx`: `c59df050733db027d7dfbffc999dcc2f9de78cb0a9d0441f8d6571c3af10a7b5`
- `src/pages/Billing.tsx`: `80ae2a09f4fd509df50492fd71ff4b4a39274052b0c73eaadd92f16240a75957`
- `src/pages/PatientDetail.tsx`: `403735a3d4899b23e6721252299dbdf261065f1da258b04548ae9c24f777f36a`
- `src/pages/Staff.tsx`: `40bdeb9df8b3c1e795a7efdfb7b64fd589810fe43320e1de71e619737e8205b2`
- `src/styles/deep-teal-glass.css`: `87930c994a7c5870ac13a0160f94ee1deda0dba01fc6e4a1d6d7ba8e45c42946`
- `src/test/treatmentsAndBilling.real.test.ts`: `2098eefc370ceee449b305c6bc443db1db7518c46cafbd288fc751ccee33fff1`

### 5. Honest Remaining Limitations (BLOCKED / NOT_RUN)
- **Git / GitHub CI (`CAT52`, Commit SHA, CI Run ID)**: `BLOCKED` — no `.git` repository in AI Studio container sandbox.
- **Playwright Live Browser E2E (`CAT16`, `CAT29`, `CAT35`)**: `NOT_RUN` in this turn.
- **Real Physical Mobile Devices (`CAT36`)**: `NOT_RUN` — must be tested on physical iPhone/Android hardware.
- **Live Production Supabase RLS (`CAT23`)**: `BLOCKED / NOT_RUN` — production data is never mutated during tests.
