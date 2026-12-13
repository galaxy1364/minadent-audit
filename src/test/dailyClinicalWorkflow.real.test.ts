import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { buildDoctorLedger } from '../lib/doctorLedger'
import type { Treatment, Payment, Encounter, ImplantCase } from '../types'

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Daily Clinical Workflow Stitch Audit: Appointments -> PatientDetail History -> Payment -> Reminder', () => {
  it('MD-TST-DAILY-LEDGER-0001: buildDoctorLedger attributes encounter doctor fallback, direct payment doctor_id & treatment_id without dumping canonical payments into unattributed, and excludes cancelled implants', () => {
    const encounters: Encounter[] = [
      {
        id: 'enc-1',
        clinic_id: 'c1',
        patient_id: 'p1',
        doctor_id: 'doc-rezaei',
        encounter_date: '2026-12-10',
        status: 'completed',
      } as Encounter,
    ]
    const treatments: Treatment[] = [
      {
        id: 'tr-no-doc',
        clinic_id: 'c1',
        patient_id: 'p1',
        encounter_id: 'enc-1',
        doctor_id: null,
        procedure_name: 'ترمیم کامپوزیت',
        tooth_number: '16',
        total_price: 2_500_000,
        patient_share: 2_500_000,
        status: 'completed',
      } as Treatment,
    ]
    const payments: Payment[] = [
      {
        id: 'pay-canonical-1',
        clinic_id: 'c1',
        patient_id: 'p1',
        encounter_id: null,
        treatment_id: 'tr-no-doc',
        doctor_id: 'doc-rezaei',
        amount: 1_500_000,
        payment_method: 'card',
        status: 'completed',
        payment_date: '2026-12-10',
      } as unknown as Payment,
    ]
    const implants: ImplantCase[] = [
      {
        id: 'ic-cancelled',
        clinic_id: 'c1',
        patient_id: 'p1',
        doctor_id: 'doc-rezaei',
        total_cost: 15_000_000,
        paid_amount: 0,
        status: 'cancelled',
        is_active: true,
      } as unknown as ImplantCase,
    ]

    const ledger = buildDoctorLedger(treatments, payments, encounters, implants)
    expect(ledger.hasUnattributed).toBe(false)
    expect(ledger.rows.find((r) => r.doctorId === null)).toBeUndefined()
    expect(ledger.rows.length).toBe(1)
    expect(ledger.rows[0].doctorId).toBe('doc-rezaei')
    expect(ledger.rows[0].cost).toBe(2_500_000)
    expect(ledger.rows[0].paid).toBe(1_500_000)
    expect(ledger.rows[0].balance).toBe(1_000_000)
  })

  it('MD-TST-DAILY-FLOW-0002: enforces end-to-end daily workflow wiring across Appointments, PaymentModal, PatientDetail 8-item history & Reminders', () => {
    const payModal = read('src/components/DentifyProPaymentModal.tsx')
    expect(payModal).toContain('fetchTreatments(undefined, resolvedPatientId)')
    expect(payModal).toContain('createManualReminder')
    expect(payModal).toContain('تنظیم یادآوری پیگیری / مابقی مانده')
    expect(payModal).toContain('editingPayment.amount')
    // Real itemized calculation comes BEFORE patientDebtMap fallback
    expect(payModal.indexOf('calcPatientBalance(patientPayments')).toBeLessThan(
      payModal.indexOf('resolvedPatientId in patientDebtMap')
    )

    const appts = read('src/pages/Appointments.tsx')
    expect(appts).toContain('quickStatus(selectedDrawerAppt, status)')
    expect(appts).toContain('quickStartPatientId: selectedDrawerAppt.patient_id')
    expect(appts).toContain('openPaymentModal: true')
    expect(appts).not.toContain('reminder_enabled: false,\n          booking_source: null')

    const pd = read('src/pages/PatientDetail.tsx')
    expect(pd).toContain("useState<string | null>(initial === 'overview' ? null : initial)")
    expect(pd).toContain("setSubView(tab === 'overview' ? null : tab)")
    expect(pd).toContain("new URLSearchParams(location.search).get('tab')")
    expect(pd).toContain("id: 'reminders'")
    expect(pd).toContain('balanceOverride={patientBalance}')
    expect(pd).toContain('encounters={encounters}')
    expect(pd).toContain('const effDocId = t.doctor_id || enc?.doctor_id || null')
    expect(pd).toContain('data-testid="patient-reminders-tab"')

    const rem = read('src/pages/Reminders.tsx')
    expect(rem).toContain('useLocation')
    expect(rem).toContain('state.openCreateModal')

    const ledgerUi = read('src/components/PatientCompleteLedger.tsx')
    expect(ledgerUi).toContain('COMPLETE_LEDGER_METHOD_LABELS')
    expect(ledgerUi).toContain("insurance: 'بیمه'")
    expect(ledgerUi).toContain("cheque: 'چک'")

    const finOverview = read('src/components/PatientFinanceOverview.tsx')
    expect(finOverview).toContain("insurance: 'بیمه'")
    expect(finOverview).toContain("cheque_endorsement: 'واگذاری چک'")
  })
})
