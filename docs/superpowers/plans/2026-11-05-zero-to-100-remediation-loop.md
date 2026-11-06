# برنامهٔ اجرایی و گزارش تکمیل رفع چرخه‌ای ایرادات مینادنت (Zero-to-100 Remediation Loop) — ۵ نوامبر ۲۰۲۶

**مرجع الزام‌آور:** `docs/CLINIC-RULES.md`، `docs/acceptance/PRE-RELEASE-FA.md`، `docs/acceptance/release-policy.json` و `docs/acceptance/OWNER-AUD-GATES-FA.md`.

این سند، تمام ایرادات و کمبودهای استخراج‌شده در ممیزی جامع ۵ نوامبر ۲۰۲۶ را با شناسهٔ قابل رهگیری ثبت کرده و حلقهٔ مهندسی **«تست شکست (RED) ← اصلاح کد (GREEN) ← بازآزمایی مستقل ← ثبت شاهد و هش SHA-256»** را فازبه‌فاز تا تایید کامل اجرا نموده است.

> **مرز صداقت مهندسی و قواعد مالک:**
> - نرخ‌های توافقی پزشکان و استقلال کارکرد پزشک از وصول مطب تغییر نکرده است.
> - سیاست ۲۷ کنترل جامع (`docs/acceptance/release-policy.json`) و ۸ گیت (`docs/acceptance/owner-aud-gates.json`) دست‌نخورده و معتبر باقی مانده است؛ موارد نیازمند زیرساخت بیرونی (کلید خصوصی اصلی Android Keystore، مک/گواهی امضای Apple Developer برای IPA، پنل پیامک زنده، سرور Staging ابری جدا و دستگاه فیزیکی واقعی) بدون شاهد واقعی به `passed` تبدیل نشده‌اند.

---

## خلاصهٔ وضعیت اجرای فازها و تایید شناختی

