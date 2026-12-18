import { setToothInPaymentNotes } from './paymentAttribution'
import { toEnglishDigits } from './persianDate'
import { toothFullLabel, toothLabel, toothQuadrantOf } from './toothLabel'
import type { ImplantCase, LabOrder, Treatment } from '../types'

/** Explicit tooth tag value when a payment covers full-arch / consultation rather than a single tooth. */
export const GENERAL_TOOTH_VALUE = 'عمومی'

export type CanonicalUiPaymentMethod = 'pos' | 'card_to_card' | 'cash' | 'cheque' | 'cheque_endorsement' | 'insurance'
export type CanonicalDbPaymentMethod = 'card' | 'transfer' | 'cash' | 'cheque' | 'cheque_endorsement' | 'insurance'

export interface PaymentCalculationPreview {
  totalCost: number
  alreadyPaid: number
  currentBalance: number
  discountPercent: number
  discountAmount: number
  netPayable: number
  enteredAmount: number
  remainingAfterPayment: number
  statusAfterPayment: 'debt' | 'settled' | 'credit'
}

/**
 * Normalizes Persian/Arabic/English monetary input strings into a safe non-negative integer.
 */
export function parseMoneyInput(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) return 0
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0
  }
  const normalized = toEnglishDigits(String(raw)).trim()
  if (!normalized || normalized.startsWith('-')) return 0
  const numeric = Number(normalized.replace(/[^0-9.]/g, ''))
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : 0
}

export function normalizePaymentMethodToDb(method: string | null | undefined): CanonicalDbPaymentMethod {
  switch (method) {
    case 'pos':
    case 'card':
      return 'card'
    case 'card_to_card':
    case 'transfer':
      return 'transfer'
    case 'cash':
      return 'cash'
    case 'cheque':
      return 'cheque'
    case 'cheque_endorsement':
      return 'cheque_endorsement'
    case 'insurance':
      return 'insurance'
    default:
      return 'card'
  }
}

export function normalizePaymentMethodFromDb(method: string | null | undefined): CanonicalUiPaymentMethod {
  switch (method) {
    case 'card':
    case 'pos':
      return 'pos'
    case 'transfer':
    case 'card_to_card':
      return 'card_to_card'
    case 'cash':
      return 'cash'
    case 'cheque':
      return 'cheque'
    case 'cheque_endorsement':
      return 'cheque_endorsement'
    case 'insurance':
      return 'insurance'
    default:
      return 'pos'
  }
}

/**
 * Single integer-safe calculation engine for payment balance previews across all modules.
 */
export function computePaymentPreview(params: {
  totalCost: number
  alreadyPaid: number
  enteredAmount: number
  discountPercent?: number
}): PaymentCalculationPreview {
  const safeMoney = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0)
  const totalCost = safeMoney(params.totalCost)
  const alreadyPaid = safeMoney(params.alreadyPaid)
  const currentBalance = totalCost - alreadyPaid
  const rawDiscount = Number(params.discountPercent) || 0
  const discountPercent = Number.isFinite(rawDiscount) ? Math.min(100, Math.max(0, rawDiscount)) : 0
  const positiveDebt = Math.max(0, currentBalance)
  const discountAmount = discountPercent > 0 ? Math.round((positiveDebt * discountPercent) / 100) : 0
  const netPayable = Math.max(0, positiveDebt - discountAmount)
  const enteredAmount = safeMoney(params.enteredAmount)
  const remainingAfterPayment = currentBalance - discountAmount - enteredAmount
  const statusAfterPayment: 'debt' | 'settled' | 'credit' =
    remainingAfterPayment > 0 ? 'debt' : remainingAfterPayment < 0 ? 'credit' : 'settled'

  return {
    totalCost,
    alreadyPaid,
    currentBalance,
    discountPercent,
    discountAmount,
    netPayable,
    enteredAmount,
    remainingAfterPayment,
    statusAfterPayment,
  }
}

/**
 * Renders stored FDI tooth numbers in full Palmer notation (or explicit full-arch label).
 */
