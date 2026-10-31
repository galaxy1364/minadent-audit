import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from './db'
import { fetchPaymentPlans, fetchImplantCases } from './api'
import { setActivePrincipal } from './tenantSession'

vi.mock('./sync', () => ({ queueOperation: vi.fn(), enqueueSync: vi.fn() }))
beforeEach(() => setActivePrincipal({ id: 'owner', clinic_id: 'clinic-A', role: 'owner' }))
afterEach(() => vi.restoreAllMocks())

function mockRows(table: { where: (...args: any[]) => any }, rows: any[]) {
  const equals = vi.fn(() => ({ toArray: async () => rows }))
  vi.spyOn(table, 'where').mockReturnValue({ equals } as any)
  return equals
}

it('joins and sorts installments once instead of scanning every installment for every plan', async () => {
  let reads = 0
  const plans = Array.from({ length: 1000 }, (_, i) => ({
    id: `plan-${i}`,
    patient_id: `patient-${i}`,
    created_at: '2026-10-31',
  }))
  const installments = Array.from({ length: 4000 }, (_, i) =>
    Object.defineProperty({ id: `inst-${i}`, installment_number: 4 - (i % 4) }, 'payment_plan_id', {
      enumerable: true,
      get: () => {
        reads++
        return `plan-${Math.floor(i / 4)}`
      },
    })
  )
  const planClinic = mockRows(db.payment_plans, plans)
  const installmentClinic = mockRows(db.installments, installments)
  const result = await fetchPaymentPlans()
  expect(result).toHaveLength(1000)
  expect(result[0].installments.map((row) => row.installment_number)).toEqual([1, 2, 3, 4])
  expect(planClinic).toHaveBeenCalledWith('clinic-A')
  expect(installmentClinic).toHaveBeenCalledWith('clinic-A')
  expect(reads).toBeLessThan(20_000)
  const patientOnly = await fetchPaymentPlans('patient-11')
  expect(patientOnly.map((row) => row.id)).toEqual(['plan-11'])
})

it('joins implant components once while preserving the patient and doctor associations', async () => {
  let reads = 0
  mockRows(
    db.implant_cases,
    Array.from({ length: 1000 }, (_, i) => ({
      id: `case-${i}`,
      patient_id: `patient-${i}`,
      doctor_id: 'doctor',
      created_at: '2026-10-31',
    }))
  )
  mockRows(
    db.patients,
    Array.from({ length: 1000 }, (_, i) => ({ id: `patient-${i}` }))
  )
  mockRows(db.doctors, [{ id: 'doctor' }])
  mockRows(
    db.implant_components,
    Array.from({ length: 4000 }, (_, i) =>
      Object.defineProperty({ id: `part-${i}` }, 'implant_case_id', {
        enumerable: true,
        get: () => {
          reads++
          return `case-${Math.floor(i / 4)}`
        },
      })
    )
  )
  const result = await fetchImplantCases()
  expect(result[17].components).toHaveLength(4)
  expect(result[17].patient?.id).toBe('patient-17')
  expect(result[17].doctor?.id).toBe('doctor')
  expect(reads).toBeLessThan(20_000)
})
