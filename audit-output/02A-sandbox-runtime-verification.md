# ENA DENTAL AUDIT — MinaDent v1.236.72
## PHASE A — SANDBOX RUNTIME VERIFICATION & EVIDENCE REVIEW

- **تاریخ گزارش:** 2026-10-13  
- **مسیر پروژه اصلی:** `C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent`  
- **مسیر فایل تنظیمات:** `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb`  
- **وضعیت گیت نهایی:** 🛑 **BLOCKED (تا زمان دریافت و احراز شواهد قطعی از خروجی‌های داخل سندباکس و وضعیت فعال‌بودن رسمی سیستم‌عامل)**

---

## ۱. ارزیابی رسمی وضعیت قابلیت سیستم‌عامل (`Containers-DisposableClientVM`)

### ۱.۱. ضابطه ممیزی
صرف وجود فایل `WindowsSandbox.exe` در سیستم‌عامل به معنای وضعیت `Enabled` نیست (ممکن است در وضعیت `EnablePending` یا نیازمند ری‌استارت یا فعال‌سازی قطعی باشد).

### ۱.۲. فرمان الزامی در PowerShell مدیر (Run as Administrator)
```powershell
Get-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM
```

### ۱.۳. وضعیت شواهد
- اجرای مستقیم این دستور در سطح ایجنت به دلیل محدودیت دسترسی پروسه (نیازمند Administrator در ویندوز) قابل واکشی خودکار نبود.
- دریافت متن یا تصویر خروجی دقیق این فرمان از کاربر برای ثبت رسمی در ممیزی الزامی است.

---

## ۲. راستی‌آزمایی پیش از اجرا بر روی `MinaDent-Offline-Audit.wsb`

فایل پیکربندی در مسیر زیر مستقیماً بررسی شد:  
`C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb`

```xml
<Configuration>
  <!-- ENA DENTAL AUDIT - MINADENT v1.236.72 PHASE A ISOLATED SANDBOX -->
  <!-- Strict Offline Quarantine: All network, vGPU, clipboard, and hardware redirections disabled -->
  <Networking>Disable</Networking>
  <vGPU>Disable</vGPU>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <PrinterRedirection>Disable</PrinterRedirection>
  <AudioInput>Disable</AudioInput>
  <VideoInput>Disable</VideoInput>
  <MemoryInMB>4096</MemoryInMB>
</Configuration>
```

### تأییدیه‌های قطعی فایل:
- ✅ **کارت شبکه (`Networking`):** به صراحت `Disable` است.
- ✅ **کلیپ‌بورد (`ClipboardRedirection`):** به صراحت `Disable` است.
- ✅ **کارت گرافیک مجازی (`vGPU`):** به صراحت `Disable` است.
- ✅ **پوشه‌های اشتراکی (`MappedFolders`):** به صورت کامل حذف و غایب است (هیچ اتصالی به هاست وجود ندارد).
- ✅ **فرمان ورود (`LogonCommand`):** وجود ندارد (هیچ فرآیندی خودکار اجرا نخواهد شد).
- ✅ **سایر ورودی/خروجی‌ها:** پرینتر، ورودی صوتی و ویدیویی همگی `Disable` هستند.

---

## ۳. دستور اجرای تحت نظارت کاربر
تنها نحوه مجاز راه‌اندازی، اجرای مستقیم همین فایل WSB تحت نظارت کاربر است:
```powershell
Start-Process "C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb"
```

---

## ۴. شواهد الزامی از درون محیط Windows Sandbox

به دلیل ایزولاسیون کامل سندباکس و عدم وجود پل ارتباطی با هاست، ایجنت هیچ دسترسی مستقیمی به داخل سندباکس ندارد و طبق اصول ممیزی **هیچ داده‌ای حدس زده نمی‌شود**. خروجی متنی یا تصویری دستورات زیر در PowerShell درون سندباکس از کاربر درخواست شده است:

| ردیف | شاخص ممیزی درون سندباکس | دستور اجرایی در PowerShell سندباکس | خروجی مورد انتظار برای Pass شدن | وضعیت فعلی |
| :---: | :--- | :--- | :--- | :---: |
| **۱** | وضعیت کارت‌های شبکه | `Get-NetAdapter` | خالی بودن جدول (عدم وجود آداپتور) | ⏳ در انتظار خروجی کاربر |
| **۲** | آدرس‌های IP فعال | `Get-NetIPAddress \| Select-Object IPAddress, InterfaceAlias` | صرفاً `127.0.0.1` و `::1` (Loopback) | ⏳ در انتظار خروجی کاربر |
| **۳** | جدول مسیردهی اینترنت | `Get-NetRoute -DestinationPrefix "0.0.0.0/0"` | عدم وجود روت یا خطای `No matching MSFT_NetRoute` | ⏳ در انتظار خروجی کاربر |
| **۴** | تست خروج بسته به اینترنت | `Test-NetConnection -ComputerName 8.8.8.8` | شکست قطعی (`PingSucceeded : False` / خطا) | ⏳ در انتظار خروجی کاربر |
| **۵** | عدم دسترسی به دیسک هاست | `Test-Path "C:\Users\mosta"` و `Test-Path "\\tsclient"` | هر دو مقدار `False` | ⏳ در انتظار خروجی کاربر |
| **۶** | عدم نشت کلیپ‌بورد | تست کپی دستی از هاست به سندباکس | عدم امکان Paste | ⏳ در انتظار خروجی کاربر |

---

## ۵. تعهدات و ممنوعیت‌های قطعی ممیزی
- ❌ هیچ بیلد یا کامپایلی اجرا نشد.
- ❌ هیچ تستی با Playwright اجرا نشد.
- ❌ هیچ سناریویی از MinaDent Demo اجرا نشد.
- ❌ هیچ درخواستی به اینترنت یا سرویس خارجی ارسال نشد.
- ❌ هیچ میگریشن یا تغییری در دیتابیس یا IndexedDB داده نشد.
- ❌ هیچ تغییری در سورس‌کد داده نشد.
- ❌ فاز B آغاز نشد.
- 🛑 وضعیت تا زمان وصول شواهد معتبر **BLOCKED** باقی می‌ماند.
