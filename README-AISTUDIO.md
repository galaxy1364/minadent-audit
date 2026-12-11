# MinaDental Standalone (v3.8.249 — Google AI Studio Ready)

این نسخه یک خروجی مستقل، پاک‌سازی‌شده و آماده اجرا از **MinaDental v3.8.249** برای **Google AI Studio (Build Mode)** است (بدون وابستگی‌های Monorepo، بدون فایل‌های محرمانه `.env.local` و بدون باینری APK).

## راه‌اندازی سریع در GitHub و Google AI Studio

1. یک مخزن **Private** جدید در گیت‌هاب خود بسازید (مثلاً `galaxy1364/minadent-aistudio`).
2. محتوای همین پوشه را روی شاخه `main` آن مخزن جدید Push کنید:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "chore: standalone minadent v3.8.249 for AI Studio"
   git remote add origin https://github.com/galaxy1364/minadent-aistudio.git
   git push -u origin main
   ```
3. وارد **Google AI Studio -> Build** شوید، روی آیکون **`+`** کلیک کنید و **Import from GitHub** را بزنید و همان مخزن را انتخاب کنید.
4. برای مشاهده فوری با داده‌های نمایشی بدون نیاز به سرور، انتهای آدرس پیش‌نمایش `?demo=1` اضافه کنید، یا در تنظیمات AI Studio متغیرهای محیطی `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` را وارد نمایید.
