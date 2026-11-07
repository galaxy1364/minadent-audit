// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import React from 'react'
import Treatments from '../pages/Treatments'
import Appointments from '../pages/Appointments'
import { LayoutInner } from '../components/Layout'
import { PersianCalendar } from '../components/PersianCalendar'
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
    swipe: vi.fn(),
    success: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'appt-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      date: '2026-11-07',
      start_time: '10:00',
      end_time: '10:30',
      type: 'general',
      status: 'scheduled',
      patient: { id: 'p-1', first_name: 'مصطفی', last_name: 'حسنوند', phone: '09191145612' },
      doctor: { id: 'doc-1', name: 'مهدی امیری' },
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', first_name: 'مهدی', last_name: 'امیری', file_number: '1', phone: '09121111111' },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([{ id: 'doc-1', name: 'مهدی امیری' }]),
  fetchUnits: vi.fn().mockResolvedValue([{ id: 'u-1', name: 'یونیت ۱' }]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([
    {
      id: 't-1',
      encounter_id: 'enc-1',
      patient_id: 'p-1',
      procedure_code: 'D1110',
      procedure: { id: 'proc-1', code: 'D1110', name: 'جرم‌گیری' },
      tooth_number: '46',
      status: 'planned',
      cost: 500000,
    },
  ]),
  fetchEncounters: vi.fn().mockResolvedValue([
    {
      id: 'enc-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      encounter_date: '2026-11-07',
      diagnosis: 'جرم‌گیری دوره‌ای',
      status: 'planned',
      total_amount: 500000,
    },
  ]),
  fetchProcedures: vi.fn().mockResolvedValue([
    { id: 'proc-1', code: 'D1110', name: 'جرم‌گیری', default_price: 500000 },
  ]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchToothRecords: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchPatientPolicies: vi.fn().mockResolvedValue([]),
  fetchInsuranceClaims: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    todayAppointments: 1,
    totalPatients: 1,
    monthlyRevenue: 500000,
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

describe('Phase 33 Treatment Plan, FDI Chart, Appointments & Dock Overhaul Contract', () => {
  it('CONTRACT-PHASE33-METADATA: verifies release 3.8.38, MD-AUDIT-20261106-30, and Phase 33 loop registration', () => {
    expect(APP_VERSION >= '3.8.38').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-30').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-33')
  })

  it('CONTRACT-PHASE33-TREATMENTS-PHOTO9: verifies hero card, floot pills, section header, and Floot card matching Photo 9', async () => {
    render(
      <MemoryRouter initialEntries={['/treatments']}>
        <Treatments />
      </MemoryRouter>
    )

    // Floot Treatments Hero Header (Photo 9 Match)
    const heroCard = await screen.findByTestId('dentalcare-treatments-hero')
    expect(heroCard).toBeTruthy()
    expect(heroCard.textContent).toContain('درمان و چارت')
    expect(heroCard.textContent).toContain('دندان‌ها، طرح و سوابق درمان')
    expect(heroCard.textContent).toContain('ثبت جدید')

    // Floot Treatment Pills Rail (Photo 9 Match)
    const pillsRail = await screen.findByTestId('floot-treatment-pills')
    expect(pillsRail).toBeTruthy()
    expect(pillsRail.textContent).toContain('طرح درمان')
    expect(pillsRail.textContent).toContain('چارت FDI')
    expect(pillsRail.textContent).toContain('در حال انجام')
    expect(pillsRail.textContent).toContain('درمان‌های تکمیل‌شده')

    // Section Header (Photo 9 Match)
    const sectionHeader = await screen.findByTestId('treatment-section-header')
    expect(sectionHeader).toBeTruthy()
    expect(sectionHeader.textContent).toContain('طرح درمان')
    expect(sectionHeader.textContent).toContain('رکورد ثبت‌شده')

    const addBtn = await screen.findByTestId('treatment-section-add-btn')
    expect(addBtn).toBeTruthy()
    expect(addBtn.textContent).toContain('افزودن')

    // Floot Treatment Item Cards (Photo 9 Match)
    const treatCards = await screen.findAllByTestId('floot-treatment-card')
    expect(treatCards.length).toBeGreaterThan(0)
    const firstCard = treatCards[0]
    expect(firstCard.textContent).toMatch(/جرم‌گیری|پالمر/i)
    expect(firstCard.textContent).toMatch(/پرونده بیمار/i)
  })

  it('CONTRACT-PHASE33-FDI-CHART-PILL: clicking FDI chart pill triggers Palmer/FDI modal', async () => {
    render(
      <MemoryRouter initialEntries={['/treatments']}>
        <Treatments />
      </MemoryRouter>
    )

    const fdiPill = await screen.findByTestId('floot-fdi-chart-pill')
    expect(fdiPill).toBeTruthy()
    fireEvent.click(fdiPill)

    // Verify modal opens with FDI/Palmer teeth diagram
    await waitFor(() => {
      expect(screen.getByText(/چارت دندانی پالمر/i)).toBeTruthy()
    })
  })

  it('CONTRACT-PHASE33-TOP-DOCK-LOCK-SAVE: verifies top dock lock and save button exists with secure feedback', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LayoutInner>
          <div>Test Module Content</div>
        </LayoutInner>
      </MemoryRouter>
    )

    const lockSaveBtn = screen.getByTestId('dock-lock-save-btn')
    expect(lockSaveBtn).toBeTruthy()
    expect(lockSaveBtn.getAttribute('aria-label')).toMatch(/قفل امن و ذخیره/i)

    fireEvent.click(lockSaveBtn)
    expect(screen.getByTestId('dock-lock-save-btn')).toBeTruthy()
  })

  it('CONTRACT-PHASE33-PERSIAN-CALENDAR-DARK-MODE: verifies PersianCalendar renders with dark mode support and today jump', () => {
    const onDateSelect = vi.fn()
    render(
      <PersianCalendar
        selectedDate="2026-11-07"
        onDateSelect={onDateSelect}
        appointments={[{ date: '2026-11-07', status: 'scheduled' }]}
      />
    )

    const calCard = screen.getByTestId('persian-calendar-card')
    expect(calCard).toBeTruthy()
    expect(calCard.className).toContain('dark:bg-slate-900')

    const todayJumpBtn = screen.getByText('امروز')
    expect(todayJumpBtn).toBeTruthy()
    fireEvent.click(todayJumpBtn)
    expect(onDateSelect).toHaveBeenCalled()
  })
})
