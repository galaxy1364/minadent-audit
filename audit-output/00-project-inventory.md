# شناسنامه جامع پروژه (Project Inventory)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه پروژه:** `v1.236.72` (منطبق بر `package.json` و `android/app/build.gradle`)  
**تاریخ ممیزی مرحله صفر:** 10 اکتبر 2026  
**محیط میزبان:** Windows (Node.js v24.19.0, PNPM Monorepo)  
**مرجع گیت (Origin):** `https://github.com/galaxy1364/minadent-audit.git` (شاخه: `main`)  
**شناسه استقرار ابری:** `minadent-audit.vercel.app` (پروژه Vercel)  
**سرویس پایگاه‌داده ابری:** Supabase (Project Ref: `gkxkihdibkmpryopbkkz`)  

---

## ۱. ساختار مونوریپو و پکیج‌ها

پروژه به صورت یک **pnpm workspace** ساختاریافته است و شامل پکیج‌ها و زیرسیستم‌های زیر می‌باشد:

| مسیر پکیج | نام پکیج | نقش و نوع تکنولوژی | وضعیت کاربردی در سیستم نهایی |
| :--- | :--- | :--- | :--- |
| `artifacts/minadent` | `@workspace/minadent` | اپلیکیشن اصلی کلینیک (React 18.3.1 + Vite 7.3.2 + PWA) | **هسته اصلی عملیاتی** (مستقر روی Vercel) |
| `artifacts/api-server` | `@workspace/api-server` | سرور Express 5.2.1 + Pino + Cors + Drizzle ORM | **اسکلت بدون منطق** (فقط روت `/healthz` دارد؛ در Vercel دیپلوی نمی‌شود) |
| `artifacts/mockup-sandbox`| — | محیط سندباکس پیش‌نمایش کامپوننت‌های UI (Vite) | محیط جانبی طراحی رابط کاربری |
| `lib/db` | `@workspace/db` | پکیج Drizzle ORM با کانفیگ PostgreSQL | **خام و بدون مدل** (`schema/index.ts` خالی است) |
| `lib/api-spec` | `@workspace/api-spec` | مشخصات OpenAPI 3.1.0 با ابزار Orval | فقط روت `/healthz` را تعریف کرده است |
| `lib/api-zod` | `@workspace/api-zod` | اسکیمای Zod استخراج‌شده از OpenAPI | اسکیمای سلامت سرور |
| `lib/api-client-react` | `@workspace/api-client-react` | هوک‌های TanStack React Query استخراج‌شده | کلاینت React Query برای سلامت سرور |
| `android` | `ir.minadent.audit` | پوسته نیتیو اندروید (WebView Wrapper / Gradle 8 / SDK 34) | اپلیکیشن موبایل جهت بسته‌بندی PWA در قالب APK |

---

## ۲. پشته فنی هسته نرم‌افزار (Tech Stack - artifacts/minadent)

### فرانت‌اند و رابط کاربری
- **فریم‌ورک پایه:** React 18.3.1 با کامپایلر Vite 7.3.2
- **زبان برنامه نویسی:** TypeScript 5.5.4 (حالت Strict)
- **مسیریابی (Routing):** `react-router-dom` v6.26.2 با معماری `HashRouter` (جهت سازگاری آفلاین و WebView)
- **استایل‌دهی:** TailwindCSS v3.4.10 همراه با سیستم اختصاصی Glassmorphism و تم داینامیک ۲۱ ماژول
- **آیکون‌ها و المان‌های بصری:** `lucide-react` v0.441.0 + گلیف‌های اختصاصی دندانپزشکی در `ModuleGlyphs.tsx`
- **چارت‌ها و نمودارها:** `recharts` v2.12.7 (تحلیل جریان نقدینگی و آمارهای داشبورد)
- **تقویم و تاریخ جلالی:** `jalaali-js` v2.0.1 همراه با کتابخانه سفارشی `persianDate.ts` (تبدیل دقیق، مناسبت‌های قمری و تعطیلات)
- **پردازش بارکد و اسکنر:** `@zxing/library` v0.21.3 جهت بارکدخوان انبار و فایل پرونده

