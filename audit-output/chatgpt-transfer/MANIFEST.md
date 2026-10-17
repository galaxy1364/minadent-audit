# MANIFEST — بسته ممیزی و ایزولاسیون فاز A برای ChatGPT
## MinaDent v1.236.72 — ChatGPT Independent Audit Handoff Package

**تاریخ تهیه:** 2026-10-13  
**هدف:** بسته مستقل، فشرده و امن شامل کدهای هسته ایزولاسیون دمو (Phase A Sandbox Isolation)، زیرساخت تست E2E، تنظیمات محیطی و گزارش‌های رسمی گیت‌های کیفیت.

---

## ۱. ساختار کلی پروژه و پوشه‌های اصلی (Project Overview)

پروژه به صورت یک Monorepo مبتنی بر pnpm workspace سازمان‌دهی شده است:
- **`artifacts/minadent`**: وب‌اپلیکیشن اصلی کلینیک دندان‌پزشکی (React 18 + TypeScript + Vite 7 + Dexie IndexedDB + Tailwind CSS)
- **`artifacts/api-server`**: سرور بک‌اند API (Node.js)
- **`lib/`**: کتابخانه‌های اشتراکی (`lib/db`, `lib/api-zod`, `lib/api-client-react`, `lib/api-spec`)
- **`audit-output/`**: گزارش‌های تحلیلی ممیزی فنی و مستندات گیت‌های کیفیت
- **`audit-output/chatgpt-transfer/`**: پوشه ایزوله فعلی شامل گزیده سورس‌ها و مستندات حیاتی برای بررسی مستقل در ChatGPT

---

## ۲. فهرست تمام فایل‌های داخل بسته و اندازه هر فایل

| ردیف | مسیر فایل در بسته | اندازه (بایت) | دسته‌بندی |
| :--- | :--- | :--- | :--- |
| ۱ | `package.json` | 2,285 | تنظیمات و وابستگی‌های پروژه |
| ۲ | `vite.config.ts` | 2,212 | پیکربندی بیلد فرانت‌اند Vite |
| ۳ | `vitest.config.ts` | 3,590 | پیکربندی آزمون‌های واحد و کامپوننت |
| ۴ | `playwright.config.ts` | 3,650 | پیکربندی تست‌های E2E پیش‌فرض |
| ۵ | `playwright.audit-isolation.config.ts` | 2,002 | پیکربندی تست‌های E2E ایزوله قرنطینه |
| ۶ | `tsconfig.json` | 2,013 | پیکربندی کامپایلر تایپ‌اسکریپت سورس |
| ۷ | `tsconfig.test.json` | 311 | پیکربندی کامپایلر تایپ‌اسکریپت تست‌ها |
| ۸ | `index.html` | 2,879 | سند ورودی وب‌اپلیکیشن |
| ۹ | `.env.example` | 416 | نمونه ایمن متغیرهای محیطی بدون کلید |
| ۱۰ | `src/App.tsx` | 545 | روت‌بندی کلی برنامه |
| ۱۱ | `src/main.tsx` | 4,553 | نقطه ورود و راه‌اندازی (شامل گارد Service Worker) |
| ۱۲ | `src/types/index.ts` | 34,410 | تعاریف و قراردادهای کانونیکال سیستم |
| ۱۳ | `src/lib/demoMode.ts` | 7,529 | هسته ایزولاسیون دمو، تفکیک دیتابیس و گارد شبکه |
| ۱۴ | `src/lib/demoData.ts` | 7,965 | داده‌های دمو با شناسه کلینیک ایزوله شده |
| ۱۵ | `src/lib/db.ts` | 12,319 | راه‌اندازی Dexie دیتابیس با تفکیک داینامیک نام |
| ۱۶ | `src/lib/sync.ts` | 36,655 | موتور همگام‌سازی و مسدودسازی در حالت دمو |
| ۱۷ | `src/lib/realtimeSync.ts` | 19,622 | ارتباطات زنده Supabase و مسدودسازی در دمو |
| ۱۸ | `src/lib/supabase.ts` | 2,240 | کلاینت Supabase و هدایت به آدرس نامعتبر در دمو |
| ۱۹ | `src/lib/auth.ts` | 30,061 | احراز هویت و مدیریت نشست کاربر |
| ۲۰ | `src/lib/api.ts` | 79,993 | توابع کمکی ارتباط با شبکه و سرویس‌ها |
| ۲۱ | `src/lib/appLock.ts` | 3,799 | قفل امنیتی نشست و رمزنگاری پین |
| ۲۲ | `src/lib/permissions.ts` | 10,270 | ماتریس دسترسی نقش‌ها |
| ۲۳ | `src/lib/syncErrors.ts` | 3,337 | طبقه‌بندی و کنترل خطاهای همگام‌سازی |
| ۲۴ | `src/lib/demoMode.test.ts` | 4,061 | آزمون‌های واحد بررسی عملکرد demoMode |
| ۲۵ | `src/lib/sandboxIsolation.test.ts` | 7,221 | آزمون‌های واحد اثبات تفکیک دیتابیس و شبکه |
| ۲۶ | `src/components/DemoBanner.tsx` | 2,511 | کامپوننت بنر اعلان حالت دمو |
| ۲۷ | `src/components/AppLockScreen.tsx` | 3,696 | صفحه قفل امنیتی نشست |
| ۲۸ | `src/components/MobilePatientsDemo.test.tsx` | 5,112 | آزمون کامپوننت هاب دمو بیماران |
| ۲۹ | `src/pages/Login.tsx` | 11,414 | صفحه ورود و مدیریت نشست |
| ۳۰ | `src/pages/WaitingRoomDisplay.tsx` | 24,742 | صفحه نمایش اتاق انتظار |
| ۳۱ | `src/test/setup.ts` | 651 | آماده‌سازی محیط تست Vitest |
| ۳۲ | `public/sw.js` | 7,864 | پیاده‌سازی سرویس‌ورکر کلاینت |
| ۳۳ | `scripts/e2e-server.mjs` | 4,451 | اسکریپت راه‌اندازی سرور محلی E2E |
| ۳۴ | `scripts/sync-sw-version.mjs` | 2,768 | همگام‌سازی شماره نسخه سرویس‌ورکر |
| ۳۵ | `e2e-phase-a-safe/network-guard.ts` | 4,818 | ماژول گارد شبکه Fail-Closed در Playwright |
| ۳۶ | `e2e-phase-a-safe/network-guard.spec.ts` | 3,474 | تست اختصاصی اعتبارسنجی گارد شبکه |
| ۳۷ | `e2e-phase-a-safe/sandbox-isolation.spec.ts` | 5,962 | تست E2E ایزولاسیون سندباکس و حافظه |
| ۳۸ | `audit-reports/02A-updated-quality-gates.md` | 2,164 | گزارش رسمی ماتریس گیت‌های کیفیت فاز A |
| ۳۹ | `audit-reports/02A-runtime-isolation-preflight.md` | 8,123 | گزارش پیش‌پرواز ایمنی ایزولاسیون ران‌تایم |
| ۴۰ | `audit-reports/02A-e2e-network-guard-design.md` | 4,600 | معماری جامع گارد شبکه Fail-Closed |
| ۴۱ | `audit-reports/02A-e2e-execution-readiness.md` | 4,620 | ارزیابی آمادگی اجرای آزمون‌های E2E |
| ۴۲ | `audit-reports/02A-isolated-test-build-plan.md` | 3,612 | طرح بیلد اختصاصی و تمیز برای تست‌های E2E |
| ۴۳ | `MANIFEST.md` | جاری | شناسنامه و مانیفست کامل بسته |

