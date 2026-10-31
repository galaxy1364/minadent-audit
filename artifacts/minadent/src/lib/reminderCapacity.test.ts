import { expect, it } from 'vitest'
import { calculateClinicRetentionSummary } from './patientRecallChurn'
import { aggregateChequeReminders } from './remindersAggregator'
import type { Patient, Treatment, Cheque } from '../types'

it('does not rescan all treatment histories for every patient in retention summaries', () => {
  let reads = 0
  const patients = Array.from({ length: 1000 }, (_, i) => ({ id: `p-${i}`, is_active: true })) as Patient[]
  const treatments = patients.map((patient) =>
    Object.defineProperty({ total_price: 1000, status: 'completed' }, 'patient_id', {
      enumerable: true,
      get: () => {
        reads++
        return patient.id
      },
    })
  ) as Treatment[]
  const summary = calculateClinicRetentionSummary({ patients, treatments })
  expect(summary.totalPatients).toBe(1000)
  expect(reads).toBeLessThan(20_000)
})

it('does not repeatedly scan every ledger for each guarantee reminder', () => {
  let reads = 0
  const cheques = Array.from({ length: 1000 }, (_, i) => ({
    id: `g-${i}`,
    patient_id: `p-${i}`,
    purpose: 'guarantee',
    status: 'pending',
    amount: 1000,
    due_date: '2026-10-31',
  })) as Cheque[]
  const treatments = cheques.map((cheque) =>
    Object.defineProperty({ total_price: 1000, status: 'completed' }, 'patient_id', {
      enumerable: true,
      get: () => {
        reads++
        return cheque.patient_id
      },
    })
  ) as Treatment[]
  const reminders = aggregateChequeReminders(cheques, treatments, [], [], (id) => id || '', '2026-10-31')
  expect(reminders).toHaveLength(1000)
  expect(reads).toBeLessThan(20_000)
})

it.each(['pending', 'refunded', 'cancelled', 'failed'])(
  'never suggests returning collateral on a %s payment',
  (status) => {
    const cheques = [
      {
        id: 'guarantee',
        patient_id: 'p',
        purpose: 'guarantee',
        status: 'pending',
        amount: 1000,
        due_date: '2026-10-31',
      },
    ] as Cheque[]
    const treatments = [{ id: 'work', patient_id: 'p', total_price: 1000, status: 'completed' }] as Treatment[]
    const reminders = aggregateChequeReminders(
      cheques,
      treatments,
      [{ patient_id: 'p', amount: 1000, status }],
      [],
      () => 'آزمون',
      '2026-10-31'
    )
    expect(reminders.some((row) => row.id.startsWith('cheque-guarantee-return-'))).toBe(false)
  }
)

it('keeps collateral held while an implant balance remains and releases only after completed receipts settle it', () => {
  const cheques = [
    { id: 'guarantee', patient_id: 'p', purpose: 'guarantee', status: 'pending', amount: 2000, due_date: '2026-10-31' },
  ] as Cheque[]
  const treatments = [{ id: 'work', patient_id: 'p', total_price: 1000, status: 'completed' }] as Treatment[]
  const payments = [
    { patient_id: 'p', amount: 1000, status: 'completed' },
    { patient_id: 'p', amount: 1000, status: 'completed', implant_case_id: 'implant' },
  ]
  const unsettled = aggregateChequeReminders(cheques, treatments, payments, [], () => 'آزمون', '2026-10-31', [
    { patient_id: 'p', total_cost: 2000, paid_amount: 1000 },
  ])
  expect(unsettled.some((row) => row.id.startsWith('cheque-guarantee-return-'))).toBe(false)
  const settled = aggregateChequeReminders(cheques, treatments, payments, [], () => 'آزمون', '2026-10-31', [
    { patient_id: 'p', total_cost: 2000, paid_amount: 2000 },
  ])
  expect(settled.some((row) => row.id.startsWith('cheque-guarantee-return-'))).toBe(true)
})
