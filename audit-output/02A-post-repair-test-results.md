# شواهد زنده و دستورالعمل راستی‌آزمایی پس از اصلاح نهایی
## ENA DENTAL AUDIT (MINADENT v1.236.72)

**تاریخ:** 2026-10-11  

---

## ۱. شواهد ثبت‌شده از اجرای مرحله قبل (PowerShell لاگ کاربر)
- **اجرای Vitest روی ۳ فایل تست:**
  - `src/components/MobilePatientsDemo.test.tsx` (۳ تست)
  - `src/lib/sandboxIsolation.test.ts` (۱۴ تست)
  - `src/lib/demoMode.test.ts` (۷ تست)
  - **مجموع آزمون‌ها:** ۲۴ آزمون از ۲۴ آزمون کاملاً پاس شدند (**24/24 PASS**).
  - **کد خروج آزمون‌های انتخابی:** `Selected Tests Exit Code: 0`
  - **مدت زمان کل اجرای پروسه Vitest:** ۱۱.۳۶ ثانیه

- **هشدارهای ثبت‌شده در جریان اجرا:**
  1. **هشدار GoTrueClient:**
     `Multiple GoTrueClient instances detected in the same browser context. It is not recommended to use multiple instances with the same storage key.`
  2. **هشدارهای React Router (Future Flags):**
     `React Router Future Flag Warning: React Router will begin wrapping state updates in React.startTransition in v7...`
     `React Router Future Flag Warning: Relative route resolution within Splat routes is changing in v7...`
  *(این هشدارها هیچ‌کدام مانع قبولی ۲۴ تست نشده‌اند، اما طبق دستور ممیزی ریسک آن‌ها صفر ادعا نمی‌شود).*

---

## ۲. دستورات PowerShell جهت اعتبارسنجی نهایی (کاربر گرامی):

لطفاً در ترمینال PowerShell دستور زیر را اجرا فرمایید تا رفع دو خطای آخر کامپایل تایپ‌اسکریپت و کد خروج صفر راستی‌آزمایی شود:

```powershell
cd "C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent"

.\node_modules\.bin\tsc.cmd -p tsconfig.test.json --noEmit
Write-Host "Test Typecheck Exit Code: $LASTEXITCODE"

.\node_modules\.bin\vitest.cmd run src/components/MobilePatientsDemo.test.tsx src/lib/sandboxIsolation.test.ts src/lib/demoMode.test.ts --config vitest.config.ts
Write-Host "Selected Tests Exit Code: $LASTEXITCODE"
```

### مقادیر مورد انتظار:
- `Test Typecheck Exit Code: 0` (رفع ۱۰۰٪ خطاهای تایپ‌اسکریپت تست‌ها)
- `Selected Tests Exit Code: 0` (قبولی کامل ۲۴ تست)
