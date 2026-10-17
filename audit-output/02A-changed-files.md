# فهرست فایل‌های تغییریافته در فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)

تنها ۶ فایل در محدوده مصوب فاز A ویرایش یا اضافه شدند و هیچ فایل عملیاتی دیگری دستکاری نشده است:

| ردیف | مسیر فایل | نوع تغییر | شرح تغییر |
| :--- | :--- | :--- | :--- |
| ۱ | [artifacts/minadent/src/lib/demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts) | Modified | افزودن `DEMO_DB_NAME`، `getActiveDatabaseName()`، ایزوله‌سازی `seedDemoData` و ماک `/functions/v1/` |
| ۲ | [artifacts/minadent/src/lib/demoData.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoData.ts) | Modified | تغییر `DEMO_CLINIC_ID` از شناسه واقعی به `00000000-0000-4000-a000-000000000000` |
| ۳ | [artifacts/minadent/src/lib/db.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/db.ts) | Modified | بازکردن دیتابیس بر اساس `getActiveDatabaseName()` در سازنده Dexie |
| ۴ | [artifacts/minadent/src/lib/sync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts) | Modified | مسدودسازی هوشمند `fullSync` در حالت دمو |
| ۵ | [artifacts/minadent/src/lib/realtimeSync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts) | Modified | بای‌پس کردن کانال Realtime و سوکت در حالت دمو |
| ۶ | [artifacts/minadent/src/main.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/main.tsx) | Modified | عدم ثبت Service Worker در حالت دمو برای جلوگیری از تداخل کش |
| ۷ | [artifacts/minadent/src/lib/sandboxIsolation.test.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sandboxIsolation.test.ts) | **Added (New)** | تست‌های واحد جامع جهت اثبات عدم اشتراک دیتابیس، شناسه و شبکه |
