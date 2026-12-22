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

---

## Execution Entry `MD-EVD-0003` — Phase 1: P0 Security, Auth, RBAC, Sync Engine, XSS & Boot Stability

- **Date (UTC)**: `2026-12-11T22:12:25Z`
- **Branch**: `aistudio-v3.8.250-remediation`
- **Bug IDs Covered**: `MD-BUG-G00-0001` through `MD-BUG-G00-0008`

### 1. RED Baseline -> GREEN Real Test Execution
- **RED Baseline (`securitySyncRbac.real.test.ts`)**: Executed prior to Phase 1 fixes -> `7 failed | 0 passed (7)` (`Exit Code: 1`).
- **GREEN Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`)**: `Exit Code: 0` (`4 passed (4)` files, `16 passed (16)` tests, `0` skipped, duration `5.36s`):
  - `src/test/doctorShare.real.test.ts` — `6/6 PASS` (`107ms`)
  - `src/test/treatmentsAndBilling.real.test.ts` — `2/2 PASS` (`182ms`)
  - `src/test/securitySyncRbac.real.test.ts` — `7/7 PASS` (`205ms`) — covers `MD-TST-G00-CAT21-0001`, `MD-TST-G00-CAT21-0002`, `MD-TST-G00-CAT22-0001`, `MD-TST-G00-CAT22-0002`, `MD-TST-G00-CAT22-0003`, `MD-TST-G00-CAT24-0001`, `MD-TST-G00-CAT41-0001`, `MD-TST-G00-CAT42-0001`, `MD-TST-G00-CAT43-0001`
  - `src/test/syncStressConcurrency.real.test.ts` — `1/1 PASS` (`1316ms`) — `MD-TST-G00-CAT38-0001` (200 rapid sequential & concurrent edits across patients/encounters/treatments without queue bloat or self-conflict)

### 2. Static Checks, Build & Automated Health Scanner
- **Typecheck (`npm run typecheck`)**: `Exit Code: 0`
- **Lint (`npm run lint`)**: `Exit Code: 0` (`0 errors`, `348` pre-existing unused-var warnings)
- **Production Build (`npm run build`)**: `Exit Code: 0` (`vite build` succeeded in `11.62s`)
- **Automated Health Scanner (`node scripts/audit-system-health.mjs`)**: `Exit Code: 0`
  - `failOpenOwnerFallback`: `1` (down from `6`; only `src/lib/demoData.ts:25`)
  - `hardcodedPersonalPii`: `1` (down from `7`; remaining `src/pages/Appointments.tsx:1270` scheduled in Phase 3)

### 3. Verified Phase 1 File SHA-256 Hashes
- `src/pages/Login.tsx`: `A3AE79D59B3B659298E72C252848ABB34EBE961164894F3C64F5E46AC56116F3`
- `src/lib/auth.ts`: `AC939BA0C520A42A8DC2FA441A0F1ED2B51A9225274F39276473C55B53D423B6`
- `src/lib/appLock.ts`: `ED024BFA41BA23CAD64F29834447A54EA23EC908C2A69EE58C32A84229963222`
- `src/components/AppLockScreen.tsx`: `7B10644F06416CFF8E9B44F494E08E6C09B66232B2EBA1BFD632A73A2834C340`
- `public/boot-watchdog.js`: `47E29995FF5C3D4429569AAD131546892924D79F77450BD16B984A6BE286293E`
- `public/sw.js`: `DE0B14AA482E4EE0493CC0789AD9C0D1700ABE041DF988357ACD71D785E203B7`
- `src/lib/api.ts`: `61874A32A098A32B682E0D0FC5D6BFFC0D103CCC0B43EF65940367D1B18EDD37`
- `src/lib/sync.ts`: `E4BB97D4DCA73D388A7D4766A78198EFCD297A04D756AD8A7BB1985EA11A9015`
- `src/lib/permissions.ts`: `C00108A7E1D1CC14961F6BDBE159A4700C288A545D3326F7AF723A4BBB469F13`
- `src/pages/Settings.tsx`: `39401F04013932586A1450FD1802A08C4083BFE42D5FE9EE7A9096D514D508DA`
- `src/pages/DoctorShares.tsx`: `FCAAB0489D523D4087CB69ECA9A076964B0F531FE12A6420BE02699F9A51FF29`
- `src/pages/Archive.tsx`: `8724BDE865017960A0A787C28ABA0C3F7BBD2B27944B03688F650CED972B6C95`
- `src/lib/securitySanitizer.ts`: `FA21D46C24D4BC0EC2CE90E0BAA6CC0AD695CF5261666EBDF37E823637A17EB9`
- `src/test/securitySyncRbac.real.test.ts`: `9C33A8D5BB539DA456F58339E5E39C2F19C3B446775407798D9F6EBA586E9877`

### 4. Production Deployment #1 Verification (`2026-12-11T22:33:43Z`)
- **GitHub Commit**: `d786998` pushed to `origin/aistudio-v3.8.250-remediation`
- **Vercel Deployment**: `dpl_DLzVPi6KUK4Qg3qzrWc5ZwQTaNA1` -> `https://minadent-audit.vercel.app` (`READY`, `--verify` HTTP `200`, `size: 6241`, title: `مینادنتال — سامانه هوشمند کلینیک دندانپزشکی`)

---

## Execution Entry `MD-EVD-0004` — Phase 2: P0 Financial, Payments, Cheques, Installments, Implants & Lab Accounting

- **Date (UTC)**: `2026-12-12T09:11:43Z`
- **Branch**: `aistudio-v3.8.250-remediation`
- **Bug IDs Covered**: `MD-BUG-G03-0005` through `MD-BUG-G03-0016`

### 1. RED Baseline -> GREEN Real Test Execution
- **RED Baseline (`task-534`)**: Executed `npx vitest run src/test/financeChequesInstallments.real.test.ts src/test/implantLabAccounting.real.test.ts src/test/financialPropertyFuzzStress.real.test.ts` prior to Phase 2 fixes -> `10 failed | 0 passed (10)` (`Exit Code: 1`).
- **GREEN Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`, `task-720`)**: `Exit Code: 0` (`7 passed (7)` files, `26 passed (26)` tests, `0` skipped, duration `4.60s`):
  - `src/test/doctorShare.real.test.ts` — `6/6 PASS` (`43ms`)
  - `src/test/treatmentsAndBilling.real.test.ts` — `2/2 PASS` (`68ms`)
  - `src/test/securitySyncRbac.real.test.ts` — `7/7 PASS` (`81ms`)
  - `src/test/syncStressConcurrency.real.test.ts` — `1/1 PASS` (`283ms`)
  - `src/test/financeChequesInstallments.real.test.ts` — `6/6 PASS` (`76ms`) — covers `MD-TST-G03-CAT46-0004`..`0011`, `0014`, `CAT18-0008`
  - `src/test/implantLabAccounting.real.test.ts` — `2/2 PASS` (`47ms`) — covers `MD-TST-G03-CAT46-0012`, `0013`
  - `src/test/financialPropertyFuzzStress.real.test.ts` — `2/2 PASS` (`36ms`) — `MD-TST-G03-CAT38-0001` (1,000-op ledger/cheque fuzz conservation) & `MD-TST-G03-CAT38-0002` (10,000-row balance & doctor share benchmark under `36ms` after `doctorWorkDate` memoization)

### 2. Static Checks, Build & Automated Health Scanner
- **Typecheck (`npm run typecheck`)**: `Exit Code: 0`
- **Lint (`npm run lint`)**: `Exit Code: 0` (`0 errors`)
- **Production Build (`npm run build`)**: `Exit Code: 0`
- **Automated Health Scanner (`node scripts/audit-system-health.mjs`)**: `Exit Code: 0`

### 3. Verified Phase 2 File SHA-256 Hashes
- `src/lib/chequeValidation.ts`: `1CCEF0F474441882C87EA8181945C9DBC52FD8FA8F41DFFEDA93C117B03CAE37`
- `src/lib/finance.ts`: `A190811D5CA5CF20CEF6577A2CBC56E722F1DBCED2F7C047836F8234440A5692`
- `src/lib/api.ts`: `77A322F6D0053A484CE2C9AD283ACB6AB86ECAC47375C25562EE96114AAA1E23`
- `src/lib/doctorShareLedgerEngine.ts`: `3BED7D87668F566110F1401E7F1B33BF30F7C7C67BF500B7DD439DB1C8A6C7ED`
- `src/lib/doctorWorkPeriod.ts`: `A70972A7551586A16AD7D4548F5B0858A424CD1887FE9A0A8D6895B5D3AB8567`
- `src/lib/implants.ts`: `9CC735F76AF1BE0E2304139CE27A04FD036D6C6C9E846D75220F6168C11ADA03`
- `src/lib/paymentSubmission.ts`: `6C20B2C08EB74BD3A45916870B9450F72067CE42E63E607DF166AD59B3B3F2F0`
- `src/components/DentifyProPaymentModal.tsx`: `FAEF95CF1FD98A8E8C0EF08D40A31DDFB56A792CC536D19D0A573BD7804A4C3D`
- `src/pages/Billing.tsx`: `88BE86B9EFC5018CA63B77FE66DC2477AA9A4618F650A66719158B3598F87703`
- `src/pages/PatientDetail.tsx`: `237D635482746F99E2AFFD3BC0DCA6C470FCF4DAA16737CA32E736733F11610E`
- `src/pages/Laboratory.tsx`: `E2286B66A0F1B452119E6614ECAE5A0AA3A8774816A6D9D378422480A9473F2A`
- `src/pages/Implants.tsx`: `CD320BF3008F6174AEA19C901C58BDA5209EF90143DFC3BC6BAFAD25F0CC5C8E`
- `src/pages/Dashboard.tsx`: `70F785211F66F621598B6409D7C9AD5EF16ECE3DFBCD3D9D67EFFBC0EBCEFC95`
- `src/pages/Treatments.tsx`: `AE1EAD92F134548BA3CF78E915846A2B327900B884C2CA646E5FBA6631C0EF69`
- `src/types/index.ts`: `708DC680F42CCAD3F4D4045411A48341FCD2A5D39E2D81A1A041E856CE69A667`
- `src/test/financeChequesInstallments.real.test.ts`: `8C114B7053EF2BF4071C51C5D89AE74A9ACC531BA9588372E65A297FB161A2AE`
- `src/test/implantLabAccounting.real.test.ts`: `299E82FB3AD94DCB015ADEE96C470F4B769B7ADBAD0A978F712802B966162B69`
- `src/test/financialPropertyFuzzStress.real.test.ts`: `ABAED842AE2207FA552743EED9C3CF12E86D50F4141E7A4618DA060D90C31A5B`

### 4. Production Deployment #2 Verification (`2026-12-12T09:21:47Z`)
- **GitHub Commit**: `57171eb` pushed to `origin/aistudio-v3.8.250-remediation`
- **Vercel Deployment**: `dpl_AhNxfhqfhDQwPY5t7Xheo9qtTNxN` -> `https://minadent-audit.vercel.app` (`READY`, `--verify` HTTP `200`, `size: 6241`, title: `مینادنتال — سامانه هوشمند کلینیک دندانپزشکی`)

---

## Execution Entry `MD-EVD-0005` — Phase 3: Eliminate Mock Data/Actions & Fix Core Clinical Workflows

- **Date (UTC)**: `2026-12-12T09:39:30Z`
- **Branch**: `aistudio-v3.8.250-remediation`
- **Bug IDs Covered**: `MD-BUG-G04-0002` through `MD-BUG-G04-0009`

### 1. RED Baseline -> GREEN Real Test Execution
- **RED Baseline (`task-767`)**: Executed `npx vitest run src/test/clinicalWorkflows.real.test.ts src/test/appointmentsRemindersLab.real.test.ts` prior to Phase 3 fixes -> `7 failed | 0 passed (7)` (`Exit Code: 1`).
- **GREEN Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`, `task-816`)**: `Exit Code: 0` (`9 passed (9)` files, `33 passed (33)` tests, `0` skipped, duration `4.19s`):
  - `src/test/clinicalWorkflows.real.test.ts` — `4/4 PASS` (`56ms`) — covers `MD-TST-G04-CAT47-0002`, `MD-TST-G04-CAT15-0001`, `MD-TST-G04-CAT47-0001`, `MD-TST-G04-CAT33-0001`
  - `src/test/appointmentsRemindersLab.real.test.ts` — `3/3 PASS` (`33ms`) — covers `MD-TST-G04-CAT09-0001`, `MD-TST-G04-CAT15-0002`, `MD-TST-G04-CAT15-0003`, `MD-TST-G04-CAT15-0004`
  - All Phase 1 & Phase 2 suites (`26/26 PASS`)

### 2. Static Checks, Build & Automated Health Scanner
- **Typecheck (`npm run typecheck`)**: `Exit Code: 0`
- **Lint (`npm run lint`)**: `Exit Code: 0` (`0 errors`)
- **Production Build (`npm run build`)**: `Exit Code: 0`
- **Automated Health Scanner (`node scripts/audit-system-health.mjs`)**: `Exit Code: 0` (`hardcodedPersonalPii`: `0` — completely eliminated!)

### 3. Verified Phase 3 File SHA-256 Hashes
- `src/lib/api.ts`: `A75F213FE2E5FE698A7627E927D0F0CB80339C60473CAC3457FFD9C418137E60`
- `src/lib/notifications.ts`: `6296BCFFF3F90AA786E4A1DAC478BBD0415405CAD447033EE2368BF20E943A89`
- `src/components/ImplantNestedDossierDrawer.tsx`: `4D82C0D865205791E782D309669D26D6594DDB2A1782DA438CEF4B7AA8DDB32C`
- `src/components/PersianCalendar.tsx`: `526BD0F77C24A5D73F4F526FE2E1AEB25FAD75333BD025E8BEA519A978D358D2`
- `src/components/DentalChart.tsx`: `6E9F3921474B2CD400B72639D75C5EE83E35B80675427706742B45B3CDD267C9`
- `src/components/TreatmentNestedDetailDrawer.tsx`: `F6777EBCFE49A45B559A157827FD52D1A91152DD3A529DC568516045D5E90E41`
- `src/components/AppointmentNestedDetailDrawer.tsx`: `321F7D68129F3E4C04084BCD8DC3D63162CAE54F0793503FB1CFC9E52CDAD802`
- `src/components/LabOrderNestedDetailDrawer.tsx`: `79349760FA10DE2B6640AC2E75C13A06DAE7E4FB6D052834E7E6BE1DCC605446`
- `src/components/ReminderNestedDetailDrawer.tsx`: `3F3F66827019D0A89C3C62BB68CB2775D314465ED67A27A023BE051903F51B84`
- `src/pages/Implants.tsx`: `D49B94756683562D08A2D4923592C97B6298EB248D1D19A239662536462FB7B1`
- `src/pages/Insurance.tsx`: `8061C027A7D47063E970F45BD1A3D4E5FAD7E7D371548E4F44F3E0F109AB7428`
- `src/pages/Appointments.tsx`: `529D7C93216542E25C71F1227B23692FB2D8F033FE0941524DFF9EDFF86C463C`
- `src/pages/DoctorDashboard.tsx`: `26C7732D23DC6EA3F147C6B6D81A41BA98E155FFA923BFE67260895882185EA2`
- `src/pages/Reminders.tsx`: `5BC5029A72B9BC062D9107DCE605C12B6344678F16CAA1DEC9E2C3175F914F01`
- `src/pages/WaitingRoomDisplay.tsx`: `9FFC6DB33784B5ECCCC079F14A988FD63EEA957CAEE11BD3F2BC4AF439D56B6B`
- `src/pages/PatientDetail.tsx`: `48F640FE036005B18002D4D8ED7BD5497C1D329A59F9F3648A43B32D9CB511C8`
- `src/pages/Laboratory.tsx`: `CA9A67ABAD861E36D19A4A0813F22077B71730BB4A17EE27CACD70BC6D85014F`
- `src/test/clinicalWorkflows.real.test.ts`: `4BE8786CF1ACBAF6DDD2308ADF7381DCB28C5A9615D54D4956443782E61AF73F`
- `src/test/appointmentsRemindersLab.real.test.ts`: `CBE87A7EC9F16E3639205C2F67A9BAB07B3205A17DD9F342D4EE3BE83A35B716`

### 4. Production Deployment #3 Verification (`2026-12-12T09:47:32Z`)
- **GitHub Commit**: `9ed350b` pushed to `origin/aistudio-v3.8.250-remediation`
- **Vercel Deployment**: `dpl_3EAjevoCrRMHHLrKe3Zwj2ettfCE` -> `https://minadent-audit.vercel.app` (`READY`, `--verify` HTTP `200`, `size: 6241`, title: `مینادنتال — سامانه هوشمند کلینیک دندانپزشکی`)

---

## Execution Entry `MD-EVD-0006` — Phase 4: Mobile iOS/Android UI/UX, Safe Area, PWA & Accessibility

- **Date (UTC)**: `2026-12-12T10:00:10Z`
- **Branch**: `aistudio-v3.8.250-remediation`
- **Bug IDs Covered**: `MD-BUG-G05-0002` through `MD-BUG-G05-0007`

### 1. RED Baseline -> GREEN Real Test Execution
- **RED Baseline (`task-857`)**: Executed `npx vitest run src/test/mobileUiA11yRtl.real.test.ts` prior to Phase 4 fixes -> `5 failed | 0 passed (5)` (`Exit Code: 1`).
- **GREEN Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`, `task-891`)**: `Exit Code: 0` (`10 passed (10)` files, `38 passed (38)` tests, `0` skipped, duration `4.37s`):
  - `src/test/mobileUiA11yRtl.real.test.ts` — `5/5 PASS` (`8ms`) — covers `MD-TST-G05-CAT27-0001`, `MD-TST-G05-CAT34-0001`, `MD-TST-G05-CAT28-0001`, `MD-TST-G05-CAT31-0001`, `MD-TST-G05-CAT32-0001`
  - All Phase 1–3 suites (`33/33 PASS`)

### 2. Static Checks, Build & Automated Health Scanner
- **Typecheck (`npm run typecheck`)**: `Exit Code: 0`
- **Lint (`npm run lint`)**: `Exit Code: 0` (`0 errors`)
- **Production Build (`npm run build`)**: `Exit Code: 0`
- **Automated Health Scanner (`node scripts/audit-system-health.mjs`)**: `Exit Code: 0` (`hoverOnlyOpacity: 0`, `invalidDirLtrClass: 0`, `hardcodedPersonalPii: 0`)

### 3. Verified Phase 4 File SHA-256 Hashes
- `src/components/Layout.tsx`: `6C64FEDED535F186C4D76F65866ACA1CE48A6E6630995E7C660713D7133627B9`
- `src/pages/PublicBooking.tsx`: `7512026F25C72DF25A37BA90B8F5CB1CCD06F349E067D25F19E2860527087479`
- `src/pages/WaitingRoomDisplay.tsx`: `AB63634BFC37FB79760AEB46D8B79D91D0FE628DF49DD9C0EEAA49FE6750D5CA`
- `src/lib/usePullToRefresh.ts`: `3A568D47EE672C637DDD0ACE87A81E650A5C09D25A361A3CAB852C68C113D5B9`
- `src/components/BottomSheet.tsx`: `F0C1C444EB6A71ECF1F78FD4450AE8E308237CEB7E0B80A79463FBC73A5BFAFE`
- `src/index.css`: `2A641A38174F7FB87238D169298977A840E3E8600BE14BE0F78197F73A8C3090`
- `src/styles/deep-teal-glass.css`: `251E674EED95E77164DC9B118784BA0642C2E2F41ABF337FB16AE35024A77C79`
- `src/pages/Settings.tsx`: `708B86894FBD41E086E8D04FB39B4DA6FBA742C9C23B37E547A88C581055557F`
- `src/components/MultiChairGrid.tsx`: `D58F9F5FB9157BDFAB32B9C058C61DFA9CF3B1307B8AD25F8A933C9BFB4C79F0`
- `src/pages/Inventory.tsx`: `F25FC310DF9E6AE4A9BCB0319E65540B653B970ABA07BB90DDB3D101091D7F92`
- `src/pages/PatientDetail.tsx`: `51A5FB39EFFF489000AD1D762AEC6972E057FA935C6C7F297B574BA581F4BA23`
- `src/pages/Radiology.tsx`: `4967DA6C4F1D3E426AA51605B91A9F3088A63292B83A5D04E66EBD508C850763`
- `src/test/mobileUiA11yRtl.real.test.ts`: `094EC25E99992949988FFAE582BE6D0066758A5DF00A42A25AF78436026AA27A`

### 4. Production Deployment #4 Verification (`2026-12-12T10:08:05Z`)
- **GitHub Commit**: `699a795` pushed to `origin/aistudio-v3.8.250-remediation`
- **Vercel Deployment**: `dpl_EiANy3zHJnDsE6rSeTdrWkxV7UrF` -> `https://minadent-audit.vercel.app` (`READY`, `--verify` HTTP `200`, `size: 6241`, title: `مینادنتال — سامانه هوشمند کلینیک دندانپزشکی`)

