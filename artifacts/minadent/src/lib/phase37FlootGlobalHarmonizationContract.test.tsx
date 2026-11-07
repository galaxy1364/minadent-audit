import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import React from 'react'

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
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([
    {
      id: 'pay-1',
      patient_id: 'p-1',
      amount: 1500000,
      payment_method: 'card',
      payment_date: new Date().toISOString(),
      status: 'completed',
      pos_bank_name: 'سامان',
      pos_rrn: '123456789012',
    },
  ]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchCashRegisterSessions: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([
    { id: 'lab-1', name: 'لابراتوار دندانسازی پارس', phone: '02188888888', is_active: true },
  ]),
  fetchLabOrders: vi.fn().mockResolvedValue([
    {
      id: 'order-1',
      patient_id: 'p-1',
      lab_id: 'lab-1',
      status: 'in_progress',
      work_type: 'crown',
      shade: 'A2',
      sent_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      cost: 800000,
    },
  ]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 1,
    todayAppointments: 0,
    pendingTreatments: 1,
    monthlyRevenue: 1500000,
  }),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([
    {
      id: 'imp-1',
      patient_id: 'p-1',
      tooth_number: '16',
      fixture_brand: 'Straumann',
      fixture_diameter: 4.1,
      fixture_length: 10,
      stage: 'surgery',
      created_at: new Date().toISOString(),
    },
  ]),
  fetchImplantCostItems: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Billing from '../pages/Billing'
import Laboratory from '../pages/Laboratory'
import Implants from '../pages/Implants'

describe('Phase 37 Floot Global Harmonization Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.42 and release ID MD-AUDIT-20261106-34', () => {
    expect(APP_VERSION >= '3.8.42').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-34').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-37')
  })

  it('2. verifies Billing Module: Floot Hero banner, capsule pills, subheader, and payment card', async () => {
    render(
      <MemoryRouter initialEntries={['/billing']}>
        <Billing />
      </MemoryRouter>
    )

    // Hero Header matching Floot standards
    const hero = await screen.findByTestId('floot-billing-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('مالی و حسابداری')).toBeTruthy()
    expect(within(hero).getByText(/مدیریت پرداخت، اقساط، چک و فاکتور رسمی/i)).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید/i)).toBeTruthy()
    expect(screen.getByTestId('dentify-pos-button')).toBeTruthy()
    expect(screen.getByTestId('dentify-invoice-button')).toBeTruthy()

    // 5-Segmented Capsule Tabs matching Floot standards
    const pills = await screen.findByTestId('floot-billing-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('تراکنش‌ها')).toBeTruthy()
    expect(within(pills).getByText('اقساط')).toBeTruthy()
    expect(within(pills).getByText('چک‌ها')).toBeTruthy()
    expect(within(pills).getByText('سفته')).toBeTruthy()
    expect(within(pills).getByText('کارکرد پزشک')).toBeTruthy()

    // Section subheader
    const subheader = await screen.findByTestId('floot-billing-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByText(/\+ افزودن/i)).toBeTruthy()
    expect(within(subheader).getByText(/رکورد ثبت‌شده/i)).toBeTruthy()
  })

  it('3. verifies Laboratory Module: Floot Hero banner, capsule pills, and subheader', async () => {
    render(
      <MemoryRouter initialEntries={['/laboratory']}>
        <Laboratory />
      </MemoryRouter>
    )

    // Hero Header matching Floot standards
    const hero = await screen.findByTestId('floot-lab-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('لابراتوار و پروتز')).toBeTruthy()
    expect(within(hero).getByText(/مدیریت سفارش‌ها، مراحل ساخت، پیک و قفسه تحویل/i)).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید/i)).toBeTruthy()
    expect(screen.getByTestId('dentify-lab-modal-button')).toBeTruthy()

    // Capsule Filter Pills matching Floot standards
    const pills = await screen.findByTestId('floot-lab-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('همه سفارش‌ها')).toBeTruthy()
    expect(within(pills).getByText('در حال ساخت')).toBeTruthy()
    expect(within(pills).getByText('آماده تحویل')).toBeTruthy()
    expect(within(pills).getByText('تحویل‌شده')).toBeTruthy()
    expect(within(pills).getByText('لابراتوارها')).toBeTruthy()

    // Section subheader
    const subheader = await screen.findByTestId('floot-lab-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByText(/\+ افزودن/i)).toBeTruthy()
    expect(within(subheader).getByText(/رکورد ثبت‌شده/i)).toBeTruthy()
  })

  it('4. verifies Implants Module: Floot Hero banner, capsule pills, and subheader', async () => {
    render(
      <MemoryRouter initialEntries={['/implants']}>
        <Implants />
      </MemoryRouter>
    )

    // Hero Header matching Floot standards
    const hero = await screen.findByTestId('floot-implants-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('ایمپلنتولوژی و جراحی')).toBeTruthy()
    expect(within(hero).getByText(/طرح درمان جراحی، قطعات، تورک و روکش پروتزی/i)).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید/i)).toBeTruthy()
    expect(screen.getByTestId('dentify-implant-modal-button')).toBeTruthy()

    // Capsule Filter Pills matching Floot standards
    const pills = await screen.findByTestId('floot-implants-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('همه موارد')).toBeTruthy()
    expect(within(pills).getByText('جراحی و فیکسچر')).toBeTruthy()
    expect(within(pills).getByText('هیلینگ')).toBeTruthy()
    expect(within(pills).getByText('قالب‌گیری روکش')).toBeTruthy()
    expect(within(pills).getByText('تحویل پروتز')).toBeTruthy()
    expect(within(pills).getByText('تکمیل‌شده')).toBeTruthy()

    // Section subheader
    const subheader = await screen.findByTestId('floot-implants-section-header')
    expect(subheader).toBeTruthy()
    expect(within(subheader).getByText(/\+ افزودن/i)).toBeTruthy()
    expect(within(subheader).getByText(/رکورد ثبت‌شده/i)).toBeTruthy()
  })
})
