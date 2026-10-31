import { describe, expect, it } from 'vitest'
import { calcAllPatientBalances, calcPatientBalance } from './finance'
import type { Treatment, Payment } from '../types'

describe('clinic-wide balances at scale', () => {
  it('groups patient references in linear work rather than scanning every line for every patient', () => {
    let reads = 0
    const treatments = Array.from({ length: 1000 }, (_, i) =>
      Object.defineProperty(
        {
          total_price: 1000,
          status: 'completed',
        },
        'patient_id',
        {
          get: () => {
            reads++
            return `patient-${i}`
          },
          enumerable: true,
        }
      )
    ) as Treatment[]
    const result = calcAllPatientBalances([], treatments)
    expect(result.byPatient.size).toBe(1000)
    expect(result.totalOutstanding).toBe(1_000_000)
    expect(reads).toBeLessThan(20_000)
  })
  it('preserves the canonical balance for cancelled, refunded, insured, unattributed and implant-linked lines', () => {
    const treatments = Array.from({ length: 100 }, (_, i) => ({
      patient_id: `p-${i % 7}`,
      total_price: 1000 + i,
      patient_share: i % 3 === 0 ? 500 : null,
      status: i % 5 === 0 ? 'cancelled' : 'completed',
    })) as Treatment[]
    const payments = Array.from({ length: 100 }, (_, i) => ({
      patient_id: `p-${i % 7}`,
      amount: 20 + i,
      status: i % 3 === 0 ? 'refunded' : 'completed',
      implant_case_id: i % 4 === 0 ? 'implant' : null,
    })) as Payment[]
    const implants = [{ patient_id: 'p-1', total_cost: 5000, paid_amount: 2000 }]
    const result = calcAllPatientBalances(payments, treatments, implants)
    for (const [patientId, balance] of result.byPatient) {
      expect(balance).toEqual(
        calcPatientBalance(
          payments.filter((r) => r.patient_id === patientId),
          treatments.filter((r) => r.patient_id === patientId),
          implants.filter((r) => r.patient_id === patientId)
        )
      )
    }
    expect(result.totalOutstanding).toBe(
      [...result.byPatient.values()].reduce((sum, b) => sum + Math.max(0, b.balance), 0)
    )
  })
})
