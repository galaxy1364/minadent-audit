import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
  RELEASE_NOTES,
} from './appVersion'
import Treatments from '../pages/Treatments'
import { DentifyProPatientModal } from '../components/DentifyProPatientModal'

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

// Mock haptics & chimes
vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    toggle: vi.fn(),
    cancel: vi.fn(),
    success: vi.fn(),
    pop: vi.fn(),
  },
  getHapticsEnabled: vi.fn().mockReturnValue(true),
  setHapticsEnabled: vi.fn(),
  getSoundEnabled: vi.fn().mockReturnValue(true),
  setSoundEnabled: vi.fn(),
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
    playError: vi.fn(),
  },
}))

// Mock API with Proxy fallback
vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>()
  const mockOverrides: Record<string, any> = {
    fetchEncounters: vi.fn().mockResolvedValue([
      {
        id: 'enc-1',
        patient_id: 'p-1',
        doctor_id: 'd-1',
        status: 'completed',
        total_amount: 500000,
        diagnosis: 'جرم‌گیری دوره‌ای',
        created_at: '2026-10-09T10:00:00Z',
      },
    ]),
    fetchTreatments: vi.fn().mockResolvedValue([
      {
        id: 'trt-1',
        patient_id: 'p-1',
        encounter_id: 'enc-1',
        procedure_name: 'جرم‌گیری کامل',
        cost: 500000,
        status: 'completed',
        tooth_number: '11',
      },
    ]),
    fetchProcedures: vi.fn().mockResolvedValue([
      { id: 'pr-1', name: 'جرم‌گیری کامل', code: 'D1110', default_price: 500000, category: 'preventive', is_active: true },
    ]),
    fetchPatients: vi.fn().mockResolvedValue([
      {
        id: 'p-1',
        first_name: 'علی',
        last_name: 'مرادی',
        file_number: '1048',
        phone: '09123456789',
        national_id: '0012847591',
        allergies: 'حساسیت به پنی‌سیلین',
        medical_conditions: 'دیابت کنترل شده',
        is_active: true,
      },
    ]),
    fetchDoctors: vi.fn().mockResolvedValue([
      { id: 'd-1', name: 'دکتر مهدی امیری', specialty: 'جراح دندانپزشک', is_active: true },
    ]),
    fetchLabs: vi.fn().mockResolvedValue([]),
    fetchLabOrders: vi.fn().mockResolvedValue([]),
    fetchPayments: vi.fn().mockResolvedValue([]),
    fetchImplantCases: vi.fn().mockResolvedValue([]),
    fetchCheques: vi.fn().mockResolvedValue([]),
    fetchAllInstallments: vi.fn().mockResolvedValue([]),
    fetchInventoryItems: vi.fn().mockResolvedValue([]),
    fetchToothRecords: vi.fn().mockResolvedValue([]),
  }

  return new Proxy(actual, {
    get(target, prop: string) {
      if (prop in mockOverrides) return mockOverrides[prop]
      if (typeof target[prop] === 'function') {
        return vi.fn().mockResolvedValue([])
      }
      return target[prop]
    },
  })
})

vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: () => ({
    id: 'test-user-1',
    clinic_id: 'c-1',
    role: 'owner',
    name: 'مدیر کلینیک',
  }),
  setActivePrincipal: vi.fn(),
  clearActivePrincipal: vi.fn(),
}))

vi.mock('../lib/clinicSettings', () => ({
  getClinicSetting: vi.fn().mockResolvedValue(null),
  setClinicSetting: vi.fn().mockResolvedValue(true),
  loadAllClinicSettings: vi.fn().mockResolvedValue({}),
}))

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-1', name: 'دکتر مهدی امیری', role: 'admin' },
    profile: { id: 'test-user-1', name: 'دکتر مهدی امیری', role: 'admin' },
    role: 'admin',
    currentDoctorId: 'd-1',
    isOffline: false,
    session: { access_token: 'mock-token' },
  }),
}))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user-1', name: 'دکتر مهدی امیری', role: 'admin' },
    profile: { id: 'test-user-1', name: 'دکتر مهدی امیری', role: 'admin' },
    role: 'admin',
    currentDoctorId: 'd-1',
  }),
}))

vi.mock('../context/ClinicContext', () => ({
  useClinic: () => ({
    clinic: { id: 'c-1', name: 'کلینیک تخصصی مینادنت' },
    clinics: [{ id: 'c-1', name: 'کلینیک تخصصی مینادنت' }],
    currentClinic: { id: 'c-1', name: 'کلینیک تخصصی مینادنت' },
  }),
}))

vi.mock('../context/NotificationContext', () => ({
  useNotification: () => ({
    addNotification: vi.fn(),
  }),
}))

