# اعتبارسنجی عمیق هشت نقص گزارش‌شده (Defect Verification Report)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026 — مرحله 1.5  

---

## ماتریس تفکیک‌پذیری اعتبارسنجی نقایص

برای هر نقص، تفکیک دقیق بین چهار سطح تحلیل انجام شده است:
1. **نقص ساختاری تأییدشده با کد (Structural Defect Confirmed by Code):** وجود باگ در منطق سورس کد به همراه فایل و خط دقیق.
2. **پیامد احتمالی در Runtime (Potential Runtime Consequence):** اثر منفی بر تجربه کاربری، امنیت یا تمامیت داده‌ها در محیط عملیاتی.
3. **رفتار تأییدشده در تست عملی (Behavior Confirmed by Test):** رفتاری که با تست شبیه‌سازی یا بازتولید شده است.
4. **ادعاهای نیازمند مدرک تکمیلی (Claims Needing Further Proof):** فرضیاتی که برای اثبات نهایی نیازمند اتصال به دیتابیس لایو یا تست فیزیکی دو دستگاه هستند.

---

### DEFECT-01: باقیماندن اطلاعات در IndexedDB پس از خروج کاربر (Logout PHI Retention)
- **فایل و محدوده خط:** [`artifacts/minadent/src/lib/auth.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auth.ts) — خطوط ۶۰۷ تا ۶۳۴ (تابع `signOut`)
- **مسیر فراخوانی (Call Chain):**
  `Layout.tsx (کلیک روی دکمه خروج)` ➔ `useAuth().signOut()` ➔ `supabase.auth.signOut({ scope: 'local' })` ➔ پاکسازی کلیدهای `localStorage` ➔ `setSession(null)`
- **نقص ساختاری تأییدشده با کد:**
  تابع `signOut` صرفاً کلیدهای `minadent-auth`، `CACHED_PROFILE_KEY` و `REAL_REFRESH_TOKEN_KEY` را از `localStorage` پاک می‌کند. هیچ دستوری برای فراخوانی `db.delete()` یا خالی کردن جدول‌های Dexie (`db.patients.clear()`, `db.treatments.clear()`, ...) وجود ندارد.
- **پیامد در Runtime:**
  پس از خروج دندانپزشک، ۱۰۰٪ رکوردهای بیماران در حافظه مرورگر دستگاه باقی می‌مانند. هر شخصی با باز کردن تب جدید یا کنسول DevTools می‌تواند تمام دیتابیس را استخراج کند.
- **آزمون بازتولید ایمن (Safe Reproduction Test):**
  در مرورگر وارد شوید، داده‌ها بارگذاری شوند، سپس روی Logout کلیک کنید. در کنسول عبارت `indexedDB.open('minadent')` را اجرا کرده و جدول `patients` را بخوانید؛ تمامی رکوردها قابل مشاهده خواهند بود.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-02: بارگذاری اطلاعات کامل بیماران در نمایشگر سالن انتظار (Waiting Room Data Exposure)
- **فایل و محدوده خط:**
  1. [`artifacts/minadent/src/components/Layout.tsx`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx) — خطوط ۱۱۶۸ تا ۱۱۸۰ (مسیریابی بدون نیاز به احراز هویت)
  2. [`artifacts/minadent/src/pages/WaitingRoomDisplay.tsx`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/pages/WaitingRoomDisplay.tsx) — خطوط ۲۰، ۳۸ تا ۴۲ و خطوط ۲۵۰ تا ۲۸۰
- **مسیر فراخوانی (Call Chain):**
  باز کردن URL با هش `#/waiting-room` ➔ دور زدن گیت ورود `if (!session) return <Login />` در `Layout.tsx` ➔ رندر `WaitingRoomDisplay` ➔ اجرای `fetchPatients()` در `useEffect` ➔ خواندن کامل `db.patients.toArray()` ➔ ذخیره در استیت `const [patients, setPatients] = useState<Patient[]>([])`
- **نقص ساختاری تأییدشده با کد:**
  نمایشگر دیواری سالن انتظار برای نمایش نام ماسک‌شده بیمار (مثلاً «علی م.»)، کل رکورد بیمار شامل شماره موبایل، کدملی، آدرس و شماره پرونده را از IndexedDB دریافت می‌کند و در حافظه کلاینت نگه می‌دارد.
- **پیامد در Runtime:**
  اگر مانیتور سالن به یک مینی‌کامپیوتر یا کیوسک با کیبورد/ماوس وصل باشد، هر فردی می‌تواند با فشردن کلیدهای میانبر، سورس کلاینت را Inspect کرده و به استیت React دسترسی یابد.
- **آزمون بازتولید ایمن:**
  در حالت آفلاین یا بدون لاگین به آدرس `http://localhost:5173/#/waiting-room` بروید؛ صفحه بدون درخواست پسورد لود شده و در تب Network/Memory اطلاعات کل بیماران در آبجکت کامپوننت موجود است.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-03: اشتراک پایگاه داده محلی بین Demo و محیط واقعی (Demo & Live DB Colocation)
- **فایل و محدوده خط:**
  1. [`artifacts/minadent/src/lib/db.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/db.ts) — خط ۱۰۹ (`super('minadent')`)
  2. [`artifacts/minadent/src/lib/demoMode.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts) — خطوط ۱۵۷ تا ۱۷۰ (`indexedDB.open('minadent')`)
  3. [`artifacts/minadent/src/lib/demoData.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoData.ts) — خط ۱۸ (`DEMO_CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'`)
  4. [`artifacts/minadent/src/lib/supabase.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/supabase.ts) — خط ۴ (`CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'`)
- **نقص ساختاری تأییدشده با کد:**
  شناسه کلینیک دمو دقیقا برابر با شناسه کلینیک عملیاتی است و رکوردهای ساختگی دمو درون دیتابیس اصلی کلاینت به نام `'minadent'` تزریق (`store.put`) می‌شوند. فلگ دمو فقط در `sessionStorage` ذخیره می‌شود و پس از بستن تب پاک می‌شود، اما رکوردهای فیک در IndexedDB باقی می‌مانند!
- **پیامد در Runtime:**
  در صورت اجرای دمو روی مرورگر مطب، داده‌های دمو با داده‌های واقعی مخلوط شده و با باز شدن مجدد برنامه به عنوان داده جدید به دیتابیس ابری پوش می‌شوند.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-04: منتقل‌نشدن حذف رکوردها بین دستگاه‌ها (Zombie Records on Deletion)
- **فایل و محدوده خط:** [`artifacts/minadent/src/lib/sync.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts) — خط ۳۹۲ (پوش حذف) و خطوط ۱۸۰ تا ۲۲۶ (پول تغییرات)
- **مسیر فراخوانی (Call Chain):**
  دستگاه ۱ رکورد را حذف می‌کند ➔ `sync.ts` پوش `delete` را به سرور می‌زند ➔ رکورد از سرور پاک می‌شود ➔ دستگاه ۲ متد `pullTable` را صدا می‌زند ➔ کوئری سرور `select('*').gt('updated_at', lastSync)` رکوردهای موجود را برمی‌گرداند ➔ رکورد حذف‌شده در لیست بازگشتی نیست ➔ دستگاه ۲ هیچ دستوری برای حذف ردیف لوکال دریافت نمی‌کند.
- **نقص ساختاری تأییدشده با کد:**
  در پروتکل همگام‌سازی، هیچ مفهومی به نام Tombstone یا Soft-Delete برای انتقال واقعه حذف به سایر کلاینت‌ها پیاده‌سازی نشده است.
- **پیامد در Runtime:**
  رکوردی که دکتر ۱ پاک کرده، روی تبلت دکتر ۲ تا ابد باقی می‌ماند. اگر دکتر ۲ آن را باز و ویرایش کند، رکورد مجدداً در سرور زنده می‌شود (Zombie Record).
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-05: مفقود شدن لاگ‌های حسابرسی آفلاین (Offline Audit Log Loss)
- **فایل و محدوده خط:** [`artifacts/minadent/src/lib/auditLog.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auditLog.ts) — خطوط ۶۸ تا ۸۶
- **مسیر فراخوانی:**
  انجام عملیات بالینی/مالی ➔ `logAudit()` ➔ ثبت در جدول لوکال `db.audit_log` ➔ تلاش مستقیم برای فراخوانی `supabase.rpc('write_audit_log')`
- **نقص ساختاری تأییدشده با کد:**
  در زمان آفلاین، فراخوانی RPC با خطا مواجه شده و در `catch` بلعیده می‌شود. رکورد لاگ **هرگز به جدول `sync_queue` اضافه نمی‌شود**. بنابراین با برقراری مجدد اینترنت، هیچ مکانیزمی برای ارسال لاگ‌های گذشته وجود ندارد.
- **پیامد در Runtime:**
  زنجیره قانونی و غیرقابل دستکاری Audit Log در سرور دارای خلأهای زمانی جدی از فعالیت‌های دوران قطعی اینترنت خواهد بود.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-06: عدم اتمیک بودن ذخیره محلی و صف ارسال (Non-Atomic Writes & Queue)
- **فایل و محدوده خط:** [`artifacts/minadent/src/lib/api.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/api.ts) — خطوط ۱۱۳-۱۱۵ (`createPatient`), ۱۲۶-۱۲۷ (`updatePatient`), ۲۴۱-۲۴۲ (`createAppointment`), و ...
- **نقص ساختاری تأییدشده با کد:**
  عملیات ذخیره رکورد در جدول اصلی (`db.patients.put`) و درج در صف ارسال (`queueOperation`) به صورت دو پرامیس ناهمگام مجزا و خارج از تراکنش دیتابیس (`db.transaction('rw', [db.patients, db.sync_queue], ...)`) نوشته شده‌اند.
- **پیامد در Runtime:**
  اگر در فاصله میلی‌ثانیه‌ای میان این دو دستور، تب مرورگر بسته شود یا سیستم ریستارت شود، داده در دیتابیس محلی ذخیره می‌شود اما هرگز وارد صف ارسال نخواهد شد.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**

---

### DEFECT-07: ناهماهنگی تاریخچه Migrationها (Migration History Drift)
- **فایل و محدوده خط:**
  1. [`artifacts/minadent/supabase/migrations/20261010_reconcile_migration_history.sql`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/supabase/migrations/20261010_reconcile_migration_history.sql)
  2. اسکریپت ریشه مخزن: `reconcile-migrations.ps1`
- **شواهد متن فایل:**
  در خطوط ۵ تا ۸ فایل reconcile صراحتاً ثبت شده است:
  `Migrations 037 through 053 were applied to production OUT OF BAND (manually, via Dashboard SQL Editor) but were never recorded in supabase_migrations.schema_migrations. The history table stops at 036, while the live schema is at 053.`
- **تفکیک ادعا از واقعیت سرور:**
  این سند در مخزن وجود دارد، اما بدون کوئری مستقیم Read-only به دیتابیس لایو، وضعیت جاری سرور (اینکه آیا شخص دیگری اسکریپت را قبلاً زده یا نه) **یک فرضیه با احتمال بسیار بالا اما نیازمند تأیید در زمان تست زنده سرور** است.
- **وضعیت ادعا:** **مستندات مخزن اثبات‌شده؛ وضعیت دقیق سرور نیازمند اعتبارسنجی در فاز مربوطه**

---

### DEFECT-08: وجود رمز پیش‌فرض Android Keystore (Hardcoded Keystore Fallback)
- **فایل و محدوده خط:** [`android/app/build.gradle`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/android/app/build.gradle) — خطوط ۲۱ تا ۲۵
- **کد واقعی:**
  ```groovy
  storePassword System.getenv("KEYSTORE_PASSWORD") ?: "minadent123456"
  keyAlias System.getenv("KEY_ALIAS") ?: "minadent"
  keyPassword System.getenv("KEY_PASSWORD") ?: "minadent123456"
  ```
- **نقص ساختاری تأییدشده با کد:**
  در صورت عدم تنظیم متغیرهای محیطی در سیستم بیلد، فایل خروجی APK با رمز ثابت امضا می‌شود.
- **وضعیت ادعا:** **تأییدشده قطعی در سورس کد (PROVEN STRUCTURAL DEFECT)**
