# شواهد ایزولاسیون شبکه در فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)

برای اثبات قطع قطعی تمام راه‌های ارتباطی بین محیط دمو و سرورهای خارجی/پروداکشن، ۵ لایه حفاظتی مستقل (Defense in Depth) در کد اعمال شده است:

### لایه ۱: نام دامنه نامعتبر بر پایه RFC 2606
در [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts#L40):
```typescript
export const DEMO_SUPABASE_URL = 'http://demo.supabase.invalid'
```
دامنه `.invalid` رزرو شده است و توسط هیچ سرور DNS در دنیا ترجمه نمی‌شود. در نتیجه حتی اگر کلاینت به اشتباه درخواستی ارسال کند، در لایه شبکه شکست می‌خورد.

### لایه ۲: مسدودسازی و پاسخگویی درون‌برنامه‌ای (In-Memory Fetch Guard)
در [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts#L86-L115):
تمام درخواست‌های با نام دامنه Supabase در داخل کلاینت متوقف شده و با داده‌های شبیه‌سازی‌شده پاسخ داده می‌شوند. مسیرهای توابع لبه (`/functions/v1/`) نیز ماک شده‌اند تا ارسال پیامک یا ارتباط با درگاه پرداخت غیرممکن باشد.

### لایه ۳: مسدودسازی وب‌سوکت و کانال‌های بلادرنگ (WebSocket Guard)
در [realtimeSync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts#L351):
فراخوانی `initRealtimeSync` در صورت فعال بودن دمو متوقف می‌شود. همچنین در [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts#L108-L122)، کلاس `window.WebSocket` پوشش داده شده و در صورت تلاش برای باز کردن سوکت دمو، فوراً رویداد خطا و بسته‌شدن صادر می‌کند.

### لایه ۴: گیت کوتاه در موتور همگام‌سازی (Sync Short-Circuit)
در [sync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/lib/sync.ts#L521):
متد `fullSync` در حالت دمو حتی اجازه شروع صف `pushQueue` یا فراخوانی REST را نمی‌دهد.

### لایه ۵: مسدودسازی ثبت Service Worker
در [main.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/main.tsx#L54):
سرویس ورکر در حالت دمو فعال نمی‌شود تا کش کلاینت عملیاتی هیچ‌گاه آلوده نگردد.
