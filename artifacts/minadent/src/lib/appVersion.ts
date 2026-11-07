/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.39'
export const BUILD_DATE = '2026-11-07'
export const AUDIT_RELEASE_ID = 'MD-AUDIT-20261106-31'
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
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-33',
  'MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-34',
] as const
export const RELEASE_NOTES =
  'نسخه ۳.۸.۳۹ (شناسه ممیزی MD-AUDIT-20261106-31 / فاز ۳۴: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-34) — استانداردهای مهندسی و هوشمند بین‌المللی: بازطراحی دقیق و کامل مدال ثبت سفارش لابراتوار پروتز منطبق بر عکس ۴ (فیلدهای انتخاب بیمار، نوع کار پروتزی، دندان و موقعیت UR6، شید و رنگ A2، لابراتوار همکار دیجیتال پیشرو، تاریخ مقرر تحویل، فیلد هزینه ساخت با معادل فارسی بنفش، دکمه بنفش ثبت و ارسال به لابراتوار و انصراف)؛ تثبیت کامل مدال صدور و چاپ صورتحساب رسمی درمان منطبق بر عکس ۱ (دکمه چاپ فیش، جدول تفصیلی ریز خدمات UR6/UR5/LL6، پرداخت‌ها و رسید کارتخوان، یادداشت چک‌های صیادی، بنر گرادیان زمردی با مانده بدهی طلایی و محل مهر پزشک).'
