import { validateDoctorWorkPeriod, type DoctorWorkPeriod } from './doctorWorkPeriod'

/**
 * doctorSettlementLedger.ts — دفتر مستقل تسویهٔ ماهانهٔ مدیر با پزشک
 *
 * طبق قواعد الزام‌آور docs/CLINIC-RULES.md:
 * 1. تسویهٔ پزشک در دفتر مستقل ثبت می‌شود؛ نه دریافت بیمار است و نه از کارکرد کسب‌شده کم می‌کند،
 *    بلکه فقط ماندهٔ پرداخت‌نشدهٔ پزشک (unpaidBalance) را کاهش می‌دهد.
 * 2. جلوگیری از پرداخت تکراری (Duplicate Payout Prevention) با بررسی ماندهٔ پرداخت‌نشده و کلید یکتای دوره.
 * 3. بستن دورهٔ ماهانه (Period Closing) که ثبت پرداخت عادی را قفل می‌کند.
 * 4. اصلاح دورهٔ بسته (Closed-Period Adjustment) فقط با سند اصلاحی مستقل و ذکر علت صریح مجاز است.
 */

export type DoctorSettlementEntryType = 'payout' | 'adjustment'

export interface DoctorSettlementEntry {
  id: string
  clinic_id: string
  doctor_id: string
  period_start: string
  period_end: string
  entry_type: DoctorSettlementEntryType
  amount: number
  payment_date: string
  payment_method?: string | null
  reference?: string | null
  description?: string | null
  status: 'completed' | 'cancelled'
  idempotency_key?: string | null
  created_by?: string | null
  created_at?: string
}

export interface DoctorPeriodCloseRecord {
  id: string
  clinic_id: string
  doctor_id: string
  period_start: string
  period_end: string
  closed_at: string
  closed_by: string | null
  locked_earned_share: number
  locked_paid_amount: number
  notes?: string | null
}

export interface DoctorSettlementSummary {
  doctorId: string
  period: DoctorWorkPeriod
  /** کارکرد قطعی کسب‌شده از درمان‌های تکمیل‌شده (هرگز با پرداخت مدیر کم نمی‌شود) */
  earnedShare: number
  /** مجموع پرداخت‌های قطعی مدیر به پزشک در این دوره */
  payoutTotal: number
  /** مجموع اسناد اصلاحی ثبت‌شده برای این دوره */
  adjustmentTotal: number
  /** کل مبلغ تسویه‌شده (payoutTotal + adjustmentTotal) */
  paidAmount: number
  /** ماندهٔ قابل پرداخت به پزشک (earnedShare - paidAmount) */
  unpaidBalance: number
  isFullySettled: boolean
  isPeriodClosed: boolean
  closedRecord: DoctorPeriodCloseRecord | null
}

export function buildSettlementIdempotencyKey(
  doctorId: string,
  period: DoctorWorkPeriod,
  amount: number
): string {
  return `${doctorId}:${period.start}:${period.end}:${Math.round(amount)}`
}

export function buildDoctorSettlementSummary(params: {
  doctorId: string
  period: DoctorWorkPeriod
  earnedShare: number
  entries: DoctorSettlementEntry[]
  closedPeriods?: DoctorPeriodCloseRecord[]
}): DoctorSettlementSummary {
  const { doctorId, period, earnedShare, entries, closedPeriods = [] } = params
  validateDoctorWorkPeriod(period)

  const matchingEntries = entries.filter(
    (e) =>
      e.doctor_id === doctorId &&
      e.period_start === period.start &&
      e.period_end === period.end &&
      e.status === 'completed'
  )

  const payoutTotal = matchingEntries
    .filter((e) => e.entry_type === 'payout')
    .reduce((sum, e) => sum + (Number.isFinite(e.amount) ? e.amount : 0), 0)

  const adjustmentTotal = matchingEntries
    .filter((e) => e.entry_type === 'adjustment')
    .reduce((sum, e) => sum + (Number.isFinite(e.amount) ? e.amount : 0), 0)

  const paidAmount = payoutTotal + adjustmentTotal
  const unpaidBalance = earnedShare - paidAmount

  const closedRecord =
    closedPeriods.find(
      (c) =>
        c.doctor_id === doctorId &&
        c.period_start === period.start &&
        c.period_end === period.end
    ) ?? null

  return {
    doctorId,
    period,
    earnedShare,
    payoutTotal,
    adjustmentTotal,
    paidAmount,
    unpaidBalance,
    isFullySettled: earnedShare > 0 && unpaidBalance <= 0,
    isPeriodClosed: closedRecord !== null,
    closedRecord,
  }
}

