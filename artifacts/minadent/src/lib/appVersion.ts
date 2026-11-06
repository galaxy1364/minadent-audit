/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.23'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-15'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۳ (شناسه ممیزی MD-AUDIT-20261106-15 / فاز ۱۸: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-18) — بازطراحی کامل و ۱۰۰٪ منطبق بر تصاویر فلوت و دنتال‌کیر: لابراتوار منطبق بر تصویر ۵ با هیرو کارت صورتی، ورودی جستجو، ریل چیپ‌های کپسولی (همه، ارسال‌شده، در حال ساخت، دریافت‌شده، تحویل بیمار) و کارت‌های سفارش با قیمت قرمز و دکمه‌های وضعیت؛ یادآوری‌ها منطبق بر تصویر ۶ با هیرو کارت قرمز، ۳ کارت شمارنده (امروز، گذشته، فوری)، ریل فیلتر و کارت‌های یادآوری با زنگوله اسکویرکل آبی/کهربایی و دکمه‌های انجام شد/تعویق/حذف؛ پرسنل و پزشکان منطبق بر تصویر ۸ با هیرو کارت سرمه‌ای، سوئیچ سگمنتد پرسنل/حقوق/سهم‌بندی، فیلد جستجو و کارت‌های پرسنل با آواتارهای حروفی رنگی، بج تایید و دکمه‌های ویرایش/حذف؛ پیام‌ها منطبق بر تصویر ۹ با هیرو کارت آبی، فید پیام‌های داخلی کلینیک با پاکت‌های اسکویرکل رنگی، بج‌های فوریت و پاپ‌آپ‌های تمام‌صفحه iOS 27 با SubViewHeader.'
