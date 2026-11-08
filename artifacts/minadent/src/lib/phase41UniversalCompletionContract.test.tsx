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
      status: 'confirmed',
      type: 'treatment',
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'p-moradi-archived',
      clinic_id: 'clinic-1',
      first_name: 'سهراب',
      last_name: 'سپهری',
      file_number: '99',
      phone: '09121112233',
      national_id: '0019998877',
      is_active: false,
      created_at: '2026-01-01T08:00:00Z',
    },
  ]),
  fetchStaff: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', staff_id: 'staff-1', name: 'دکتر مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true },
  ]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchUnits: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchTreatmentPhases: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchInsuranceCompanies: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchTreatmentPackages: vi.fn().mockResolvedValue([]),
  fetchSmsTemplates: vi.fn().mockResolvedValue([]),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([
    {
      id: 'pf-1',
      clinic_id: 'clinic-1',
      doctor_id: 'doc-1',
      item_type: 'loan',
      title: 'وام مسکن مطب',
      amount: 500000000,
      monthly_payment: 15000000,
      total_installments: 36,
      paid_installments: 12,
      start_date: '2025-01-01',
      due_day: 15,
      status: 'active',
      notes: 'تعهد شخصی مستقل از حساب کلینیک',
      created_at: '2025-01-01T10:00:00Z',
    },
  ]),
  createPersonalFinanceItem: vi.fn().mockResolvedValue({ id: 'pf-new' }),
  updatePersonalFinanceItem: vi.fn().mockResolvedValue({ id: 'pf-1' }),
  cancelPersonalFinanceItem: vi.fn().mockResolvedValue(true),
  updatePatient: vi.fn().mockResolvedValue(true),
  updateStaff: vi.fn().mockResolvedValue(true),
  updateInsuranceCompany: vi.fn().mockResolvedValue(true),
  updateImplantCase: vi.fn().mockResolvedValue(true),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Archive from '../pages/Archive'
import Calendar from '../pages/Calendar'
import PersonalFinance from '../pages/PersonalFinance'
import Roadmap from '../pages/Roadmap'

describe('Phase 41 — Universal Completion Contract: 100% Floot Luminous Harmonization', () => {
  afterEach(() => {
    cleanup()
  })

  it('enforces Phase 41 release version metadata and loop phase designation', () => {
    expect(APP_VERSION >= '3.8.46').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-38').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-41')
  })

  it('renders Archive with Floot Luminous Hero, capsule filter pills, subheader and card', async () => {
    render(
      <MemoryRouter>
        <Archive />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-archive-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('بایگانی و بازیابی سوابق غیرفعال کلینیک')).toBeDefined()
    expect(within(hero).getByText(/Soft Delete/)).toBeDefined()

    const pills = await screen.findByTestId('floot-archive-pills')
    expect(pills).toBeDefined()

    const sectionHeader = await screen.findByTestId('floot-archive-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('سوابق بیماران غیرفعال')).toBeDefined()

    const refreshBtn = await screen.findByTestId('archive-quick-refresh')
    expect(refreshBtn).toBeDefined()

    const cards = await screen.findAllByTestId('floot-archive-card')
    expect(cards.length).toBeGreaterThanOrEqual(1)
  })

  it('renders Calendar with Floot Luminous Hero, quick access pills, subheader and add action', async () => {
    render(
      <MemoryRouter>
        <Calendar />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-calendar-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('تقویم جامع بالینی و زمان‌بندی کلینیک')).toBeDefined()
    expect(within(hero).getByText('هماهنگ با شیفت‌های کاری پزشکان و یادآوری خودکار')).toBeDefined()

    const pills = await screen.findByTestId('floot-calendar-pills')
    expect(pills).toBeDefined()

    const sectionHeader = await screen.findByTestId('floot-calendar-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('نمای تقویم خورشیدی و رخدادها')).toBeDefined()

    const quickAdd = await screen.findByTestId('calendar-quick-add')
    expect(quickAdd).toBeDefined()
  })

  it('renders PersonalFinance with Floot Luminous Hero, filter pills, subheader and quick add', async () => {
    render(
      <MemoryRouter>
        <PersonalFinance />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-personal-finance-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('مدیریت مالی شخصی پزشکان و مدیران')).toBeDefined()
    expect(within(hero).getByText(/CLINIC-RULES\.md/)).toBeDefined()

    const pills = await screen.findByTestId('floot-personal-finance-pills')
    expect(pills).toBeDefined()

    const sectionHeader = await screen.findByTestId('floot-personal-finance-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('فهرست اقلام مالی و تعهدات')).toBeDefined()

    const quickAdd = await screen.findByTestId('personal-finance-quick-add')
    expect(quickAdd).toBeDefined()
  })

  it('renders Roadmap with Floot Luminous Hero, tabs rail, subheader and quick scan', async () => {
    render(
      <MemoryRouter>
        <Roadmap />
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-roadmap-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('نقشه راه و مرکز هوشمندی مینادنت')).toBeDefined()
    expect(within(hero).getByText('هوشمندی بین‌ماژولی و پایش سلامت سیستم')).toBeDefined()

    const pills = await screen.findByTestId('floot-roadmap-pills')
    expect(pills).toBeDefined()

    const sectionHeader = await screen.findByTestId('floot-roadmap-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('ماتریس صفر تا صد قابلیت‌های بالینی')).toBeDefined()

    const quickScan = await screen.findByTestId('roadmap-quick-scan')
    expect(quickScan).toBeDefined()
  })
})
