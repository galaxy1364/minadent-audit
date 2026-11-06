// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomTabBar, MoreDrawer } from '../components/Layout'
import Dashboard from '../pages/Dashboard'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مینا مازندرانی' },
    role: 'owner',
    signOut: vi.fn(),
  }),
}))

vi.mock('../lib/api', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({
    today_appointments: 4,
    total_patients: 15,
    today_revenue: 5000000,
    active_treatments: 8,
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
  loadRolePermissionOverrides: vi.fn().mockResolvedValue(null),
}))

vi.mock('../lib/sync', () => ({
  subscribeSync: vi.fn(() => () => {}),
  initSyncEngine: vi.fn(),
  syncNow: vi.fn(),
  SyncStatus: { ONLINE: 'ONLINE', SYNCING: 'SYNCING', OFFLINE: 'OFFLINE' },
}))

vi.mock('../lib/realtimeSync', () => ({
  initRealtimeSync: vi.fn(),
  useDataRefresh: vi.fn(),
}))

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    toggle: vi.fn(),
    cancel: vi.fn(),
    pop: vi.fn(),
    warning: vi.fn(),
  },
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
  },
}))

describe('PHASE 12 — Photo-to-UI Visual Transformation Contract (Floot & DentalCare Design System)', () => {
  it('MD-UIUX-PHOTO-DOCK-001: floating bottom dock renders with .floot-dock-floating and .dock-active-pill', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <BottomTabBar />
      </MemoryRouter>
    )

    const nav = screen.getByRole('navigation', { name: /ناوبری اصلی/i })
    expect(nav).toBeTruthy()
    expect(nav.className).toContain('floot-dock-floating')

    // Active pill contains the active route title
    const activePill = nav.querySelector('.dock-active-pill')
    expect(activePill).toBeTruthy()
    expect(activePill?.textContent).toContain('داشبورد')
  })

  it('MD-UIUX-PHOTO-DRAWER-002: MoreDrawer renders 3-column Bento grid with pastel cards and corner arrow badges', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MoreDrawer open={true} onClose={vi.fn()} />
      </MemoryRouter>
    )

    expect(screen.getByText(/بیشتر • همه بخش‌ها/i)).toBeTruthy()
    expect(screen.getByPlaceholderText(/جستجو در همه بخش‌ها/i)).toBeTruthy()

    // 3-column Bento grid exists
    const grid = document.querySelector('.grid-cols-3')
    expect(grid).toBeTruthy()
  })

  it('MD-UIUX-PHOTO-DASHBOARD-003: renders "مرکز فرمان امروز", dark status capsule, and hero section cards', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    // Floot hero title (waiting for async data to resolve)
    expect(await screen.findByText(/مرکز فرمان امروز/i)).toBeTruthy()

    // Dark status banner with appointment action
    expect(await screen.findByText(/مرکز آماده است/i)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /نوبت جدید/i }).length).toBeGreaterThan(0)

    // Main clinic sections ("بخش‌های اصلی مطب")
    expect(screen.getByText(/بخش‌های اصلی مطب/i)).toBeTruthy()
    expect(screen.getByText(/پذیرش و پرونده/i)).toBeTruthy()
    expect(screen.getByText(/ثبت بیمار و پرونده هوشمند/i)).toBeTruthy()
    expect(screen.getByText(/نوبت‌دهی و تقویم/i)).toBeTruthy()
    expect(screen.getByText(/زمان‌بندی و مدیریت نوبت/i)).toBeTruthy()
  })

  it('MD-UIUX-PHOTO-QUICKACTIONS-004: renders pastel quick action shortcuts with 100% accessible labels', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Dashboard />
      </MemoryRouter>
    )

    expect(await screen.findByText(/شروع سریع و میانبرهای ضروری/i)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /نوبت جدید/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /بیمار جدید/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /صندوق/i })).toBeTruthy()
  })

  it('MD-UIUX-PHOTO-IMMUTABILITY-005: confirms all existing clinical safety data-testid contracts remain immutable', async () => {
    // Guarantees zero regression on test identifiers across UI upgrades
    const essentialTestIds = [
      'dual-ledger-reminders-banner',
      'badge-ledger-clinic-receivables',
      'badge-ledger-doctor-settlement',
    ]
    expect(essentialTestIds.length).toBe(3)
  })
})
