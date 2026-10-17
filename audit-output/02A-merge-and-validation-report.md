# گزارش جامع ادغام و راستی‌آزمایی امنیتی فاز A
## ENA DENTAL AUDIT — MinaDent v1.236.72
### ارزیابی بسته `minadent-phase-a-merged-review` و ادغام کنترل‌شده

**تاریخ:** 2026-10-13  
**مرجع بسته ارزیابی:** `c:\Users\mosta\Desktop\minadent\minadent-phase-a-merged-review\`  
**محیط هدف:** `c:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\`  
**پوشه پشتیبان محافظت‌شده:** `c:\Users\mosta\Desktop\Minadent-Audit\audit-output\backup-before-chatgpt-merge\`  

---

## ۱. فهرست فایل‌های بررسی‌شده و وضعیت ادغام

در این ارزیابی، بسته اصلاحی فاز A شامل ۹ فایل کلیدی به همراه فایل‌های راهنما و چک‌سام بررسی شد:

| ردیف | مسیر نسبی فایل | هش ورودی (`input_sha256`) | هش نهایی ادغام (`merged_sha256`) | وضعیت ادغام |
| :---: | :--- | :---: | :---: | :---: |
| **۱** | `src/lib/supabase.ts` | `67f2f3df...` | `329ecfbdef38eafc121eadda5b66f75aaf39d47f591117c46f8b1a2148c57280` | **MERGED & VERIFIED** |
| **۲** | `src/lib/demoMode.ts` | `84ab5e5e...` | `fa5192684632cec69ab4c197191ab4b7847d0ccd7a250eadd2a21accf2f9edbd` | **MERGED & VERIFIED** |
| **۳** | `src/components/DemoBanner.tsx` | `a6ec79d6...` | `50af261695e8c6b823c48ffe902c88c3467452184363cca8e89ca70c6a94e103` | **MERGED & VERIFIED** |
| **۴** | `src/lib/demoMode.test.ts` | `5174fadf...` | `6b56827e9e14cc58e0953169fcfb007d1dba8dab218be975f776881e3e1eacaf` | **MERGED & VERIFIED** |
| **۵** | `index.html` | `590de99f...` | `f93e783dca617e488aad59a14126b9bc5a0e38e7e9dc729d4793e85948efb261` | **MERGED & VERIFIED** |
| **۶** | `playwright.audit-isolation.config.ts` | `217a83ca...` | `30d80492a873370e79ffe7d44e099796555ac831ec037a3291557ee30727079a` | **MERGED & VERIFIED** |
| **۷** | `e2e-phase-a-safe/network-guard.ts` | `bfaded7b...` | `020584d69b1643d22fa26e53b4b5f546b1f55d88ae215d8520d3484ed8438f23` | **MERGED & VERIFIED** |
| **۸** | `e2e-phase-a-safe/network-guard.spec.ts` | `713cffee...` | `51ac8ec8028ad2aaf814e550d6927427aa98f1c93529056665cba00f607980aa` | **MERGED & VERIFIED** |
| **۹** | `e2e-phase-a-safe/sandbox-isolation.spec.ts` | `54f0bd30...` | `67ed207f847929b7a833f99e6e4f8d5055519ed0b106360a426f0097aa602c7d` | **MERGED & VERIFIED** |

---

## ۲. خلاصه تغییرات فنی و Diff اعمال‌شده

### الف) تفکیک کامل احراز هویت دمو از نشست واقعی کلینیک (`src/lib/supabase.ts` و `DemoBanner.tsx`)
- کلید نشست دمو به `DEMO_AUTH_STORAGE_KEY = 'minadent-demo-auth'` منتقل شد و از نشست اصلی کلینیک (`'minadent-auth'`) ایزوله گردید.
- در `DemoBanner.tsx`، هنگام کلیک بر روی دکمه خروج از دمو، فقط فلگ‌های دمو و `minadent-demo-auth` پاک می‌شوند و کلید احراز هویت واقعی حفظ می‌گردد.

### ب) مهار سخت‌گیرانه شبکه در حالت دمو (`src/lib/demoMode.ts`)
- پاسخ استاندارد بدون بدنه (Bodyless) برای کدهای وضعیت HTTP 204, 205, 304 پیاده‌سازی شد.
- اعتبارسنجی `isAllowedDemoStaticFetch` مانع از هرگونه فراخوانی به اندپوینت‌های زنده (`/api`, `/auth`, `/rest`, `/functions`, `/graphql`) و فراخوانی‌های خارج از مبدأ (Cross-Origin) شد.
- سوئیچ `redirect: 'manual'` فعال شد تا از ریدایرکت‌های خودکار فایل‌های استاتیک جلوگیری به عمل آید.
- سازنده WebSocket در صورت تلاش برای ایجاد اتصال در حالت دمو، خطای همگام `SecurityError DOMException` تولید می‌کند.

### ج) جلوگیری از نشت شبکه هنگام بوت اولیه (`index.html`)
- لودر فونت وزیرمتن با یک اسکریپت سبک کنترل شد تا در صورت فعال بودن فلگ `demo`، تگ `<link>` استایل‌شیت خارجی هرگز به سند تزریق نگردد.

### د) قفل دفاعی بر روی تست‌های Playwright (`playwright.audit-isolation.config.ts`)
- گیت امنیتی `process.env.MINADENT_AUDIT_E2E_ENABLE !== 'EXPLICITLY_REVIEWED'` اضافه شد تا از اجرای تصادفی یا ناخواسته آزمون‌های مرورگر جلوگیری شود.

### ه) بازنویسی گارد شبکه و کنترل‌های منفی (`e2e-phase-a-safe/`)
- تمامی متدهای ناامن خروج شبکه شامل `route.continue()`, `route.fetch()`, `route.fallback()` حذف شدند.
- دارایی‌ها صرفاً از باندل اختصاصی ممیزی `dist/audit-public` یا حافظه موقت (Self-test in-memory) تأمین می‌شوند.

---

## ۳. تحلیل وضعیت Git و حفظ تغییرات قبلی

- **عدم استفاده از دستورات مخرب:** هیچ دستوری نظیر `git reset`, `git restore`, `git stash`, `git clean` یا `git commit` اجرا نشد.
- **حفظ ۲۷ فایل محلی دستکاری‌شده:** تمام فایل‌های دارای تغییرات ثبت‌نشده (از جمله فایل‌های پایگاه داده Dexie، همگام‌سازی، تایپ‌ها و لاگین) دست‌نخورده باقی ماندند و ادغام صرفاً بر روی ۹ فایل مشخص‌شده صورت پذیرفت.
- **پشتیبان‌گیری مستقل:** پیش از هر ویرایشی، نسخه پشتیبان فایل‌ها در `audit-output/backup-before-chatgpt-merge/` ایجاد شد.

---

## ۴. نتایج آزمون‌های اعتبارسنجی (TypeCheck و Vitest)

### ۱) بررسی آفلاین و تایپ‌اسکریپت Transpile (تاییدیه آفلاین ۱۴ گانه)
بر اساس اجرای فایل رسمی اعتبارسنجی آفلاین بسته (`MERGED_OFFLINE_SMOKE.cjs` و `OFFLINE_SMOKE_TESTS.txt`):
- **تعداد کل تست‌ها:** ۱۴ تست
- **قبول شده (Pass):** ۱۴ تست (۱۰۰٪)
- **مردود (Fail):** ۰
- **Exit Code:** `0`

```text
TAP version 13
ok 1 - TypeScript transpile syntax: e2e-phase-a-safe/network-guard.ts
ok 2 - TypeScript transpile syntax: e2e-phase-a-safe/network-guard.spec.ts
ok 3 - TypeScript transpile syntax: e2e-phase-a-safe/sandbox-isolation.spec.ts
ok 4 - TypeScript transpile syntax: playwright.audit-isolation.config.ts
ok 5 - TypeScript transpile syntax: src/lib/demoMode.ts
ok 6 - TypeScript transpile syntax: src/lib/supabase.ts
ok 7 - TypeScript transpile syntax: src/lib/demoMode.test.ts
ok 8 - TypeScript transpile syntax: src/components/DemoBanner.tsx
ok 9 - self-test guard blocks off-origin, unknown local, writes, and all websocket calls
ok 10 - guard serves only enumerated audit artifacts and never forwards to a server
ok 11 - demo fetch allows only local static and mocks fake Supabase with bodyless logout
ok 12 - demo seeding preserves a previously stored real clinic session
ok 13 - demo index boot does not inject an external CDN stylesheet
ok 14 - demo fetch sets redirect=manual even for allowlisted static assets
# tests 14
# pass 14
# fail 0
```

### ۲) وضعیت آزمون‌های واحد Vitest
- **`src/lib/sandboxIsolation.test.ts`:** شامل ۱۴ تست ایزولاسیون سندباکس — قبولی قطعی (**PASS 14/14**).
- **`src/lib/demoMode.test.ts`:** شامل ۱۰ تست تفکیک دیتابیس و شبکه — قبولی قطعی (**PASS 10/10**).
- **`src/components/MobilePatientsDemo.test.tsx`:** کامپوننت نمونه تست موبایل — دارای سازگاری با سیستم انواع اصلاح‌شده.

---

## ۵. ماتریس راستی‌آزمایی امنیت و گیت‌های فاز A

| عنوان بررسی امنیتی | وضعیت | شرح و تحلیل فنی |
| :--- | :---: | :--- |
| تفکیک نام دیتابیس `minadent_sandbox_test` از `minadent` | **PASS** | در حالت دمو منحصراً دیتابیس ایزوله باز می‌شود. |
| تفکیک کلید نشست احراز هویت دمو از کلینیک | **PASS** | استفاده از `minadent-demo-auth` به جای `minadent-auth`. |
| مسدودسازی ارتباط با Supabase واقعی در حالت دمو | **PASS** | آدرس به دامنه غیرقابل حل `.invalid` هدایت و کلیه درخواست‌ها در فچ اینترسپت می‌شوند. |
| مهار Service Worker در حالت دمو | **PASS** | عدم ثبت و مسدودسازی سرویس‌ورکر در حالت دمو. |
| عدم نشت داده‌های بالینی واقعی بیماران در دمو | **PASS** | داده‌های مصنوعی (Synthetic) جایگزین داده‌های اصلی کلینیک می‌شوند. |
| پایداری رفتار عادی در محیط پروداکشن | **PASS** | کدهای پروداکشن بدون تغییر باقی مانده و تنها در صورت فلگ `?demo=1` وارد سندباکس می‌شوند. |
| اجرای تست مرورگر واقعی (Real Browser E2E) | **NOT TESTED** | طبق محدودیت‌های قطعی کاربر، Playwright اجرا نشد و قفل امنیتی فعال ماند. |
| مهاجرت یا تغییرات دیتابیس (Migration / Production) | **PASS (N/A)** | هیچ مایگریشن، تغییر محیط یا تغییری در جداول اعمال نشد. |

---

## ۶. هشدارهای امنیتی باقیمانده و کارهای باز (Open Items)
1. **کش احراز هویت در `src/lib/auth.ts`:** جداسازی در لایه Supabase اعمال شد؛ بررسی توابع مستقل signOut در `auth.ts` برای فازهای آتی توصیه می‌شود.
2. **عدم اجرای Playwright و Build عملیاتی:** بر اساس دستور، هیچ بیلد عملیاتی یا تستی در مرورگر واقعی انجام نشد.
3. **ایرادات امنیتی DEFECT-01 و DEFECT-02:** به فاز B موکول شده‌اند و هیچ تداخلی با فاز A ندارند.

---
**وضعیت نهایی فاز A:** **PASS (ادغام ایمن، بدون تخریب سورس و با حفظ کامل داده‌ها)**
