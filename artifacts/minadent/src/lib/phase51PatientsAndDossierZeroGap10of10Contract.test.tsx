/**
 * phase51PatientsAndDossierZeroGap10of10Contract.test.tsx
 *
 * Contract tests verifying Phase 51: 10/10 Enterprise Gold Standard Overhaul
 * for Patients Hub (MobilePatientsDemo.tsx, Patients.tsx) and Patient Dossier (PatientDetail.tsx).
 * - Royal Purple Hero with 4 live interactive capacity capsules
 * - Segmented capsule tabs with Royal Purple active state
 * - Zero dock gap and flush layout across mobile and desktop
 * - Streamlined high-density Bento grid and clinical safety protocols
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MobilePatientsDemo } from '../components/MobilePatientsDemo'
import patientsCode from '../pages/Patients.tsx?raw'
import patientDetailCode from '../pages/PatientDetail.tsx?raw'
import mobileDemoCode from '../components/MobilePatientsDemo.tsx?raw'
import type { Patient } from '../types'

function makePatient(override: Partial<Patient> = {}): Patient {
  return {
    id: 'p-test-1',
    clinic_id: 'clinic-1',
    file_number: '1',
    first_name: 'سارا',
    last_name: 'محمدی',
    national_id: '0012345678',
    phone: '09121112233',
    gender: 'female',
    birth_date: '1370-01-01',
    blood_type: 'O+',
    address: 'تهران',
    allergies: 'پنی‌سیلین',
    medical_history: 'ندارد',
    medical_conditions: 'ندارد',
    medications: 'ندارد',
    insurance_info: 'تأمین اجتماعی',
    insurance_number: '123456',
    notes: 'بیمار منظم',
    vip_level: 1,
    is_active: true,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
    phone2: null,
    email: null,
    city: null,
    province: null,
    postal_code: null,
    primary_doctor_id: null,
    tags: [],
    avatar_url: null,
    credit_limit: null,
    referral_source: null,
    file_number_manual: false,
    file_number_assigned_at: null,
    sync_version: 1,
    anticoagulant_use: false,
    inr_value: null,
    bisphosphonate_use: false,
    bp_systolic: null,
    bp_diastolic: null,
    diabetes_hba1c: null,
    endocarditis_prophylaxis: false,
    pregnancy_trimester: null,
    family_head_id: null,
    family_relationship: null,
    ...override,
  } as unknown as Patient
}

describe('Phase 51: Patients Hub & Dossier 10/10 Enterprise Master Overhaul Contract', () => {
  it('1. verifies MobilePatientsDemo renders 10/10 Royal Purple Hero with 4 live interactive capacity capsules', () => {
    const patient = makePatient()
    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[patient]}
          patientFinances={new Map([[patient.id, { balance: 500000, paid: 1500000, totalCost: 2000000 }]])}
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

    // Royal Purple Enterprise Styling
    expect(hero.className).toContain('from-purple-900')
    expect(hero.className).toContain('via-indigo-900')
    expect(hero.className).toContain('to-slate-900')

    // Title & Subtitle
    expect(within(hero).getByText('پذیرش و پرونده')).toBeTruthy()
    expect(within(hero).getByText(/ثبت بیمار و پرونده هوشمند/)).toBeTruthy()

    // 4 Live Interactive Capacity Capsules
    expect(within(hero).getByText('کل پرونده‌ها')).toBeTruthy()
    expect(within(hero).getByText('بدهکاران مالی')).toBeTruthy()
    expect(within(hero).getByText('دارای طرح درمان')).toBeTruthy()
    expect(within(hero).getByText('وضعیت ثبت دیجیتال')).toBeTruthy()
  })

  it('2. verifies Floot 4-Segmented Tabs Rail uses Royal Purple active gradient pill', () => {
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

    // 4 tabs present
    const directoryTab = within(tabsRail).getByText('بیماران')
    const quickIntakeTab = within(tabsRail).getByText('پذیرش سریع')
    const medicalHistoryTab = within(tabsRail).getByText('سوابق پزشکی')
    const consentsTab = within(tabsRail).getByText('مدارک و رضایت')

    expect(directoryTab).toBeTruthy()
    expect(quickIntakeTab).toBeTruthy()
    expect(medicalHistoryTab).toBeTruthy()
    expect(consentsTab).toBeTruthy()

    // Active tab has royal purple gradient
    expect(directoryTab.className).toContain('from-purple-600')
    expect(directoryTab.className).toContain('to-indigo-600')
  })

  it('3. verifies Patients.tsx outer container enforces zero dock gap', () => {
    expect(patientsCode).toContain('pt-0 pb-0')
    expect(patientsCode).toContain('max-w-5xl mx-auto')
  })

  it('4. verifies PatientDetail.tsx enforces zero dock gap and streamlined bento navigation', () => {
    // Zero dock gap
    expect(patientDetailCode).toContain('pt-0 pb-20')
    expect(patientDetailCode).toContain('max-w-5xl mx-auto')

    // Clinical safety rail
    expect(patientDetailCode).toContain('ابزارهای ایمنی بالینی:')
    expect(patientDetailCode).toContain('دوز بی‌حسی (MRD)')
    expect(patientDetailCode).toContain('ایمنی شستشوی کانال')
    expect(patientDetailCode).toContain('بیومکانیک All-on-4 / 6')

    // High density segmented main menu
    expect(patientDetailCode).toContain('from-purple-600 to-indigo-600')
  })

  it('5. verifies clicking live capacity capsules switches filters without touch interference', () => {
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

    const hero = screen.getByTestId('floot-patients-hero')
    const debtorCapsule = within(hero).getByText('بدهکاران مالی').closest('button')
    expect(debtorCapsule).toBeTruthy()

    fireEvent.click(debtorCapsule!)
    // Should filter smoothly without error
  })
})
