import { isPaymentCounted } from '../../lib/finance'
import type { Doctor, ImplantCase, Payment, Treatment } from '../../types'

export type HistoryEntryKind = 'treatment' | 'implant' | 'payment'

export interface HistoryLedgerEntry {
  id: string
  kind: HistoryEntryKind
  dateIso: string
  sortKey: string
  title: string
  toothNumber: string | null
  doctorName: string
  /** Positive for charges (treatments/implants), negative for payments */
  delta: number
  amount: number
  /** Exact patient balance RIGHT AFTER this item occurred */
  runningBalance: number
  status?: string
}

/**
 * Computes a mathematically exact chronological running-balance ledger for a patient.
 * Processes oldest -> newest so every row captures "اون زمان چقدر بدهکار بوده",
 * then returns newest -> oldest for effortless reading on mobile.
 */
export function buildPatientRunningHistory(
  treatments: Treatment[],
  payments: Payment[],
  implantCases: ImplantCase[],
  doctors: Doctor[] = [],
): HistoryLedgerEntry[] {
  const doctorMap = new Map<string, string>()
  for (const d of doctors) {
    if (d.id && d.name) doctorMap.set(d.id, d.name)
  }
  const getDoctor = (id: string | null | undefined) => (id && doctorMap.get(id)) || 'ثبت‌نشده'

  const raw: Array<Omit<HistoryLedgerEntry, 'runningBalance'>> = []

  for (const t of treatments) {
    if (t.status === 'cancelled') continue
    const fee =
      t.patient_share != null && Number.isFinite(Number(t.patient_share))
        ? Number(t.patient_share)
        : Number(t.total_price) || 0
    const dateIso = (t.completed_at || t.created_at || '').slice(0, 10)
    raw.push({
      id: `trt-${t.id}`,
      kind: 'treatment',
      dateIso,
      sortKey: `${dateIso}|1|${t.created_at || ''}`,
      title: t.procedure_name || t.description || 'درمان',
      toothNumber: t.tooth_number || null,
      doctorName: getDoctor(t.doctor_id),
      delta: fee,
      amount: fee,
      status: t.status,
    })
  }

  for (const im of implantCases) {
    if ((im as { is_active?: boolean | null }).is_active === false) continue
    const fee = Number(im.total_cost) || 0
    const dateIso = (im.surgery_date || im.created_at || '').slice(0, 10)
    const flags: string[] = []
    if (im.extraction_needed) flags.push('کشیدن')
    if (im.bone_graft) flags.push('پودر استخوان')
    if (im.sinus_lift) flags.push('سینوس لیفت')
    if (im.membrane_used) flags.push('ممبرین')
    const baseTitle = im.brand ? `ایمپلنت ${im.brand}` : 'ایمپلنت'
    raw.push({
      id: `imp-${im.id}`,
      kind: 'implant',
      dateIso,
      sortKey: `${dateIso}|1|${im.created_at || ''}`,
      title: flags.length > 0 ? `${baseTitle} (${flags.join('، ')})` : baseTitle,
      toothNumber: im.tooth_number || null,
      doctorName: getDoctor(im.doctor_id),
      delta: fee,
      amount: fee,
      status: im.stage || 'planned',
    })
  }

  for (const p of payments) {
    if (!isPaymentCounted(p)) continue
    const amt = Number(p.amount) || 0
    const dateIso = (p.payment_date || p.created_at || '').slice(0, 10)
    raw.push({
      id: `pay-${p.id}`,
      kind: 'payment',
      dateIso,
      sortKey: `${dateIso}|2|${p.created_at || ''}`,
      title: 'پرداخت بیمار',
      toothNumber: null,
      doctorName: getDoctor(p.doctor_id),
      delta: -amt,
      amount: amt,
      status: p.status,
    })
  }

  // Chronological oldest -> newest to compute exact running balance
  raw.sort((a, b) => a.sortKey.localeCompare(b.sortKey))

  let running = 0
  const withRunning: HistoryLedgerEntry[] = raw.map((item) => {
    running += item.delta
    return { ...item, runningBalance: running }
  })

  // Return newest -> oldest for calm mobile reading
  return withRunning.reverse()
}
