# گزارش شکاف‌های بحرانی امنیت داده‌ها و یکپارچگی موتور همگام‌سازی (Critical Security & Sync Engine Gaps)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ ارزیابی:** 10 اکتبر 2026  

---

## ۱. شکاف‌های بحرانی امنیت و حفاظت از داده‌های سلامت (Patient Data Security Gaps)

### ۱. بقای کامل داده‌های بالینی پس از خروج کاربر (Logout Data Persistence)
- **شواهد کد:** در فایل [`src/lib/auth.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auth.ts) خطوط ۶۰۷ تا ۶۳۴ تابع `signOut` بررسی شد.
- **یافته قطعی:** تابع `signOut` تنها توکن‌های لاگین در `localStorage` و استیت‌های React را پاک می‌کند:
  ```ts
  localStorage.removeItem('minadent-auth')
  localStorage.removeItem(CACHED_PROFILE_KEY)
  ...
  setSession(null)
  setProfile(null)
  ```
  **هیچ کدی برای پاکسازی یا قفل پایگاه داده IndexedDB (`db.patients`, `db.treatments`, `db.payments`) وجود ندارد!**
- **اثر امنیتی:** پس از زدن دکمه خروج توسط دندانپزشک، ۱۰۰٪ پرونده‌های بیماران، تصاویر رادیولوژی و تراکنش‌های مالی به صورت متن آشکار در حافظه مرورگر باقی می‌مانند.

### ۲. آلودگی متقاطع داده‌ها هنگام ورود کاربر جدید به همان رایانه (Cross-User Data Contamination)
- اگر پزشک از سیستم خارج شود و منشی یا تکنسین نظافت با نقش محدود وارد شود، از آنجا که فرانت‌اند داده‌ها را مستقیماً با `db.patients.toArray()` می‌خواند، **کاربر با دسترسی پایین‌تر به تمامی اطلاعاتی که کاربر قبلی لود کرده دسترسی خواهد داشت.**
- تفکیک نقش‌ها (RBAC) صرفاً در سطح دسترسی به صفحات (Route Guard) است و لایه داده محلی میان نقش‌های مختلف ایزوله نشده است.

### ۳. احراز هویت آفلاین و دور زدن لغو دسترسی پرسنل (Offline Auth & Permission Revocation Bypass)
- **شواهد کد:** در `auth.ts` خطوط ۵۲۴ تا ۵۴۵ تابع `offlineFallbackSignIn`:
  کاربری که اینترنت ندارد، با بررسی ایمیل خود در مقایسه با `getCachedProfile()` می‌تواند با نقش کش‌شده وارد برنامه شود.
- **سناریوی خطر:** اگر یک پرسنل اخراج شود و دسترسی او در داشبورد سرور لغو گردد، در صورت قطع اتصال اینترنت سیستم مطب یا قطع عمدی کابل شبکه توسط آن پرسنل، سیستم به راحتی به او اجازه ورود کامل به نرم‌افزار و مشاهده پرونده‌ها را می‌دهد!

### ۴. نشت اطلاعات هویتی در پرتال عمومی سالن انتظار (`#/waiting-room`)
- **شواهد کد:** در [`src/components/Layout.tsx`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx) خط ۱۱۶۸:
  مسیر `#/waiting-room` **قبل از بررسی وضعیت احراز هویت و لاگین** اجرا می‌شود.
- در فایل [`src/pages/WaitingRoomDisplay.tsx`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/pages/WaitingRoomDisplay.tsx) خط ۲۰ و ۴۱:
  این صفحه توابع `fetchAppointments()` و `fetchPatients()` را مستقیماً فراخوانی کرده و تمام بیماران را در استیت کلاینت بارگذاری می‌کند:
  ```ts
  const [patients, setPatients] = useState<Patient[]>([])
  ```
- **آسیب‌پذیری:** هر فردی که به مانیتور متصل به کامپیوتر سالن انتظار دسترسی داشته باشد (یا کیوسک لمسی)، با زدن کلید F12 یا ابزار Inspect می‌تواند کلیه سوابق بیماران کلینیک را بدون نیاز به لاگین استخراج کند.
- علاوه بر این، در سیستم اعلام صوتی پیجینگ ([operatoryWorkflow.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/operatoryWorkflow.ts) خط ۹۰)، در صورت ارسال نام کامل، نام و نام‌خانوادگی بیمار از بلندگوی سالن خوانده می‌شود که در تناقض با الزامات حفظ حریم خصوصی است.

### ۵. مفقود شدن لاگ‌های حسابرسی در حالت قطعی اینترنت (Audit Log Discard)
- **شواهد کد:** در [`src/lib/auditLog.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/auditLog.ts) خطوط ۶۸ تا ۸۶:
  ثبت لاگ سرور با تابع `supabase.rpc('write_audit_log', ...)` به صورت Fire-and-Forget فراخوانی می‌شود.
- اگر اینترنت قطع باشد، این فراخوانی با ارور مواجه شده و در `catch` نادیده گرفته می‌شود.
- **اشکال بزرگ:** رکوردهای لاگ حسابرسی محلی **هرگز به صف `sync_queue` اضافه نمی‌شوند!** بنابراین رخدادهایی که در زمان قطعی اینترنت اتفاق می‌افتند، هیچ‌گاه پس از اتصال مجدد به سرور ارسال نخواهند شد و زنجیره لاگ سرور ناقص می‌ماند. علاوه بر این لاگ محلی در ۵۰۰ رکورد محدود (Trunk) می‌شود.

---

## ۲. وضعیت ناسازگاری‌ها و نقص‌های پایگاه داده و Migration

| موضوع | وضعیت کشف‌شده در کد | سطح ریسک | پیامد فنی |
| :--- | :--- | :--- | :--- |
| **تعداد واقعی مایگریشن‌ها** | دقیقاً ۵۱ فایل در `artifacts/minadent/supabase/migrations` | بالا | با شمارش ادعایی مطابقت دارد |
| **فایل‌های ثبت‌نشده در گیت** | ۲ فایل: `20261010_054_server_audit_log.sql` و `20261010_reconcile_migration_history.sql` | بالا | در شاخه گیت Untracked هستند و در محیط CI وجود ندارند |
| **ناهمگامی جدول تاریخچه سرور** | مایگریشن‌های ۰۳۷ تا ۰۵۳ به صورت دستی در SQL Editor اجرا شده‌اند و در جدول `schema_migrations` ثبت نیستند | بحرانی | اجرای فرمان خودکار `supabase db push` با شکست مواجه می‌شود |
| **فرمت ناهماهنگ پیشوند زمانی** | مایگریشن‌های اولیه ۱۴ رقمی (`20260624112053_...`) و مایگریشن‌های ثانویه ۸ رقمی (`20260917_037_...`) هستند | متوسط | ابزارهای خط فرمان Supabase CLI در تشخیص ترتیب به خطا می‌افتند |
| **شکاف شماره مایگریشن** | شماره ۰۴۴ در توالی فایل‌ها مفقود است (از ۰۴۳ مستقیم به ۰۴۵ پریده است) | کم | نشان‌دهنده حذف یا عدم ورود یک اسکریپت در سوابق توسعه |
| **اشکال تایپی پسوند نام فایل** | سه فایل سید داده دارای پسوند دوتایی `.sql.sql` هستند: `20260723_seed_part2.sql.sql` | کم | ناسازگاری احتمالی با اسکریپت‌های اتوماسیون شل |

---

## ۳. اثبات یکپارچگی و نقایص موتور همگام‌سازی (Sync Engine Audit)

بررسی دقیق خط‌به‌خط [`src/lib/sync.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts) و [`src/lib/api.ts`](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/api.ts):

### ۱. عدم اتمیک بودن ثبت محلی و صف ارسال (Non-Atomic Local Write & Queue)
- در تمامی توابع ایجاد رکورد در `api.ts` (نظیر `createPatient`, `createTreatment`, `createPayment`):
  ```ts
  await db.patients.put(patient)
  await queueOperation('patients', 'insert', id, patient)
  ```
- این دو فراخوانی در قالب یک Transaction دیتابیسی Dexie اجرا نمی‌شوند.
- اگر کاربر بلافاصله پس از کلیک تب را ببندد یا باتری لپ‌تاپ تمام شود، رکورد در جدول محلی می‌ماند اما هرگز به `sync_queue` افزوده نمی‌شود؛ در نتیجه این داده **تا ابد فقط روی همان دستگاه می‌ماند و هرگز به مطب یا سایر دستگاه‌ها همگام نمی‌شود.**

### ۲. فاجعه رکوردهای زامبی در عملیات حذف (Absence of Tombstone Propagation)
- در `sync.ts` خط ۳۹۲ عملیات حذف کلاینت به سرور پوش می‌شود:
  ```ts
  await supabase.from(entry.table_name).delete().eq('id', entry.record_id)
  ```
- **اما در حلقه دریافت تغییرات (`pullTable` خطوط ۱۸۱ تا ۲۲۶):**
  سرور کوئری را بر اساس رکوردهای موجود با `updated_at > lastSync` برمی‌گرداند. رکوردی که از سرور حذف شده در این کوئری بازگردانده نمی‌شود!
- **پیامد قطعی:** دستگاه دوم هرگز مطلع نمی‌شود که رکوردی حذف شده است! رکورد حذف‌شده روی دستگاه دوم دست‌نخورده باقی می‌ماند و اگر کاربر دوم آن را ویرایش کند، رکورد مجدداً در سرور احیا می‌شود (Zombie Record)!
- سیستم فاقد مکانیزم Soft-Delete با ستون `deleted_at` یا جدول اختصاصی Tombstones در لایه کلاینت-سرور است.

### ۳. ناتوانی در حل تعارض بلادرنگ (Rudimentary Conflict Resolution)
- سیستم تشخیص تعارض تنها در سمت Push با بررسی شرط `WHERE sync_version = base_sync_version` فعال است.
- در صورتی که تعارض رخ دهد، رکورد در `sync_queue` با خطای `تعارض ویرایش` علامت‌گذاری شده و ارسال آن متوقف می‌شود؛ اما هیچ واسط کاربری (UI Conflict Resolver) برای مقایسه دو نسخه و ادغام فیلدها تعبیه نشده و داده در صف متوقف می‌ماند.
