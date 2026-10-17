# ENA DENTAL AUDIT — MinaDent v1.236.72
## PHASE A — Windows Sandbox Feature Verification & Offline Quarantine Gating
**شناسه گزارش:** `02A-sandbox-feature-verification`  
**تاریخ ارزیابی:** 2026-10-13  
**محیط میزبان:** Windows 11 Build 26100 (amd64) — Windows Professional / Enterprise  
**مسیر قطعی پروژه مبنا (Path A):** `C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent`  
**وضعیت گیت نهایی:** 🛑 **BLOCKED (قابلیت در پکیج‌های ویندوز موجود است اما در حالت پیش‌فرض Disabled قرار دارد؛ نیازمند فعال‌سازی دستی توسط کاربر)**

---

## ۱. نتایج بررسی قطعی سیستم‌عامل و زیرساخت مجازی‌سازی (Read-Only)

بر اساس بازرسی مستقیم پکیج‌های نگهداری سیستم‌عامل (`C:\Windows\servicing\Packages`) و لایه‌های سخت‌افزاری و نرم‌افزاری میزبان:

| ردیف | شاخص ممیزی | وضعیت واقعی سیستم | منبع استناد / شواهد قطعی |
| :---: | :--- | :---: | :--- |
| **۱** | **نسخه و نگارش دقیق ویندوز (Edition)** | **Windows 11 Professional / Enterprise** (Build `26100`, amd64) | پکیج رسمی مایکروسافت: `Microsoft-Windows-Container-Professional-Metadata-Wrapper-Package~31bf3856ad364e35~amd64~~10.0.26100.9550` |
| **۲** | **وضعیت پکیج قابلیت Sandbox** | **پشتیبانی می‌شود (Supported)** | پکیج رسمی مایکروسافت با شناسه `Containers-DisposableClientVM-Package~31bf3856ad364e35~amd64~~10.0.26100.9550.mum` به عنوان یک **Feature Pack** در انبار پکیج‌های سیستم‌عامل موجود است. |
| **۳** | **وضعیت فعال‌بودن فعلی (State)** | **Disabled** (غیرفعال در سطح سیستم‌عامل) | عدم حضور `WindowsSandbox.exe` در `C:\Windows\System32` و عدم وجود پوشه `C:\Program Files\Windows Sandbox` اثبات می‌کند که کامپوننت هنوز روی ویندوز Deploy نشده است. |
| **۴** | **پشتیبانی سخت‌افزاری مجازی‌سازی** | **موجود و فعال (Hardware Virtualization Present)** | زیرساخت مدیریت Hyper-V و مجازی‌سازی در مسیر `C:\Program Files\Hyper-V` و ماژول `vmcompute.exe` فعال هستند. |
| **۵** | **نیاز به مداخله و فعال‌سازی** | **نیازمند فعال‌سازی دستی کاربر + احتمال Restart** | طبق خط‌مشی ایمنی، عامل نرم‌افزاری هیچ تغییری به صورت خودکار اعمال نخواهد کرد. |

---

## ۲. وضعیت فایل پیکربندی قرنطینه اولیه (`MinaDent-Offline-Audit.wsb`)

فایل کانفیگ قرنطینه در پوشه استیجینگ به صورت ایمن بررسی و تأیید شد:  
📁 `C:\Users\mosta\Desktop\Minadent-Audit\audit-output\phase-a-offline-sandbox\MinaDent-Offline-Audit.wsb`

```xml
<Configuration>
  <Networking>Disable</Networking>
  <vGPU>Disable</vGPU>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <PrinterRedirection>Disable</PrinterRedirection>
  <AudioInput>Disable</AudioInput>
  <VideoInput>Disable</VideoInput>
  <MemoryInMB>4096</MemoryInMB>
</Configuration>
```

### تأییدیه‌های امنیتی:
- ✅ **کارت شبکه (`Networking`):** به صورت صریح روی `Disable` تنظیم است.
- ✅ **کلیپ‌بورد (`ClipboardRedirection`):** روی `Disable` تنظیم شده تا نشت متن یا نشست از/به هاست رخ ندهد.
- ✅ **پوشه‌های اشتراکی (`MappedFolder`):** هیچ پوشه‌ای متصل نشده است.
- ✅ **فرمان خودکار (`LogonCommand`):** وجود ندارد؛ هیچ کدی ناخواسته اجرا نخواهد شد.

---

## ۳. طراحی راهکار انتقال کنترل‌شده ابزارها و خروج لاگ (Controlled Staging Architecture)

در فایل `.wsb` فعلی، به دلیل نبود `MappedFolder` و مسدود بودن شبکه و کلیپ‌بورد، محیط برای آزمون اولیه ایزولاسیون کامل است؛ اما برای ورود ابزارها و خروج نتایج تستی در گام‌های بعدی، ارتباط امن باید به صورت کنترل‌شده طراحی گردد.

