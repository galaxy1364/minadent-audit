/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.27'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-19'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۷ (شناسه ممیزی MD-AUDIT-20261106-19 / فاز ۲۲: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-22) — بازطراحی جامع ماژول بیماران و پرونده دندانپزشکی منطبق بر تصویر ۴ و تصویر ۱ (اکوسیستم‌های فلوپ و Dentify Pro) با هیرو بنر سبز پذیرش، تب‌های ۴گانه کپسولی (بیماران، پذیرش سریع، سوابق پزشکی، مدارک و رضایت)، کارت‌های فلوپ بیمار با ۳ ریل اکشن مستقیم (درمان‌ها، مالی، ایمپلنت) و پرونده بالینی کامل Dentify Pro با گرافی‌های OPG، استپر پیوسته ایمپلنت و هوش مصنوعی ژمینی دنتال.'
