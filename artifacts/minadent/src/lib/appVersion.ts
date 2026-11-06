/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.22'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-14'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۲ (شناسه ممیزی MD-AUDIT-20261106-14 / فاز ۱۷: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-17) — بازطراحی کامل و ۱۰۰٪ منطبق بر تصاویر فلوت و دنتال‌کیر: نوبت‌دهی منطبق بر تصویر ۱ با نوار حساب، بنر آزمایشی، هیرو کارت بنفش با بج اسکویرکل تقویم، ریل کپسولی فیلترها (امروز، تقویم شمسی، همه نوبت‌ها، پزشکان و یونیت‌ها) و سربرگ امروز با دکمه افزودن بنفش؛ تنظیمات منطبق بر تصویر ۷ و ۹ با سوئیچ سگمنتد کلینیک/تبلیغات، فرم اطلاعات کلینیک با اینپوت‌های کپسولی ۲xl و دکمه تیره ذخیره، لیست کارت‌های تبلیغات و اطلاعیه‌ها با بج فعال/غیرفعال و حذف/نمایش؛ و قفل سراسری ساب‌ویو تمام‌صفحه iOS 27 با SubViewHeader و دکمه بازگشت استاندارد برای تمام بخش‌های پیشرفته مطب.'
