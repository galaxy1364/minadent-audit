# معماری جامع گارد شبکه و پیشگیری از خروج ترافیک (E2E Network Guard Design)
## ENA DENTAL AUDIT — PHASE A / DEFECT-03 FAIL-CLOSED ARCHITECTURE
### پروژه: MinaDent v1.236.72

**تاریخ:** 2026-10-11  
**وضعیت معماری:** طراحی تاییدشده / آماده‌سازی برای بازبینی ناظر مستقل (بدون اجرای تست)

---

## ۱. تبیین اصل حیاتی: استقرار گارد پیش از ساخت هر صفحه (Pre-Navigation Inception)

در معماری قبلی، گارد شبکه پس از `page.goto()` یا درون تست مستقر می‌شد. این یک روزنه فاجعه‌بار است؛ زیرا کلاینت Supabase، موتور ریل‌تایم و درخواست‌های پیش‌لود Vite به محض ایجاد و درخواست صفحه شلیک می‌شوند.

### معماری جدید: کنترل در سطح `BrowserContext`
گارد شبکه به جای سطح `Page`، در سطح شیء `BrowserContext` و **قبل از ایجاد هر Page** تعریف می‌شود:

```typescript
// Fixture یا قلاب ایزولاسیون شبکه قبل از هر آزمون
const context = await browser.newContext({
  serviceWorkers: 'block', // مسدودسازی قطعی ثبت سرویس‌ورکر
  baseURL: 'http://127.0.0.1:4173',
  storageState: undefined, // کانتکست کاملاً خام و بدون کوکی/نشست قبلی
})

const outboundViolations: string[] = []

// ۱. مسدودسازی و پایش سراسری کلیه درخواست‌های HTTP / HTTPS
await context.route('**/*', (route) => {
  const req = route.request()
  const url = req.url()

  // فقط و فقط درخواست‌های هم‌مبدأ به سرور آزمایشی پیش‌نمایش محلی مجاز هستند:
  if (url.startsWith('http://127.0.0.1:4173/')) {
    return route.continue()
  }

  // ثبت تلاش و متوقف‌سازی با خطای کلاینت
  outboundViolations.push(`[BLOCKED HTTP] ${req.method()} -> ${url}`)
  return route.abort('blockedbyclient')
})

// ۲. مسدودسازی و پایش سراسری کلیه اتصالات WebSocket (نسخه Playwright 1.63)
if (typeof context.routeWebSocket === 'function') {
  await context.routeWebSocket('**/*', (ws) => {
    const url = ws.url()
    if (!url.startsWith('ws://127.0.0.1:4173/') && !url.startsWith('wss://127.0.0.1:4173/')) {
      outboundViolations.push(`[BLOCKED WS] Handshake attempt -> ${url}`)
      return ws.close()
    }
    return ws.connectToServer()
  })
}
```

---

## ۲. پایش و شکست آزمون بر اساس «تلاش» (Failure on Attempt)

صرف این‌که درخواستی توسط گارد مسدود شود (Abort/Block) به معنی قبولی تست نیست:
- اگر کدی در برنامه تلاش کند به `https://gkxkihdibkmpryopbkkz.supabase.co` وصل شود و گارد Playwright آن را مسدود کند، این نشان‌دهنده نقص در ایزولاسیون کلاینت است.
- بنابراین در انتهای اجرای هر تست (یا در قلاب `afterEach`) بررسی زیر الزامی است:
```typescript
expect(outboundViolations, 'حتی یک تلاش برای خروج از محیط لوکال شناسایی شد').toEqual([])
```

---

## ۳. مسدودسازی در سطح محیط اجرا (Defense-in-Depth / Out-of-Band Blocking)

برای تضمین این‌که حتی در صورت بروز باگ یا خطای انسانی در تست‌های Playwright هیچ ترافیکی به سرور پروداکشن ارسال نشود:
1. **متغیرهای محیطی مسدودکننده در بیلد اختصاصی:**
   - متغیر `VITE_SUPABASE_URL` در بیلد آزمایشی برابر با `http://127.0.0.1:4173/mock-supabase` یا دامنه نامعتبر `http://demo.supabase.invalid` کامپایل می‌شود.
   - هیچ مقداری از URL واقعی پروژه پروداکشن در رشته‌های کامپایل‌شده JS وجود نخواهد داشت.
2. **پروکسی ایزوله یا سوراخ سیاه در Node / فرآیند تست:**
   - تنظیم متغیر `HTTP_PROXY="http://127.0.0.1:9"` یا لغو تفکیک DNS برای دامنه‌های خارجی در محدوده فرآیند اختصاصی، به طوری که بدون نیاز به تغییر فایروال سیستم‌عامل کاربر، تمامی درخواست‌های خارج از لوپ‌بک با خطای فوری `ECONNREFUSED` متوقف شوند.
