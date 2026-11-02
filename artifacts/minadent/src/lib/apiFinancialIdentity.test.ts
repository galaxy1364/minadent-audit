import { beforeEach, expect, it, vi } from 'vitest'
import { db } from './db'
import { setActivePrincipal } from './tenantSession'
import { createPayment, createAppointment, createPaymentPlan } from './api'
vi.mock('./sync', () => ({ queueOperation: vi.fn(), enqueueSync: vi.fn() }))
vi.mock('./billingPatientDirectory', () => ({
  isVerifiedBillingPatientReference: (id: string) => id === 'verified-patient',
}))
beforeEach(async () => {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
  setActivePrincipal({ id: 'finance', clinic_id: 'clinic-A', role: 'accountant' })
})
it('MD-FIN-DIR-006: saves a receipt for a server-verified identity without fabricating a clinical cache row', async () => {
  const payment = await createPayment({
    clinic_id: 'clinic-A',
    patient_id: 'verified-patient',
    amount: 100,
    payment_date: '2026-11-02',
    payment_method: 'cash',
    status: 'completed',
  } as any)
  expect((await db.payments.get(payment.id))?.amount).toBe(100)
  expect(await db.patients.count()).toBe(0)
  await expect(createPayment({ ...payment, patient_id: 'unknown' } as any)).rejects.toThrow()
})
it('MD-FIN-DIR-007: a financial identity never substitutes for clinical permission/reference data', async () => {
  await expect(
    createAppointment({
      clinic_id: 'clinic-A',
      patient_id: 'verified-patient',
      date: '2026-11-02',
      start_time: '10:00',
      end_time: '10:30',
    } as any)
  ).rejects.toThrow()
  expect(await db.appointments.count()).toBe(0)
})
it('MD-FIN-DIR-008: validates the patient references in the nested installment schedule too', async () => {
  const plan = await createPaymentPlan(
    {
      clinic_id: 'clinic-A',
      patient_id: 'verified-patient',
      total_amount: 100,
      installment_count: 2,
      status: 'active',
    } as any,
    [
      { patient_id: 'verified-patient', installment_number: 1, amount: 50, due_date: '2026-12-01', status: 'pending' },
      { patient_id: 'verified-patient', installment_number: 2, amount: 50, due_date: '2027-01-01', status: 'pending' },
    ] as any
  )
  expect(await db.installments.where('payment_plan_id').equals(plan.id).count()).toBe(2)
  expect(await db.patients.count()).toBe(0)
})
