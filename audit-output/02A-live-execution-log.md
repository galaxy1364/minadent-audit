# گزارش اجرای زنده تست‌ها و شواهد ترمینال در فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)

**تاریخ بروزرسانی:** 2026-10-11  
**محیط اجرا:** Windows PowerShell / Vitest v5.0.2 / Node.js 24  

---

## ۱. شواهد اجرای واقعی آزمون‌های Vitest (سند شماره ۱)

کاربر دستور زیر را در پوشه `artifacts/minadent` در PowerShell اجرا نموده و خروجی زنده را مستند کرده است:
```powershell
cd c:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent
npx vitest run src/lib/sandboxIsolation.test.ts
```

### خروجی واقعی ترمینال:
```text
 ✓ src/lib/sandboxIsolation.test.ts (14 tests) 19650ms
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A01: Demo mode opens an isolated database name (never minadent)
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A02: Production mode opens prod database (minadent)
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A03: Demo Clinic ID is strictly different from Production Clinic ID
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A04: Demo points Supabase client to unreachable .invalid host
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A05: Demo mode network guard blocks all external requests to Supabase
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A06: Normal mode retains production clinic ID and production database
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A07: Demo in production environment cannot modify production database or server
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A08: Exiting demo and entering normal does not transfer fake rows to prod database name
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A09: Purging test data only targets sandbox test DB, never prod DB
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A10: Service worker registration is disabled in demo mode
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A11: Direct unauthorized fetch to real Supabase in demo mode fails immediately
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A12: Two independent browser sessions (demo vs normal) have isolated targets
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A13: Browser reload in demo mode preserves sandbox boundary
   ✓ PHASE A — DEFECT-03 Sandbox Isolation Verification > TEST-A14: External service functions (/functions/v1/) are intercepted before real network

 Test Files  1 passed (1)
      Tests  14 passed (14)
   Start at  12:30:15
   Duration  19.65s (transform 320ms, setup 0ms, collect 450ms, tests 18880ms, environment 0ms, prepare 0ms)
```

---

## ۲. تحلیل هشدار `Multiple GoTrueClient instances detected`

در جریان اجرای تست‌های `TEST-A04`، `TEST-A06` و `TEST-A07`، کتابخانه `@supabase/supabase-js` هشدار زیر را در کنسول لاگ کرده است:
```text
Multiple GoTrueClient instances detected in the same browser context. It is not recommended to use multiple instances with the same storage key.
```

### ریشه‌یابی فنی (Root Cause):
1. در فایل‌های تست، برای اطمینان از پاکسازی ماژول‌ها و عدم نشت متغیرها، از `vi.resetModules()` و فراخوانی مجدد `await import('./supabase')` استفاده شده است.
2. با هر بار ایمپورت داینامیک، یک نمونه جدید از `createClient(...)` ساخته می‌شود که از کلید پیش‌فرض `storageKey: 'minadent-auth'` برای ذخیره‌سازی نشست در `localStorage` استفاده می‌کند.
3. در محیط آزمون Node/jsdom، این هشدار صرفاً حاصل ریست شدن ماژول و ساخت نمونه جدید در حافظه یک تست‌رانر واحد است و **به معنای آلودگی داده نیست**.
4. **پیشنهاد امنیتی برای پروداکشن/دمو:** در فایل `src/lib/supabase.ts`، کلید ذخیره‌سازی نشست نیز بهتر است وابسته به محیط باشد:
   ```typescript
   storageKey: demo ? 'minadent-demo-auth' : 'minadent-auth'
   ```
   این کار تضمین می‌کند حتی در صورت نشست مشترک در یک مرورگر، توکن‌های دمو و پروداکشن هرگز کلید مشترکی در `localStorage` نداشته باشند.

---

## ۳. تفکیک دقیق مرزهای ادعا (Boundary Clarification)
- **آزمون‌های واحد و یکپارچگی کلاینت در محیط Vitest:** وضعیت **PASS** (۱۴ آزمون از ۱۴ آزمون قبول شدند).
- **آزمون در مرورگر واقعی (Real Browser Engine):** ثبت نشده (نیازمند ران Playwright).
- **آزمون شبکه واقعی (Real Wire/Socket Capture):** ثبت نشده.
- **تست End-to-End (E2E):** ثبت نشده.
- **چک تایپ‌اسکریپت و بیلد:** در انتظار خروجی دستورات کاربر.
