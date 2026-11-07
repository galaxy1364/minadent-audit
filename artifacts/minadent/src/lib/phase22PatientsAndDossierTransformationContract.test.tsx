import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MobilePatientsDemo } from '../components/MobilePatientsDemo'
import { DentifyProPatientModal } from '../components/DentifyProPatientModal'
import { Patient } from '../types'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

function makePatient(override: Partial<Patient> = {}): Patient {
  return {
    id: 'p-1',
    clinic_id: 'c-1',
    first_name: 'مصطفی',
    last_name: 'حسنوند',
    file_number: '1048',
    file_number_manual: false,
    file_number_assigned_at: null,
    national_id: '8980816432',
    phone: '09191145612',
    phone2: null,
    email: null,
    birth_date: '1370/01/01',
    gender: 'male',
    blood_type: 'O+',
    address: null,
    city: 'تهران',
    province: null,
    postal_code: null,
    medical_history: null,
    allergies: 'پنی‌سیلین',
    medications: null,
    medical_conditions: 'دیابت کنترل شده',
    insurance_info: null,
    insurance_number: null,
    notes: null,
    vip_level: 0,
    is_active: true,
    primary_doctor_id: null,
    tags: [],
    avatar_url: null,
    credit_limit: null,
    referral_source: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    sync_version: 1,
    anticoagulant_use: false,
    inr_value: null,
    bisphosphonate_use: false,
    bp_systolic: null,
    bp_diastolic: null,
    diabetes_hba1c: 6.8,
    endocarditis_prophylaxis: false,
    pregnancy_trimester: null,
    family_head_id: null,
    ...override,
  }
}

