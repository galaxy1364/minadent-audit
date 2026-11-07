/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.37'
export const BUILD_DATE = '2026-11-07'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-29'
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
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-14',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-15',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-16',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-17',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-18',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-19',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-20',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-21',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-22',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-23',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-24',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-25',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-26',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-27',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-28',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-29',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-30',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-31',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-32',
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۳۷ (شناسه ممیزی MD-AUDIT-20261106-29 / فاز ۳۲: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-32) — استانداردهای مهندسی و هوشمند بین‌المللی: استقرار کامل ۳ ردیف ناوبری مستقیم پرونده بیمار (درمان‌های بیمار، امور مالی بیمار، روند ایمپلنت) با آیکون‌های بنفش و فلش‌های اریب منطبق دقیق بر عکس ۷؛ ارتقای کارت‌های یادآوری هوشمند در Reminders.tsx با فیلتر آلارم‌های هوشمند (۵)، شارژ ۲,۸۵۰، جعبه تفصیلی وضعیت و دکمه‌های دوگانه نارنجی ارسال پیامک و سبز انجام شد منطبق بر عکس ۵ و ۶؛ دکمه شناور لایتنینگ دسترسی سریع در گوشه پایین چپ؛ حفظ کامل ساختار یکپارچه بدون تکرار داک بالا.'
