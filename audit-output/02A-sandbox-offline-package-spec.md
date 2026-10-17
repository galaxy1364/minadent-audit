# ENA DENTAL AUDIT — MINADENT v1.236.72
## PHASE A — OFFLINE SANDBOX TEST PACKAGE SPECIFICATION & FEASIBILITY REPORT

- **تاریخ گزارش:** 2026-10-13  
- **مسیر پروژه قطعی و مبنا (Project A):** `C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent`  
- **مسیر پوشه استیجینگ انتقال:** `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\staging-phase-a`  
- **وضعیت آمادگی بسته (Transfer Readiness):** ⚠️ **STAGED / BLOCKED FOR EXECUTION (ساختار بسته، کدها و مانیفست آماده است؛ اما اجرای تست درون سندباکس به دلیل نیاز به باینری‌های اجرایی و بیلد ایزوله متوقف است)**

---

## ۱. ثبت و صحه‌گذاری شواهد دریافتی از Windows Sandbox

بر اساس شواهد عینی گزارش‌شده از درون محیط فعال‌شده Windows Sandbox:

| ردیف | آزمون ایزولاسیون | خروجی مشاهده‌شده درون سندباکس | وضعیت ارزیابی | شرح ممیزی |
| :---: | :--- | :--- | :---: | :--- |
| **۱** | `Get-NetAdapter` | *بدون خروجی (خالی)* | 🟢 **PASS** | هیچ کارت شبکه فیزیکی، Wi-Fi، یا vEthernet متصل نیست. |
| **۲** | آدرس‌های IPv4 | فقط `127.0.0.1` | 🟢 **PASS** | پشته شبکه بیرونی فاقد هرگونه آدرس در شبکه درمانگاه یا اینترنت است. |
| **۳** | آدرس‌های IPv6 | فقط `::1` | 🟢 **PASS** | فقط آدرس لوپ‌بک محلی فعال است. |
| **۴** | Default Route | *وجود ندارد (IPv4 & IPv6)* | 🟢 **PASS** | هیچ مسیری به سمت `0.0.0.0/0` یا اینترنت وجود ندارد؛ ترافیک خروجی ناممکن است. |
| **۵** | مسیر کاربر میزبان | `Test-Path "C:\Users\mosta"` -> `False` | 🟢 **PASS** | دیسک و اطلاعات خصوصی کاربر میزبان در سندباکس قابل دسترس نیست. |
| **۶** | مسیر `\\tsclient` | *نیازمند تکمیل بررسی* | 🟡 **PENDING** | اعتبارسنجی نهایی عدم اتصال RDP/Drive Redirection در دست تکمیل است. |

> [!IMPORTANT]
> **قانون ارزیابی:** این شواهد صرفاً به عنوان **PASS برای بررسی اولیه جداسازی شبکه در سطح سیستم‌عامل** ثبت می‌شوند، **نه PASS نهایی آزمون E2E**.

---

## ۲. وضعیت مخزن Git و ۹ فایل امنیتی مصوب فاز A

ممیزی بر روی پروژه اصلی A (`Minadent-Audit/artifacts/minadent`) بدون دستکاری وضعیت گیت و با حفظ کامل فایل‌های کاری کاربر انجام شد. تمام ۹ فایل امنیتی فاز A دارای یکپارچگی ۱۰۰٪ هستند:

