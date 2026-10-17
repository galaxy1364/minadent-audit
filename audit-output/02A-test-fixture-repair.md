# گزارش رفع خطای TS2353 در فایل تست (TS2353 Fix Report)
## ENA DENTAL AUDIT (MINADENT v1.236.72)
### فایل هدف: `artifacts/minadent/src/components/MobilePatientsDemo.test.tsx`

**تاریخ:** 2026-10-11  

---

## ۱. تحلیل و رفع خطای TS2353 (`surfaces`)

### پیام خطای کامپایلر:
```text
src/components/MobilePatientsDemo.test.tsx:60:7 - error TS2353: Object literal may only specify known properties, and 'surfaces' does not exist in type 'Treatment'.
```

### ریشه‌یابی و تطبیق قرارداد دامنه:
- در اینترفیس رسمی [Treatment (src/types/index.ts:L141-L175)](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/types/index.ts#L141-L175)، فیلد سطح دندان به صورت مفرد `tooth_surface: string | null` نام‌گذاری شده است (نه جمع `surfaces`).
- فیلد `surfaces: null` در آرایه `sampleTreatments` کامپوننت تست صرفاً یک ویژگی اضافی و ناموجود در تایپ بود.
- در کدهای تست و Assertionهای کامپوننت [MobilePatientsDemo.test.tsx:L100-L142](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/components/MobilePatientsDemo.test.tsx#L100-L142)، هیچ تستی روی فیلد `surfaces` یا سطح دندان وجود ندارد؛ تست‌ها صرفاً ارتباطات دکمه‌های ویرایش، غیرفعال‌سازی پرونده و فیلتر بیماران نیازمند پیگیری را بررسی می‌کنند.

### اصلاح انجام‌شده (خط ۵۸-۶۰):
خط `surfaces: null,` به طور کامل از نمونه شیء درمان حذف شد.

---

## ۲. راستی‌آزمایی تمام فیلدهای دیگر Fixture در برابر `Treatment`
تمام فیلدهای باقیمانده در `sampleTreatments` تک‌به‌تک با اینترفیس [Treatment](file:///c:/Users/mosta/Desktop/Minadent-Audit/Minadent-Audit/artifacts/minadent/src/types/index.ts#L141) تطبیق داده شدند:
- `id: string` ('t-1') — تطبیق دارد
- `clinic_id: string` ('clinic-1') — تطبیق دارد
- `patient_id: string` ('p-1') — تطبیق دارد
- `doctor_id: string | null` ('d-1') — تطبیق دارد
- `encounter_id: string` ('enc-1') — تطبیق دارد
- `procedure_name: string | null` ('جراحی دندان عقل') — تطبیق دارد
- `procedure_code: string | null` ('S-10') — تطبیق دارد
- `tooth_number: string | null` ('18') — تطبیق دارد
- `status: string` ('completed') — تطبیق دارد
- `base_price` (اختیاری در مدل/موجود در اینترفیس‌های محاسباتی مالی)
- `discount: number | null` (0) — تطبیق دارد
- `total_price: number | null` (5000000) — تطبیق دارد
- `insurance_share: number | null` (0) — تطبیق دارد
- `patient_share: number | null` (5000000) — تطبیق دارد
- `doctor_share: number | null` (0) — تطبیق دارد
- `treatment_date: string` ('2026-10-01') — تطبیق دارد
- `notes: string | null` (null) — تطبیق دارد
- `created_at: string` ('2026-10-01T00:00:00Z') — تطبیق دارد
- `updated_at: string` ('2026-10-01T00:00:00Z') — تطبیق دارد

هیچ فیلد ناسازگار یا غیرمجاز دیگری در شیء درمان وجود ندارد.
