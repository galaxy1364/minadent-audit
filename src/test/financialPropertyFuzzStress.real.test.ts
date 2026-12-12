import { describe, expect, it } from 'vitest'
import { calcAllPatientBalances, calcPatientBalance } from '../lib/finance'
import { computePaymentPreview } from '../lib/unifiedPayment'
import { planChequeStatusTransition } from '../lib/chequeValidation'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'
import type { Cheque, Doctor, ImplantCase, Patient, Payment, Treatment } from '../types'

// Deterministic PRNG for reproducible fuzz testing
function createPrng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

describe('Phase 2 Property, Fuzz & Stress — Financial Conservation & Performance', () => {
  it('MD-TST-G03-CAT38-0001: 1,000 randomized treatment/payment/cheque state transitions conserve ledger balance invariants', () => {
    const rand = createPrng(0x5eed2026)
    const patientId = 'fuzz-pat-1'
    const treatments: Treatment[] = []
    const payments: Payment[] = []
    const cheques: Cheque[] = []

    for (let i = 0; i < 1000; i++) {
      const op = Math.floor(rand() * 5)
      if (op === 0) {
        const gross = Math.floor(rand() * 20 + 1) * 100_000
        const cancelled = rand() < 0.15
        treatments.push({
          id: `t-${i}`,
          clinic_id: 'c1',
          patient_id: patientId,
          encounter_id: null,
          doctor_id: 'd1',
          procedure_name: 'درمان فازی',
          total_price: gross,
          patient_share: gross,
          status: cancelled ? 'cancelled' : 'completed',
          completed_at: '2026-12-05T10:00:00.000Z',
          created_at: '2026-12-05T10:00:00.000Z',
          updated_at: '2026-12-05T10:00:00.000Z',
        } as unknown as Treatment)
      } else if (op === 1) {
        const amt = Math.floor(rand() * 10 + 1) * 100_000
        const status = rand() < 0.2 ? 'pending' : rand() < 0.3 ? 'cancelled' : 'completed'
        payments.push({
          id: `p-${i}`,
          clinic_id: 'c1',
          patient_id: patientId,
          amount: amt,
          payment_method: 'cash',
          status,
          payment_date: '2026-12-05',
          created_at: '2026-12-05T10:00:00.000Z',
          updated_at: '2026-12-05T10:00:00.000Z',
        } as Payment)
      } else if (op === 2) {
        const amt = Math.floor(rand() * 10 + 1) * 100_000
        const chq: Cheque = {
          id: `chq-${i}`,
          clinic_id: 'c1',
          patient_id: patientId,
          amount: amt,
          cheque_number: `N-${i}`,
          due_date: '2026-12-10',
          purpose: rand() < 0.2 ? 'guarantee' : 'payment',
          status: 'pending',
          created_at: '2026-12-05T10:00:00.000Z',
          updated_at: '2026-12-05T10:00:00.000Z',
        } as Cheque
        cheques.push(chq)

        const plan = planChequeStatusTransition(chq, 'cleared', payments)
        if (chq.purpose === 'guarantee') {
          expect(plan.creditPaymentToCreate).toBeNull()
        } else if (plan.creditPaymentToCreate) {
          chq.status = 'cleared'
          payments.push({
            ...plan.creditPaymentToCreate,
            id: `p-chq-${i}`,
            clinic_id: 'c1',
            payment_date: '2026-12-05',
            created_at: '2026-12-05T10:00:00.000Z',
            updated_at: '2026-12-05T10:00:00.000Z',
          } as Payment)
        }
      } else if (op === 3 && cheques.length > 0) {
        const target = cheques[Math.floor(rand() * cheques.length)]
        if (target.purpose === 'payment' && target.status === 'cleared') {
          const bouncePlan = planChequeStatusTransition(target, 'bounced', payments)
          expect(bouncePlan.reversalPaymentToCreate).toBeNull()
          const cancelId = (bouncePlan as { paymentIdToCancel?: string | null }).paymentIdToCancel
          if (cancelId) {
            const p = payments.find((x) => x.id === cancelId)
            if (p) p.status = 'cancelled'
          }
          target.status = 'bounced'
        }
      } else {
        const bal = calcPatientBalance(payments, treatments)
        const preview = computePaymentPreview({
          totalCost: bal.totalCost,
          alreadyPaid: bal.paid,
          enteredAmount: 0,
          discountPercent: 0,
        })
        expect(preview.currentBalance).toBe(bal.balance)
        expect(Number.isNaN(bal.balance)).toBe(false)
      }
    }

    // Verify exact conservation law: totalCost - completedNonVoidPaid === balance
    const expectedTotal = treatments
      .filter((t) => t.status !== 'cancelled')
      .reduce((s, t) => s + (t.patient_share ?? t.total_price ?? 0), 0)
    const expectedPaid = payments
      .filter((p) => p.status === 'completed')
      .reduce((s, p) => s + p.amount, 0)
    const finalBal = calcPatientBalance(payments, treatments)
    expect(finalBal.totalCost).toBe(expectedTotal)
    expect(finalBal.paid).toBe(expectedPaid)
    expect(finalBal.balance).toBe(expectedTotal - expectedPaid)
  })

  it('MD-TST-G03-CAT38-0002: 10,000-row patient balance & doctor share stress benchmark completes under 1,000ms', () => {
    const patients: Patient[] = []
    const treatments: Treatment[] = []
    const payments: Payment[] = []
    const implantCases: ImplantCase[] = []
    const doctor: Doctor = {
      id: 'doc-stress-1',
      clinic_id: 'c1',
      name: 'دکتر استرس',
      specialty: 'عمومی',
      share_type: 'percentage',
      share_percentage: 50,
      is_active: true,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    } as unknown as Doctor

    for (let i = 0; i < 2000; i++) {
      patients.push({
        id: `sp-${i}`,
        clinic_id: 'c1',
        first_name: `بیمار`,
        last_name: `${i}`,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
      } as Patient)
    }

    for (let i = 0; i < 5000; i++) {
      const pid = `sp-${i % 2000}`
      treatments.push({
        id: `st-${i}`,
        clinic_id: 'c1',
        patient_id: pid,
        doctor_id: 'doc-stress-1',
        procedure_name: 'پرکردن',
        total_price: 1_000_000,
        patient_share: 1_000_000,
        status: 'completed',
        completed_at: '2026-12-05T10:00:00.000Z',
        created_at: '2026-12-05T10:00:00.000Z',
        updated_at: '2026-12-05T10:00:00.000Z',
      } as Treatment)
      payments.push({
        id: `spay-${i}`,
        clinic_id: 'c1',
        patient_id: pid,
        doctor_id: 'doc-stress-1',
        amount: 400_000,
        payment_method: 'card',
        status: 'completed',
        payment_date: '2026-12-05',
        created_at: '2026-12-05T10:00:00.000Z',
        updated_at: '2026-12-05T10:00:00.000Z',
      } as Payment)
    }

    const t0 = performance.now()
    const allBalances = calcAllPatientBalances(payments, treatments, implantCases)
    const ledger = buildClinicDoctorSharesReport({
      doctors: [doctor],
      patients,
      treatments,
      payments,
      labOrders: [],
      expenses: [],
      implantCases: [],
      implantCostItems: [],
      period: { start: '2026-12-01', end: '2026-12-31' },
    })
    const elapsedMs = performance.now() - t0

    expect(allBalances.byPatient.size).toBe(2000)
    expect(allBalances.totalOutstanding).toBe(5000 * 600_000)
    expect(ledger.reports[0].breakdown.finalDoctorShare).toBe(5000 * 500_000)
    expect(elapsedMs).toBeLessThan(1000)
  })
})