export function formatToothForPaymentDisplay(toothNumber: string | null | undefined): string {
  const trimmed = String(toothNumber ?? '').trim()
  if (!trimmed) return ''
  const normalized = toEnglishDigits(trimmed)
  if (
    normalized === GENERAL_TOOTH_VALUE ||
    normalized === 'عمومی / کل فک' ||
    normalized.toLowerCase() === 'general'
  ) {
    return 'کل فک (عمومی)'
  }
  if (toothQuadrantOf(normalized)) {
    return toothFullLabel(normalized)
  }
  return toothLabel(normalized)
}

export interface CanonicalPaymentValidationInput {
  patient_id?: string | null
  doctor_id?: string | null
  tooth_number?: string | null
  payment_date?: string | null
  amount?: number | string | null
  payment_method?: string | null
  /** Whether this payment is tied to a recorded doctor performance (treatment/implant/lab). */
  hasLinkedPerformance?: boolean
  /** True only for owner/manager allowed to record deposits, prepayments, or overpayments. */
  allowUnlinkedOverride?: boolean
  /** Optional remaining payable balance of the linked performance item. */
  linkedPerformanceRemaining?: number | null
}

export type CanonicalPaymentValidationResult =
  | { ok: true; normalizedAmount: number; normalizedTooth: string }
  | { ok: false; error: string }

/**
 * Single canonical payment rule enforced across EVERY entry point in Minadent
 * (Patients quick action, PatientDetail, Billing wizard, POS quick payment).
 *
 * No payment may be recorded without:
 *  - Patient
 *  - Treating Doctor
 *  - Tooth number (or explicit 'عمومی' for full-arch/consultation)
 *  - Payment date
 *  - Positive amount
 *  - Payment method
 */
export function validateCanonicalPayment(input: CanonicalPaymentValidationInput): CanonicalPaymentValidationResult {
  if (!input.patient_id?.trim()) {
    return { ok: false, error: 'انتخاب بیمار الزامی است' }
  }
  const normalizedStr = typeof input.amount === 'string' ? toEnglishDigits(input.amount).trim() : ''
  const rawAmount =
    typeof input.amount === 'number'
      ? input.amount
      : normalizedStr.startsWith('-')
        ? -1
        : Number(normalizedStr.replace(/[^0-9.]/g, ''))
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    return { ok: false, error: 'مبلغ پرداختی باید بیشتر از صفر باشد' }
  }
  if (!input.doctor_id?.trim()) {
    return { ok: false, error: 'انتخاب پزشک معالج برای ثبت پرداخت الزامی است' }
  }
  const cleanTooth = toEnglishDigits(input.tooth_number || '').trim()
  if (!cleanTooth) {
    return { ok: false, error: 'ثبت شماره دندان (یا انتخاب گزینه «عمومی / کل فک») الزامی است' }
  }
  if (!input.payment_date?.trim()) {
    return { ok: false, error: 'ثبت تاریخ پرداخت الزامی است' }
  }
  if (!input.payment_method?.trim()) {
    return { ok: false, error: 'انتخاب روش پرداخت الزامی است' }
  }
  const roundedAmount = Math.round(rawAmount)
  if (input.hasLinkedPerformance === false && !input.allowUnlinkedOverride) {
    return {
      ok: false,
      error:
        'برای ثبت پرداخت باید ابتدا عملکرد پزشک (درمان، ایمپلنت یا لابراتوار) انتخاب شود. ثبت مبلغ بدون عملکرد (بیعانه یا پیش‌پرداخت) فقط توسط مدیر مجاز است.',
    }
  }
  if (
    input.hasLinkedPerformance &&
    input.linkedPerformanceRemaining != null &&
    Number.isFinite(input.linkedPerformanceRemaining) &&
    roundedAmount > input.linkedPerformanceRemaining &&
    !input.allowUnlinkedOverride
  ) {
    return {
      ok: false,
      error:
        'مبلغ واردشده بیشتر از مانده این عملکرد پزشک است. ثبت مبلغ اضافه یا پیش‌پرداخت فقط توسط مدیر مجاز است.',
    }
  }
  return { ok: true, normalizedAmount: roundedAmount, normalizedTooth: cleanTooth }
}

