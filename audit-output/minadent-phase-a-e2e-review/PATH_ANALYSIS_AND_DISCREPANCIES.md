# ENA DENTAL AUDIT — HARNESS PATH ANALYSIS & ARCHITECTURAL DISCREPANCIES
## Independent Code Review Document for ChatGPT

- **پروژه مبنا:** `C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent`
- **تاریخ ارزیابی:** 2026-10-13

---

## ۱. تحلیل اتصال پیکربندی بیلد آزمایشی به سورس پروژه (Build Target Analysis)

### وضعیت مشاهده‌شده:
- فایل `artifacts/minadent/vite.config.ts` دارای تنظیمات زیر است:
  - `root: path.resolve(import.meta.dirname)` (یعنی ریشه پروژه `artifacts/minadent`)
  - ورودی پیش‌فرض Vite فایل `index.html` در ریشه است که اسکریپت `<script type="module" src="/src/main.tsx"></script>` را فراخوانی می‌کند.
  - باینری‌های React، Router، Recharts و Lucide کامپایل شده و در پوشه خروجی قرار می‌گیرند.

### ناسازگاری مسیرها (Discrepancy 1):
- اگر فایل `config/vite.audit.config.ts` از داخل دایرکتوری مستقل استیجینگ اجرا شود:
  - مسیر `import baseConfig from './vite.config'` در صورتی که فایل داخل `config/` باشد خطا می‌دهد و باید به صورت `import baseConfig from '../vite.config'` یا ارجاع به سورس اصلی A باشد.
  - پوشه استیجینگ فقط شامل فایل‌های ایزوله‌سازی است و کل ۳۹ ماژول صفحات (`src/pages/*`) در آن نیست.
- **توصیه فنی برای ChatGPT:**
  - بیلد آزمایشی باید **درون کانتکست پروژه اصلی A** (`artifacts/minadent`) اجرا شود تا تمام صفحات و کامپوننت‌های پروژه کامپایل شوند، اما خروجی آن به جای `dist/public` به `dist/audit-public` هدایت گردد.
  - متغیرهای `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` باید با پرچم `define` در همین بیلد تزریق شوند تا به صورت هاردکد استاتیک درون چانک‌های JS قرار گیرند.

---

## ۲. تحلیل مسیرهای TestDir و Importها در Playwright (Harness Path Analysis)

### وضعیت مشاهده‌شده در فایل‌های هارنس:
1. **در فایل `config/playwright.audit-isolation.config.ts`:**
   - `testDir: '../tests'`
   - `import { AUDIT_ORIGIN } from '../tests/network-guard'`
   - اگر از ریشه پروژه اجرا شود، دستور باید به شکل `npx playwright test --config config/playwright.audit-isolation.config.ts` فراخوانی شود.
2. **در فایل `tests/network-guard.ts` (خطوط ۱۵-۱۶):**
   - `const AUDIT_BUNDLE = path.resolve(process.cwd(), 'dist', 'audit-public')`
   - `const PROD_BUNDLE = path.resolve(process.cwd(), 'dist', 'public')`
   - **ناسازگاری بالقوه (Discrepancy 2):** وابستگی به `process.cwd()` به این معناست که اگر تست از پوشه‌ای غیر از ریشه اجرا شود (مثلاً از داخل پوشه `tests/` یا دایرکتوری متصل‌شده درون سندباکس)، مسیر `dist/audit-public` پیدا نخواهد شد مگر اینکه مسیردهی به صورت مستقل یا از طریق متغیر محیطی تنظیم شود.

---

## ۳. نگارش دقیق Chromium موردنیاز Playwright

بر اساس استخراج مستقیم از `artifacts/minadent/node_modules/playwright-core/browsers.json`:
- **نام مرورگر:** `chromium`
- **Revision دقیق:** `1243`
- **نسخه مرورگر:** `153.0.8010.12` (Chrome for Testing)
- **مسیر باینری موجود روی سیستم میزبان کاربر:**  
  `%LOCALAPPDATA%\ms-playwright\chromium-1243\chrome-win\chrome.exe`

---

## ۴. بازرسی ورودی‌های محیطی Build و تضمین عدم افشای اطلاعات

- فایل `.env.local` در ریشه مخزن دارای `VERCEL_OIDC_TOKEN` بود. **این فایل به طور ۱۰۰٪ از پکیج حذف شد.**
- در پیکربندی بیلد ایزوله، از مقادیر ساختگی زیر استفاده شده است:
  - `VITE_SUPABASE_URL = "http://audit-quarantine.supabase.invalid"`
  - `VITE_SUPABASE_ANON_KEY = "audit-mock-anon-key-000000000000"`
- دامنه `.invalid` بر اساس استاندارد RFC 2606 غیرقابل مسیریابی و غیرقابل ریزالو است و هیچ ترافیکی به سرور کلینیک ارسال نخواهد شد.

---

## ۵. فهرست اقلام حساس حذف‌شده از بسته (Exclusion Registry)

1. ❌ **فایل `.env.local` و توکن‌های احراز هویت Vercel**
2. ❌ **پایگاه داده IndexedDB محلی کاربر و نشست‌های واقعی مرورگر**
3. ❌ **هرگونه سوابق درمانی، پرونده بیماران و اطلاعات بالینی**
4. ❌ **پوشه `node_modules` و فایل‌های باینری سنگین (جهت حفظ حجم زیر ۱ مگابایت)**