/** MD-DOC-SETTLE-OVERLAP-014: دو بازهٔ تاریخ ISO (شامل دو سر) هم‌پوشانی دارند؟ */
export function settlementPeriodsOverlap(a: DoctorWorkPeriod, b: DoctorWorkPeriod): boolean {
  return a.start <= b.end && b.start <= a.end
}

function samePeriod(a: DoctorWorkPeriod, b: DoctorWorkPeriod): boolean {
  return a.start === b.start && a.end === b.end
}

/**
 * MD-DOC-SETTLE-OVERLAP-014: پرداخت یا بستن دوره‌ای که با بازهٔ دیگرِ همان پزشک
 * هم‌پوشانی دارد (مثلاً ۱ تا ۱۵ پرداخت شده و حالا ۱ تا ۳۰ انتخاب شده) باعث
 * شمارش دوبارهٔ کارکرد و پرداخت تکراری می‌شد، چون خلاصه فقط بازهٔ دقیقاً یکسان را می‌دید.
 */
export function findOverlappingSettlementConflict(params: {
  doctorId: string
  period: DoctorWorkPeriod
  existingEntries: DoctorSettlementEntry[]
  closedPeriods?: DoctorPeriodCloseRecord[]
}): string | null {
  const { doctorId, period, existingEntries, closedPeriods = [] } = params
  const closed = closedPeriods.find(
    (c) =>
      c.doctor_id === doctorId &&
      settlementPeriodsOverlap(period, { start: c.period_start, end: c.period_end }) &&
      !samePeriod(period, { start: c.period_start, end: c.period_end })
  )
  if (closed) {
    return `این بازه با دورهٔ بسته‌شدهٔ ${closed.period_start} تا ${closed.period_end} هم‌پوشانی دارد؛ پرداخت عادی مجاز نیست و فقط سند اصلاحی همان دوره قابل ثبت است (MD-DOC-SETTLE-OVERLAP-014).`
  }
  const paid = existingEntries.find(
    (e) =>
      e.doctor_id === doctorId &&
      e.status === 'completed' &&
      settlementPeriodsOverlap(period, { start: e.period_start, end: e.period_end }) &&
      !samePeriod(period, { start: e.period_start, end: e.period_end })
  )
  if (paid) {
    return `برای بازهٔ هم‌پوشان ${paid.period_start} تا ${paid.period_end} قبلاً تسویه ثبت شده است؛ برای جلوگیری از پرداخت تکراری همان بازه را انتخاب کنید یا بازهٔ بعدی را از روز پس از آن شروع کنید (MD-DOC-SETTLE-OVERLAP-014).`
  }
  return null
}

