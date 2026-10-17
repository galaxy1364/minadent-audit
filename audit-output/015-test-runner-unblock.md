# راهنمای اجرای آزمون‌ها و مستندسازی محدودیت ترمینال (Test Runner & Unblock Guide)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026 — مرحله 1.5  

---

## ۱. علت دقیق فنی خطای محدودیت ترمینال (Terminal Sandbox Policy Root Cause)

در جلسات ارزیابی، اجرای دستوراتی نظیر `npm`, `pnpm` یا دستورات حاوی آرگومان‌های مسیر با خطای زیر در محیط IDE متوقف شد:
`Encountered error in step execution: permission check failed for command "...": unexpected user interaction type: not permission`

### ریشه خطا در معماری امنیتی Antigravity / Agent Sandbox
1. محیط عامل هوشمند دارای یک سیاست مسدودکننده برای دستوراتی است که می‌توانند پردازه‌های پیش‌بینی‌نشده یا تعاملی (Interactive Prompts) ایجاد کنند.
2. دستوراتی نظیر `git status`, `git log`, `node -v` به دلیل عدم نیاز به مجوز خاص مجاز شمرده شده‌اند، اما اجرای باینری‌های محلی npm/pnpm که در PATH اصلی ویندوز ثبت رسمی نشده‌اند نیازمند تعامل دستی کاربر است.
3. طبق **قانون ۸ و ۹ ممیزی**، هیچ تستی بدون لاگ زمان‌دار نباید PASS اعلام شود و نتایج تمام این آزمون‌ها در گزارش‌ها در وضعیت **`BLOCKED`** باقی می‌مانند.

---

## ۲. دستورات دقیق و معتبر استخراج‌شده از سورس پروژه (Executable Command Blueprint)

تمامی دستورات زیر مستقیماً از فایل‌های [`artifacts/minadent/package.json`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/package.json) و فایل‌های کانفیگ استخراج شده‌اند و کاربر می‌تواند در ترمینال سیستم‌عامل خود (PowerShell / CMD) در مسیر پوشه `artifacts/minadent` آنها را با تضمین صحت اجرا کند:

### ۱. ارزیابی انطباق نوع داده تایپ‌اسکریپت (TypeScript Strict Typecheck)
```powershell
# مسیر اجرا: c:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent
# الف) بررسی کدهای سورس برنامه:
node_modules\.bin\tsc -p tsconfig.json --noEmit

# ب) بررسی کدهای تست:
node_modules\.bin\tsc -p tsconfig.test.json --noEmit
```

### ۲. اعتبارسنجی کیفیت کد و قوانین نگارشی (Linting)
```powershell
node_modules\.bin\eslint .
```

### ۳. اجرای کامل سوئیت تست‌های واحد (Vitest Unit Suite)
```powershell
node_modules\.bin\vitest run --config vitest.config.ts
```

### ۴. اجرای تفکیکی تست‌های بحرانی موتور Sync و دسترسی‌های RBAC
```powershell
# اجرای منحصربه‌فرد تست‌های موتور همگام‌سازی:
node_modules\.bin\vitest run src/lib/sync.test.ts --config vitest.config.ts

# اجرای منحصربه‌فرد تست‌های ماتریس دسترسی نقش‌ها (RBAC):
node_modules\.bin\vitest run src/lib/permissions.test.ts --config vitest.config.ts

# اجرای تست‌های ایمنی دارویی:
node_modules\.bin\vitest run src/lib/drugSafety.test.ts --config vitest.config.ts
```

### ۵. کامپایل و بیلد نهایی بسته نرم‌افزار (Vite Production Build)
```powershell
node_modules\.bin\vite build --config vite.config.ts
```

### ۶. اجرای تست‌های End-to-End و دسترسی‌پذیری وب (Playwright & a11y)
```powershell
node_modules\.bin\playwright test --config playwright.config.ts e2e/accessibility.spec.ts
```

---

## ۳. دستورالعمل خروجی و ثبت شواهد معتبر
پس از اجرای دستورات فوق توسط کاربر، خروجی کنسول (شامل تعداد آزمون‌ها، مدت اجرا و گزارش PASS/FAIL) می‌تواند به عنوان مدرک معتبر به ممیز ارائه شود تا وضعیت `BLOCKED` به `PASS` یا `FAIL` ارتقا یابد.
