/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.25'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-17'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۵ (شناسه ممیزی MD-AUDIT-20261106-17 / فاز ۲۰: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-20) — بازطراحی ماژول درمان‌ها منطبق بر تصویر ۴ با هیرو کارت بنفش استتوسکوپ، ۳ کارت آماری پاستلی دستمزد پزشک/لابراتوار/مواد مصرفی، نوار خلاصه کل/پرداخت‌شده/باقی، فیلد جستجو، ریل چیپ‌های وضعیت و کارت‌های بالینی دنتال‌کیر؛ پیاده‌سازی مودال پرونده بالینی هوشمند Dentify Pro منطبق بر تصویر ۱ با آواتار اسکویرکل سبز، بج‌های فاکتور و QR، نوار هشدار زرد رنگ پزشکی، تب‌های پروتز/ایمپلنت/OPG/هوش مصنوعی و کارت هوش مصنوعی ژمینی دنتال.'