---

## ۳. فایل‌های مهمی که عمداً در بسته نیستند (Excluded for Security & Hygiene)

به منظور تطابق ۱۰۰٪ با خط‌مشی محرمانگی و ایمنی داده‌های سلامت:
- **فایل‌های `.env` و `.env.local`**: حذف کامل به دلیل وجود کلیدهای اتصال پروداکشن.
- **دیتابیس‌های واقعی SQLite / IndexedDB**: هیچ داده‌ای از پرونده‌های واقعی وارد بسته نشده است.
- **اسناد، تصاویر رادیولوژی و مدارک هویتی بیماران (PHI / PII)**: کاملاً حذف شده و تنها داده‌های ساختگی دمو مجاز است.
- **پوشه `node_modules/`**: برای کنترل حجم بسته و وابستگی‌ها حذف گردید.
- **پوشه `.git/`**: تاریخچه گیت برای جلوگیری از نشت اطلاعات قبلی حذف گردید.
- **پوشه‌های `dist/` و `build/`**: خروجی‌های کامپایل‌شده پیشین به دلیل خطر نگهداری مقادیر قدیمی حذف شدند.
- **پوشه‌های `coverage/` و `.cache/`**: لاگ‌ها و کش‌های تستی حذف شدند.
- **کل پوشه `audit-output`**: تنها ۵ گزارش تاییدشده فاز A انتخاب شده و فایل‌های متفرقه حذف شدند.

---

## ۴. نسخه‌های ابزارهای کلیدی (تأییدشده از package.json)

- **Vite:** `^7.3.2`
- **Vitest:** `^5.0.2`
- **Playwright (`@playwright/test`):** `^1.63.0`
- **TypeScript:** `^5.5.4`
- **React / React-DOM:** `^18.3.1`
- **Supabase Client (`@supabase/supabase-js`):** `^2.45.4`
- **Dexie:** `^4.4.4`
- **Node Environment:** Node 20+ LTS (`@types/node`: `^22.10.2`)

---

## ۵. فهرست مسیرهای درگیر در Demo Mode و Sync

1. **`src/lib/demoMode.ts`**:
   - تعریف `DEMO_DB_NAME = 'minadent_sandbox_test'` در برابر دیتابیس پروداکشن `'minadent'`
   - پیاده‌سازی `getActiveDatabaseName()` جهت انتخاب داینامیک دیتابیس
   - هدایت کلاینت Supabase به دامنه نامعتبر `DEMO_SUPABASE_URL = 'http://demo.supabase.invalid'`
   - ماک کردن پاسخ‌های Edge Functions (`/functions/v1/`) در شبکه برای قطع ترافیک به سرویس‌های پیامک و پرداخت
