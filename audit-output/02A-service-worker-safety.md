# ارزیابی امنیت و رفتار Service Worker در Sandbox
## ENA DENTAL AUDIT (MINADENT v1.236.72)

**تاریخ:** 2026-10-10  
**هدف:** بررسی خطرات احتمالی Service Worker فعال از نشست قبلی مرورگر بر مرزبندی Sandbox.

---

## ۱. مکانیسم‌های کنترل Service Worker در کد

در فایل [main.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/main.tsx#L54):
```typescript
if ('serviceWorker' in navigator && !isDemoMode()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
    ...
```
- در صورتی که کاربر با پارامتر `?demo=1` وارد شود، رویداد ثبت سرویس‌ورکر اجرا نمی‌شود.

---

## ۲. سناریوی ریسک: وجود Service Worker فعال از نشست قبل (Legacy Controller)

اگر مرورگر کلینیک از قبل Service Worker فعال داشته باشد و کاربر در همان برگه یا تب جدید `?demo=1` را باز کند:
1. **آیا Service Worker درخواست‌های API را رهگیری می‌کند؟**
   - خیر. طبق فایل `sw.js` و تنظیمات PWA، سرویس‌ورکر فقط استتیک‌اسست‌ها (HTML, CSS, JS Chunks) را کش می‌کند و درخواست‌های دامنه Supabase مستقیماً از طریق شبکه ارسال می‌شوند.
2. **آیا کدهای جاوااسکریپت درون Sandbox تحت گارد شبکه هستند؟**
   - بله! در ابتدای فایل `main.tsx` (قبل از رندر کامپوننت‌ها):
     ```typescript
     if (isDemoMode()) {
       installDemoNetworkGuard()
     }
     ```
     گارد شبکه مستقیماً روی `window.fetch` پنجره کلاینت می‌نشیند و تمام درخواست‌های خروجی به دامنه‌های Supabase را قبل از رسیدن به شبکه یا ورکر مسدود می‌سازد.
3. **آیا IndexedDB اشتراکی است؟**
   - پیش از اصلاحات فاز A، نام دیتابیس مشترک بود و ورکر می‌توانست داده‌های واقعی را ببیند. با اصلاحات فاز A، کدهای کلاینت نام دیتابیس را به `minadent_sandbox_test` تغییر می‌دهند؛ بنابراین هیچ تلاقی با داده‌های ذخیره‌شده پیشین در `minadent` رخ نخواهد داد.

---

## ۳. توصیه عملیاتی برای محیط تست
برای ایزولاسیون کامل و حذف ۱۰۰٪ هرگونه شبهه ناشی از Service Worker فعال قبلی:
- تست‌های تعاملی یا دستی بهتر است در یک **پروفایل جدید و اختصاصی مرورگر** (یا پنجره **Incognito / Guest Profile**) انجام شوند تا هیچ کش یا ورکر قدیمی در مرورگر حاضر نباشد.
