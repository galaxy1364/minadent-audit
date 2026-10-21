/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.7'
export const BUILD_DATE = '2026-10-21'
export const RELEASE_NOTES = 'انتشار نسخه ۳.۸.۷ مینادنت — ممیزی ۰ تا ۱۰۰ و رفع قطعی خطای تایپ‌اسکریپت و پرونده بیماران: ۱) افزودن صریح ایمپورت React در PatientDetail.tsx جهت تطابق کامل با استانداردهای ماژول TS2686، ۲) اصلاح ریشه خطای Minified React error #31 در رندر کامپوننت‌های فوروارد Lucide در سربرگ‌های تمام‌صفحه پرونده بیماران (MobilePatientsDemo)، ۳) بازطراحی دفاعی ModuleIconBadge و سربرگ SubViewHeader، ۴) تجهیز کانتینر زیربخش‌های بالینی پرونده به ErrorBoundary، ۵) پاس‌شدن کامل کلیه آزمون‌های جامع در ClinicalWorkflowAndLayoutStandards.test.tsx.'