### پایگاه داده محلی و موتور همگام‌سازی (Offline-First)
- **پایگاه داده کلاینت:** IndexedDB با لایه انتزاعی **Dexie.js v4.4.4**
- **تعداد جداول محلی (Dexie Stores):** ۳۹ جدول محلی شامل بیماران، درمان‌ها، نوبت‌ها، لاگ حسابرسی، ایمپلنت، ارتودنسی، پریودنتال و ...
- **ارتباط با کلود:** `@supabase/supabase-js` v2.45.4
- **مکانیزم صف آفلاین:** جدول `sync_queue` با ردیابی `sync_version` جهت جلوگیری از تداخل و بازنویسی همزمان داده‌ها (Optimistic Locking)
- **اشتراک بلادرنگ:** ماژول `realtimeSync.ts` مبتنی بر Supabase Realtime Channels

### بک‌اند و سرویس‌های ابری
- **معماری بک‌اند واقعی:** Serverless / BaaS بر بستر **Supabase (PostgreSQL 15+)**
- **امنیت دسترسی پایگاه داده:** ۵۱ مایگریشن SQL شامل سیاست‌های امنیتی Row Level Security (RLS)، تریگرهای ممیزی و توابع رویه‌ای
- **هاستینگ و لبه شبکه:** Vercel Edge با کانفیگ امنیتی CSP هدرهای ایزوله (`vercel.json`)

---

## ۳. وضعیت مخزن کد (Git & Workspace Status)

- **شاخه جاری:** `main` (Up to date with origin/main)
- **آخرین کامیت ثبت‌شده:** `c7781d0` (feat: release v1.236.72 - Fix laboratory ready delivery types and sync Android APK with PWA)
- **تغییرات ثبت‌نشده (Uncommitted modifications):**
  - ۲۷ فایل تغییر یافته در مسیر `artifacts/minadent` (شامل تنظیمات و صفحات مختلف)
  - فایل‌های Untracked شامل فایل‌های کانفیگ فرمت‌بندی و مایگریشن‌های تاریخچه حسابرسی سرور (`20261010_054_server_audit_log.sql`, `20261010_reconcile_migration_history.sql`)
- **پرونده‌های خارج از پکیج در روت:**
  - `reconcile-migrations.ps1` (اسکریپت همگام‌سازی تاریخچه مایگریشن‌های ۳۷ تا ۵۳)
  - `run-migrations.ps1` (اسکریپت اعمال مایگریشن ۵۴ - لاگ غیرقابل تغییر سرور)
  - `rollback-migrations.ps1` (اسکریپت بازگردانی تغییرات دیتابیس)
  - `progress.md` و `findings.md` و `task_plan.md` (مستندات جلسات بازبینی پیشین)

---

## ۴. شمارش آماری کدهای پروژه

- **تعداد صفحات (Pages):** ۲۶ فایل صفحه مستقل در `src/pages`
- **تعداد کامپوننت‌های رابط کاربری (Components):** ۴۶ کامپوننت ماژولار در `src/components`
- **تعداد ماژول‌های منطق دامنه و سرویس‌ها (Lib Services):** ۲۱۵ فایل در `src/lib` (شامل محاسبات بالینی، مالی، هوش مصنوعی، همگام‌سازی، بکاپ رمزنگاری‌شده و ...)
- **تعداد فایل‌های تست موجود (Vitest):** ۱۱۹ فایل تست واحد و یکپارچگی (`*.test.ts`, `*.test.tsx`) با بیش از ۱۶۴۲ مورد آزمون
- **تعداد فایل‌های مایگریشن پایگاه داده (Supabase Migrations):** ۵۱ فایل اسکریپت SQL
