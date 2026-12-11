/**
 * appointmentTimeState.ts — موتور تشخیص زنده زمان نوبت و نوبت‌های زمان‌گذشته / عدم‌حضور
 *
 * وضعیت دقیق هر نوبت برنامه‌ریزی‌شده (`scheduled` / `confirmed`) را نسبت به ساعت
 * فعلی کلینیک (تهران) مشخص می‌کند تا:
 *  - نوبت جاری دقیقاً برجسته شود
 *  - نوبت‌های نزدیک (کمتر از ۳۰ دقیقه) مشخص باشند
 *  - پس از گذشت مهلت تاخیر (پیش‌فرض ۳۰ دقیقه از شروع یا پس از پایان نوبت)، نوبت
 *    به‌عنوان «زمان گذشته / عدم حضور (قابل لغو یا ثبت غیبت)» علامت‌گذاری شود.
 */
import { clinicLocalDate } from './clinicDate'
import { toPersianDigits } from './persianDate'

export type AppointmentTimePhase =
  | 'upcoming'
  | 'upcoming_soon'
  | 'live_now'
  | 'grace_delay'
  | 'expired_no_show'
  | 'inactive'

export interface AppointmentTimeEvaluation {
  phase: AppointmentTimePhase
  label: string | null
  minutesDelta: number
  isExpired: boolean
}

function parseMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null
  const m = String(hhmm).trim().match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null
  return h * 60 + min
}

export function clinicLocalMinutesNow(now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours())
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes())
    return h * 60 + m
  } catch {
    return now.getHours() * 60 + now.getMinutes()
  }
}

export function evaluateAppointmentTimeState(
  appt: {
    appointment_date?: string | null
    start_time?: string | null
    end_time?: string | null
    status?: string | null
  },
  options: { todayISO?: string; nowMinutes?: number; graceMinutes?: number } = {}
): AppointmentTimeEvaluation {
  const status = appt.status || 'scheduled'
  if (status !== 'scheduled' && status !== 'confirmed') {
    return { phase: 'inactive', label: null, minutesDelta: 0, isExpired: false }
  }

  const today = options.todayISO ?? clinicLocalDate()
  const apptDate = String(appt.appointment_date || '').slice(0, 10)
  const grace = options.graceMinutes ?? 30
  if (!apptDate) {
    return { phase: 'upcoming', label: null, minutesDelta: 0, isExpired: false }
  }

  // Earlier date than today and never arrived/completed -> expired no-show
  if (apptDate < today) {
    return {
      phase: 'expired_no_show',
      label: 'زمان گذشته • عدم حضور',
      minutesDelta: -1440,
      isExpired: true,
    }
  }
  if (apptDate > today) {
    return { phase: 'upcoming', label: null, minutesDelta: 1440, isExpired: false }
  }

  // Today: compare exact minutes
  const nowMin = options.nowMinutes ?? clinicLocalMinutesNow()
  const startMin = parseMinutes(appt.start_time)
  const endMin = parseMinutes(appt.end_time)
  if (startMin === null) {
    return { phase: 'upcoming', label: null, minutesDelta: 0, isExpired: false }
  }

  const diffFromStart = startMin - nowMin // positive = future, negative = past start
  if (diffFromStart > 30) {
    return { phase: 'upcoming', label: null, minutesDelta: diffFromStart, isExpired: false }
  }
  if (diffFromStart > 0 && diffFromStart <= 30) {
    return {
      phase: 'upcoming_soon',
      label: `${toPersianDigits(diffFromStart)} دقیقه تا نوبت`,
      minutesDelta: diffFromStart,
      isExpired: false,
    }
  }

  const elapsed = -diffFromStart
  const effectiveEnd = endMin !== null && endMin > startMin ? endMin : startMin + grace

  if (nowMin >= effectiveEnd || elapsed > grace) {
    return {
      phase: 'expired_no_show',
      label: `زمان گذشته (${toPersianDigits(elapsed)} دقیقه تاخیر)`,
      minutesDelta: -elapsed,
      isExpired: true,
    }
  }

  if (elapsed === 0) {
    return {
      phase: 'live_now',
      label: 'هم‌اکنون زمان نوبت',
      minutesDelta: 0,
      isExpired: false,
    }
  }

  return {
    phase: 'grace_delay',
    label: `تاخیر ${toPersianDigits(elapsed)} دقیقه`,
    minutesDelta: -elapsed,
    isExpired: false,
  }
}