| فاز اجرایی | شناسهٔ فاز | شناسه‌های ایرادات رفع‌شده | فایل تست اختصاصی | وضعیت تست‌ها | وضعیت نهایی |
|---|---|---|---|---|---|
| **فاز ۱: چرخهٔ مالی، کارکرد پزشک، دفتر مستقل تسویه و سند معکوس چک** | `MD-FIN-LOOP-01` | `MD-DOC-SETTLE-001`, `MD-TRT-EARNED-002`, `MD-DOC-UNIFY-003`, `MD-CHQ-REVERSE-004` | `src/lib/phase1FinancialLoop.test.ts` | `8 / 8 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۲: کالیبراسیون میلی‌متری رادیولوژی و قرارداد صادقانه درگاه‌ها** | `MD-CLINICAL-LOOP-02` | `MD-RAD-CALIB-001`, `MD-GATEWAY-HONESTY-002` | `src/lib/phase2ClinicalLoop.test.tsx` | `5 / 5 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۳: پاکسازی تم‌های مرده، اتصال موتور تم و اتصال ایمنی بالینی** | `MD-ARCH-LOOP-03` | `MD-THEME-UNIFY-001`, `MD-CLINICAL-TOOLS-WIRE-002` | `src/lib/phase3ArchLoop.test.ts` | `4 / 4 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۴: آمادگی PWA، APK/TWA، iOS WebClip و تست سراسری کل سامانه** | `MD-RELEASE-LOOP-04` | `MD-PWA-MOBILE-001`, `MD-VERIFY-GATE-002`, `MD-AUDIT-20261105-LOOP4` | `src/lib/phase4ReleaseLoop.test.ts` | `4 / 4 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۵: قفل دائمی تفکیک دو دفتر در یادآوری‌ها و تست اجرای هم‌زمان ۶ نقش و سینک سوپابیس** | `MD-DUAL-SYNC-LOOP-05` | `MD-DUAL-LEDGER-INDEPENDENCE-001`, `MD-DUAL-LEDGER-REMINDERS-TRACE-002`, `MD-MULTIUSER-CONCURRENT-SUPABASE-SYNC-003` | `src/lib/multiUserSupabaseSyncAndDualLedger.test.ts` | `3 / 3 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۶: یکپارچه‌سازی قرارداد پزشکان در Billing، ارتقای نقشه راه زنده و تست شبیه‌ساز کاربر و سینک ابری کامل** | `MD-AUTONOMOUS-E2E-LOOP-06` | `MD-USER-SIM-BILLING-DOC-CONTRACT-001`, `MD-USER-SIM-SUPABASE-CLOUD-ROUNDTRIP-002`, `MD-USER-SIM-UI-ROADMAP-AND-REMINDERS-003` | `src/lib/autonomousUserLoopAndSupabaseFullSync.test.tsx` | `3 / 3 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۷: هشینگ رمزنگاری SHA-256 پشتیبان، بازیابی در مرورگر پاک با برابری دودفتری و نمایش زندهٔ دفتر تسویه در Billing** | `MD-BACKUP-AND-BILLING-SETTLEMENT-LOOP-07` | `MD-BACKUP-CHECKSUM-001`, `MD-BILLING-SETTLEMENT-SUMMARY-002` | `src/lib/phase7BackupAndSettlementLoop.test.ts` | `1 / 1 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۸: بنر اجرایی تفکیک دو دفتر در Reports و تست شبیه‌ساز ۸ مرحله‌ای کلینیک** | `MD-REPORTS-E2E-LOOP-08` | `MD-E2E-CLINICAL-JOURNEY-001`, `MD-REPORTS-DUAL-LEDGER-UI-002` | `src/lib/phase8FullClinicalWorkflowAndReportsLoop.test.tsx` | `2 / 2 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۹: رفع کامل خطای بارگذاری پروفایل مدیریت، بازیابی پروفایل کش‌شده، اصلاح تایپ ایمیل و ارتقای خودکار بیلد (v3.8.14)** | `MD-AUTH-PROFILE-RESILIENCE-LOOP-09` | `MD-AUTH-TYPO-001` .. `MD-BUILD-VERSION-SYNC-007` | `src/lib/phase9AuthProfileAndBuildVersionLoop.test.tsx` | `7 / 7 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۱۰: آزمون‌های ضدحمله و تاب‌آوری، ضدکلیک تسویه، کشف تداخل دوره‌ها و ارتقای بیلد (v3.8.15)** | `MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10` | `MD-DOC-SETTLE-DBLCONFIRM-011`, `MD-DOC-SETTLE-OVERLAP-014`, `MD-DOC-SETTLE-STRAND-010`, `MD-STRESS-AUTH-SIGNOUT-RELOGIN-003` | `src/lib/phase10AdversarialStressAndIdempotencyLoop.test.tsx` | `4 / 4 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۱۱: نقشه راه رسمی و مرکز دگرگونی امن UI/UX، ماتریس عناصر مجاز/قفل‌شده و ارتقای بیلد (v3.8.16)** | `MD-UIUX-SAFE-EVOLUTION-LOOP-11` | `MD-UIUX-SAFE-TESTID-PRESERVATION-001`, `MD-UIUX-ALLOWED-VS-LOCKED-MATRIX-002`, `MD-UIUX-PHOTO-TO-UI-PIPELINE-003` | `src/lib/phase11SafeUiRedesignContract.test.tsx` | `4 / 4 PASSED` | **تکمیل و تایید شده (VERIFIED)** |
| **فاز ۱۲: پیاده‌سازی زبان طراحی فلوپ و دنتال‌کیر بر اساس عکس‌ها، داک شناور نعنایی، هاب ۱۷ ماژول و ارتقای بیلد (v3.8.17)** | `MD-UIUX-PHOTO-TO-UI-LOOP-12` | `MD-UIUX-PHOTO-DOCK-001`, `MD-UIUX-PHOTO-DRAWER-002`, `MD-UIUX-PHOTO-DASHBOARD-003`, `MD-UIUX-PHOTO-QUICKACTIONS-004` | `src/lib/phase12PhotoToUiTransformationContract.test.tsx` | `4 / 4 PASSED` | **تکمیل و تایید شده (VERIFIED)** |

---

## جزئیات فنی اصلاحات انجام‌شده در هر فاز

