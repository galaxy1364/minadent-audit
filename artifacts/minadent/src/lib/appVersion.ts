/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.17'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261105-LOOP4'
export const AUDIT_LOOP_PHASES = [
  'MD-FIN-LOOP-01',
  'MD-CLINICAL-LOOP-02',
  'MD-ARCH-LOOP-03',
  'MD-RELEASE-LOOP-04',
] as const
export const AUDIT_EXTENDED_LOOP_PHASES = [
  ...AUDIT_LOOP_PHASES,
  'MD-DUAL-SYNC-LOOP-05',
  'MD-AUTONOMOUS-E2E-LOOP-06',
  'MD-BACKUP-AND-BILLING-SETTLEMENT-LOOP-07',
  'MD-REPORTS-E2E-LOOP-08',
  'MD-AUTH-PROFILE-RESILIENCE-LOOP-09',
  'MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10',
  'MD-UIUX-SAFE-EVOLUTION-LOOP-11',
  'MD-UIUX-PHOTO-TO-UI-LOOP-12',
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۱۷ (شناسه ممیزی MD-AUDIT-20261105-LOOP4 / فاز ۱۲: MD-UIUX-PHOTO-TO-UI-LOOP-12) — پیاده‌سازی کامل طراحی فلوپ (Floot) و دنتال‌کیر (DentalCare) طبق عکس‌های ارسالی کاربر: داک شناور تاریک با پیل فعال سبز نعنایی، مرکز فرمان امروز با وضعیت آماده و دکمه نوبت جدید، گرید ۳ ستونه پاستلی بنتو با پیکان‌های گوشه‌ای، کارت‌های بیمار و نوبت لوکس با حفظ ۱۰۰٪ لاجیک بالینی و تست‌ها.'
