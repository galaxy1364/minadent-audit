// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import React from 'react'
import { LayoutInner } from '../components/Layout'
import Appointments from '../pages/Appointments'
import Dashboard from '../pages/Dashboard'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مهدی امیری' },
    role: 'owner',
    signOut: vi.fn(),
    isOffline: false,
  }),
  useOptionalAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مهدی امیری' },
    role: 'owner',
    signOut: vi.fn(),
    isOffline: false,
  }),
}))

vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: vi.fn().mockReturnValue({ id: 'usr-1', clinic_id: 'clinic-1', role: 'owner' }),
}))

vi.mock('../lib/sync', () => ({
  subscribeSync: vi.fn(() => () => {}),
  initSyncEngine: vi.fn().mockReturnValue(() => {}),
  syncNow: vi.fn(),
  SyncStatus: { ONLINE: 'ONLINE', SYNCING: 'SYNCING', OFFLINE: 'OFFLINE' },
}))

vi.mock('../lib/realtimeSync', () => ({
  initRealtimeSync: vi.fn().mockReturnValue(() => {}),
  useDataRefresh: vi.fn(),
}))

vi.mock('../lib/permissions', () => ({
  canAccess: vi.fn().mockReturnValue(true),
  roleLabel: (r: string) => (r === 'owner' ? 'مدیر کلینیک' : 'منشی'),
  REQUIRE_LOGIN: false,
}))

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    pop: vi.fn(),
    error: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchUnits: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    todayAppointments: 0,
    totalPatients: 0,
    monthlyRevenue: 0,
    pendingLabOrders: 0,
  }),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
}))

vi.mock('../lib/supabase', () => ({
  hasSupabaseCredentials: vi.fn().mockReturnValue(false),
  supabase: null,
}))

vi.mock('../lib/autoBackup', () => ({
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(false),
}))

afterEach(() => {
  cleanup()
})

describe('Phase 29 Top Dock Elevation & Seamless Module Unification Contract', () => {
  it('CONTRACT-PHASE29-VERSION-AND-LOOP: verifies release 3.8.34, MD-AUDIT-20261106-26, and Loop 29 registration', () => {
    expect(APP_VERSION >= '3.8.34').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-26').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-29')
  })

  it('CONTRACT-PHASE29-TOP-DOCK-ELEVATION: renders tactile squircles, Jalali live clock, security shield, quick backup, and role badge', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div>Page Content</div>
        </LayoutInner>
      </MemoryRouter>
    )

    // Quick Backup amber squircle
    const backupBtn = screen.getByTestId('dock-quick-backup')
    expect(backupBtn).toBeTruthy()
    expect(backupBtn.getAttribute('aria-label')).toMatch(/پشتیبان‌گیری سریع/i)

    // Security Shield purple squircle
    const shieldBtn = screen.getByTestId('dock-security-shield')
    expect(shieldBtn).toBeTruthy()
    expect(shieldBtn.getAttribute('aria-label')).toMatch(/وضعیت امنیت و رمزنگاری/i)

    // Live Persian Jalali Clock
    const clockBadge = screen.getByTestId('dock-live-clock')
    expect(clockBadge).toBeTruthy()

    // Active Role badge
    const roleBadge = screen.getByTestId('dock-active-role')
    expect(roleBadge).toBeTruthy()
    expect(roleBadge.textContent).toContain('مدیر کلینیک')

    // Cloud and Wifi micro status badge
    const cloudWifiStatus = screen.getByTestId('dock-cloud-wifi-status')
    expect(cloudWifiStatus).toBeTruthy()

    // Top logo title and clinic descriptor (ZERO repetition with modules)
    expect(screen.getByText('مینادنتال')).toBeTruthy()
    expect(screen.getByText('مدیریت یکپارچه بالینی')).toBeTruthy()
  })

  it('CONTRACT-PHASE29-MODULE-UNIFICATION-NO-REPETITION: appointments module connects cleanly without top dock duplicate title', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <LayoutInner>
          <Appointments />
        </LayoutInner>
      </MemoryRouter>
    )

    // The sticky top dock displays clinic brand and clinical suite descriptor
    expect(screen.getByText('مدیریت یکپارچه بالینی')).toBeTruthy()

    // The hero card of the appointments module renders its authoritative header
    const heroCard = await screen.findByTestId('dentalcare-appointments-hero')
    expect(heroCard).toBeTruthy()
    expect(heroCard.textContent).toContain('نوبت‌دهی و تقویم')
    expect(heroCard.textContent).toContain('زمان‌بندی و مدیریت نوبت')

    // Floot account bar and safety banner are present and streamlined
    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(accountBar.textContent).toContain('مدیریت کارکنان')
    expect(accountBar.textContent).toContain('حساب پزشکان')
    expect(accountBar.textContent).toContain('خروج')

    const safetyBanner = await screen.findByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(safetyBanner.textContent).toContain('نسخه در حال آزمون')
  })

  it('CONTRACT-PHASE29-DASHBOARD-UNIFICATION: dashboard renders seamlessly inside Layout without duplicating top bar', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <Dashboard />
        </LayoutInner>
      </MemoryRouter>
    )

    // Floot top bar is in Layout, so it has sr-only to prevent duplicate headers on screen
    const flootTopBar = await screen.findByTestId('floot-top-bar')
    expect(flootTopBar).toBeTruthy()
    expect(flootTopBar.className).toContain('sr-only')

    // Streamlined account bar and command header row
    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()

    const commandHeader = await screen.findByText(/مرکز فرمان امروز/i)
    expect(commandHeader).toBeTruthy()
  })
})