describe('Phase 22 — Floot Patients Module & Dentify Pro Patient Dossier Contract (Photo 4 & Photo 1 Match)', () => {
  it('pins release version 3.8.27+, audit release MD-AUDIT-20261106-19+ and loop MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-22', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[7-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(19|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-22')
  })

  it('renders Floot Patients Hero Banner matching Photo 4 with mint gradient, FolderHeart icon and + ثبت جدید', () => {
    const patient = makePatient()
    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[patient]}
          patientFinances={new Map([[patient.id, { balance: 16500000, paid: 5000000, totalCost: 21500000 }]])}
          patientChequesMap={new Map()}
          patientPlansMap={new Map()}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={[]}
          installments={[]}
          paymentPlans={[]}
          labOrders={[]}
          treatments={[]}
          payments={[]}
          onOpenCreate={vi.fn()}
          onOpenEdit={vi.fn()}
        />
      </MemoryRouter>
    )

    const hero = screen.getByTestId('floot-patients-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('پذیرش و پرونده')).toBeTruthy()
    expect(within(hero).getByText('ثبت بیمار و پرونده هوشمند')).toBeTruthy()
    expect(within(hero).getByRole('button', { name: /ثبت جدید/ })).toBeTruthy()
  })

  it('renders Floot 4-Segmented Tabs Rail and switches between directory, quick intake, medical history, and consents', () => {
    const patient = makePatient()
    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[patient]}
          patientFinances={new Map()}
          patientChequesMap={new Map()}
          patientPlansMap={new Map()}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={[]}
          installments={[]}
          paymentPlans={[]}
          labOrders={[]}
          treatments={[]}
          payments={[]}
          onOpenCreate={vi.fn()}
          onOpenEdit={vi.fn()}
        />
      </MemoryRouter>
    )

    const tabsRail = screen.getByTestId('floot-patient-tabs')
    expect(tabsRail).toBeTruthy()
    expect(within(tabsRail).getByText('بیماران')).toBeTruthy()
    expect(within(tabsRail).getByText('پذیرش سریع')).toBeTruthy()
    expect(within(tabsRail).getByText('سوابق پزشکی')).toBeTruthy()
    expect(within(tabsRail).getByText('مدارک و رضایت')).toBeTruthy()

    // 1. Switch to 'پذیرش سریع'
    fireEvent.click(within(tabsRail).getByText('پذیرش سریع'))
    expect(screen.getByTestId('floot-quick-intake-panel')).toBeTruthy()
    expect(screen.getByText('پذیرش سریع بیمار جدید')).toBeTruthy()

    // 2. Switch to 'سوابق پزشکی'
    fireEvent.click(within(tabsRail).getByText('سوابق پزشکی'))
    expect(screen.getByTestId('floot-medical-history-panel')).toBeTruthy()
    expect(screen.getByText('رادار ریسک سیستمیک و سوابق پزشکی')).toBeTruthy()

    // 3. Switch to 'مدارک و رضایت'
    fireEvent.click(within(tabsRail).getByText('مدارک و رضایت'))
    expect(screen.getByTestId('floot-consents-panel')).toBeTruthy()
    expect(screen.getByText('مدارک بالینی، رضایت‌نامه‌ها و OPG')).toBeTruthy()

    // 4. Switch back to 'بیماران'
    fireEvent.click(within(tabsRail).getByText('بیماران'))
    expect(screen.getByTestId('floot-patient-card')).toBeTruthy()
  })

  it('renders Floot patient card matching Photo 4 with mint squircle, details, and 3 attached action bars', () => {
    const patient = makePatient({
      first_name: 'مصطفی',
      last_name: 'حسنوند',
      file_number: '1',
      national_id: '8980816432',
      phone: '09191145612',
    })

    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[patient]}
          patientFinances={new Map([[patient.id, { balance: 0, paid: 2000000, totalCost: 2000000 }]])}
          patientChequesMap={new Map()}
          patientPlansMap={new Map()}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={[]}
          installments={[]}
          paymentPlans={[]}
          labOrders={[]}
          treatments={[]}
          payments={[]}
          onOpenCreate={vi.fn()}
          onOpenEdit={vi.fn()}
        />
      </MemoryRouter>
    )

    const card = screen.getByTestId('floot-patient-card')
    expect(card).toBeTruthy()
    expect(within(card).getByText('مصطفی حسنوند')).toBeTruthy()
    expect(within(card).getByText(/شماره پرونده: ۱/)).toBeTruthy()
    expect(within(card).getByText(/موبایل/)).toBeTruthy()
    expect(within(card).getByText(/۰۹۱۹۱۱۴۵۶۱۲|09191145612/)).toBeTruthy()
    expect(within(card).getByText(/کد ملی/)).toBeTruthy()
    expect(within(card).getByText(/۸۹۸۰۸۱۶۴|89808164/)).toBeTruthy()
    expect(within(card).getByText('فعال')).toBeTruthy()

    // 3 Attached Action Bars
    expect(within(card).getByText('درمان‌های بیمار')).toBeTruthy()
    expect(within(card).getByText('امور مالی بیمار')).toBeTruthy()
    expect(within(card).getByText('روند ایمپلنت')).toBeTruthy()
  })

  it('renders Dentify Pro Patient Dossier Modal matching Photo 1 with 4 tabs, clinical warnings, OPG and implant timeline', () => {
    const patient = makePatient({
      first_name: 'مصطفی',
      last_name: 'حسنوند',
      file_number: '1048',
      phone: '09191145612',
    })

    const onPrintInvoice = vi.fn()
    const onOpenFullRecord = vi.fn()
    const onClose = vi.fn()

    render(
      <MemoryRouter>
        <DentifyProPatientModal
          open={true}
          onClose={onClose}
          patient={patient}
          balance={16500000}
          onPrintInvoice={onPrintInvoice}
          onOpenFullRecord={onOpenFullRecord}
        />
      </MemoryRouter>
    )

    const modal = screen.getByTestId('dentify-pro-patient-modal')
    expect(modal).toBeTruthy()

    // Header identity and badges
    expect(within(modal).getByText('مصطفی حسنوند')).toBeTruthy()
    expect(within(modal).getByText(/D-/)).toBeTruthy()
    expect(within(modal).getByText(/۱۰۴۸|1048/)).toBeTruthy()
    expect(within(modal).getByText(/۱۶,۵۰۰,۰۰۰/)).toBeTruthy()
    expect(within(modal).getByText('فاکتور درمان')).toBeTruthy()
    expect(within(modal).getByText('کارت QR')).toBeTruthy()

    // Medical alert banner
    expect(within(modal).getByText(/هشدار پزشکی/)).toBeTruthy()
    expect(within(modal).getByText(/دیابت/)).toBeTruthy()
    expect(within(modal).getByText(/پنی‌سیلین/)).toBeTruthy()

    // 4 Tab buttons
    expect(within(modal).getByRole('button', { name: /هوش مصنوعی/ })).toBeTruthy()
    expect(within(modal).getByRole('button', { name: /تصاویر و OPG/ })).toBeTruthy()
    expect(within(modal).getByRole('button', { name: /کیس ایمپلنت/ })).toBeTruthy()
    expect(within(modal).getByRole('button', { name: /پروتز/ })).toBeTruthy()

    // Default tab: AI Analysis
    expect(within(modal).getByText(/تحلیل هوشمند بالینی ژمینی دنتال/)).toBeTruthy()

    // Switch to OPG and Radiology Tab (Matching Photo 1)
    fireEvent.click(within(modal).getByRole('button', { name: /تصاویر و OPG/ }))
    expect(within(modal).getByText('مرکز رادیولوژی و پردازش OPG')).toBeTruthy()
    expect(within(modal).getByText('پانورامیک OPG فول‌ماوت')).toBeTruthy()
    expect(within(modal).getByText('گرافی پری‌اپیکال (PA) دندان ۶')).toBeTruthy()

    // Switch to Implant Case Tab (Matching Photo 1 & Image 1)
    fireEvent.click(within(modal).getByRole('button', { name: /کیس ایمپلنت/ }))
    expect(within(modal).getByText(/Straumann BLX/)).toBeTruthy()
    expect(within(modal).getByText(/ادغام استخوان/)).toBeTruthy()

    // Switch to Prosthetics / Lab Tab (Matching Photo 1 & Image 4)
    fireEvent.click(within(modal).getByRole('button', { name: /پروتز/ }))
    expect(within(modal).getByText(/روکش زیرکونیا تمام سرامیک/)).toBeTruthy()
    expect(within(modal).getByText(/لابراتوار آرمان/)).toBeTruthy()

    // Footer actions
    expect(within(modal).getByRole('button', { name: 'چاپ صورتحساب بیمار' })).toBeTruthy()
    expect(within(modal).getByRole('button', { name: 'بستن پرونده' })).toBeTruthy()
  })
})

