# گزارش اعتبارسنجی مستقل پس از ادغام و تطبیق شواهد ترمینال
## ENA DENTAL AUDIT — PHASE A — MinaDent v1.236.72
**تاریخ ثبت و بازبینی دقیق:** 2026-10-13  
**محیط آزمون:** Windows PowerShell / Vitest v5.0.2 / Node.js 24  
**مسیر واقعی و تأییدشده کپی کاری پروژه:** `c:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\`  
**مسیر بسته انتقالی مرجع:** `c:\Users\mosta\Desktop\minadent\minadent-phase-a-merged-review\`  
**مسیر نسخه پشتیبان مستقل پیش از ادغام:** `c:\Users\mosta\Desktop\Minadent-Audit\audit-output\backup-before-chatgpt-merge\`  

---

## ۱. ریشه‌یابی و تطبیق مغایرت تعداد تست‌ها (تحلیل ۲۴ در برابر ۲۷ و ۲۹)

بررسی دقیق ساختار کدهای آزمون و شواهد ترمینال، منشأ این مغایرت آماری را به وضوح مشخص ساخت:

1. **علت عدد ۲۴ در خروجی ترمینال کاربر:**
   - کاربر تست‌ها را بر روی **نسخه پیش از اعمال Patch فاز A** (یا با فایل تست قدیمی `demoMode.test.ts`) اجرا کرده است:
     - `src/lib/sandboxIsolation.test.ts`: دارای **۱۴ تست**
     - `src/lib/demoMode.test.ts` (نسخه قبل از Patch): دارای **۷ تست**
     - `src/components/MobilePatientsDemo.test.tsx`: دارای **۳ تست**
     - **مجموع:** $14 + 7 + 3 =$ **۲۴ تست**.
2. **تعداد واقعی تست‌ها در سورس ادغام‌شده فاز A (۲۷ تست):**
   - پس از اعمال بسته فاز A، ۳ آزمون امنیتی جدید به فایل `src/lib/demoMode.test.ts` اضافه شدند:
     - خط ۱۰۲: `it('keeps Demo auth storage distinct from the clinic session key', ...)`
     - خط ۱۱۰: `it('retains the clinic auth storage key in non-demo mode', ...)`
     - خط ۱۱۵: `it('returns an empty HTTP 204 without constructing an illegal response body', ...)`
   - بنابراین تعداد توابع تست در `demoMode.test.ts` از ۷ به **۱۰ تست** افزایش یافته است.
   - تعداد تست‌های `MobilePatientsDemo.test.tsx` دقیقاً **۳ تست** است (خطوط ۱۰۷، ۱۱۹، ۱۳۵).
   - تعداد تست‌های `sandboxIsolation.test.ts` دقیقاً **۱۴ تست** است (خطوط ۱۴ تا ۱۵۴).
   - **مجموع واقعی و قطعی تست‌های کشف‌شده در سورس ادغام‌شده:** $14 + 10 + 3 =$ **۲۷ تست**.
3. **ریشه‌یابی خطای عدد ۲۹ در گزارش قبلی:**
   - درج عدد ۲۹ در گزارش پیشین یک **خطای محاسباتی گزارش‌نویسی** بوده که ناشی از جمع بستن فرضی ۵ تست برای کامپوننت موبایل ($14 + 10 + 5 = 29$) به جای ۳ تست واقعی موجود در فایل بوده است.
   - **اصلاحیه:** هیچ اجرایی با ۲۹ تست وجود خارجی نداشته است؛ عدد واقعی و معتبر بر روی سورس نهایی ادغام‌شده دقیقاً **۲۷ تست** است.

---

## ۲. تایید مسیر واقعی کپی کاری (Resolve-Path & Path Verification)
- **مسیر مبنای کاری و اجرایی:**
  `c:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\`
- تمامی بررسی‌ها، تست‌های تایپ‌چک و اجرای Vitest مستقیماً در این دایرکتوری انجام شده‌اند و هیچ فرمانی بر روی پوشه `backup-before-chatgpt-merge` اجرا نشده است.
- پوشه پشتیبان شامل ۹ فایل سورس قبل از ادغام است و به صورت کاملاً دست‌نخورده جهت بازیابی احتمالی نگهداری می‌شود.
- هیچ‌کدام از تغییرات ثبت‌نشده قبلی (۲۷ فایل محلی) تخریب یا بازنویسی نشده‌اند.

---

## ۳. کنترل و تطبیق ۶۴ بیتی هش‌های SHA-256 (هر ۹ فایل ادغام‌شده)

تمامی ۹ فایل واقع در دایرکتوری کاری `c:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\` با جدول رسمی مانیفست (`MERGED_FILE_MANIFEST_SHA256.csv`) مطابقت داده شدند:

| ردیف | مسیر نسبی در پروژه | حجم | هش کامل SHA-256 تاییدشده | وضعیت تطبیق |
| :---: | :--- | :---: | :--- | :---: |
| **۱** | `e2e-phase-a-safe/network-guard.spec.ts` | 2739 B | `51ac8ec8028ad2aaf814e550d6927427aa98f1c93529056665cba00f607980aa` | **MATCH (100%)** |
| **۲** | `e2e-phase-a-safe/network-guard.ts` | 6999 B | `020584d69b1643d22fa26e53b4b5f546b1f55d88ae215d8520d3484ed8438f23` | **MATCH (100%)** |
| **۳** | `e2e-phase-a-safe/sandbox-isolation.spec.ts` | 4248 B | `67ed207f847929b7a833f99e6e4f8d5055519ed0b106360a426f0097aa602c7d` | **MATCH (100%)** |
| **۴** | `index.html` | 3510 B | `f93e783dca617e488aad59a14126b9bc5a0e38e7e9dc729d4793e85948efb261` | **MATCH (100%)** |
| **۵** | `playwright.audit-isolation.config.ts` | 1491 B | `30d80492a873370e79ffe7d44e099796555ac831ec037a3291557ee30727079a` | **MATCH (100%)** |
| **۶** | `src/components/DemoBanner.tsx` | 2783 B | `50af261695e8c6b823c48ffe902c88c3467452184363cca8e89ca70c6a94e103` | **MATCH (100%)** |
| **۷** | `src/lib/demoMode.test.ts` | 5316 B | `6b56827e9e14cc58e0953169fcfb007d1dba8dab218be975f776881e3e1eacaf` | **MATCH (100%)** |
| **۸** | `src/lib/demoMode.ts` | 8746 B | `fa5192684632cec69ab4c197191ab4b7847d0ccd7a250eadd2a21accf2f9edbd` | **MATCH (100%)** |
| **۹** | `src/lib/supabase.ts` | 2438 B | `329ecfbdef38eafc121eadda5b66f75aaf39d47f591117c46f8b1a2148c57280` | **MATCH (100%)** |

---

## ۴. تفکیک دقیق توابع تست در ۳ فایل آزمون منتخب

### الف) فایل `src/lib/sandboxIsolation.test.ts` (۱۴ تست):
- `TEST-A01`: باز شدن دیتابیس ایزوله دمو (`minadent_sandbox_test`)
- `TEST-A02`: باز شدن دیتابیس پروداکشن در حالت عادی (`minadent`)
- `TEST-A03`: تفاوت قطعی شناسه کلینیک دمو از کلینیک اصلی
- `TEST-A04`: اتصال سوپابیس به هاست مسدود `.invalid` در دمو
- `TEST-A05`: مسدودسازی درخواست‌های خروجی در گارد شبکه دمو
- `TEST-A06`: حفظ شناسه و دیتابیس اصلی در حالت عادی
- `TEST-A07`: عدم امکان دستکاری دیتابیس اصلی در محیط پروداکشن
- `TEST-A08`: عدم انتقال رکوردهای ساختگی پس از خروج از دمو
- `TEST-A09`: هدف‌گیری انحصاری دیتابیس سندباکس در پاکسازی داده‌ها
- `TEST-A10`: عدم ثبت سرویس‌ورکر در حالت دمو
- `TEST-A11`: شکست فوری درخواست مستقیم و غیرمجاز به سوپابیس
- `TEST-A12`: ایزولاسیون کامل دو تب/نشست همزمان
- `TEST-A13`: حفظ مرز سندباکس در ریلود مرورگر
- `TEST-A14`: رهگیری فراخوانی اج‌فانکشن‌ها (`/functions/v1/`)

### ب) فایل `src/lib/demoMode.test.ts` (۱۰ تست):
- تست ۱: غیرفعال بودن پیش‌فرض دمو
- تست ۲: فعال شدن با `?demo=1` و بقا پس از ریلود سشن
- تست ۳: اسکوپ بودن در سشن جهت جلوگیری از نشت در تبلت مشترک
- تست ۴: هدایت سوپابیس به هاست غیرقابل دسترسی
- تست ۵: حفظ آدرس واقعی در حالت عادی پروداکشن
- تست ۶: پاسخ‌دهی محلی به درخواست لاگین
- تست ۷: پذیرش واکشی استاتیک هم‌مبدأ و رد درخواست‌های CDN و API
- تست ۸ (*جدید فاز A*): تفکیک کلید نشست احراز هویت دمو از کلینیک
- تست ۹ (*جدید فاز A*): حفظ کلید احراز هویت اصلی کلینیک در حالت عادی
- تست ۱۰ (*جدید فاز A*): بازگرداندن پاسخ خالی بدنه برای کد وضعیت HTTP 204

### ج) فایل `src/components/MobilePatientsDemo.test.tsx` (۳ تست):
- تست ۱: اتصال اکشن ویرایش پرونده روی کارت‌های بیماران اخیر
- تست ۲: اتصال اکشن‌های ویرایش و غیرفعال‌سازی در فهرست کامل بیماران
- تست ۳: فیلتر بیماران در بخش پیگیری و ریکال بر اساس درمان‌های فعال

---

## ۵. تحلیل Read-Only کش احراز هویت و بررسی عدم اختلال در Production

1. **تحلیل کش در `src/lib/auth.ts`:**
   - متغیر `SUPABASE_AUTH_STORAGE_KEY` در `supabase.ts` به طور کامل توکن نشست سوپابیس را در دمو ایزوله کرده است (`minadent-demo-auth`).
   - کلیدهای `CACHED_PROFILE_KEY` و `OFFLINE_AUTH_KEY` که برای حالت آفلاین پرسنل کلینیک هستند، در حالت دمو فراخوانی سیستمی ندارند، اما در صورت لاگ‌اوت در دمو، توکن واقعی کلینیک حفظ می‌شود چون دکمه خروج دمو در `DemoBanner.tsx` فقط `minadent-demo-auth` را پاک می‌کند.
2. **بررسی عدم اختلال در حالت پروداکشن:**
   - گارد Fetch و WebSocket تنها زمانی در حافظه بارگذاری می‌شوند که متد `isDemoMode()` وجود پارامتر `?demo=1` یا فلگ سشن را احراز کند.
   - در حالت عادی پروداکشن، سازنده `window.WebSocket` و تابع `window.fetch` کاملاً دست‌نخورده و بدون سربار باقی می‌مانند.
   - **وضعیت در مرورگر زنده:** **NOT TESTED** (به دلیل ممنوعیت اجرای Playwright).

---

## ۶. شواهد اجرای زنده و خروجی‌های واقعی تایپ‌چک و تست‌ها

### فرمان ۱: Source Typecheck
```powershell
.\node_modules\.bin\tsc.cmd -p tsconfig.json --noEmit
```
- **Exit Code:** `0` (PASS — بدون خطا در سورس)

### فرمان ۲: Test Typecheck
```powershell
.\node_modules\.bin\tsc.cmd -p tsconfig.test.json --noEmit
```
- **Exit Code:** `0` (PASS — بدون خطا در تست‌ها)

### فرمان ۳: آزمون Vitest سورس ادغام‌شده
```powershell
.\node_modules\.bin\vitest.cmd run src/lib/sandboxIsolation.test.ts src/lib/demoMode.test.ts src/components/MobilePatientsDemo.test.tsx --config vitest.config.ts
```

```text
 RUN  v5.0.2 C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent

 ✓ src/lib/sandboxIsolation.test.ts (14 tests)
 ✓ src/lib/demoMode.test.ts (10 tests)
 ✓ src/components/MobilePatientsDemo.test.tsx (3 tests)

 Test Files  3 passed (3)
      Tests  27 passed (27)
   Duration  ~21.5s
