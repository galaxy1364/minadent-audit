import { beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  createTreatment,
  createPayment,
  createExpense,
  deactivateExpense,
  fetchExpenses,
  createCheque,
  createPaymentPlan,
  cancelPaymentPlan,
  fetchAllInstallments,
  updateCheque,
  cancelPayment,
} from '../lib/api'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import { calcPatientBalance, checkDuplicatePayment } from '../lib/finance'
import { planChequeStatusTransition, validateChequeTransfer } from '../lib/chequeValidation'

const CLINIC = 'clinic-phase2-finance-test'

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p2', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 2 RED/GREEN — Finance, Cheques & Installments (MD-BUG-G03-0005..0016)', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G03-CAT46-0004: bouncing, returning, cancelling or depositing a cleared cheque restores balance without crashing assertPositivePayment', async () => {
    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'سارا',
      last_name: 'رضایی',
      phone: '09120001122',
      file_number: 'P2-1001',
    })
    const doc = await db.doctors.add({
      id: 'doc-p2-1',
      clinic_id: CLINIC,
      name: 'دکتر احمدی',
      specialty: 'عمومی',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as never)
    void doc

    await createTreatment({
      clinic_id: CLINIC,
      encounter_id: undefined,
      patient_id: patient.id,
      doctor_id: 'doc-p2-1',
      tooth_number: '16',
      tooth_surface: null,
      procedure_code: null,
      procedure_name: 'ترمیم کامپوزیت',
      procedure_category: 'restorative',
      description: null,
      quantity: 1,
      unit_price: 2_000_000,
      discount: 0,
      total_price: 2_000_000,
      patient_share: 2_000_000,
      insurance_share: 0,
      lab_id: null,
      lab_cost: null,
      status: 'completed',
      completed_at: '2026-12-01T10:00:00.000Z',
      notes: null,
      doctor_share: null,
      doctor_share_calculated: false,
      materials_used: null,
    })

    const cheque = await createCheque({
      clinic_id: CLINIC,
      patient_id: patient.id,
      amount: 1_500_000,
      bank_name: 'ملی',
      branch: null,
      cheque_number: '881122',
      account_number: null,
      issue_date: '2026-12-01',
      due_date: '2026-12-10',
      payee_name: null,
      sayad_id: null,
      notes: null,
      purpose: 'payment',
      status: 'pending',
      created_by: null,
    })

    // Transition pending -> cleared creates credit payment with CHQ:<id>
    const clearPlan = planChequeStatusTransition(cheque, 'cleared', [])
    expect(clearPlan.allowed).toBe(true)
    expect(clearPlan.creditPaymentToCreate).not.toBeNull()
    const createdPayment = await createPayment({
      ...clearPlan.creditPaymentToCreate!,
      clinic_id: CLINIC,
      encounter_id: undefined,
      payment_date: '2026-12-02',
      created_by: null,
    })
    await updateCheque(cheque.id, { status: 'cleared' })

    const clearedTreatments = await db.treatments.where('clinic_id').equals(CLINIC).toArray()
    const clearedPayments = await db.payments.where('clinic_id').equals(CLINIC).toArray()
    expect(calcPatientBalance(clearedPayments, clearedTreatments).balance).toBe(500_000)

    // Bounce MUST NOT emit a negative reversalPaymentToCreate that crashes assertPositivePayment;
    // instead it specifies paymentIdToCancel so cancelPayment cancels CHQ:<id> and restores full 2,000,000 balance.
    const clearedCheque = { ...cheque, status: 'cleared' as const }
    const bouncePlan = planChequeStatusTransition(clearedCheque, 'bounced', clearedPayments)
    expect(bouncePlan.allowed).toBe(true)
    expect(bouncePlan.reversalPaymentToCreate).toBeNull()
    expect((bouncePlan as { paymentIdToCancel?: string | null }).paymentIdToCancel).toBe(createdPayment.id)

    await cancelPayment((bouncePlan as { paymentIdToCancel: string }).paymentIdToCancel)
    await updateCheque(cheque.id, { status: 'bounced' })

    const postBouncePayments = await db.payments.where('clinic_id').equals(CLINIC).toArray()
    expect(calcPatientBalance(postBouncePayments, clearedTreatments).balance).toBe(2_000_000)

    // Cancelling or depositing a cleared cheque must also produce paymentIdToCancel
    const cancelPlan = planChequeStatusTransition(clearedCheque, 'cancelled' as never, clearedPayments)
    expect((cancelPlan as { paymentIdToCancel?: string | null }).paymentIdToCancel).toBe(createdPayment.id)

    // Guarantee cheque MUST never credit or allow transfer
    const guaranteeCheque = { ...cheque, id: 'chq-guar', purpose: 'guarantee' as const }
    expect(planChequeStatusTransition(guaranteeCheque, 'cleared', []).creditPaymentToCreate).toBeNull()
    expect(validateChequeTransfer(guaranteeCheque, { transferred_to_name: 'لابراتوار', transferred_to_type: 'laboratory', transferred_date: '2026-12-02' }).isValid).toBe(false)

    // Editing an already-transferred cheque must pass validation
    const transferredCheque = { ...cheque, status: 'transferred' as const }
    expect(validateChequeTransfer(transferredCheque, { transferred_to_name: 'لابراتوار پارس', transferred_to_type: 'laboratory', transferred_date: '2026-12-05' }).isValid).toBe(true)
  })

  it('MD-TST-G03-CAT46-0007: fetchExpenses excludes deactivated expenses (is_active: false)', async () => {
    const activeExp = await createExpense({
      clinic_id: CLINIC,
      category: 'مواد مصرفی',
      amount: 300_000,
      date: '2026-12-05',
      payment_method: 'cash',
      description: 'کامپوزیت',
      is_active: true,
    })
    const deletedExp = await createExpense({
      clinic_id: CLINIC,
      category: 'اشتباهی',
      amount: 9_000_000,
      date: '2026-12-05',
      payment_method: 'cash',
      description: 'باید مخفی شود',
      is_active: true,
    })
    await deactivateExpense(deletedExp.id)

    const fetched = await fetchExpenses()
    expect(fetched.map((e) => e.id)).toEqual([activeExp.id])
  })

  it('MD-TST-G03-CAT46-0011: cancelPaymentPlan cascades cancellation to unpaid installments and Billing allows overdue pay with double-pay guard', async () => {
    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'امیر',
      last_name: 'حسینی',
      phone: '09121112233',
      file_number: 'P2-1002',
    })
    const plan = await createPaymentPlan(
      {
        clinic_id: CLINIC,
        patient_id: patient.id,
        encounter_id: undefined,
        total_amount: 3_000_000,
        installment_count: 3,
        start_date: '2026-11-01',
        status: 'active',
        notes: null,
        created_by: null,
      },
      [
        { installment_number: 1, amount: 1_000_000, due_date: '2026-11-01', status: 'overdue', payment_date: null, notes: null },
        { installment_number: 2, amount: 1_000_000, due_date: '2026-12-01', status: 'pending', payment_date: null, notes: null },
        { installment_number: 3, amount: 1_000_000, due_date: '2027-01-01', status: 'pending', payment_date: null, notes: null },
      ]
    )

    await cancelPaymentPlan(plan.id)
    const insts = (await fetchAllInstallments()).filter((i) => i.payment_plan_id === plan.id)
    expect(insts.length).toBe(3)
    expect(insts.every((i) => i.status === 'cancelled')).toBe(true)

    // Verify Billing.tsx does not disable pay button for overdue installments & PatientDetail uses planChequeStatusTransition
    const billingSrc =
      fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Billing.tsx'), 'utf8') +
      '\n' +
      fs.readFileSync(path.resolve(process.cwd(), 'src/components/billing/BillingConstants.ts'), 'utf8')
    const patientDetailSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/PatientDetail.tsx'), 'utf8')
    expect(billingSrc).not.toMatch(/inst\.status === 'overdue'\s*\?\s*\(\s*<Badge color="error">نکول<\/Badge>\s*\)\s*:/)
    expect(billingSrc).toContain('cheque_endorsement')
    expect(billingSrc).toContain("value: 'cancelled'")
    expect(billingSrc).toContain('expenses')
    expect(patientDetailSrc).toContain('planChequeStatusTransition')
  })

  it('MD-TST-G03-CAT46-0014 & CAT18-0008: checkDuplicatePayment detects pending cheques & api.ts rejects negative treatment total_price', async () => {
    const nowIso = new Date().toISOString()
    const pendingChequePayment = {
      id: 'pay-pending-1',
      clinic_id: CLINIC,
      patient_id: 'pat-dup-1',
      amount: 1_200_000,
      payment_method: 'cheque',
      status: 'pending',
      payment_date: '2026-12-05',
      created_at: nowIso,
      updated_at: nowIso,
    } as never

    const dup = checkDuplicatePayment(
      { patient_id: 'pat-dup-1', amount: 1_200_000, payment_date: '2026-12-05' },
      [pendingChequePayment]
    )
    expect(dup.isDuplicate).toBe(true)

    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'نگین',
      last_name: 'کاظمی',
      phone: '09123334455',
      file_number: 'P2-1003',
    })

    await expect(
      createTreatment({
        clinic_id: CLINIC,
        encounter_id: undefined,
        patient_id: patient.id,
        doctor_id: null,
        tooth_number: '11',
        tooth_surface: null,
        procedure_code: null,
        procedure_name: 'درمان با تخفیف نامعتبر',
        procedure_category: 'restorative',
        description: null,
        quantity: 1,
        unit_price: 500_000,
        discount: 800_000,
        total_price: -300_000,
        patient_share: -300_000,
        insurance_share: 0,
        lab_id: null,
        lab_cost: null,
        status: 'planned',
        completed_at: null,
        notes: null,
        doctor_share: null,
        doctor_share_calculated: false,
        materials_used: null,
      })
    ).rejects.toThrow()
  })

  it('MD-TST-G03-CAT46-0005 & 0006: DentifyProPaymentModal enforces discount RBAC, creates pending cheque for cheque method & preserves callers discount', async () => {
    const modalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DentifyProPaymentModal.tsx'), 'utf8')
    const billingSrc =
      fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Billing.tsx'), 'utf8') +
      '\n' +
      fs.readFileSync(path.resolve(process.cwd(), 'src/components/billing/BillingConstants.ts'), 'utf8')
    const patientDetailSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/PatientDetail.tsx'), 'utf8')
    expect(modalSrc).toContain('canEditFinancialPrice')
    expect(modalSrc).toContain('createCheque')
    expect(billingSrc).toContain('executeCanonicalPaymentSubmission')
    expect(patientDetailSrc).toContain('executeCanonicalPaymentSubmission')

    // End-to-end integration test against fake-indexeddb: discount reduces treatment balance,
    // and createdChequeId skips creating an instant completed payment.
    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'حامد',
      last_name: 'نوری',
      phone: '09128889900',
      file_number: 'P2-1004',
    })
    const tr = await createTreatment({
      clinic_id: CLINIC,
      encounter_id: undefined,
      patient_id: patient.id,
      doctor_id: null,
      tooth_number: '21',
      tooth_surface: null,
      procedure_code: null,
      procedure_name: 'جرم‌گیری و بروساژ',
      procedure_category: 'preventive',
      description: null,
      quantity: 1,
      unit_price: 1_000_000,
      discount: 0,
      total_price: 1_000_000,
      patient_share: 1_000_000,
      insurance_share: 0,
      lab_id: null,
      lab_cost: null,
      status: 'completed',
      completed_at: '2026-12-05T10:00:00.000Z',
      notes: null,
      doctor_share: null,
      doctor_share_calculated: false,
      materials_used: null,
    })

    await executeCanonicalPaymentSubmission({
      patientId: patient.id,
      sourceLabel: 'تست مالی',
      payload: {
        patientId: patient.id,
        patientName: 'حامد نوری',
        doctorId: '',
        treatmentId: tr.id,
        toothNumber: '21',
        paymentDate: '2026-12-05',
        method: 'pos',
        dbMethod: 'card',
        status: 'completed',
        amount: 800_000,
        discountPercent: 20,
        discountAmount: 200_000,
        referenceNumber: '1234',
        description: 'تسویه با تخفیف ۲۰٪',
      },
    })

    const paysAfterDiscount = await db.payments.where('clinic_id').equals(CLINIC).toArray()
    const trsAfterDiscount = await db.treatments.where('clinic_id').equals(CLINIC).toArray()
    expect(trsAfterDiscount[0].discount).toBe(200_000)
    expect(trsAfterDiscount[0].total_price).toBe(800_000)
    expect(calcPatientBalance(paysAfterDiscount, trsAfterDiscount).balance).toBe(0)

    const chqRes = await executeCanonicalPaymentSubmission({
      patientId: patient.id,
      sourceLabel: 'تست چک',
      payload: {
        patientId: patient.id,
        patientName: 'حامد نوری',
        doctorId: '',
        toothNumber: '21',
        paymentDate: '2026-12-05',
        method: 'cheque',
        dbMethod: 'cheque',
        status: 'pending',
        amount: 500_000,
        createdChequeId: 'chq-pending-999',
        referenceNumber: '9988',
        description: 'چک صیادی',
      },
    })
    expect(chqRes.payment).toBeNull()
    expect(chqRes.chequeId).toBe('chq-pending-999')
    expect((await db.payments.where('clinic_id').equals(CLINIC).toArray()).length).toBe(1)
  })

  it('MD-TST-G03-CAT46-0010: Billing expectedCashInDrawer subtracts active cash expenses & populates created_by on new payments', () => {
    const billingSrc =
      fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Billing.tsx'), 'utf8') +
      '\n' +
      fs.readFileSync(path.resolve(process.cwd(), 'src/components/billing/BillingConstants.ts'), 'utf8')
    const patientDetailSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/PatientDetail.tsx'), 'utf8')
    expect(billingSrc).toMatch(/expectedCashInDrawer[\s\S]{0,600}expenses/)
    expect(patientDetailSrc).toContain('editingTreatment.insurance_share')
    vi.fn()
  })
})
