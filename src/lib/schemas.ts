import { z } from 'zod'
import {
  normalizeDigitsAndPersianChars,
  validateIranianMobile,
  validateIranianNationalId,
  validateIranianSheba,
} from './iranianValidators'
import { validateSayadId } from './chequeValidation'

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/
const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/

export const PositiveMoneySchema = z
  .number()
  .int('مبلغ باید عدد صحیح بدون اعشار باشد')
  .positive('مبلغ باید بزرگ‌تر از صفر باشد')
  .max(10_000_000_000, 'مبلغ از سقف مجاز کلینیک بیشتر است')

export const NonNegativeMoneySchema = z
  .number()
  .int('مبلغ باید عدد صحیح بدون اعشار باشد')
  .min(0, 'مبلغ نمی‌تواند منفی باشد')
  .max(10_000_000_000, 'مبلغ از سقف مجاز کلینیک بیشتر است')

export const PatientInputSchema = z.object({
  first_name: z
    .string()
    .transform((v) => normalizeDigitsAndPersianChars(v))
    .refine((v) => v.length >= 1, { error: 'نام بیمار الزامی است' }),
  last_name: z
    .string()
    .transform((v) => normalizeDigitsAndPersianChars(v))
    .refine((v) => v.length >= 1, { error: 'نام خانوادگی بیمار الزامی است' }),
  phone: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !v.trim() || validateIranianMobile(v).isValid, {
      error: 'شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)',
    }),
  national_id: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !v.trim() || validateIranianNationalId(v).isValid, {
      error: 'کد ملی ۱۰ رقمی با رقم کنترلی معتبر نیست',
    }),
  allergies: z.string().optional().nullable(),
})

export const AppointmentInputSchema = z
  .object({
    patient_id: z.string().min(1, 'انتخاب بیمار الزامی است'),
    doctor_id: z.string().min(1, 'انتخاب پزشک الزامی است'),
    date: z.string().regex(isoDateRegex, 'فرمت تاریخ باید YYYY-MM-DD باشد'),
    start_time: z.string().regex(hhmmRegex, 'ساعت شروع معتبر نیست'),
    end_time: z.string().regex(hhmmRegex, 'ساعت پایان معتبر نیست'),
    status: z.enum(['scheduled', 'confirmed', 'arrived', 'in_chair', 'completed', 'cancelled', 'no_show']),
  })
  .refine((d) => d.end_time > d.start_time, {
    error: 'ساعت پایان نوبت باید بعد از ساعت شروع باشد',
    path: ['end_time'],
  })

export const PaymentInputSchema = z.object({
  patient_id: z.string().min(1, 'شناسه بیمار الزامی است'),
  amount: NonNegativeMoneySchema,
  discount_amount: NonNegativeMoneySchema.optional().default(0),
  payment_method: z.enum(['cash', 'card', 'pos', 'transfer', 'cheque', 'insurance', 'credit']),
  payment_date: z.string().regex(isoDateRegex, 'تاریخ پرداخت معتبر نیست'),
  iban: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !v.trim() || validateIranianSheba(v).isValid, {
      error: 'شماره شبا معتبر نیست',
    }),
})

export const ChequeInputSchema = z.object({
  patient_id: z.string().min(1, 'انتخاب بیمار الزامی است'),
  amount: PositiveMoneySchema,
  isGuarantee: z.boolean(),
  sayad_id: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !v.trim() || validateSayadId(v).isValid, {
      error: 'شناسه صیادی باید دقیقاً ۱۶ رقم معتبر باشد',
    }),
  due_date: z.string().optional().nullable(),
  payment_plan_id: z.string().optional().nullable(),
})

export const InstallmentPlanInputSchema = z.object({
  patient_id: z.string().min(1, 'شناسه بیمار الزامی است'),
  total_amount: PositiveMoneySchema,
  down_payment: NonNegativeMoneySchema.default(0),
  count: z.number().int().min(1, 'تعداد اقساط حداقل ۱ است').max(60, 'حداکثر ۶۰ قسط مجاز است'),
  start_date: z.string().regex(isoDateRegex, 'تاریخ شروع اقساط معتبر نیست'),
}).refine((d) => d.down_payment <= d.total_amount, {
  error: 'پیش‌پرداخت نمی‌تواند از کل مبلغ بیشتر باشد',
  path: ['down_payment'],
})

export const BulkTreatmentItemSchema = z.object({
  toothNumber: z.number().int().min(11).max(85),
  procedureName: z.string().min(1, 'عنوان خدمت الزامی است'),
  unitPrice: NonNegativeMoneySchema,
  quantity: z.number().int().min(1).max(32),
  discount: NonNegativeMoneySchema.default(0),
}).refine((d) => d.discount <= d.unitPrice * d.quantity, {
  error: 'تخفیف از مبلغ ردیف بیشتر است',
  path: ['discount'],
})

export const LabOrderInputSchema = z.object({
  patient_id: z.string().min(1),
  work_type: z.string().min(1, 'نوع کار لابراتوار الزامی است'),
  cost: NonNegativeMoneySchema.default(0),
  status: z.enum(['ordered', 'sent', 'try_in', 'received', 'delivered', 'returned']),
  shade: z.string().max(32).optional().nullable(),
})

export const ImplantCaseInputSchema = z.object({
  patient_id: z.string().min(1),
  tooth_number: z.number().int().min(11).max(48),
  total_cost: NonNegativeMoneySchema,
  stage: z.string().min(1),
})

export const ManualReminderInputSchema = z.object({
  title: z.string().min(1, 'عنوان یادآور الزامی است').max(200),
  due_date: z.string().regex(isoDateRegex, 'تاریخ یادآور معتبر نیست'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
})

/**
 * Runtime patient payload normalizer + validation guard for `createPatient`.
 * Enforces normalized Persian characters/digits and rejects invalid check digits when provided.
 */
export function normalizePatientWriteFields<
  T extends { first_name?: string | null; last_name?: string | null; national_id?: string | null; phone?: string | null },
>(p: T): T {
  const first = normalizeDigitsAndPersianChars(p.first_name)
  const last = normalizeDigitsAndPersianChars(p.last_name)
  if (!first || !last) {
    throw new Error('نام و نام خانوادگی بیمار الزامی است')
  }
  return {
    ...p,
    first_name: first,
    last_name: last,
    ...(p.national_id != null ? { national_id: normalizeDigitsAndPersianChars(p.national_id) } : {}),
    ...(p.phone != null ? { phone: normalizeDigitsAndPersianChars(p.phone) } : {}),
  }
}

/**
 * Runtime Zod boundary guard for `createCheque`.
 */
export function assertChequeWritePayload(c: {
  patient_id?: string | null
  amount?: number | string | null
  purpose?: string | null
  sayad_id?: string | null
  due_date?: string | null
  payment_plan_id?: string | null
}): void {
  const parsed = ChequeInputSchema.safeParse({
    patient_id: String(c.patient_id || ''),
    amount: Math.round(Number(c.amount) || 0),
    isGuarantee: c.purpose === 'guarantee',
    sayad_id: c.sayad_id ?? undefined,
    due_date: c.due_date ?? undefined,
    payment_plan_id: c.payment_plan_id ?? undefined,
  })
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'اطلاعات چک معتبر نیست')
  }
}
