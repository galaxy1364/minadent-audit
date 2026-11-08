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
      id: 'p-1',
      first_name: 'مصطفی',
      last_name: 'حسنوند',
      file_number: '1',
      phone: '09191145612',
      national_id: '8980816432',
      is_active: true,
    },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true },
  ]),
  fetchUnits: vi.fn().mockResolvedValue([
    { id: 'u-1', name: 'یونیت ۱', is_active: true },
  ]),
  fetchPrescriptions: vi.fn().mockResolvedValue([
    {
      id: 'rx-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      status: 'active',
      items: [
        { medication_name: 'Amoxicillin 500mg', dosage: 'هر ۸ ساعت', frequency: 'TID', duration: '7 days', notes: 'با آب فراوان' },
      ],
      created_at: new Date().toISOString(),
      tracking_code: 'RX-99124',
    },
  ]),
  createPrescription: vi.fn().mockResolvedValue({ id: 'rx-new' }),
  updatePrescription: vi.fn().mockResolvedValue({ id: 'rx-1' }),
  fetchRadiologyImages: vi.fn().mockResolvedValue([
    {
      id: 'rad-1',
      patient_id: 'p-1',
      image_type: 'panoramic',
      image_url: 'https://example.com/opg.jpg',
      description: 'OPG اولیه',
      tooth_number: null,
      taken_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
  ]),
  createRadiologyImage: vi.fn().mockResolvedValue({ id: 'rad-new' }),
  updateRadiologyImage: vi.fn().mockResolvedValue({ id: 'rad-1' }),
  fetchReminders: vi.fn().mockResolvedValue([
    {
      id: 'rem-1',
      patientId: 'p-1',
      patientName: 'مصطفی حسنوند',
      category: 'cheque',
      title: 'سررسید چک صیادی',
      dueDate: new Date().toISOString(),
      daysLeft: 0,
      amount: 25000000,
    },
  ]),
  fetchManualReminders: vi.fn().mockResolvedValue([]),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchCashRegisterSessions: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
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
  fetchNotificationSubscriptions: vi.fn().mockResolvedValue([]),
  createNotificationSubscription: vi.fn().mockResolvedValue({ id: 'sub-1' }),
  deleteNotificationSubscription: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Prescriptions from '../pages/Prescriptions'
import Radiology from '../pages/Radiology'
import Reminders from '../pages/Reminders'

describe('Phase 38 Clinical Excellence Harmonization Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
    global.ResizeObserver = MockResizeObserver as any
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.43 and release ID MD-AUDIT-20261106-35', () => {
    expect(APP_VERSION >= '3.8.43').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-35').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-38')
  })

  it('2. verifies Prescriptions Module: Floot Hero banner, capsule pills, subheader, and prescription card', async () => {
    render(
      <MemoryRouter initialEntries={['/prescriptions']}>
        <Prescriptions />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-prescriptions-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('نسخه‌نویسی و دارودرمانی')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-prescriptions-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-prescriptions-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('prescriptions-quick-add')).toBeTruthy()

    // Prescription Card
    const card = await screen.findByTestId('floot-prescription-card')
    expect(card).toBeTruthy()
  })

  it('3. verifies Radiology Module: Floot Hero banner, capsule pills, subheader, and radiology card', async () => {
    render(
      <MemoryRouter initialEntries={['/radiology']}>
        <Radiology />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-radiology-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('رادیولوژی و تصویربرداری تشخیصی')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-radiology-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-radiology-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('radiology-quick-add')).toBeTruthy()

    // Radiology Card
    const card = await screen.findByTestId('floot-radiology-card')
    expect(card).toBeTruthy()
  })

  it('4. verifies Reminders Module: Floot Hero banner, capsule pills, subheader, and reminder card', async () => {
    render(
      <MemoryRouter initialEntries={['/reminders']}>
        <Reminders />
      </MemoryRouter>
    )

    // Floot Hero Banner
    const hero = await screen.findByTestId('floot-reminders-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('یادآوری و آلارم‌های هوشمند')).toBeTruthy()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-reminders-pills')
    expect(pills).toBeTruthy()

    // Section Subheader
    const subheader = await screen.findByTestId('floot-reminders-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByTestId('reminders-quick-add')).toBeTruthy()

    // Reminder Cards
    const cards = await screen.findAllByTestId('floot-reminder-card')
    expect(cards.length).toBeGreaterThan(0)
  })
})
