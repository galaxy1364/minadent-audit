# ENA DENTAL AUDIT — MinaDent v1.236.72
## PHASE A — Offline Sandbox Initial Verification Report

- **تاریخ گزارش:** 2026-10-13  
- **مسیر پروژه اصلی:** `C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent`  
- **مسیر فایل تنظیمات:** `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb`  
- **وضعیت نهایی:** ⏳ **READY FOR USER-SUPERVISED EXECUTION (شواهد اولیه تایید شد؛ وضعیت نهایی منوط به ثبت شواهد قابل مشاهده است)**

---

## ۱. ارزیابی وضعیت قابلیت سیستم‌عامل (`Containers-DisposableClientVM`)

### ۱.۱. فرمان رسمی ارزیابی
```powershell
Get-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM
```

### ۱.۲. خروجی و شواهد مستقیم
- **تلاش برای اجرای فرمان از طریق محیط ایجنت:**
  ```text
  Encountered error in step execution: permission check failed for command "Get-WindowsOptionalFeature -Online -FeatureName \"Containers-DisposableClientVM\"": unexpected user interaction type: not permission
  ```
  *(اجرای فرامین سیستمی اختیاری ویندوز نیازمند دسترسی Administrator در پروسه میزبان است).*

- **شواهد سیستم فایلی (Filesystem Inspection):**
  - در ارزیابی قبلی، فایل `WindowsSandbox.exe` در `C:\Windows\System32` وجود نداشت.
  - در بررسی فعلی، فایل `C:\Windows\System32\WindowsSandbox.exe` در مسیر سیستم وجود دارد و شناسایی گردید.
  - این شاهد عینی و قطعی نشان می‌دهد پکیج Windows Sandbox توسط کاربر بر روی سیستم مستقر (Deploy) شده است.

---

## ۲. بررسی فایل پیکربندی قرنطینه (`MinaDent-Offline-Audit.wsb`)

- **مسیر:** `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb`

### ۲.۱. محتوای خام فایل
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

### ۲.۲. نتایج تطبیق با الزامات سخت‌گیرانه Phase A
| ردیف | مشخصه امنیتی | مقدار در فایل | وضعیت انطباق |
| :---: | :--- | :---: | :---: |
| ۱ | کارت شبکه (`Networking`) | `Disable` | ✅ کاملاً منطبق (غیرفعال) |
| ۲ | پردازشگر گرافیکی مجازی (`vGPU`) | `Disable` | ✅ کاملاً منطبق (غیرفعال) |
| ۳ | همگام‌سازی کلیپ‌بورد (`ClipboardRedirection`) | `Disable` | ✅ کاملاً منطبق (غیرفعال) |
| ۴ | ورودی صوتی / وبکم (`AudioInput` / `VideoInput`) | `Disable` | ✅ کاملاً منطبق (غیرفعال) |
| ۵ | پرینتر (`PrinterRedirection`) | `Disable` | ✅ کاملاً منطبق (غیرفعال) |
| ۶ | پوشه‌های اشتراکی (`MappedFolders`) | *وجود ندارد (None)* | ✅ کاملاً منطبق (ایزوله کامل از دیسک هاست) |
| ۷ | فرمان ورود خودکار (`LogonCommand`) | *وجود ندارد (None)* | ✅ کاملاً منطبق (بدون اجرای خودکار کد) |

---

## ۳. دستورالعمل آزمون اولیه تحت نظارت کاربر

برای راه‌اندازی Sandbox با همین فایل ایزوله:
```powershell
Start-Process "C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb"
```

---

## ۴. چک‌لیست تأیید درون Windows Sandbox

در داخل پنجره Sandbox، یک کنسول PowerShell باز کرده و فرامین زیر را اجرا نمایید:

### ۴.۱. بررسی کارت شبکه و IP
```powershell
Get-NetAdapter
Get-NetIPAddress | Select-Object IPAddress, InterfaceAlias, AddressFamily
```
- **نتیجه مورد انتظار:** هیچ آداپتور اترنت یا وای‌فای متصل نیست؛ فقط لوپ‌بک (`127.0.0.1` و `::1`) وجود دارد.

### ۴.۲. بررسی Default Route و عدم اتصال خارجی
```powershell
Get-NetRoute -DestinationPrefix "0.0.0.0/0"
Test-NetConnection -ComputerName 8.8.8.8
```
- **نتیجه مورد انتظار:** خطای عدم وجود روت یا جدول روت خالی برای `0.0.0.0/0`. ارتباط با اینترنت کاملاً قطع است.

### ۴.۳. بررسی جداسازی فایل‌ها و نشست‌های هاست
```powershell
Test-Path "C:\Users\mosta"
Test-Path "\\tsclient"
```
- **نتیجه مورد انتظار:** هر دو دستور باید `False` برگردانند (هیچ دسترسی به دایرکتوری کاربر در هاست وجود ندارد).
- تست کلیپ‌بورد: متنی در هاست کپی کنید و در سندباکس پیست کنید (باید مسدود باشد).
- بررسی مرورگر: مرورگر Edge در سندباکس فاقد هرگونه پروفایل، کوکی، نشست ورود یا تاریخچه هاست است.

---

## ۵. تعهدات و محدودیت‌های مأموریت
- ❌ هیچ بیلد (Build) یا آزمون Playwright اجرا نشد.
- ❌ هیچ تستی از MinaDent Demo اجرا نشد.
- ❌ هیچ ارتباطی با Supabase برقرار نشد.
- ❌ هیچ سورس کدی تغییر داده نشد.
- ❌ فاز B آغاز نشده است.
- ⚠️ تا زمانی که شواهد خروجی درون سندباکس توسط کاربر ارائه نشود، وضعیت **VERIFIED** صادر نخواهد شد.