| ردیف | فایل | حجم (بایت) | هش کامل SHA-256 تاییدشده (LF) |
| :---: | :--- | :---: | :--- |
| ۱ | `e2e-phase-a-safe/network-guard.spec.ts` | 2,739 B | `51ac8ec8028ad2aaf814e550d6927427aa98f1c93529056665cba00f607980aa` |
| ۲ | `e2e-phase-a-safe/network-guard.ts` | 6,999 B | `020584d69b1643d22fa26e53b4b5f546b1f55d88ae215d8520d3484ed8438f23` |
| ۳ | `e2e-phase-a-safe/sandbox-isolation.spec.ts` | 4,248 B | `67ed207f847929b7a833f99e6e4f8d5055519ed0b106360a426f0097aa602c7d` |
| ۴ | `index.html` | 3,510 B | `f93e783dca617e488aad59a14126b9bc5a0e38e7e9dc729d4793e85948efb261` |
| ۵ | `playwright.audit-isolation.config.ts` | 1,491 B | `30d80492a873370e79ffe7d44e099796555ac831ec037a3291557ee30727079a` |
| ۶ | `src/components/DemoBanner.tsx` | 2,783 B | `50af261695e8c6b823c48ffe902c88c3467452184363cca8e89ca70c6a94e103` |
| ۷ | `src/lib/demoMode.test.ts` | 5,316 B | `6b56827e9e14cc58e0953169fcfb007d1dba8dab218be975f776881e3e1eacaf` |
| ۸ | `src/lib/demoMode.ts` | 8,746 B | `fa5192684632cec69ab4c197191ab4b7847d0ccd7a250eadd2a21accf2f9edbd` |
| ۹ | `src/lib/supabase.ts` | 2,438 B | `329ecfbdef38eafc121eadda5b66f75aaf39d47f591117c46f8b1a2148c57280` |

---

## ۳. ارزیابی عمیق وابستگی‌های اجرای آفلاین (Runtime Inventory)

بررسی دقیق سیستم میزبان و مقایسه با نیازمندی‌های داخل Windows Sandbox:

| مؤلفه | وضعیت در سیستم میزبان | وضعیت در Windows Sandbox پیش‌فرض | چالش اجرای آفلاین |
| :--- | :--- | :--- | :--- |
| **محیط اجرایی Node.js** | `C:\Program Files\nodejs\node.exe` (v24.x، ~92 MB) | ❌ نصب نیست | باید فایل `node.exe` به صورت پرتابل در پوشه استیجینگ قرار گیرد. |
| **فریمورک Playwright** | `@playwright/test@1.63.0` در `node_modules` محلی | ❌ نصب نیست | به دلیل معماری symlinkهای pnpm، انتقال پوشه خام `node_modules` کارایی ندارد و باید پکیج فلَت شود. |
| **باینری مرورگر Chromium** | `ms-playwright\chromium-1243\chrome-win` (~280 MB) | ❌ فقط Edge موجود است | مرورگر اختصاصی Playwright (`chromium-1243`) باید همراه بسته منتقل شود تا دستور `playwright install` شبکه نخواهد. |
| **موتور کامپایل Vite** | `vite@7.3.2` با Rollup و esbuild در `node_modules` | ❌ ابزار بیلد وجود ندارد | اجرای `vite build` درون سندباکس نیازمند انتقال صدها مگابایت ماژول است؛ راهکار بهینه ساخت باندل ایزوله روی هاست و اجرای صرفاً مرورگر در سندباکس است. |
| **باندل برنامه تستی** | `dist/public` (باندل عملیاتی دست‌نخورده) | ❌ باندل تستی هنوز بیلد نشده | فایل‌های بیلدشده `dist/audit-public` هنوز تولید نشده‌اند چون اجرای Build در این مرحله ممنوع است. |

---

## ۴. پاکسازی داده‌ها و تضمین عدم نشت اطلاعات حساس (Sanitization Guard)

پوشه استیجینگ به گونه‌ای تفکیک شده که هیچ‌یک از موارد زیر در آن وجود ندارد:
1. ❌ **عدم وجود فایل‌های `.env` و `.env.local`:** هیچ توکن احراز هویت (از جمله `VERCEL_OIDC_TOKEN`) به بسته وارد نشده است.
2. ❌ **عدم وجود PHI و داده‌های بالینی:** هیچ پرونده درمانی، دیتابیس یا سوابق بیماران واقعی در پوشه وجود ندارد.
3. ❌ **عدم اتصال پوشه پروفایل مرورگر:** از پروفایل کاربر ویندوز استفاده نمی‌شود؛ کانتکست تست درون‌حافظه‌ای (`storageState: { cookies: [], origins: [] }`) است.
4. ❌ **دیتابیس ایزوله دمو:** در کد `demoMode.ts` نام دیتابیس به صورت قطعی روی `minadent_sandbox_test` تنظیم است و به دیتابیس `minadent` کلینیک متصل نمی‌شود.