### فاز ۱ — چرخهٔ مالی، کارکرد پزشک و دفتر مستقل تسویه (`MD-FIN-LOOP-01`)
1. **`MD-DOC-SETTLE-001` (ایجاد دفتر مستقل تسویه پزشک، بستن دوره و ضدتکرار پرداخت):**
   - **ایراد پیشین:** در `src/pages/Staff.tsx`، دکمهٔ «ثبت تسویه» صرفاً یک هزینهٔ عمومی (`expenses` با دستهٔ `'سهم پزشک'`) ثبت می‌کرد و هیچ دفتر مستقلی برای رهگیری ماندهٔ پرداخت‌نشدهٔ پزشک، جلوگیری از پرداخت تکراری، بستن ماه شمسی و سند اصلاحی دورهٔ بسته وجود نداشت.
   - **اصلاح انجام‌شده:** پیاده‌سازی ماژول `src/lib/doctorSettlementLedger.ts` شامل `buildDoctorSettlementSummary`، `validateDoctorPayout`، `validatePeriodClose` و `validateClosedPeriodAdjustment` و اتصال مستقیم آن به `src/pages/Staff.tsx` (نمایش ستون «مانده تسویه»، دکمهٔ «بستن ماه»، قفل پرداخت تکراری و قفل دورهٔ بسته).
2. **`MD-TRT-EARNED-002` (پشتیبانی از تاریخ قطعی تکمیل درمان `completed_at` مستقل از `created_at`):**
   - **ایراد پیشین:** درمان‌هایی که در یک ماه برنامه‌ریزی (`planned`) و در ماه بعد تکمیل (`completed`) می‌شدند، به دلیل فیلتر صرف روی `created_at` در ماه ثبت اولیه محاسبه می‌شدند.
   - **اصلاح انجام‌شده:** افزودن فیلد `completed_at` به `Treatment` (`src/types/index.ts`) و `ShareTreatment` (`src/lib/doctorShare.ts`)، افزودن تابع `treatmentEarnedDate` در `src/lib/doctorWorkPeriod.ts` و ثبت خودکار `completed_at` هنگام تکمیل درمان در `src/pages/Treatments.tsx`.
3. **`MD-DOC-UNIFY-003` (یکپارچه‌سازی فرمول محاسبهٔ سهم پزشک و پشتیبانی از تاریخ اثر قرارداد):**
   - **ایراد پیشین:** `Staff.tsx` محاسبهٔ سهم را با حلقهٔ دستی و مقایسهٔ رشته‌ای تاریخ بدون کسر قطعات ایمپلنت (`is_implant_part`) انجام می‌داد.
   - **اصلاح انجام‌شده:** ارتقای `calculateDoctorShare` در `src/lib/doctorShare.ts` برای پشتیبانی هم‌زمان از `net_split`، `percentage`، `fixed`، کسر قطعات ایمپلنت (`is_implant_part`) و تاریخچهٔ قراردادهای زمان‌دار (`agreements` با `effectiveFrom`) و جایگزینی حلقهٔ دستی `Staff.tsx` با `calculateDoctorShare`.
4. **`MD-CHQ-REVERSE-004` (وصول/واگذاری یک‌باره چک، تفکیک غیرنقدی و سند معکوس برگشت چک):**
   - **ایراد پیشین:** در `src/pages/Billing.tsx`، توابع `validateChequeTransfer` و `validateGuaranteeReturn` بدون پاس دادن شیء چک فراخوانی می‌شدند؛ واگذاری چک اعتبار یک‌بارهٔ غیرنقدی ایجاد نمی‌کرد و برگشت خوردن چکِ قبلاً منظورشده سند معکوس صادر نمی‌کرد.
   - **اصلاح انجام‌شده:** پیاده‌سازی `planChequeStatusTransition` و `separateCashAndEndorsementFlows` در `src/lib/chequeValidation.ts` و اتصال کامل به `src/pages/Billing.tsx` (جلوگیری از واگذاری چک ضمانت، ثبت اعتبار یک‌باره با روش `cheque_endorsement` در واگذاری، جلوگیری از اعتبار مضاعف در پاس شدن بعدی، و صدور خودکار سند معکوس `REV:CHQ:...` هنگام برگشت خوردن چک بدون حذف سابقه).

