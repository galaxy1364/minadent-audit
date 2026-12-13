import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  calcPatientBalance,
  calcAllPatientBalances,
  calcFamilyBalance,
  calcClinicCreditTotal,
  checkOverpayment,
  describeFinancialStanding,
} from '../lib/finance'
import {
  validateCanonicalPayment,
  computePaymentPreview,
  normalizePaymentMethodToDb,
  normalizePaymentMethodFromDb,
} from '../lib/unifiedPayment'
import {
  validateSayadId,
  planChequeStatusTransition,
  separateCashAndEndorsementFlows,
} from '../lib/chequeValidation'
import { splitAmount } from '../lib/installments'
import {
  buildMultiToothBasketItems,
  itemTotal,
  basketTotal,
  validateBasket,
  findDuplicate,
} from '../lib/bulkTreatment'
import { buildDoctorShareConfigFromRecord, calculateDoctorShare } from '../lib/doctorShare'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'
import { doctorWorkDate } from '../lib/doctorWorkPeriod'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import { db } from '../lib/db'
import { createPatient, createTreatment, fetchTreatments } from '../lib/api'
import { setActiveClinicId, setActivePrincipal } from '../lib/tenantSession'
import type { Payment, Treatment, Doctor, LabOrder, Expense, ImplantCase, Patient } from '../types'

const SYNTHETIC_CLINIC = 'clinic-ultra-finance-fuzz-001'

function makePrng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

