import type { AppointmentWithRelations, ImplantCase, LabOrder, Treatment } from '../types'

export interface OpenWorkSummary {
  unfinishedTreatmentsCount: number
  openLabOrdersCount: number
  openImplantsCount: number
  totalOpenCount: number
  hasOpenWork: boolean
  labels: string[]
}

export interface FutureAppointmentSummary {
  id: string
  date: string
  start_time: string
  end_time?: string | null
  doctorName?: string | null
}

export interface PatientFinancialStanding {
  balance: number
  status: 'debtor' | 'credit' | 'settled'
  absAmount: number
}

export interface AppointmentPatientContext {
  financial: PatientFinancialStanding
  openWork: OpenWorkSummary
  futureAppointments: FutureAppointmentSummary[]
  nextFutureAppointment: FutureAppointmentSummary | null
}

const INACTIVE_APPT_STATUSES = new Set(['cancelled', 'no_show', 'completed'])

export function computeFinancialStanding(balance: number): PatientFinancialStanding {
  const rounded = Math.round(Number(balance) || 0)
  if (rounded > 0) return { balance: rounded, status: 'debtor', absAmount: rounded }
  if (rounded < 0) return { balance: rounded, status: 'credit', absAmount: Math.abs(rounded) }
  return { balance: 0, status: 'settled', absAmount: 0 }
}

/**
 * Computes open/unfinished clinical work per patient in a single O(N) pass:
 * - Unfinished treatments (`status === 'planned' || status === 'in_progress'`)
 * - Open lab orders (`status !== 'delivered' && status !== 'cancelled'`)
 * - Active in-progress implants (`is_active !== false && stage !== 'completed' && success_status !== 'failed'`)
 */
export function buildOpenWorkByPatientMap(params: {
  treatments: Treatment[]
  labOrders: LabOrder[]
  implants: ImplantCase[]
}): Map<string, OpenWorkSummary> {
  const { treatments, labOrders, implants } = params
  const counts = new Map<string, { trt: number; lab: number; imp: number }>()
  const ensure = (pid: string) => {
    let entry = counts.get(pid)
    if (!entry) {
      entry = { trt: 0, lab: 0, imp: 0 }
      counts.set(pid, entry)
    }
    return entry
  }

  for (const t of treatments) {
    if (!t.patient_id) continue
    if (t.status === 'planned' || t.status === 'in_progress') {
      ensure(t.patient_id).trt += 1
    }
  }

  for (const lo of labOrders) {
    if (!lo.patient_id) continue
    if (lo.status !== 'delivered' && lo.status !== 'cancelled') {
      ensure(lo.patient_id).lab += 1
    }
  }

  for (const ic of implants) {
    if (!ic.patient_id || ic.is_active === false) continue
    const stage = (ic as ImplantCase & { stage?: string | null }).stage
    if (stage !== 'completed' && ic.success_status !== 'failed' && !ic.crown_delivery_date) {
      ensure(ic.patient_id).imp += 1
    }
  }

  const out = new Map<string, OpenWorkSummary>()
  for (const [pid, c] of counts) {
    const labels: string[] = []
    if (c.trt > 0) labels.push('درمان ناتمام')
    if (c.lab > 0) labels.push('لابراتوار باز')
    if (c.imp > 0) labels.push('ایمپلنت باز')
    const totalOpenCount = c.trt + c.lab + c.imp
    out.set(pid, {
      unfinishedTreatmentsCount: c.trt,
      openLabOrdersCount: c.lab,
      openImplantsCount: c.imp,
      totalOpenCount,
      hasOpenWork: totalOpenCount > 0,
      labels,
    })
  }
  return out
}

export const EMPTY_OPEN_WORK: OpenWorkSummary = {
  unfinishedTreatmentsCount: 0,
  openLabOrdersCount: 0,
  openImplantsCount: 0,
  totalOpenCount: 0,
  hasOpenWork: false,
  labels: [],
}

/**
 * Finds all OTHER active upcoming/future appointments for the same patient.
 * - When `currentAppt` is provided (appointment card), returns active appointments
 *   strictly after `currentAppt`'s date/time (and >= todayStr).
 * - When `currentAppt` is omitted (booking modal), returns all active appointments
 *   with `date >= todayStr`.
 */
export function findPatientFutureAppointments(params: {
  patientId: string
  appointments: AppointmentWithRelations[]
  todayStr: string
  currentAppt?: { id: string; date: string; start_time: string } | null
}): FutureAppointmentSummary[] {
  const { patientId, appointments, todayStr, currentAppt } = params
  if (!patientId) return []

  return appointments
    .filter((a) => {
      if (a.patient_id !== patientId) return false
      if (INACTIVE_APPT_STATUSES.has(a.status)) return false
      if (currentAppt && a.id === currentAppt.id) return false
      if (a.date < todayStr) return false
      if (currentAppt) {
        if (a.date > currentAppt.date) return true
        if (a.date === currentAppt.date && (a.start_time || '') > (currentAppt.start_time || '')) return true
        return false
      }
      return true
    })
    .sort((a, b) => {
      const dc = (a.date || '').localeCompare(b.date || '')
      if (dc !== 0) return dc
      return (a.start_time || '').localeCompare(b.start_time || '')
    })
    .map((a) => ({
      id: a.id,
      date: a.date,
      start_time: a.start_time,
      end_time: a.end_time,
      doctorName: a.doctor?.name ?? null,
    }))
}
