// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import packageJson from '../../package.json'
import versionJson from '../../public/version.json'
import { MobilePatientsDemo } from '../components/MobilePatientsDemo'
import type { Patient, Treatment, Cheque, PaymentPlan } from '../types'

afterEach(cleanup)

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    pop: vi.fn(),
    cancel: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
  },
}))

const makePatient = (overrides: Partial<Patient> & { id: string; first_name: string; last_name: string }): Patient => ({
  clinic_id: 'clinic-1',
  national_id: '0012345678',
  phone: '09121234567',
  phone2: null,
  email: null,
  birth_date: null,
  gender: 'male',
  blood_type: null,
  address: null,
  city: null,
  province: null,
  postal_code: null,
  medical_history: null,
  allergies: null,
  medications: null,
  medical_conditions: null,
  insurance_info: null,
  insurance_number: null,
  notes: null,
  vip_level: 0,
  file_number: '1001',
  file_number_manual: false,
  is_active: true,
  primary_doctor_id: null,
  tags: [],
  avatar_url: null,
  credit_limit: null,
  referral_source: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  sync_version: 1,
  file_number_assigned_at: null,
  ...overrides,
})

describe('Phase 16 — DentalCare Patients Redesign Contract (Photo 6 / Photo 4 Match)', () => {
  it('pins release version 3.8.21+, audit release MD-AUDIT-20261106-13+ and phase MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-16', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[1-9]|[3-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(2[1-9]|[3-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(2[1-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(1[3-9]|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-16')
  })

  it('renders DentalCare Patients Hero Header card with green squircle badge, title, count, and search', () => {
    const p1 = makePatient({ id: 'p-1', first_name: 'محمد', last_name: 'رضایی' })
    const p2 = makePatient({ id: 'p-2', first_name: 'فاطمه', last_name: 'احمدی' })

    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[p1, p2]}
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

    const hero = screen.getByTestId('dentalcare-patients-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('بیماران')).toBeTruthy()
    expect(within(hero).getByText(/بیمار ثبت‌شده/)).toBeTruthy()

    const searchInput = screen.getByRole('textbox', { name: 'Patient search' })
    expect(searchInput).toBeTruthy()
    expect((searchInput as HTMLInputElement).placeholder).toBe('جستجو با نام، تلفن یا کد ملی...')
  })

  it('renders top category filter chips rail with all required dental filters', () => {
    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[]}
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

    const chipsRail = screen.getByTestId('dentalcare-patient-chips')
    expect(chipsRail).toBeTruthy()
    expect(within(chipsRail).getByText('همه')).toBeTruthy()
    expect(within(chipsRail).getByText(/بدهکار/)).toBeTruthy()
    expect(within(chipsRail).getByText('تسویه')).toBeTruthy()
    expect(within(chipsRail).getByText(/دارای قسط/)).toBeTruthy()
    expect(within(chipsRail).getByText(/دارای چک/)).toBeTruthy()
    expect(within(chipsRail).getByText(/دارای حساسیت/)).toBeTruthy()
  })

  it('renders direct patient cards matching Photo 6 with alternating squircle avatars, badges, balance and treatments', () => {
    const p1 = makePatient({
      id: 'p-1',
      first_name: 'محمد',
      last_name: 'رضایی',
      phone: '09121234567',
      allergies: 'پنی‌سیلین',
    })
    const p2 = makePatient({
      id: 'p-2',
      first_name: 'فاطمه',
      last_name: 'احمدی',
      phone: '09122345678',
    })

    const sampleTreatments: Treatment[] = [
      {
        id: 't-1',
        encounter_id: 'enc-1',
        clinic_id: 'clinic-1',
        patient_id: 'p-1',
        doctor_id: 'd-1',
        tooth_number: '18',
        tooth_surface: null,
        procedure_code: 'S-10',
        procedure_name: 'عصب‌کشی',
        description: null,
        quantity: 1,
        unit_price: 2_000_000,
        discount: 0,
        total_price: 2_000_000,
        lab_id: null,
        lab_cost: null,
        status: 'completed',
        notes: null,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        sync_version: 1,
        procedure_category: null,
        doctor_share: 0,
        doctor_share_calculated: false,
        insurance_share: 0,
        patient_share: 2_000_000,
      },
      {
        id: 't-2',
        encounter_id: 'enc-1',
        clinic_id: 'clinic-1',
        patient_id: 'p-1',
        doctor_id: 'd-1',
        tooth_number: '17',
        tooth_surface: null,
        procedure_code: 'S-11',
        procedure_name: 'ترمیم',
        description: null,
        quantity: 1,
        unit_price: 1_000_000,
        discount: 0,
        total_price: 1_000_000,
        lab_id: null,
        lab_cost: null,
        status: 'completed',
        notes: null,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        sync_version: 1,
        procedure_category: null,
        doctor_share: 0,
        doctor_share_calculated: false,
        insurance_share: 0,
        patient_share: 1_000_000,
      },
    ]

    const finances = new Map([
      ['p-1', { balance: 2_000_000, paid: 1_000_000, totalCost: 3_000_000 }],
      ['p-2', { balance: 0, paid: 500_000, totalCost: 500_000 }],
    ])

    const cheques: Cheque[] = [
      {
        id: 'ch-1',
        clinic_id: 'clinic-1',
        patient_id: 'p-1',
        amount: 2_000_000,
        bank_name: 'ملت',
        branch: null,
        cheque_number: '123456',
        account_number: null,
        issue_date: '2026-10-01',
        due_date: '2026-12-01',
        payee_name: null,
        sayad_id: null,
        purpose: 'payment',
        payment_plan_id: null,
        installment_id: null,
        status: 'pending',
        notes: null,
        created_by: null,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        sync_version: 1,
      },
    ]

    const plans: PaymentPlan[] = [
      {
        id: 'pl-1',
        clinic_id: 'clinic-1',
        patient_id: 'p-1',
        encounter_id: null,
        total_amount: 3_000_000,
        installment_count: 2,
        start_date: '2026-10-01',
        status: 'active',
        notes: null,
        created_by: null,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        sync_version: 1,
      },
    ]

    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[p1, p2]}
          patientFinances={finances}
          patientChequesMap={new Map([['p-1', 1]])}
          patientPlansMap={new Map([['p-1', 1]])}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={cheques}
          installments={[]}
          paymentPlans={plans}
          labOrders={[]}
          treatments={sampleTreatments}
          payments={[]}
          onOpenCreate={vi.fn()}
          onOpenEdit={vi.fn()}
        />
      </MemoryRouter>
    )

    // Check Names
    expect(screen.getByText('محمد رضایی')).toBeTruthy()
    expect(screen.getByText('فاطمه احمدی')).toBeTruthy()

    // Check Badges on patient 1
    expect(screen.getByText('حساسیت')).toBeTruthy()
    expect(screen.getByText('اقساط')).toBeTruthy()
    expect(screen.getByText('چک')).toBeTruthy()

    // Check Financial balance
    expect(screen.getAllByText('۲,۰۰۰,۰۰۰ ت').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('تسویه').length).toBeGreaterThan(0)

    // Check Treatment counts
    expect(screen.getByText('۲ درمان')).toBeTruthy()
    expect(screen.getByText('۰ درمان')).toBeTruthy()

    // Check Avatars initial letters
    expect(screen.getByText('م')).toBeTruthy()
    expect(screen.getByText('ف')).toBeTruthy()
  })

  it('allows filter chip switching to filter debtors and search query in real-time', () => {
    const p1 = makePatient({ id: 'p-1', first_name: 'محمد', last_name: 'رضایی' })
    const p2 = makePatient({ id: 'p-2', first_name: 'فاطمه', last_name: 'احمدی' })

    const finances = new Map([
      ['p-1', { balance: 2_000_000, paid: 0, totalCost: 2_000_000 }],
      ['p-2', { balance: 0, paid: 500_000, totalCost: 500_000 }],
    ])

    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[p1, p2]}
          patientFinances={finances}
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

    // Click on debtor chip
    const chipsRail = screen.getByTestId('dentalcare-patient-chips')
    const debtorChip = within(chipsRail).getByText(/بدهکار/)
    fireEvent.click(debtorChip)

    // Only debtor (محمد رضایی) is shown
    expect(screen.getByText('محمد رضایی')).toBeTruthy()
    expect(screen.queryByText('فاطمه احمدی')).toBeNull()

    // Click back to 'همه'
    fireEvent.click(within(chipsRail).getByText('همه'))
    expect(screen.getByText('محمد رضایی')).toBeTruthy()
    expect(screen.getByText('فاطمه احمدی')).toBeTruthy()

    // Live search
    const searchInput = screen.getByRole('textbox', { name: 'Patient search' })
    fireEvent.change(searchInput, { target: { value: 'فاطمه' } })
    expect(screen.getByText('فاطمه احمدی')).toBeTruthy()
    expect(screen.queryByText('محمد رضایی')).toBeNull()
  })
})
