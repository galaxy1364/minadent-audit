import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import { FlootNestedDrawer } from '../components/FlootNestedDrawer'
import { ImplantNestedDossierDrawer } from '../components/ImplantNestedDossierDrawer'
import { ReminderNestedDetailDrawer } from '../components/ReminderNestedDetailDrawer'
import { LabOrderNestedDetailDrawer } from '../components/LabOrderNestedDetailDrawer'
import { TreatmentNestedDetailDrawer } from '../components/TreatmentNestedDetailDrawer'
import { AppointmentNestedDetailDrawer } from '../components/AppointmentNestedDetailDrawer'
import { ImplantCaseWithRelations, LabOrder, AppointmentWithRelations } from '../types'
import { AggregatedReminder } from './remindersAggregator'

describe('Phase 23 — All Modules & Multi-Level Nested Drawers Transformation Contract', () => {
  it('pins release version 3.8.28, release ID MD-AUDIT-20261106-20, and Loop 23', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[8-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(20|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-23')
  })

  it('renders FlootNestedDrawer with Level 1 and Level 2 nested navigation', () => {
    const handleClose = vi.fn()
    const handleBack = vi.fn()

    const { rerender } = render(
      <FlootNestedDrawer
        open={true}
        level={1}
        title="تست سطح ۱"
        subtitle="زیرعنوان سطح ۱"
        badge={{ label: 'فعال', variant: 'primary' }}
        onClose={handleClose}
      >
        <p>محتوای سطح ۱</p>
      </FlootNestedDrawer>
    )

    expect(screen.getByText('تست سطح ۱')).toBeTruthy()
    expect(screen.getByText('زیرعنوان سطح ۱')).toBeTruthy()
    expect(screen.getByText('فعال')).toBeTruthy()
    expect(screen.getByText('محتوای سطح ۱')).toBeTruthy()

    // Rerender with Level 2 and back button
    rerender(
      <FlootNestedDrawer
        open={true}
        level={2}
        title="تست سطح ۲ (تو در تو)"
        onClose={handleClose}
        onBack={handleBack}
      >
        <p>محتوای سطح ۲ تو در تو</p>
      </FlootNestedDrawer>
    )

    expect(screen.getByText('تست سطح ۲ (تو در تو)')).toBeTruthy()
    expect(screen.getByText('محتوای سطح ۲ تو در تو')).toBeTruthy()
    const backBtn = screen.getByLabelText('بازگشت به سطح قبلی')
    fireEvent.click(backBtn)
    expect(handleBack).toHaveBeenCalledTimes(1)
  })

  it('renders ImplantNestedDossierDrawer with 7-step milestone stepper and dual-ledger financial segregation', () => {
    const mockCase: ImplantCaseWithRelations = {
      id: 'case-101',
      clinic_id: 'c-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      tooth_number: 46,
      brand: 'ITI Straumann',
      model: 'BLX Roxolid',
      stage: 'healing',
      success_status: 'pending',
      surgery_date: '2026-08-15',
      healing_abutment_date: null,
      impression_date: null,
      crown_delivery_date: null,
      failure_reason: null,
      total_cost: 15000000,
      paid_amount: 8000000,
      diameter: 4.1,
      length: 10,
      torque_ncm: 40,
      isq_value: 75,
      is_active: true,
      warranty_years: 5,
      surgery_settled: false,
      prosthesis_settled: false,
      components: [],
      patient: {
        id: 'p-1',
        first_name: 'زهرا',
        last_name: 'کریمی',
        phone: '09123456789',
      } as any,
    } as any

    const advanceMilestoneMock = vi.fn()
    const settleSurgeryMock = vi.fn()

    render(
      <ImplantNestedDossierDrawer
        open={true}
        onClose={vi.fn()}
        implantCase={mockCase}
        onAdvanceMilestone={advanceMilestoneMock}
        onSettleSurgery={settleSurgeryMock}
      />
    )

    expect(screen.getByTestId('implant-nested-dossier-drawer')).toBeTruthy()
    expect(screen.getByText(/زهرا کریمی/)).toBeTruthy()
    expect(screen.getByText(/پیشرفت درمان ایمپلنت/)).toBeTruthy()

    // Switch to Technical Tab
    const techTab = screen.getByText('فیکسچر و تورک')
    fireEvent.click(techTab)
    expect(screen.getByText('۴۰ N.cm')).toBeTruthy()
    expect(screen.getByText('۷۵')).toBeTruthy()

    // Switch to Finance Tab
    const finTab = screen.getByText('حسابداری و دستمزد')
    fireEvent.click(finTab)
    expect(screen.getByText('دفتر مطالبات کلینیک از بیمار')).toBeTruthy()
    expect(screen.getByText('دفتر کارکرد و دستمزد جراح (مستقل از وصول بیمار)')).toBeTruthy()

    const settleBtn = screen.getByText('ثبت تسویه با جراح')
    fireEvent.click(settleBtn)
    expect(settleSurgeryMock).toHaveBeenCalledTimes(1)
  })

  it('renders ReminderNestedDetailDrawer with snooze, WhatsApp/SMS triggers and dual-ledger badge', () => {
    const mockReminder: AggregatedReminder & { manualSource?: any } = {
      id: 'rem-1',
      title: 'پیگیری کشیدن بخیه بیمار',
      patientName: 'علی حسینی',
      patientId: 'p-2',
      dueDate: '2026-11-08',
      daysLeft: 1,
      category: 'post_op',
      priority: 1,
      ledgerScope: 'clinic_receivables',
      actionNeeded: 'کشیدن بخیه جراحی دندان عقل',
    }

    const resolveMock = vi.fn()

    render(
      <ReminderNestedDetailDrawer
        open={true}
        onClose={vi.fn()}
        reminder={mockReminder}
        patientPhone="09121112233"
        onResolve={resolveMock}
      />
    )

    expect(screen.getByTestId('reminder-nested-detail-drawer')).toBeTruthy()
    expect(screen.getByText('پیگیری کشیدن بخیه بیمار')).toBeTruthy()
    expect(screen.getByText('علی حسینی')).toBeTruthy()
    expect(screen.getByText('دفتر مطالبات مطب (مستقل از سهم پزشک)')).toBeTruthy()

    const resolveBtn = screen.getByText('ثبت انجام شد')
    fireEvent.click(resolveBtn)
    expect(resolveMock).toHaveBeenCalledTimes(1)
  })

  it('renders LabOrderNestedDetailDrawer with VITA shade picker and QC checklist', () => {
    const mockOrder: LabOrder = {
      id: 'lab-1',
      clinic_id: 'c-1',
      patient_id: 'p-3',
      lab_id: 'lab-arman',
      doctor_id: 'doc-1',
      work_type: 'روکش زیرکونیا',
      tooth_number: 11,
      shade: 'A2',
      status: 'in_progress',
      sent_at: '2026-11-01T00:00:00Z',
      deadline: '2026-11-15',
      cost: 2500000,
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    } as any

    const statusChangeMock = vi.fn()

    render(
      <LabOrderNestedDetailDrawer
        open={true}
        onClose={vi.fn()}
        order={mockOrder}
        patientName="سارا نوری"
        labName="لابراتوار آرمان"
        onStatusChange={statusChangeMock}
      />
    )

    expect(screen.getByTestId('lab-nested-detail-drawer')).toBeTruthy()
    expect(screen.getByText(/سارا نوری/)).toBeTruthy()

    // Switch to QC tab
    const qcTab = screen.getByText('کنترل کیفی (QC)')
    fireEvent.click(qcTab)
    expect(screen.getByText(/تطابق مارجین/)).toBeTruthy()
    expect(screen.getByText(/تماس اینترپروگزیمال/)).toBeTruthy()

    // Switch to Shade tab
    const shadeTab = screen.getByText('انتخاب رنگ ویتا')
    fireEvent.click(shadeTab)
    expect(screen.getByText('A1')).toBeTruthy()
    expect(screen.getByText('A2')).toBeTruthy()
    expect(screen.getByText('BL1')).toBeTruthy()
  })

  it('renders TreatmentNestedDetailDrawer and AppointmentNestedDetailDrawer correctly', () => {
    const { rerender } = render(
      <TreatmentNestedDetailDrawer
        open={true}
        onClose={vi.fn()}
        patientName="محمد رضایی"
        diagnosis="جرم‌گیری دوره‌ای و بروساژ"
        totalCost={500000}
        paidAmount={500000}
      />
    )

    expect(screen.getByTestId('treatment-nested-detail-drawer')).toBeTruthy()
    expect(screen.getByText(/محمد رضایی/)).toBeTruthy()
    expect(screen.getByText('جرم‌گیری دوره‌ای و بروساژ')).toBeTruthy()

    // Switch to Appointments Drawer
    const mockAppt: AppointmentWithRelations = {
      id: 'appt-1',
      clinic_id: 'c-1',
      patient_id: 'p-4',
      doctor_id: 'doc-1',
      unit_id: 'u-1',
      date: '2026-11-07',
      start_time: '16:30',
      end_time: '17:00',
      status: 'confirmed',
      type: 'examination',
      notes: 'ویزیت اولیه',
      patient: {
        id: 'p-4',
        first_name: 'حسین',
        last_name: 'موسوی',
        phone: '09199998877',
      } as any,
    } as any

    rerender(
      <AppointmentNestedDetailDrawer
        open={true}
        onClose={vi.fn()}
        appointment={mockAppt}
        patientName="حسین موسوی"
      />
    )

    expect(screen.getByTestId('appointment-nested-detail-drawer')).toBeTruthy()
    expect(screen.getAllByText(/حسین موسوی/).length).toBeGreaterThanOrEqual(1)
  })
})
