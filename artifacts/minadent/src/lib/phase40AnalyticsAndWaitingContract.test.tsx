import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import React from 'react'

// Mock ResizeObserver for Recharts in JSDOM
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = MockResizeObserver as any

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
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'apt-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-moradi',
      doctor_id: 'doc-1',
      appointment_date: '2026-11-08',
      start_time: '10:00',
      end_time: '11:00',
      status: 'completed',
      type: 'treatment',
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'p-moradi',
      clinic_id: 'clinic-1',
      first_name: 'علی',
      last_name: 'مرادی',
      file_number: '1',
      phone: '09121234567',
      national_id: '0018374621',
      is_active: true,
      created_at: '2026-11-01T08:00:00Z',
    },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', staff_id: 'staff-1', name: 'دکتر مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true },
  ]),
  fetchUnits: vi.fn().mockResolvedValue([
    { id: 'u-1', name: 'یونیت ۱', is_active: true },
  ]),
  fetchWaitingList: vi.fn().mockResolvedValue([
    {
      id: 'wait-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-moradi',
      doctor_id: 'doc-1',
      status: 'waiting',
      priority: 'high',
      preferred_date: '2026-11-10',
      preferred_time: '16:00',
      reason: 'ویزیت و جراحی دندان عقل',
      notes: 'اولویت بالا',
      created_at: '2026-11-08T10:00:00Z',
    },
  ]),
  fetchPayments: vi.fn().mockResolvedValue([
    {
      id: 'pay-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-moradi',
      amount: 15000000,
      payment_method: 'card',
      payment_date: '2026-11-08',
      created_at: '2026-11-08T10:30:00Z',
    },
  ]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([
    {
      id: 't-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-moradi',
      doctor_id: 'doc-1',
      procedure_name: 'جراحی دندان عقل نهفته',
      procedure_category: 'surgery',
      status: 'completed',
      total_price: 15000000,
      tooth_number: 38,
      created_at: '2026-11-08T10:00:00Z',
    },
  ]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchExpenses: vi.fn().mockResolvedValue([
    {
      id: 'exp-1',
      clinic_id: 'clinic-1',
      title: 'خرید مواد مصرفی کامپوزیت',
      category: 'materials',
      amount: 4000000,
      expense_date: '2026-11-08',
      created_at: '2026-11-08T11:00:00Z',
    },
  ]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  createWaitingEntry: vi.fn().mockResolvedValue({ id: 'wait-new' }),
  updateWaitingEntry: vi.fn().mockResolvedValue({ id: 'wait-1' }),
  cancelWaitingEntry: vi.fn().mockResolvedValue(true),
  createAppointment: vi.fn().mockResolvedValue({ id: 'apt-new' }),
  checkConflict: vi.fn().mockResolvedValue(false),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import WaitingList from '../pages/WaitingList'
import Reports from '../pages/Reports'

describe('Phase 40 — Analytics and Waiting List Floot Harmonization Contract', () => {
  afterEach(() => {
    cleanup()
  })

  it('enforces Phase 40 release version metadata and loop phase designation', () => {
    expect(APP_VERSION >= '3.8.45').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-37').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-40')
  })

  it('renders WaitingList with Floot Luminous Hero, capsule filter pills, subheader and cards', async () => {
    render(
      <MemoryRouter>
        <WaitingList />
      </MemoryRouter>
    )

    // Hero element
    const hero = await screen.findByTestId('floot-waitinglist-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('لیست انتظار نوبت و زمان‌های شناور')).toBeDefined()
    expect(within(hero).getByText('سامانه تخصیص خودکار وقت کنسلی')).toBeDefined()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-waitinglist-pills')
    expect(pills).toBeDefined()
    expect(within(pills).getByText(/همه/)).toBeDefined()

    // Section Subheader & Quick Add
    const sectionHeader = await screen.findByTestId('floot-waitinglist-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('فهرست بیماران در انتظار')).toBeDefined()

    const quickAdd = await screen.findByTestId('waitinglist-quick-add')
    expect(quickAdd).toBeDefined()

    // Waiting list item card
    const cards = await screen.findAllByTestId('floot-waitinglist-card')
    expect(cards.length).toBeGreaterThanOrEqual(1)
  })

  it('renders Reports with Floot Luminous Hero, filter pills, subheader and dual-ledger separation', async () => {
    render(
      <MemoryRouter>
        <Reports />
      </MemoryRouter>
    )

    // Hero element
    const hero = await screen.findByTestId('floot-reports-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('گزارشات و آنالیز جامع عملکرد کلینیک')).toBeDefined()
    expect(within(hero).getByText('گزارش‌گیری بلادرنگ و تراز دفاتر دوگانه')).toBeDefined()

    // Capsule Filter Pills
    const pills = await screen.findByTestId('floot-reports-pills')
    expect(pills).toBeDefined()
    expect(within(pills).getByText('همه دوره‌ها')).toBeDefined()

    // Section Subheader & Quick Print
    const sectionHeader = await screen.findByTestId('floot-reports-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('تحلیل درآمد و دریافتی مطب')).toBeDefined()

    const quickPrint = await screen.findByTestId('reports-quick-print')
    expect(quickPrint).toBeDefined()

    // Dual Ledger separation adherence (CLINIC-RULES.md)
    const dualLedgerSummary = await screen.findByTestId('reports-dual-ledger-summary')
    expect(dualLedgerSummary).toBeDefined()
  })
})
