# طرح جامع اصلاح موتور همگام‌سازی و تاب‌آوری داده‌ها (Sync Engine Remediation Plan)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026 — مرحله 1.5  

---

## ۱. اهداف مهندسی بازطراحی موتور Sync

برای رفع نقایص DEFECT-04، DEFECT-05، DEFECT-06 و جلوگیری از رکوردهای زامبی یا مفقود شدن تغییرات، موتور همگام‌سازی بر اساس اصول سیستم‌های توزیع‌شده بازطراحی می‌شود.

---

## ۲. راهکارهای تفصیلی ۱۰گانه

### A. تراکنش‌های اتمیک در ذخیره‌سازی محلی و صف ارسال (Atomic Dexie Transactions)
- **مسئله:** فراخوانی جداگانه `db.table.put()` و `queueOperation()` فاقد تضمین اتمیسیتی است.
- **راهکار اصلاحی:**
  ایجاد تابع پایه انتزاعی تراکنش در `api.ts`:
  ```ts
  export async function executeAtomicWrite<T extends { id: string }>(
    tableName: TableName,
    operation: 'insert' | 'update' | 'delete',
    record: T,
    baseSyncVersion?: number
  ): Promise<void> {
    await db.transaction('rw', [(db as any)[tableName], db.sync_queue], async () => {
      if (operation === 'delete') {
        await (db as any)[tableName].delete(record.id)
      } else {
        await (db as any)[tableName].put(record)
      }
      await db.sync_queue.add({
        table_name: tableName,
        operation,
        record_id: record.id,
        data: record,
        created_at: Date.now(),
        retry_count: 0,
        base_sync_version: baseSyncVersion,
      })
    })
  }
  ```
- **اثر:** غیرممکن شدن وضعیت رکورد یتیم؛ یا هر دو ذخیره می‌شوند یا هیچ‌کدام.

### B & C. پروتکل انتشار حذف با Tombstone و جلوگیری از احیای رکوردهای زامبی
- **مسئله:** دستور `delete` سطر را از سرور پاک می‌کند و دستگاه ۲ در متد `pull` متوجه حذف نمی‌شود.
- **راهکار اصلاحی:**
  1. **افزودن جدول ردیابی حذف (Tombstones Table):**
     در پایگاه داده سرور (و کلاینت) جدول زیر افزوده می‌شود:
     ```sql
     CREATE TABLE public.tombstones (
       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
       clinic_id UUID NOT NULL,
       table_name TEXT NOT NULL,
       record_id TEXT NOT NULL,
       deleted_at TIMESTAMPTZ NOT NULL DEFAULT now()
     );
     CREATE INDEX tombstones_clinic_deleted_idx ON public.tombstones (clinic_id, deleted_at DESC);
     ```
  2. **اصلاح متد `pullTable` در `sync.ts`:**
     در هر چرخه Pull، علاوه بر رکوردهای تغییریافته، جدول `tombstones` نیز با فیلتر `deleted_at > lastSync` واکشی می‌شود:
     ```ts
     const { data: tombstones } = await supabase
       .from('tombstones')
       .select('table_name, record_id')
       .eq('clinic_id', CLINIC_ID)
       .gt('deleted_at', lastSync)
     
     for (const t of tombstones) {
       await (db as any)[t.table_name]?.delete(t.record_id)
     }
     ```
  3. **دوره نگهداری (Retention):** سطرهای Tombstone پس از ۹۰ روز توسط کران‌جاب سرور پاکسازی می‌شوند.

### D. مدیریت تغییر همزمان و رابط کاربری حل تعارض (Conflict Resolution UI)
- **مسئله:** هنگام ناهماهنگی `sync_version`، داده‌ها در صف متوقف می‌شوند و کاربر متوجه نمی‌شود.
- **راهکار اصلاحی:**
  - در صورت بروز تعارض (`version conflict`)، سطر جدید سرور و نسخه محلی کاربر با فیلدهای متفاوت تفکیک می‌شوند.
  - برای فیلدهای مستقل (مانند ثبت سطوح مختلف یک دندان)، ادغام فیلدی (Field-Level Merge) خودکار اعمال می‌شود.
  - برای رکوردهای حیاتی مالی و دارویی، مودال گرافیکی مقایسه دو نسخه (Side-by-side Conflict Resolver) به کاربر نمایش داده می‌شود تا نسخه موردنظر را انتخاب کند.

### E. فرآیند آزمون مجدد ایمن (Idempotent Retry & Deduplication)
- هر عملیات در `sync_queue` دارای شناسه ردیابی یکتا (`client_mutation_id`) بر مبنای UUID است.
- سرور عملیات تکراری ارسالی بر اثر قطعی شبکه را شناسایی کرده و از درج مجدد جلوگیری می‌نماید.

### F. همگام‌سازی تضمینی لاگ‌های حسابرسی آفلاین (Reliable Offline Audit Logs)
- **اصلاح:** ثبت لاگ حسابرسی مستقیماً از طریق `executeAtomicWrite('audit_log', ...)` در جدول محلی و صف ارسال قرار می‌گیرد.
- در زمان برقراری مجدد شبکه، همانند سایر جدول‌ها، لاگ‌ها به جدول `server_audit_log` در سرور منتقل می‌شوند.

### G. جلوگیری قطعی از نشت داده میان کلینیک‌ها
- اجبار شرط `clinic_id = CLINIC_ID` در تمام فراخوانی‌های پایگاه داده و کنترل تطابق با JWT توکن.

### H. بازیابی خودکار پس از قطعی برق و سقوط تب (Crash Recovery)
- در شروع اجرای برنامه، صف `sync_queue` با شاخص زمان بررسی می‌شود. رکوردهایی که در حالت `syncing` معلق مانده‌اند، به وضعیت `pending` بازگردانده می‌شوند.

### I & J. مانیتورینگ نرخ تأخیر و سنجش عملکرد Sync
- ثبت شاخص‌های زمان پاسخ (Sync Latency Histogram) و نمایش آیکون زنده اتصال در نوار هدر با نمایش میلی‌ثانیه آخرین همگام‌سازی موفق.