describe('Phase 20 Contract - Treatments & Dentify Pro Patient Profile Modal (Loop 20 / 3.8.25)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('CONTRACT-20-VERSION: verifies 3.8.25 release metadata, audit release ID and Phase 20 loop', () => {
    expect(APP_VERSION).toBe('3.8.25')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-17')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-20')
    expect(RELEASE_NOTES).toContain('۳.۸.۲۵')
    expect(RELEASE_NOTES).toContain('MD-AUDIT-20261106-17')
  })

  it('CONTRACT-20-TREATMENTS: verifies Treatments matches DentalCare Photo 4 (Purple Hero, 3 Stat Cards, Summary, Chips)', async () => {
    render(
      <MemoryRouter>
        <Treatments />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-treatments-hero')).toBeDefined()
    })

    // Hero Title & Subtitle
    expect(screen.getAllByText('درمان‌ها').length).toBeGreaterThan(0)
    expect(screen.getByText(/مورد ثبت‌شده/)).toBeDefined()

    // 3 Stat Cards
    expect(screen.getByText('دستمزد پزشک')).toBeDefined()
    expect(screen.getByText('لابراتوار')).toBeDefined()
    expect(screen.getByText('مواد مصرفی')).toBeDefined()

    // Summary Line
    expect(screen.getByText(/کل:/)).toBeDefined()
    expect(screen.getByText(/پرداخت‌شده:/)).toBeDefined()
    expect(screen.getByText(/باقی:/)).toBeDefined()

    // Search Bar
    expect(screen.getByPlaceholderText('جستجو بیمار...')).toBeDefined()

    // Filter Chips Rail
    const chipsContainer = screen.getByTestId('treatment-filter-chips')
    expect(chipsContainer).toBeDefined()
    expect(screen.getAllByText('همه').length).toBeGreaterThan(0)
    expect(screen.getAllByText('برنامه‌ریزی').length).toBeGreaterThan(0)
    expect(screen.getAllByText('در حال انجام').length).toBeGreaterThan(0)
    expect(screen.getAllByText('تکمیل‌شده').length).toBeGreaterThan(0)
    expect(screen.getAllByText('لغوشده').length).toBeGreaterThan(0)
  })

  it('CONTRACT-20-DENTIFY-PRO-MODAL: verifies Dentify Pro modal matches Photo 1 (Avatar, Alert Banner, Tabs, Gemini AI)', async () => {
    const mockPatient = {
      id: 'p-1',
      first_name: 'علی',
      last_name: 'مرادی',
      file_number: '1048',
      phone: '09123456789',
      national_id: '0012847591',
      allergies: 'حساسیت به پنی‌سیلین',
      medical_conditions: 'دیابت کنترل شده',
      is_active: true,
    } as any

    const onClose = vi.fn()
    const onPrint = vi.fn()

    render(
      <DentifyProPatientModal
        open={true}
        onClose={onClose}
        patient={mockPatient}
        balance={16500000}
        onPrintInvoice={onPrint}
      />
    )

    // Modal container
    const modal = screen.getByTestId('dentify-pro-patient-modal')
    expect(modal).toBeDefined()

    // Demographics matching Photo 1
    expect(screen.getByText('علی مرادی')).toBeDefined()
    expect(screen.getByText('۳۸ ساله (مرد)')).toBeDefined()
    expect(screen.getByText('ع')).toBeDefined() // Emerald squircle initial
    expect(screen.getByText(/D-(1048|۱۰۴۸)/)).toBeDefined()

    // Action buttons & debt
    expect(screen.getByText('فاکتور درمان')).toBeDefined()
    expect(screen.getByText('کارت QR')).toBeDefined()
    expect(screen.getByText(/بدهکار: ۱۶,۵۰۰,۰۰۰ تومان/)).toBeDefined()

    // Medical Alert Yellow Banner
    expect(screen.getByText(/هشدار پزشکی:/)).toBeDefined()
    expect(screen.getByText(/حساسیت به پنی‌سیلین/)).toBeDefined()

    // Tab Chips
    expect(screen.getByText('هوش مصنوعی')).toBeDefined()
    expect(screen.getByText('تصاویر و OPG')).toBeDefined()
    expect(screen.getByText('کیس ایمپلنت')).toBeDefined()
    expect(screen.getByText('پروتز')).toBeDefined()

    // Gemini Clinical AI Card
    expect(screen.getByText('تحلیل هوشمند بالینی ژمینی دنتال')).toBeDefined()
    expect(screen.getByText('تحلیل پرونده')).toBeDefined()

    // Footer buttons
    expect(screen.getByText('بستن پرونده')).toBeDefined()
    expect(screen.getByText('چاپ صورتحساب بیمار')).toBeDefined()

    // Interactive button triggers
    fireEvent.click(screen.getByText('بستن پرونده'))
    expect(onClose).toHaveBeenCalled()
  })
})
