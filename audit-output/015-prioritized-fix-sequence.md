# نقشه جامع اولویت‌بندی و توالی اصلاحات (Prioritized Remediation Sequence)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026 — مرحله 1.5  

---

## ۱. دیاگرام جریان فازبندی اصلاحات (Phased Fix Roadmap)

```
[Phase A: مهار خطر و ایزولاسیون تست]
          │
          ▼
[Phase B: امنیت داده، خروج و سالن انتظار]
          │
          ▼
[Phase C: اتمیسیتی ذخیره و رفع زامبی حذف]
          │
          ▼
[Phase D: همگام‌سازی Audit Log و حل تعارض]
          │
          ▼
[Phase E: اصلاح تاریخچه دیتابیس و اندروید]
          │
          ▼
[Phase F: رگرسیون نهایی و سنجش آمادگی انتشار]
```

---

## ۲. مشخصات تفصیلی فازهای شش‌گانه

---

### فاز A: مهار خطر و ایزولاسیون کامل تست (DEFECT-03 Containment)
- **هدف:** جلوگیری از آلودگی پایگاه داده با داده‌های دمو و آماده‌سازی زیرساخت تست مستقل.
- **فایل‌های تحت تغییر:**
  - [`artifacts/minadent/src/lib/db.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/db.ts)
  - [`artifacts/minadent/src/lib/demoMode.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts)
  - [`artifacts/minadent/src/lib/demoData.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoData.ts)
- **چرا تغییر لازم است:** در حال حاضر حالت دمو درون همان دیتابیس `minadent` داده می‌ریزد و ریسک نشت داده فیک به سرور پروداکشن وجود دارد.
- **داده‌های تحت تأثیر:** فقط فیکسچرهای حالت دمو.
- **تغییر اسکیما:** خیر.
- **روش بکاپ:** کپی کردن شاخه گیت پیش از اعمال ادیت.
- **روش بازگشت (Rollback):** `git checkout -- src/lib/demoMode.ts src/lib/demoData.ts src/lib/db.ts`.
- **معیار قبولی (PASS Criteria):** نام دیتابیس دمو به `minadent_demo` تغییر یابد؛ باز کردن `?demo=1` هیچ اثری روی آبجکت استورهای `minadent` نگذارد.
- **شرایط توقف (Abort Condition):** اگر تغییر نام دیتابیس مانع از اجرای سوئیت تست‌های Vitest شود.

---

### فاز B: امنیت حساب‌ها، پاکسازی نشست و سالن انتظار (DEFECT-01 & DEFECT-02)
- **هدف:** رفع نشت داده‌ها پس از خروج کاربر و حذف بارگذاری اطلاعات بیماران در نمایشگر عمومی سالن انتظار.
- **فایل‌های تحت تغییر:**
  - [`artifacts/minadent/src/lib/auth.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auth.ts)
  - [`artifacts/minadent/src/pages/WaitingRoomDisplay.tsx`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/pages/WaitingRoomDisplay.tsx)
  - [`artifacts/minadent/src/lib/operatoryWorkflow.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/operatoryWorkflow.ts)
- **چرا تغییر لازم است:** عدم پاکسازی IndexedDB هنگام Logout نقض صریح HIPAA است؛ همچنین لود کل بیماران در سالن انتظار نشت اطلاعات است.
- **داده‌های تحت تأثیر:** نشست‌های لوکال و کش مرورگر.
- **تغییر اسکیما:** خیر.
- **روش بکاپ:** خروجی گرفتن از IndexedDB از تب Application قبل از تست.
- **روش بازگشت:** `git restore` فایل‌های تغییریافته.
- **معیار قبولی:**
  1. پس از خروج، در صورت خالی بودن صف سینک، دیتابیس کلاینت پاک شود.
  2. صفحه `#/waiting-room` بدون لاگین هیچ رکوردی از کدملی و تلفن بیمار را لود نکند.
- **شرایط توقف:** در صورتی که دکمه خروج موجب حذف رکوردهای همگام‌نشده کاربر بدون اخطار شود.

---

### فاز C: اتمیسیتی ذخیره و رفع رکوردهای زامبی در حذف (DEFECT-06 & DEFECT-04)
- **هدف:** تضمین یکپارچگی ثبت لوکال با صف همگام‌سازی و انتشار صحیح واقعه حذف به سایر کلاینت‌ها.
- **فایل‌های تحت تغییر:**
  - [`artifacts/minadent/src/lib/api.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/api.ts)
  - [`artifacts/minadent/src/lib/sync.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts)
  - اضافه شدن فایل مایگریشن Tombstone: `20261011_055_tombstones_table.sql`
- **چرا تغییر لازم است:** جلوگیری از جا ماندن رکوردها در کلاینت بدون سینک شدن و ممانعت از احیای رکوردهای حذف‌شده در سایر دستگاه‌ها.
- **تغییر اسکیما:** بله (ایجاد جدول `tombstones` در سوپابیس).
- **روش بکاپ:** ایجاد Snapshot از دیتابیس سوپابیس و پشتیبان‌گیری محلی Dexie.
- **معیار قبولی:**
  1. تمامی متدهای ایجاد/ویرایش در `api.ts` درون تراکنش Dexie اجرا شوند.
  2. حذف رکورد در کلاینت ۱ باعث ثبت در `tombstones` شده و کلاینت ۲ در اولین Pull آن را پاک کند.
- **شرایط توقف:** اگر زمان اجرای تراکنش‌های محلی بیش از ۵۰ میلی‌ثانیه شود یا ارور Timeout رخ دهد.

---

### فاز D: همگام‌سازی Audit Log و حل تعارض (DEFECT-05)
- **هدف:** هدایت لاگ‌های ممیزی آفلاین به صف ارسال همگام‌سازی و ارتقای مکانیزم حل تعارض همزمان.
- **فایل‌های تحت تغییر:**
  - [`artifacts/minadent/src/lib/auditLog.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auditLog.ts)
  - [`artifacts/minadent/src/lib/sync.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts)
- **چرا تغییر لازم است:** لاگ‌های ثبت‌شده در قطعی اینترنت در حال حاضر به سرور ارسال نمی‌شوند.
- **تغییر اسکیما:** خیر (جدول `server_audit_log` در مایگریشن ۰۵۴ پیش‌بینی شده است).
- **معیار قبولی:** تست ثبت رخداد در حالت آفلاین، برقراری مجدد شبکه و تأیید حضور رکورد در صف ارسال.

---

### فاز E: امنیت اندروید و بررسی مایگریشن‌ها (DEFECT-08 & DEFECT-07)
- **هدف:** حذف پسورد هاردکدشده در بیلد گریدل و اجرای آزمایشی Reconcile در محیط لوکال.
- **فایل‌های تحت تغییر:**
  - [`android/app/build.gradle`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/android/app/build.gradle)
  - فایل‌های مایگریشن و اسکریپت ریشه `reconcile-migrations.ps1`
- **چرا تغییر لازم است:** حذف کلیدهای پیش‌فرض امنیتی و استانداردسازی بیلد APK.
- **تغییر اسکیما:** بستگی به تأیید تست محلی در داکر استیجینگ دارد.
- **معیار قبولی:** بیلد اندروید در غیاب متغیر محیطی با ارور واضح امنیتی متوقف شود و پسورد دیفالت نداشته باشد.

---

### فاز F: رگرسیون کامل و ارزیابی آمادگی انتشار
- **هدف:** اجرای کامل تست‌های واحد و E2E، تایپ‌چک ۱۰۰٪ و تأیید نهایی بدون رگرسیون.
- **معیار قبولی:** ۰ خطای TypeScript، قبولی ۱۰۰٪ تست‌های واحد Vitest و پاس شدن چک‌لیست دسترسی‌پذیری Playwright.
