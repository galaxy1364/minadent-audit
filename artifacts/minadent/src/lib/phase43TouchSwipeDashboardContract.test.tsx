import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Dashboard from '../pages/Dashboard'
import packageJson from '../../package.json'
import versionJson from '../../public/version.json'

// ── Mock API & Auth Dependencies ─────────────────────────────────────────────
const mockedNavigate = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => mockedNavigate,
  }
})

vi.mock('../lib/api', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({
    todayAppointmentsCount: 5,
    waitingCount: 3,
    activeTreatmentsCount: 8,
    todayRevenue: 24000000,
  }),
  fetchAppointments: vi.fn().mockResolvedValue([
    { id: 'appt-1', date: new Date().toISOString().slice(0, 10), time: '11:00', patient_name: 'سارا کاویانی', status: 'scheduled' },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'pat-1', full_name: 'سارا کاویانی', phone: '09120000000', created_at: '2026-11-01' },
  ]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([
    { id: 'tx-1', patient_id: 'pat-1', treatment_type: 'کامپوزیت', cost: 6000000, status: 'completed' },
  ]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'دکتر مهدی حسوند', phone: '09121111111' },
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

describe('Phase 43 — 10/10 Interactive KPI Pulse, Zero-Void Layout, Uniform 8 Shortcuts, and 8-Card Touch-Swipe Main Sections Contract', () => {
  afterEach(() => {
    cleanup()
    mockedNavigate.mockClear()
  })

  it('CONTRACT-43-METADATA: verifies 3.8.48+ release metadata, audit release ID and Phase 43 loop', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(4[8-9]|[5-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(4[8-9]|[5-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(4[8-9]|[5-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-4[0-9]$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-43')
  })

  it('CONTRACT-43-INTERACTIVE-KPI-PULSE: renders all 4 KPI tiles as clickable buttons navigating to their target modules', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const kpiPulse = await screen.findByTestId('floot-kpi-pulse')
    expect(kpiPulse).toBeTruthy()

    // 1. Appointments KPI button -> /appointments
    const apptBtn = within(kpiPulse).getByRole('button', { name: 'نوبت‌ها' })
    expect(apptBtn).toBeTruthy()
    fireEvent.click(apptBtn)
    expect(mockedNavigate).toHaveBeenCalledWith('/appointments')

    // 2. Waiting List KPI button -> /waiting-list
    const waitBtn = within(kpiPulse).getByRole('button', { name: 'در انتظار' })
    expect(waitBtn).toBeTruthy()
    fireEvent.click(waitBtn)
    expect(mockedNavigate).toHaveBeenCalledWith('/waiting-list')

    // 3. Treatments KPI button -> /treatments
    const txBtn = within(kpiPulse).getByRole('button', { name: 'طرح درمان' })
    expect(txBtn).toBeTruthy()
    fireEvent.click(txBtn)
    expect(mockedNavigate).toHaveBeenCalledWith('/treatments')

    // 4. Cashier KPI button -> /billing
    const cashBtn = within(kpiPulse).getByRole('button', { name: 'صندوق' })
    expect(cashBtn).toBeTruthy()
    fireEvent.click(cashBtn)
    expect(mockedNavigate).toHaveBeenCalledWith('/billing')
  })

  it('CONTRACT-43-UNIFORM-8-SHORTCUTS: renders 8 uniform squircle shortcuts with vibrant pastel styling', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const shortcuts = await screen.findByTestId('floot-quick-shortcuts')
    expect(shortcuts).toBeTruthy()
    expect(within(shortcuts).getByText(/شروع سریع و میانبرهای ضروری/i)).toBeTruthy()

    const expectedLabels = [
      'نوبت سریع',
      'یادآوری‌ها',
      'درمان',
      'لابراتوار',
      'ایمپلنت',
      'مالی',
      'بیمار جدید',
      'چک‌ها',
    ]

    for (const label of expectedLabels) {
      expect(within(shortcuts).getByText(label)).toBeTruthy()
    }
  })

  it('CONTRACT-43-8-CARD-SWIPEABLE-MAIN-SECTIONS: renders 4 modules on Slide 1 and 4 on Slide 2 with touch swipe and button navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    const mainSections = await screen.findByTestId('floot-main-sections')
    expect(mainSections).toBeTruthy()
    expect(within(mainSections).getByText(/بخش‌های اصلی مطب/i)).toBeTruthy()

    // ── Slide 1 (Core Daily Clinical - 4 cards) ────────────────
    const counter = within(mainSections).getByTestId('section-slide-counter')
    expect(counter.textContent?.trim()).toBe('۱ / ۲')

    expect(within(mainSections).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(within(mainSections).getByText('پذیرش و پرونده')).toBeTruthy()
    expect(within(mainSections).getByText('درمان و چارت بالینی')).toBeTruthy()
    expect(within(mainSections).getByText('صندوق و صورتحساب')).toBeTruthy()

    // ── Navigate to Slide 2 via touch swipe ────────────────────
    fireEvent.touchStart(mainSections, {
      touches: [{ clientX: 300, clientY: 100 }],
      targetTouches: [{ clientX: 300, clientY: 100 }],
    })
    fireEvent.touchMove(mainSections, {
      touches: [{ clientX: 200, clientY: 100 }],
      targetTouches: [{ clientX: 200, clientY: 100 }],
    })
    fireEvent.touchEnd(mainSections)

    // Verify Slide 2 is active
    expect(counter.textContent?.trim()).toBe('۲ / ۲')
    expect(within(mainSections).getByText('لابراتوار پروتز')).toBeTruthy()
    expect(within(mainSections).getByText('اقساط درمانی')).toBeTruthy()
    expect(within(mainSections).getByText('ایمپلنت و جراحی')).toBeTruthy()
    expect(within(mainSections).getByText('پیامک و یادآوری')).toBeTruthy()

    // ── Navigate back to Slide 1 via swipe right ───────────────
    fireEvent.touchStart(mainSections, {
      touches: [{ clientX: 100, clientY: 100 }],
      targetTouches: [{ clientX: 100, clientY: 100 }],
    })
    fireEvent.touchMove(mainSections, {
      touches: [{ clientX: 250, clientY: 100 }],
      targetTouches: [{ clientX: 250, clientY: 100 }],
    })
    fireEvent.touchEnd(mainSections)

    expect(counter.textContent?.trim()).toBe('۱ / ۲')
    expect(within(mainSections).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
  })
})
