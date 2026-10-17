# تاییدیه رسمی ذخیره‌سازی و اثبات دیسک (Disk-Verified Proof — Stage 3)
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### فایل هدف: `artifacts/minadent/src/components/MobilePatientsDemo.test.tsx`

**تاریخ:** 2026-10-11  
**وضعیت خوانش مستقیم از دیسک:** تمام ویژگی‌های شیء `sampleTreatments` به طور کامل و یک‌جا با قرارداد کانونیکال `Treatment` تطبیق داده شده و بازخوانی مجدد از دیسک صحت ۱۰۰٪ آن را اثبات کرد.

---

## ۱. شاهد بازخوانی مستقیم دیسک: فیچر `sampleTreatments` (خطوط ۵۰ تا ۷۹)

```typescript
  const sampleTreatments: Treatment[] = [
    {
      id: 't-1',
      encounter_id: 'enc-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-1',
      doctor_id: 'd-1',
      tooth_number: '18',
      tooth_surface: null,
      procedure_code: 'S-10',
      procedure_name: 'جراحی دندان عقل',
      description: null,
      quantity: 1,
      unit_price: 5_000_000,
      discount: 0,
      total_price: 5_000_000,
      lab_id: null,
      lab_cost: null,
      status: 'completed',
      notes: null,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
      sync_version: 1,
      procedure_category: null,
      doctor_share: 0,
      doctor_share_calculated: false,
      insurance_share: 0,
      patient_share: 5_000_000,
    },
  ]
```

---

## ۲. جدول مقایسه کامل قرارداد `Treatment` در `types/index.ts` با فیلدهای شیء دیسک

| نام فیلد در اینترفیس `Treatment` | نوع داده در اینترفیس | مقدار ثبت‌شده در دیسک | وضعیت تطابق |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `'t-1'` | ✅ Valid |
| `encounter_id` | `string` | `'enc-1'` | ✅ Valid (string non-null) |
| `clinic_id` | `string` | `'clinic-1'` | ✅ Valid |
| `patient_id` | `string` | `'p-1'` | ✅ Valid |
| `doctor_id` | `string \| null` | `'d-1'` | ✅ Valid |
| `tooth_number` | `string \| null` | `'18'` | ✅ Valid (string) |
| `tooth_surface` | `string \| null` | `null` | ✅ Valid (Mandatory Added) |
| `procedure_code` | `string \| null` | `'S-10'` | ✅ Valid |
| `procedure_name` | `string \| null` | `'جراحی دندان عقل'` | ✅ Valid |
| `description` | `string \| null` | `null` | ✅ Valid (Mandatory Added) |
| `quantity` | `number \| null` | `1` | ✅ Valid (Mandatory Added) |
| `unit_price` | `number \| null` | `5_000_000` | ✅ Valid (Mandatory Added) |
| `discount` | `number \| null` | `0` | ✅ Valid |
| `total_price` | `number \| null` | `5_000_000` | ✅ Valid |
| `lab_id` | `string \| null` | `null` | ✅ Valid (Mandatory Added) |
| `lab_cost` | `number \| null` | `null` | ✅ Valid (Mandatory Added) |
| `status` | `string` | `'completed'` | ✅ Valid |
| `notes` | `string \| null` | `null` | ✅ Valid |
| `created_at` | `string` | `'2026-10-01T00:00:00Z'` | ✅ Valid |
| `updated_at` | `string` | `'2026-10-01T00:00:00Z'` | ✅ Valid |
| `sync_version` | `number` | `1` | ✅ Valid (Mandatory Added) |
| `procedure_category` | `string \| null` | `null` | ✅ Valid (Mandatory Added) |
| `doctor_share` | `number \| null` | `0` | ✅ Valid |
| `doctor_share_calculated`| `boolean \| null` | `false` | ✅ Valid (Mandatory Added) |
| `insurance_share` | `number \| null` (اختیاری) | `0` | ✅ Valid |
| `patient_share` | `number \| null` (اختیاری) | `5_000_000` | ✅ Valid |

---

## ۳. فیلدهای غیراستاندارد که به طور کامل از دیسک ریشه‌کن شدند:
1. `procedure_id`
2. `surfaces`
3. `base_price`
4. `treatment_date`
