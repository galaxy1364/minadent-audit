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

export function validateDoctorWorkPeriod(period: DoctorWorkPeriod): void {
  if (!isValidISODate(period.start) || !isValidISODate(period.end) || period.start > period.end)
    throw new Error('بازهٔ کارکرد معتبر نیست؛ تاریخ پایان باید پس از شروع باشد')
}

/** Registration date is explicit: there is no immutable earned-at ledger yet. */
export function doctorWorkDate(value?: string | null): string | null {
  if (!value || !isValidISODate(value.slice(0, 10))) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? clinicLocalDate(date) : null
}
