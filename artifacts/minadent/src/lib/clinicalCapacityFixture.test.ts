import { expect, it } from 'vitest'
import { buildClinicalCapacityBatch } from '../../e2e/support/clinicalCapacity'
import { calcAllPatientBalances } from './finance'
import { calculateDoctorShare, type ShareLabOrder } from './doctorShare'
import type { Payment, Treatment, ImplantCase } from '../types'

const fixture = {
  ids: { doctorId: 'doctor', labId: 'lab', unitId: 'unit' },
  rows: { patients: [{ clinic_id: 'clinic' }], treatments: [{}], payments: [{}], lab_orders: [{}], appointments: [{}] },
}

it('creates linked appointments, clinical work, implant receipts, installments and distinct guarantees', () => {
  const rows = buildClinicalCapacityBatch(fixture, 0, 100, '2026-10-31T08:00:00Z')
  expect(Object.fromEntries(Object.entries(rows).map(([key, values]) => [key, values.length]))).toEqual({
    patients: 100,
    appointments: 100,
    treatments: 120,
    payments: 60,
    lab_orders: 10,
    implant_cases: 10,
    payment_plans: 20,
    installments: 80,
    cheques: 40,
    manual_reminders: 100,
  })
  const patients = new Set(rows.patients.map((row) => row.id))
  for (const [table, records] of Object.entries(rows)) {
    if (table === 'patients') continue
    for (const row of records) expect(patients.has(row.patient_id), table).toBe(true)
  }
  for (const plan of rows.payment_plans) {
    const installments = rows.installments.filter((row) => row.payment_plan_id === plan.id)
    expect(installments.reduce((sum, row) => sum + row.amount, 0)).toBe(plan.total_amount)
    expect(installments).toHaveLength(4)
    const cheques = rows.cheques.filter((row) => row.payment_plan_id === plan.id)
    expect(cheques.map((row) => row.purpose).sort()).toEqual(['guarantee', 'payment'])
    expect(
      rows.installments.some((row) => row.id === cheques.find((row) => row.purpose === 'payment')!.installment_id)
    ).toBe(true)
  }
})

it('reconciles clinic and doctor amounts with independently calculated expected totals', () => {
  const rows = buildClinicalCapacityBatch(fixture, 0, 100, '2026-10-31T08:00:00Z')
  const clinic = calcAllPatientBalances(
    rows.payments as Payment[],
    rows.treatments as Treatment[],
    rows.implant_cases as ImplantCase[]
  )
  expect(clinic.totalOutstanding).toBe(750_000_000)
  expect(clinic.byPatient.get('RICH-P-00000')?.balance).toBe(11_000_000)
  expect(clinic.byPatient.get('RICH-P-00001')?.balance).toBe(8_000_000)
  const doctor = calculateDoctorShare(
    { doctorId: 'doctor', doctorName: 'آزمایش', commissionPercent: 50 },
    rows.treatments as Treatment[],
    rows.lab_orders as ShareLabOrder[]
  )
  expect(doctor.totalGrossWork).toBe(1_000_000_000)
  expect(doctor.finalDoctorShare).toBe(495_000_000)
  expect(
    rows.cheques.filter((row) => row.purpose === 'guarantee').reduce((sum, row) => sum + row.amount, 0)
  ).toBeGreaterThan(0)
})

it('keeps batch generation bounded and preserves identity across batch boundaries', () => {
  expect(() => buildClinicalCapacityBatch(fixture, 0, 1001)).toThrow()
  expect(() => buildClinicalCapacityBatch(fixture, -1, 100)).toThrow()
  const left = buildClinicalCapacityBatch(fixture, 0, 37)
  const right = buildClinicalCapacityBatch(fixture, 37, 63)
  const all = buildClinicalCapacityBatch(fixture, 0, 100)
  for (const table of Object.keys(all)) expect([...left[table], ...right[table]]).toEqual(all[table])
})
