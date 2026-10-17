# گزارش اجرای فاز A — پیاده‌سازی و ایزولاسیون Sandbox
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### محدوده مصوب: اصلاح و ایزولاسیون کامل DEFECT-03

**تاریخ:** 2026-10-10  
**شاخه Git:** `main` (با حفظ کامل دست‌نخورده بودن ۲۷ فایل تغییریافته قبلی)  
**وضعیت:** تغییرات کد به پایان رسید، تست‌های اختصاصی واحد نوشته شدند.  

---

## ۱. خلاصه اقدامات انجام‌شده در کد

برای حل ریشه‌ای **DEFECT-03** و رفع خطر آلودگی متقابل بین Demo و محیط واقعی، اصلاحات زیر به صورت کمینه و با معماری Fail-Closed پیاده‌سازی شدند:

1. **تفکیک پایگاه داده محلی (IndexedDB Isolation):**
   - در فایل [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts)، ثابت‌های `DEMO_DB_NAME = 'minadent_sandbox_test'` و `PROD_DB_NAME = 'minadent'` تعریف شدند.
   - تابع `getActiveDatabaseName()` افزوده شد تا دیتابیس را بر اساس فلگ حالت دمو انتخاب کند.
   - تابع `seedDemoData()` اصلاح شد تا به جای دیتابیس مشترک `minadent`، منحصراً روی `getActiveDatabaseName()` باز شود.
   - در فایل [db.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/db.ts)، سازنده `MinadentDB` از مقدار ثابت `'minadent'` به مقدار پویا و امن `super(getActiveDatabaseName())` تغییر یافت.

2. **تفکیک شناسه کلینیک (Clinic ID Isolation):**
   - در فایل [demoData.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoData.ts)، شناسه `DEMO_CLINIC_ID` از شناسه کلینیک پروداکشن (`a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`) به شناسه کاملاً مجزا و استاندارد تست یعنی `'00000000-0000-4000-a000-000000000000'` تغییر یافت.
   - با این تغییر، حتی در صورت بروز خطای انسانی، هیچ رکورد تستی نمی‌تواند با شناسه پروداکشن ساخته شود.

3. **مسدودسازی موتور همگام‌سازی ابری در Sandbox (Sync Engine Short-Circuit):**
   - در فایل [sync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts)، در ابتدای متد `fullSync` شرط `isDemoMode()` افزوده شد تا در حالت دمو هیچ‌گونه عملیات `pushQueue` یا `pullTable` به سمت شبکه اجرا نشود و فوراً موفقیت ایزوله اعلام گردد.

4. **غیرفعال‌سازی همگام‌سازی بلادرنگ (Realtime Sync Bypass):**
   - در فایل [realtimeSync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts)، تابع `initRealtimeSync` در صورت فعال بودن `isDemoMode()` بلافاصله متوقف می‌شود تا هیچ کانال وب‌سوکت یا پیام مشی به شبکه ارسال نشود.

5. **شبیه‌سازی کامل توابع لبه و سرویس‌های خارجی (Edge Functions Mocking):**
   - در گارد شبکه [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts)، مسیرهای `/functions/v1/` که مربوط به پیامک (`send-sms`)، پرداخت و وب‌هوک‌ها هستند شبیه‌سازی شدند تا هیچ درخواست شبکه‌ای به دنیای خارج ارسال نشود.

6. **کنترل Service Worker در Sandbox:**
   - در فایل [main.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/main.tsx)، شرط ثبت سرویس ورکر به `!isDemoMode()` مقید شد تا کش و ورکر عملیاتی با حالت دمو تداخل پیدا نکند.

7. **تست‌های رگرسیون ایزولاسیون:**
   - فایل اختصاصی [sandboxIsolation.test.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sandboxIsolation.test.ts) با ۶ سناریوی اعتبارسنجی دقیق ایجاد شد.
