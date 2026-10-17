# مقایسه کامل Diff فایل تست نسبت به وضعیت اولیه و تغییرات مرحله ۳
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### فایل هدف: `artifacts/minadent/src/components/MobilePatientsDemo.test.tsx`

این سند نشان‌دهنده تغییرات دقیق و خط‌به‌خط روی فایل تست نسبت به نسخه دست‌نخورده اولیه پروژه است:

```diff
--- a/artifacts/minadent/src/components/MobilePatientsDemo.test.tsx
+++ b/artifacts/minadent/src/components/MobilePatientsDemo.test.tsx
@@ -38,6 +38,8 @@ const makePatient = (overrides: Partial<Patient> & { id: string; first_name: st
   referral_source: null,
   created_at: '2026-01-01T00:00:00Z',
   updated_at: '2026-01-01T00:00:00Z',
+  sync_version: 1,
   ...overrides,
+  file_number_assigned_at: overrides.file_number_assigned_at ?? null,
 })

@@ -50,22 +52,29 @@ describe('MobilePatientsDemo — Unified Patient Hub Workflow', () => {
   const sampleTreatments: Treatment[] = [
     {
       id: 't-1',
+      encounter_id: 'enc-1',
       clinic_id: 'clinic-1',
       patient_id: 'p-1',
       doctor_id: 'd-1',
-      encounter_id: null,
-      procedure_id: null,
-      procedure_name: 'جراحی دندان عقل',
-      procedure_code: 'S-10',
-      tooth_number: 18,
-      surfaces: null,
-      status: 'completed',
-      base_price: 5_000_000,
+      tooth_number: '18',
+      tooth_surface: null,
+      procedure_code: 'S-10',
+      procedure_name: 'جراحی دندان عقل',
+      description: null,
+      quantity: 1,
+      unit_price: 5_000_000,
       discount: 0,
       total_price: 5_000_000,
-      insurance_share: 0,
-      patient_share: 5_000_000,
-      doctor_share: 0,
-      treatment_date: '2026-10-01',
+      lab_id: null,
+      lab_cost: null,
+      status: 'completed',
       notes: null,
       created_at: '2026-10-01T00:00:00Z',
       updated_at: '2026-10-01T00:00:00Z',
+      sync_version: 1,
+      procedure_category: null,
+      doctor_share: 0,
+      doctor_share_calculated: false,
+      insurance_share: 0,
+      patient_share: 5_000_000,
     },
   ]
```

---

## بررسی جامع تطبیق قرارداد `Treatment`

### ۱. فیلدهای نامعتبر حذف‌شده (Excess Properties)
- `procedure_id: null` (در اینترفیس `Treatment` وجود ندارد)
- `surfaces: null` (در اینترفیس وجود ندارد؛ فیلد رسمی `tooth_surface` است)
- `base_price: 5_000_000` (در اینترفیس وجود ندارد؛ فیلد رسمی قیمت واحد `unit_price` است)
- `treatment_date: '2026-10-01'` (در اینترفیس وجود ندارد؛ تاریخ‌ها با `created_at`/`updated_at` ردیابی می‌شوند)

### ۲. فیلدهای اصلاح‌شده از نظر نوع داده (Type Mismatch)
- `encounter_id`: از `null` به رشته معتبر `'enc-1'` تغییر یافت (`string`).
- `tooth_number`: از عدد ۱۸ به رشته معتبر `'18'` تغییر یافت (`string | null`).

### ۳. فیلدهای الزامی اینترفیس افزوده شده (Missing Required Properties)
- `tooth_surface: null` (`string | null`)
- `description: null` (`string | null`)
- `quantity: 1` (`number | null`)
- `unit_price: 5_000_000` (`number | null`)
- `lab_id: null` (`string | null`)
- `lab_cost: null` (`number | null`)
- `sync_version: 1` (`number`)
- `procedure_category: null` (`string | null`)
- `doctor_share_calculated: false` (`boolean | null`)

---

## وضعیت Assertionها و فایل‌های دیگر
- **وضعیت Assertionها:** هر ۳ تست اصلی کاملاً دست‌نخورده و با همان شرایط قبلی حفظ شده‌اند.
- **سایر فایل‌های پروژه:** هیچ فایل عملیاتی، فایل تست دیگر یا فایلی از ۲۷ فایل دست‌نخورده Git تغییر نکرده است.
- **نسخه پشتیبان:** نسخه وضعیت قبل در [backup-MobilePatientsDemo-pass3.test.tsx](file:///c:/Users/mosta/Desktop/Minadent-Audit/audit-output/backup-MobilePatientsDemo-pass3.test.tsx) ذخیره گردید.
