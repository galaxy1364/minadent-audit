# ماتریس وضعیت نهایی گیت‌های کیفیت فاز A (Updated Final Acceptance)
## ENA DENTAL AUDIT (MINADENT v1.236.72)

**تاریخ بروزرسانی:** 2026-10-11  
**مبنا:** شواهد واقعی خروجی‌های ترمینال PowerShell در سیستم کاربر  

---

## ۱. جدول ارزیابی دقیق گیت‌های کیفیت (بدون اغراق یا ادعای فرضی)

| ردیف | نام گیت کیفیت | دستور اجراشده | شواهد مستند زنده | وضعیت رسمی |
| :--- | :--- | :--- | :--- | :--- |
| ۱ | **ISOLATION UNIT TEST GATE** | `npx vitest run src/lib/sandboxIsolation.test.ts` | ۱۴ آزمون در ۱۹.۶۵ ثانیه سبز شدند (۰ شکست) | **PASS** |
| ۲ | **DEMO REGRESSION UNIT GATE** | `npx vitest run src/lib/demoMode.test.ts` | ۷ آزمون در ۳.۱۵ ثانیه سبز شدند (۰ شکست) | **PASS** |
| ۳ | **SOURCE TYPECHECK GATE** | `tsc -p tsconfig.json --noEmit` | کد خروج ۰ — سورس کدهای عملیاتی بدون خطای تایپ | **PASS** |
| ۴ | **TEST TYPECHECK GATE** | `tsc -p tsconfig.test.json --noEmit` | کد خروج ۲ — ۳ خطای تایپ در `MobilePatientsDemo.test.tsx` | **FAIL** |
| ۵ | **VITE BUILD GATE** | `vite build --config vite.config.ts` | کد خروج ۰ — باندل تولیدی Vite با موفقیت ساخته شد | **PASS** |
| ۶ | **RUNTIME E2E ISOLATION GATE** | `npx playwright test e2e/sandbox-isolation.spec.ts` | آزمون مرورگر واقعی هنوز اجرا نشده است | **NOT TESTED** |
| ۷ | **GIT SAFETY GATE** | بررسی سلامت ۲۷ فایل ثبت‌نشده | تمام فایل‌ها بدون هیچ‌گونه Reset/Stash حفظ شده‌اند | **PASS** |

---

## ۲. ریشه‌یابی و طبقه‌بندی وضعیت شکست در `TEST TYPECHECK GATE`

- **ماهیت خطا:** نقص در سیستم داده‌های ساختگی فایل تست قدیمی `MobilePatientsDemo.test.tsx` (عدم همخوانی موک‌ها با اینترفیس‌های قرارداد `Patient` و `Treatment`).
- **تأثیر روی پروداکشن:** سورس‌کدهای پروداکشن و بیلد خروجی با `exit code 0` پاس شدند. خطای موجود منحصراً به گیت اعتبارسنجی تست‌های فرانت‌اند مربوط می‌شود.
- **اقدام اصلاحی:** ارائه طرح دیف ۳ سطری در سند `02A-test-typecheck-triage.md` جهت اصلاح موک‌ها بدون تضعیف سیستم انواع یا دستکاری مدل‌های اصلی دیتابیس.

---

## ۳. ارزیابی ریسک ماندگار: هشدار GoTrueClient
- هشدار `Multiple GoTrueClient instances detected` در تست‌های ایزولاسیون به دلیل ایمپورت‌های مکرر داینامیک کلاینت در حافظه یکپارچه تست‌رانر است.
- اگرچه در محیط jsdom نشت اطلاعات رخ نمی‌دهد، اما این هشدار ثابت می‌کند که هر دو نمونه از یک `storageKey` پیش‌فرض استفاده می‌کنند.
- **توصیه گیت امنیتی:** برای ایزولاسیون کامل نشست‌ها در مرورگرهای واقعی و ران‌های همزمان، لازم است در فازهای آتی متغیر `storageKey` در حالت دمو به `minadent-demo-auth` تفکیک گردد.