export function buildCanonicalPaymentNotes(notes: string | null | undefined, toothNumber: string): string | null {
  const result = setToothInPaymentNotes(notes, toothNumber)
  return result || null
}

export interface PatientClinicalContextSuggestion {
  treatment_id: string
  implant_case_id: string
  doctor_id: string
  tooth_number: string
  noteHint: string
  sourceLabel: string
}

/**
 * Automatically derives the best pre-filled doctor, tooth number, and linked
 * treatment / implant / lab context for a patient so staff NEVER have to re-type
 * a tooth number or doctor that was already recorded in Treatments, Lab, or Implants.
 */
export function deriveBestPaymentContext(params: {
  patientId: string
  treatments?: Treatment[]
  implantCases?: ImplantCase[]
  labOrders?: LabOrder[]
  primaryDoctorId?: string | null
  fallbackDoctorId?: string | null
}): PatientClinicalContextSuggestion {
  const {
    patientId,
    treatments = [],
    implantCases = [],
    labOrders = [],
    primaryDoctorId,
    fallbackDoctorId,
  } = params

  type Candidate = {
    sortDate: string
    priority: number
    treatment_id: string
    implant_case_id: string
    doctor_id: string
    tooth_number: string
    noteHint: string
    sourceLabel: string
  }

  const candidates: Candidate[] = []

  for (const t of treatments) {
    if (t.patient_id !== patientId || t.status === 'cancelled') continue
    candidates.push({
      sortDate: String(t.completed_at || t.created_at || ''),
      priority: t.tooth_number ? 3 : 2,
      treatment_id: t.id,
      implant_case_id: '',
      doctor_id: t.doctor_id || '',
      tooth_number: t.tooth_number || '',
      noteHint: t.procedure_name ? `بابت ${t.procedure_name}` : '',
      sourceLabel: t.procedure_name || 'درمان',
    })
  }

  for (const c of implantCases) {
    if (c.patient_id !== patientId || c.is_active === false || (c as ImplantCase & { status?: string | null }).status === 'cancelled') continue
    candidates.push({
      sortDate: String(c.surgery_date || c.created_at || ''),
      priority: c.tooth_number ? 3 : 2,
      treatment_id: '',
      implant_case_id: c.id,
      doctor_id: c.doctor_id || c.prosthesis_doctor_id || '',
      tooth_number: c.tooth_number || '',
      noteHint: `بابت ایمپلنت ${c.brand || ''}`.trim(),
      sourceLabel: `ایمپلنت ${c.brand || ''}`.trim(),
    })
  }

  for (const o of labOrders) {
    if (o.patient_id !== patientId || o.status === 'cancelled') continue
    candidates.push({
      sortDate: String(o.created_at || ''),
      priority: o.tooth_number ? 2 : 1,
      treatment_id: '',
      implant_case_id: '',
      doctor_id: o.doctor_id || '',
      tooth_number: o.tooth_number || '',
      noteHint: `بابت لابراتوار: ${o.work_type || 'سفارش'}`,
      sourceLabel: `لابراتوار: ${o.work_type || 'سفارش'}`,
    })
  }

  // Sort newest first; prefer records that actually carry a tooth number
  candidates.sort((a, b) => {
    const dCmp = b.sortDate.localeCompare(a.sortDate)
    if (dCmp !== 0) return dCmp
    return b.priority - a.priority
  })

  const best = candidates[0]
  const firstWithTooth = candidates.find((c) => Boolean(c.tooth_number))
  const firstWithDoctor = candidates.find((c) => Boolean(c.doctor_id))

  return {
    treatment_id: best?.treatment_id || '',
    implant_case_id: best?.implant_case_id || '',
    doctor_id: best?.doctor_id || firstWithDoctor?.doctor_id || primaryDoctorId || fallbackDoctorId || '',
    tooth_number: best?.tooth_number || firstWithTooth?.tooth_number || '',
    noteHint: best?.noteHint || '',
    sourceLabel: best?.sourceLabel || '',
  }
}
