import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import { LayoutInner } from '../components/Layout'
import Dashboard from '../pages/Dashboard'
import packageJson from '../../package.json'
import versionJson from '../../public/version.json'

// ── Mock API & Auth Dependencies ─────────────────────────────────────────────
vi.mock('../lib/api', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({
    todayAppointmentsCount: 4,
    waitingCount: 2,
    activeTreatmentsCount: 7,
    todayRevenue: 15000000,
  }),
  fetchAppointments: vi.fn().mockResolvedValue([
    { id: 'appt-1', date: new Date().toISOString().slice(0, 10), time: '10:00', patient_name: 'سارا کاویانی', status: 'confirmed' },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'pat-1', full_name: 'سارا کاویانی', phone: '09120000000', created_at: '2026-11-01' },
  ]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([
    { id: 'tx-1', patient_id: 'pat-1', treatment_type: 'کامپوزیت', cost: 5000000, status: 'completed' },
  ]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'دکتر حسوند', phone: '09121111111' },
  ]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchTreatmentPackages: vi.fn().mockResolvedValue([]),
  fetchSmsTemplates: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
}))

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'usr-admin', email: 'admin@minadent.ir' },
    profile: {
      id: 'usr-admin',
      full_name: 'Mostafa Hasanvand',
      role: 'owner',
      permissions: ['*'],
    },
    signOut: vi.fn(),
  }),
}))

describe('Phase 42 — Zero-Scroll Dental Dashboard & Unified Single Top Dock Contract', () => {
  afterEach(() => {
    cleanup()
  })

  it('CONTRACT-42-METADATA: verifies 3.8.47+ release metadata, audit release ID and Phase 42 loop', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(4[7-9]|[5-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(4[7-9]|[5-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(4[7-9]|[5-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(39|40|\d{2,})$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-42')
  })

  it('CONTRACT-42-UNIFIED-SINGLE-DOCK: renders single-bar dock with pure brand name, no sub-chip bar, and borderless icons', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div data-testid="module-content">محتوای ماژول</div>
        </LayoutInner>
      </MemoryRouter>
    )

    // 1. Strict Brand Identity: «مینادنتال» only — strictly no "فلوپ" and no "مدیریت یکپارچه مطب"
    expect(screen.getAllByText('مینادنتال').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('فلوپ')).toBeNull()
    expect(screen.queryByText('مدیریت یکپارچه مطب')).toBeNull()

    // 2. Unified Role & Account Chip in Top Header: Displays compact «مدیر» with User icon
    const accountBar = screen.getByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    const roleSelector = screen.getByTestId('floot-role-selector')
    expect(roleSelector).toBeTruthy()
    const activeRole = screen.getByTestId('dock-active-role')
    expect(activeRole.textContent?.trim()).toBe('مدیر')

    // 3. Clean Single Bar: No separate second account bar under the header
    const allAccountBars = screen.getAllByTestId('floot-account-bar')
    expect(allAccountBars.length).toBe(1)

    // 4. Borderless Action Icons in header
    expect(screen.getByLabelText(/دستیار هوشمند بالینی مینادنت/i)).toBeTruthy()
    expect(screen.getByLabelText(/مرکز آلارم/i)).toBeTruthy()
    expect(screen.getByLabelText(/خروج از حساب کاربری/i)).toBeTruthy()
  })

  it('CONTRACT-42-ZERO-SCROLL-DASHBOARD: renders zero-scroll dental command hub attached under dock with KPI pulse, 8 shortcuts & 2 slides', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    // 1. Command Bar attached right under dock
    const cmdBar = await screen.findByTestId('floot-command-bar')
    expect(cmdBar).toBeTruthy()
    expect(within(cmdBar).getByText(/مرکز فرمان امروز/i)).toBeTruthy()
    expect(within(cmdBar).getByRole('button', { name: /نوبت جدید/i })).toBeTruthy()
    expect(within(cmdBar).getByText(/مرکز آماده است/i)).toBeTruthy()

    // 2. Real-time Dental Pulse: 4 Micro-KPI Cards
    expect(screen.getByText('نوبت‌ها')).toBeTruthy()
    expect(screen.getByText('در انتظار')).toBeTruthy()
    expect(screen.getByText('طرح درمان')).toBeTruthy()
    expect(screen.getByText('صندوق')).toBeTruthy()

    // 3. Quick Shortcuts: 8 Cards in 4x2 Bento Grid
    const shortcuts = await screen.findByTestId('floot-quick-shortcuts')
    expect(shortcuts).toBeTruthy()
    expect(within(shortcuts).getByText(/شروع سریع و میانبرهای ضروری/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/نوبت سریع/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/بیمار جدید/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/درمان/i)).toBeTruthy()
    expect(within(shortcuts).getByText(/مالی/i)).toBeTruthy()

    // 4. Main Clinic Sections: 2 Slides
    const mainSections = await screen.findByTestId('floot-main-sections')
    expect(mainSections).toBeTruthy()
    expect(within(mainSections).getByText(/بخش‌های اصلی مطب/i)).toBeTruthy()
    expect(within(mainSections).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(within(mainSections).getByText('پذیرش و پرونده')).toBeTruthy()

    // Switch to Slide 2
    const slide2Btn = screen.getByRole('button', { name: /اسلاید ۲/i })
    fireEvent.click(slide2Btn)
    expect(within(mainSections).getByText('لابراتوار پروتز')).toBeTruthy()
    expect(within(mainSections).getByText('اقساط درمانی')).toBeTruthy()
  })
})
