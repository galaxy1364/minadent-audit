# نقشه معماری واقعی نرم‌افزار (Architecture Map)
**پروژه:** Ena Dental Audit / MinaDent  
**نسخه:** `v1.236.72`  
**تاریخ گزارش:** 10 اکتبر 2026  

---

## ۱. دیاگرام جریان کلان سیستم (High-Level Topology)

معماری واقعی سیستم بر خلاف تصور اولیه از یک ساختار کلاسیک کلاینت-سرور سه لایه، یک **معماری دومنظوره کلاینت‌محور با لایه ابری بدون سرور واسط (BaaS / Offline-First PWA)** است:

```mermaid
graph TD
    subgraph Client Layer [لایه کلاینت - Client Devices]
        PWA[Web Browser / PWA<br/>Desktop / Tablet]
        APK[Android Shell App<br/>ir.minadent.audit WebView]
        Lounge[Waiting Room TV Display<br/>Route: #/waiting-room]
        PublicWeb[Public Booking Portal<br/>Route: #/book]
    end

    subgraph Local Storage [لایه ذخیره‌سازی محلی - Client-Side Engine]
        Dexie[(Dexie.js / IndexedDB<br/>39 Object Stores)]
        SyncQueue[(Sync Queue Table<br/>Optimistic Concurrency)]
        LocalAudit[(Audit Log<br/>Local 500 Records)]
    end

    subgraph Edge Layer [لایه لبه شبکه و هاستینگ]
        Vercel[Vercel Global CDN<br/>minadent-audit.vercel.app<br/>Strict CSP / HSTS / Static Assets]
    end

    subgraph Cloud Layer [لایه ابری و داده‌های اصلی - Supabase Cloud]
        SupaAuth[Supabase Auth<br/>JWT & Refresh Token]
        SupaDB[(PostgreSQL 15 Database<br/>51 Migrations / RLS Policies)]
        SupaRT[Supabase Realtime<br/>WebSocket Data Events]
        ServerAudit[(server_audit_log<br/>Immutable Append-Only Trigger)]
    end

    subgraph Unused Monorepo Scaffolds [بخش‌های بلااستفاده مونوریپو]
        APIServer[api-server<br/>Express.js / Only /healthz]
        LibDB[lib/db<br/>Drizzle ORM / Empty Schema]
    end

    PWA -->|Hosted via| Vercel
    APK -->|Loads URL| Vercel
    PWA <-->|Read / Write All Operations| Dexie
    Dexie -->|Writes Queue| SyncQueue
    SyncQueue -->|Batch Push / sync_version| SupaDB
    SupaDB -->|Incremental Pull| Dexie
    SupaRT -->|Push Invalidation| Dexie
    PWA <-->|JWT Authentication| SupaAuth
    LocalAudit -.->|Async Fire-and-Forget RPC| ServerAudit
```

---

## ۲. لایه فرانت‌اند و تعامل کاربری (Frontend & UI Architecture)

1. **مدل رندرینگ و اجرا:**
   - نرم‌افزار به صورت یک Single Page Application (SPA) کلاینت‌ساید با React 18 اجرا می‌شود.
   - روتینگ با استفاده از `HashRouter` پیاده‌سازی شده است تا هم در مرورگرهای وب سنتی و هم در درون WebView اندروید و سناریوهای آفلاین کامل بدون خطای سرور کار کند.
2. **سیستم پوسته‌ها و تم‌های اختصاصی:**
   - هر ماژول کلینیک (۲۱ ماژول) دارای یک هویت بصری، طیف رنگ گرادیان و گلیف اختصاصی دندانپزشکی در `src/theme/modules.ts` است.
   - فعال‌سازی استایل و رنگ ماژول‌ها از طریق اتریبیوت `data-module` روی تگ روت HTML کنترل می‌شود.
3. **حالت شب و محافظت از چشمان کاربر (Dark Mode):**
   - پیش از رندر اولیه توسط اسکریپت مسدودکننده در `index.html` اعمال می‌شود تا پدیده فلش خوردن سفید (FOUC) رخ ندهد.
4. **سیستم سرویس‌ورکر و PWA:**
   - سرویس‌ورکر در `public/sw.js` با کش استاتیک دارایی‌ها و سازوکار بررسی خودکار هر ۳ دقیقه یک‌بار، فعال است.
   - بازیابی خودکار از ماژول‌های تغییریافته (Stale Chunk Auto-Recovery) برای مواجهه با دیپلوی‌های مداوم در `main.tsx` تعبیه شده است.

---

## ۳. مکانیزم همگام‌سازی و پایگاه داده محلی (Offline-First Sync Engine)

این بخش یکی از پیچیده‌ترین و کلیدی‌ترین ارکان نرم‌افزار است:

