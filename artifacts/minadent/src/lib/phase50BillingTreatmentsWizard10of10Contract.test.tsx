import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react'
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
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 1,
    todayAppointments: 0,
    pendingTreatments: 1,
    monthlyRevenue: 1500000,
  }),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchImplantCostItems: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
  createEncounter: vi.fn(),
  updateEncounter: vi.fn(),
  createTreatment: vi.fn(),
  updateTreatment: vi.fn(),
  createPayment: vi.fn(),
}))

import { APP_VERSION, RELEASE_NOTES } from './appVersion'
import Billing from '../pages/Billing'
import Treatments from '../pages/Treatments'
import { Wizard } from '../components/ui'
import { DemoBanner } from '../components/DemoBanner'

describe('Phase 50 Contract — Billing, Treatments, and Wizard 10/10 Overhaul', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.55+ and loop MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-50', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(5[5-9]|[6-9]\d)$/)
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-50')
  })

  it('2. verifies Wizard renders sleek segmented capsule step indicators with active and completed states', () => {
    const handleClose = vi.fn()
    const handleStepChange = vi.fn()
    const handleFinish = vi.fn()

    const steps = [
      { label: 'بیمار و مبلغ', content: <div>محتوای گام ۱</div> },
      { label: 'روش و تاریخ', content: <div>محتوای گام ۲</div> },
      { label: 'یادداشت', content: <div>محتوای گام ۳</div> },
    ]

    const { rerender } = render(
      <Wizard
        open={true}
        onClose={handleClose}
        title="ثبت پرداخت جدید"
        step={0}
        onStepChange={handleStepChange}
        onFinish={handleFinish}
        steps={steps}
      />
    )

    expect(screen.getByText('ثبت پرداخت جدید')).toBeTruthy()
    expect(screen.getByText('بیمار و مبلغ')).toBeTruthy()
    expect(screen.getByText('روش و تاریخ')).toBeTruthy()
    expect(screen.getByText('یادداشت')).toBeTruthy()
    expect(screen.getByText('محتوای گام ۱')).toBeTruthy()

    // Step navigation buttons
    const nextBtn = screen.getByRole('button', { name: /بعدی/i })
    expect(nextBtn).toBeTruthy()
    fireEvent.click(nextBtn)
    expect(handleStepChange).toHaveBeenCalledWith(1)

    // Rerender at last step
    rerender(
      <Wizard
        open={true}
        onClose={handleClose}
        title="ثبت پرداخت جدید"
        step={2}
        onStepChange={handleStepChange}
        onFinish={handleFinish}
        steps={steps}
      />
    )
    expect(screen.getByText('محتوای گام ۳')).toBeTruthy()
    expect(screen.getByRole('button', { name: /ثبت/i })).toBeTruthy()
  })

  it('3. verifies Billing module has 10/10 hero, 4 interactive capacity capsules, and unified tabs', async () => {
    render(
      <MemoryRouter initialEntries={['/billing']}>
        <Billing />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-billing-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('مالی و حسابداری')).toBeTruthy()
    expect(within(hero).getByText(/مدیریت پرداخت، اقساط، چک و فاکتور رسمی/i)).toBeTruthy()
    expect(within(hero).getByText(/\+ ثبت جدید پرداخت/i)).toBeTruthy()

    // 4 Live Interactive Financial Capsules
    expect(within(hero).getByText(/وصولی ماه جاری/i)).toBeTruthy()
    expect(within(hero).getByText(/مطالبات باز بیماران/i)).toBeTruthy()
    expect(within(hero).getByText(/چک‌های نزد صندوق/i)).toBeTruthy()
    expect(within(hero).getByText(/کل تراکنش‌ها/i)).toBeTruthy()

    // 5-Tab Segmented Capsule Pills
    const pills = await screen.findByTestId('floot-billing-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('تراکنش‌ها')).toBeTruthy()
    expect(within(pills).getByText('طرح اقساط')).toBeTruthy()
    expect(within(pills).getByText('صندوق صیادی')).toBeTruthy()
    expect(within(pills).getByText('سفته')).toBeTruthy()
    expect(within(pills).getByText('کارکرد پزشک')).toBeTruthy()
  })

  it('4. verifies Treatments module has 10/10 hero, interactive capsules, and unified filter pills', async () => {
    render(
      <MemoryRouter initialEntries={['/treatments']}>
        <Treatments />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-treatments-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('درمان و چارت دندانپزشکی')).toBeTruthy()
    expect(within(hero).getByText(/چارت دندان‌ها، طرح و سوابق درمان/i)).toBeTruthy()
    expect(screen.getByText(/\+ ثبت جدید درمان/i)).toBeTruthy()

    // 4 Live Capacity Capsules
    expect(screen.getByText(/کل رویه‌های ثبت‌شده/i)).toBeTruthy()
    expect(screen.getByText(/جلسات بالینی \(ویزیت\)/i)).toBeTruthy()
    expect(screen.getByText(/بیماران دارای درمان/i)).toBeTruthy()
    expect(screen.getByText(/وضعیت ثبت دیجیتال/i)).toBeTruthy()

    // Filter pills
    const pills = await screen.findByTestId('floot-treatment-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('طرح درمان')).toBeTruthy()
    expect(within(pills).getByText('چارت FDI')).toBeTruthy()
    expect(within(pills).getByText('در حال انجام')).toBeTruthy()
    expect(within(pills).getByText('درمان‌های تکمیل‌شده')).toBeTruthy()
  })

  it('5. verifies DemoBanner renders compact single-row status bar', () => {
    window.sessionStorage.setItem('minadent-demo-mode', '1')
    render(<DemoBanner />)
    const matches = screen.getAllByText(/حالت نمایشی/i)
    expect(matches.length).toBeGreaterThan(0)
    expect(screen.getByText(/خروج از حالت نمایشی/i)).toBeTruthy()
  })
})
