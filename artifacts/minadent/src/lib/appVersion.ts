/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.18'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-10'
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
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-13',
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۱۸ (شناسه ممیزی MD-AUDIT-20261106-10 / فاز ۱۳: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-13) — دگرگونی کامل تمام بخش‌ها و پنجره‌های داخلی طبق تصاویر الگو: داشبورد مالی و صندوق کیوبانک با کارت مشکی نئون و تاگل مخفی‌سازی مانده، ارتقای کامپوننت پایه مودال‌ها و پنجره‌های بازشونده به گلس‌مورفیسم اعلا با گوشه‌های گرد rounded-3xl، بازطراحی فرم تنظیمات دنتال‌کیر، کارت‌های ایمپلنت و انبارداری، پرونده بیمار با حداکثر حفاظت از دیتا و تست‌ها.'
