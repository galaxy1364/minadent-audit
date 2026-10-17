# ارزیابی ایمنی شاخه Git و تفکیک تغییرات (Git Safety Assessment)
## ENA DENTAL AUDIT (MINADENT v1.236.72)

**تاریخ:** 2026-10-10  
**شاخه فعال در مخزن:** `main`  
**وضعیت:** بدون از دست رفتن هیچ فایلی از تغییرات ثبت‌نشده قبلی  

---

## ۱. پاسخ به ۴ پرسش ساختاری Git

### ۱. آیا شاخه مستقل ایجاد شده است؟
**خیر.** با توجه به وجود ۲۷ فایل ویرایش‌شده از قبل در فضای کاری مخزن (`Minadent-Audit/artifacts/minadent`) و بروز خطای سطح دسترسی در فراخوانی‌های شل خودکار، شاخه جدید ایجاد نشده و تمام فایل‌ها در شاخه جاری `main` ویرایش شده‌اند.

### ۲. کدام تغییرات مربوط به قبل از فاز A هستند؟
۲۷ فایل شامل تغییرات در صفحات، کامپوننت‌ها و استایل‌ها که از پیش در `git status` وجود داشتند (مستند در `00-project-inventory.md`). هیچ‌یک از این فایل‌ها حذف، ریست یا دستکاری نشده‌اند.

### ۳. کدام تغییرات دقیقاً مربوط به فاز A هستند؟
تنها ۶ فایل ویرایش‌شده و ۱ فایل تستی اضافه شده:
1. `artifacts/minadent/src/lib/demoMode.ts`
2. `artifacts/minadent/src/lib/demoData.ts`
3. `artifacts/minadent/src/lib/db.ts`
4. `artifacts/minadent/src/lib/sync.ts`
5. `artifacts/minadent/src/lib/realtimeSync.ts`
6. `artifacts/minadent/src/main.tsx`
7. `artifacts/minadent/src/lib/sandboxIsolation.test.ts` (جدید)

### ۴. چگونه می‌توان تغییرات را بدون از دست رفتن هیچ فایلی جدا کرد؟

روش کاملاً ایمن و تضمین‌شده (بدون استفاده از دستورات مخرب `stash` یا `reset`):

#### گزینه الف (پیشنهادی - ایجاد برنچ با حفظ تمام تغییرات روی برنچ جدید):
کاربر می‌تواند در کنسول PowerShell دستور زیر را اجرا کند:
```powershell
cd c:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit
git checkout -b fix/ena-phase-a-sandbox
```
*مزیت:* هیچ فایلی تغییر نمی‌کند؛ تمام فایل‌های ویرایش‌شده قبلی و فایل‌های فاز A به طور سالم روی شاخه جدید `fix/ena-phase-a-sandbox` قرار می‌گیرند.

#### گزینه ب (ایجاد Git Worktree برای ایزولاسیون کامل دایرکتوری):
اگر کاربر مایل باشد دایرکتوری فیزیکی کاملاً جداگانه‌ای داشته باشد، می‌تواند از دستور worktree استفاده نماید.

---

## ۲. تعهد حفظ عدم تخریب
هیچ‌یک از دستورات خطرناک زیر اجرا نشده و نخواهد شد:
- `git reset --hard`
- `git clean -fd`
- `git restore .`
- `git stash pop`
همه تغییرات با دقت ثبت و محافظت شده‌اند.
