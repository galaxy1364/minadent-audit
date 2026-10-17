# نتایج آزمون‌های ایزولاسیون فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)

به دلیل محدودیت‌های امنیتی IDE و سیاست‌های sandbox اجرای ترمینال، نتایج به تفکیک آزمون‌های واحد طراحی‌شده و وضعیت اجرا ثبت شده‌اند:

| Test ID | عنوان آزمون | دستور اجرایی | نتیجه مورد انتظار | وضعیت فعلی | شواهد کدی |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TEST-A01** | بازشدن دیتابیس مستقل در دمو | `npx vitest run src/lib/sandboxIsolation.test.ts` | نام دیتابیس دقیقاً `minadent_sandbox_test` باشد | **BLOCKED (READY FOR MANUAL RUN)** | `getActiveDatabaseName() === 'minadent_sandbox_test'` |
| **TEST-A02** | بازشدن دیتابیس پروداکشن در حالت عادی | `npx vitest run src/lib/sandboxIsolation.test.ts` | نام دیتابیس در حالت عادی `minadent` باشد | **BLOCKED (READY FOR MANUAL RUN)** | `getActiveDatabaseName() === 'minadent'` |
| **TEST-A03** | تفکیک قطعی Clinic ID | `npx vitest run src/lib/sandboxIsolation.test.ts` | شناسه دمو هرگز برابر پروداکشن نباشد | **BLOCKED (READY FOR MANUAL RUN)** | `DEMO_CLINIC_ID !== CLINIC_ID` |
| **TEST-A04** | مسدودیت هاست Supabase | `npx vitest run src/lib/sandboxIsolation.test.ts` | آدرس به `.invalid` اشاره کند | **BLOCKED (READY FOR MANUAL RUN)** | `SUPABASE_URL.includes('.invalid')` |
| **TEST-A05** | عدم خروج ترافیک به شبکه | `npx vitest run src/lib/sandboxIsolation.test.ts` | ماک fetch درخواست را به بیرون نفرستد | **BLOCKED (READY FOR MANUAL RUN)** | `spy.not.toHaveBeenCalled()` |
| **TEST-A06** | سلامت حالت عادی برنامه | `npx vitest run src/lib/sandboxIsolation.test.ts` | شناسه و دیتابیس اصلی دست‌نخورده باشند | **BLOCKED (READY FOR MANUAL RUN)** | ثبات مقادیر پروداکشن |

---

### دستور اجرای دستی توسط کاربر در کنسول PowerShell:
```powershell
cd c:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent
npx vitest run src/lib/sandboxIsolation.test.ts
```
