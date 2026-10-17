# ENA DENTAL AUDIT — MINADENT v1.236.72
## OFFLINE RUNTIME DEPENDENCY INVENTORY & GAP ANALYSIS

- **تاریخ بررسی:** 2026-10-13  
- **محیط هدف:** Windows Sandbox (Offline Quarantine, `<Networking>Disable</Networking>`)  
- **مسیر پکیج:** `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\minadent-phase-a-e2e-review`  

---

## ۱. جدول موجودی وابستگی‌ها (Host vs. Sandbox)

| ردیف | مؤلفه اجرایی | مسیر در سیستم میزبان (Host) | وضعیت در هاست | وضعیت در Sandbox خام | وضعیت در پکیج فعلی |
| :---: | :--- | :--- | :---: | :---: | :---: |
| **۱** | **موتور Node.js** | `C:\Program Files\nodejs\node.exe` | ✅ موجود (v24.x، ~92 MB) | ❌ **مفقود** | ⚠️ آماده الحاق در پکیج |
| **۲** | **رانر Playwright** | `Minadent-Audit/artifacts/minadent/node_modules/@playwright/test` | ✅ موجود (v1.63.0) | ❌ **مفقود** | ⚠️ نیازمند استقرار فلت |
| **۳** | **مرورگر Chromium** | `C:\Users\mosta\AppData\Local\ms-playwright\chromium-1243\chrome-win` | ✅ موجود (~280 MB) | ❌ **مفقود** (فقط Edge هست) | ⚠️ آماده الحاق در پکیج |
| **۴** | **باندل برنامه تستی** | `artifacts/minadent/dist/audit-public` | ❌ **تولید نشده** | ❌ **مفقود** | 🛑 **مسدود** (نیازمند مجوز Build) |
| **۵** | **کانفیگ بیلد ایزوله** | `config/vite.audit.config.ts` | ✅ موجود و مستقر | ❌ وجود ندارد | ✅ مستقر در پکیج |
| **۶** | **هارنس شبکه ایزوله** | `tests/network-guard.ts` | ✅ موجود و مستقر | ❌ وجود ندارد | ✅ مستقر در پکیج |
| **۷** | **تست‌های E2E دمو** | `tests/sandbox-isolation.spec.ts` | ✅ موجود و مستقر | ❌ وجود ندارد | ✅ مستقر در پکیج |
| **۸** | **کدهای امنیتی دمو** | `src/lib/demoMode.ts` و `supabase.ts` | ✅ موجود و تاییدشده | ❌ وجود ندارد | ✅ مستقر در پکیج |

---

## ۲. اقلام مفقود قطعی برای اجرای درون Sandbox

1. **فایل‌های کامپایل‌شده اپلیکیشن (`dist/audit-public`):**
   - **چرا مفقود است؟** چون اجرای `vite build` طبق دستور صریح کاربر در این مرحله ممنوع است.
   - **اثر فقدان:** فایل `network-guard.ts` در خط ۷۴ مسیر فیزیکی `dist/audit-public` را جستجو می‌کند؛ بدون این پوشه، تست فوراً با خطای `ENOENT` متوقف خواهد شد.
2. **فایل اجرایی پرتابل `node.exe`:**
   - **چرا مفقود است؟** ویندوز سندباکس ویندوز نو و خام است و Node.js ندارد.
   - **راهکار:** فایل ۹۲ مگابایتی `node.exe` در هاست باید در پوشه ورودی کپی شود.
3. **پوشه باینری `chromium-1243`:**
   - **چرا مفقود است؟** سندباکس فقط Edge دارد؛ Playwright برای اجرای Chromium به رِویژن `1243` نیاز دارد.
   - **راهکار:** پوشه ۲۸۰ مگابایتی `ms-playwright\chromium-1243` باید در پوشه ورودی کپی شود.
