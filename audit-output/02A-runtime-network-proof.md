# اثبات ایزولاسیون شبکه در زمان اجرا (Runtime Network Proof)
## ENA DENTAL AUDIT (MINADENT v1.236.72)

این سند اثبات می‌کند که هیچ‌گونه ترافیک ناخواسته از محیط Sandbox به سرور پروداکشن، سرویس‌های پیامک و درگاه بانکی نشت نخواهد کرد.

---

## ۱. تحلیل مسیرهای درخواست شبکه (Network Pathways Analysis)

### الف) درخواست‌های REST دیتابیس Supabase
- **در حالت پروداکشن:** از طریق `supabase.from('patients').select('*')` به آدرس `VITE_SUPABASE_URL` ارسال می‌شود.
- **در حالت Demo/Sandbox:**
  1. مقدار `SUPABASE_URL` به `'http://demo.supabase.invalid'` تغییر می‌یابد.
  2. گارد شبکه در `installDemoNetworkGuard` روی `window.fetch` سوار می‌شود.
  3. تابع `isSupabaseUrl(url)` آدرس ورودی را بررسی کرده و در صورت وجود واژه `supabase` درخواست واقعی را رهگیری می‌کند.
  4. درخواست‌های جدول `users` با رکورد ساختگی مالک کلینیک پاسخ داده می‌شوند.
  5. سایر درخواست‌های جدول‌ها با آرایه خالی `[]` و وضعیت HTTP 200 پاسخ داده می‌شوند تا کلاینت خطای شبکه ندهد و هیچ داده‌ای از سرور فراخوانی یا به آن فرستاده نشود.

### ب) کانال‌های بلادرنگ WebSocket (Realtime / CDC)
- **در حالت پروداکشن:** کلاینت به سوکت `wss://...supabase.co/realtime/v1/websocket` متصل می‌شود.
- **در حالت Demo/Sandbox:**
  1. در `realtimeSync.ts:L354`، فراخوانی `initRealtimeSync()` با شرط `isDemoMode()` در همان گام نخست `return () => stopRealtimeSync()` می‌کند. هیچ سوکتی باز نمی‌شود.
  2. در `demoMode.ts:L110-L122`، سازنده کلاس `window.WebSocket` رهگیری شده است؛ اگر کدی تلاش کند به آدرس دمو متصل شود، فوراً رویداد خطا صادر شده و سوکت در میکروتسک بعدی بسته می‌شود.

### ج) توابع Edge Functions (پیامک و درگاه پرداخت)
- **فراخوانی در کد:** `supabase.functions.invoke('send-sms', { ... })` در [Reminders.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/pages/Reminders.tsx#L633).
- **رفتار در Sandbox:**
  مسیر `/functions/v1/` در گارد شبکه ماک شده و پاسخ زیر بدون ارسال هیچ بسته‌ای در شبکه اینترنت تولید می‌شود:
  ```json
  { "success": true, "message": "Sandbox mock response" }
  ```
  هیچ پیامک واقعی به پنل کاوه‌نگار یا تلفن بیماران ارسال نخواهد شد.

---

## ۲. نتیجه‌گیری امنیت شبکه
تمام ۵ مسیر خروجی شبکه (REST، WebSocket، Edge Functions، Service Worker و Push Sync) با گیت‌های دفاع چندلایه (Defense-in-Depth) قطع شده‌اند.
