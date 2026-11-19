import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Laboratory from '../pages/Laboratory'
import Reminders from '../pages/Reminders'
import Staff from '../pages/Staff'
import SMS from '../pages/SMS'

// Mock ResizeObserver for Recharts in JSDOM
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

// Mock API
vi.mock('../lib/api', () => ({
  fetchLabOrders: vi.fn().mockResolvedValue([
    {
      id: 'lab-ord-1',
      patient_id: 'p-1',
      lab_id: 'lab-1',
      doctor_id: 'd-1',
      work_type: 'crown',
      tooth_number: 36,
      shade: 'A3',
      status: 'ordered',
      cost: 2500000,
      sent_at: '2026-10-09T10:00:00Z',
      deadline: '2026-10-19T10:00:00Z',
      created_at: '2026-10-09T10:00:00Z',
    },
  ]),
  fetchLabs: vi.fn().mockResolvedValue([
    { id: 'lab-1', name: 'لابراتوار آرمان', is_active: true },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', first_name: 'زهرا', last_name: 'کریمی', file_number: '1042', phone: '09124567890' },
    { id: 'p-2', first_name: 'حسین', last_name: 'موسوی', file_number: '1043', phone: '09125678901' },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'd-1', name: 'دکتر سارا احمدی', specialty: 'جراح دندانپزشک', is_active: true },
  ]),
  fetchManualReminders: vi.fn().mockResolvedValue([
    {
      id: 'rem-1',
      patient_id: 'p-2',
      title: 'تماس پیگیری',
      notes: 'پیگیری وضعیت بیمار بعد از جراحی',
      due_date: new Date().toISOString().slice(0, 10),
      is_resolved: false,
      created_at: new Date().toISOString(),
    },
  ]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  fetchStaff: vi.fn().mockResolvedValue([
    {
      id: 'st-1',
      full_name: 'دکتر سارا احمدی',
      role: 'doctor',
      is_doctor: true,
      phone: '09121111111',
      is_active: true,
      share_percentage: 50,
      share_type: 'net_split',
    },
    {
      id: 'st-2',
      full_name: 'مریم حسینی',
      role: 'assistant',
      is_doctor: false,
      phone: '09123333333',
      is_active: true,
    },
  ]),
  fetchStaffLoginStatuses: vi.fn().mockResolvedValue([]),
  fetchAuditLogs: vi.fn().mockResolvedValue([]),
  fetchSmsTemplates: vi.fn().mockResolvedValue([
    { id: 'tmpl-1', name: 'یادآوری نوبت', type: 'appointment_reminder', template: 'نوبت شما فردا است', is_active: true },
  ]),
  createLabOrder: vi.fn().mockResolvedValue({}),
  updateLabOrder: vi.fn().mockResolvedValue({}),
  createManualReminder: vi.fn().mockResolvedValue({}),
  updateManualReminder: vi.fn().mockResolvedValue({}),
}))

vi.mock('../lib/clinicSettings', () => ({
  getClinicSetting: vi.fn().mockResolvedValue(null),
  setClinicSetting: vi.fn().mockResolvedValue(true),
  loadAllClinicSettings: vi.fn().mockResolvedValue({}),
}))

describe('Phase 18 Comprehensive Transformation Contract Test (v3.8.23 / MD-AUDIT-20261106-15)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('CONTRACT-18-VERSION: verifies 3.8.23 release metadata, audit release ID and Phase 18 loop', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[3-9]|[3-9]\d|\d{3,})$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(1[5-9]|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-18')
  })

  it('CONTRACT-18-LABORATORY: renders Laboratory matching Photo 5 with pink squircle hero, search, chips, and card layout', async () => {
    render(
      <MemoryRouter>
        <Laboratory />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-lab-hero')).toBeDefined()
    })

    // Hero title & subtitle
    expect(screen.getByText('ارسال و دریافت کار لابراتوار')).toBeDefined()

    // Search bar matching Photo 5
    expect(screen.getByPlaceholderText('جستجو بیمار یا لابراتوار...')).toBeDefined()

    // Filter rail matching Photo 5
    expect(screen.getByRole('button', { name: 'همه' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'ارسال‌شده' })).toBeDefined()
    expect(screen.getAllByRole('button', { name: 'در حال ساخت' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'دریافت‌شده' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'تحویل بیمار' })).toBeDefined()

    // Segmented toggle
    expect(screen.getAllByText(/سفارش‌ها/).length).toBeGreaterThan(0)
    expect(screen.getByText(/لابراتوارها/)).toBeDefined()
  })

  it('CONTRACT-18-REMINDERS: renders Reminders matching Photo 6 with red squircle hero, 3 stats, search, and action cards', async () => {
    render(
      <MemoryRouter>
        <Reminders />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-reminders-hero')).toBeDefined()
    })

    // Hero subtitle
    expect(screen.getByText('یادآوری دقیق همه بخش‌ها')).toBeDefined()

    // 3 stat counters
    expect(screen.getByTestId('dentalcare-reminder-stats')).toBeDefined()
    expect(screen.getAllByText('امروز').length).toBeGreaterThan(0)
    expect(screen.getAllByText('گذشته').length).toBeGreaterThan(0)
    expect(screen.getByText('فوری')).toBeDefined()

    // Search input matching Photo 6
    expect(screen.getByPlaceholderText('جستجو یادآوری...')).toBeDefined()

    // Dual-ledger banner preserved
    expect(screen.getByTestId('dual-ledger-reminders-banner')).toBeDefined()
  })

  it('CONTRACT-18-STAFF: renders Staff matching Photo 8 with indigo squircle hero, segmented toggle, search, and card avatars', async () => {
    render(
      <MemoryRouter>
        <Staff />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-staff-hero')).toBeDefined()
    })

    // Segmented toggle: پرسنل / حقوق / ٪ سهم‌بندی
    expect(screen.getAllByRole('button', { name: /پرسنل/ }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /حقوق/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /سهم‌بندی/ })).toBeDefined()

    // Search bar matching Photo 8
    expect(screen.getByPlaceholderText('جستجوی پرسنل...')).toBeDefined()

    // Staff cards
    expect(screen.getByText('دکتر سارا احمدی')).toBeDefined()
    expect(screen.getByText('مریم حسینی')).toBeDefined()
    expect(screen.getAllByText('ویرایش').length).toBeGreaterThan(0)
    expect(screen.getAllByText('حذف').length).toBeGreaterThan(0)
  })

  it('CONTRACT-18-SMS-MESSAGES: renders Messages & SMS matching Photo 9 with sky hero, feed cards, urgency pills, and search', async () => {
    render(
      <MemoryRouter>
        <SMS />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dentalcare-messages-hero')).toBeDefined()
    })

    // Search bar matching Photo 9
    expect(screen.getByPlaceholderText('جستجو پیام...')).toBeDefined()

    // Segmented control
    expect(screen.getByRole('button', { name: /پیام‌ها/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /کمپین انبوه/ })).toBeDefined()

    // Initial messages matching Photo 9
    expect(screen.getByText('بیمار فوری')).toBeDefined()
    expect(screen.getByText('مشاوره ایمپلنت')).toBeDefined()
    expect(screen.getByText('خرید مواد')).toBeDefined()
    expect(screen.getByText('تایید نوبت‌ها')).toBeDefined()

    // Urgency badges
    expect(screen.getByText('فوری')).toBeDefined()
    expect(screen.getByText('مهم')).toBeDefined()
    expect(screen.getAllByText('عادی').length).toBeGreaterThan(0)
  })
})