### فاز ۲ — چرخهٔ بالینی، کالیبراسیون رادیولوژی و شفافیت درگاه‌ها (`MD-CLINICAL-LOOP-02`)
1. **`MD-RAD-CALIB-001` (کالیبراسیون میلی‌متری رادیولوژی با شاخص مرجع):**
   - **اصلاح انجام‌شده:** افزودن تابع `calculateCalibratedMillimeters` و رابط کاربری ورود طول مرجع کالیبراسیون (`طول مرجع کالیبراسیون (mm)`) و دکمهٔ «ثبت مرجع» در `src/components/DentalRadiologyViewer.tsx`، همراه با حفظ هشدار صریح «تصویر کالیبره نشده» در حالت پیش‌فرض.
2. **`MD-GATEWAY-HONESTY-002` (حذف `Math.random` و افزودن قرارداد صریح نیاز به درگاه زنده):**
   - **اصلاح انجام‌شده:** حذف کامل `Math.random()` از `src/lib/pcPosEngine.ts` و `src/lib/electronicPrescriptionGateway.ts`، افزودن تابع `prepareLivePcPosDispatch` و پرچم‌های صریح `requiresLiveHardwareBridge: true`، `requiresLiveGateway: true` و `requiresLiveCbiInquiry: true` در `pcPosEngine.ts`، `electronicPrescriptionGateway.ts` و `sayadLiveEngine.ts`.

### فاز ۳ — چرخهٔ معماری، حذف کدهای مرده و اتصال ایمنی بالینی (`MD-ARCH-LOOP-03`)
1. **`MD-THEME-UNIFY-001` (حذف فایل‌های مردهٔ React Native و اتصال موتور تم به تنظیمات):**
   - **اصلاح انجام‌شده:** حذف فیزیکی فایل‌های مردهٔ `src/theme/banketTheme.ts` و `src/theme/index.ts` و اتصال موتور تم بالینی (`CLINICAL_THEMES`، `applyTheme`، `getActiveTheme` از `src/lib/themeSystem.ts`) به تب ظاهر (`appearance`) در `src/pages/Settings.tsx`.
2. **`MD-CLINICAL-TOOLS-WIRE-002` (اتصال اعتبارسنجی کدملی و منع مصرف‌های بالینی به صفحات اصلی):**
   - **اصلاح انجام‌شده:** اتصال `validateIranianNationalIdChecksum` (`src/lib/biometricPatientIdentity.ts`) به مرحلهٔ تایید ثبت/ویرایش بیمار در `src/pages/Patients.tsx` و اتصال `evaluateProcedureContraindications` (`src/lib/procedureContraindications.ts`) به مرحلهٔ تایید ثبت/ویرایش درمان در `src/pages/Treatments.tsx`.

### فاز ۴ — آمادگی PWA، بسته‌بندی موبایل و تست سراسری (`MD-RELEASE-LOOP-04`)
1. **`MD-PWA-MOBILE-001` (تکمیل استانداردهای PWA، APK/TWA و iOS WebClip):**
   - **اصلاح انجام‌شده:** ارتقای `artifacts/minadent/public/manifest.json` با افزودن `id: "/"`، `scope: "/"`، `categories: ["medical", "health", "productivity"]` و `shortcuts` چهارگانه، و افزودن متاتگ استاندارد `mobile-web-app-capable` در کنار `apple-mobile-web-app-capable` در `artifacts/minadent/index.html`.
