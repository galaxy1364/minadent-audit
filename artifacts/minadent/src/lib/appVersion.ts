/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.5'
export const BUILD_DATE = '2026-10-21'
export const RELEASE_NOTES = 'انتشار نسخه ۳.۸.۵ مینادنت — اصلاح جامع تایپ‌های تست کامپایلر، ممیزی کامل بصری و چیدمان، و استانداردسازی فراگیر فوق جهانی سراسر برنامه: ۱) اصلاح دقیق تایپ‌های ToothRecord و Treatment در سوئیت آزمون MobileErgonomicsAndStandards.test.tsx برای انطباق کامل با tsconfig.test.json، ۲) پیاده‌سازی سربرگ استاندارد SubViewHeader در مدهای تمام‌صفحه پرونده‌ها و بیماران (MobilePatientsDemo)، ۳) یکپارچه‌سازی چیپ‌های فیلتر سریع پرداخت‌ها، چک‌های صیادی و وضعیت مالی (Billing.tsx)، ۴) استانداردسازی کامل فیلترهای پرونده‌های ایمپلنت (Implants.tsx)، ۵) فوق استانداردسازی فیلترهای سفارشات لابراتوار دندانسازی (Laboratory.tsx)، ۶) استانداردسازی فیلترهای زمانی نوبت‌دهی (Appointments.tsx).'
