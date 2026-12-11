import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import { createEncounter, createPatient, createPayment, createStaff, createTreatment, fetchDoctors } from '../lib/api'
import {
  calcAllPatientBalances,
  calcClinicCreditTotal,
  calcPatientBalance,
  checkOverpayment,
  describeFinancialStanding,
} from '../lib/finance'
import {
  basketTotal,
  buildMultiToothBasketItems,
  distinctTeeth,
  itemTotal,
  validateBasket,
} from '../lib/bulkTreatment'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'

const TEST_CLINIC_ID = 'clinic-test-treatments-billing'

describe('Real Treatments (Multi-Tooth/Multi-Procedure) & Billing (Underpayment/Overpayment)', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    setActivePrincipal({ id: 'test-owner-tb', clinic_id: TEST_CLINIC_ID, role: 'owner' })
  })

  it('expands multiple teeth and multiple different procedures into one basket with selectable status and computes doctor share', async () => {
    const first = buildMultiToothBasketItems(
      ['14', '15', '16'],
      { code: 'D2391', name: 'ترمیم کامپوزیت', defaultPrice: 3_500_000 },
      'completed',
      []
    )
    expect(first.added).toHaveLength(3)
    expect(first.skippedDuplicates).toHaveLength(0)

    const second = buildMultiToothBasketItems(
      ['26'],
      { code: 'D3330', name: 'عصب‌کشی مولر', defaultPrice: 6_000_000 },
      'completed',
      first.added
    )
    expect(second.added).toHaveLength(1)

    const third = buildMultiToothBasketItems(
      [],
      { code: 'D1110', name: 'جرم‌گیری کل دهان', defaultPrice: 2_000_000 },
      'planned',
      [...first.added, ...second.added]
    )
    expect(third.added).toHaveLength(1)
    expect(third.added[0].toothNumber).toBe('')
    expect(third.added[0].status).toBe('planned')

    const fullBasket = [...first.added, ...second.added, ...third.added]
    expect(validateBasket(fullBasket)).toBeNull()
    expect(distinctTeeth(fullBasket)).toBe(4)
    expect(basketTotal(fullBasket)).toBe(18_500_000)

    // Persist to real Dexie via createStaff + fetchDoctors and verify doctor share counts completed items only
    const staffDoc = await createStaff({
      full_name: 'مینا مازندرانی',
      role: 'doctor',
      phone: '09121110000',
      email: null,
      hire_date: '2026-01-01',
      salary: null,
      is_active: true,
      is_doctor: true,
      share_type: 'net_split',
      share_percentage: 40,
      fixed_share_amount: null,
      specialty: 'دندانپزشک عمومی',
      license_number: null,
      is_clinic_owner: false,
    })
    const docs = await fetchDoctors()
    const doc = docs[0]
    expect(doc).toBeTruthy()
    const docWithShareCfg = {
      ...doc,
      share_type: staffDoc.share_type,
      share_percentage: staffDoc.share_percentage,
      fixed_share_amount: staffDoc.fixed_share_amount,
    }
    const pat = await createPatient({
      first_name: 'سارا',
      last_name: 'کریمی',
      phone: '09121112233',
    })
    const enc = await createEncounter({
      patient_id: pat.id,
      doctor_id: doc.id,
      encounter_date: '2026-12-10',
      status: 'in_progress',
      chief_complaint: 'درمان چنددندانی',
    } as never)

    const persisted = []
    for (const item of fullBasket) {
      const tr = await createTreatment({
        clinic_id: TEST_CLINIC_ID,
        encounter_id: enc.id,
        patient_id: pat.id,
        doctor_id: doc.id,
        procedure_code: item.procedureCode,
        procedure_name: item.procedureName,
        procedure_category: null,
        tooth_number: item.toothNumber || null,
        tooth_surface: null,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        discount: item.discount,
        total_price: itemTotal(item),
        status: item.status || 'planned',
        notes: null,
      } as never)
      persisted.push(tr)
    }

    expect(persisted).toHaveLength(5)
    expect(persisted.filter((t) => t.status === 'completed')).toHaveLength(4)

    const summary = buildClinicDoctorSharesReport({
      doctors: [docWithShareCfg as never],
      treatments: persisted,
      encounters: [enc],
      labOrders: [],
      patients: [pat],
      expenses: [],
      period: { start: '2026-11-22', end: '2026-12-21' },
    })
    // 3 * 3.5M + 6M = 16.5M completed; 2M planned is excluded from share until completed
    expect(summary.reports).toHaveLength(1)
    expect(summary.reports[0].rows).toHaveLength(4)
    expect(summary.reports[0].breakdown.totalGrossWork).toBe(16_500_000)
    expect(summary.reports[0].breakdown.finalDoctorShare).toBe(6_600_000)
    expect(summary.reports[0].reconciliationDelta).toBe(0)
    expect(summary.reports[0].pendingTreatmentsCount).toBe(1)
  })

  it('supports partial payment (debtor), overpayment (credit/بستانکار), and advance deposit without mislabeling as تسویه کامل', async () => {
    const patDebtor = await createPatient({ first_name: 'علی', last_name: 'رضایی', phone: '09120001111' })
    const patOverpaid = await createPatient({ first_name: 'مریم', last_name: 'احمدی', phone: '09120002222' })
    const patAdvance = await createPatient({ first_name: 'محمد رضا', last_name: 'سمالی', phone: '09120003333' })

    const trDebtor = await createTreatment({
      clinic_id: TEST_CLINIC_ID,
      patient_id: patDebtor.id,
      procedure_name: 'عصب‌کشی',
      tooth_number: '16',
      quantity: 1,
      unit_price: 10_000_000,
      discount: 0,
      total_price: 10_000_000,
      status: 'completed',
    } as never)
    const payDebtor = await createPayment({
      patient_id: patDebtor.id,
      amount: 4_000_000,
      payment_method: 'cash',
      payment_date: '2026-12-10',
      status: 'completed',
    } as never)

    const trOver = await createTreatment({
      clinic_id: TEST_CLINIC_ID,
      patient_id: patOverpaid.id,
      procedure_name: 'ترمیم',
      tooth_number: '24',
      quantity: 1,
      unit_price: 10_000_000,
      discount: 0,
      total_price: 10_000_000,
      status: 'completed',
    } as never)
    const payOver = await createPayment({
      patient_id: patOverpaid.id,
      amount: 15_000_000,
      payment_method: 'transfer',
      payment_date: '2026-12-10',
      status: 'completed',
    } as never)

    const payAdvance = await createPayment({
      patient_id: patAdvance.id,
      amount: 50_000_000,
      payment_method: 'transfer',
      payment_date: '2026-12-10',
      status: 'completed',
    } as never)

    // 1. Underpayment -> debtor
    const balDebtor = calcPatientBalance([payDebtor], [trDebtor], [])
    expect(balDebtor.balance).toBe(6_000_000)
    const standingDebtor = describeFinancialStanding(balDebtor.balance)
    expect(standingDebtor.status).toBe('debtor')
    expect(standingDebtor.shortLabel).toBe('بدهکار')

    // 2. Overpayment -> credit (NOT تسویه کامل)
    const overCheck = checkOverpayment(15_000_000, 10_000_000)
    expect(overCheck.excess).toBe(5_000_000)
    expect(overCheck.message).toBeTruthy()
    const balOver = calcPatientBalance([payOver], [trOver], [])
    expect(balOver.balance).toBe(-5_000_000)
    const standingOver = describeFinancialStanding(balOver.balance)
    expect(standingOver.status).toBe('credit')
    expect(standingOver.shortLabel).toBe('بستانکار')
    expect(standingOver.label).not.toContain('تسویه کامل')

    // 3. Advance deposit with 0 treatments -> credit (NOT تسویه کامل)
    const balAdvance = calcPatientBalance([payAdvance], [], [])
    expect(balAdvance.balance).toBe(-50_000_000)
    const standingAdvance = describeFinancialStanding(balAdvance.balance)
    expect(standingAdvance.status).toBe('credit')
    expect(standingAdvance.amount).toBe(50_000_000)

    // 4. Clinic-wide summary separates totalOutstanding (debtors) and totalCredit (بستانکاران)
    const all = calcAllPatientBalances([payDebtor, payOver, payAdvance], [trDebtor, trOver], [])
    expect(all.totalOutstanding).toBe(6_000_000)
    expect(calcClinicCreditTotal(all.byPatient)).toBe(55_000_000)

    // 5. Exact settlement -> settled
    const standingSettled = describeFinancialStanding(0)
    expect(standingSettled.status).toBe('settled')
    expect(standingSettled.label).toBe('تسویه کامل')
  })
})