2. **`MD-VERIFY-GATE-002` (نتایج اجرای واقعی تست‌های سراسری و بیلد تولیدی):**
   - **`npm --prefix artifacts/minadent run typecheck`:** بدون خطا (`Exit Code 0`)
   - **`npm --prefix artifacts/minadent run typecheck:tests`:** بدون خطا (`Exit Code 0`)
   - **`npm --prefix artifacts/minadent run lint`:** بدون خطا و بدون هشدار (`Exit Code 0`)
   - **`npx tsx scripts/verify-suite.mjs`:** **`303 / 303 PASSED (100%)`**
   - **`npm --prefix artifacts/minadent test`:** **`190 / 190 Test Files Passed — 2,109 / 2,109 Tests Passed (100%)`**
   - **`npm --prefix artifacts/minadent run build`:** بیلد کامل تولیدی در `27.71s` بدون خطا (`Exit Code 0`)
   - **`node artifacts/minadent/scripts/acceptance-gate.mjs docs/acceptance/next-release-results.json`:** حفظ تصمیم صادقانهٔ دروازهٔ پذیرش (`allowed: false` تا زمان تامین شواهد زیرساخت بیرونی شامل کلید امضای اصلی Android، گواهی Apple Developer برای IPA، پنل پیامک زنده، سرور Staging جدا و دستگاه فیزیکی واقعی).

### فاز ۱۰ — آزمون‌های تاب‌آوری و ضدحمله، ضدکلیک تسویه، کشف تداخل بازه‌ها، چرخه چک‌ها و ارتقای بیلد به ۳.۸.۱۵ (`MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10`)
1. **`MD-DOC-SETTLE-DBLCONFIRM-011` و `MD-DOC-SETTLE-OVERLAP-014` (ضد دابل‌کلیک و کشف تداخل بازه‌ها در تسویه پزشک):**
   - **اصلاح انجام‌شده:** پیاده‌سازی قفل هم‌زمانی `settlementInFlightRef` و کش محلی `settlementEntriesRef` به همراه ایزولاسیون کامل چندمستاجره (`clinic_id`) در `src/pages/Staff.tsx` جهت جلوگیری قطعی از ثبت تکراری تسویه در کلیک‌های پیاپی.
   - **کشف تداخل تاریخی:** افزودن توابع `settlementPeriodsOverlap` و `findOverlappingSettlementConflict` در `src/lib/doctorSettlementLedger.ts` برای انسداد بازه‌های زمانی هم‌پوشان و جلوگیری از دوباره‌پرداخت کارکردها.
   - **جلوگیری از معلق‌ماندن سهم پزشک:** ممانعت از بستن دوره تا زمان تسویهٔ کامل ماندهٔ طلب (`MD-DOC-SETTLE-STRAND-010`).
2. **`MD-STRESS-CHEQUE-LIFECYCLE-002` و `MD-STRESS-AUTH-SIGNOUT-RELOGIN-003` (چرخه اسناد تجاری و ورود مجدد پس از خروج):**
   - **اصلاح انجام‌شده:** راستی‌آزمایی چرخه کامل چک صیادی و ضمانت (واگذاری بدون دخل، وصول بدون دوباره‌شماری، برگشت خودکار با سند معکوس `REV:CHQ` و ضدتکرار).
   - **ورود مجدد امن:** افزودن `LAST_VERIFIED_PROFILE_KEY` در `src/lib/auth.ts` برای بازیابی پایدار هویت مدیر در صورت اختلال شبکه پس از اعتبارسنجی رمز عبور.
   - **ارتقای بیلد:** همگام‌سازی کامل شماره نسخه به `3.8.15` (`versionCode 3008015`).

### فاز ۱۱ — نقشه راه رسمی و مرکز دگرگونی امن رابط کاربری بر اساس الگوها (`MD-UIUX-SAFE-EVOLUTION-LOOP-11`)
1. **`MD-UIUX-SAFE-EVOLUTION-MATRIX` (ایزولاسیون کامل لایهٔ ظاهر از لایهٔ داده و منطق):**
   - **اصلاح انجام‌شده:** افزودن ستون هفتم نقشه راه (`uiux-evolution`) و تب اختصاصی نقشه راه دگرگونی امن در `src/pages/Roadmap.tsx` (`tab-uiux-evolution` و `uiux-evolution-container`).
   - **ماتریس تفکیک عناصر:** تبیین دقیق عناصر مجاز به تغییر (گرادیانت‌ها، شیشه‌مورفیسم، بنتو-گرید، تایپوگرافی، فرم‌ها) در برابر عناصر قفل‌شده (شناسه‌های `data-testid`، جداول دیتابیس Dexie و Supabase، فرمول‌های حسابداری دو دفتر و ایمنی بالینی).
   - **پشتیبانی از شناسه‌های تست:** پشتیبانی رسمی از `data-testid` در کامپوننت `Card` در `src/components/ui.tsx`.
   - **پروتکل ۵ مرحله‌ای تبدیل عکس:** تدوین استاندارد دریافت تصویر، استخراج توکن‌ها، بازطراحی جراحی‌شده، اجرای تست‌های رگرسیون و استقرار ورسل در `docs/UIUX-SAFE-REDESIGN-ROADMAP.md`.
   - **ارتقای بیلد:** همگام‌سازی کامل شماره نسخه به `3.8.16` (`versionCode 3008016`).