export function validateDoctorPayout(params: {
  summary: DoctorSettlementSummary
  amount: number
  idempotencyKey?: string | null
  existingEntries: DoctorSettlementEntry[]
  closedPeriods?: DoctorPeriodCloseRecord[]
}): { valid: boolean; error?: string } {
  const { summary, amount, idempotencyKey, existingEntries, closedPeriods } = params

  if (summary.isPeriodClosed) {
    return {
      valid: false,
      error: 'این دورهٔ مالی بسته شده است؛ ثبت پرداخت عادی مجاز نیست و هرگونه تغییر نیازمند سند اصلاحی دورهٔ بسته است.',
    }
  }

  const overlap = findOverlappingSettlementConflict({
    doctorId: summary.doctorId,
    period: summary.period,
    existingEntries,
    closedPeriods,
  })
  if (overlap) return { valid: false, error: overlap }

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      valid: false,
      error: 'مبلغ تسویهٔ پزشک باید عددی بزرگ‌تر از صفر باشد.',
    }
  }

  if (idempotencyKey) {
    const duplicateKey = existingEntries.some(
      (e) => e.status === 'completed' && e.idempotency_key === idempotencyKey
    )
    if (duplicateKey) {
      return {
        valid: false,
        error: 'این پرداخت قبلاً ثبت شده است (جلوگیری از تسویهٔ تکراری).',
      }
    }
  }

  if (summary.unpaidBalance <= 0) {
    return {
      valid: false,
      error: 'سهم این پزشک در بازهٔ انتخاب‌شده قبلاً به طور کامل تسویه شده است (جلوگیری از پرداخت تکراری).',
    }
  }

  if (Math.round(amount) > Math.round(summary.unpaidBalance)) {
    return {
      valid: false,
      error: 'مبلغ پرداختی از ماندهٔ تسویه‌نشدهٔ پزشک در این دوره بیشتر است.',
    }
  }

  return { valid: true }
}

export function validatePeriodClose(params: {
  summary: DoctorSettlementSummary
  closedBy?: string | null
  existingEntries?: DoctorSettlementEntry[]
  closedPeriods?: DoctorPeriodCloseRecord[]
}): { valid: boolean; error?: string } {
  const { summary, closedBy, existingEntries = [], closedPeriods = [] } = params
  if (summary.isPeriodClosed) {
    return {
      valid: false,
      error: 'این دورهٔ ماهانه قبلاً بسته شده است.',
    }
  }
  if (!closedBy || !closedBy.trim()) {
    return {
      valid: false,
      error: 'شناسهٔ مدیر/مالک بستن دوره الزامی است.',
    }
  }
  // MD-DOC-SETTLE-STRAND-010: بستن دوره با ماندهٔ پرداخت‌نشده، پرداخت عادی باقی‌مانده را
  // قفل می‌کرد و طلب پزشک فقط با سند اصلاحی قابل پرداخت می‌ماند (طلب بلاتکلیف).
  if (Math.round(summary.unpaidBalance) > 0) {
    return {
      valid: false,
      error: `پیش از بستن دوره، ماندهٔ طلب پزشک (${Math.round(summary.unpaidBalance).toLocaleString('fa-IR')} تومان) باید تسویه شود؛ در غیر این صورت این مبلغ پس از قفل دوره بلاتکلیف می‌ماند (MD-DOC-SETTLE-STRAND-010).`,
    }
  }
  if (Math.round(summary.unpaidBalance) < 0) {
    return {
      valid: false,
      error: `پرداخت این دوره ${Math.round(-summary.unpaidBalance).toLocaleString('fa-IR')} تومان بیش از کارکرد قطعی است؛ پیش از بستن، اختلاف را با سند اصلاحی مستند کنید (MD-DOC-SETTLE-STRAND-010).`,
    }
  }
  const overlap = findOverlappingSettlementConflict({
    doctorId: summary.doctorId,
    period: summary.period,
    existingEntries,
    closedPeriods,
  })
  if (overlap) return { valid: false, error: overlap }
  return { valid: true }
}

export function validateClosedPeriodAdjustment(params: {
  summary: DoctorSettlementSummary
  deltaAmount: number
  reason: string
}): { valid: boolean; error?: string } {
  const { summary, deltaAmount, reason } = params
  if (!summary.isPeriodClosed) {
    return {
      valid: false,
      error: 'سند اصلاحی دورهٔ بسته فقط برای دوره‌هایی که قبلاً بسته شده‌اند کاربرد دارد.',
    }
  }
  if (!Number.isFinite(deltaAmount) || deltaAmount === 0) {
    return {
      valid: false,
      error: 'مبلغ سند اصلاحی باید غیرصفر و معتبر باشد.',
    }
  }
  if (!reason || reason.trim().length < 10) {
    return {
      valid: false,
      error: 'برای ثبت سند اصلاحی روی دورهٔ بسته‌شده، درج علت دقیق و مستند (حداقل ۱۰ کاراکتر) الزامی است.',
    }
  }
  return { valid: true }
}
