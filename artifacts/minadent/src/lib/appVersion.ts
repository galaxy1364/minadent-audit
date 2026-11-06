/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.24'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-16'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۴ (شناسه ممیزی MD-AUDIT-20261106-16 / فاز ۱۹: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-19) — بازطراحی ۱۰۰٪ اختصاصی و لایت بدون رنگ‌های تیره طبق دستور کاربر: امور مالی منطبق بر تصویر ۶ با هیرو کارت زمردی، کنترل ۵ تب سگمنتد، ۲ کارت آماری هزینه/درآمد و کارت تمام‌عرض سود/زیان خالص؛ ایمپلنت منطبق بر تصویر ۱ با هیرو کارت فیروزه‌ای، فیلد جستجو و استپر خطی افقی پیوسته با ۷ دایره متصل روی خط ممتد؛ داشبورد با نوار فرمان نورانی فلوت و چیدمان پاستلی شفاف.'
