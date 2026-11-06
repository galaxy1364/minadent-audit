/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.21'
export const BUILD_DATE = '2026-11-06'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-13'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۲۱ (شناسه ممیزی MD-AUDIT-20261106-13 / فاز ۱۶: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-16) — بازطراحی کامل و ۱۰۰٪ منطبق بر تصویر ۶ دنتال‌کیر برای ماژول بیماران و پذیرش: هیرو کارت اختصاصی با بج اسکویرکل سبز و شمارنده، فیلد جستجوی پیشرفته، ریل چیپ‌های فیلتر بالا، دسترسی مستقیم بدون اسکرول به کارت‌های بیماران با آواتارهای متناوب سبز و سرخابی اسکویرکل، بج‌های حساسیت/اقساط/چک، مانده بدهی قرمز/تسویه سبز و شمارنده درمان با حفظ کامل قواعد بالینی و مالی.'
