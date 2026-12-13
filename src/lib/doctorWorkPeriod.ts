import { clinicLocalDate } from './clinicDate'
import { isValidISODate } from './dateSanitise'
import { getJalaliMonthYear, jalaliMonthLength, jalaliToGregorian } from './persianDate'

export interface DoctorWorkPeriod {
  start: string
  end: string
}

export function currentDoctorWorkMonth(today = clinicLocalDate()): DoctorWorkPeriod {
  if (!isValidISODate(today)) throw new Error('تاریخ گزارش معتبر نیست')
  const { year, month } = getJalaliMonthYear(today)
  return {
    start: jalaliToGregorian(year, month, 1),
    end: jalaliToGregorian(year, month, jalaliMonthLength(year, month)),
  }
}

export function previousDoctorWorkMonth(today = clinicLocalDate()): DoctorWorkPeriod {
  if (!isValidISODate(today)) throw new Error('تاریخ گزارش معتبر نیست')
  const { year, month } = getJalaliMonthYear(today)
  const prevYear = month === 1 ? year - 1 : year
  const prevMonth = month === 1 ? 12 : month - 1
  return {
    start: jalaliToGregorian(prevYear, prevMonth, 1),
    end: jalaliToGregorian(prevYear, prevMonth, jalaliMonthLength(prevYear, prevMonth)),
  }
}

export function validateDoctorWorkPeriod(period: DoctorWorkPeriod): void {
  if (!isValidISODate(period.start) || !isValidISODate(period.end) || period.start > period.end)
    throw new Error('بازهٔ کارکرد معتبر نیست؛ تاریخ پایان باید پس از شروع باشد')
}

const doctorWorkDateCache = new Map<string, string | null>()

/** Registration date or explicit earned-at completion timestamp. */
export function doctorWorkDate(value?: string | null): string | null {
  if (!value) return null
  if (doctorWorkDateCache.has(value)) return doctorWorkDateCache.get(value) ?? null
  let resolved: string | null = null
  if (isValidISODate(value.slice(0, 10))) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      resolved = value
    } else if (/^\d{4}-\d{2}-\d{2}[T ].*(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(value)) {
      const normalized = value
        .replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T')
        .replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
        .replace(/([+-]\d{2})$/, '$1:00')
      const date = new Date(normalized)
      resolved = Number.isFinite(date.getTime()) ? clinicLocalDate(date) : null
    }
  }
  if (doctorWorkDateCache.size >= 4096) {
    doctorWorkDateCache.clear()
  }
  doctorWorkDateCache.set(value, resolved)
  return resolved
}

/**
 * Resolves the authoritative earned date of a treatment:
 * prefers immutable `completed_at` over `created_at` so treatments planned in
 * one Jalali month and completed in a later month count in the completion month.
 */
export function treatmentEarnedDate(treatment: { completed_at?: string | null; created_at?: string | null }): string | null {
  return doctorWorkDate(treatment.completed_at) ?? doctorWorkDate(treatment.created_at)
}

