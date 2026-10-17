# راستی‌آزمایی دقیق سورس‌کد واقعی فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### انطباق کامل ادعاها با فایل‌های واقعی مخزن

**تاریخ:** 2026-10-10  
**مرجع بررسی:** تمام فایل‌های واقعی موجود در `Minadent-Audit/artifacts/minadent`  

---

## ۱. انطباق خط‌به‌خط فایل‌های ویرایش‌شده

### ۱. فایل `src/lib/demoMode.ts`
- **خطوط ۴۲ تا ۴۷:**
  ```typescript
  export const DEMO_DB_NAME = 'minadent_sandbox_test'
  export const PROD_DB_NAME = 'minadent'

  export function getActiveDatabaseName(): string {
    return isDemoMode() ? DEMO_DB_NAME : PROD_DB_NAME
  }
  ```
  *تأیید:* متغیرها صراحتاً اکسپورت شده و نام دیتابیس تست کاملاً از پروداکشن مجزاست.
- **خطوط ۱۰۶ تا ۱۰۹:**
  ```typescript
  if (url.includes('/functions/v1/')) {
    // Mock Edge Functions (SMS, payments, notifications) to prevent any external outbound traffic
    return jsonResponse({ success: true, message: 'Sandbox mock response' }, 200)
  }
  ```
  *تأیید:* تمام فراخوانی‌های Edge Functions (از جمله پیامک و درگاه بانکی) قبل از خروج به اینترنت در لایه کلاینت با پاسخ موفق ساختگی مسدود می‌شوند.
- **خطوط ۱۶۸ تا ۱۷۲:**
  ```typescript
  const dbName = getActiveDatabaseName()
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(dbName)
  ```
  *تأیید:* تابع `seedDemoData()` به جای نام ثابت `'minadent'`، دیتابیس بازگشتی از `getActiveDatabaseName()` را باز می‌کند.

---

### ۲. فایل `src/lib/demoData.ts`
- **خط ۱۸:**
  ```typescript
  export const DEMO_CLINIC_ID = '00000000-0000-4000-a000-000000000000'
  ```
  *تأیید:* شناسه پروداکشن (`a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`) به طور کامل از این فایل حذف شده و شناسه استاندارد تستی جایگزین شده است.

---

### ۳. فایل `src/lib/db.ts`
- **خطوط ۱۱ تا ۱۲:** ایمپورت تابع `getActiveDatabaseName` از `./demoMode`.
- **خط ۱۱۰:**
  ```typescript
  constructor() {
    super(getActiveDatabaseName())
  ```
  *تأیید:* نمونه‌سازی شیء Dexie مستقیماً نام پایگاه داده خود را در زمان اجرا از `getActiveDatabaseName()` می‌گیرد.

---

### ۴. فایل `src/lib/sync.ts`
- **خط ۲:** ایمپورت `isDemoMode` از `./demoMode`.
- **خطوط ۵۲۴ تا ۵۲۸:**
  ```typescript
  if (isDemoMode()) {
    currentStatus = 'online'
    notify()
    return { success: true, pushed: 0, pulled: 0, errors: [] }
  }
  ```
  *تأیید:* تابع `fullSync` در صورت فعال بودن دمو بلافاصله Short-circuit می‌شود و هیچ تلاشی برای دسترسی به Supabase REST API انجام نمی‌دهد.

---

### ۵. فایل `src/lib/realtimeSync.ts`
- **خط ۲۳:** ایمپورت `isDemoMode` از `./demoMode`.
- **خطوط ۳۵۴ تا ۳۵۶:**
  ```typescript
  if (isDemoMode()) {
    return () => stopRealtimeSync()
  }
  ```
  *تأیید:* تابع `initRealtimeSync` در دمو فوراً خروج می‌کند و هیچ اتصال وب‌سوکت یا کانال Realtime باز نمی‌شود.

---

### ۶. فایل `src/main.tsx`
- **خط ۵۴:**
  ```typescript
  if ('serviceWorker' in navigator && !isDemoMode()) {
  ```
  *تأیید:* در صورت اجرای برنامه در حالت دمو، ثبت سرویس‌ورکر لغو شده و از آلودگی کش PWA جلوگیری می‌شود.

---

### ۷. فایل جدید `src/lib/sandboxIsolation.test.ts`
- **تعداد کل آزمون‌ها:** ۱۴ آزمون ایزولاسیون کامل (از `TEST-A01` تا `TEST-A14`) پوشش‌دهنده پایگاه داده، کلینیک، شبکه، سرویس ورکر، ریلود مرورگر و عدم تداخل سشن‌ها.
