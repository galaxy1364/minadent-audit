import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import React from 'react'

// Mock dependencies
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
  fetchTreatments: vi.fn().mockResolvedValue([
    {
      id: 't-1',
      patient_id: 'p-1',
      procedure_code: 'D1110',
      procedure: { name: 'جرم‌گیری', code: 'D1110' },
      tooth_number: '46',
      status: 'planned',
      cost: 500000,
      discount: 0,
    },
  ]),
  fetchEncounters: vi.fn().mockResolvedValue([
    {
      id: 'enc-1',
      patient_id: 'p-1',
      diagnosis: 'جرم‌گیری و بروساژ',
      status: 'planned',
      created_at: new Date().toISOString(),
    },
  ]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([
    { id: 'proc-1', code: 'D1110', name: 'جرم‌گیری', category: 'preventive', default_fee: 500000 },
  ]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 1,
    todayAppointments: 1,
    pendingTreatments: 1,
    monthlyRevenue: 1000000,
  }),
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
import Dashboard from '../pages/Dashboard'
import Patients from '../pages/Patients'
import Treatments from '../pages/Treatments'
import Appointments from '../pages/Appointments'

describe('Phase 36 Mobile 4 Photos Alignment Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.41 and release ID MD-AUDIT-20261106-33', () => {
    expect(APP_VERSION >= '3.8.41').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-33').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-36')
  })

  it('2. verifies Photo 1: Patients Module (Hero card, capsule tabs, subheader, and Floot card with 3 action rows)', async () => {
    render(
      <MemoryRouter initialEntries={['/patients']}>
        <Patients />
      </MemoryRouter>
    )

    // Hero Header matching Photo 1
    const hero = await screen.findByTestId('floot-patients-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('پذیرش و پرونده')).toBeTruthy()
    expect(within(hero).getByText('ثبت بیمار و پرونده هوشمند')).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید/i)).toBeTruthy()

    // 4-Segmented Capsule Tabs matching Photo 1
    const tabs = await screen.findByTestId('floot-patient-tabs')
    expect(tabs).toBeTruthy()
    expect(within(tabs).getByText('بیماران')).toBeTruthy()
    expect(within(tabs).getByText('پذیرش سریع')).toBeTruthy()
    expect(within(tabs).getByText('سوابق پزشکی')).toBeTruthy()
    expect(within(tabs).getByText('مدارک و رضایت')).toBeTruthy()

    // Subheader
    expect(screen.getByText(/\+ افزودن/i)).toBeTruthy()
    expect(screen.getAllByText(/رکورد ثبت‌شده/i).length).toBeGreaterThanOrEqual(1)

    // Patient Card matching Photo 1
    const card = await screen.findByTestId('floot-patient-card')
    expect(card).toBeTruthy()
    expect(within(card).getAllByText(/مصطفی/i).length).toBeGreaterThanOrEqual(1)
    expect(within(card).getAllByText(/حسنوند/i).length).toBeGreaterThanOrEqual(1)
    expect(within(card).getByTestId('patient-card-treatments-link-p-1')).toBeTruthy()
    expect(within(card).getByTestId('patient-card-finance-link-p-1')).toBeTruthy()
    expect(within(card).getByTestId('patient-card-implants-link-p-1')).toBeTruthy()
    expect(within(card).getAllByText(/درمان‌های بیمار/i).length).toBeGreaterThanOrEqual(1)
    expect(within(card).getAllByText(/امور مالی بیمار/i).length).toBeGreaterThanOrEqual(1)
    expect(within(card).getAllByText(/روند ایمپلنت/i).length).toBeGreaterThanOrEqual(1)
  })

  it('3. verifies Photo 2: Dashboard Command Bar and Main Sections layout', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    // Command Bar matching Photo 2
    const cmdBar = await screen.findByTestId('floot-command-bar')
    expect(cmdBar).toBeTruthy()
    expect(within(cmdBar).getByText(/\+ نوبت جدید/i)).toBeTruthy()
    expect(within(cmdBar).getByText(/مرکز آماده است/i)).toBeTruthy()

    // Quick shortcuts 8 cards
    const shortcuts = await screen.findByTestId('floot-quick-shortcuts')
    expect(shortcuts).toBeTruthy()
    expect(screen.getByText('شروع سریع و میانبرهای ضروری')).toBeTruthy()

    // Main clinic sections matching Photo 2
    const mainSections = await screen.findByTestId('floot-main-sections')
    expect(mainSections).toBeTruthy()
    expect(within(mainSections).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(within(mainSections).getByText('پذیرش و پرونده')).toBeTruthy()
  })

  it('4. verifies Photo 3: Treatments Module (Hero, capsule filter pills, subheader, and Treatment card)', async () => {
    render(
      <MemoryRouter initialEntries={['/treatments']}>
        <Treatments />
      </MemoryRouter>
    )

    // Hero Header matching Photo 3
    const hero = await screen.findByTestId('floot-treatments-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('درمان و چارت')).toBeTruthy()
    expect(within(hero).getByText(/دندان‌ها، طرح و سوابق درمان/i)).toBeTruthy()
    expect(screen.getByText(/\+ ثبت جدید/i)).toBeTruthy()

    // Capsule Filter Pills matching Photo 3
    const pills = await screen.findByTestId('floot-treatment-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('طرح درمان')).toBeTruthy()
    expect(within(pills).getByText('چارت FDI')).toBeTruthy()
    expect(within(pills).getByText('در حال انجام')).toBeTruthy()
    expect(within(pills).getByText('درمان‌های تکمیل‌شده')).toBeTruthy()

    // Subheader
    const subheader = await screen.findByTestId('treatment-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByText(/\+ افزودن/i)).toBeTruthy()
    expect(within(subheader).getByText(/رکورد ثبت‌شده/i)).toBeTruthy()
  })

  it('5. verifies Photo 4: Appointments Module (Hero, capsule filter pills, subheader, and Floot card)', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Appointments />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-appointments-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید/i)).toBeTruthy()

    const pills = await screen.findByTestId('floot-appointments-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('امروز')).toBeTruthy()
    expect(within(pills).getByText('تقویم شمسی')).toBeTruthy()

    const quickAdd = await screen.findByTestId('appointments-quick-add')
    expect(quickAdd).toBeTruthy()
    expect(screen.getByText(/\+ افزودن/i)).toBeTruthy()

    const apptCard = await screen.findByTestId('floot-appointment-card')
    expect(apptCard).toBeTruthy()
    expect(within(apptCard).getAllByText(/مصطفی/i).length).toBeGreaterThanOrEqual(1)
  })
})
