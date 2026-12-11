import { supabase } from './supabase'
import { getActivePrincipal } from './tenantSession'
import { isPaymentCounted, type PatientBalance } from './finance'
import type { Patient } from '../types'
import type { AlertPatientFields } from './patientAlerts'
import type { ActivePrincipal } from './tenantSession'

let verifiedDirectory: { principal: ActivePrincipal; ids: Set<string> } | null = null
export function isVerifiedBillingPatientReference(id: string): boolean {
  const current = getActivePrincipal()
  const verified = verifiedDirectory
  return !!(
    current &&
    verified &&
    current.id === verified.principal.id &&
    current.clinic_id === verified.principal.clinic_id &&
    current.role === verified.principal.role &&
    verified.ids.has(id)
  )
}

// A directory entry is deliberately not a clinical Patient record.
export type PatientChoice = Pick<Patient, 'id' | 'first_name' | 'last_name'> &
  Partial<Pick<Patient, 'clinic_id' | 'file_number' | 'is_active' | 'phone' | 'family_head_id'>> &
  AlertPatientFields
export interface FinancialPatientCost {
  patientId: string
  treatmentCost: number
  implantCost: number
  implantPaid: number
}

const money = (value: unknown): number => {
  const result = Number(value)
  if (value == null || value === '' || !Number.isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER)
    throw new Error('مبلغ مالی نامعتبر است')
  return result
}

export async function fetchBillingPatientDirectory(): Promise<{
  patients: PatientChoice[]
  costs: FinancialPatientCost[]
}> {
  const principal = getActivePrincipal()
  if (!principal?.clinic_id) throw new Error('نشست معتبر مالی لازم است')
  // Keep the last successful, same-principal directory during a refresh so
  // an already-open form can still submit under a slow connection.
  if (
    verifiedDirectory &&
    (verifiedDirectory.principal.id !== principal.id ||
      verifiedDirectory.principal.clinic_id !== principal.clinic_id ||
      verifiedDirectory.principal.role !== principal.role)
  )
    verifiedDirectory = null
  const patients: PatientChoice[] = []
  const costs: FinancialPatientCost[] = []
  const seen = new Set<string>()
  let after: string | null = null
  while (true) {
    const response: { data: unknown; error: unknown } = await supabase.rpc('billing_patient_directory', {
      p_after: after,
      p_limit: 500,
    })
    const data = response.data
    const error = response.error
    const current = getActivePrincipal()
    if (current?.id !== principal.id || current?.clinic_id !== principal.clinic_id || current?.role !== principal.role)
      throw new Error('نشست هنگام دریافت اطلاعات مالی تغییر کرد')
    if (error || !Array.isArray(data)) {
      verifiedDirectory = null
      throw new Error('دریافت فهرست مالی بیمار ممکن نشد')
    }
    for (const row of data) {
      if (row.clinic_id !== principal.clinic_id || typeof row.id !== 'string' || seen.has(row.id))
        throw new Error('فهرست مالی بیمار معتبر نیست')
      seen.add(row.id)
      patients.push({
        id: row.id,
        clinic_id: row.clinic_id,
        first_name: row.first_name,
        last_name: row.last_name,
        file_number: row.file_number,
        is_active: row.is_active,
      })
      costs.push({
        patientId: row.id,
        treatmentCost: money(row.treatment_cost),
        implantCost: money(row.implant_cost),
        implantPaid: money(row.implant_paid),
      })
    }
    if (data.length < 500) break
    after = data[data.length - 1].id
  }
  verifiedDirectory = { principal: { ...principal }, ids: seen }
  return { patients, costs }
}

// Same clinic-ledger basis as calcPatientBalance. Use current local receipts so
// a just-queued receipt is visible before the next server pull. Implant paid
// totals retain their existing mirror semantics, never count linked receipts twice.
export function projectedPatientBalances(
  costs: FinancialPatientCost[],
  payments: Array<{ patient_id: string; amount: number; status?: string | null; implant_case_id?: string | null }>
): Map<string, PatientBalance> {
  const paid = new Map<string, number>()
  for (const p of payments)
    if (isPaymentCounted(p) && !p.implant_case_id) paid.set(p.patient_id, (paid.get(p.patient_id) || 0) + p.amount)
  return new Map(
    costs.map((c) => {
      const totalCost = c.treatmentCost + c.implantCost
      const received = (paid.get(c.patientId) || 0) + c.implantPaid
      return [c.patientId, { totalCost, paid: received, balance: totalCost - received }]
    })
  )
}