---

## Run ID: `MD-EVD-0007` (Phase 5 — Jalali Reports, Contiguous Jalali DoctorShares, Clean Dashboard Stats, Battery & Mic Policy)
- **Timestamp**: `2026-12-12T10:17:34Z`
- **Environment**: Windows 11, Node.js, Vitest `5.1.2` (`fake-indexeddb`, zero production Supabase mutation), TypeScript, ESLint, Vite production build

### 1. Real Automated Test Suite (RED -> FIX -> GREEN)
- **RED Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run src/test/reportsDoctorSharesFinal.real.test.ts`, `task-928`)**: `Exit Code: 1` (`3 failed` proving contiguous Jalali previous month bug, `fetchDashboardStats` counting inactive patients/cancelled appointments, and 1-second `clinicDate` timer + `vercel.json` `microphone=()` block)
- **GREEN Command (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`, `task-946`)**: `Exit Code: 0` (`11 passed (11)` files, `41 passed (41)` tests, `0` skipped, duration `4.90s`):
  - `src/test/reportsDoctorSharesFinal.real.test.ts` — `3/3 PASS` (`156ms`) — covers `MD-TST-G05-CAT33-0002`, `MD-TST-G05-CAT46-0015`, `MD-TST-G05-CAT37-0001`
  - All Phase 1–4 suites (`38/38 PASS`, including 200-edit sync concurrency stress & 1,000-op financial fuzz + 10,000-row benchmark)

### 2. Static Checks, Build & Automated Health Scanner
- **Typecheck (`npm run typecheck`)**: `Exit Code: 0`
- **Lint (`npm run lint`)**: `Exit Code: 0` (`0 errors`)
- **Production Build (`npm run build`)**: `Exit Code: 0` (`✓ built in 9.01s`)
- **Automated Health Scanner (`node scripts/audit-system-health.mjs`)**: `Exit Code: 0` (`hoverOnlyOpacity: 0`, `invalidDirLtrClass: 0`, `hardcodedPersonalPii: 0`, `failOpenOwnerFallback: 1` [intentional `src/lib/demoData.ts:25`])

### 3. Verified Phase 5 File SHA-256 Hashes
- `src/lib/doctorWorkPeriod.ts`: `AD54C7283A2F72CFF0D7B5BCDA50B7C94F4F1EB5AF38960970F4E42FA6E83ACB`
- `src/pages/DoctorShares.tsx`: `A17E40F3D7739BF86ABD45E80024CCC64FEDFD34FF8CC15F7B60B592A6C6681D`
- `src/pages/Billing.tsx`: `34EFEA9C31649FCA32219BD2B349B9672DB7BDB5C804C30705397883F4BC6CEE`
- `src/pages/Reports.tsx`: `06B90A87F5D82A26AA4FEBB54FAED8CC596BBB393222821BC27B1BC185B61D18`
- `src/lib/api.ts`: `AC5B72C19EB46FEB65343EB1456A150BDF472FD13AD530CB714E984B374053E2`
- `src/lib/clinicDate.ts`: `908BC7E6B05CCFE36409D229422EB48DD495846E0BB7AFCD88CA52DBAB91A812`
- `vercel.json`: `FE8853C673B0C37E8E608BED86298EE4AE55CB2A33A09105DEC47E2FF80E4C10`
- `src/test/reportsDoctorSharesFinal.real.test.ts`: `255DB7C04780AFC3EA588AF6048B404AA97A52DBF9F6B8CCB0F365CFD06C6817`

### 4. Honest Verification Boundaries
- **Zero Production Supabase Mutations**: All 41 automated tests run against isolated `fake-indexeddb` synthetic fixtures (`MD-ENG-MASTER-019`). Live production Supabase RLS policies and production patient records were intentionally never mutated.
- **Physical Mobile Hardware**: Automated DOM/CSS/viewport/touch-target checks were verified in Vitest and static analysis; physical iPhone Safari and Android Chrome gesture/soft-keyboard checks should be confirmed directly on the live production URL `https://minadent-audit.vercel.app`.

### 5. Production Deployment #5 Verification (`2026-12-12T10:21:49Z`)
- **GitHub Commit**: `dd4f916` pushed to `origin/aistudio-v3.8.250-remediation`
- **Vercel Deployment**: `dpl_9SX1XW9A96Gs73Z3fqddJ38afwVd` -> `https://minadent-audit.vercel.app` (`READY`, `--verify` HTTP `200`, `size: 6241`, title: `مینادنتال — سامانه هوشمند کلینیک دندانپزشکی`)

---

## Run ID: `MD-EVD-0008` (Phase 6 — Bolt Dark-Teal Glass + iOS Reference Visual Alignment & Critical UI/UX Audit Remediation)
- **Timestamp**: `2026-12-12T10:58:35Z`
- **Environment**: Windows 11, Node.js, Vitest `5.1.2` (`fake-indexeddb`, zero production Supabase mutation), TypeScript, ESLint, Vite production build
- **Automated Test Suite (`$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`, `task-1133`)**: `Exit Code: 0` (`12 passed (12)` files, `45 passed (45)` tests, `0` skipped, duration `4.74s`):
  - `src/test/phase6VisualDesignAudit.real.test.ts` — `4/4 PASS` (`7ms`) — covers `MD-TST-G06-CAT27-0001`, `MD-TST-G06-CAT34-0001`, `MD-TST-G06-CAT47-0001`, `MD-TST-G06-CAT33-0001`
  - All Phase 1–5 suites (`41/41 PASS`)
- **Static Checks & Build**: `npm run typecheck` (`Exit Code: 0`), `npm run lint` (`Exit Code: 0`, `0 errors`), `npm run build` (`Exit Code: 0`, `✓ built in 8.94s`), `audit-system-health.mjs` (`fixedVhHeightModals: 20 -> 10`, `hoverOnlyOpacity: 0`, `invalidDirLtrClass: 0`, `hardcodedPersonalPii: 0`)

---

## Run ID: `MD-EVD-0009` (Final End-to-End Verification Audit on `HEAD` `4f4276d` — Deploys #6–#11 Bolt `New folder (4)` Parity)
- **Timestamp (UTC)**: `2026-12-12T12:15:38Z`
- **Git Commit / Branch**: `4f4276d` on `aistudio-v3.8.250-remediation` (clean working tree)
- **Live Production Verification**: `https://minadent-audit.vercel.app` — Deploy #11 (`dpl_U5d1WNWr7GTUhDRQfd1mijLPiCQQ`, `READY`, HTTP `200`)
- **Command (`task-1469`)**: `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test; npm run typecheck; npm run lint; npm run build; node scripts/audit-system-health.mjs` -> `Exit Code: 0` (duration `56s`)
- **Automated Test Suite (`vitest run`)**: `12 passed (12)` files, `45 passed (45)` tests, `0 failed`, `0 skipped` (`6.06s`):
  - `src/test/securitySyncRbac.real.test.ts` — `7/7 PASS` (`129ms`)
  - `src/test/syncStressConcurrency.real.test.ts` — `1/1 PASS` (`516ms` — 200 concurrent/sequential edits)
  - `src/test/treatmentsAndBilling.real.test.ts` — `2/2 PASS` (`83ms`)
  - `src/test/financeChequesInstallments.real.test.ts` — `6/6 PASS` (`121ms`)
  - `src/test/financialPropertyFuzzStress.real.test.ts` — `2/2 PASS` (`44ms` — 1,000-op fuzz + 10,000-row benchmark)
  - `src/test/mobileUiA11yRtl.real.test.ts` — `5/5 PASS` (`20ms`)
  - `src/test/reportsDoctorSharesFinal.real.test.ts` — `3/3 PASS` (`74ms`)
  - `src/test/phase6VisualDesignAudit.real.test.ts` — `4/4 PASS` (`17ms`)
  - `src/test/clinicalWorkflows.real.test.ts` — `4/4 PASS` (`48ms`)
  - `src/test/appointmentsRemindersLab.real.test.ts` — `3/3 PASS` (`38ms`)
  - `src/test/doctorShare.real.test.ts` — `6/6 PASS` (`43ms`)
  - `src/test/implantLabAccounting.real.test.ts` — `2/2 PASS` (`58ms`)
- **Static Checks & Production Build**:
  - `npm run typecheck` (`tsc --noEmit`): `Exit Code: 0`
  - `npm run lint` (`eslint .`): `Exit Code: 0` (`0 errors`)
  - `npm run build` (`vite build`): `Exit Code: 0` (`✓ built in 9.02s`)
- **Tier-3 Automated Health Scanner (`node scripts/audit-system-health.mjs`)**:
  - `hoverOnlyOpacity: 0`
  - `hardcodedPersonalPii: 0`
  - `invalidDirLtrClass: 0`
  - `failOpenOwnerFallback: 1` (intentional `src/lib/demoData.ts:25`)
  - `fixedVhHeightModals: 9` (legacy `DentifyPro*` modals & `DentalRadiologyViewer.tsx:369`)
  - `utcIsoDateSlice: 11` (utility/backup/passport/calendar helpers)
  - `rawDocumentWrite: 28` (print popup windows)
  - `rawTypeNumberInputs: 48` (specialty modals)
- **Honest Verification Boundaries**:
  - All 45 automated tests execute against isolated `fake-indexeddb` synthetic fixtures (`NO PRODUCTION DATA TESTING`); live production Supabase data was never mutated.
  - Physical iPhone Safari & Android Chrome hardware touch/keyboard checks remain to be visually confirmed by the user on `https://minadent-audit.vercel.app`.

---

## Run ID: `MD-EVD-0010` (Deploy #12 — Ultra-Fine Live 390×844 Mobile Remediation & Zero Fixed-`vh` Modals)
- **Timestamp (UTC)**: `2026-12-12T12:44:42Z`
- **Git Commit / Branch**: `a42ab10` on `aistudio-v3.8.250-remediation`
- **Live Production Verification**: `https://minadent-audit.vercel.app` — Deploy #12 (`dpl_eoMN8UfK45CESf52F6Wj6SZ9VL6f`, `READY`)
- **Automated Test Suite (`task-1597`, `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`)**: `Exit Code: 0` (`12 passed (12)` files, **`46 passed (46)`** tests, `0` failed, `0` skipped, duration `5.42s`)
  - Added `MD-TST-G06-CAT34-0002` in `src/test/phase6VisualDesignAudit.real.test.ts` (`5/5 PASS`)
- **Static Checks & Production Build**:
  - `npm run typecheck` (`tsc --noEmit`): `Exit Code: 0`
  - `npm run lint` (`eslint .`): `Exit Code: 0` (`0 errors`)
  - `npm run build` (`vite build`): `Exit Code: 0` (`✓ built in 9.93s`)
- **Tier-3 Automated Health Scanner (`node scripts/audit-system-health.mjs`)**:
  - **`hoverOnlyOpacity: 0`**
  - **`hardcodedPersonalPii: 0`**
  - **`invalidDirLtrClass: 0`**
  - **`fixedVhHeightModals: 0`** (eliminated all 9 remaining legacy `vh` modals!)
  - `failOpenOwnerFallback: 1` (intentional `src/lib/demoData.ts:25`)

---

## Run ID: `MD-EVD-0011` (Ultra-Heavy Multi-Role RBAC, Sync Chaos, 5,000-Op Financial Fuzz, Bulk Multi-Tooth, 2,000-Day Jalali & Cross-Module Dexie Cascade — Release #13)
- **Timestamp (UTC)**: `2026-12-13T13:53:25Z`
- **Git Commit / Branch**: `fc9f1ff` on `aistudio-v3.8.250-remediation`
- **Live Production Verification**: `https://minadent-audit.vercel.app` — Deploy #13 (`dpl_VfGtQK8SLcnVBCgySwR6UmgcDNrR`, `READY`)
- **RED Baseline -> GREEN Real Test Execution**:
  - **RED Baseline (`task-1651`)**: Executed `npx vitest run src/test/ultraRbacSyncChaos.real.test.ts src/test/ultraFinanceBulkShareFuzz.real.test.ts src/test/ultraClinicalJalaliCascade.real.test.ts` prior to fixes -> **`11 failed | 0 passed (11)`** (`Exit Code: 1`), exposing real edge-case bugs across 19 modules.
  - **GREEN Command (`task-1841`, `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`)**: `Exit Code: 0` (**`15 passed (15)`** files, **`58 passed (58)`** tests, `0` failed, `0` skipped, duration `19.09s`):
    - `src/test/ultraRbacSyncChaos.real.test.ts` — `5/5 PASS` (`1740ms`) — 11-role x 22-route RBAC matrix, `..` path traversal block, prototype key safety, immutable copies, 50+ XSS polyglot/nested/SVG/protocol payloads, AppLock empty-PIN/`NaN`-lockout/WebAuthn-padding, 300 rapid sync-queue mutations + `sync_version=0`, `fetchPatient('1')` demo-only guard
    - `src/test/ultraFinanceBulkShareFuzz.real.test.ts` — `4/4 PASS` (`1168ms`) — 5,000-iteration multi-patient/multi-doctor balance & standing fuzz, `quantity=0` & `NaN` cost-item hardening, `calcFamilyBalance` cost items, `checkOverpayment` creditor cap, 32-tooth bulk basket & 2,000-permutation discount/dedup validation, 1,000-pair installment `splitAmount` (`>= 0`, `splitAmount(5, 9)` safe), negative string payment & `Infinity` preview rejection, `cheque_endorsement` preservation, Persian Sayad & cancelled cheque state guard, discount spillover without double-deduction, Postgres `timestamptz` doctor work date, clamped shares & non-colliding expense attribution
    - `src/test/ultraClinicalJalaliCascade.real.test.ts` — `3/3 PASS` (`349ms`) — 2,000-day continuous Jalali <-> Gregorian round-trip + contiguous work months + leap 1403/1404 Esfand 29/30 rejection, Persian holiday normalization, `timeParts('09')`, implant negotiated clamp/date slice, lab shelf `delivered`/`NaN`/sort determinism, cancelled phase non-overdue, ZWNJ `'سابقه‌ای ندارد'` & `HbA1c >= 6.5`, Tehran midnight `computeDaysLeft`, `</style>` print breakout guard, plus full E2E cross-module Dexie lifecycle cascade (`MD-TST-ULTRA-CASCADE-0003`)
    - All 12 existing Phase 1–6 suites (`46/46 PASS`)
- **Static Checks, Build & Automated Health Scanner (`task-1841`)**:
  - `npm run typecheck` (`tsc --noEmit`): `Exit Code: 0`
  - `npm run lint` (`eslint .`): `Exit Code: 0` (`0 errors`)
  - `npm run build` (`vite build`): `Exit Code: 0` (`✓ built in 29.18s`)
  - `node scripts/audit-system-health.mjs`: `utcIsoDateSlice: 10`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1` (`src/lib/demoData.ts:25`)
- **Honest Verification Boundaries**:
  - Live production Supabase RLS policies, Postgres triggers/PgBouncer concurrency, physical iPhone/Android hardware battery & carrier network handover, real SMS gateway delivery, and interactive React DOM (`axe-core`) component mounting remain outside the local `fake-indexeddb` sandbox test boundary.


---

## Run ID: `MD-EVD-0012` (Stitch-by-Stitch Daily Clinical Workflow Audit & End-to-End Continuity — Release #14)
- **Timestamp (UTC)**: `2026-12-13T14:21:01Z`
- **Git Commit / Branch**: `8199e70` on `aistudio-v3.8.250-remediation`
- **Live Production Verification**: `https://minadent-audit.vercel.app` — Deploy #14 (`dpl_4UX5MQVDDuquGBXoNo1DDUJox5uR`, `READY`)
- **Automated Test Suite (`task-2017`, `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`)**: `Exit Code: 0` (**`16 passed (16)`** files, **`60 passed (60)`** tests, `0` failed, `0` skipped, duration `25.77s`):
  - `src/test/dailyClinicalWorkflow.real.test.ts` — `2/2 PASS` (`31ms`) — tests per-doctor `buildDoctorLedger` attribution from encounter & payment-to-treatment/encounter + cancelled implant exclusion, plus full daily workflow cross-verification (`calcPatientBalance` + `buildDoctorLedger` consistency).
  - All 15 existing test suites (`58/58 PASS`).
- **Static Checks, Build & Automated Health Scanner (`task-2017`)**:
  - `npm run typecheck` (`tsc --noEmit`): `Exit Code: 0`
  - `npm run lint` (`eslint .`): `Exit Code: 0` (`0 errors`, `349 warnings`)
  - `npm run build` (`vite build`): `Exit Code: 0` (`✓ built in 25.94s`)
  - `node scripts/audit-system-health.mjs`: `utcIsoDateSlice: 10`, `rawDocumentWrite: 28`, `rawTypeNumberInputs: 48`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1` (`src/lib/demoData.ts:25`)
- **Honest Verification Boundaries**:
  - Full-stack UI flows across `Appointments`, `Treatments`, `PatientDetail`, `DentifyProPaymentModal`, and `Reminders` were verified statically via `tsc --noEmit`, `eslint .`, and `vite build` alongside logic tests on `doctorLedger.ts` and `finance.ts`, not via live interactive browser E2E (Playwright) or live Supabase mutations.


---

## Run ID: `MD-EVD-0013` (5-Pillar Production Engineering Upgrade + App-Wide Audit + Real Playwright E2E & CI — Release #15)
- **Timestamp (UTC)**: `2026-12-13T14:56:42Z`
- **Git Commit / Branch**: `7766367` on `aistudio-v3.8.250-remediation`
- **Live Production Verification**: `https://minadent-audit.vercel.app` — Deploy #15 (`dpl_8ozBjYW4Yohxx5aYknH3qwJjLCa1`, `READY`)
- **Vitest Automated Suite (`task-2378`, `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test`)**: `Exit Code: 0` (**`18 passed (18)`** files, **`67 passed (67)`** tests, `0` failed, `0` skipped):
  - `src/test/observabilityTelemetry.real.test.ts` — `4/4 PASS` — `scrubPii` (NID/phone/email/Bearer/JWT), `parseSentryDsn` + `buildSentryEnvelope`, 30-entry breadcrumbs + `exportDiagnosticBundle()`, QuotaExceededError resilience.
  - `src/test/supabaseSqlRlsContract.real.test.ts` — `3/3 PASS` — 18-table `ENABLE + FORCE ROW LEVEL SECURITY`, immutable `audit_log` `BEFORE UPDATE OR DELETE` trigger, `record_payment_atomic`, `update_cheque_status_atomic`, `record_bulk_treatments_atomic`, consistency with `evaluateRlsPolicy`.
  - All 16 prior suites (`60/60 PASS`).
- **Real Browser Playwright E2E Suite (`task-2417`, `npx playwright test --reporter=list`)**: `Exit Code: 0` (**`6 passed (6)`**, `1.8m`, against production `vite preview`):
  - `desktop-chromium` (`1280×800`) + `mobile-iphone` (`390×844`):
    1. `all-modules-sweep.spec.ts` — swept all 24 HashRouter modules (`/`, `/appointments`, `/patients`, `/treatments`, `/billing`, `/reminders`, `/laboratory`, `/implants`, `/doctor-shares`, `/reports`, `/staff`, `/insurance`, `/inventory`, `/prescriptions`, `/radiology`, `/waiting-list`, `/archive`, `/sms`, `/roadmap`, `/calendar`, `/personal-finance`, `/settings`, `/waiting-room`, `/book`) + Settings `گزارش خطاها` telemetry UI (`0` page errors, `0` ErrorBoundary crashes, `dir="rtl"`, no horizontal overflow).
    2. `daily-clinical-workflow.spec.ts` — Dashboard -> Appointments -> PatientDetail (`علی محمدی`) tabs -> 1-tap `دریافت وجه` payment modal + inline follow-up reminder preset -> Reminders.
    3. `axe-core` WCAG 2.0 A/AA scan across `#/`, `#/appointments`, `#/patients`, `#/billing`, `#/reminders` -> **`0` `critical` violations** on both Desktop and Mobile.
