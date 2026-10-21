/**
 * Single source of truth for the currently-running app version.
 * Synchronized automatically with package.json and public/version.json
 * by scripts/sync-version.mjs.
 */
export const APP_VERSION = '3.8.6'
export const BUILD_DATE = '2026-10-21'
export const RELEASE_NOTES = 'انتشار نسخه ۳.۸.۶ مینادنت — ممیزی ۰ تا ۱۰۰ و رفع کامل گزارش خطای پرونده بیماران و سربرگ‌های زیربخش‌ها: ۱) اصلاح ریشه خطای Minified React error #31 ناشی از رندر کامپوننت‌های فوروارد Lucide به عنوان فرزند در ModuleIconBadge و سربرگ‌های تمام‌صفحه پرونده بیماران (MobilePatientsDemo)، ۲) بازطراحی دفاعی ModuleIconBadge برای پذیرش هوشمندانه ReactNode، ComponentType و children بدون خطا، ۳) تجهیز بخش سربرگ SubViewHeader به مدیریت ایمن انواع آیکون و جلوگیری از تو در تویی غیرضروری، ۴) محافظت بخش نمایش زیربخش‌های پرونده بیمار در PatientDetail.tsx با ErrorBoundary فوق استاندارد، ۵) افزودن تست‌های جامع وی‌تست در ClinicalWorkflowAndLayoutStandards.test.tsx.'
