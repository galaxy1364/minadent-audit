/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.13'
export const BUILD_DATE = '2026-11-05'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261105-LOOP4'
export const AUDIT_LOOP_PHASES = [
  'MD-FIN-LOOP-01',
  'MD-CLINICAL-LOOP-02',
  'MD-ARCH-LOOP-03',
  'MD-RELEASE-LOOP-04',
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۱۳ (شناسه ممیزی MD-AUDIT-20261105-LOOP4) — تکمیل چرخه ۴ فازی ممیزی: دفتر کل تسویه پزشکان مستقل از وصول بیمار و بستن دوره (MD-LEDGER-001)، تاریخ قطعی انجام درمان (MD-EARNED-DATE-002)، یکسان‌سازی موتور سهم پزشک و تاریخچه قرارداد (MD-DOC-UNIFY-003)، سند برگشتی معکوس چک و تفکیک صندوق نقد از خرج چک (MD-CHEQUE-REV-004)، کالیبراسیون میلی‌متری رادیولوژی (MD-RAD-CAL-001)، شفاف‌سازی وضعیت درگاه‌های سخت‌افزاری/بانکی (MD-GATEWAY-HONEST-002)، اتصال تم کلینیکال و اعتبارسنجی کدملی/تداخلات پزشکی (MD-ARCH-LOOP-03) و استانداردسازی مانیفست PWA (MD-RELEASE-LOOP-04).'
