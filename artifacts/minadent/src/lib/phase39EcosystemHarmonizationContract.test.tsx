import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import React from 'react'

// Mock ResizeObserver for Recharts in JSDOM
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = MockResizeObserver as any

// Mock dependencies
vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: vi.fn().mockReturnValue({ id: 'usr-1', clinic_id: 'clinic-1', role: 'owner' }),
  setActivePrincipal: vi.fn(),
}))

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    session: { user: { id: 'staff-1', email: 'mostafa.hasanvand@gmail.com' } },
    profile: {
      id: 'staff-1',
      clinic_id: 'clinic-1',
      full_name: 'Mostafa Hasanvand',
      role: 'owner',
      doctor_id: 'doc-1',
    },
    signOut: vi.fn(),
    isOffline: false,
    loading: false,
  }),
  useOptionalAuth: () => ({
    session: { user: { id: 'staff-1', email: 'mostafa.hasanvand@gmail.com' } },
    profile: {
      id: 'staff-1',
      clinic_id: 'clinic-1',
      full_name: 'Mostafa Hasanvand',
      role: 'owner',
      doctor_id: 'doc-1',
    },
    signOut: vi.fn(),
    isOffline: false,
    loading: false,
  }),
}))

vi.mock('../lib/realtimeSync', () => ({
  useDataRefresh: vi.fn(),
  initRealtimeSync: vi.fn(() => vi.fn()),
}))

vi.mock('../lib/sync', () => ({
  initSyncEngine: vi.fn(() => vi.fn()),
  subscribeSync: vi.fn(() => vi.fn()),
  syncNow: vi.fn().mockResolvedValue(undefined),
  SyncStatus: { OK: 'ok' },
}))

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'p-moradi',
      first_name: 'علی',
      last_name: 'مرادی',
      file_number: '1',
      phone: '09121234567',
      national_id: '0018374621',
      is_active: true,
    },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', staff_id: 'staff-1', name: 'مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true },
  ]),
  fetchUnits: vi.fn().mockResolvedValue([
    { id: 'u-1', name: 'یونیت ۱', is_active: true },
  ]),
  fetchInsuranceCompanies: vi.fn().mockResolvedValue([
    {
      id: 'c-dana',
      clinic_id: 'clinic-1',
      name: 'بیمه دانا',
      code: 'DANA-01',
      tier: 'supplementary',
      is_active: true,
      coverage_percentage: 90,
      discount_percentage: 10,
    },
  ]),
  fetchInsuranceClaims: vi.fn().mockResolvedValue([
    {
      id: 'demo-claim-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-moradi',
      company_id: 'c-dana',
      claim_number: 'DAN-984210',
      amount: 3250000,
      approved_amount: 2925000,
      status: 'approved',
      submitted_at: new Date().toISOString(),
      response_at: new Date().toISOString(),
      payment_recorded_at: null,
      notes: 'ترمیم کامپوزیت ۳ سطحی MOD',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ]),
  createInsuranceCompany: vi.fn().mockResolvedValue({ id: 'comp-new' }),
  updateInsuranceCompany: vi.fn().mockResolvedValue({ id: 'c-dana' }),
  deactivateInsuranceCompany: vi.fn().mockResolvedValue(undefined),
  createInsuranceClaim: vi.fn().mockResolvedValue({ id: 'claim-new' }),
  updateInsuranceClaim: vi.fn().mockResolvedValue({ id: 'demo-claim-1' }),
  deleteInsuranceClaim: vi.fn().mockResolvedValue(undefined),
  fetchInventoryItems: vi.fn().mockResolvedValue([
    {
      id: 'inv-1',
      name: 'کامپوزیت یونیورسال Gradia Direct',
      brand: 'GC Japan',
      category_id: 'cat-1',
      unit: 'تیوب',
      quantity: 12,
      min_quantity: 4,
      unit_cost: 850000,
      supplier: 'شرکت صبا دندان',
      location: 'قفسه مواد ترمیمی A2',
      is_active: true,
      barcode: '6901234567890',
    },
  ]),
  fetchInventoryCategories: vi.fn().mockResolvedValue([
    { id: 'cat-1', name: 'مواد ترمیمی و زیبایی', description: 'کامپوزیت و باندینگ' },
  ]),
  createInventoryItem: vi.fn().mockResolvedValue({ id: 'inv-new' }),
  updateInventoryItem: vi.fn().mockResolvedValue({ id: 'inv-1' }),
  deactivateInventoryItem: vi.fn().mockResolvedValue(undefined),
  fetchStaff: vi.fn().mockResolvedValue([
    {
      id: 'staff-1',
      clinic_id: 'clinic-1',
      full_name: 'دکتر مهدی امیری',
      role: 'doctor',
      is_doctor: true,
      is_clinic_owner: true,
      is_active: true,
      specialty: 'جراح و دندانپزشک',
      license_number: '148290',
      phone: '09121112233',
      email: 'dr.amiri@gmail.com',
      salary: null,
      share_percentage: 50,
      share_type: 'net_split',
    },
  ]),
  createStaff: vi.fn().mockResolvedValue({ id: 'staff-new' }),
  updateStaff: vi.fn().mockResolvedValue({ id: 'staff-1' }),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchStaffLoginStatuses: vi.fn().mockResolvedValue(new Map()),
  fetchStaffRoles: vi.fn().mockResolvedValue([]),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchCashRegisterSessions: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 1,
    todayAppointments: 0,
    pendingTreatments: 0,
    monthlyRevenue: 0,
  }),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  fetchImplantCostItems: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Insurance from '../pages/Insurance'
import Inventory from '../pages/Inventory'
import Staff from '../pages/Staff'

describe('Phase 39 Ecosystem Harmonization Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
    global.ResizeObserver = MockResizeObserver as any
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.44 and release ID MD-AUDIT-20261106-36', () => {
    expect(APP_VERSION >= '3.8.44').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-36').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-39')
  })

  it('2. verifies Insurance Module: Floot Hero banner, capsule pills, subheader, and claim card', async () => {
    render(
      <MemoryRouter initialEntries={['/insurance']}>
        <Insurance />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-insurance-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('بیمه‌های پایه و تکمیلی درمان')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-insurance-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-insurance-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('insurance-quick-add')).toBeTruthy()

    // Claim Card
    const card = await screen.findByTestId('floot-insurance-claim-card')
    expect(card).toBeTruthy()
  })

  it('3. verifies Inventory Module: Floot Hero banner, capsule pills, subheader, and inventory row', async () => {
    render(
      <MemoryRouter initialEntries={['/inventory']}>
        <Inventory />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-inventory-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('مدیریت انبار و اقلام مصرفی')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-inventory-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-inventory-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('inventory-quick-add')).toBeTruthy()

    // Inventory Table Row
    const row = await screen.findByTestId('floot-inventory-row')
    expect(row).toBeTruthy()
  })

  it('4. verifies Staff Module: Floot Hero banner, capsule pills, subheader, and staff card', async () => {
    render(
      <MemoryRouter initialEntries={['/staff']}>
        <Staff />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-staff-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('پرسنل، پزشکان و تسویه کارانه')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-staff-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-staff-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('staff-quick-add')).toBeTruthy()

    // Staff Card (in grid mode)
    const card = await screen.findByTestId('floot-staff-card')
    expect(card).toBeTruthy()
  })
})
