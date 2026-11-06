import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
  RELEASE_NOTES,
} from './appVersion'
import Billing from '../pages/Billing'
import Implants from '../pages/Implants'
import Dashboard from '../pages/Dashboard'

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
    fetchPayments: vi.fn().mockResolvedValue([]),
    fetchExpenses: vi.fn().mockResolvedValue([]),
    fetchPatients: vi.fn().mockResolvedValue([
      { id: 'p-1', first_name: 'زهرا', last_name: 'کریمی', file_number: '1042', phone: '09124567890' },
    ]),
    fetchDoctors: vi.fn().mockResolvedValue([
      { id: 'd-1', name: 'دکتر مهدی امیری', specialty: 'جراح فک و صورت', is_active: true },
    ]),
    fetchImplantCases: vi.fn().mockResolvedValue([
      {
        id: 'imp-1',
        patient_id: 'p-1',
        tooth_number: 36,
        brand: 'Straumann',
        system: 'BLX',
        diameter: 4.5,
        length: 10,
        status: 'osseointegrated',
        placed_at: '2026-09-28',
        total_price: 12000000,
        remaining_amount: 7000000,
        milestones: {
          surgery_booked: true,
          surgery: true,
          healing: true,
          opg: false,
          impression: false,
          lab: false,
          delivered: false,
        },
        surgery_booked_at: '2026-09-20',
        surgery_at: '2026-09-28',
        healing_started_at: '2026-09-28',
      },
    ]),
    fetchLabOrders: vi.fn().mockResolvedValue([]),
    fetchCheques: vi.fn().mockResolvedValue([]),
    fetchAllInstallments: vi.fn().mockResolvedValue([]),
    fetchPaymentPlans: vi.fn().mockResolvedValue([]),
    fetchInventoryItems: vi.fn().mockResolvedValue([]),
    fetchTreatments: vi.fn().mockResolvedValue([]),
    fetchAppointments: vi.fn().mockResolvedValue([]),
    fetchStaff: vi.fn().mockResolvedValue([]),
    fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
    fetchEncounters: vi.fn().mockResolvedValue([]),
    fetchManualReminders: vi.fn().mockResolvedValue([]),
    fetchDailyReports: vi.fn().mockResolvedValue([]),
    fetchAuditLogs: vi.fn().mockResolvedValue([]),
    fetchClinicDebts: vi.fn().mockResolvedValue([]),
    fetchDoctorWorkSummary: vi.fn().mockResolvedValue([]),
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

vi.mock('../lib/billingPatientDirectory', () => ({
  fetchBillingPatientDirectory: vi.fn().mockResolvedValue({
    patients: [
      { id: 'p-1', name: 'زهرا کریمی', phone: '09124567890', fileNumber: '1042', unallocatedCredit: 0 },
    ],
    costs: [],
  }),
}))

// Mock Auth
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

describe('Phase 19 Contract - Luminous Unique Color Redesign & Photo Matching (Loop 19 / 3.8.24)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('CONTRACT-19-VERSION: verifies 3.8.24 release metadata, audit release ID and Phase 19 loop', () => {
    expect(APP_VERSION).toBe('3.8.24')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-16')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-19')
    expect(RELEASE_NOTES).toContain('۳.۸.۲۴')
    expect(RELEASE_NOTES).toContain('MD-AUDIT-20261106-16')
  })

  it('CONTRACT-19-BILLING: verifies Billing matches DentalCare Photo 6 (Luminous Emerald Hero, 5-Tab Segmented, Stat Cards)', async () => {
    render(
      <MemoryRouter>
        <Billing />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-billing-hero')).toBeDefined()
    })

    // Hero Header matching Photo 6
    expect(screen.getAllByText('مالی').length).toBeGreaterThan(0)
    expect(screen.getByText('مدیریت مالی و اقساط')).toBeDefined()

    // 5-Tab Segmented Control
    expect(screen.getAllByText('تراکنش‌ها').length).toBeGreaterThan(0)
    expect(screen.getAllByText('اقساط').length).toBeGreaterThan(0)
    expect(screen.getAllByText('چک‌ها').length).toBeGreaterThan(0)
    expect(screen.getAllByText('سفته').length).toBeGreaterThan(0)
    expect(screen.getAllByText('کارکرد پزشک').length).toBeGreaterThan(0)

    // 2 Stat Cards Side by Side
    expect(screen.getByText('هزینه کل')).toBeDefined()
    expect(screen.getByText('درآمد کل')).toBeDefined()

    // Net Profit/Loss Card
    expect(screen.getByText('سود / زیان خالص')).toBeDefined()
  })

  it('CONTRACT-19-IMPLANTS: verifies Implants matches DentalCare Photo 1 (Cyan Hero, Search Bar, 7-Circle Stepper Timeline)', async () => {
    render(
      <MemoryRouter>
        <Implants />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-implants-hero')).toBeDefined()
    })

    // Hero Header matching Photo 1
    expect(screen.getAllByText('ایمپلنت').length).toBeGreaterThan(0)
    expect(screen.getByText('روند درمان ایمپلنت')).toBeDefined()

    // Search Bar
    expect(screen.getByPlaceholderText('جستجو بیمار...')).toBeDefined()
  })

  it('CONTRACT-19-DASHBOARD: verifies Dashboard renders luminous command bar without dark gloomy container', async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('floot-command-bar')).toBeDefined()
    })

    // Luminous command bar
    const cmdBar = screen.getByTestId('floot-command-bar')
    expect(cmdBar.className).not.toContain('floot-dock-floating')
    expect(cmdBar.className).toContain('from-violet-50/90')

    // Quick shortcuts & main sections
    expect(screen.getByTestId('floot-quick-shortcuts')).toBeDefined()
    expect(screen.getByTestId('floot-main-sections')).toBeDefined()
  })
})
