# HANDOFF REPORT FOR CHATGPT — STAGE 1.5
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### Critical Safety Gate, Evidence Validation & Controlled Remediation Strategy

**Date:** 2026-10-10  
**Audit Phase:** Stage 1.5 (Critical Safety Gate & Remediation Blueprint)  
**Security Status:** ALL OPERATIONAL CODE & PRODUCTION RESOURCES ARE UNTOUCHED AND FROZEN.  

---

## Executive Summary

در مرحله ۱.۵، هشت نقص حیاتی گزارش‌شده در سیستم Ena Dental / MinaDent (نسخه `v1.236.72`) بر پایه بررسی عمیق سورس‌کد واقعی، Call Chain و زنجیره فراخوانی توابع مورد اعتبارسنجی دقیق قرار گرفتند. همچنین طرح ایجاد **Sandbox تست کاملاً ایزوله**، **برنامه اصلاح امنیت داده‌های هویتی بیماران (PHI)**، **معماری جدید موتور همگام‌سازی (Sync Engine)**، **طرح ایمنی مهاجرت‌های دیتابیس** و **ماتریس ممیزی به‌روزشده با تفکیک دقیق وضعیت‌های BLOCKED و NOT TESTED** تولید شد.

هیچ‌گونه تغییر عملیاتی، دستکاری پایگاه داده Supabase اصلی (`gkxkihdibkmpryopbkkz`) یا ریست کدهای گیت صورت نگرفته است.

---

## پاسخ ساختاریافته به ۱۰ پرسش محوری مرحله ۱.۵

### ۱. کدام نقص‌ها با بررسی مستقیم سورس‌کد تأیید شدند؟
هفت نقص از هشت مورد به‌صورت ۱۰۰٪ قطعی با شواهد خط‌به‌خط سورس‌کد اثبات و تأیید شدند:

