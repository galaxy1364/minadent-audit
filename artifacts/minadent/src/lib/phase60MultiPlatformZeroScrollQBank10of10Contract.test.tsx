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
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchUnits: vi.fn().mockResolvedValue([]),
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
  fetchEncounters: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import { LayoutInner, BottomTabBar } from '../components/Layout'

describe('Phase 60 — Multi-Platform Zero-Scroll QBank/BankMehr 10/10 Architecture & 5-Screen Direct Access Hub Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version metadata and Loop 60 registration', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(6[4-9]|[7-9]\d|\d{3,})$/)
    expect(AUDIT_RELEASE_ID).toBeTruthy()
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-60')
    expect(RELEASE_NOTES).toContain('کیوبانک')
    expect(RELEASE_NOTES).toContain('بدون اسکرول')
  })

  it('2. verifies Floating Dock directly provides 1-tap access to all 5 core clinical screens plus More', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <BottomTabBar />
      </MemoryRouter>
    )

    const dock = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    expect(dock).toBeTruthy()
    expect(dock.className).toContain('floot-dock-floating')

    // 5 Core Accessible Screens directly rendered in dock:
    // 1. داشبورد (Dashboard)
    // 2. نوبت‌ها (Appointments)
    // 3. بیماران (Patients)
    // 4. درمان (Treatments)
    // 5. مالی (Billing)
    // + بیشتر (More drawer)
    expect(within(dock).getAllByText('داشبورد').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('نوبت‌ها').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('بیماران').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('درمان').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('مالی').length).toBeGreaterThanOrEqual(1)
    expect(within(dock).getAllByText('بیشتر').length).toBeGreaterThanOrEqual(1)

    // Active pill for current route '/'
    const activePill = dock.querySelector('.dock-active-pill')
    expect(activePill).toBeTruthy()
    expect(activePill?.textContent).toContain('داشبورد')
  })

  it('3. verifies Zero Global Scroll App-Shell structure in LayoutInner', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div data-testid="clinical-workspace">میز کار بالینی</div>
        </LayoutInner>
      </MemoryRouter>
    )

    // App shell container
    const shell = container.querySelector('.qbank-app-shell')
    expect(shell).toBeTruthy()
    expect(shell?.getAttribute('dir')).toBe('rtl')
    expect(shell?.className).toContain('h-[100dvh]')
    expect(shell?.className).toContain('max-h-[100dvh]')
    expect(shell?.className).toContain('overflow-hidden')

    // Pinned header at top
    const header = container.querySelector('header.app-header')
    expect(header).toBeTruthy()

    // Main viewport area
    const main = container.querySelector('#main-content')
    expect(main).toBeTruthy()
    expect(main?.className).toContain('qbank-scroll-pane')
    expect(main?.className).toContain('flex-1')
    expect(main?.className).toContain('min-h-0')

    // Content container inside
    expect(screen.getByTestId('clinical-workspace')).toBeTruthy()
  })

  it('4. verifies multi-platform safe-area and touch-ergonomic dock properties', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <BottomTabBar />
      </MemoryRouter>
    )

    const dock = screen.getByRole('navigation', { name: 'ناوبری اصلی' })
    // Must respect iOS/Android safe-area bottom
    expect(dock.className).toContain('pb-safe')
    // Buttons must have touch-manipulation and minimum 44-48pt tap targets
    const buttons = within(dock).getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(6)
    buttons.forEach((btn) => {
      expect(btn.className).toContain('touch-manipulation')
      expect(btn.className).toContain('min-h-[48px]')
    })
  })
})