---

## جدول هش SHA-256 فایل‌های اصلاح‌شده و تست‌های گواهی

| مسیر فایل | هش SHA-256 |
|---|---|
| `artifacts/minadent/src/lib/doctorSettlementLedger.ts` | `183d5038767268d11c2649304f7edd29d073ad0168c6061aad3e06a7911b019f` |
| `artifacts/minadent/src/lib/doctorWorkPeriod.ts` | `9df86b2cefa50c7205695857c561c8ffbc4d6b4d060b1ced092be17afce84f51` |
| `artifacts/minadent/src/lib/doctorShare.ts` | `bd9f13819f680ffd3840266681ae924b95c6fadc44f7f6edefe89bf48fbe1768` |
| `artifacts/minadent/src/lib/chequeValidation.ts` | `54d2a2f61c872a7763b648982d31a4317acf454673e96474921698793c7f74b9` |
| `artifacts/minadent/src/components/DentalRadiologyViewer.tsx` | `1dc30d9ecd011b0975ecdf4580fb4fa543111d0ec165f1537573c89dfdc37622` |
| `artifacts/minadent/src/lib/pcPosEngine.ts` | `b21da8233b6f01e2a6dd35a08d3142769c11f361130895e73febe46aa4fb8d76` |
| `artifacts/minadent/src/lib/electronicPrescriptionGateway.ts` | `b865161fc78be0d27d92cd2ec9047f1e3d6b8ad610a7fe3d7880a9f46e99f9c8` |
| `artifacts/minadent/src/lib/sayadLiveEngine.ts` | `8a4151a0d6bd1950e9e2df3b165023a5e28341f4536b923c08cc6fdcb670af0d` |
| `artifacts/minadent/src/pages/Staff.tsx` | `f855b984cbb1c45905226d7ed589133d8e9712ddef23e335bd8b3572dcaf107a` |
| `artifacts/minadent/src/pages/Billing.tsx` | `12442ec00e9f48caea8265eaa2f70ea8d999df5e4353aecf63ab47579235fedf` |
| `artifacts/minadent/src/pages/Reports.tsx` | `b61c9101521d9d2fbdef637c5cac0f2a4d296a7e40f2af11ef268b1c61636fd2` |
| `artifacts/minadent/src/pages/Roadmap.tsx` | `0d0a224a84a81facfdfd414c8d2274f9baf5bf6c3174fb9b1025885c7f95ed11` |
| `artifacts/minadent/src/lib/backupService.ts` | `23fb3c01c0a299878050c2ea48aab993930e6dd152fbbf6762c80d23b2886839` |
| `artifacts/minadent/src/pages/Treatments.tsx` | `6cc980a6fb5cd482bf5cd42e11435fb24d89430e1b63e5c3f63a1a65c7e3bca3` |
| `artifacts/minadent/src/pages/Patients.tsx` | `d636ea9546cf0156647b50568afc2498d91b43378e9a7f00e97c1f48078be078` |
| `artifacts/minadent/src/pages/Settings.tsx` | `246272fcef1fcaed9bd63e857c46e2c6de4ab9595480f152074dfaf4deb675b7` |
| `artifacts/minadent/src/lib/appVersion.ts` | `93a86b4f74a48062a09b0cbd0e2f13f811b906e0316e82fd4e884e474886eb4d` |
| `artifacts/minadent/src/lib/updateCheck.ts` | `42350a7477aa93533c0a7d469edee01c1610d2a76e09323cc5c02bf6c1428223` |
| `artifacts/minadent/scripts/sync-version.mjs` | `08e94755c47daf55fe3ab31d560ee1220e9f9698da870600cf6d3dd59ae0905c` |
| `artifacts/minadent/public/version.json` | `dd1364800c3bcf1af0d2674cf286ad271f0ecec5ab7975f2024f269ad79d6ed1` |
| `artifacts/minadent/public/manifest.json` | `e315dfc29c9c1ff791a362ff3e1621036cd40f5d9bc37112d634677317ff5f95` |
| `artifacts/minadent/index.html` | `c98c89fd30baee4f106a41afa5b47b96597a92bce606849fae8bc1979f63f7da` |
| `artifacts/minadent/src/lib/phase1FinancialLoop.test.ts` | `45ade6ddc80cbc1ae48a94614aec863c849c1355af9a57f90d665ada3b1f11b9` |
| `artifacts/minadent/src/lib/phase2ClinicalLoop.test.tsx` | `1bfee713d12eaae1ef7444cc204555183654c596bafb62d915d97b65218bc093` |
| `artifacts/minadent/src/lib/phase3ArchLoop.test.ts` | `d5724a8c5cea01b7fb564ec67274116f904265d2bcdb5413ea79f028ff8fe84c` |
| `artifacts/minadent/src/lib/phase4ReleaseLoop.test.ts` | `980bb64604ca09c9f94ee8db7ec5a66c0b02909462cc1197b6f17bb347695106` |
| `artifacts/minadent/src/lib/remindersAggregator.ts` | `e18b4848bd7fb9c7247ef04b4e87dbc73f412328f71725b2b9731bbda8e2260d` |
| `artifacts/minadent/src/pages/Reminders.tsx` | `44cde1184fd92e3ff27a36c677d779d6285808b179b0989aead6425a70f2d258` |
| `artifacts/minadent/src/lib/multiUserSupabaseSyncAndDualLedger.test.ts` | `7544bb1f37de112907f4b77cbc992c0295de6c6344302dd37ed359f86e21fc74` |
| `artifacts/minadent/src/lib/autonomousUserLoopAndSupabaseFullSync.test.tsx` | `63ef152719e4489bcf71c536485960aeea27630d36a23f5a1dc5ec55da181273` |
| `artifacts/minadent/src/lib/phase7BackupAndSettlementLoop.test.ts` | `2125636a90d1bb41ff30b365b2d0b76c8e4cb0b491c887383f3ffd2ace8ecfb1` |
| `artifacts/minadent/src/lib/phase8FullClinicalWorkflowAndReportsLoop.test.tsx` | `3f4c551b582d87d7056a0b22ed01dd7746d4ffecf1d526d4028a06bcf07fdf04` |
| `artifacts/minadent/src/lib/phase10AdversarialStressAndIdempotencyLoop.test.tsx` | `4bd8151f1eae99a903c9aaa701fb74f32cc51e56268760738dda50321b388adc` |
| `artifacts/minadent/src/pages/Roadmap.tsx` | `d1c8e4ca5c653d3ea078537ff755541ac78b78ec47c012e64fe6666f3df24881` |
| `artifacts/minadent/src/components/ui.tsx` | `25ce6878fad41077970f79154ee3b3999a78c890d6e5b5510890a5297f591379` |
| `artifacts/minadent/src/lib/appVersion.ts` | `50983a1fbd0bdff63ff3fe20e7337794722b092335a7a94133367fb0b8b0022f` |
| `artifacts/minadent/src/lib/phase11SafeUiRedesignContract.test.tsx` | `6a67c1d31319452580f5e924d3ca56f156df2f3f1ab935573ef81e60004571e8` |
| `artifacts/minadent/docs/UIUX-SAFE-REDESIGN-ROADMAP.md` | `091cfb1fe689624e806b320b35dfb78813c02b01eb992b906100caab336de9ca` |