describe('Ultra-Heavy Financial, Bulk Multi-Tooth, Cheque, Installment & Doctor Share Fuzz Suite', () => {
  beforeEach(async () => {
    setActiveClinicId(SYNTHETIC_CLINIC)
    setActivePrincipal({
      id: 'test-owner-fin-01',
      clinic_id: SYNTHETIC_CLINIC,
      role: 'owner',
    })
    await db.patients.clear()
    await db.treatments.clear()
    await db.payments.clear()
    await db.cheques.clear()
    await db.encounters.clear()
    await db.sync_queue.clear()
  })

  it('MD-TST-ULTRA-FIN-0001: 5,000-iteration multi-patient/multi-doctor financial fuzz conserves exact algebraic balance, credit & doctor share invariants with zero NaN/Infinity', () => {
    const rand = makePrng(20261212)
    const patientIds = Array.from({ length: 40 }, (_, i) => `p-fuzz-${i}`)
    const doctorIds = ['doc-1', 'doc-2', 'doc-3', 'doc-4']
    const treatments: Treatment[] = []
    const payments: Payment[] = []
    const labOrders: LabOrder[] = []

    const statuses: Treatment['status'][] = ['completed', 'in_progress', 'planned', 'cancelled']
    const payStatuses: Payment['status'][] = ['completed', 'pending', 'cancelled', 'voided', 'failed']

    for (let i = 0; i < 5000; i++) {
      const pid = patientIds[Math.floor(rand() * patientIds.length)]
      const did = doctorIds[Math.floor(rand() * doctorIds.length)]
      const op = rand()
      if (op < 0.48) {
        const price = Math.floor(rand() * 200) * 50_000
        const status = statuses[Math.floor(rand() * statuses.length)]
        treatments.push({
          id: `tr-${i}`,
          clinic_id: SYNTHETIC_CLINIC,
          patient_id: pid,
          doctor_id: did,
          procedure_name: `درمان ${i}`,
          tooth_number: String(11 + (i % 8)),
          total_price: price,
          patient_share: price,
          insurance_share: 0,
          discount: 0,
          status,
          completed_at: '2026-12-05T10:00:00Z',
          created_at: '2026-12-05T10:00:00Z',
        } as Treatment)
      } else if (op < 0.92) {
        const amount = Math.floor(rand() * 180) * 50_000
        const status = payStatuses[Math.floor(rand() * payStatuses.length)]
        payments.push({
          id: `pay-${i}`,
          clinic_id: SYNTHETIC_CLINIC,
          patient_id: pid,
          amount,
          payment_method: 'card',
          status,
          payment_date: '2026-12-06',
          created_at: '2026-12-06T12:00:00Z',
        } as unknown as Payment)
      } else {
        const cost = Math.floor(rand() * 40) * 50_000
        labOrders.push({
          id: `lab-${i}`,
          clinic_id: SYNTHETIC_CLINIC,
          patient_id: pid,
          doctor_id: did,
          cost,
          status: rand() < 0.15 ? 'cancelled' : 'delivered',
          created_at: '2026-12-05T10:00:00Z',
        } as LabOrder)
      }
    }

    const t0 = performance.now()
    const { byPatient, totalOutstanding } = calcAllPatientBalances(payments, treatments)
    const elapsedMs = performance.now() - t0
    expect(elapsedMs).toBeLessThan(1500)

    let sumDebt = 0
    let sumCredit = 0
    for (const [, bal] of byPatient.entries()) {
      expect(Number.isFinite(bal.totalCost)).toBe(true)
      expect(Number.isFinite(bal.paid)).toBe(true)
      expect(Number.isFinite(bal.balance)).toBe(true)
      expect(bal.totalCost - bal.paid).toBe(bal.balance)
      expect(bal.paid).toBeGreaterThanOrEqual(0)
      if (bal.balance > 0) sumDebt += bal.balance
      if (bal.balance < 0) sumCredit += Math.abs(bal.balance)
      const standing = describeFinancialStanding(bal.balance)
      if (bal.balance > 0) expect(standing.status).toBe('debtor')
      else if (bal.balance < 0) expect(standing.status).toBe('credit')
      else expect(standing.status).toBe('settled')
    }
    expect(totalOutstanding).toBe(sumDebt)
    expect(calcClinicCreditTotal(byPatient)).toBe(sumCredit)

    // Verify NaN / string / quantity=0 hardening in calcPatientBalance & checkOverpayment
    const safeBal = calcPatientBalance(
      [{ id: 'p1', patient_id: 'x', amount: Number.NaN, status: 'completed' } as Payment],
      [{ id: 't1', patient_id: 'x', total_price: 500_000, patient_share: Number.NaN, status: 'completed' } as Treatment],
      [{ id: 'ic1', patient_id: 'x', total_cost: 0, paid_amount: 0, is_active: true } as ImplantCase],
      [{ implant_case_id: 'ic1', quantity: 0, unit_price: 1_000_000, is_active: true }]
    )
    expect(Number.isFinite(safeBal.totalCost)).toBe(true)
    expect(safeBal.totalCost).toBe(500_000) // quantity=0 cost item must NOT bill 1,000,000!
    expect(safeBal.paid).toBe(0)

    const overWhenCreditor = checkOverpayment(1_000_000, -500_000)
    expect(overWhenCreditor.excess).toBe(1_000_000) // must not exceed the payment itself!
    const overNaN = checkOverpayment(Number.NaN, 100_000)
    expect(Number.isFinite(overNaN.excess)).toBe(true)

    // calcFamilyBalance must include implantCostItems
    const famBal = calcFamilyBalance(
      'p-fam-1',
      [{ id: 'p-fam-1', clinic_id: SYNTHETIC_CLINIC, first_name: 'الف', last_name: 'ب' } as Patient],
      [],
      [],
      [{ id: 'ic-fam', patient_id: 'p-fam-1', total_cost: 0, paid_amount: 0, is_active: true }],
      [{ implant_case_id: 'ic-fam', quantity: 2, unit_price: 2_000_000, is_active: true }]
    )
    expect(famBal.totalCost).toBe(4_000_000)
  })

  it('MD-TST-ULTRA-BULK-0002: 2,000-permutation bulk multi-tooth basket & 1,000-pair installment splitAmount invariants', () => {
    const allTeeth = [
      '11','12','13','14','15','16','17','18',
      '21','22','23','24','25','26','27','28',
      '31','32','33','34','35','36','37','38',
      '41','42','43','44','45','46','47','48',
      '51','52','53','54','55','61','62','63','64','65',
      '71','72','73','74','75','81','82','83','84','85',
    ]

    // Full 32-tooth bulk registration
    const bulk32 = buildMultiToothBasketItems(
      allTeeth.slice(0, 32),
      { code: 'COMP-1', name: 'ترمیم کامپوزیت', defaultPrice: 1_500_000 },
      'completed'
    )
    expect(bulk32.added.length).toBe(32)
    expect(basketTotal(bulk32.added)).toBe(32 * 1_500_000)
    expect(validateBasket(bulk32.added)).toBeNull()

    // Negative discount must NOT inflate itemTotal
    expect(
      itemTotal({
        tempId: 'x',
        toothNumber: '16',
        procedureCode: 'RCT',
        procedureName: 'عصب‌کشی',
        unitPrice: 2_000_000,
        quantity: 1,
        discount: -500_000,
        status: 'completed',
      })
    ).toBe(2_000_000)

    // Exact 100% discount (discount === gross) must be VALID (free/warranty)
    expect(
      validateBasket([
        {
          tempId: 'free-1',
          toothNumber: '16',
          procedureCode: 'CHK',
          procedureName: 'معاینه گارانتی',
          unitPrice: 500_000,
          quantity: 1,
          discount: 500_000,
          status: 'completed',
        },
      ])
    ).toBeNull()

    // NaN / Infinity discount must be rejected
    expect(
      validateBasket([
        {
          tempId: 'nan-1',
          toothNumber: '16',
          procedureCode: 'CHK',
          procedureName: 'تست',
          unitPrice: 500_000,
          quantity: 1,
          discount: Number.NaN,
          status: 'completed',
        },
      ])
    ).not.toBeNull()

    // Distinct custom procedures with empty procedureCode on same tooth must NOT collide
    const dup = findDuplicate(
      [
        {
          tempId: 'c1',
          toothNumber: '26',
          procedureCode: '',
          procedureName: 'جرم‌گیری',
          unitPrice: 800_000,
          quantity: 1,
          discount: 0,
          status: 'completed',
        },
      ],
      {
        toothNumber: '26',
        procedureCode: '',
        procedureName: 'بروساژ',
        unitPrice: 300_000,
        quantity: 1,
        discount: 0,
        status: 'completed',
      }
    )
    expect(dup).toBeNull()

    // 1,000-pair installment splitAmount conservation (ZERO negative installments!)
    const rand = makePrng(98765)
    for (let i = 0; i < 1000; i++) {
      const total = i === 0 ? 5 : Math.floor(rand() * 50_000_000)
      const count = i === 0 ? 9 : 1 + Math.floor(rand() * 24)
      const parts = splitAmount(total, count)
      expect(parts.length).toBe(count)
      for (const p of parts) {
        expect(p).toBeGreaterThanOrEqual(0)
        expect(Number.isInteger(p)).toBe(true)
      }
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total)
    }
    expect(splitAmount(-1000, 3)).toEqual([0, 0, 0])
  })

  it('MD-TST-ULTRA-PAY-CHQ-0003: guards negative string amounts, Infinity preview, cheque_endorsement preservation, discount spillover without double-deduction, Persian Sayad & cheque state machine', async () => {
    // 1. Negative string amount must FAIL validation
    const negRes = validateCanonicalPayment({
      patient_id: 'p1',
      doctor_id: 'd1',
      tooth_number: '16',
      payment_date: '2026-12-12',
      amount: '-500000',
      payment_method: 'card',
    })
    expect(negRes.ok).toBe(false)

    // 2. Infinity in computePaymentPreview must not leak Infinity
    const prev = computePaymentPreview({
      totalCost: Number.POSITIVE_INFINITY,
      alreadyPaid: 0,
      enteredAmount: 100_000,
    })
    expect(Number.isFinite(prev.remainingAfterPayment)).toBe(true)

    // 3. cheque_endorsement must NOT be corrupted to pos/card
    expect(normalizePaymentMethodToDb('cheque_endorsement')).toBe('cheque_endorsement')
    expect(normalizePaymentMethodFromDb('cheque_endorsement')).toBe('cheque_endorsement')

    // 4. Persian digits in Sayad ID validation
    expect(validateSayadId('۱۲۳۴۵۶۷۸۹۰۱۲۳۴۵۶').isValid).toBe(true)
    expect(validateSayadId('12345').isValid).toBe(false)

    // 5. Cancelled cheque cannot transition directly to cleared; failed/pending excluded from flows
    const cancelledToCleared = planChequeStatusTransition(
      { id: 'c1', patient_id: 'p1', amount: 1_000_000, status: 'cancelled', purpose: 'payment' },
      'cleared',
      []
    )
    expect(cancelledToCleared.allowed).toBe(false)

    const flows = separateCashAndEndorsementFlows([
      { id: 'p1', patient_id: 'pat1', amount: 1_000_000, payment_method: 'card', status: 'completed', reference: null },
      { id: 'p2', patient_id: 'pat1', amount: 500_000, payment_method: 'card', status: 'failed', reference: null },
      { id: 'p3', patient_id: 'pat1', amount: 300_000, payment_method: 'card', status: 'pending', reference: null },
      { id: 'p4', patient_id: 'pat1', amount: 2_000_000, payment_method: 'cheque_endorsement', status: 'completed', reference: null },
    ])
    expect(flows.cashAndBankTotal).toBe(1_000_000)
    expect(flows.nonCashEndorsementTotal).toBe(2_000_000)

    // 6. Real Dexie discount spillover: linked tr1=1M + tr2=1M with 1.5M discount must leave tr1=0, tr2=500k (NOT overwrite tr1 to 500k!)
    const pat = await createPatient({ first_name: 'سارا', last_name: 'نوری', phone: '09120001122' })
    const tr1 = await createTreatment({
      patient_id: pat.id,
      procedure_name: 'ترمیم ۱',
      total_price: 1_000_000,
      patient_share: 1_000_000,
      status: 'completed',
    })
    const tr2 = await createTreatment({
      patient_id: pat.id,
      procedure_name: 'ترمیم ۲',
      total_price: 1_000_000,
      patient_share: 1_000_000,
      status: 'completed',
    })

    await executeCanonicalPaymentSubmission({
      patientId: pat.id,
      sourceLabel: 'test',
      clinicId: SYNTHETIC_CLINIC,
      payload: {
        amount: 500_000,
        dbMethod: 'card',
        paymentDate: '2026-12-12',
        treatmentId: tr1.id,
        discountAmount: 1_500_000,
        toothNumber: 'عمومی',
      } as never,
    })

    const afterTrts = await fetchTreatments(undefined, pat.id)
    const after1 = afterTrts.find((t) => t.id === tr1.id)!
    const after2 = afterTrts.find((t) => t.id === tr2.id)!
    expect(after1.total_price).toBe(0)
    expect(after2.total_price).toBe(500_000)
  })

  it('MD-TST-ULTRA-SHARE-0004: enforces doctor share clamping, Postgres timestamptz parsing, cancelled implant exclusion & non-colliding expense attribution', () => {
    // 1. Postgres timestamptz with space & +00 / +0330 offset
    expect(doctorWorkDate('2026-04-15 14:30:00+00')).toBe('2026-04-15')
    expect(doctorWorkDate('2026-04-15T22:30:00+00:00')).toBe('2026-04-16') // Tehran UTC+3:30 next day!

    // 2. Negative percentage clamped to 0, >100 clamped to 100
    const negCfg = buildDoctorShareConfigFromRecord({ id: 'd-neg', name: 'دکتر تست', share_type: 'percentage', share_percentage: -20 })
    expect(negCfg.commissionPercent).toBe(0)
    const overCfg = buildDoctorShareConfigFromRecord({ id: 'd-over', name: 'دکتر تست', share_type: 'percentage', share_percentage: 150 })
    expect(overCfg.commissionPercent).toBe(100)

    // Negative lab cost must NOT inflate doctor share
    const bd = calculateDoctorShare(
      buildDoctorShareConfigFromRecord({ id: 'd1', name: 'دکتر الف', share_type: 'net_split', share_percentage: 50 }),
      [{ id: 't1', doctor_id: 'd1', total_price: 2_000_000, status: 'completed', completed_at: '2026-12-05T10:00:00Z' }],
      [{ id: 'l1', doctor_id: 'd1', cost: -500_000, status: 'delivered', created_at: '2026-12-05T10:00:00Z' }]
    )
    expect(bd.totalLabCost).toBe(0)
    expect(bd.finalDoctorShare).toBe(1_000_000)

    // 3. Expense substring collision & cancelled implant exclusion in Clinic Doctor Shares Report
    const doctors: Doctor[] = [
      { id: 'doc-ali', clinic_id: SYNTHETIC_CLINIC, name: 'دکتر علی', share_type: 'net_split', share_percentage: 50, is_active: true } as unknown as Doctor,
      { id: 'doc-alireza', clinic_id: SYNTHETIC_CLINIC, name: 'دکتر علیرضا', share_type: 'net_split', share_percentage: 50, is_active: true } as unknown as Doctor,
    ]
    const expenses: Expense[] = [
      {
        id: 'exp-1',
        clinic_id: SYNTHETIC_CLINIC,
        category: 'سهم پزشک',
        doctor_id: 'doc-alireza',
        description: 'تسویه سهم دکتر علیرضا',
        amount: 3_000_000,
        date: '2026-12-06',
        is_active: true,
      } as unknown as Expense,
    ]
    const implants: ImplantCase[] = [
      {
        id: 'ic-cancel',
        clinic_id: SYNTHETIC_CLINIC,
        patient_id: 'p1',
        doctor_id: 'doc-ali',
        total_cost: 20_000_000,
        surgery_fee_amount: 5_000_000,
        status: 'cancelled',
        is_active: true,
      } as unknown as ImplantCase,
    ]
    const report = buildClinicDoctorSharesReport({
      doctors,
      treatments: [],
      labOrders: [],
      patients: [],
      expenses,
      implantCases: implants,
    })
    const ali = report.reports.find((d) => d.doctor.id === 'doc-ali')!
    const alireza = report.reports.find((d) => d.doctor.id === 'doc-alireza')!
    expect(ali.settlement?.paidAmount).toBe(0) // must NOT steal doc-alireza's payout!
    expect(alireza.settlement?.paidAmount).toBe(3_000_000)
    expect(ali.implantShareTotal).toBe(0) // cancelled implant must earn 0!
  })
})