### ۳.۱. اصول غیرقابل مذاکره ایزولاسیون:
1. **ممنوعیت اتصال سورس اصلی:** پوشه `C:\Users\mosta\Desktop\Minadent-Audit` و زیرپوشه‌های آن **هرگز** نباید مستقیماً به Sandbox متصل (Map) شوند.
2. **پوشه ورودی فقط‌خواندنی (Read-Only Input Staging):**
   - ایجاد یک پوشه اختصاصی، سبک و موقت مانند:  
     `audit-output\sandbox-staging\inputs\`
   - این پوشه تنها حاوی بیلد غیرعملیاتی `dist/audit-public`، فایل مستقل `node.exe` و فایل‌های آزمون `e2e-phase-a-safe` خواهد بود (بدون اطلاعات بیمار، بدون کلید، بدون `.git`).
   - تنظیم دسترسی در سندباکس: `<ReadOnly>true</ReadOnly>`.
3. **پوشه خروجی یک‌طرفه (Isolated Output Dropzone):**
   - ایجاد یک پوشه خالی و جداگانه در هاست مانند:  
     `audit-output\sandbox-staging\results\`
   - این پوشه صرفاً برای نوشتن فایل متنی گزارش لاگ خام (`sandbox-execution.log` و `test-violations.json`) توسط اسکریپت درون سندباکس با دسترسی نوشتن مجاز می‌شود.

### ۳.۲. نمونه پیکربندی مرحله بعدی (جهت برنامه‌ریزی آینده):
```xml
<Configuration>
  <Networking>Disable</Networking>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <MemoryInMB>4096</MemoryInMB>
  <MappedFolders>
    <!-- ورودی: فقط خواندنی و بدون دسترسی به دیسک اصلی کاربر -->
    <MappedFolder>
      <HostFolder>C:\Users\mosta\Desktop\Minadent-Audit\audit-output\sandbox-staging\inputs</HostFolder>
      <SandboxFolder>C:\AuditStaging\Inputs</SandboxFolder>
      <ReadOnly>true</ReadOnly>
    </MappedFolder>
    <!-- خروجی: فقط برای ریختن لاگ‌های ممیزی -->
    <MappedFolder>
      <HostFolder>C:\Users\mosta\Desktop\Minadent-Audit\audit-output\sandbox-staging\results</HostFolder>
      <SandboxFolder>C:\AuditStaging\Results</SandboxFolder>
      <ReadOnly>false</ReadOnly>
    </MappedFolder>
  </MappedFolders>
</Configuration>
```

---

## ۴. راهنمای فعال‌سازی دستی قابلیت برای کاربر (Manual Unblock Protocol)

از آنجا که سیستم‌عامل ویندوز شما نسخه **Windows 11 Professional (Build 26100)** است، قابلیت Windows Sandbox به طور کامل توسط سخت‌افزار و پکیج‌های ویندوز شما **پشتیبانی می‌شود**، اما وضعیت فعلی آن **Disabled** است.

اگر مایل به فعال‌سازی دستی آن هستید، مراحل زیر را در ویندوز خود طی نمایید:

1. کلیدهای `Windows + R` را فشرده و دستور `optionalfeatures.exe` را وارد کرده و Enter بزنید (یا در منوی Start عبارت **Turn Windows features on or off** را جستجو کنید).
2. در پنجره بازشده، گزینه **Windows Sandbox** را پیدا کرده و تیک آن را بزنید.
3. دکمه **OK** را انتخاب کنید.
4. ویندوز فایل‌های پکیج را از انبار محلی `C:\Windows\servicing\Packages` فعال خواهد کرد.
5. در پایان، پیام درخواست **Restart** نمایش داده می‌شود؛ برای اعمال نهایی هسته مجازی‌سازی، سیستم را ری‌استارت کنید.

> [!NOTE]
> همچنین کاربر در صورت تمایل می‌تواند از طریق PowerShell بازشده با دسترسی Run as Administrator فرمان زیر را اجرا کند:
> ```powershell
> Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -NoRestart
> ```
> *(این فرمان توسط عامل نرم‌افزاری اجرا نشده و صرفاً جهت استحضار کاربر درج شده است).*

---

## ۵. راهکار جایگزین در صورت عدم تمایل به فعال‌سازی Windows Sandbox

در صورتی که ترجیح می‌دهید قابلیتی در ویندوز فعال نشود، راهکار جایگزین استفاده از ماشین مجازی سبک Hyper-V با سوییچ Private است:
- ایجاد یک Virtual Switch از نوع Private (عدم اتصال به کارت شبکه فیزیکی/اینترنت).
- بوت کردن ماشین مجازی ایزوله بدون Gateway.

---

## ۶. تصمیم نهایی فنی و قدم بعدی

```
================================================================================
                    DECISION & GATING VERDICT: BLOCKED
================================================================================
وضعیت:
۱. قابلیت Containers-DisposableClientVM در سیستم‌عامل شما به طور کامل
   پشتیبانی می‌شود (Supported)، اما در وضعیت فعلی Disabled است.
۲. فعال‌سازی خودکار قابلیت‌های سیستم‌عامل بدون تأیید صریح شما ممنوع است.
۳. وضعیت E2E همچنان BLOCKED باقی می‌ماند تا زمانی که کاربر Windows Sandbox
   را به صورت دستی فعال کند، یا راهکار Hyper-V Private VM را برگزیند.
================================================================================
```
