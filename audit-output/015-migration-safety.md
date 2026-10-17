# ایمنی مایگریشن‌ها و مهار ریسک پایگاه داده ابری (Database Migration Safety Plan)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026 — مرحله 1.5  

---

## ۱. ارزیابی عینی شکاف میان فایل‌های مخزن و وضعیت سرور

### وضعیت فایل‌های مخزن
- در دایرکتوری [`artifacts/minadent/supabase/migrations`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/supabase/migrations) دقیقاً **۵۱ فایل SQL** شمارش شد.
- اسکریپت [20261010_reconcile_migration_history.sql](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/supabase/migrations/20261010_reconcile_migration_history.sql) ادعا می‌کند که مایگریشن‌های ۰۳۷ تا ۰۵۳ به صورت دستی در داشبورد اجرا شده و در جدول بوک‌کیپینگ `supabase_migrations.schema_migrations` وارد نشده‌اند.

### اصل اساسی ممیزی: عدم تعمیم فرضیه به سرور لایو
- وجود این اسکریپت در مخزن به تنهایی اثبات نمی‌کند که وضعیت جاری پایگاه داده پروداکشن دقیقاً در این نقطه متوقف است؛ ممکن است تیم فنی دیتابیس قبلاً بخشی از این رکوردها را اعمال کرده باشد یا تغییرات دیگری روی سرور داده باشد.
- بنابراین اجرای سرخود هر اسکریپت Reconcile یا `supabase db push` می‌تواند خطرات زیر را در بر داشته باشد:
  1. تلاش برای اجرای مجدد فایل‌های تغییر داده (مانند اسکریپت‌های بازتولید سوابق ۰۲۹ تا ۰۳۱) و ایجاد خطای Duplicate Key یا دابل‌محاسبه بدهی‌ها.
  2. قفل شدن جداول دیتابیس در ساعات کاری مطب.

---

## ۲. پروتکل پنج‌مرحله‌ای ایمن برای رفع ناهمگامی دیتابیس (Safe Remediation Protocol)

هیچ عملیاتی نباید روی دیتابیس پروداکشن انجام شود مگر با طی این پنج گام سخت‌گیرانه:

```
[گام ۱: پشتیبان‌گیری کامل L0] ──► [گام ۲: استخراج اسکیما Read-only] ──► [گام ۳: مقایسه عینی Diff] ──► [گام ۴: تست در Staging] ──► [گام ۵: ثبت ایمن تاریخچه]
```

### گام ۱: تهیه نسخه پشتیبان کامل فیزیکی و لاجیکال (Full Backup Prerequisite)
- پیش از هرگونه اقدام، باید یک نسخه Snapshot کامل از پنل مدیریت Supabase و یک نسخه خروجی استاندارد با دستور زیر تهیه شود:
  ```bash
  # تهیه دامپ کامل ساختار و داده‌ها در محیط امن خارج از مخزن
  pg_dump -h db.gkxkihdibkmpryopbkkz.supabase.co -U postgres -d postgres -F c -b -v -f minadent_pre_migration_backup.dump
  ```

### گام ۲: واکشی فقط-خواندنی جدول تاریخچه و اسکیما (Read-Only Schema Inspection)
- بدون هیچ تغییری، تنها کوئری زیر روی دیتابیس اجرا می‌شود تا آخرین رکوردهای ثبت‌شده مشخص گردند:
  ```sql
  SELECT version, name, inserted_at FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 25;
  ```

### گام ۳: اعتبارسنجی تفاوت‌های واقعی (Schema Diff Verification)
- با مقایسه ساختار واقعی جداول در سرور با ساختار تعریف‌شده در فایل‌های DDL مخزن، بررسی می‌شود که آیا فیلدهایی نظیر `sync_version` روی جداول هدف (مثلاً `perio_exams` و `ortho_exams`) واقعاً در پروداکشن وجود دارند یا خیر.

### گام ۴: شبیه‌سازی در محیط آزمایشی ایزوله (Staging Replay Test)
- فایل دامپ در یک دیتابیس تستی (Local Docker Postgres) Restore می‌شود.
- اسکریپت Reconcile و اسکریپت ۰۵۴ روی محیط تست اجرا شده و صحت عملکرد و عدم بروز ارور تأیید می‌گردد.

### گام ۵: ثبت کنترل‌شده در محیط لایو (Production Reconciliation)
- تنها در صورتی که گام‌های ۱ تا ۴ با موفقیت ۱۰۰٪ سپری شوند، سطرهای مفقود جدول تاریخچه با دستور `INSERT ... ON CONFLICT DO NOTHING` ثبت می‌شوند تا ابزار اتوماسیون CI/CD و `supabase db push` از حالت بن‌بست خارج شود.
