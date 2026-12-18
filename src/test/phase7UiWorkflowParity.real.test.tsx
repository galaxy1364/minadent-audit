import React from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  createEncounter,
  createTreatment,
  fetchEncounters,
} from '../lib/api'
import { groupPatientTreatments } from '../lib/patientTreatmentGroups'
import { buildDoctorLedger } from '../lib/doctorLedger'
import { CardFinanceBar, CardToothAndProcedure, PriceDisplay } from '../components/UnifiedCardSlots'
import { PatientDoctorLedgerTab } from '../components/patient-detail/PatientDoctorLedgerTab'
import { PatientCompleteLedger } from '../components/PatientCompleteLedger'
import { TreatmentNestedDetailDrawer } from '../components/TreatmentNestedDetailDrawer'
import { LabOrderNestedDetailDrawer } from '../components/LabOrderNestedDetailDrawer'
import type { Cheque, Doctor, LabOrder, Payment, Treatment } from '../types'

const CLINIC = 'clinic-phase7-parity'
const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

const makeTreatment = (overrides: Partial<Treatment> = {}): Treatment => ({
  id: 't-1',
  clinic_id: CLINIC,
  encounter_id: 'e-1',
  patient_id: 'p-1',
  doctor_id: 'd-1',
  procedure_code: 'P1',
  procedure_name: 'ترمیم کامپوزیت',
  description: null,
  tooth_number: '16',
  tooth_surface: null,
  unit_price: 2000000,
  quantity: 1,
  discount: 0,
  total_price: 2000000,
  patient_share: 2000000,
  insurance_share: 0,
  lab_id: null,
  lab_cost: null,
  status: 'completed',
  completed_at: '2026-12-10',
  notes: null,
  procedure_category: null,
  doctor_share: null,
  doctor_share_calculated: false,
  created_at: '2026-12-10',
  updated_at: '2026-12-10',
  sync_version: 1,
  ...overrides,
})

const makePayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: 'pay-1',
  clinic_id: CLINIC,
  patient_id: 'p-1',
  encounter_id: 'e-1',
  treatment_id: 't-1',
  implant_case_id: null,
  doctor_id: 'd-1',
  amount: 2000000,
  payment_method: 'pos',
  reference: null,
  notes: null,
  status: 'completed',
  payment_date: '2026-12-10',
  created_by: null,
  created_at: '2026-12-10',
  updated_at: '2026-12-10',
  sync_version: 1,
  ...overrides,
})

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p7', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 7 — Unified Card Skeleton, Iranian Workflow Parity & Ledger Integrity', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G07-CAT01-0001: fetchEncounters hydrates encounter.treatments and groupPatientTreatments tracks bounced cheques', async () => {
    const pat = await createPatient({
      clinic_id: CLINIC,
      first_name: 'مریم',
      last_name: 'شریفی',
      phone: '09123334455',
      file_number: 'P7-101',
    })
    const enc = await createEncounter({
      clinic_id: CLINIC,
      patient_id: pat.id,
      doctor_id: null,
      appointment_id: null,
      encounter_date: '2026-12-10',
      chief_complaint: 'درد دندان ۶ بالا',
      diagnosis: 'پوسیدگی عمیق',
      treatment_plan: 'عصب‌کشی و ترمیم',
      status: 'in_progress',
      total_amount: 3500000,
      paid_amount: 0,
      discount_amount: 0,
      created_by: null,
      notes: null,
    })
    await createTreatment({
      clinic_id: CLINIC,
      encounter_id: enc.id,
      patient_id: pat.id,
      doctor_id: null,
      procedure_code: 'RCT-1',
      procedure_name: 'عصب‌کشی دندان مولر',
      tooth_number: '16',
      tooth_surface: null,
      unit_price: 3500000,
      quantity: 1,
      discount: 0,
      total_price: 3500000,
      status: 'in_progress',
      notes: null,
    })

    const hydrated = await fetchEncounters(pat.id)
    expect(hydrated.length).toBe(1)
    expect(Array.isArray((hydrated[0] as any).treatments)).toBe(true)
    expect((hydrated[0] as any).treatments[0].procedure_name).toBe('عصب‌کشی دندان مولر')

    const cheques: Cheque[] = [
      {
        id: 'chq-b1',
        clinic_id: CLINIC,
        patient_id: pat.id,
        amount: 1200000,
        bank_name: 'ملت',
        branch: null,
        cheque_number: '101',
        account_number: null,
        issue_date: '2026-12-01',
        due_date: '2026-12-11',
        payee_name: null,
        sayad_id: null,
        purpose: 'payment',
        payment_plan_id: null,
        installment_id: null,
        status: 'bounced',
        notes: null,
        created_by: null,
        created_at: '2026-12-01',
        updated_at: '2026-12-11',
        sync_version: 1,
      },
      {
        id: 'chq-p1',
        clinic_id: CLINIC,
        patient_id: pat.id,
        amount: 800000,
        bank_name: 'ملی',
        branch: null,
        cheque_number: '102',
        account_number: null,
        issue_date: '2026-12-01',
        due_date: '2026-12-20',
        payee_name: null,
        sayad_id: null,
        purpose: 'payment',
        payment_plan_id: null,
        installment_id: null,
        status: 'pending',
        notes: null,
        created_by: null,
        created_at: '2026-12-01',
        updated_at: '2026-12-01',
        sync_version: 1,
      },
    ]

    const groups = groupPatientTreatments({
      encounters: hydrated as any,
      treatments: (hydrated[0] as any).treatments,
      payments: [],
      cheques,
    })
    expect(groups.length).toBe(1)
    expect(groups[0].finance.bouncedChequeCount).toBe(1)
    expect(groups[0].finance.bouncedChequeAmount).toBe(1200000)
    expect(groups[0].finance.pendingChequeCount).toBe(1)
  })

  it('MD-TST-G07-CAT02-0001: UnifiedCardSlots render BiDi-safe prices, Palmer tooth badge, and Total/Paid/Balance bar', () => {
    const { container } = render(
      <div>
        <PriceDisplay amount={2450000} unit="تومان" label="تعرفه" />
        <CardToothAndProcedure toothNumber="16" procedureName="روکش زیرکونیا" />
        <CardFinanceBar totalCost={5000000} paid={2000000} balance={3000000} />
      </div>
    )
    const bdi = container.querySelector('bdi[dir="ltr"]')
    expect(bdi).not.toBeNull()
    expect(container.querySelector('[data-slot="tooth-procedure"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="finance-bar"]')).not.toBeNull()
    expect(screen.getByText('روکش زیرکونیا')).toBeTruthy()
    expect(screen.getByText('بدهکار')).toBeTruthy()
  })

  it('MD-TST-G07-CAT03-0001: PatientDoctorLedgerTab renders single-doctor summary and PatientCompleteLedger filters by doctor and tooth', () => {
    const doctors: Doctor[] = [
      {
        id: 'd-1',
        user_id: null,
        clinic_id: CLINIC,
        staff_id: null,
        name: 'مینا راد',
        specialty: 'پروتز',
        license_number: null,
        color: null,
        is_active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        sync_version: 1,
      },
      {
        id: 'd-2',
        user_id: null,
        clinic_id: CLINIC,
        staff_id: null,
        name: 'سهراب کیانی',
        specialty: 'جراحی',
        license_number: null,
        color: null,
        is_active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        sync_version: 1,
      },
    ]

    const listTreats: Treatment[] = [
      makeTreatment({ id: 't-1', doctor_id: 'd-1', procedure_name: 'ترمیم کامپوزیت', tooth_number: '16', total_price: 2000000 }),
      makeTreatment({ id: 't-2', doctor_id: 'd-2', encounter_id: 'e-2', procedure_name: 'جراحی عقل نهفته', tooth_number: '38', unit_price: 4000000, total_price: 4000000, patient_share: 4000000 }),
    ]

    const payments: Payment[] = [makePayment()]
    const singleLedger = buildDoctorLedger([listTreats[0]], payments)
    const singleTab = render(
      <PatientDoctorLedgerTab
        doctorLedger={singleLedger}
        getDoctorName={(id) => doctors.find((d) => d.id === id)?.name || 'پزشک'}
      />
    )
    expect(singleTab.getByText(/حساب بیمار با مطب به تفکیک درمانگر/)).toBeTruthy()
    singleTab.unmount()

    render(
      <MemoryRouter>
        <PatientCompleteLedger
          treatments={listTreats}
          implantCases={[]}
          labOrders={[]}
          payments={payments}
          doctors={doctors}
          canManagerEdit={false}
        />
      </MemoryRouter>
    )

    expect(screen.getByText('ترمیم کامپوزیت')).toBeTruthy()
    expect(screen.getByText('جراحی عقل نهفته')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('فیلتر پزشک در کارنامه'), { target: { value: 'دکتر مینا راد' } })
    expect(screen.getByText('ترمیم کامپوزیت')).toBeTruthy()
    expect(screen.queryByText('جراحی عقل نهفته')).toBeNull()

    fireEvent.change(screen.getByLabelText('فیلتر پزشک در کارنامه'), { target: { value: 'all' } })
    fireEvent.change(screen.getByLabelText('فیلتر شماره دندان در کارنامه'), { target: { value: '38' } })
    expect(screen.getByText('جراحی عقل نهفته')).toBeTruthy()
    expect(screen.queryByText('ترمیم کامپوزیت')).toBeNull()
  })

  it('MD-TST-G07-CAT04-0001: TreatmentNestedDetailDrawer displays procedure_name and LabOrderNestedDetailDrawer avoids fake dates and English work types', () => {
    const tDraw = render(
      <TreatmentNestedDetailDrawer
        open={true}
        onClose={() => {}}
        patientName="رضا کریمی"
        doctorName="دکتر مینا راد"
        totalCost={3000000}
        paidAmount={1000000}
        treatments={[
          makeTreatment({
            id: 'tr-1',
            procedure_code: 'CRN',
            procedure_name: 'روکش PFM',
            tooth_number: '24',
            unit_price: 3000000,
            total_price: 3000000,
            notes: 'یادداشت داخلی نباید جای نام خدمت بنشیند',
          }),
        ]}
        onOpenQuickPayment={() => {}}
      />
    )
    expect(screen.getByText('روکش PFM')).toBeTruthy()
    tDraw.unmount()

    const mockOrder: LabOrder = {
      id: 'lab-1',
      clinic_id: CLINIC,
      lab_id: 'l-1',
      patient_id: 'p-1',
      doctor_id: 'd-1',
      encounter_id: null,
      tooth_number: '26',
      tooth_surface: null,
      delivery_appointment_id: null,
      work_type: 'crown',
      shade: 'A2',
      material: 'zirconia',
      notes: null,
      cost: 1500000,
      status: 'ordered',
      stage: 'scan_impression',
      sent_at: null,
      deadline: null,
      received_at: null,
      shelf: null,
      shelf_number: null,
      shelf_space: null,
      alarm_date: null,
      work_done: false,
      material_returned: false,
      delivered: false,
      created_at: '2026-12-10',
      updated_at: '2026-12-10',
    }
    const lDraw = render(
      <LabOrderNestedDetailDrawer open={true} onClose={() => {}} order={mockOrder} patientName="رضا کریمی" />
    )
    expect(screen.getByText('روکش تک‌واحدی')).toBeTruthy()
    expect(screen.queryByText('امروز')).toBeNull()
    expect(screen.queryByText('۱۰ روز بعد')).toBeNull()
    lDraw.unmount()
  })

  it('MD-TST-G07-CAT05-0001: Cross-module workflow invariants hold across Laboratory, Billing, Appointments, Implants, Reminders, and Prescriptions', () => {
    const labSrc =
      read('src/pages/Laboratory.tsx') +
      '\n' +
      read('src/components/laboratory/LaboratoryConstants.ts')
    expect(labSrc).toContain("advanceClinicStep(order, 'arrived')")
    expect(labSrc).toContain("{ value: 'received', label: 'آماده'")

    const billSrc = read('src/pages/Billing.tsx')
    expect(billSrc).toContain('paymentPlans={paymentPlans}')
    expect(billSrc).toContain('onPayInstallment=')
    expect(billSrc).toContain('onClearCheque=')
    expect(billSrc).not.toContain('علی‌رغم سررسید')

    const apptSrc = read('src/pages/Appointments.tsx')
    expect(apptSrc).toContain('setCheckoutModalAppt(appt)')
    expect(apptSrc).toContain('status-pill ${sm.bg}')

    const apptDrawerSrc = read('src/components/AppointmentNestedDetailDrawer.tsx')
    expect(apptDrawerSrc).toContain("status: 'arrived'")

    const impSrc = read('src/pages/Implants.tsx')
    expect(impSrc).toContain('caseTotal(')
    expect(impSrc).toContain('<CardFinanceBar')

    const remSrc = read('src/pages/Reminders.tsx')
    expect(remSrc).not.toContain("showToast('info', `یادآوری برای ${days} روز بعد به تعویق افتاد`)")
    expect(remSrc).toContain('computeDaysLeft(d, today)')

    const rxSrc = read('src/pages/Prescriptions.tsx')
    expect(rxSrc).not.toContain('text-stone-100')
    expect(rxSrc).toContain('دوز MRD')
  })
})
