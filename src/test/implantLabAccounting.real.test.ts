import { beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  createImplantCase,
  createImplantCostItem,
  cancelImplantCase,
  createLabOrder,
  createPayment,
} from '../lib/api'
import { calcPatientBalance } from '../lib/finance'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'

const CLINIC = 'clinic-phase2-implant-lab'

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p2', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 2 RED/GREEN — Implant & Lab Accounting (MD-BUG-G03-0013..0014)', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G03-CAT46-0012: lab payment records Expense instead of Patient Payment & implant lab orders are NOT double-deducted from surgeon share', async () => {
    const labSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Laboratory.tsx'), 'utf8')
    // Laboratory pay flow must createExpense, NOT createPayment (which records patient income)
    expect(labSrc).toContain('createExpense')
    expect(labSrc).not.toMatch(/const created = await createPayment\(/)

    const doctor = {
      id: 'doc-surg-1',
      clinic_id: CLINIC,
      name: 'دکتر جراح الف',
      specialty: 'جراحی فک و صورت',
      share_type: 'percentage_after_lab',
      share_percentage: 60,
      is_active: true,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    } as never
    await db.doctors.put(doctor)

    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'رضا',
      last_name: 'محمدی',
      phone: '09125556677',
      file_number: 'P2-2001',
    })

    const labOrder = await createLabOrder({
      clinic_id: CLINIC,
      patient_id: patient.id,
      doctor_id: 'doc-surg-1',
      treatment_id: null,
      lab_id: null,
      work_type: 'روکش ایمپلنت زیرکونیا',
      tooth_number: '36',
      shade: 'A2',
      cost: 2_000_000,
      status: 'delivered',
      sent_date: '2026-12-02',
      due_date: '2026-12-08',
      notes: null,
    } as never)

    const implantCase = await createImplantCase({
      clinic_id: CLINIC,
      patient_id: patient.id,
      doctor_id: 'doc-surg-1',
      tooth_number: '36',
      brand: 'Straumann',
      model: null,
      diameter: null,
      length: null,
      surgery_date: '2026-12-02',
      total_cost: 20_000_000,
      paid_amount: 20_000_000,
      warranty_years: 10,
      notes: null,
      lab_order_id: labOrder.id,
      surgery_fee_mode: 'formula',
      stage: 'surgery_done',
    } as never)

    const report = buildClinicDoctorSharesReport({
      doctors: [doctor],
      patients: [patient],
      treatments: [],
      payments: [],
      labOrders: [labOrder],
      expenses: [],
      implantCases: [implantCase],
      implantCostItems: [],
      period: { start: '2026-12-01', end: '2026-12-31' },
    })

    const docReport = report.reports[0]
    expect(docReport.implantRows.length).toBe(1)
    // Net base = 20,000,000 - 2,000,000 (labOrder) = 18,000,000; 60% = 10,800,000
    // Must NOT also deduct 2,000,000 * 60% = 1,200,000 a second time in unlinkedLabShareDeduction!
    expect(docReport.unlinkedLabShareDeduction).toBe(0)
    expect(docReport.implantRows[0].feeAmount).toBe(10_800_000)
    expect(docReport.implantShareTotal).toBe(10_800_000)
  })

  it('MD-TST-G03-CAT46-0013: calcPatientBalance excludes archived/cancelled implants, adds active implant_cost_items, and preserves paid_amount on edit', async () => {
    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'مریم',
      last_name: 'احمدی',
      phone: '09127778899',
      file_number: 'P2-2002',
    })

    const activeCase = await createImplantCase({
      clinic_id: CLINIC,
      patient_id: patient.id,
      doctor_id: null,
      tooth_number: '46',
      brand: 'Osstem',
      model: null,
      diameter: null,
      length: null,
      surgery_date: '2026-12-03',
      total_cost: 15_000_000,
      paid_amount: 0,
      warranty_years: 5,
      notes: null,
      stage: 'planned',
    })

    const archivedCase = await createImplantCase({
      clinic_id: CLINIC,
      patient_id: patient.id,
      doctor_id: null,
      tooth_number: '14',
      brand: 'Osstem',
      model: null,
      diameter: null,
      length: null,
      surgery_date: '2026-12-03',
      total_cost: 12_000_000,
      paid_amount: 0,
      warranty_years: 5,
      notes: null,
      stage: 'planned',
    })
    await cancelImplantCase(archivedCase.id)

    const boneGraft = await createImplantCostItem({
      clinic_id: CLINIC,
      implant_case_id: activeCase.id,
      kind: 'bone_graft',
      label: 'پودر استخوان',
      variant: null,
      quantity: 2,
      unit_price: 1_500_000,
      doctor_id: null,
      is_active: true,
      notes: null,
    })

    await createPayment({
      clinic_id: CLINIC,
      patient_id: patient.id,
      encounter_id: null,
      implant_case_id: activeCase.id,
      treatment_id: null,
      doctor_id: null,
      amount: 5_000_000,
      payment_method: 'card',
      status: 'completed',
      payment_date: '2026-12-04',
      reference: null,
      notes: null,
    } as never)

    const cases = await db.implant_cases.where('clinic_id').equals(CLINIC).toArray()
    const payments = await db.payments.where('clinic_id').equals(CLINIC).toArray()
    const costItems = [boneGraft]

    // Active case = 15,000,000 + 2*1,500,000 = 18,000,000; cancelled case = 0; paid = 5,000,000 -> balance = 13,000,000
    const fin = (calcPatientBalance as unknown as (p: unknown, t: unknown, ic: unknown, ici?: unknown) => { balance: number; totalCost: number; paid: number })(
      payments,
      [],
      cases,
      costItems
    )
    expect(fin.totalCost).toBe(18_000_000)
    expect(fin.paid).toBe(5_000_000)
    expect(fin.balance).toBe(13_000_000)

    // Implants.tsx must settle surgery into 'سهم پزشک' and NOT allow editingCase form to overwrite paid_amount
    const implantsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Implants.tsx'), 'utf8')
    expect(implantsSrc).not.toContain("category: 'دستمزد جراحی ایمپلنت'")
  })
})