1. **اصل دسترسی آنی (Instant Local Reads):**
   - هیچ صفحه‌ای برای نمایش اطلاعات منتظر فراخوانی شبکه از Supabase نمی‌ماند. تمامی درخواست‌های `fetchPatients`، `fetchTreatments` و غیره مستقیماً از IndexedDB از طریق **Dexie.js** خوانده می‌شوند (زمان پاسخ زیر ۵ میلی‌ثانیه).
2. **چرخه ثبت و ارسال داده (Write Path):**
   - هر عملیات تغییر داده (Insert/Update/Delete) ابتدا در IndexedDB اعمال می‌شود.
   - همزمان، یک رکورد در جدول `sync_queue` با عملیات، شناسه رکورد، محتوای داده و شماره نسخه پایه (`base_sync_version`) ثبت می‌شود.
3. **موتور پس‌زمینه همگام‌سازی (`src/lib/sync.ts`):**
   - هر ۳۰ ثانیه یا به هنگام اتصال مجدد شبکه (`online` event)، صف ارسال بررسی می‌شود.
   - داده‌ها در دسته‌های ۵۰۰ تایی (`BATCH_SIZE = 500`) ارسال می‌شوند.
   - ارسال مشروط به بررسی عدم تداخل نسخه (`sync_version`) است؛ در صورت وجود تغییر همزمان از کلینیک دیگر، ثبت قفل شده و به کاربر اطلاع داده می‌شود.
4. **چرخه دریافت تغییرات (Pull Path):**
   - داده‌های تغییریافته بر مبنای ستون زمانی `updated_at` (و برای لاگ‌های الحاقی بر مبنای `created_at`) از Supabase دریافت و در جدول محلی ذخیره می‌شوند.
5. **ارتباط بلادرنگ (Realtime Sync):**
   - ماژول `realtimeSync.ts` به تغییرات جداول گوش فرا داده و به محض تغییر رکوردی در سرور، فرایند Pull را به صورت محلی تحریک می‌کند.

---

## ۴. احراز هویت، نشست‌ها و سطوح دسترسی (Auth & RBAC)

1. **احراز هویت دوگانه (Online / Offline Fallback):**
   - در حالت آنلاین: استفاده از حساب‌های Supabase Auth با توکن JWT و رفرش توکن.
   - در حالت قطعی اینترنت: قابلیت ورود آفلاین با شناسه کش‌شده در لوکال استوریج (`minadent_cached_profile`) جهت جلوگیری از توقف کار مطب. با بازگشت اینترنت، تلاش خاموش برای دریافت نشست معتبر با رفرش توکن فعال می‌شود (`silent reauth`).
2. **جدول نقش‌ها و دسترسی‌ها (`permissions.ts`):**
   - ۱۱ نقش تعریف‌شده سازمانی: `owner` (مدیر ارشد)، `manager` (مدیر)، `doctor` (پزشک)، `receptionist` (پذیرش)، `assistant` (دستیار)، `hygienist` (بهداشتکار)، `lab_technician` (تکنسین لابراتوار)، `accountant` (حسابدار)، `cleaner`، `security`، `other`.
   - امکان شخصی‌سازی و بازنویسی پویای مجوزها از طریق جدول `role_permissions` دیتابیس.
3. **لایه امنیتی پیشخوان (Reception Privacy Mode):**
   - قابلیت فعال‌سازی با یک کلیک جهت ماسک کردن کدملی و شماره تماس بیماران روی نمایشگر پیشخوان به منظور انطباق با الزامات محرمانگی بیمار در برابر سایر مراجعین.
4. **قفل نرم‌افزار (App Lock):**
   - پین‌کد ۶ رقمی ذخیره‌شده با هش PBKDF2 جهت محافظت از ترمینال در زمان ترک میز توسط کادر درمان.

---

## ۵. کشف مغایرت‌های معماری (Architecture Deviations & Template Bloat)

در تحلیل ساختار مونوریپو مشخص شد:
1. **پکیج `artifacts/api-server` عملاً غیرفعال است:** یک پروژه اکسپرس است که هیچ API بالینی یا دیتابیسی ندارد و فقط یک هندلر `/healthz` در آن قرار دارد. این پکیج حتی در بیلد نهایی Vercel شرکت داده نمی‌شود.
2. **پکیج‌های `lib/db`، `lib/api-spec`، `lib/api-zod` و `lib/api-client-react` قالب‌های خالی هستند:** اسکیمای Drizzle کاملاً خالی است (`export {}`) و مشخصات OpenAPI تنها مسیر `/healthz` را ثبت کرده است.
3. **نتیجه:** تمام بیزنس لاجیک، ارتباطات پایگاه داده، محاسبات و اعتبارسنجی‌ها در دل `artifacts/minadent` مجتمع شده است و معماری واقعی نرم‌افزار یک کلاینت هیبرید پیشرفته متصل مستقیم به Supabase BaaS است.
