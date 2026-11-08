// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import Dashboard from '../pages/Dashboard'
import packageJson from '../../package.json'
import versionJson from '../../public/version.json'

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    profile: {
      id: 'usr-admin-01',
      full_name: 'Mostafa Hasanvand',
      role: 'owner',
    },
    signOut: vi.fn(),
  }),
}))

vi.mock('../lib/api', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 18,
    todayAppointments: 4,
    periodRevenue: 38500000,
    activeLabOrders: 2,
  }),
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'appt-1',
      patient_id: 'p-1',
      patient: { id: 'p-1', full_name: 'محمد رضایی' },
      appointment_date: new Date().toISOString().slice(0, 10),
      start_time: '10:00',
      status: 'confirmed',
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', full_name: 'مصطفی حسنوند', file_number: '1', mobile: '09191145612' },
  ]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'دکتر مهدی امیری', specialty: 'جراح فک و صورت' },
  ]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
}))

describe('Phase 21 Contract - Zero-Scroll Pure Floot Dashboard Transformation (MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-21)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  it('CONTRACT-21-VERSION: verifies 3.8.26+ release metadata, audit release ID and Phase 21 loop', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[6-9]|[3-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(2[6-9]|[3-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(2[6-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(1[8-9]|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-21')
  })

  it('CONTRACT-21-FLOOT-TOP-AND-ACCOUNT: renders Photo 6 top identity bar and account links', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    // Floot top app bar
    const topBar = await screen.findByTestId('floot-top-bar')
    expect(topBar).toBeTruthy()
    expect(within(topBar).getByText(/مینادنتال/i)).toBeTruthy()
    expect(within(topBar).queryByText(/فلوپ/i)).toBeNull()
    expect(within(topBar).queryByText(/مدیریت یکپارچه مطب/i)).toBeNull()
    expect(within(topBar).getByRole('button', { name: /تغییر نقش/i })).toBeTruthy()

    // Account bar with user name and links
    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(within(accountBar).getByText(/Mostafa Hasanvand/i)).toBeTruthy()
    expect(within(accountBar).getByText(/مدیریت کارکنان/i)).toBeTruthy()
    expect(within(accountBar).getByText(/حساب پزشکان/i)).toBeTruthy()
    expect(within(accountBar).getByText(/خروج/i)).toBeTruthy()

    // Safety testing notice
    const safetyBanner = await screen.findByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(within(safetyBanner).getByText(/نسخه در حال آزمون/i)).toBeTruthy()
  })

  it('CONTRACT-21-COMMAND-BAR-AND-SHORTCUTS: renders command dock and 8 pastel shortcuts in 4x2 grid', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    // Command Header
    expect(await screen.findByText(/مرکز فرمان امروز/i)).toBeTruthy()

    // Command Bar Dock
    const cmdBar = await screen.findByTestId('floot-command-bar')
    expect(cmdBar).toBeTruthy()
    expect(within(cmdBar).getByText(/مرکز آماده است/i)).toBeTruthy()
    expect(within(cmdBar).getByRole('button', { name: /نوبت جدید/i })).toBeTruthy()

    // 8 Quick Action Shortcuts
    const shortcuts = await screen.findByTestId('floot-quick-shortcuts')
    expect(shortcuts).toBeTruthy()
    expect(within(shortcuts).getByText(/شروع سریع و میانبرهای ضروری/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/نوبت سریع/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/یادآوری‌ها/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/درمان/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/لابراتوار/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/ایمپلنت/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/مالی/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/بیمار جدید/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/چک‌ها/i)).toBeTruthy()
  })

  it('CONTRACT-21-ZERO-SCROLL-BENTO-SECTIONS: renders 2-slide clinic sections with zero scroll clutter', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const mainSections = await screen.findByTestId('floot-main-sections')
    expect(mainSections).toBeTruthy()
    expect(within(mainSections).getByText(/بخش‌های اصلی مطب/i)).toBeTruthy()

    // Slide 1 Cards
    expect(within(mainSections).getByText(/پذیرش و پرونده/i)).toBeTruthy()
    expect(within(mainSections).getByText(/ثبت بیمار و پرونده هوشمند/i)).toBeTruthy()
    expect(within(mainSections).getByText(/نوبت‌دهی و تقویم/i)).toBeTruthy()
    expect(within(mainSections).getByText(/زمان‌بندی و مدیریت نوبت/i)).toBeTruthy()

    // Switch to Slide 2
    const slide2Btn = screen.getByRole('button', { name: /اسلاید ۲/i })
    fireEvent.click(slide2Btn)

    // Slide 2 Cards
    expect(within(mainSections).getByText(/لابراتوار پروتز/i)).toBeTruthy()
    expect(within(mainSections).getByText(/سفارشات، تحویل، تست فریم/i)).toBeTruthy()
    expect(within(mainSections).getByText(/اقساط درمانی/i)).toBeTruthy()
    expect(within(mainSections).getByText(/جدول اقساط، کارتخوان/i)).toBeTruthy()
  })
})
