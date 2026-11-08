import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import React from 'react'

// Mock dependencies for clean test isolation
vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    session: { user: { id: 'staff-1', email: 'mostafa.hasanvand@gmail.com' } },
    profile: {
      id: 'staff-1',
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
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'appt-1',
      patient_id: 'p-1',
      patient: { id: 'p-1', first_name: 'مصطفی', last_name: 'حسنوند', file_number: '1', phone: '09191145612' },
      doctor: { id: 'doc-1', name: 'مهدی امیری' },
      unit: { id: 'u-1', name: 'یونیت ۱' },
      date: new Date().toISOString().slice(0, 10),
      start_time: '10:00',
      end_time: '10:30',
      type: 'scaling',
      status: 'scheduled',
      notes: 'جرم‌گیری دوره‌ای فک بالا و پایین',
      estimated_fee: 1200000,
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', first_name: 'مصطفی', last_name: 'حسنوند', file_number: '1', phone: '09191145612', is_active: true },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true },
  ]),
  fetchUnits: vi.fn().mockResolvedValue([
    { id: 'u-1', name: 'یونیت ۱', is_active: true },
  ]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import { LayoutInner } from '../components/Layout'
import Appointments from '../pages/Appointments'

describe('Phase 35 Unified Top Dock, Upgraded Icons, and Appointments Redesign Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.40 and release ID MD-AUDIT-20261106-32', () => {
    expect(APP_VERSION >= '3.8.40').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-32').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-35')
  })

  it('2. verifies Unified Top Dock in Layout with upgraded icons, lock & save, role dropdown, account bar, and safety banner', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div data-testid="test-child">محتوای ماژول</div>
        </LayoutInner>
      </MemoryRouter>
    )

    // Brand and logo: pure مینادنتال, no فلوپ or subtitle
    expect(screen.getByText('مینادنتال')).toBeTruthy()
    expect(screen.queryByText('فلوپ')).toBeNull()
    expect(screen.queryByText('مدیریت یکپارچه مطب')).toBeNull()

    // Upgraded interactive role selector
    const roleSelector = screen.getByTestId('floot-role-selector')
    expect(roleSelector).toBeTruthy()
    expect(screen.getByTestId('dock-active-role')).toBeTruthy()

    // Upgraded Dock Lock & Save button
    const lockBtn = screen.getByTestId('dock-lock-save-btn')
    expect(lockBtn).toBeTruthy()
    fireEvent.click(lockBtn)

    // Integrated Account Bar
    const accountBar = screen.getByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(within(accountBar).getByText(/Mostafa Hasanvand/i)).toBeTruthy()
    expect(within(accountBar).getByText('مدیریت کارکنان')).toBeTruthy()
    expect(within(accountBar).getByText('حساب پزشکان')).toBeTruthy()
    expect(within(accountBar).getByText('خروج')).toBeTruthy()

    // Integrated Safety Advisory Banner
    const safetyBanner = screen.getByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(within(safetyBanner).getByText(/نسخه در حال آزمون/i)).toBeTruthy()
  })

  it('3. verifies NO DUPLICATION of account bar or safety banner when child page is rendered inside Layout', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <LayoutInner>
          <Appointments />
        </LayoutInner>
      </MemoryRouter>
    )

    // Ensure account bar and safety banner are rendered exactly ONCE in the document
    const accountBars = screen.getAllByTestId('floot-account-bar')
    expect(accountBars.length).toBe(1)

    const safetyBanners = screen.getAllByTestId('floot-safety-banner')
    expect(safetyBanners.length).toBe(1)
  })

  it('4. verifies Appointments module redesign matching Photo 4 (Hero card, pills rail, subheader, and Floot card)', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Appointments />
      </MemoryRouter>
    )

    // Hero Header Card matching Photo 4
    const heroCard = await screen.findByTestId('floot-appointments-hero')
    expect(heroCard).toBeTruthy()
    expect(screen.getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(screen.getByText('زمان‌بندی و مدیریت نوبت')).toBeTruthy()
    expect(screen.getByText(/\+ ثبت جدید/i)).toBeTruthy()

    // 4-Segmented Capsule Filter Pills matching Photo 4
    const pillsRail = await screen.findByTestId('floot-appointments-pills')
    expect(pillsRail).toBeTruthy()
    expect(within(pillsRail).getByText('امروز')).toBeTruthy()
    expect(within(pillsRail).getByText('تقویم شمسی')).toBeTruthy()
    expect(within(pillsRail).getByText('همه نوبت‌ها')).toBeTruthy()
    expect(within(pillsRail).getByText('پزشکان و یونیت‌ها')).toBeTruthy()

    // Sub-section header with purple "+ افزودن" button
    const quickAddBtn = await screen.findByTestId('appointments-quick-add')
    expect(quickAddBtn).toBeTruthy()
    expect(screen.getByText(/\+ افزودن/i)).toBeTruthy()
    expect(screen.getAllByText(/رکورد ثبت‌شده/i).length).toBeGreaterThanOrEqual(1)

    // Floot Appointment Card matching Photo 4
    const apptCard = await screen.findByTestId('floot-appointment-card')
    expect(apptCard).toBeTruthy()
    expect(within(apptCard).getAllByText(/مصطفی/i).length).toBeGreaterThanOrEqual(1)
    expect(within(apptCard).getAllByText(/حسنوند/i).length).toBeGreaterThanOrEqual(1)
  })

  it('5. verifies Bottom Floating Dock includes 5 tabs matching Photos 1-4', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div>داشبورد</div>
        </LayoutInner>
      </MemoryRouter>
    )

    // Mobile dock navigation labels
    const dock = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    expect(dock).toBeTruthy()
    expect(within(dock).getAllByText('داشبورد').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('نوبت‌ها').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('درمان').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('بیماران').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('بیشتر').length).toBeGreaterThanOrEqual(1)
  })
})