1. **DEFECT-01 (عدم پاکسازی دیتابیس لوکال هنگام خروج):** در [auth.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/auth.ts#L607-L634) متد `signOut` صرفاً کلیدهای `localStorage` را پاک می‌کند و پایگاه داده ۳۹ جدولی Dexie IndexedDB دست‌نخورده باقی می‌ماند.
2. **DEFECT-02 (نشت اطلاعات کامل بیماران در نمایشگر عمومی سالن انتظار):** در [Layout.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/components/Layout.tsx#L1168) مسیر `#/waiting-room` بدون احراز هویت باز است و کامپوننت [WaitingRoomDisplay.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/pages/WaitingRoomDisplay.tsx#L41) کل رکورد بیماران (شامل کدملی، سوابق پزشکی، تلفن و ...) را در حافظه کلاینت لود می‌کند.
3. **DEFECT-03 (اشتراک پایگاه داده محلی بین Demo و محیط واقعی):** در [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/demoMode.ts#L157) نام دیتابیس دقیقاً `'minadent'` است و در [demoData.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/demoData.ts#L18) شناسه کلینیک پروداکشن (`a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`) هاردکد شده است.
4. **DEFECT-04 (تکثیر نشدن حذف رکوردها بین کلاینت‌ها / رکوردهای زامبی):** متد `pullTable` در [sync.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/sync.ts#L181-L185) فقط رکوردهای موجود را فیلتر می‌کند؛ رکورد حذف‌شده روی سرور دیگر به کلاینت‌های دیگر منتقل نمی‌شود و در دستگاه‌های دیگر زنده می‌ماند.
5. **DEFECT-05 (حذف و نادیده‌گرفتن Audit Logهای آفلاین):** در [auditLog.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/auditLog.ts#L68-L86) فراخوانی RPC سرور در حالت آفلاین خطا می‌دهد و در `.catch()` نادیده گرفته می‌شود؛ لاگ‌ها وارد صف سینک محلی نمی‌شوند.
6. **DEFECT-06 (عدم اتمیک بودن ذخیره دیتابیس و صف سینک):** در [api.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/api.ts#L113-L127) نوشتن در جدول دیتابیس و نوشتن در `sync_queue` در دو Promise جداگانه بدون تراکنش اتمیک (`db.transaction('rw', ...)`) انجام می‌شود.
8. **DEFECT-08 (رمز عبور پیش‌فرض و هاردکد Keystore اندروید):** در [android/app/build.gradle](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/android/app/build.gradle#L22-L24) رمز فال‌بک `"minadent123456"` قرار دارد.

---

### ۲. کدام ادعاها نیاز به تست واقعی دارند؟
- **DEFECT-07 (انحراف وضعیت مایگریشن‌های سرور Production):** وجود فایل `reconcile_migration_history.sql` انحراف گذشته را اثبات می‌کند، اما برای اینکه بدانیم دقیقاً کدام یک از جداول یا ایندکس‌ها در پروداکشن غایب هستند، نیاز به کوئری امن Read-only روی `schema_migrations` سرور استریم‌شده در محیط قرنطینه (بدون دستکاری Production) دارد.
- **تضادهای حل‌نشده همگام‌سازی (Conflict Resolution Frequency):** میزان و فرکانس همزمانی ادیت دو کاربر روی فیلدهای JSON دندان‌پزشکی (Odontogram) نیاز به تست سناریوی شبیه‌سازی‌شده همزمان دو کلاینت دارد.

---

### ۳. آیا محیط Demo فعلی ناامن است؟
**بله، ۱۰۰٪ ناامن و خطرناک است.**  
اجرای `?demo=1` روی مرورگری که منشی یا پزشک با آن کار می‌کنند، فوراً دیتابیس لوکال پروداکشن (`minadent`) را بازنویسی کرده و رکوردهای جعلی را با `CLINIC_ID` واقعی ثبت می‌کند. در صورت فعال بودن سینک، این رکوردهای جعلی وارد دیتابیس ابری کلینیک واقعی خواهند شد. این حالت تا زمان ایزوله‌سازی باید اکیداً ممنوع باشد.

---

### ۴. آیا محیط آزمایشی مطمئن قابل ایجاد است؟
**بله.** طرح کامل معماری Sandbox در سند [015-test-isolation-plan.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-test-isolation-plan.md) تدوین شده است:
- استفاده از نام دیتابیس مجزا: `minadent_sandbox_test`
- کلینیک مجازی: `00000000-0000-4000-a000-000000000000`
- Service Worker و Cache مجزا با Prefix تست
- مسدودسازی ترافیک خارجی (مخاطب قراردادن Mock Service Worker برای پیامک، درگاه و کلود پروداکشن)
- اجرای تست‌ها صرفاً در Browser Profile تمیز (Incognito یا پروفایل موقت Playwright).

---

### ۵. آیا اجرای ترمینال و تست‌ها در محیط جاری امکان‌پذیر شده است؟
**خیر، اجرای خودکار همچنان BLOCKED است.**  
سند [015-test-runner-unblock.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-test-runner-unblock.md) نشان می‌دهد که مکانیزم حفاظتی IDE برای فراخوانی پکیج‌ها و دستورات ترمینال خطای سطح دسترسی صادر می‌کند. طبق قوانین سفت‌وسخت ممیزی، هیچ وضعیت حدسی یا PASS فرضی ثبت نشده و دستورات دقیق خط فرمان برای اجرای دستی توسط کاربر فراهم شده است:
```bash
# گیت اعتبارسنجی نوع داده
npm run typecheck

# گیت تست‌های واحد و سینک
npx vitest run --reporter=verbose
```

---

### ۶. اولین اصلاحی که باید انجام شود چیست و چرا؟
**Phase A: ایزوله‌سازی محیط Demo و پیکربندی گارد Sandbox.**  
**علت:** تا زمانی که Demo Mode از دیتابیس `minadent` و شناسه کلینیک واقعی استفاده می‌کند، هرگونه کلیک یا اجرای تست در مرورگر می‌تواند داده‌های واقعی کلینیک را آلوده کند. ایمن‌سازی این نقطه، شرط اول باز شدن قفل تست‌های عملیاتی است.

---

### ۷. ترتیب اصلاح هشت نقص چیست؟
برنامه در ۶ فاز منطقی و وابسته زمان‌بندی شده است (مطابق [015-prioritized-fix-sequence.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-prioritized-fix-sequence.md)):
1. **فاز A:** مهار خطر دمو (DEFECT-03) و ساخت Sandbox.
2. **فاز B:** پاکسازی کامل حافظه در Logout (DEFECT-01) و مینیمال کردن DTO سالن انتظار (DEFECT-02).
3. **فاز C:** اصلاح اتمیک بودن دیتابیس (DEFECT-06) و سیستم Tombstones برای حذف (DEFECT-04).
4. **فاز D:** افزودن صف آفلاین برای لاگ‌های ممیزی (DEFECT-05).
5. **فاز E:** امن‌سازی اسکریپت بیلد اندروید (DEFECT-08) و ممیزی ایمن مایگریشن‌ها در استیجینگ (DEFECT-07).
6. **فاز F:** اجرای تست‌های سراسری رگرسیون و آماده‌سازی انتشار.

---

### ۸. چه تغییراتی نیازمند Migration دیتابیس هستند؟
1. **جدول Tombstones سرور (`sync_tombstones`):** برای ثبت رکوردهای حذف‌شده و انتشار آن به کلاینت‌های آفلاین (مایگریشن پیشنهادی: `055_add_sync_tombstones.sql`).
2. **پشتیبانی صف محلی Audit Log:** افزودن قابلیت ثبت دسته‌ای یا ارتقای تابع RPC بدون تغییرات مخرب روی ساختار فعلی `audit_logs`.

---

### ۹. چه تست‌هایی باید قبل از اعمال هرگونه اصلاح نوشته شوند؟
قبل از دستکاری کدهای تولیدی، باید تست‌های ایزوله در Vitest برای بازتولید نقص‌ها نگاشته شوند (Test-Driven Remediation):
- تست `auth_logout_purge.test.ts`: سنجش اینکه آیا `db.tables.forEach(t => t.clear())` اجرا می‌شود یا خیر.
- تست `waiting_room_dto.test.ts`: سنجش اینکه خروجی API سالن انتظار فاقد `national_id`، `medical_history` و `phone` است.
- تست `dexie_atomic_queue.test.ts`: شبیه‌سازی قطعی وسط تراکنش نوشتن دیتابیس و بررسی عدم ثبت رکورد ناقص در صف.
- تست `tombstone_propagation.test.ts`: تست سناریوی حذف رکورد در کلاینت ۱ و همگام‌سازی آن با کلاینت ۲.

---

### ۱۰. برای شروع اصلاح کنترل‌شده چه مجوزهایی لازم است؟
برای ورود به فاز اصلاح (Remediation Execution) نیازمند دریافت مجوزهای صریح زیر از کاربر هستیم:
1. مجوز ویرایش سورس‌کد فرانت‌اند برای فایل‌های [demoMode.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/demoMode.ts) و [db.ts](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/src/lib/db.ts) (جهت ایجاد سوییچ Sandbox).
2. تأیید ایجاد برنچ مجزا در گیت (مانند `fix/stage1.5-controlled-remediation`) تا شاخه اصلی `main` دست‌نخورده باقی بماند.
3. اجرای دستی دستورات اعتبارسنجی تست توسط کاربر و بازخورد نتیجه لاگ‌ها در صورت پابرجا بودن محدودیت ترمینال.

---

## فهرست اسناد جامع تولیدشده در این مرحله

تمام مستندات تحلیلی و برنامه‌های اقدام در پوشه [audit-output](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output) قرار گرفته‌اند:

| شماره سند | نام فایل | محتوا |
| :--- | :--- | :--- |
| **015-1** | [015-defect-verification.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-defect-verification.md) | تحلیل دقیق کدهای DEFECT-01 تا DEFECT-08 به همراه Call Chain |
| **015-2** | [015-test-isolation-plan.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-test-isolation-plan.md) | معماری ۱۰ مرحله‌ای Sandbox تست و ایزوله‌سازی دیتابیس |
| **015-3** | [015-security-remediation-plan.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-security-remediation-plan.md) | طرح ایمن‌سازی دیتابیس آفلاین، پاکسازی Logout و رژیم دسترسی |
| **015-4** | [015-sync-remediation-plan.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-sync-remediation-plan.md) | بازطراحی معماری همگام‌سازی، تراکنش‌های اتمیک و Tombstones |
| **015-5** | [015-test-runner-unblock.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-test-runner-unblock.md) | گزارش محدودیت ترمینال و راهنمای گام‌به‌گام دستورات تست دستی |
| **015-6** | [015-migration-safety.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-migration-safety.md) | استراتژی بررسی ایمن تاریخچه مایگریشن‌ها بدون دسترسی به سرور زنده |
| **015-7** | [015-prioritized-fix-sequence.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-prioritized-fix-sequence.md) | برنامه زمان‌بندی ۶ فازی با شرایط توقف (Stop Conditions) و Rollback |
| **015-8** | [015-updated-audit-matrix.csv](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-updated-audit-matrix.csv) | ماتریس جامع ممیزی با تفکیک دقیق NOT TESTED و BLOCKED |
| **015-9** | [015-chatgpt-handoff.md](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/015-chatgpt-handoff.md) | گزارش خلاصه ساختاریافته برای تیم بررسی‌کننده خارجی |

---
**وضعیت:** گیت ممیزی مرحله ۱.۵ با موفقیت تکمیل شد. سیستم در حالت فریز کامل قرار دارد و منتظر دریافت دستور و مجوزهای لازم برای شروع اصلاحات کنترل‌شده است.