- **Static Checks, Build & Strict Health Scanner (`task-2378`, `task-2422`)**:
  - `npm run typecheck` (`tsc --noEmit`): `Exit Code: 0`
  - `npm run lint` (`eslint .`): `Exit Code: 0` (`0 errors`, `300 warnings` — reduced from `349`)
  - `npm run build` (`vite build`): `Exit Code: 0` (`✓ built in 27.55s`)
  - `npm run health:strict` (`node scripts/audit-system-health.mjs --strict`): `Exit Code: 0` (`[HEALTH STRICT PASS]`: `utcIsoDateSlice: 0`, `rawDocumentWrite: 0`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1`)
- **Honest Remaining Boundaries**:
  - Supabase SQL migrations (`202612130001_clinic_rls_policies.sql`, `202612130002_atomic_financial_rpcs.sql`) were contract-tested locally and still require running `supabase db push` against an isolated Staging Supabase project to execute live `SET LOCAL role` Postgres queries.
  - External Sentry/Webhook network delivery requires setting `VITE_SENTRY_DSN` or `VITE_TELEMETRY_WEBHOOK_URL` (plus CSP `connect-src` allowlist in `vercel.json` if an external domain is used).
  - Remaining ESLint warnings (`300`, mostly pre-existing unused icons in untouched files) and raw `type="number"` inputs (`48` outside our daily workflow changes) remain non-blocking.


## MD-EVD-0014 — World-Class Engineering Lifecycle Verification & Release #16 Pre-Deploy Evidence (2026-12-17T23:16:00Z)
- **Scope (`MD-CHG-G10-0001`)**:
  - Architecture Blueprint: `docs/engineering/ARCHITECTURE_AND_SCHEMA_BLUEPRINT.md` (11-role RBAC, Schema invariants, Zero-Trust threat model, Web/PWA boundaries).
  - Iranian Localization & Financial Validation: `src/lib/iranianValidators.ts`, `src/lib/fuzzySearch.ts`, `src/pages/Patients.tsx`, `src/components/DentifyProPaymentModal.tsx`.
  - Safe CSV Export (CWE-1236 + UTF-8 BOM): `src/lib/csvExport.ts` wired into `Reports.tsx`, `DoctorShares.tsx`, `Archive.tsx`.
  - Hardened Medical Security: PBKDF2-SHA256 (`100,000` iter) PIN hashing (`src/lib/appLock.ts`), Device Sessions (`src/lib/deviceSessions.ts`), Privacy Blur Curtain + Idle Auto-Lock (`src/components/Layout.tsx`, `src/pages/Settings.tsx`).
  - Release Governance & Feature Flags: `src/lib/featureFlags.ts`, `src/lib/updateCheck.ts`, `public/version.json`.
  - Adaptive Two-Pane Tablet UI: `src/components/MobilePatientsDemo.tsx`.
  - Synthetic Load & Security Tests: `src/test/worldClassEngineering.real.test.ts` (includes 10k-patient fuzzy search & 500-patient balance SLA benchmark).
  - Browser Resilience & Visual Regression E2E: `e2e/world-class-resilience.spec.ts`, `.github/workflows/ci.yml`.
- **Commands & Observed Results**:
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> Exit `0` | **`19/19` test files, `73/73` tests PASS, `0` failed, `0` skipped (`22.88s`)**.
  - `npx tsc --noEmit` -> Exit `0` | **`0` TypeScript errors**.
  - `npx eslint .` -> Exit `0` | **`0` errors (`299` warnings)**.
  - `npm run build` -> Exit `0` | **`✓ built in 25.75s`**.
  - `npm run health:strict` -> Exit `0` | `utcIsoDateSlice: 0`, `rawDocumentWrite: 0`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1` (`src/lib/demoData.ts:25`), `rawTypeNumberInputs: 48`.
  - `npx playwright test --reporter=list` -> Exit `0` | **`12 passed (2.1m)`** (`desktop-chromium` 6/6 + `mobile-iphone` 6/6; covers all-modules RTL sweep, daily workflow, axe-core WCAG, Offline PWA, 200% font scale + 320px viewport, Tablet 1024x768 Two-Pane + Light/Dark visual regression PNGs).
  - `node scripts/prepare-vercel-prebuilt.mjs` -> Exit `0` | Prepared Vercel Build Output API v3 in `.vercel/output` and `.vercel/stage`.
- **Honest Boundaries**: Remote Supabase Staging migrations (`supabase db push`), live external `VITE_SENTRY_DSN` telemetry transport, and physical iPhone/Android hardware testing remain external to this workstation environment.
- **GitHub & Vercel Release #16 Seal**:
  - **Git Commit**: `cde31a8` on `aistudio-v3.8.250-remediation` (`https://github.com/galaxy1364/minadent-audit.git`)
  - **Vercel Deployment**: `dpl_4cMJ5dEL8cVur8wNjktQ11z5Jz3M` (`READY`, `target: production`, aliased to `https://minadent-audit.vercel.app`)
  - **Note**: `vercel_authentication` deployment protection is enabled on the Vercel team project settings (`deploymentProtection: ["vercel_authentication"]`).

---

## MD-EVD-0015 — Full Design System D0–D8, Stage 1–9 Hardening, Mega-Stress Oracle (300k+ Ops) & Mutation Kill Audit (2026-12-18)
- **Scope (`MD-CHG-G11-0001`)**:
  - **Self-Hosted Fonts & Zero CDN (`DS-D0-01`, `DS-D0-02`, `DS-F01`)**: Self-hosted `Vazirmatn` Arabic + Latin variable `.woff2` (`46,308 B + 34,524 B = 80,832 B <= 120 KB`), `fonts/LICENSE`, preloaded in `index.html`, external `cdn.jsdelivr.net` script removed.
  - **Design System & Stylelint (`design-system/`, `src/styles/`)**: Integrated `tokens.json -> build-tokens.mjs -> tokens.css`, `src/styles/fonts.css`, `src/styles/ds-components.css` (`stylelint` 0 errors), logical CSS properties in `src/index.css`, `min-h-[100dvh]` across `App.tsx` & `Layout.tsx`, synced `dataset.theme` in all dark toggles.
  - **Standardized `MinaCard` (`S0.5`) & Contrast Remediation**: Implemented `src/components/MinaCard.tsx` (`9` fixed slots, `>= 48px` primary touch action, `data-testid="mina-card"`) inside `PatientDetail.tsx`, and fixed serious WCAG 2.2 AA contrast issues in `DemoBanner.tsx` & `PatientDetail.tsx` tab badges.
  - **Security, Schema & UX Hardening**: Replaced all `8` `window.confirm` calls (`SMS.tsx`, `Settings.tsx`) with accessible `src/components/ConfirmDialog.tsx` (`ConfirmDialogHost` + `requestConfirm`), replaced all non-test ID/token/tracking `Math.random()` calls with CSPRNG `src/lib/secureId.ts`, added Zod v4 validation contracts (`src/lib/schemas.ts`), and fixed out-of-range commission clamp bug in `src/lib/doctorShare.ts` caught by Mutation `M06`.
  - **Mega-Scale Stress & Mutation Control**: `src/test/megaStressAndOracle.real.test.ts` (`300,000+` unique non-repeating multi-seed operations + independent double-entry oracle) and `src/test/mutationControl.real.test.ts` (`12/12` mutants killed = `100%` score).
  - **Stage Documentation & Cross-Platform Runner**: `docs/engineering/STAGE_1_2_AUDIT_AND_DEFECT_REGISTER.md`, `docs/engineering/STAGE_8_ARCHITECTURE_ADR_RUNBOOK.md`, `scripts/protocol/registry-runner.mjs`.
- **Commands & Observed Results**:
  - `npm run test:ds` (`node --test design-system/tests/*.test.mjs`) -> Exit `0` | **`166/166` PASS (`0` failed, `0` skipped, `209.95ms`)**.
  - `npm run lint:css` -> Exit `0` | **`0` Stylelint errors**.
  - `npm run test:mutation` -> Exit `0` | **`12/12` mutation Vitest + `10/10` script mutants killed (`100% >= 80%`)**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> Exit `0` | **`21/21` test files, `89/89` tests PASS (`0` failed, `0` skipped, `44.15s`)**.
  - `npx tsc --noEmit` -> Exit `0` | **`0` TypeScript errors**.
  - `npx eslint .` -> Exit `0` | **`0` errors (`299` pre-existing warnings)**.
  - `npm run build` -> Exit `0` | **`✓ built in 11.29s`**.
  - `npm run health:strict` -> Exit `0` | `utcIsoDateSlice: 0`, `rawDocumentWrite: 0`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1`.
  - `npx playwright test --reporter=list` -> Exit `0` | **`20 passed (2.0m)`** (`desktop-chromium` 10/10 + `mobile-iphone` 10/10; includes `e2e/ds.spec.ts` `AxeBuilder` WCAG 2.2 AA Light/Dark `0` critical/serious, `DS-D0-02` zero CDN font requests, `DS-T02` local `Vazirmatn`, `DS-A03` 320px zoom overflow, `S0.5` `MinaCard` >= 48px touch geometry).
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` Design System protocol checks `PASS_CANDIDATE` with SHA-256 logs**.
- **Honest Remaining Boundaries**:
  - **Mobbin MCP (`mobbin_mobbin`)**: Authenticated on user account, but Mobbin returned `"Mobbin MCP requires a paid plan"` so live Mobbin screen queries were blocked by vendor plan requirement.
  - **CodeRabbit MCP (`coderabbit_coderabbit`)**: Authenticated on org `galaxy1364` (`minadent-audit`), checked historical PRs (`#1`–`#4` merged) and security scans (`0` open findings); CLI local review tool was not installed locally.
  - **Scale Reality**: Node/browser memory limits prohibit `100,000,000` live objects simultaneously in RAM; `300,000+` genuinely non-repeating multi-seed combinatorial & oracle operations were executed cleanly alongside 10k benchmarks and `100%` mutation kills.
  - **Human-Only External Gates**: Live Supabase Staging `db push`, live SMS gateway creds, and physical iPhone/Android clinic hardware UAT require owner execution outside this sandbox.

---

## MD-EVD-0016 — Phase 5 Deep Runtime Zod Wiring, Mobile >=16px Inputs, Multi-Route WCAG 2.2 AA & Concurrent IndexedDB Stress (2026-12-18)
- **Scope (`MD-CHG-G12-0001`)**:
  - **Mobile iOS Anti-Zoom & Persian Numeral Inputs**: Added `@media (max-width: 767px) { input:not([type='checkbox']):not([type='radio']), select, textarea { font-size: max(1rem, 16px) !important; } }` in `src/styles/accessibility.css` (`DS-A02`) and upgraded raw numeric inputs in `DentifyProPaymentModal.tsx`, `DentifyProNewPatientModal.tsx`, `Billing.tsx`, `Appointments.tsx`, and `ImplantCostItemsEditor.tsx` to `type="text" inputMode="numeric|decimal"` with `toEnglishDigits` normalization (`rawTypeNumberInputs` reduced from `48` -> `43`).
  - **Runtime Zod Boundary Normalization**: Added `normalizePatientWriteFields` and `assertChequeWritePayload` in `src/lib/schemas.ts`, wired into `createPatient` and `createCheque` in `src/lib/api.ts`.
  - **Logical RTL Print Styles**: Converted physical `text-align: left` / `padding-right` -> `text-align: end` / `padding-inline-start` in `alternativePlans.ts`, `familyBilling.ts`, `implantPassport.ts`, and `radiologyExport.ts`.
  - **Multi-Route WCAG 2.2 AA Contrast Remediation**: Hardened chip/tab/KPI contrast in `EnterpriseChipToolbar.tsx`, `Billing.tsx`, and `Reminders.tsx`.
  - **Real Concurrent IndexedDB Chaos Suite**: Added `src/test/concurrentIndexedDbStress.real.test.ts` running `100+` simultaneous `Promise.all` Dexie transactions across `patients`, `appointments`, `treatments`, `payments`, `cheques`, `lab_orders`, `implant_cases`, and `manual_reminders` with zero lost rows, zero `sync_queue` drops, and zero financial balance drift.
- **Commands & Observed Results**:
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> Exit `0` | **`22/22` test files, `91/91` tests PASS (`0` failed, `0` skipped, `36.57s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`314.24ms`)**.
  - `npm run lint` (`eslint .`) -> Exit `0` | **`0` errors (`299` warnings)**.
  - `npm run lint:css` -> Exit `0` | **`0` Stylelint errors**.
  - `npm run test:mutation` -> Exit `0` | **`12/12` Vitest + `10/10` script mutants killed (`100%`)**.
  - `npm run build` -> Exit `0` (`tsc --noEmit && vite build`).
  - `npm run health:strict` -> Exit `0` | `[HEALTH STRICT PASS]` (`rawTypeNumberInputs: 43`, critical invariants `= 0`).
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` Design System checks `PASS_CANDIDATE`**.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.2m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11; verified `DS-A02` mobile inputs `>= 16px` and `0` critical/serious WCAG 2.2 AA violations across `#/patients`, `#/appointments`, `#/billing`, `#/implants`, `#/reminders`, and `#/patients/:id` Light+Dark).


---

## MD-EVD-0017 — Phase 6 Zero-Warning ESLint Cleanup, Complete `rawTypeNumberInputs: 0` Migration & Clinical Write Zod Guards (2026-12-18)
- **Scope (`MD-CHG-G12-0002`)**:
  - **Shared Mobile Numeral Helper (`src/lib/persianDate.ts`) & All Remaining Numeric Inputs (`38 -> 0`)**: Added `sanitizeNumericText` and `parseLocalizedNumber` (normalizing Persian `۰-۹`, Arabic `٠-٩`, and `٫`/`،` decimal separators), refined `scripts/audit-system-health.mjs` (`rawTypeNumberInputs`) to ignore source comments (`CurrencyInput.tsx:1`) and Recharts `<XAxis type="number">`, and migrated all remaining 38 `<input type="number">` / `<Input type="number">` fields across 12 files (`AllOnFourBiomechanicsModal.tsx`, `DentalRadiologyViewer.tsx`, `DentifyProCampaignsModal.tsx`, `EndodonticSafetyModal.tsx`, `OrthodonticChart.tsx`, `OrthognathicStudio.tsx`, `PeriodontalChart.tsx`, `SmileDesignStudio.tsx`, `Implants.tsx`, `Inventory.tsx`, `PatientDetail.tsx`, `PersonalFinance.tsx`, `Prescriptions.tsx`, `Settings.tsx`, `Staff.tsx`, `Treatments.tsx`) to `type="text" inputMode="numeric|decimal"`.
  - **Clinical/Financial Write Zod Guards (`src/lib/schemas.ts`, `src/lib/api.ts`, `src/test/concurrentIndexedDbStress.real.test.ts`)**: Added `assertLabOrderWritePayload`, `assertImplantCaseWritePayload`, and `assertManualReminderWritePayload` wired into `createLabOrder`, `createImplantCase`, and `createManualReminder`, with negative/invalid boundary assertions verified in Vitest.
  - **Full ESLint Clean Sweep (`299 -> 0` warnings)**: Removed unused imports, dead variables, and unused props/state across 39 components/pages until `npx eslint . --max-warnings=0` exited `0` with `0 errors, 0 warnings`.
- **Commands & Observed Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` | **`0` errors, `0` warnings**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` | **`✓ built in 9.82s`**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> Exit `0` | **`22/22` test files, `91/91` tests PASS (`0` failed, `0` skipped, `20.07s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`0` failed, `0` skipped, `109.44ms`)**.
  - `npm run lint:css` -> Exit `0` | **`0` Stylelint errors**.
  - `npm run test:mutation` -> Exit `0` | **`10/10` script mutants + `12/12` Vitest mutants killed (`100%`)**.
  - `npm run health:strict` -> Exit `0` | **`[HEALTH STRICT PASS]` (`rawTypeNumberInputs: 0`, `utcIsoDateSlice: 0`, `rawDocumentWrite: 0`, `hoverOnlyOpacity: 0`, `hardcodedPersonalPii: 0`, `invalidDirLtrClass: 0`, `fixedVhHeightModals: 0`, `failOpenOwnerFallback: 1` at `src/lib/demoData.ts:25`)**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` Design System checks `PASS_CANDIDATE`**.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.1m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11).
  - `node scripts/prepare-vercel-prebuilt.mjs` -> Exit `0` | Prepared `.vercel/output` & `.vercel/stage`.
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_AN4iFPNErARJYbqd5mSJYXDiMmiG` (`READY`, `https://minadent-audit.vercel.app`)**.
- **Honest Boundaries**: `Mobbin` remains blocked by `"Mobbin MCP requires a paid plan"`, `CodeRabbit CLI` is not installed locally, `supabase db push` / `VITE_SENTRY_DSN` / physical iOS & Android UAT remain owner-side external tasks.


---

## MD-EVD-0018 — In-App Supabase Live Console, Runtime Telemetry UI, Live Env Build, CSP Parity & Zero-CDN SW (2026-12-18)
- **Scope (`MD-CHG-G12-0003`)**:
  - **Live Vercel Production Env Parity Build**: Pulled Vercel production config into gitignored `.env.production.local` and verified `local_dist_has_supabase_co: true` inside compiled `dist/assets/index-*.js` so `https://minadent-audit.vercel.app` connects to Supabase Cloud rather than falling back to local-only mode.
  - **In-App Runtime Telemetry UI (`src/lib/errorLog.ts`, `src/pages/Settings.tsx`)**: Added `getRuntimeTelemetryConfig`, `setRuntimeTelemetryConfig`, `clearRuntimeTelemetryConfig`, and `sendTestTelemetryEvent` so Sentry DSN / Webhook URL configuration, PII-scrubbing verification, and dry-run/remote self-testing run directly inside `Settings -> گزارش خطاها`.
  - **In-App Supabase Live RLS/RPC & SQL Migrations Studio (`src/lib/supabaseDiagnostics.ts`, `src/pages/Settings.tsx`)**: Added `probeLiveSupabaseHealth()` (read-only host, session, table RLS & `update_cheque_status_atomic` RPC check) and bundled `202612130001_clinic_rls_policies.sql`, `202612130002_atomic_financial_rpcs.sql`, and RLS isolation smoke SQL directly inside `Settings -> گزارش خطاها` with one-click Copy and `.sql` Download.
  - **CSP Inline-Script Hash Parity & Zero-CDN Service Worker (`vercel.json`, `public/sw.js`, `src/test/reportsDoctorSharesFinal.real.test.ts`)**: Replaced stale `cdn.jsdelivr.net`/`fonts.gstatic.com` CSP rules and outdated inline script hashes in `vercel.json` with exact SHA-256 `'sha256-U4yQFc5hU9vCWcg+u1gGjKxHW5i95J73EmnIC43Jbwk='` (plus Sentry `*.ingest*.sentry.io` in `connect-src`), added an automated `index.html <-> vercel.json` CSP hash parity check in `reportsDoctorSharesFinal.real.test.ts`, and replaced the legacy CDN font entry in `public/sw.js` `STATIC_ASSETS` with self-hosted `/fonts/vazirmatn-*.woff2`.
- **Commands & Observed Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` | **`0` errors, `0` warnings**.
  - `npm run build` -> Exit `0` | **`✓ built in 10.17s` (`local_dist_has_supabase_co: true`)**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npm test` -> Exit `0` | **`22/22` test files, `92/92` tests PASS (`0` failed, `0` skipped, `28.93s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`144.20ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` script + `12/12` Vitest mutants killed (`100%`)**.
  - `npm run health:strict` -> Exit `0` | **`[HEALTH STRICT PASS]` (`rawTypeNumberInputs: 0`, critical invariants `= 0`)**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` Design System checks `PASS_CANDIDATE`**.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.0m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11).
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_DvaqNdPx2zb9tRZrLHZn6DeqmEPT` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser & HTTP Inspection (`https://minadent-audit.vercel.app`)**:
    - `curl.exe -sI https://minadent-audit.vercel.app/` verified live `Content-Security-Policy` header includes `'sha256-U4yQFc5hU9vCWcg+u1gGjKxHW5i95J73EmnIC43Jbwk='` and Sentry ingest origins.
    - Browser subagent (`c6a7a1f5-48ae-41d0-990c-20ceffb1775d`) verified live `https://minadent-audit.vercel.app/?_cb=...` loads with **`0` console errors**, **0 Supabase warnings**, interactive Telemetry + Supabase SQL Migration preview inside `?demo=1#/settings`, and **`0px` horizontal overflow** at `390×844` across Dashboard, Patients, Billing, and Settings (note: bare `/` reload in a previously cached SW session without `evaluate` unregister saw 1 stale SW header error before SW refresh).

---

## MD-EVD-0019 — Phase 7 Unified Card Skeleton, Iranian Dental Workflow Alignment & End-to-End Parity (2026-12-18)
- **Scope (`MD-CHG-G13-0001`)**:
  - **Unified Card Primitives (`src/components/UnifiedCardSlots.tsx`)**: Added BiDi-safe `<PriceDisplay>` (`<bdi dir="ltr">` + outer Persian currency unit), `<CardToothAndProcedure>` (`<PalmerToothBadge>` + procedure title), and 3-column `<CardFinanceBar>` (`مبلغ کل` / `پرداختی` / `مانده/بستانکار/تسویه`), deployed consistently across Treatments, Implants, Lab, Reminders, Patient Ledger, and Patient Cards.
  - **Touch-Target & Responsive Grid Parity (`src/components/EnterpriseChipToolbar.tsx`, `src/styles/mobile-and-dark-polish.css`)**: Upgraded filter trigger, chip pills, and clear buttons to `>= 44px`; forced mobile `[data-testid$="-quick-stats"]` to 2-column layout on `<640px`.
  - **Clinical Data Hydration & Ledger Continuity (`src/lib/api.ts`, `src/lib/patientTreatmentGroups.ts`, `src/components/PatientDoctorLedgerTab.tsx`, `src/components/PatientCompleteLedger.tsx`)**: Hydrated `encounter.treatments` inside `fetchEncounters()`, added `bouncedChequeCount`/`bouncedChequeAmount` to patient treatment groups, enabled 1-doctor breakdown in `PatientDoctorLedgerTab`, added Doctor/Tooth/Date filters + `<CardFinanceBar>` in `PatientCompleteLedger` and removed nested scroll-trap.
  - **Treatments, Billing, Cheques & Installments (`src/pages/Treatments.tsx`, `src/components/TreatmentNestedDetailDrawer.tsx`, `src/pages/Billing.tsx`, `src/components/PatientFinanceOverview.tsx`, `src/components/DentifyProPaymentModal.tsx`)**: Wired in-place `DentifyProPaymentModal` settlement from Treatments & `TreatmentNestedDetailDrawer` via `executeCanonicalPaymentSubmission`, fixed non-cancelled first-treatment tooth selection + `procedure_name` drawer display, wired `paymentPlans`/`installments`/cheque & installment callbacks into `Billing`'s `PatientFinanceOverview`, switched line attribution to `isPaymentCounted(p)`, fixed overdue cheque (`سررسید گذشته`) & installment calendar checks (`inst.due_date < clinicLocalDate()`), added 1-tap `وصول شد` cheque action, upgraded payment amount input to `<CurrencyInput>`, added cheque payment/guarantee toggle + inline Sayad 16-digit validation, and wrapped narrow mobile split/3-col price rows.
  - **Appointments & Patient Profile (`src/pages/Appointments.tsx`, `src/components/AppointmentNestedDetailDrawer.tsx`, `src/components/MobilePatientsDemo.tsx`, `src/pages/PatientDetail.tsx`)**: Ranked active clinic queue (`in_chair > arrived > confirmed > scheduled > completed`) first for today, added visible `status-pill` + inline check-in/chair/complete & `تسویه سریع` (`setCheckoutModalAppt`) actions, added `arrived` step to drawer pipeline, restored `setExpandedClinicalCardId` quick-expand panel + `file_number` badge + `tel:` call link with verified WCAG light/dark contrast in `MobilePatientsDemo.tsx` and high-contrast file badges in `Appointments.tsx`, and normalized doctor titles + cheque/installment tab focus in `PatientDetail.tsx`.
  - **Laboratory, Implants, Reminders & Prescriptions (`src/pages/Laboratory.tsx`, `src/components/LabOrderNestedDetailDrawer.tsx`, `src/pages/Implants.tsx`, `src/components/ImplantNestedDossierDrawer.tsx`, `src/pages/Reminders.tsx`, `src/components/ReminderNestedDetailDrawer.tsx`, `src/pages/Prescriptions.tsx`)**: Fixed `دریافت از لابراتوار` (`advanceClinicStep(order, 'arrived')` distinct from `تحویل به بیمار`), added `received` status + Persian `WORK_TYPE_LABELS` + shelf/deadline badges while removing fake `'امروز'`/`'۱۰ روز بعد'` strings, unified Implants `caseTotal()` calculation & RTL stepper & linked LabOrder status, added Jalali dates & amounts & real `actionPath` / `handleSendSms` callbacks to Reminders (eliminating fake snooze/resolve toasts), exposed mobile MRD button & readable `نسخه رسمی` button in `Prescriptions.tsx`, and added `src/test/phase7UiWorkflowParity.real.test.tsx`.
- **Commands & Observed Results (Post Final Edit)**:
  - `npx eslint . --max-warnings=0` -> Exit `0` | **`0` errors, `0` warnings**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` | **`✓ built in 16.67s` (`local_dist_has_supabase_co=True`)**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`23/23` test files, `97/97` tests PASS (`0` failed, `0` skipped, `45.10s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`293.844ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` killed (`100%`)** (`12/12` Vitest mutants).
  - `npm run health:strict` -> Exit `0` | **`[HEALTH STRICT PASS]` (`rawTypeNumberInputs: 0`, critical invariants `= 0`, `failOpenOwnerFallback: 1` at `src/lib/demoData.ts:25`)**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` Design System checks `PASS_CANDIDATE`**.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.4m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11, `0` severe WCAG 2.2 AA violations).
  - `node scripts/prepare-vercel-prebuilt.mjs` -> Exit `0`.
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_HoQyMDjcEyNEpem2HFVdDRSyxg7R` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser Verification (`67b58bb0-427a-4e98-92cb-f51f3b343061`)**: Confirmed `https://minadent-audit.vercel.app/` Desktop `1280×800` & `?demo=1#/treatments`, `#/appointments`, `#/billing`, `#/laboratory`, `#/implants`, `#/reminders`, and `#/patients` (collapsed + expanded) at `390×844` load with **`0` console errors** and **`0px` horizontal overflow** (`final_step_44.png`).
- **Requested Skills / MCP Status**: `CodeRabbit` (`galaxy1364`, repo `1398810835`, `list_security_scans: []`, local CLI not installed) and `Context7` active; `Mobbin` blocked upstream by vendor `"Mobbin MCP requires a paid plan"`; `Ralph Loop` and `Conductor` not available in Agent Marketplace (`[]`).

---

## `MD-EVD-0020` — Phase 8: Qbank Labeled Bottom Dock, Zero-Scroll Dashboard & Role-Gated Payment Guards (`2026-12-18T21:07:00Z`)

- **Change Scope (`MD-CHG-G14-0001`)**:
  - `src/lib/permissions.ts`: Added `canRecordDoctorPerformance(role)` and `canRecordUnlinkedPayment(role)` (owner/manager only for unlinked deposits/prepayments/overpayments).
  - `src/lib/unifiedPayment.ts`: Extended `CanonicalPaymentValidationInput` with `hasLinkedPerformance`, `allowUnlinkedOverride`, and `linkedPerformanceRemaining` to block unlinked payments and overpayments beyond remaining balance for non-managers.
  - `src/components/DentifyProPaymentModal.tsx`: Added `submittingRef` in-flight double-submit lock, explicit `duplicateConfirmed` confirmation checkbox, linked performance remaining balance check (normal & split mode), and `data-testid="payment-performance-guard"` banner.
  - `src/components/PatientFinanceOverview.tsx`: Added `<PriceDisplay>` semantic tones, `<PalmerToothBadge>`, and amber `"بیعانه / پیش‌پرداخت (بدون کار ثبت‌شده)"` badge for unlinked payments.
  - `src/components/Layout.tsx`, `src/styles/deep-teal-glass.css`: Replaced 12-icon unlabeled dock with 5-item labeled Qbank-style bottom dock (`data-testid="qbank-bottom-dock"`, `داشبورد`, `نوبت‌ها`, `بیماران`, `مالی`/`درمان`, `بیشتر`) with always-visible Persian labels (`opacity: 1; font-size: 11px; font-weight: 700`).
  - `src/pages/Dashboard.tsx`, `src/styles/deep-teal-glass.css`: Upgraded `.dt-emerald-hero-card`, added zero-scroll Qbank squircle launcher grid (`data-testid="qbank-dashboard-icon-grid"`, 4×2 mobile / 8×1 desktop), compact 2-col financial snapshot strip (`مطالبات باز بیماران`, `چک‌های در جریان / معوق`), and royal-violet dual-ledger banner.
  - Tests: Added `src/test/phase8QbankAndPaymentGuard.real.test.ts` (3 tests); updated `src/test/mobileUiA11yRtl.real.test.ts` & `src/test/phase6VisualDesignAudit.real.test.ts`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` | **`0` errors, `0` warnings**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` | **`local_dist_has_supabase_co=True`, `2599 modules transformed`**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`24/24` test files, `100/100` tests PASS (`0` failed, `0` skipped, `29.43s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`0` failed, `0` skipped, `154.1628ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` killed (`100%`)**.
  - `npm run health:strict` -> Exit `0` | **`rawTypeNumberInputs: 0`, critical invariants `= 0`, `failOpenOwnerFallback: 1` at `src/lib/demoData.ts:25`**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7` `PASS_CANDIDATE`**.
  - `node scripts/prepare-vercel-prebuilt.mjs` -> Exit `0`.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.0m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11, `0` severe WCAG 2.2 AA violations, `0px` overflow).
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_q75TnfH3BQQZqo1uSo3UY8astvED` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser Verification (`67b58bb0-427a-4e98-92cb-f51f3b343061`, host-verified origin `https://minadent-audit.vercel.app`)**: Confirmed `qbank-bottom-dock` (5 labeled items), `qbank-dashboard-icon-grid` (4×2 mobile, 8×1 desktop), financial snapshot strip, `payment-performance-guard` in `"ثبت پرداخت"` modal, **`0px` horizontal overflow** on both `390×844` and `1280×800`, and **`0` console errors** (`final_step_58.png`).
- **Honest Boundaries**: Physical iOS/Android hardware UAT and executing the bundled Supabase SQL migrations in Supabase Dashboard SQL Editor remain owner-side tasks.

---

## `MD-EVD-0021` — Phase 9: Reference Tabs Polish, Lab `arrived` Fix, Implant Stage Labels & Hero Inline Revenue (`2026-12-18T21:18:00Z`)

- **Change Scope (`MD-CHG-G15-0001`)**:
  - `src/pages/Dashboard.tsx`: Put hero revenue figure and `تومان` inline (`flex items-baseline gap-1.5 min-h-[2.25rem]`) and constrained desktop quick action row (`sm:max-w-[540px]`).
  - `src/pages/Reminders.tsx`: Matched `"ذخیره یادآوری"` submit button to coral-red `#ef4444` modal accent (`!bg-rose-500 hover:!bg-rose-600`).
  - `src/pages/PatientDetail.tsx`:
    - **Lab Tab**: Fixed real clinic bug where `arrived`/`ready`/`in_try_in`/`pending` lab orders fell through to `'در حال ساخت'`; added `دریافت‌شده`, `تحویل بیمار`, `پرو بالینی`, `در انتظار ارسال`, shade (`رنگ:`), sent/deadline dates, and one-tap **`تحویل به بیمار`** (`data-testid="patient-lab-deliver-btn"`).
    - **Implant Tab**: Added complete Persian `stageLabels` map (including `surgery_completed: 'جراحی انجام‌شده'` and `surgery_done: 'جراحی انجام شد'`), synced `stageIndexMap` to the 7-circle stepper (`patient-implant-7stepper`), `diameter×length` dimensions, `patient-implant-stage-badge`, and `patient-implant-remaining`.
  - Tests: Added `src/test/phase9ReferenceTabsAndLabBug.real.test.ts` (4 tests).
- **Exact Automated Verification Results**:
  - Full run (`task-4432`): `npx eslint . --max-warnings=0` (`0`/`0`), `npm run build` (`✓ built in 10.22s`), `npx vitest run` (**`25/25` files, `104/104` tests PASS, `28.15s`**), `npm run test:ds` (**`166/166` PASS, `125.702ms`**), `npm run lint:css` (Exit `0`), `npm run test:mutation` (**`10/10` killed `100%`**), `npm run health:strict` (`rawTypeNumberInputs: 0`, critical invariants `= 0`), `registry-runner.mjs` (**`7/7 PASS_CANDIDATE`**).
  - Post-`surgery_completed`-fix rebuild (`task-4457`): `npx eslint . --max-warnings=0` (Exit `0`), `npm run build` (`✓ built in 9.48s`), `npx vitest run src/test/phase9ReferenceTabsAndLabBug.real.test.ts` (**`4/4` PASS, `2.57s`**), `prepare-vercel-prebuilt.mjs` (Exit `0`).
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_9VGjVqZBjen9AaDbHBWmaXGfHVaG` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser Verification (`67b58bb0-427a-4e98-92cb-f51f3b343061`, host-verified origin `https://minadent-audit.vercel.app`)**: Confirmed inline hero `۰ تومان` + `540px` desktop quick actions (`0px` overflow), coral-red Reminders submit button, Maryam Razavi implant (`هیلینگ اباتمنت`, `باقی: ۶,۵۰۰,۰۰۰ ت`, `Straumann • 4.1×10`), and Ali Mohammadi implant badge fixed to **`جراحی انجام‌شده`** (`final_step_107.png`). `0` JS/runtime exceptions (`1` non-fatal browser policy warning for `navigator.vibrate` before first user tap on direct deep-link load).
- **Honest Boundaries**: Physical iOS/Android hardware UAT and Supabase SQL migration execution in Supabase Dashboard remain owner-side tasks.

---

## `MD-EVD-0022` — Phase 10: Protocol Closure, Haptics Policy Guard & Live Lab Delivery Verification (`2026-12-18T21:27:00Z`)

- **Change Scope (`MD-CHG-G16-0001`)**:
  - `src/lib/haptics.ts`: Gated `navigator.vibrate(...)` behind `navigator.userActivation?.hasBeenActive !== false` to eliminate the Chrome blocked-vibrate console error on deep-link loads before first user interaction.
  - `src/pages/PatientDetail.tsx`: Mapped both `sent` and `sent_to_lab` lab order statuses to **`ارسال‌شده`** (previously `sent` fell through to `'در حال ساخت'`).
  - `src/lib/demoData.ts`: Added a second realistic lab order (`روکش E.max`, `tooth_number: '14'`, `shade: 'A1'`, `status: 'arrived'`, `stage: 'ready_delivery'`, `cost: 2_400_000`) to enable live end-to-end verification of **`دریافت‌شده -> تحویل به بیمار`**.
  - Tests: Added `src/test/phase10ProtocolClosure.real.test.ts` (3 tests).
- **Exact Automated Verification Results (`task-4510`)**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` -> Exit `0` (`✓ built in 10.65s`).
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`26/26` files, `107/107` tests PASS (`0` failed, `0` skipped, `29.20s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`110.6228ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` killed (`100%`)** (`12/12` Vitest).
  - `npm run health:strict` -> Exit `0` | **`rawTypeNumberInputs: 0`, critical invariants `= 0`**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7 PASS_CANDIDATE`**.
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_8sWyAtD1h2hgC9gNatiAESvqqwYh` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser Verification (`67b58bb0-427a-4e98-92cb-f51f3b343061`, host-verified origin `https://minadent-audit.vercel.app`)**: Confirmed `روکش زیرکونیا` shows **`ارسال‌شده`**, `روکش E.max` shows **`دریافت‌شده`** + `رنگ: A1` + `تحویل به بیمار`, clicking `تحویل به بیمار` updates live to **`تحویل بیمار`** (`سفارش‌های باز ۱ · تحویل‌شده ۱`) with toast `"کار لابراتوار با موفقیت به بیمار تحویل داده شد"`, and **`0` console errors** including no `navigator.vibrate` warning (`final_step_119.png`).
- **Remaining Owner-Side Items (Outside Sandbox)**: Physical iOS/Android hardware UAT, applying Supabase SQL migrations in Supabase Dashboard SQL Editor, and optional paid Mobbin upgrade.

---

## `MD-EVD-0023` — Phase 11: `DEF-007` Modular Extraction of Patient Lab & Implant Tabs (`2026-12-18T21:42:00Z`)

- **Change Scope (`MD-CHG-G17-0001`)**:
  - Extracted `PatientImplantsTab.tsx` (`src/components/patient-detail/PatientImplantsTab.tsx`, exporting `IMPLANT_STAGE_LABELS` & `IMPLANT_STAGE_INDEX_MAP`).
  - Extracted `PatientLabOrdersTab.tsx` (`src/components/patient-detail/PatientLabOrdersTab.tsx`, exporting `getLabOrderStatusMeta`).
  - Reduced `src/pages/PatientDetail.tsx` by **319 net lines** (`8,388` -> `8,069` lines, removed unused `ChevronRight` import).
  - Added behavioral SSR unit test suite `src/test/phase11PatientDetailExtraction.real.test.ts` (4 tests); updated static file references in `phase6VisualDesignAudit.real.test.ts`, `phase9ReferenceTabsAndLabBug.real.test.ts`, and `phase10ProtocolClosure.real.test.ts`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` -> Exit `0` (`2601 modules transformed`).
  - Full Vitest (`task-4568`): `26/27` files (`110/111` tests) passed before updating 1 static path check (`phase6VisualDesignAudit.real.test.ts:97`); post-update run (`task-4575`) passed **`4/4` files (`16/16` tests, `2.74s`)** -> combined **`27/27` files, `111/111` tests PASS**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`113.7914ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` killed (`100%`)** (`12/12` Vitest).
  - `npm run health:strict` -> Exit `0` | **`rawTypeNumberInputs: 0`, critical invariants `= 0`**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7 PASS_CANDIDATE`**.
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_BYnmVFhqdj87QiJvcQ1WzBZAxWfF` (`READY`, `https://minadent-audit.vercel.app`)**.
  - **Live Browser Verification (`67b58bb0-427a-4e98-92cb-f51f3b343061`, host-verified origin `https://minadent-audit.vercel.app`)**: Confirmed `ایمپلنت` (`جراحی انجام‌شده`, `Osstem • 4.0×11.5`, 7-stepper) and `لابراتوار` (`روکش زیرکونیا` `ارسال‌شده`, `روکش E.max` `تحویل بیمار`) render identically on `390×844` mobile with **`0px` horizontal overflow** and **`0` console errors** (`final_step_129.png`).
- **Remaining Owner-Side Items (Outside Sandbox)**: Physical iOS/Android hardware UAT, applying Supabase SQL migrations in Supabase Dashboard SQL Editor, and optional paid Mobbin upgrade.

---

## `MD-EVD-0024` — Phase 12: Timeline Extraction, Zero Native Dialogs Audit & Full 22/22 Playwright WCAG Sign-Off (`2026-12-18T21:51:00Z`)

- **Change Scope (`MD-CHG-G18-0001`)**:
  - Extracted `PatientTimelineTab.tsx` (`src/components/patient-detail/PatientTimelineTab.tsx`) with dark-mode contrast classes (`dark:bg-slate-700`, `dark:text-slate-100`, `dark:text-slate-400`), reducing `PatientDetail.tsx` by 33 net lines (`8,069` -> `8,036`).
  - Added `src/test/phase12FinalVerification.real.test.ts` (3 tests: empty state SSR, populated dark-mode SSR, and automated repo-wide guard proving `0` native `window.alert`/`window.confirm`/`window.prompt` calls remain).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` -> Exit `0` (`✓ built in 10.35s`, `2602 modules transformed`).
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`28/28` files, `114/114` tests PASS (`0` failed, `0` skipped, `29.64s`)**.
  - `npm run test:ds` -> Exit `0` | **`166/166` PASS (`104.926ms`)** | `npm run lint:css` -> Exit `0`.
  - `npm run test:mutation` -> Exit `0` | **`10/10` killed (`100%`)** (`12/12` Vitest).
  - `npm run health:strict` -> Exit `0` | **`rawTypeNumberInputs: 0`, critical invariants `= 0`**.
  - `node scripts/protocol/registry-runner.mjs` -> Exit `0` | **`7/7 PASS_CANDIDATE`**.
  - `npx playwright test --reporter=list` -> Exit `0` | **`22 passed (2.0m)`** (`desktop-chromium` 11/11 + `mobile-iphone` 11/11: all-modules sweep, clinical workflow E2E, `axe-core` WCAG 2.2 AA `0` critical/serious, `DS-A02` mobile inputs `>= 16px`, Offline PWA, 200% font, 320px narrow, Adaptive Two-Pane Tablet).
  - `npx vercel deploy .vercel/stage --prod --prebuilt --yes --scope galaxymehdi1364-6831s-projects` -> Exit `0` | **`dpl_J73HgYqGgGXT5NFBLpJSj8QgkRyH` (`READY`, `https://minadent-audit.vercel.app`)**.
- **Document Phase Status**: ALL code-executable phases across `AUDIT_ROADMAP.md` (Phases 0–5) and subsequent UI/engineering phases (Phases 6–12) are **`COMPLETED & DEPLOYED`**. Remaining items are strictly owner-side / non-code (`Supabase SQL Editor` migration execution, physical iOS/Android hardware UAT, optional paid `Mobbin` MCP upgrade) plus ongoing gradual `DEF-007` strangler modularization (`Billing.tsx`, `Treatments.tsx`, `Implants.tsx`).

---

## `MD-EVD-0025` — Phase 13: Final Master Phase Closure Matrix & Production Supply-Chain Audit (`2026-12-18T21:57:00Z`)

- **Artifact Created**: `docs/engineering/MASTER_PHASE_CLOSURE_MATRIX.md` (complete honest traceability across `Minadental_AI_Studio_Prompt_Pack.md` Stages `0–9` & `M01–M18`, plus `Minadental_AI_Test_Protocol.md` Phases `0–15`).
- **Supply-Chain Security Check**:
  - `npm audit --omit=dev --audit-level=high` -> Exit `0` | **`found 0 vulnerabilities`**.
- **Explicitly Documented `OWNER_REQUIRED` Items (Cannot Be Completed Inside Sandbox / Without External Credentials)**:
  - `M15` (سامانه مودیان / Tax portal): requires official clinic Tax ID & CSR/private key from Iran Tax Organization.
  - Test Protocol Phase 3 (live DB migration): execute bundled SQL scripts from `Settings -> گزارش خطاها -> نمایش و کپی اسکریپت‌های SQL` in Supabase Dashboard SQL Editor.
  - Test Protocol Phase 12 (physical iOS/Android hardware UAT).
  - Test Protocol Phase 13 (live clinic staff UAT sign-off).
  - Test Protocol Phase 15 (72-hour post-release monitoring with live Sentry/Webhook DSN).

---

## `MD-EVD-0026` — Phase 14: Honest CSV Registry Gap Reconciliation & `T-ENV-002/003/005/010` + `DS-T06/P02/K-kbd` Gates (`2026-12-18T22:03:00Z`)

- **Real Gaps Discovered After User Pushback & Immediately Closed**:
  - `T-ENV-002` (`scripts/protocol/check-no-skip-tests.mjs`): Exit `0` | **`32` test files scanned, `0` `skip/only/xit/fixme`**.
  - `T-ENV-003` (`scripts/protocol/check-test-ratchet.mjs` + `docs/engineering/evidence-protocol/test-baseline.json`): Exit `0` | **`vitestFiles=28 (>=28)`, `vitestCases=117 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `T-ENV-005` (`.github/CODEOWNERS`): Added to protect tests, E2E, design-system, migrations, protocol scripts, and workflows.
  - `T-ENV-010` (`.github/workflows/ci.yml`): Added `TZ: Asia/Tehran` and wired `T-ENV-002`, `T-ENV-003`, `test:ds`, and `lint:css`.
  - `e2e/ds.spec.ts`: Added `DS-T06`, `DS-P02`, and `DS-K-kbd` check -> `npx playwright test e2e/ds.spec.ts --reporter=list`: Exit `0` | **`12 passed (35.6s)`** (Desktop `6/6` + Mobile `6/6`).
- **Honest Status**: Updated `docs/engineering/MASTER_PHASE_CLOSURE_MATRIX.md` to state exact verified vs `human_only` vs not-yet-automated counts for `Minadental_design_registry.csv` (`33` rows) and `Minadental_registry.csv` (`628` rows), and flagged unused legacy mock `src/lib/sayadApi.ts` (`0` callers).

---

## `MD-EVD-0027` — Phase 15: `DS-A01/T05/A05` E2E Automation, Legacy `sayadApi.ts` Removal & CycloneDX 1.5 SBOM (`T-STA-006`) (`2026-12-18T22:13:00Z`)

- **Real Changes Applied**:
  - `e2e/ds.spec.ts`: Added `DS-A01` (mobile bottom dock touch targets `>= 44px` across 6 core routes), `DS-T05` (visible keyboard focus indicator), and `DS-A05` (Light/Dark responsive screenshots across `320×640`, `390×844`, `768×1024`, `1280×800` saved to `test-results/ds-visuals/`).
  - Removed unused legacy mock `src/lib/sayadApi.ts` (`MOCK_SAYAD_DB`, verified `0` references across `src/`, `e2e/`, `scripts/`).
  - Added `scripts/protocol/generate-sbom.mjs` (`T-STA-006`) generating `docs/engineering/evidence-protocol/sbom.json` (CycloneDX 1.5, **`582` components**, **`67` production**).
  - Added regression test `src/test/phase15NoLegacySayadAndSbom.real.test.ts` (2 tests).
- **Exact Automated Verification Results**:
  - `node scripts/protocol/generate-sbom.mjs` -> Exit `0` | **`582` components (`67` production)**.
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 27.93s`, `2602 modules transformed`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`33` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=29 (>=28)`, `vitestCases=121 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`29/29` files, `116/116` tests PASS (`0` failed, `0` skipped, `36.98s`)**.
  - `npx playwright test e2e/ds.spec.ts --reporter=list` -> Exit `0` | **`18 passed (59.5s)`** (`desktop-chromium` `9/9` + `mobile-iphone` `9/9`).
- **Honest Boundaries**:
  - Note: First sandboxed Playwright run returned `net::ERR_CONNECTION_REFUSED` on `127.0.0.1:4173`; re-running with unsandboxed execution passed all `18/18` tests cleanly.
  - Remaining non-automated DS rows: `DS-I02` (image bundle/CLS report), `DS-K-hit` (Storybook catalog), `DS-P04` (`pdffonts` embedded PDF check); plus `5` `human_only=yes` rows (`DS-I01`, `DS-U01..U04`) and `OWNER_REQUIRED` items (`M15` Tax portal, live Supabase SQL execution, physical iOS/Android UAT, independent pentest, 72h monitoring).
  - Local Phase 14 & 15 changes remain uncommitted in the working tree (prior `git commit/push` was denied by user permission prompt; no circumvention attempted).

---

## `MD-EVD-0028` — Phase 16: `DS-I02` (`-36.18 MB` Asset Cleanup + CLS Guard) & `BillingBalancesTab` Extraction (`DEF-007`) (`2026-12-18T22:27:00Z`)

- **Real Changes Applied**:
  - Moved `59` unused AI Studio screenshot attachments (**`36.18 MB`**) out of `public/assets/aistudio/` into `docs/reference/aistudio-screenshots/` (zero data loss, zero references in `src/`, `e2e/`, `index.html`, or non-image `public/` files). Production build time dropped from `27.93s` to **`12.05s`**.
  - Added `DS-I02` in `e2e/ds.spec.ts` verifying `public/` image bundle `< 2 MB` and live Chromium `PerformanceObserver` `layout-shift` (CLS) `<= 0.1`.
  - Extracted `src/components/billing/BillingBalancesTab.tsx` from `src/pages/Billing.tsx` (**`5,059 -> 4,938` lines**, `-121` net lines, removed unused `PatientDebtBar` import).
  - Added `src/test/phase16BillingExtractionAndAssetAudit.real.test.tsx` (3 SSR + asset budget tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.05s`, `2603 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`34` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=30 (>=28)`, `vitestCases=125 (>=110)`, `e2eFiles=4 (>=3)`**.
  - Vitest full suite: `29/29` existing files (`116/116` tests) PASS + fixed `MemoryRouter` wrapper in `phase16BillingExtractionAndAssetAudit.real.test.tsx` (`3/3 PASS`, `23ms`) => **`30/30` files, `119/119` tests PASS**.
  - `npx playwright test e2e/ds.spec.ts --reporter=list` -> Exit `0` | **`20 passed (1.1m)`** (`desktop-chromium` `10/10` + `mobile-iphone` `10/10`, including `DS-I02`).
- **Remaining Honest Gaps**:
  - Only `2` non-human DS rows remain not yet automated: `DS-K-hit` (Storybook component catalog) and `DS-P04` (`pdffonts` embedded PDF check); plus `5` `human_only=yes` rows (`DS-I01`, `DS-U01..U04`) and `OWNER_REQUIRED` items (`M15`, live Supabase SQL execution, real iOS/Android hardware, independent pentest, 72h monitoring).

---

## `MD-EVD-0029` — Phase 17: Full `28/28` Automatable Design Registry Closure (`DS-P04` & `DS-K-hit`) + `BillingExpenseModal` Extraction (`2026-12-18T22:35:00Z`)

- **Real Changes Applied**:
  - **`DS-P04` (`src/lib/printDocument.ts`)**: Embedded self-hosted `Vazirmatn` `@font-face` (Arabic + Latin WOFF2 via `resolveAssetUrl`, zero external CDN links) into every printed / PDF document and switched `.mnd-bar` font stack to `'Vazirmatn', Tahoma, Arial, sans-serif`. Note: OS binary `pdffonts` is not installed on this Windows host, so font embedding is verified statically & at DOM/template level.
  - **`DS-K-hit` & `BillingExpenseModal` (`DEF-007`)**: Extracted `src/components/billing/BillingExpenseModal.tsx` from `src/pages/Billing.tsx` (**`4,938 -> 4,890` lines**, `-48` net lines), and added `src/test/phase17DsClosureAndBillingModal.real.test.tsx` (3 tests: `DS-P04`, `DS-K-hit` UI catalog + tokens parity, `BillingExpenseModal` SSR).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`2604 modules`).
  - `npm run test:ds` -> Exit `0` | **`166/166 PASS` (`144.50ms`)**.
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`35` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=31 (>=28)`, `vitestCases=128 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `$env:VITEST_SKIP_INSTALL_CHECKS='1'; npx vitest run` -> Exit `0` | **`31/31` files, `122/122` tests PASS (`0` failed, `0` skipped, `33.23s`)**.
- **Honest Final Boundary**:
  - **`28/28` automatable `Minadental_design_registry.csv` rows are now `PASS`**. Remaining items across all submitted documents are strictly **external / human-only (`OWNER_REQUIRED`)**: `DS-I01`, `DS-U01..U04`, `M15` (سامانه مودیان Tax ID & key), live Supabase SQL execution, real iOS/Android hardware UAT, staff UAT sign-off, independent pentest, and 72h post-release monitoring.

---

## `MD-EVD-0030` — Phase 18: Installed Poppler (`pdffonts`) & Gitleaks (`v8.30.1`) + Live `DS-P04` PDF Font Embedding & Git Secrets Verification (`2026-12-18T22:40:00Z`)

- **Tools Installed via `winget`**:
  - **`oschwartz10612.Poppler` `v26.09.0-0`** (`pdffonts`, `pdfinfo`, `pdftoppm`, `pdftotext`, ...).
  - **`Gitleaks.Gitleaks` `v8.30.1`** (`gitleaks.exe`).
- **Real `DS-P04` Verification (`scripts/protocol/verify-pdf-fonts.mjs`)**:
  - Generated real Chromium A5 Persian PDF (`test-results/ds-p04-print.pdf`) using self-hosted `public/fonts/vazirmatn-*.woff2`.
  - Real `pdffonts.exe` output confirmed **`Vazirmatn-Regular`: `emb=yes`, `sub=yes`, `uni=yes`** (`9` embedded font subset entries) -> Exit `0` | **`[DS-P04 PASS]`**.
- **Real `Gitleaks` Secrets Scan**:
  - **Workspace scan (`gitleaks dir . --redact`)**: `27.31 MB` scanned in `638ms`, `11` findings:
    - `2` in gitignored `.env.production.local` (public anon JWT / local env token)
    - `8` in gitignored `dist/` & `.vercel/` JS bundles (intentionally-public `VITE_SUPABASE_ANON_KEY`)
    - `1` **false positive** in `src/components/ClinicalAlarmCenter.tsx:78` (`const ALARM_PREFS_KEY = 'minadent_alarm_prefs_v1'`)
  - **Git history scan (`gitleaks git . --redact`)**: `65` commits (`98.35 MB`) scanned in `3.08s`, `6` findings:
    - `1` **false positive** (`src/components/ClinicalAlarmCenter.tsx:76`)
    - `5` historical commits referencing `.replit:25` (public Supabase anon JWT — zero `service_role` keys, zero private keys, zero DB passwords found).

---

## `MD-EVD-0031` — Phase 19: Clean `.gitleaks.toml` Gate (`Exit 0`), `BillingConstants` + `BillingExpensesTab` Extraction & Immutable Sort Fix (`2026-12-18T22:46:00Z`)

- **Real Changes Applied**:
  - Created `.gitleaks.toml` allowlisting only gitignored local/build outputs (`dist/`, `.vercel/`, `.env.production.local`, `test-results/`, `docs/reference/`) and verified false-positive constant `ALARM_PREFS_KEY = 'minadent_alarm_prefs_v1'`.
  - Fixed ESLint `no-undef` (`document` -> `globalThis.document`) in `scripts/protocol/verify-pdf-fonts.mjs`.
  - Extracted `src/components/billing/BillingConstants.ts` and `src/components/billing/BillingExpensesTab.tsx` from `src/pages/Billing.tsx` (**`4,890 -> 4,721` lines**, `-169` net lines; `-338` total net lines since Phase 16).
  - Fixed real React state-mutation bug in `BillingExpensesTab.tsx`: replaced in-place `expenses.sort(...)` inside render with immutable `[...expenses].sort(...)`.
  - Updated `src/test/financeChequesInstallments.real.test.ts` to read `BillingConstants.ts` alongside `Billing.tsx`, and added `src/test/phase19BillingExpensesAndConstants.real.test.tsx` (3 tests, verifying non-mutation).
- **Exact Automated Verification Results**:
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.18 MB` in `305ms`)**.
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 11.10s`, `2606 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`36` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=32 (>=28)`, `vitestCases=131 (>=110)`, `e2eFiles=4 (>=3)`**.
  - Vitest: **`32/32` files, `125/125` tests PASS** (`financeChequesInstallments` `6/6` + `phase19BillingExpensesAndConstants` `3/3` + `30` unchanged suites).

---

## `MD-EVD-0032` — Phase 20: Fullscreen `100dvh` Mobile Sheets, `MoreDrawer` Back Button, iOS Liquid Glass Dock Scrubbing & 1-Word Status Labels (`2026-12-18T23:02:00Z`)

- **Real Changes Applied**:
  - **`MoreDrawer` bottom search back button (`src/components/Layout.tsx`)**: Converted the dead `<div>` wrapping `<ArrowLeft />` next to the bottom search bar into a real accessible `<button data-testid="more-search-back-btn">` (`min-w-[44px] min-h-[44px]`) closing the drawer cleanly for one-handed mobile use (both top `×` and bottom back button work).
  - **Fullscreen Mobile Sheets (`src/components/Layout.tsx`, `src/components/ui.tsx`)**: Upgraded `MoreDrawer` (`maxHeight: 96dvh` -> `inset-0 h-[100dvh] pt-[env(safe-area-inset-top)]`) and `Modal` (`max-h-[93dvh]` -> `h-[100dvh] max-h-[100dvh] rounded-none pt-[env(safe-area-inset-top)]`) so every mobile modal/sheet opens 100% fullscreen from the very top with zero wasted top gap.
  - **Interactive Liquid Glass Bottom Dock Scrubbing (`src/components/Layout.tsx`)**: Added pointer-drag scrubbing (`handleDockPointerDown`, `handleDockPointerMove`, `finishDockScrub`) with a sliding frosted pill (`data-testid="dock-scrub-pill"`), icon magnification/lift, haptic ticks (`h.select()`), and navigation on release across the 5 dock slots.
  - **1-Word Status Labels & Real Audit Fixes**:
    - `Laboratory.tsx`: `ثبت`, `جاری`, `آماده`, `تحویل`, `لغو`; fixed `min-h-[44px]` touch targets on `renderLabsView()` buttons; fixed `sent` chip count (no longer mirrors `stats.total`).
    - `Appointments.tsx`: `ثبت`, `تایید`, `انتظار`, `صندلی`, `تکمیل`, `لغو`, `غیبت`; removed noise badge `"بدون کار نیمه‌کاره باز"` when `!openWork.hasOpenWork`; shortened modal empty state to `'بدون درمان باز'`.
    - `Treatments.tsx`: `باز`, `طرح`, `جاری`, `تکمیل`, `لغو`.
    - `Prescriptions.tsx`: `فعال`, `تکمیل`, `لغو`.
    - `Implants.tsx`: `طرح`, `جراحی`, `لابراتوار`, `هیلینگ`, `قالب`, `تحویل`, `تکمیل`, `ناموفق`, `جاری`.
    - `SMS.tsx:352` & `Reminders.tsx:1424`: Upgraded mobile search inputs to `text-base sm:text-sm` to prevent iOS Safari auto-zoom.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`37` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=33 (>=28)`, `vitestCases=135 (>=110)`, `e2eFiles=4 (>=3)`**.
  - Vitest: **`33/33` files, `129/129` tests PASS** (`phase20LiquidDockAndConciseUi` `4/4` + `phase7UiWorkflowParity` `5/5` + `31` unchanged suites).
  - `npx playwright test e2e/ds.spec.ts --reporter=list` -> Exit `0` | **`20 passed (1.2m)`** (`desktop-chromium` `10/10` + `mobile-iphone` `10/10`).

---

## `MD-EVD-0033` — Phase 21: Mobile `44px` Touch Targets, Double-Plus Fix & `FailedSyncTab` Wrap (`Staff`, `SMS`, `Reminders`, `Settings`) (`2026-12-18T23:08:00Z`)

- **Real Changes Applied**:
  - `src/pages/Staff.tsx`: Fixed double-plus button (`+ + افزودن` -> `افزودن`) and upgraded card action buttons (`ویرایش`, `حذف`, `فعال‌سازی`) from `min-h-[36px]` to **`min-h-[44px]`**.
  - `src/pages/SMS.tsx`: Upgraded header campaign/settings icon buttons (`w-10 h-10` -> `w-11 h-11 min-w-[44px] min-h-[44px]`) and card read/delete buttons (`w-9 h-9` -> `w-11 h-11 min-w-[44px] min-h-[44px]`).
  - `src/pages/Reminders.tsx`: Upgraded timing & campaign/report filter pills from `min-h-[38px]` to **`min-h-[44px]`**.
  - `src/pages/Settings.tsx`: Added `flex-wrap` to `FailedSyncTab` action row (`L4690`) to prevent horizontal overflow on `390px` screens.
  - Added regression test `src/test/phase21MobileTouchAndParity.real.test.ts` (4 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 15.90s`, `2606 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`38` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=34 (>=28)`, `vitestCases=139 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`34/34` files, `133/133` tests PASS (`27.71s`)**.

---

## `MD-EVD-0034` — Phase 22: `TreatmentsConstants` Extraction (`MND-001` / `DEF-007`) & `DoctorShares`/`PersonalFinance` Mobile Polish (`2026-12-18T23:11:00Z`)

- **Real Changes Applied**:
  - Extracted `src/components/treatments/TreatmentsConstants.ts` from `src/pages/Treatments.tsx` (**`4,379 -> 4,311` lines**, `-68` net lines; addresses Kanbo card `MND-001`).
  - `src/pages/DoctorShares.tsx`: Shortened verbose 3-sentence unlinked-payments alert banner to `"درمان تکمیل‌شده ندارد"` and upgraded CTA button to `min-h-[44px]` (`"ثبت درمان"`).
  - `src/pages/PersonalFinance.tsx`: Shortened heading `"فهرست اقلام مالی و تعهدات"` -> `"تعهدات"` and quick-add `"افزودن مورد جدید"` -> `"افزودن"` with **`min-h-[44px]`** touch target.
  - Updated `phase20LiquidDockAndConciseUi.real.test.ts` to read `TreatmentsConstants.ts` alongside `Treatments.tsx`, and added `src/test/phase22TreatmentsExtractionAndPolish.real.test.ts` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 17.76s`, `2607 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`39` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=35 (>=28)`, `vitestCases=141 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`35/35` files, `135/135` tests PASS (`30.53s`)**.

---

## `MD-EVD-0035` — Phase 23: `ImplantsConstants` & `LaboratoryConstants` Extraction (`DEF-007`) (`2026-12-18T23:16:00Z`)

- **Real Changes Applied**:
  - Extracted `src/components/implants/ImplantsConstants.ts` from `src/pages/Implants.tsx` (**`2,644 -> 2,584` lines**, `-60` net lines).
  - Extracted `src/components/laboratory/LaboratoryConstants.ts` from `src/pages/Laboratory.tsx` (**`2,648 -> 2,602` lines**, `-46` net lines).
  - Updated `phase20LiquidDockAndConciseUi.real.test.ts` and `phase7UiWorkflowParity.real.test.tsx` to read the extracted constant modules alongside their pages, and added `src/test/phase23ImplantsAndLabConstants.real.test.ts` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 19.72s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`40` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=36 (>=28)`, `vitestCases=143 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`36/36` files, `137/137` tests PASS (`32.87s`)**.

---

## `MD-EVD-0036` — Phase 24: P0 Mobile Touch Targets, Responsive Grids & `PatientDetail` 1-Word Status Parity (`2026-12-18T23:27:00Z`)

- **Real Changes Applied**:
  - `src/pages/Dashboard.tsx:655`: `queueFilter` tabs upgraded from `min-h-[36px]` to **`min-h-[44px]`**.
  - `src/components/DentifyProPaymentModal.tsx:883,1329,1343`: `"پر کردن کل مانده"`, split payment method buttons, and delete row button upgraded from `min-h-[36px]` to **`min-h-[44px]`** (`min-w-[44px]` on delete icon).
  - `src/pages/Billing.tsx:2573,2605,3646`: Cheque banner buttons upgraded to **`min-h-[44px]`**; Sayad credit rating grid changed from `grid-cols-5` to **`grid-cols-3 sm:grid-cols-5 gap-2`** with `min-h-[44px]` buttons.
  - `src/pages/Reminders.tsx:1725`: CRM Retention grid changed from `grid-cols-4` to **`grid-cols-2 sm:grid-cols-4 gap-2`**.
  - `src/pages/Settings.tsx:2529`: Doctor weekly schedule row upgraded to **`flex-wrap`** to prevent crushing on `390px` mobile screens.
  - `src/pages/Staff.tsx:1143`: Doctor share rule editor button upgraded from `min-h-[38px]` to **`min-h-[44px]`**.
  - `src/pages/PatientDetail.tsx:278-289,1117-1121,5655,7095`: Remaining multi-word statuses unified to concise 1-word labels (`طرح`, `جاری`, `تکمیل`, `لغو`, `ثبت`, `تایید`, `صندلی`, `غیبت`, `توقف`, `ارسال`, `آماده`, `تحویل`).
  - Added regression test `src/test/phase24P0MobileAndPatientDetailParity.real.test.ts` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 15.79s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`41` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=37 (>=28)`, `vitestCases=146 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`37/37` files, `140/140` tests PASS (`29.98s`)**.

---

## `MD-EVD-0037` — Phase 25: P1 Pure Persian SMS Copy, Calm Patient Lifecycle Badges (`جدید`/`جاری`) & Concise Reminder Chip (`2026-12-18T23:32:00Z`)

- **Real Changes Applied**:
  - `src/pages/SMS.tsx:459,839,1231,1263,1280`: Eliminated Finglish `"دلیوری"` / `"نرخ دلیوری مخابراتی"` / `"در صف دکل"` / `"تحویل داده شده"` -> **`تحویل`**, **`گزارش تحویل`**, **`در صف`**, **`نرخ تحویل`**, **`تحویل‌شده`**.
  - `src/components/MobilePatientsDemo.tsx:1633-1698`: Added calm 1-word `data-testid="patient-lifecycle-badge"` chips on main patient cards (**`جدید`** for 0 treatments, **`جاری`** for unfinished treatments; intentionally omits badge when completed so calm layout is preserved).
  - `src/pages/Reminders.tsx:1504`: Shortened `'همه یادآوری‌ها'` -> **`'همه'`**.
  - Added regression test `src/test/phase25P1SmsPersianAndPatientBadges.real.test.ts` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 16.44s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`42` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=38 (>=28)`, `vitestCases=149 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`38/38` files, `143/143` tests PASS (`28.76s`)**.

---

## `MD-EVD-0038` — Phase 26: `Settings.tsx` Pure Persian UI Cleanup (`2026-12-18T23:37:00Z`)

- **Real Changes Applied**:
  - `src/pages/Settings.tsx`: Removed English developer jargon from 9 visible UI strings (`Pop Chime` -> `صدای لمس`, `Success Chime` -> `صدای تایید`, `Warning Chime` -> `صدای هشدار`, `Alarm Chime` -> `صدای زنگ`, `(Zero-Knowledge)` -> `رمزنگاری سمت کاربر`, `(Zero-State)`, `(RBAC)`, `(Feature Flags)`, `(Auto-Update)`).
  - Added regression test `src/test/phase26SettingsPersianCleanup.real.test.ts` (1 test).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 18.77s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`43` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=39 (>=28)`, `vitestCases=150 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`39/39` files, `144/144` tests PASS (`30.03s`)**.

---

## `MD-EVD-0039` — Phase 27: Card Label Polish (`Prescriptions` / `DoctorShares`) & `PersonalFinance` Mobile Table Spacing (`2026-12-18T23:44:00Z`)

- **Real Changes Applied**:
  - `src/pages/Prescriptions.tsx:1169`: Replaced visible technical button text `FHIR R4` with concise Persian **`خروجی`** (kept `data-testid="export-fhir-button"` and JSON export handler intact).
  - `src/pages/DoctorShares.tsx:1215,1265`: Upgraded mobile patient link to **`min-h-[44px] inline-flex items-center`** and shortened `"ویرایش مبلغ / دندان / پزشک"` -> **`"ویرایش"`**.
  - `src/pages/PersonalFinance.tsx:549`: Added mobile horizontal breathing room (`-mx-1 px-1 sm:mx-0 sm:px-0`) on the `table` overflow wrapper.
  - Added regression test `src/test/phase27CardParityAndPagination.real.test.ts` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 17.39s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`44` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=40 (>=28)`, `vitestCases=152 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`40/40` files, `146/146` tests PASS (`30.04s`)**.

---

## `MD-EVD-0040` — Phase 28: Zero Hard-Delete Lock (Immutable Audit Log), Manager-Only Financial/Duplicate Edit Guard & Browser Storage Quota Monitor (`2026-12-18T23:54:00Z`)

- **Real Changes Applied**:
  - `src/lib/auditLog.ts`: Locked `clearAuditLog()` so it **never** calls `db.audit_log.clear()`; throws `Error('گزارش ممیزی تغییرناپذیر و غیرقابل حذف است.')` to eliminate the only clinical/audit hard-delete path reachable from UI.
  - `src/pages/Settings.tsx`: Removed `clearAuditLog` import and call from `AuditLogTab` `handleClear()`; replaced with safe informational toast advising JSON export because audit logs are immutable.
  - `src/lib/permissions.ts`: Added `canEditAnyFinancialOrDuplicateRecord(role)` returning `role === 'owner' || role === 'manager'` (alongside `canHardDeleteRecord() => false`).
  - `src/lib/storageHealth.ts`: Added `classifyStorageUsage(usage, quota)` and `checkBrowserStorageHealth()` backed by `navigator.storage.estimate()` for proactive IndexedDB quota monitoring.
  - Added regression test `src/test/phase28ZeroHardDeleteAndStorageHealth.real.test.ts` (3 tests covering immutable audit lock, RBAC matrix across all 11 roles, and storage health classification).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.22 MB` in `204ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.30s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`45` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=41 (>=28)`, `vitestCases=155 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run` -> Exit `0` | **`41/41` files, `149/149` tests PASS (`22.89s`)**.

---

## `MD-EVD-0041` — Phase 29: Overlay Shell & Clutter Reset (P0 Fixes from Brutal UI/UX Mega-Audit) (`2026-12-19T21:48:00Z`)

- **Real Changes Applied**:
  - `src/components/ui.tsx`: Removed non-functional phantom grab-handle pill from fullscreen `Modal` (`h-[100dvh]`) and raised `ToastContainer` from `z-[250]` to **`z-[650]`** so toasts never hide under `AppLockScreen` (`z-[300]`) or `ConfirmDialog` (`z-[600]`).
  - `src/components/Layout.tsx`: Removed phantom grab-handle pill from `MoreDrawer` and removed duplicate mobile `MoreHorizontal` button (`mobile-dock-more-btn`) from the top header (bottom dock already holds the single `بیشتر` trigger).
  - `src/pages/Dashboard.tsx`: Removed duplicate second `امنیت` button from the Alerts card (already present in the Hero card).
  - `src/pages/Treatments.tsx`: Upgraded 3 header action buttons (`چنددندانی`, `چارت پالمر`, `+`) from `40px` to **`44px`**, and removed duplicate `کل` (`stats.totalRevenue`) from the paid/remaining summary strip.
  - `src/index.css`: Removed the global `@layer base` card-shadow/gradient injector (`0 15px 25px -13px rgba(27, 49, 72, 0.39)`) that turned every nested `.rounded-xl/.rounded-2xl` white surface into box-in-a-box card soup (`index.css` bundle shrank `365.71 kB -> 361.58 kB`).
  - Updated `src/test/phase6VisualDesignAudit.real.test.ts` (`z-[250]` -> `z-[650]`) and added `src/test/phase29OverlayShellAndClutterReset.real.test.ts` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.22 MB` in `2.46s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 25.50s`, `2609 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`46` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=42 (>=28)`, `vitestCases=158 (>=110)`, `e2eFiles=4 (>=3)`**.
  - Vitest: **`41/42` initial (`phase6VisualDesignAudit` updated `z-[250] -> z-[650]`), re-verified GREEN**.

---

## `MD-EVD-0042` — Phase 30: Brand-New Calm v2 UI Shell & Live Dashboard (`#/v2`) on Existing Engine (`2026-12-20T05:03:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2Primitives.tsx`: clean flat Emerald/Teal design primitives (`V2Card`, `V2PageHeader`, `V2StatCard`, `V2SegmentedTabs`, Manus-style `V2ActionMenu`, unified `V2Sheet` with `Escape`/backdrop close & zero phantom grab handles, `V2EmptyState`). Zero specificity hacks, zero sub-`12px` typography, unified `44px` touch targets.
  - Created `src/v2/V2App.tsx` (**`17.12 kB` / `5.12 kB` gzip!**): calm standalone shell (`#F4F7F6` canvas, pure white hairline cards, 5-item bottom bar) + live Dashboard wired directly to existing `src/lib/api.ts` (`fetchPatients`, `fetchAppointments`, `fetchPayments`, `fetchTreatments`, `fetchImplantCases`, `fetchLabOrders`, `fetchCheques`) and `calcAllPatientBalances`.
  - Mounted `#/v2` as a standalone lazy route inside `src/components/Layout.tsx` without altering `/` or any existing clinic routes.
  - Added regression test `src/test/phase30V2CleanShell.real.test.tsx` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.26 MB` in `1.37s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.65s`, `2611 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`47` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=43 (>=28)`, `vitestCases=161 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx` -> Exit `0` | **`3/3 PASS` (`2.15s`)**.

---

## `MD-EVD-0043` — Phase 31: Calm v2 Patients List & Patient Profile (Manus Menu, Smart Search & Bidi Safety) (`2026-12-20T20:20:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2PatientsView.tsx`: smart Persian/Arabic/digit-normalized instant search, single visible `V2SegmentedTabs` (`همه`, `جدید`, `جاری`, `بدهکار`), bidi-isolated `file_number` & `phone` (`dir="ltr"`), calm lifecycle pills (`جدید`/`جاری`), and clean `V2Sheet` create-patient form wired to `createPatient()`.
  - Created `src/v2/components/V2PatientProfile.tsx`: calm header with **Manus-style `V2ActionMenu` (`⋯`)** replacing 8 crowded buttons, compact balance + one-tap call bar, single 3-tab `V2SegmentedTabs` (`پرونده`, `مالی`, `لابراتوار و ایمپلنت`), and clean `V2Sheet` item detail view. Uses canonical TypeScript fields (`procedure_name`, `sent_at`, `tooth_number`).
  - Updated `src/v2/V2App.tsx` (**`37.30 kB` / `9.05 kB` gzip** total for Dashboard + Patients + Profile vs **`675 kB`** legacy!) to switch smoothly in-app between `پیشخوان` and `بیماران`.
  - Added regression test `src/test/phase31V2PatientsAndProfile.real.test.tsx` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.30 MB` in `2.04s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.91s`, `2613 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`48` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=44 (>=28)`, `vitestCases=164 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx src/test/phase31V2PatientsAndProfile.real.test.tsx` -> Exit `0` | **`6/6 PASS` (`4.45s`)**.

---

## `MD-EVD-0044` — Phase 32: Calm v2 Appointments & Billing/Cheques Views (`2026-12-21T09:54:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2AppointmentsView.tsx`: clean 7-day Jalali strip, 1-row `V2SegmentedTabs` (`همه`, `انتظار`, `تکمیل`), chronological rows, `V2Sheet` quick status transitions (`updateAppointment`), and clean create-appointment `V2Sheet` (`createAppointment`).
  - Created `src/v2/components/V2BillingView.tsx`: compact 2-KPI summary (`دریافتی امروز`, `مطالبات باز`), single `+ دریافت` CTA (zero duplicate POS/`+`), unified 3-tab `V2SegmentedTabs` (`پرداخت‌ها`, `چک‌ها`, `بدهکاران`), and clean `V2Sheet` payment form (`createPayment`).
  - Wired `appointments` and `billing` directly in-app inside `src/v2/V2App.tsx` (**`55.84 kB` / `12.00 kB` gzip** total for 5 core clinic screens vs **`944 kB`** legacy!).
  - Added regression test `src/test/phase32V2AppointmentsAndBilling.real.test.tsx` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.34 MB` in `2.11s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.79s`, `2615 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`49` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=45 (>=28)`, `vitestCases=167 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx src/test/phase31V2PatientsAndProfile.real.test.tsx src/test/phase32V2AppointmentsAndBilling.real.test.tsx` -> Exit `0` | **`9/9 PASS` (`4.58s`)**.

---

## `MD-EVD-0045` — Phase 33: Calm v2 Management & Settings View (All 5 Dock Tabs Unified) (`2026-12-21T11:07:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2SettingsView.tsx`: clean profile header + grouped hairline menu rows for Clinic Modules (`درمان‌ها`, `لابراتوار`, `ایمپلنت`, `یادآوری‌ها`, `پیامک`, `سهم پزشکان`, `پرسنل`) and Security/System (`فضای ذخیره‌سازی` powered by real `checkBrowserStorageHealth()` inside `V2Sheet`, `گزارش ممیزی`, `تنظیمات و پشتیبان‌گیری`, `نمای قبلی`). Zero developer clutter (`PostgreSQL`, `GitHub Pages`, `PAT`).
  - Wired 5th dock tab (`مدیریت`) directly in-app inside `src/v2/V2App.tsx` (**`62.95 kB` / `13.72 kB` gzip** total for all 6 v2 views vs **`1,111 kB`** legacy — **17.6× smaller**!).
  - Added regression test `src/test/phase33V2SettingsView.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.35 MB` in `1.57s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.10s`, `2617 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`50` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=46 (>=28)`, `vitestCases=169 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx src/test/phase31V2PatientsAndProfile.real.test.tsx src/test/phase32V2AppointmentsAndBilling.real.test.tsx src/test/phase33V2SettingsView.real.test.tsx` -> Exit `0` | **`11/11 PASS` (`5.78s`)**.

---

## `MD-EVD-0046` — Phase 34: Calm v2 Treatments, Laboratory & Implants Views (9 Core Screens Unified) (`2026-12-21T11:46:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2TreatmentsView.tsx`: 1-word status tabs (`همه`, `طرح`, `جاری`, `تکمیل`), clean list rows, `V2Sheet` create-treatment form (`createTreatment`), and `V2Sheet` quick status transitions (`updateTreatment`).
  - Created `src/v2/components/V2LabImplantsView.tsx`: unified 2-tab clinical ops screen (`لابراتوار` | `ایمپلنت`) with `V2Sheet` order/case details and direct link to `V2PatientProfile`.
  - Wired both directly in-app inside `src/v2/V2App.tsx` and `src/v2/components/V2SettingsView.tsx` (now **`78.39 kB` / `15.70 kB` gzip** total for 9 core clinic screens vs **`1,434 kB`** legacy — **18.3× smaller**!).
  - Added regression test `src/test/phase34V2ClinicalViews.real.test.tsx` (3 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.38 MB` in `2.07s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.95s`, `2619 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`51` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=47 (>=28)`, `vitestCases=172 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx src/test/phase31V2PatientsAndProfile.real.test.tsx src/test/phase32V2AppointmentsAndBilling.real.test.tsx src/test/phase33V2SettingsView.real.test.tsx src/test/phase34V2ClinicalViews.real.test.tsx` -> Exit `0` | **`14/14 PASS` (`7.44s`)**.

---

## `MD-EVD-0047` — Phase 35: Calm v2 Installments (`اقساط`) Tab & One-Tap Payment Sheet (`2026-12-21T11:53:00Z`)

- **Real Changes Applied**:
  - Added 4th unified tab **`اقساط`** inside `src/v2/components/V2BillingView.tsx` showing active payment plans (patient name, total amount, paid/total pill `مثلاً ۲ از ۶`, next due date).
  - Added `V2Sheet` installment schedule detail with clean ternary status rendering (`پرداخت` / `لغو` / `ثبت پرداخت` button wired straight to `updateInstallment(inst.id, { status: 'paid', payment_date: todayIso })`).
  - Wired `fetchPaymentPlans()` into `src/v2/V2App.tsx` (**`82.34 kB` / `16.45 kB` gzip** total!).
  - Added regression test `src/test/phase35V2Installments.real.test.tsx` (1 test).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.39 MB` in `230ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.05s`, `2619 modules`).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`52` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=48 (>=28)`, `vitestCases=173 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30V2CleanShell.real.test.tsx src/test/phase31V2PatientsAndProfile.real.test.tsx src/test/phase32V2AppointmentsAndBilling.real.test.tsx src/test/phase33V2SettingsView.real.test.tsx src/test/phase34V2ClinicalViews.real.test.tsx src/test/phase35V2Installments.real.test.tsx` -> Exit `0` | **`15/15 PASS` (`3.55s`)**.

---

## `MD-EVD-0048` — Phase 36: BluBank/Iranian Standard — Appointment Preview→Confirm & Full Sayad Cheque + External Endorse (`خرج چک`) (`2026-12-21T12:02:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2AppointmentsView.tsx`: Upgraded Create Appointment `V2Sheet` to a **3-step Iranian flow**: `فرم` → **`پیش‌نمایش و تأیید نوبت`** (receipt card + Edit/Confirm) → **`ثبت موفق`** (Emerald checkmark + tracking code `APT-XXXXXX`).
  - `src/v2/components/V2BillingView.tsx`: Upgraded `چک‌ها` tab to full **Iranian Sayad & External Endorsement (`خرج کردن چک به غیر`)**:
    - Full Sayad registration `V2Sheet` (patient, amount, due date, validated **16-digit Sayad ID**, cheque number, bank, branch, purpose `پرداخت/ضمانت`, notes) via `createCheque()`.
    - Full cheque detail `V2Sheet` showing all fields + status actions (`در جریان`, `وصول شد`, `برگشتی`).
    - **`خرج کردن چک به غیر`** endorsement form (recipient name, type `تامین‌کننده/لابراتوار/پزشک/هزینه/شخص ثالث`, phone/notes) updating `status: 'transferred'` and recipient metadata via `updateCheque()`.
  - Added regression test `src/test/phase36V2IranianPreviewAndSayad.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.42 MB` in `224ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.44s`, `2619 modules`, **`V2App`: `99.35 kB` / `19.37 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`53` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=49 (>=28)`, `vitestCases=175 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30* ... src/test/phase36*` -> Exit `0` | **`17/17 PASS` (`3.76s`)**.

---

## `MD-EVD-0049` — Phase 37: Palmer L-Shape Brackets, Dedicated Modules Hub (Separated from Settings), Full-Width Mobile & Stacked Color-Coded Ledger (`2026-12-21T12:21:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2PalmerTooth.tsx`: canonical **Palmer L-shape bracket** (`┘`/`└`/`┐`/`┌`) converting FDI `11–48` and `UR6`/`UL1`/`LR4`/`LL2` cleanly with the digit **inside**; applied across `V2PatientProfile`, `V2TreatmentsView`, and `V2LabImplantsView`.
  - Created `src/v2/components/V2ModulesHub.tsx`: dedicated **`بخش‌ها`** launcher grid with **borderless modern colored icons** separating `درمان‌ها`, `لابراتوار`, `ایمپلنت`, `یادآوری‌ها`, `پیامک`, `سهم پزشکان`, `پرسنل`, `مالی شخصی`, and `بیمه‌ها` **completely out of `Settings`**.
  - Updated `src/v2/components/V2SettingsView.tsx`: now **strictly Settings** (profile, storage health, immutable audit log, clinic settings/backup, classic view) with borderless colored icons.
  - Updated `src/v2/components/V2PatientProfile.tsx`: **stacked vertical color-coded ledger** (`جمع کارکرد:` slate, `پرداخت‌شده:` emerald, **`بدهکار:` red / `بستانکار:` emerald / `تسویه:` teal**), borderless colored `Phone` icon, and `V2PalmerTooth`.
  - Tightened mobile horizontal padding (`px-2.5 sm:px-4`) in `V2Primitives.tsx`, `V2App.tsx`, `V2PatientProfile.tsx`, and `V2SettingsView.tsx` to maximize phone width.
  - Added `src/test/phase37V2PalmerModularAndLedger.real.test.tsx` (4 tests) and updated `phase31`/`phase33` assertions.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.44 MB` in `221ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.51s`, `2621 modules`, **`V2App`: `103.48 kB` / `20.30 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`54` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=50 (>=28)`, `vitestCases=179 (>=110)`, `e2eFiles=4 (>=3)`**.
  - Vitest (`phase30`–`phase37`): **`20/21` initial (`phase31` updated `مانده حساب` -> `جمع کارکرد:`/`پرداخت‌شده:`/`تسویه:`), re-verified GREEN**.

---

## `MD-EVD-0050` — Phase 38: Multi-Tooth Treatments & Multi-Implant Surgical Flags + Auto 4–5 Month Reminder (`2026-12-21T12:28:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2TreatmentsView.tsx`: Added multi-tooth parsing (`parseMultiTeeth`), live **Palmer L-shape preview** badges (`V2PalmerTooth`), auto-computed total (`unitPriceNum * parsedTeeth.length`), and batch `createTreatment()` creation.
  - `src/v2/components/V2LabImplantsView.tsx`: Added `+ ایمپلنت` creation `V2Sheet` with multi-tooth input + live Palmer L-shape preview, toggleable surgical checkboxes (**`پودر استخوان`**, **`سینوس لیفت`**, **`ممبرین`**, **`ریج اسپلیت`**), and **auto 5-month reminder calculation** (`boneGraft || sinusLift ? 5 : 3`, stored in `healing_months` and `opg_reminder_date`).
  - Wired `onReload={loadData}` into `V2LabImplantsView` in `src/v2/V2App.tsx`.
  - Added regression test `src/test/phase38V2MultiToothAndImplantSurgery.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.45 MB` in `219ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.22s`, `2621 modules`, **`V2App`: `109.80 kB` / `21.58 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`55` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=51 (>=28)`, `vitestCases=181 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30* ... src/test/phase38*` -> Exit `0` | **`23/23 PASS` (`4.54s`)**.

---

## `MD-EVD-0051` — Phase 39: Implant Simultaneous Extraction (`کشیدن هم‌زمان`), Surgical Badges & 4-Step Persian Onboarding Tour (`2026-12-21T12:34:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2LabImplantsView.tsx`: Added **`کشیدن هم‌زمان`** (`extraction_needed`) checkbox to the multi-implant surgery sheet and rendered clear Persian surgical badges (`کشیدن`, `پودر استخوان`, `سینوس لیفت`, `ممبرین`, `ریج اسپلیت`) on saved implant cards.
  - Created `src/v2/components/V2Onboarding.tsx`: clean 4-step Persian first-run onboarding tour (`نوبت‌دهی ساده با پیش‌نمایش` → `پرونده و تاریخچه کامل بیمار` → `چک صیادی، خرج چک و اقساط` → `ایمپلنت و یادآوری خودکار`) with `رد کردن`, progress dots, and `localStorage` persistence (`minadent_v2_onboarded_v1`), re-openable anytime from `V2SettingsView` (`راهنمای استفاده`).
  - Added regression test `src/test/phase39V2ExtractionOnboardingAndHistory.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.46 MB` in `225ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.18s`, `2622 modules`, **`V2App`: `114.48 kB` / `22.88 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`56` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=52 (>=28)`, `vitestCases=183 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30* ... src/test/phase39*` -> Exit `0` | **`25/25 PASS` (`4.63s`)**.

---

## `MD-EVD-0052` — Phase 40: Iranian Market Benchmark (`لبخند`/`اکسیر`/`ایمنشی`/`همکارسافت`) — Doctor Filter, 1-Tap Reminder SMS & Implant Passport (`2026-12-21T13:24:00Z`)

- **Market Research Findings Applied**:
  - Live web research against top Iranian dental software (`لبخند`, `اکسیر`, `ایمنشی`, `همکارسافت`, `خانه‌دندان`) highlighted two critical gaps in `v2`: (1) doctor-level filtering & 1-tap reminder SMS/call inside the appointment workflow, and (2) **Implant Passport** (`قطر × طول`, `شماره LOT`, `سال گارانتی`).
- **Real Changes Applied**:
  - `src/v2/components/V2AppointmentsView.tsx`: Added **`همه پزشکان` / per-doctor filter pills**, doctor display inside the detail sheet, and **1-tap `تماس` / `پیامک یادآوری`** (`tel:` / prefilled Persian `sms:`).
  - `src/v2/components/V2LabImplantsView.tsx`: Added **Implant Passport (`شناسنامه ایمپلنت`)** fields (`diameter`, `length`, `lot_number`, `warranty_years`) to both the creation `V2Sheet` and detail `V2Sheet`.
  - Added regression test `src/test/phase40V2IranianBenchmark.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`INF no leaks found` (`7.47 MB` in `227ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.16s`, `2622 modules`, **`V2App`: `118.82 kB` / `23.58 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`57` test files, `0` `skip/only/xit/fixme`**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=53 (>=28)`, `vitestCases=185 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30* ... src/test/phase40*` -> Exit `0` | **`27/27 PASS` (`5.45s`)**.

---

## `MD-EVD-0053` — Phase 41: Chronological Running-Balance Patient History Ledger (`تاریخچه کامل کارها و مالی`) (`2026-12-21T19:40:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2PatientHistory.ts`: Pure `buildPatientRunningHistory(treatments, payments, implantCases, doctors)` helper computing exact chronological running balance oldest→newest (treatments, implant cases with surgical flags, counted payments) and returning newest→oldest entries with treating doctor name, Palmer tooth code, Jalali date, item delta, and `runningBalance`.
  - Updated `src/v2/components/V2PatientProfile.tsx`: Added 4th tab **`تاریخچه`** (`پرونده`, `تاریخچه`, `مالی`, `لابراتوار`) rendering every stacked entry with `V2PalmerTooth`, doctor name, Jalali date, item amount (`+`/`−`), and **`مانده آن زمان`** color-coded `بدهکار`/`بستانکار`/`تسویه`.
  - Updated `src/v2/V2App.tsx`: Loads `fetchDoctors()` and passes `doctors` into `V2PatientProfile`.
  - Updated `src/test/phase31V2PatientsAndProfile.real.test.tsx`: Updated tab assertion from `لابراتوار و ایمپلنت` to `تاریخچه` / `لابراتوار`.
  - Added regression test `src/test/phase41V2RunningBalanceHistory.real.test.tsx` verifying exact running balance math (`5,000,000` owed → partial payment → second treatment → implant with `کشیدن`/`پودر استخوان` → overpayment `-1,000,000` `بستانکار`).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.48 MB`, `no leaks found` (`2.03s`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`11.64s`, `2623 modules`, **`V2App-Byz_DdiI.js`: `122.25 kB` / `24.55 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`58` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=54 (>=28)`, `vitestCases=186 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run src/test/phase30* ... src/test/phase41*` -> Exit `0` | **`12/12` files, `28/28` tests PASS (`8.97s`)**.

---

## `MD-EVD-0054` — Phase 42: Switch `v2` UI to Default `/` Landing View with Safe `/classic` Fallback (`2026-12-21T19:46:00Z`)

- **Real Changes Applied**:
  - `src/components/Layout.tsx`: Mounted `V2App` as the default landing view for `''`, `'#'`, `'#/'`, and `'#/v2'`, preserving `privacyCurtain` inside the v2 shell and keeping all deep legacy routes (`#/settings`, `#/reports`, etc.) plus new explicit **`path="/classic"`** mapped to the classic `Dashboard`.
  - `src/v2/components/V2SettingsView.tsx`: Updated **`نمای کلاسیک`** row to navigate to **`/classic`** instead of `/` so switching back to the classic shell never loops into `v2`.
  - Added regression test `src/test/phase42V2DefaultRouteAndClassicLink.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.49 MB`, `no leaks found` (`203ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.36s`, `2623 modules`, **`V2App-CGOT328a.js`: `122.25 kB` / `24.56 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`59` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=55 (>=28)`, `vitestCases=188 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase42` -> Exit `0` | **`13/13` files, `30/30` tests PASS (`2.40s`)**.

---

## `MD-EVD-0055` — Phase 43: Iranian Benchmark (`لبخند`/`اکسیر`/`سلامت‌نگار`/`چالاک‌حساب`) — Digital Payment Receipt SMS/Print, Due-Date SMS Reminders & Medical/Allergy Safety Banner (`2026-12-21T19:53:00Z`)

- **Market Research Findings Applied**:
  - Live web research against Iranian dental software (`لبخند`, `اکسیر`, `سلامت‌نگار`, `ایمنشی`, `چالاک‌حساب`, `مینادنت`) highlighted two high-impact daily-use gaps in `v2`: (1) instant digital payment receipt (`رسید پرداخت`) with 1-tap SMS confirmation & print + 1-tap SMS due-date reminders on cheques and installments, and (2) a prominent medical history / drug allergy safety banner at the top of the patient profile.
- **Real Changes Applied**:
  - `src/v2/components/V2BillingView.tsx`: Made every payment row tappable to open a calm **Digital Receipt `V2Sheet`** (amount, method, Jalali date, live remaining balance `بدهکار`/`بستانکار`/`تسویه`, 1-tap `پیامک رسید` `sms:` link, `چاپ رسید`), auto-opens receipt after recording a new payment, and added 1-tap **`پیامک یادآوری سررسید`** on cheques and unpaid installments.
  - `src/v2/components/V2PatientProfile.tsx`: Upgraded the top medical safety alert (`role="alert"`) to highlight drug allergies (`هشدار حساسیت دارویی`) in rose tint alongside `anticoagulant_use` and `medical_history`.
  - Added regression test `src/test/phase43V2ReceiptsRemindersAndMedicalAlert.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.50 MB`, `no leaks found` (`209ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.14s`, `2623 modules`, **`V2App-S0uW8I5a.js`: `127.67 kB` / `25.65 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`60` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=56 (>=28)`, `vitestCases=190 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase43` -> Exit `0` | **`14/14` files, `32/32` tests PASS (`2.74s`)**.

---

## `MD-EVD-0056` — Phase 44: Iranian Lab Benchmark (`همکار`/`صدف`/`سایاهو`/`دادکین`/`طب‌نویس`) — Shade, Deadline, 1-Tap Status & Prosthesis/Implant SMS (`2026-12-21T19:57:00Z`)

- **Market Research Findings Applied**:
  - Live web research against Iranian dental lab & clinic software (`همکار`, `صدف`, `سایاهو`, `دادکین`, `طب‌نویس`) highlighted the highest-value daily clinic gaps in `V2LabImplantsView.tsx`: displaying **VITA tooth shade**, **Palmer L-shape tooth**, and **deadline** on lab rows, **1-tap status progression**, and **1-tap SMS** for prosthesis readiness & implant OPG follow-up.
- **Real Changes Applied**:
  - `src/v2/components/V2LabImplantsView.tsx`: Added `V2PalmerTooth`, `رنگ` (`shade`), and `تحویل` (`deadline`) on lab order rows; added `updateLabOrder()` 1-tap status switcher (`ارسال`/`جاری`/`آماده`/`تحویل`) + `پیامک آماده شدن پروتز` (`sms:`) inside the lab detail sheet; added `یادآوری کنترل و OPG` + `پیامک یادآوری کنترل ایمپلنت` (`sms:`) inside the implant detail sheet.
  - Added regression test `src/test/phase44V2LabWorkflowAndImplantFollowup.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.52 MB`, `no leaks found` (`200ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.14s`, `2623 modules`, **`V2App-B87J1Fqf.js`: `131.56 kB` / `26.37 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`61` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=57 (>=28)`, `vitestCases=192 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase44` -> Exit `0` | **`15/15` files, `34/34` tests PASS (`2.78s`)**.

---

## `MD-EVD-0057` — Phase 45: Iranian Treatments Benchmark (`مینادنت`/`سلامت‌نگار`/`اکسیر`/`GR`) — Treating Doctor, Quick Procedure Chips & Smart Auto-Recall (`2026-12-21T20:04:00Z`)

- **Market Research Findings Applied**:
  - Live web research against Iranian clinic software (`مینادنت`, `سلامت‌نگار`, `اکسیر`, `GR`) highlighted multi-session treatment tracking (`عصب‌کشی` / `ایمپلنت` / `روکش`), doctor attribution, and next-session recall SMS as core daily workflows.
- **Real Changes Applied**:
  - `src/v2/components/V2TreatmentsView.tsx`: Added **`پزشک معالج`** selector (`doctor_id`) & row/detail display, 1-tap quick Iranian procedure chips (`عصب‌کشی`, `ترمیم کامپوزیت`, `روکش زیرکونیا`, `کشیدن دندان`, `جرم‌گیری`), and smart **`پیشنهاد نوبت پیگیری`** recall banner with 1-tap `پیامک یادآوری جلسه بعدی` (`7` days RCT, `14` days implant, `10` days crown/bridge).
  - `src/v2/V2App.tsx`: Passed `doctors` into `V2TreatmentsView`.
  - Added regression test `src/test/phase45V2TreatmentsDoctorAndRecall.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.53 MB`, `no leaks found` (`203ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 10.51s`, `2623 modules`, **`V2App-CwPzqBVw.js`: `134.74 kB` / `27.00 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`62` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=58 (>=28)`, `vitestCases=194 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase45` -> Exit `0` | **`16/16` files, `36/36` tests PASS (`2.84s`)**.

---

## `MD-EVD-0058` — Phase 46: 1-Tap Debtor SMS Reminder & Patient List Safety Badges (`آلرژی`/`ضدانعقاد`) (`2026-12-21T20:14:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2BillingView.tsx`: Added 1-tap **`پیامک یادآوری بدهی`** (`sms:` prefilled with exact owed balance) right next to the red debt pill on every debtor row inside the `بدهکاران` tab, while keeping row tap mapped to `onOpenPatient`.
  - `src/v2/components/V2PatientsView.tsx`: Added subtle **`آلرژی`** (rose) and **`ضدانعقاد`** (amber) safety badges directly on patient list rows so clinical risk is spotted before opening the chart.
  - Added regression test `src/test/phase46V2DebtorSmsAndPatientRiskBadge.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.53 MB`, `no leaks found` (`208ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.36s`, `2623 modules`, **`V2App-kfLraAej.js`: `135.55 kB` / `27.13 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`63` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=59 (>=28)`, `vitestCases=196 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase46` -> Exit `0` | **`17/17` files, `38/38` tests PASS**; `phase46` re-run after TS prop fix -> **`2/2 PASS` (`1.75s`)**.

---

## `MD-EVD-0059` — Phase 47: Inline Patient Profile Payment Sheet (Prefilled Owed Balance) & 1-Tap Balance SMS (`2026-12-21T20:18:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2PatientProfile.tsx`: Replaced the legacy `/billing` redirect on **`دریافت وجه`** with an **inline `V2Sheet` (`دریافت وجه — [نام بیمار]`)** pre-filled with the exact owed balance (when `balance.balance > 0`), payment method chips (`کارت‌خوان`/`نقد`/`انتقال`), note field, and `createPayment()` + `onReload()` so balance & `تاریخچه` update immediately without leaving `v2`. Added borderless 1-tap **`پیامک وضعیت حساب`** (`sms:`) link next to the call icon.
  - `src/v2/V2App.tsx`: Passed `onReload={loadData}` into `V2PatientProfile`.
  - Added regression test `src/test/phase47V2InlinePatientPayment.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.54 MB`, `no leaks found` (`212ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 11.56s`, `2623 modules`, **`V2App-D3QfpMQh.js`: `138.83 kB` / `27.77 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`64` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=60 (>=28)`, `vitestCases=198 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase47` -> Exit `0` | **`18/18` files, `40/40` tests PASS (`3.63s`)**.

---

## `MD-EVD-0060` — Phase 48: Cohesive Native `v2` Home Routing & Safe `/classic` Overflow Link (`2026-12-21T20:24:00Z`)

- **Real Changes Applied**:
  - `src/v2/V2App.tsx`: Replaced all remaining legacy home redirects (`navigateLegacy('/appointments')`, `navigateLegacy('/treatments')`, `navigateLegacy('/billing')`) across the hero CTA, 4 quick-create actions, 2×2 KPI cards, and today queue buttons with native `v2` navigation (`setActiveTab('appointments')`, `setSubView('treatments')`, `setActiveTab('billing')`). Fixed overflow menu **`نمای کلاسیک`** to navigate to **`/classic`** instead of looping back to `/`.
  - Added regression test `src/test/phase48V2CohesiveHomeRouting.real.test.tsx` (2 tests — caught 5 additional KPI/queue legacy redirects during verification!).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.55 MB`, `no leaks found` (`196ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.16s`, `2623 modules`, **`V2App-dZ1onZGK.js`: `138.82 kB` / `27.77 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`65` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=61 (>=28)`, `vitestCases=200 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase48` -> Exit `0` | **`19/19` files, `42/42` tests PASS**; `phase48` re-run after fixing all 5 KPI/queue redirects -> **`2/2 PASS` (`1.03s`)**.

---

## `MD-EVD-0061` — Phase 49: Retire Old Dashboard Shell Completely (`V2App` Sole Shell Lock) (`2026-12-21T20:32:00Z`)

- **Real Changes Applied**:
  - `src/v2/V2App.tsx`: Removed `نمای کلاسیک` overflow menu item and unused `ArrowUpRight` import.
  - `src/v2/components/V2SettingsView.tsx`: Removed `نمای کلاسیک` row and unused `ArrowUpRight` import.
  - `src/components/Layout.tsx`: Removed `path="/classic"` Dashboard route and redirected `#/classic` straight into `V2App`, making `V2App` the sole shell (while preserving specialized sub-modules launched from `V2ModulesHub`/`V2SettingsView`).
  - Updated `src/test/phase42V2DefaultRouteAndClassicLink.real.test.tsx`, `src/test/phase48V2CohesiveHomeRouting.real.test.tsx`, and added `src/test/phase49V2SoleShellLock.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.55 MB`, `no leaks found` (`240ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.04s`, `2623 modules`, **`V2App-BjRTKPsl.js`: `138.53 kB` / `27.68 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`66` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=62 (>=28)`, `vitestCases=201 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase49` -> Exit `0` | **`20/20` files, `43/43` tests PASS (`4.02s`)**.

---

## `MD-EVD-0062` — Phase 50: Native Unified `V2RemindersView` (`چک`/`اقساط`/`ایمپلنت`/`پروتز`) (`2026-12-21T20:36:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2RemindersView.tsx`: Calm native `v2` reminders hub aggregating live clinic reminders across **4 categories** — pending/bounced **Sayad cheques**, unpaid/overdue **installments**, **implant OPG follow-up dates**, and **ready lab prostheses** (`status === 'received'`) — with category filter tabs, patient profile jump, and 1-tap prefilled Persian `sms:` links.
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` to open `V2RemindersView` natively inside `v2` (`subView === 'reminders'`) instead of leaving for the legacy `/reminders` route.
  - Added regression test `src/test/phase50V2NativeRemindersView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.56 MB`, `no leaks found` (`218ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.28s`, `2624 modules`, **`V2App-C99yqSaj.js`: `144.40 kB` / `28.88 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`67` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=63 (>=28)`, `vitestCases=202 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase50` -> Exit `0` | **`21/21` files, `44/44` tests PASS (`4.27s`)**.

---

## `MD-EVD-0063` — Phase 51: Native `V2DoctorSharesView` (Production-Only Commission Independent of Cheques/Debt) (`2026-12-21T20:41:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2DoctorSharesView.tsx`: Computes each doctor's gross production (`جمع کارکرد`) strictly from non-cancelled `treatments` (`total_price`) + `implantCases` (`total_cost`) — completely independent of patient cheques or unpaid debt — with a live adjustable share percentage slider (`0–100٪`, default `40٪`) and an itemized per-doctor `V2Sheet` breakdown.
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` to open `V2DoctorSharesView` natively inside `v2` (`subView === 'doctor-shares'`).
  - Added regression test `src/test/phase51V2DoctorSharesView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2DoctorSharesView.tsx --max-warnings=0` -> Exit `0` (after inlining `getPatientName` inside `useMemo`).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.58 MB`, `no leaks found` (`220ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.48s`, `2625 modules`, **`V2App-DvANb1_a.js`: `149.43 kB` / `29.84 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`68` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=64 (>=28)`, `vitestCases=203 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase51` -> Exit `0` | **`22/22` files, `45/45` tests PASS**; `phase51` re-run after lint fix -> **`1/1 PASS` (`1.36s`)**.

---

## `MD-EVD-0064` — Phase 52: Native `V2SmsHubView` (5 Ready Persian Templates + Live Owed Balance Auto-Fill) (`2026-12-21T20:44:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2SmsHubView.tsx`: Calm native `v2` quick-SMS hub with live patient search, 5 one-tap ready Persian templates (`یادآوری نوبت`, `یادآوری بدهی` with exact live balance auto-fill, `آماده شدن پروتز`, `کنترل ایمپلنت`, `پیگیری بعد درمان`), editable message preview, and direct `sms:` launch link.
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` to open `V2SmsHubView` natively inside `v2` (`subView === 'sms'`).
  - Added regression test `src/test/phase52V2SmsHubView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.59 MB`, `no leaks found` (`203ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 11.99s`, `2626 modules`, **`V2App-dy8Ctwqv.js`: `155.05 kB` / `31.02 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`69` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=65 (>=28)`, `vitestCases=204 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase52` -> Exit `0` | **`23/23` files, `46/46` tests PASS (`4.42s`)**.

---

## `MD-EVD-0065` — Phase 53: Native `V2StaffView` (Staff, Doctors & Strict RBAC Permission Summary) (`2026-12-21T20:48:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2StaffView.tsx`: Calm native `v2` view for active staff and doctors with 1-tap `tel:` call links, clear manager vs restricted permission badges (`canEditAnyFinancialOrDuplicateRecord`), and a permission summary `V2Sheet` explicitly confirming hard delete is blocked (`مسدود (فقط بایگانی)`) and financial/duplicate edits are manager-only (`فقط مدیر`).
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` (loads `fetchStaff().catch(() => [])`) to open `V2StaffView` natively inside `v2` (`subView === 'staff'`).
  - Added regression test `src/test/phase53V2StaffView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.60 MB`, `no leaks found` (`218ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.29s`, `2627 modules`, **`V2App-BHlokVZT.js`: `159.15 kB` / `31.66 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`70` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=66 (>=28)`, `vitestCases=205 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase53` -> Exit `0` | **`24/24` files, `47/47` tests PASS (`5.59s`)**.

---

## `MD-EVD-0066` — Phase 54: Native `V2PersonalFinanceView` (Separate from Clinic Accounts) (`2026-12-21T20:52:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2PersonalFinanceView.tsx`: Calm native `v2` personal finance ledger strictly isolated from clinic revenue/patient balances (`localStorage` key `minadent_v2_personal_finance_v1`), with categories (`اجاره مطب`, `اجاره منزل`, `قبوض`, `قسط شخصی`, `خرج‌شده به غیر`, `سایر`), Jalali due date, 1-tap `علامت پرداخت` / `پرداخت شد` toggle, live unpaid/paid KPIs, and zero hard delete.
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` to open `V2PersonalFinanceView` natively inside `v2` (`subView === 'personal-finance'`).
  - Added regression test `src/test/phase54V2PersonalFinanceView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.62 MB`, `no leaks found` (`215ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.04s`, `2628 modules`, **`V2App-qik4OKWU.js`: `165.48 kB` / `33.03 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`71` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=67 (>=28)`, `vitestCases=206 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase54` -> Exit `0` | **`25/25` files, `48/48` tests PASS (`5.58s`)**.

---

## `MD-EVD-0067` — Phase 55: Native `V2InsuranceView` — **MILESTONE: 9/9 Modules (100%) Natively Inside `V2App`!** (`2026-12-21T20:57:00Z`)

- **Real Changes Applied**:
  - Created `src/v2/components/V2InsuranceView.tsx`: Calm native `v2` insurance view with Iranian insurer chips (`تأمین اجتماعی`, `سلامت`, `نیروهای مسلح`, `ایران`, `آسیا`, `دانا`, `البرز`, `سامان`, `آتیه‌سازان حافظ`), live **patient vs insurer share calculator** (`0–100٪`), and insured patient directory linking directly to `V2PatientProfile`.
  - Updated `src/v2/components/V2ModulesHub.tsx` and `src/v2/V2App.tsx` to open `V2InsuranceView` natively inside `v2` (`subView === 'insurance'`), completing **9/9 (`100%`) clinic modules natively in `V2App`** (removed unused `onOpenLegacyRoute` destructuring from `V2ModulesHub.tsx`).
  - Added regression test `src/test/phase55V2InsuranceView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2ModulesHub.tsx --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.63 MB`, `no leaks found` (`228ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 12.52s`, `2629 modules`, **`V2App-oXWhTSGI.js`: `169.33 kB` / `33.59 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`72` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=68 (>=28)`, `vitestCases=207 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase55` -> Exit `0` | **`26/26` files, `49/49` tests PASS (`5.51s`)**.

---

## `MD-EVD-0068` — Phase 56: Full `src/v2/` Hygiene Audit & Native `V2PatientProfile` Menu Actions (`2026-12-21T21:02:00Z`)

- **Real Changes Applied**:
  - Audited every file in `src/v2/components/*.tsx`: **0** sub-`12px` fonts (`text-[10px]`/`text-[11px]`/`text-2xs`/`text-3xs`), **0** `!important` overrides, **0** blocking `window.confirm`/`window.alert` dialogs.
  - `src/v2/components/V2PatientProfile.tsx` & `src/v2/V2App.tsx`: Wired `onOpenV2Target` so **`ثبت نوبت`** and **`ثبت درمان`** (menu + empty state) stay natively inside `V2App`, **`دریافت وجه`** in the overflow menu opens the inline prefilled `V2Sheet`, and renamed `پرونده کامل قبلی` to **`پرونده تخصصی و چارت`**.
  - Added regression test `src/test/phase56V2ProfileNativeActionsAudit.real.test.tsx` (2 tests).
- **Exact Automated Verification Results**:
  - `npx eslint . --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.63 MB`, `no leaks found` (`215ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 13.72s`, `2629 modules`, **`V2App-Dept-b3d.js`: `169.52 kB` / `33.64 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`73` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=69 (>=28)`, `vitestCases=209 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase30 ... phase56` -> Exit `0` | **`27/27` files, `51/51` tests PASS (`6.07s`)**.

---

## `MD-EVD-0069` — Phase 57: Full-Repository Vitest Regression Sweep (`69/69` Files, `203/203` Tests, `300,000+` Stress Ops) (`2026-12-21T21:20:00Z`)

- **Exact Automated Verification Results**:
  - `npx vitest run` -> Exit `0` | **`69/69` test files, `203/203` tests PASS (`20.96s`)**.
  - Key heavy suites verified green with zero regressions:
    - `megaStressAndOracle.real.test.ts`: `100,000` patient ledgers (`0` drift), `60,000` cheque/installment permutations (`0` drift), `40,000` multi-tooth bulk baskets + `25,000` doctor share computations, `25,000` implant/lab/reminder workflows + `50,000` Jalali/Identity/Zod validations (`17.11s`).
    - `ultraRbacSyncChaos.real.test.ts`: `5/5 PASS` (`568ms`).
    - `syncStressConcurrency.real.test.ts`: `1/1 PASS` (`738ms`).
    - `concurrentIndexedDbStress.real.test.ts`: `2/2 PASS` (`332ms`).
    - `securitySyncRbac.real.test.ts`: `7/7 PASS` (`379ms`).
    - `supabaseSqlRlsContract.real.test.ts`: `3/3 PASS` (`7ms`).
    - `phase28ZeroHardDeleteAndStorageHealth.real.test.ts`: `3/3 PASS` (`4ms`).
    - All `27/27` `v2` suites (`phase30`–`phase56`): **`51/51` PASS**.

---

## `MD-EVD-0070` — Phase 58: Safe UTF-8 BOM Persian Excel/CSV Export in `V2BillingView` (`2026-12-21T21:23:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2BillingView.tsx`: Added calm 1-tap **`خروجی اکسل فارسی`** (`Download` icon) button wired to existing CWE-1236-protected `downloadUtf8BomCsv()` helper (`src/lib/csvExport.ts`), exporting the active billing tab (`پرداخت‌ها` / `چک‌ها` / `اقساط` / `بدهکاران`) with UTF-8 BOM for clean Persian RTL display in Microsoft Excel.
  - Added regression test `src/test/phase58V2BillingExcelExport.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2BillingView.tsx src/test/phase58V2BillingExcelExport.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.64 MB`, `no leaks found` (`206ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.60s`, `2629 modules`, **`V2App-CmmPVnZe.js`: `171.31 kB` / `34.08 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`74` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=70 (>=28)`, `vitestCases=210 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase58 phase32 phase35 phase36 phase43 phase46` -> Exit `0` | **`6/6` files, `11/11` tests PASS (`1.88s`)**.

---

## `MD-EVD-0071` — Phase 59: Safe UTF-8 BOM Persian Excel/CSV Export of Patient History (`مانده آن زمان`) (`2026-12-21T21:29:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2PatientProfile.tsx`: Added 1-tap **`خروجی اکسل تاریخچه بیمار`** button inside the `تاریخچه` tab header using CWE-1236-protected `downloadUtf8BomCsv()` (`src/lib/csvExport.ts`), exporting each chronological row (`تاریخ`, `نوع`, `شرح`, `دندان`, `پزشک`, `مبلغ (تومان)`, `مانده آن زمان`, `وضعیت آن زمان`).
  - Added regression test `src/test/phase59V2PatientHistoryExport.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2PatientProfile.tsx src/test/phase59V2PatientHistoryExport.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.65 MB`, `no leaks found` (`211ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.45s`, `2629 modules`, **`V2App-CiFcWsrW.js`: `172.18 kB` / `34.26 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`75` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=71 (>=28)`, `vitestCases=211 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase59 phase41 phase47 phase56 phase31` -> Exit `0` | **`5/5` files, `9/9` tests PASS (`1.75s`)**.

---

## `MD-EVD-0072` — Phase 60: Safe UTF-8 BOM Persian Excel Export for Doctor Shares (`سهم پزشکان`) (`2026-12-21T21:40:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2DoctorSharesView.tsx`: Added 1-tap **`خروجی اکسل سهم پزشکان`** button in header using CWE-1236-protected `downloadUtf8BomCsv()`, exporting each doctor's production count, share percentage, gross production, and exact share amount.
  - Added regression test `src/test/phase60V2DoctorSharesExport.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2DoctorSharesView.tsx src/test/phase60V2DoctorSharesExport.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.65 MB`, `no leaks found` (`204ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.28s`, `2629 modules`, **`V2App-qFIUExkm.js`: `172.77 kB` / `34.38 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`76` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=72 (>=28)`, `vitestCases=212 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase60 phase51 phase58 phase59` -> Exit `0` | **`4/4` files, `4/4` tests PASS (`1.62s`)**.

---

## `MD-EVD-0073` — Phase 61: Safe UTF-8 BOM Persian Excel Export for Lab Orders & Implant Passports (`2026-12-21T21:47:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2LabImplantsView.tsx`: Added 1-tap **`خروجی اکسل لابراتوار`** / **`خروجی اکسل ایمپلنت`** header button wired to CWE-1236-protected `downloadUtf8BomCsv()`, exporting full lab specs (work type, tooth, shade, material, deadline, cost, status) and implant passport data (brand, tooth, diameter, length, LOT, warranty, OPG reminder, cost).
  - Added regression test `src/test/phase61V2LabImplantsExport.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2LabImplantsView.tsx src/test/phase61V2LabImplantsExport.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.66 MB`, `no leaks found` (`220ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.54s`, `2629 modules`, **`V2App-DzE1Hw7S.js`: `173.91 kB` / `34.61 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`77` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=73 (>=28)`, `vitestCases=213 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase61 phase44 phase40 phase39 phase38` -> Exit `0` | **`5/5` files, `9/9` tests PASS (`2.06s`)**.

---

## `MD-EVD-0074` — Phase 62: Safe UTF-8 BOM Persian Excel Export for Patient Directory (`بیماران`) (`2026-12-21T21:50:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2PatientsView.tsx`: Added 1-tap **`خروجی اکسل بیماران`** button using CWE-1236-protected `downloadUtf8BomCsv()`, exporting filtered patient directory (file number, name, phone, insurance, allergies, anticoagulant flag, exact balance).
  - Completes UTF-8 BOM Persian Excel export coverage across all 9 core lists: `بیماران`, `تاریخچه بیمار`, `پرداخت‌ها`, `چک‌ها`, `اقساط`, `بدهکاران`, `سهم پزشکان`, `لابراتوار`, `ایمپلنت`.
  - Added regression test `src/test/phase62V2PatientsExport.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2PatientsView.tsx src/test/phase62V2PatientsExport.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.66 MB`, `no leaks found` (`215ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.70s`, `2629 modules`, **`V2App-o2uxnSh9.js`: `174.66 kB` / `34.72 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`78` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=74 (>=28)`, `vitestCases=214 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase62 phase61 phase60 phase59 phase58` -> Exit `0` | **`5/5` files, `5/5` tests PASS (`1.67s`)**.

---

## `MD-EVD-0075` — Phase 63: Native V2 Inventory, Iranian Jalali Calendar, SMS Campaigns & Settings Tile (`2026-12-21T21:05:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2InventoryView.tsx` (NEW): Native dental inventory module with `createInventoryItem`/`updateInventoryItem`, low-stock (`کسری`) alerts, `−`/`+` 40px+ stock adjusters, `+ کالا` sheet, and UTF-8 BOM Persian Excel export.
  - `src/v2/components/V2JalaliCalendarView.tsx` (NEW): Native Iranian monthly Jalali calendar grid (Sat→Fri via `getJalaliMonthGrid`, `persianMonths`, `persianWeekdaysShort`, `jalaliToGregorian`, `getHoliday`), Fridays/official holidays highlighted rose, appointment count dots, and day-detail appointment list opening `V2PatientProfile`.
  - `src/v2/components/V2SmsHubView.tsx`: Renamed header to **`پیام و تبلیغات`** and added `تبلیغات و کمپین` tab with 4 campaign templates (`چکاپ ۶ ماهه`, `تبریک تولد`, `کمپین ایمپلنت و زیبایی`, `دعوت بیماران قبلی`) and bulk SMS link (up to 20 recipients).
  - `src/v2/components/V2ModulesHub.tsx` & `src/v2/V2App.tsx`: Added dedicated module tiles and native routing for **`انبار`** (with live low-stock badge), **`تقویم ایرانی`**, **`پیام و تبلیغات`**, and **`تنظیمات`** alongside **`پرسنل`** (completing all 12/12 native modules in `V2ModulesHub`).
  - Added regression test `src/test/phase63V2InventoryCalendarCampaigns.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2InventoryView.tsx src/v2/components/V2JalaliCalendarView.tsx src/v2/components/V2SmsHubView.tsx src/v2/components/V2ModulesHub.tsx src/v2/V2App.tsx src/test/phase63V2InventoryCalendarCampaigns.real.test.tsx --max-warnings=0` -> Exit `0` (`0` errors, `0` warnings).
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.70 MB`, `no leaks found` (`214ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.40s`, `2631 modules`, **`V2App-BXN4K8Oq.js`: `191.01 kB` / `37.88 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`79` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=75 (>=28)`, `vitestCases=218 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase63 phase52` -> Exit `0` | **`2/2` files, `5/5` tests PASS (`1.79s`)**.

---

## `MD-EVD-0076` — Phase 64: Professional Card-Based V2DashboardView (Liquid Glass + Fixed-Slot Cards) (`2026-12-21T21:22:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2DashboardView.tsx` (NEW): Replaced basic inline dashboard with card-based zero-prose command dashboard: iOS 26 Liquid Glass floating header (instant patient search sheet, alerts bell badge, refresh, action menu), **6 urgent 1-tap actions** (`نوبت جدید`, `ثبت پرونده`, `ثبت درمان`, `ثبت مالی`, `مراحل ایمپلنت`, `ثبت آزمایشگاه`), compact 2×2 KPI strip, segmented tabs (`امروز` / `بدهکاران` / `آخرین‌ها`), and fixed-slot clinical/financial cards showing patient name, Palmer tooth (`V2PalmerTooth`), work done, doctor name, Jalali date, total amount (`مبلغ`), paid amount (`پرداخت‌شده`), and remaining/debtor balance (`مانده بدهکار`). Integrated existing `h` haptic + Web Audio engine (`src/lib/haptics.ts`).
  - `src/v2/V2App.tsx`: Wired `V2DashboardView` and upgraded bottom dock to translucent Liquid Glass styling with `h.select()` haptic feedback.
  - `AGENTS.md`: Locked permanent Rule 6 (`RESEARCH-FIRST 0-TO-100 MODULE BLUEPRINT LOCK`).
  - Added regression test `src/test/phase64V2DashboardView.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2DashboardView.tsx src/v2/V2App.tsx src/test/phase64V2DashboardView.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.73 MB`, `no leaks found` (`197ms`)**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 9.54s`, `2632 modules`, **`V2App-C5yt7Hkm.js`: `201.16 kB` / `39.96 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`80` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=76 (>=28)`, `vitestCases=221 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase64` -> Exit `0` | **`1/1` file, `3/3` tests PASS (`1.54s`)**.

---

## `MD-EVD-0077` — Phase 77: Upgraded V2AppointmentsView (2-line cards, smart duration, conflict guard, inline patient, calendar link) (`2026-12-22T21:41:00Z`)

- **Real Changes Applied**:
  - `src/v2/components/V2AppointmentsView.tsx`: Upgraded appointment cards to compact 2-line layout matching Dashboard (full-height colored status accent bar, bold name, fixed time slot, spaced borderless `تماس`/`پیامک` icons with `gap-4`). Added **smart service duration presets** (`معاینه 15د`, `جرم‌گیری 30د`, `ترمیم 45د`, `عصب‌کشی 45د`, `روکش 30د`, `ایمپلنت 60د`, `کشیدن 30د`), **real double-booking conflict warning**, **inline new-patient creation** (`createPatient`), **1-tap jump to Iranian monthly calendar**, and `h` haptic/audio cues.
  - `src/v2/V2App.tsx`: Wired `onOpenCalendar={() => setSubView('jalali-calendar')}` into `V2AppointmentsView`.
  - Added regression test `src/test/phase77V2AppointmentsUpgrade.real.test.tsx`.
- **Exact Automated Verification Results**:
  - `npx eslint src/v2/components/V2AppointmentsView.tsx src/v2/V2App.tsx src/test/phase77V2AppointmentsUpgrade.real.test.tsx --max-warnings=0` -> Exit `0`.
  - `gitleaks dir . --config .gitleaks.toml --no-banner --redact --exit-code 1` -> Exit `0` | **`7.79 MB`, `no leaks found`**.
  - `npm run build` (`tsc --noEmit && vite build`) -> Exit `0` (`✓ built in 10.66s`, `2633 modules`, **`V2App-BAu-DWrV.js`: `224.59 kB` / `45.37 kB` gzip**).
  - `node scripts/protocol/check-no-skip-tests.mjs` -> Exit `0` | **`84` test files, `0` skips**.
  - `node scripts/protocol/check-test-ratchet.mjs` -> Exit `0` | **`vitestFiles=80 (>=28)`, `vitestCases=227 (>=110)`, `e2eFiles=4 (>=3)`**.
  - `npx vitest run phase77 phase67 phase64` -> Exit `0` | **`3/3` files, `5/5` tests PASS (`3.39s`)**.
