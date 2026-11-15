# ممیزی جامع صفر تا صد UI/UX و نقشه راه بازطراحی بنیادین مینادنتال (نسخه ۳.۸.۷۶)

**شناسه ممیزی کلان:** `MD-AUDIT-20261115-UIUX-01`  
**کد پیگیری انتشار:** `MD-RELEASE-3.8.76-OBSIDIAN-IVORY`  
**تاریخ اجرا:** ۱۵ نوامبر ۲۰۲۶ (۲۴ آبان ۱۴۰۵)  
**هدف دیپلوی:** `minadent-audit` (`https://minadent-audit.vercel.app`)  
**مخزن:** `galaxy1364/minadent-audit`

---

## ۱. یافته‌های ممیزی صفر تا صد وضعیت فعلی (Baseline Audit)

| کد بخش | شناسه ممیزی | حوزه بررسی | وضعیت پیشین (مشاهده‌شده در کد) | نمره پیشین | مشکل اصلی و اثر بر تجربه کاربر |
|---|---|---|---|---:|---|
| SHELL | `MD-REDESIGN-01` | اسکلت و ناوبری (`Layout.tsx`) | هدر فشرده ۵۸px + داک شناور پایین در دسکتاپ + دکمه نئون `#D4F400` | ۴/۱۰ | شلوغی شدید هدر در دسکتاپ، نبود سایدبار تخصصی، اشغال فضای پایین صفحه در نمایشگرهای بزرگ |
| TOKENS | `MD-REDESIGN-02` | توکن‌های رنگ و پس‌زمینه (`index.css`, `tailwind.config.js`) | حباب‌های متحرک پاستلی (`module-page-blob-*`) و تضاد بنفش/لیمویی | ۴/۱۰ | نویز بصری پس‌زمینه، ناهماهنگی سطوح روشن/تاریک، نبود سلسله‌مراتب عمق معماری |
| ICONS | `MD-REDESIGN-03` | آیکون‌نگاری و هویت برند (`ModuleGlyphs.tsx`, `MinadentLogo.tsx`) | ترکیب آیکون‌های کارتونی چندرنگ با آیکون‌های تک‌رنگ دارای بج نارنجی | ۳/۱۰ | ناهماهنگی وزن بصری (Optical Weight)، حس قدیمی و غیرهمگن بین ۲۱ ماژول |
| PRIMS | `MD-REDESIGN-04` | کامپوننت‌های پایه (`ui.tsx`, `ModuleHeader.tsx`) | کارت‌های `card-tactile-3d` و هدرهای گرادینت پاستلی | ۵/۱۰ | نبود زبان طراحی یکپارچه مینیمال و کلینیکی در جداول، فرم‌ها، مودال‌ها و تب‌ها |
| DASH | `MD-REDESIGN-05` | داشبورد (`Dashboard.tsx`) | شبکه کاشی‌های مربعی ۴×۲ پاستلی + ۲ اسلاید افقی | ۴/۱۰ | چگالی پایین اطلاعات مدیریتی در نگاه اول، ظاهر تکراری و غیربنتو |
| AUTH | `MD-REDESIGN-06` | صفحه ورود (`Login.tsx`) | کارت متمرکز ساده روی پس‌زمینه عمومی | ۵/۱۰ | نبود هویت بصری پرستیژ کلینیک و تفکیک فضای برند از فرم ورود |
| CMD | `MD-REDESIGN-07` | ناوبری هوشمند و بهره‌وری | نبود Command Palette سراسری (`⌘K` / `Ctrl+K`) | ۳/۱۰ | کندی جابه‌جایی بین ۲۱ ماژول برای کاربران حرفه‌ای و دسکتاپ |

---

## ۲. نقشه راه و کدهای پیگیری بازطراحی صفر تا صد (Execution Roadmap)

| شناسه مرحله | کد پیگیری | شرح تغییر بنیادین | فایل‌های هدف | وضعیت |
|---|---|---|---|---|
| `MD-REDESIGN-01` | `TRK-20261115-T01` | سیستم توکن‌های **Obsidian & Ivory Clinical Pro**، حذف نویز حباب‌های پاستلی، تنظیم فونت و کنتراست WCAG 2.2 AA | `tailwind.config.js`, `src/index.css`, `index.html` | در حال اجرا |
| `MD-REDESIGN-02` | `TRK-20261115-T02` | بازطراحی لوگوی هندسی مینادنتال + سیستم آیکون‌های یکپارچه **Duotone Precision 24×24** برای تمام ۲۱ ماژول | `src/components/MinadentLogo.tsx`, `src/components/ModuleGlyphs.tsx`, `src/theme/modules.ts` | در صف |
| `MD-REDESIGN-03` | `TRK-20261115-T03` | اسکلت جدید دسکتاپ (سایدبار تاشو راست RTL با ۴ گروه دامنه) + هدر مینیمال + داک شیشه‌ای موبایل + **Command Palette (`⌘K`)** | `src/components/Layout.tsx`, `src/components/CommandPalette.tsx` | در صف |
| `MD-REDESIGN-04` | `TRK-20261115-T04` | ارتقای بنیادین کامپوننت‌های `ui.tsx` و `ModuleHeader.tsx` برای انتقال خودکار زبان طراحی جدید به تمام صفحات | `src/components/ui.tsx`, `src/components/ModuleHeader.tsx` | در صف |
| `MD-REDESIGN-05` | `TRK-20261115-T05` | بازطراحی کامل **Bento-Grid Clinical Command Center** در داشبورد (تایم‌لاین زنده، KPIهای بنتو، دسترسی سریع، حفظ کامل `CLINIC-RULES.md`) | `src/pages/Dashboard.tsx` | در صف |
| `MD-REDESIGN-06` | `TRK-20261115-T06` | بازطراحی صفحه ورود به سبک **Split-Screen Editorial Clinical Portal** | `src/pages/Login.tsx` | در صف |
| `MD-REDESIGN-07` | `TRK-20261115-T07` | به‌روزرسانی `appVersion.ts` (۳.۸.۷۶)، ثبت نقشه راه زنده در `Roadmap.tsx` و پاس کردن `typecheck` و `build` | `src/lib/appVersion.ts`, `src/pages/Roadmap.tsx` | در صف |
| `MD-REDESIGN-08` | `TRK-20261115-T08` | انتشار نهایی روی مخزن و دیپلوی زنده روی Vercel (`https://minadent-audit.vercel.app`) | Vercel Production | در صف |

---

## ۳. اصول غیرقابل‌تخطی (Invariants)
1. حفظ ۱۰۰٪ قواعد مالی `docs/CLINIC-RULES.md` (استقلال کامل دفتر کارکرد پزشک از مطالبات مطب).
2. حفظ ۱۰۰٪ قابلیت‌های دسترسی‌پذیری WCAG 2.2 AA (`aria-label`, `tabIndex`, `skip-link`, `select-text`, نواحی لمسی ۴۴×۴۴px).
3. حفظ تمام `data-testid`های کلیدی و جریان‌های احراز هویت/آفلاین/همگام‌سازی.
