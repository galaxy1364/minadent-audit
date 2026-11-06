import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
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

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
  },
}))

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    profile: {
      id: 'test-user-id',
      full_name: 'Mostafa Hasanvand',
      role: 'owner',
    },
    signOut: vi.fn(),
  }),
}))

vi.mock('../lib/api', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({
    totalPatients: 24,
    todayAppointments: 6,
    periodRevenue: 15400000,
    activeLabOrders: 3,
  }),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchActivityFeed: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchTreatmentPhases: vi.fn().mockResolvedValue([]),
}))

vi.mock('../lib/sync', () => ({
  subscribeSync: vi.fn().mockReturnValue(() => {}),
}))

describe('Phase 15 — Full Floot Dashboard Transformation Contract (MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-15)', () => {
  it('MD-UIUX-VERSION-3820: verifies unified app version 3.8.20+ across layers', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[0-9]|[3-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(2[0-9]|[3-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(2[0-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(1[2-9]|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-15')
  })

  it('MD-UIUX-FLOOT-ACCOUNT-BAR: renders Photo 4 account bar with user name and quick links', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(screen.getByText(/Mostafa Hasanvand/i)).toBeTruthy()
    expect(screen.getByText(/مدیریت کارکنان/i)).toBeTruthy()
    expect(screen.getByText(/حساب پزشکان/i)).toBeTruthy()
    expect(screen.getByText(/خروج/i)).toBeTruthy()
  })

  it('MD-UIUX-FLOOT-SAFETY-BANNER: renders Photo 4 safety testing advisory banner', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const safetyBanner = await screen.findByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(screen.getByText(/نسخه در حال آزمون/i)).toBeTruthy()
    expect(screen.getByText(/اطلاعات حساس بیماران را وارد نکنید/i)).toBeTruthy()
  })

  it('MD-UIUX-FLOOT-COMMAND-HERO: renders Photo 4 command center and status bar', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    expect(await screen.findByText(/مرکز فرمان امروز/i)).toBeTruthy()
    const commandBar = await screen.findByTestId('floot-command-bar')
    expect(commandBar).toBeTruthy()
    expect(screen.getByText(/مرکز آماده است/i)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /نوبت جدید/i }).length).toBeGreaterThan(0)
  })

  it('MD-UIUX-FLOOT-SHORTCUTS-AND-SECTIONS: renders 8 pastel shortcuts and 2 main Bento sections', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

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

    const mainSections = await screen.findByTestId('floot-main-sections')
    expect(mainSections).toBeTruthy()
    expect(within(mainSections).getByText(/بخش‌های اصلی مطب/i)).toBeTruthy()
    expect(within(mainSections).getByText(/پذیرش و پرونده/i)).toBeTruthy()
    expect(within(mainSections).getByText(/نوبت‌دهی و تقویم/i)).toBeTruthy()
  })
})