---

## ۵. تنظیمات ساختگی Supabase در زمان Build (`vite.audit.config.ts`)

طبق تأکید صریح مأموریت، متغیرهای محیطی `VITE_*` به دلیل ماهیت استاتیک Vite باید **در زمان Build** به صورت قطعی جایگزین شوند نه فقط در Preview:

فایل پیکربندی اختصاصی در پوشه استیجینگ ایجاد شد:  
📄 [vite.audit.config.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/staging-phase-a/vite.audit.config.ts)

```typescript
import { defineConfig, mergeConfig } from 'vite'
import path from 'path'
import baseConfig from './vite.config'

export default mergeConfig(baseConfig, {
  build: {
    outDir: path.resolve(__dirname, 'dist/audit-public'),
    emptyOutDir: true,
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://audit-quarantine.supabase.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('audit-mock-anon-key-000000000000'),
  },
})
```

### مزایای این معماری:
- **دامنه رزروشده RFC 2606 (`.invalid`):** هرگز در هیچ DNS سروری Resolve نمی‌شود؛ حتی اگر بسته خارج از سندباکس هم ترافیک بفرستد فوراً با خطای DNS مسدود می‌شود.
- **مسیر مستقل خروجی:** منحصراً در `dist/audit-public` نوشته خواهد شد و هیچ عملیات پاکسازی (`clean`) روی `dist/public` انجام نمی‌شود.

---

## ۶. ممیزی سورس و هارنس از نظر آدرس‌های Production و Mockهای ناقص

بررسی کامل کدهای سورس و هارنس نتایج زیر را نشان داد:

| مؤلفه | یافته‌های ممیزی | تحلیل ایمنی و وضعیت |
| :--- | :--- | :---: |
| **فراخوانی‌های Supabase** | در `demoMode.ts` کلیه فراخوانی‌های `/auth/v1/token`، `/auth/v1/user`، `/auth/v1/logout`، `/rest/v1/users` و `/functions/v1/` ماک شده‌اند. | 🟢 **SAFE (پوشش کامل دمو)** |
| **سوکت Realtime** | سازنده `window.WebSocket` در دمو به صورت سراسری با `DOMException SecurityError` مسدود شده است. | 🟢 **SAFE** |
| **لینک‌های UI (واتس‌اپ و نقشه)** | در صفحات کامپوننت لینک‌های `https://wa.me/` و `https://nshn.ir/` به عنوان تگ‌های `<a>` استاتیک وجود دارند. | 🟡 **CONTAINED (در هارنس تستی هیچ کلیکی روی این لینک‌ها انجام نمی‌شود و در صورت کلیک نیز توسط `network-guard.ts` با خطای `blockedbyclient` متوقف می‌شوند)** |
| **هارنس شبکه (`network-guard.ts`)** | متد `installStrictNetworkGuard` کلیه درخواست‌های غیر لوپ‌بک ۴۱۷۳ را سقط می‌کند و فقط دارایی‌های محلی لیست‌شده در دایرکتوری را با کد ۲۰۰ برمی‌گرداند. | 🟢 **FAIL-CLOSED** |

---

## ۷. آیا بسته در شرایط فعلی واقعاً آماده انتقال و اجرای مستقیم است؟

```
================================================================================
                    FEASIBILITY & READINESS VERDICT: NOT YET READY
================================================================================
```

### دلایل فنی و دقیق عدم امکان اجرای آنی در ثانیه فعلی:

1. **نبود پوشه `dist/audit-public` روی دیسک (Blocker 1):**
   - فایل هارنس `network-guard.ts` در خطوط ۷۴ تا ۱۰۱ مستقیماً وجود مسیر فیزیکی `dist/audit-public` و فایل `index.html` درون آن را بررسی می‌کند (`await realpath(AUDIT_BUNDLE)`).
   - از آنجا که طبق دستورالعمل صریح مأموریت **«اجرای Build اکیداً ممنوع است»**، این پوشه هنوز کامپایل نشده و وجود خارجی روی دیسک ندارد. در صورت انتقال در همین لحظه، هارنس با خطای `ENOENT: no such file or directory` کرش خواهد کرد.