2. **`src/lib/demoData.ts`**:
   - ایزولاسیون کامل `DEMO_CLINIC_ID` با شناسه ایزوله `00000000-0000-4000-a000-000000000000` (جایگزین شناسه واقعی کلینیک)
3. **`src/lib/db.ts`**:
   - اتصال Dexie از طریق فراخوانی `super(getActiveDatabaseName())` جهت جلوگیری از تداخل جداول
4. **`src/lib/sync.ts`**:
   - بای‌پس هوشمند `fullSync()` در صورت احراز حالت دمو و بازگرداندن وضعیت بدون اتصال به سرور
5. **`src/lib/realtimeSync.ts`**:
   - مسدودسازی راه‌اندازی کانال‌های سوکت ریل‌تایم Supabase در زمان دمو
6. **`src/main.tsx`**:
   - شرطی‌سازی ثبت Service Worker: `if ('serviceWorker' in navigator && !isDemoMode())`

---

## ۶. وضعیت فعلی گیت‌های کیفیت (تفکیک شواهد واقعی و گزارش‌شده)

| گیت کیفیت | معیار اعتبارسنجی | شواهد مستند زنده (PowerShell) | وضعیت قطعی |
| :--- | :--- | :--- | :--- |
| **ISOLATION & COMPONENT TESTS** | اجرای آزمون‌های Vitest | ۲۴ آزمون از ۲۴ آزمون سبز شدند (`sandboxIsolation` 14/14, `demoMode` 7/7, `MobilePatientsDemo` 3/3) در ۱۱.۳۶ ثانیه | **PASS** |
| **SOURCE TYPECHECK** | `tsc -p tsconfig.json --noEmit` | کد خروج ۰ — سورس بدون خطای کامپایلر | **PASS** |
| **TEST TYPECHECK** | `tsc -p tsconfig.test.json --noEmit` | کد خروج ۰ — رفع کامل خطاهای تایپ و انطباق با قرارداد Treatment | **PASS** |
| **VITE BUILD** | `vite build --config vite.config.ts` | کد خروج ۰ — ساخت موفقیت‌آمیز باندل تولیدی | **PASS** |
| **RUNTIME E2E ISOLATION** | آزمون مرورگر واقعی با Playwright | منوط به ایجاد بیلد تمیز ایزوله و گارد شبکه Fail-Closed | **NOT TESTED / BLOCKED** |
| **GIT INTEGRITY GATE** | بازبینی ۲۷ فایل تغییریافته قبلی | تمام فایل‌ها بدون هیچ‌گونه Reset یا Stash حفظ شده‌اند | **PASS** |
| **DATABASE & PRODUCTION INTEGRITY** | عدم اتصال به پایگاه‌داده یا Vercel | هیچ تراکنش یا اتصالی به سرورهای عملیاتی صورت نگرفت | **SECURE / LOCKED** |

---

## ۷. فهرست فایل‌های Git تغییریافته در فاز A

تنها ۷ فایل زیر در فاز A تغییر کرده یا ایجاد شده‌اند:
1. `artifacts/minadent/src/lib/demoMode.ts` (Modified)
2. `artifacts/minadent/src/lib/demoData.ts` (Modified)
3. `artifacts/minadent/src/lib/db.ts` (Modified)
4. `artifacts/minadent/src/lib/sync.ts` (Modified)
5. `artifacts/minadent/src/lib/realtimeSync.ts` (Modified)
6. `artifacts/minadent/src/main.tsx` (Modified)
7. `artifacts/minadent/src/lib/sandboxIsolation.test.ts` (Added / New)

---

## ۸. چکیده هش SHA-256 فایل‌های منتخب هسته فاز A

| فایل | SHA-256 Checksum |
| :--- | :--- |
| `src/lib/demoMode.ts` | `4b1a473f8205f9ad40e51382346fbb2a628846c4f02f90137ff754e0ad8d6ca1` |
| `src/lib/demoData.ts` | `116ddcb6513364f89999a4cbe6587c4f420c3848b64e0ee741674996998cbccf` |
| `src/lib/db.ts` | `aa84ef3359d99787ffc93cb5e89d1d58548bb95b2fc7d627c2f829ecbe963668` |
| `src/lib/sync.ts` | `c02279b9f91e847c210df6dd60bb9230559eb070aa5a1da9da57dfeb18991444` |
| `src/lib/realtimeSync.ts` | `378ca7f1f00b991b1625f9b45e7f1f253753e839e99a805f1f1d1d8a1c97a22e` |
| `src/lib/sandboxIsolation.test.ts` | `75f850e051c2f97464a8bfb98471b05bc7645f65f375c328dbf03b55c1e5baae` |
| `e2e-phase-a-safe/network-guard.ts` | `5c84a8385dd8cfbfda83f3e7b1a20833a6b83f381cbbfa1c3012a6886e885d56` |
