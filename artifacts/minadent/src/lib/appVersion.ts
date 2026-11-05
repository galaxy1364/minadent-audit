/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.16'
export const BUILD_DATE = '2026-11-05'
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
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۱۶ (شناسه ممیزی MD-AUDIT-20261105-LOOP4 / فاز ۱۱: MD-UIUX-SAFE-EVOLUTION-LOOP-11) — نقشه راه رسمی و ماتریس بازطراحی امن رابط کاربری طبق عکس‌های الگو، ایزولاسیون کامل لاجیک از ظاهر، قفل ۱۰۰٪ دیتابیس و تست‌ها، و ارتقای خودکار بیلد به ۳.۸.۱۶.'
