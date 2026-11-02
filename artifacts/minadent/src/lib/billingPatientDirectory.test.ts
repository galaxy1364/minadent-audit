import { beforeEach, expect, it, vi } from 'vitest'
import { setActivePrincipal } from './tenantSession'
import {
  fetchBillingPatientDirectory,
  projectedPatientBalances,
  isVerifiedBillingPatientReference,
} from './billingPatientDirectory'
const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ supabase: { rpc } }))
beforeEach(() => {
  rpc.mockReset()
  setActivePrincipal({ id: 'staff', clinic_id: 'clinic-A', role: 'accountant' })
})
const row = {
  id: 'p-1',
  clinic_id: 'clinic-A',
  first_name: 'Synthetic',
  last_name: 'One',
  file_number: 'TEST-1',
  is_active: true,
  treatment_cost: '120',
  implant_cost: '80',
  implant_paid: '20',
}
it('MD-FIN-DIR-001: returns only typed financial identity and exact financial projection', async () => {
  rpc.mockResolvedValue({ data: [{ ...row, medical_history: 'must not be exposed' }], error: null })
  const result = await fetchBillingPatientDirectory()
  expect(isVerifiedBillingPatientReference('p-1')).toBe(true)
  expect(isVerifiedBillingPatientReference('unknown')).toBe(false)
  expect(result.patients[0]).toEqual({
    id: 'p-1',
    clinic_id: 'clinic-A',
    first_name: 'Synthetic',
    last_name: 'One',
    file_number: 'TEST-1',
    is_active: true,
  })
  const balances = projectedPatientBalances(result.costs, [
    { patient_id: 'p-1', amount: 30, status: 'completed' },
    { patient_id: 'p-1', amount: 60, status: 'pending' },
    { patient_id: 'p-1', amount: 20, status: 'completed', implant_case_id: 'case' },
  ])
  expect(balances.get('p-1')).toEqual({ totalCost: 200, paid: 50, balance: 150 })
  setActivePrincipal({ id: 'other', clinic_id: 'clinic-A', role: 'accountant' })
  expect(isVerifiedBillingPatientReference('p-1')).toBe(false)
})
it('MD-FIN-DIR-002: fails closed on server errors, cross-clinic data and identity changes', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'denied' } })
  await expect(fetchBillingPatientDirectory()).rejects.toThrow()
  rpc.mockResolvedValueOnce({ data: [{ ...row, clinic_id: 'clinic-B' }], error: null })
  await expect(fetchBillingPatientDirectory()).rejects.toThrow()
  rpc.mockImplementationOnce(async () => {
    setActivePrincipal({ id: 'other', clinic_id: 'clinic-A', role: 'accountant' })
    return { data: [row], error: null }
  })
  await expect(fetchBillingPatientDirectory()).rejects.toThrow()
})
it('MD-FIN-DIR-003: rejects unsafe monetary values instead of silently rounding', async () => {
  rpc.mockResolvedValue({ data: [{ ...row, treatment_cost: '9007199254740993' }], error: null })
  await expect(fetchBillingPatientDirectory()).rejects.toThrow()
})
it('MD-FIN-DIR-009: a background refresh preserves the current selection until a server rejection invalidates it', async () => {
  rpc.mockResolvedValueOnce({ data: [row], error: null })
  await fetchBillingPatientDirectory()
  let rejectRefresh!: (value: { data: null; error: { message: string } }) => void
  rpc.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        rejectRefresh = resolve
      })
  )
  const refresh = fetchBillingPatientDirectory()
  expect(isVerifiedBillingPatientReference('p-1')).toBe(true)
  rejectRefresh({ data: null, error: { message: 'denied' } })
  await expect(refresh).rejects.toThrow()
  expect(isVerifiedBillingPatientReference('p-1')).toBe(false)
})