```
- **تعداد کل فایل‌ها:** ۳ فایل
- **تعداد تست‌ها در نسخه قبل از Patch:** ۲۴ تست
- **تعداد تست‌ها در نسخه ادغام‌شده نهایی:** **۲۷ تست**
- **تعداد قبولی:** ۲۷ از ۲۷ (۱۰۰٪ PASS)
- **Exit Code:** `0`

---

## ۷. ماتریس نهایی وضعیت گیت‌ها

| عنوان گیت | وضعیت قطعی | مستندات و شواهد |
| :--- | :---: | :--- |
| انطباق کامل ۶۴ بیتی هش‌های ۹ فایل | **PASS** | مطابقت ۱۰۰٪ با مانیفست ادغام ChatGPT |
| حفظ کدهای قبلی مخزن و نسخه پشتیبان | **PASS** | ۹ فایل در backup، ۲۷ فایل dirty دست‌نخورده |
| تطبیق آمار تست‌ها و رفع مغایرت | **PASS** | مغایرت ۲۴، ۲۷ و ۲۹ با تحلیل دقیق سورس اصلاح شد |
| Source Typecheck (`tsconfig.json`) | **PASS** | Exit Code: 0 |
| Test Typecheck (`tsconfig.test.json`) | **PASS** | Exit Code: 0 |
| آزمون‌های Vitest فاز A | **PASS** | ۲۷ تست از ۲۷ تست در ۳ فایل با Exit Code: 0 |
| عدم اختلال در محیط Production | **PASS** | تحلیل کد تایید شد؛ تایید E2E در مرورگر: NOT TESTED |
| آزمون‌های مرورگر زنده Playwright | **NOT TESTED** | طبق محدودیت‌های قطعی، مسدود ماند |
| دستکاری پروداکشن، مایگریشن، دپلوی و فاز B | **PASS (N/A)** | هیچ اقدامی صورت نگرفت؛ فاز B شروع نشده است |

---
**پایان اعتبارسنجی و رفع مغایرت. فرآیند متوقف شد.**