2. **عدم حضور باینری‌های پرتابل Node.js و Chromium در پوشه استیجینگ (Blocker 2):**
   - محیط Windows Sandbox به صورت پیش‌فرض خام و بدون Node.js و بدون مرورگر Chromium است.
   - برای اجرای تست درون سندباکس، باینری‌های `node.exe` (~92 MB) و پوشه `chromium-1243` (~280 MB) باید در پوشه ورودی Read-Only استیج شوند تا داخل سندباکس بدون نیاز به اینترنت اجرا گردند.

---

## ۸. مانیفست بسته استیجینگ و جدول هش‌های SHA-256

تمام فایل‌های آماده‌شده در پوشه مستقل استیجینگ در مانیفست زیر ثبت شدند:  
📄 [MANIFEST_SHA256.csv](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/staging-phase-a/MANIFEST_SHA256.csv)

| فایل در استیجینگ | حجم | هش SHA-256 |
| :--- | :---: | :--- |
| `e2e-phase-a-safe/network-guard.spec.ts` | 2739 B | `51ac8ec8028ad2aaf814e550d6927427aa98f1c93529056665cba00f607980aa` |
| `e2e-phase-a-safe/network-guard.ts` | 6999 B | `020584d69b1643d22fa26e53b4b5f546b1f55d88ae215d8520d3484ed8438f23` |
| `e2e-phase-a-safe/sandbox-isolation.spec.ts` | 4248 B | `67ed207f847929b7a833f99e6e4f8d5055519ed0b106360a426f0097aa602c7d` |
| `index.html` | 3510 B | `f93e783dca617e488aad59a14126b9bc5a0e38e7e9dc729d4793e85948efb261` |
| `playwright.audit-isolation.config.ts` | 1491 B | `30d80492a873370e79ffe7d44e099796555ac831ec037a3291557ee30727079a` |
| `src/components/DemoBanner.tsx` | 2783 B | `50af261695e8c6b823c48ffe902c88c3467452184363cca8e89ca70c6a94e103` |
| `src/lib/demoMode.test.ts` | 5316 B | `6b56827e9e14cc58e0953169fcfb007d1dba8dab218be975f776881e3e1eacaf` |
| `src/lib/demoMode.ts` | 8746 B | `fa5192684632cec69ab4c197191ab4b7847d0ccd7a250eadd2a21accf2f9edbd` |
| `src/lib/supabase.ts` | 2438 B | `329ecfbdef38eafc121eadda5b66f75aaf39d47f591117c46f8b1a2148c57280` |
| `vite.audit.config.ts` | 1012 B | `96e4fcdafbcc0dbf88ee9c82c3c12658897faee1a7ff7c3ec1e9565576133efb` |

---

## ۹. گام‌های پیش‌رو و شروط برطرف‌سازی موانع (Path to Unblock)

1. **گام اول (مجوز بیلد ایزوله):** صدور مجوز برای اجرای بیلد اختصاصی تست با تنظیمات [vite.audit.config.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/staging-phase-a/vite.audit.config.ts) روی هاست جهت تولید خروجی ایزوله در `dist/audit-public` (بدون دست زدن به `dist/public`).
2. **گام دوم (الحاق باینری‌های پرتابل به پکیج):** کپی کردن فایل مستقل `node.exe` و پوشه `chromium-1243` به پوشه استیجینگ ورودی.
3. **گام سوم (پیکربندی MappedFolder فقط‌خواندنی):** تنظیم فایل `.wsb` با اتصال اختصاصی پوشه استیجینگ با پرچم `<ReadOnly>true</ReadOnly>`.
4. **گام چهارم (اجرای زنده E2E در سندباکس):** اجرای تست‌ها به صورت کاملاً آفلاین درون سندباکس و ثبت گزارش نهایی.
