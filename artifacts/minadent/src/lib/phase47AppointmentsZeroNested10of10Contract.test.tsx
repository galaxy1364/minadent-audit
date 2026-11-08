import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
  RELEASE_NOTES,
} from './appVersion'
import Appointments from '../pages/Appointments'
import CalendarPage from '../pages/Calendar'

vi.mock('../lib/auth', () => ({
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

const mockUpdateAppointment = vi.fn().mockResolvedValue({ success: true })

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'appt-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      unit_id: 'u-1',
      date: new Date().toISOString().slice(0, 10),
      start_time: '10:00',
      end_time: '10:30',
      status: 'scheduled',
      type: 'scaling',
      notes: 'جرم‌گیری و بروساژ',
      estimated_fee: 1500000,
      patient: {
        id: 'p-1',
        first_name: 'مصطفی',
        last_name: 'حسنوند',
        phone: '09121234567',
        file_number: '1042',
      },
      doctor: { id: 'doc-1', name: 'مهدی امیری' },
      unit: { id: 'u-1', name: 'یونیت ۱' },
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', first_name: 'مصطفی', last_name: 'حسنوند', phone: '09121234567', file_number: '1042', is_active: true },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([{ id: 'doc-1', name: 'مهدی امیری', specialty: 'جراح و دندانپزشک', is_active: true }]),
  fetchUnits: vi.fn().mockResolvedValue([{ id: 'u-1', name: 'یونیت ۱', is_active: true }]),
  fetchFinancialRecords: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchTreatmentPhases: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  updateAppointment: (...args: any[]) => mockUpdateAppointment(...args),
  createAppointment: vi.fn().mockResolvedValue({ id: 'appt-new' }),
  deleteAppointment: vi.fn().mockResolvedValue({ success: true }),
}))

describe('Phase 47 Appointments Zero-Nested 10/10 & Royal Purple Calendar Contract', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('1. verifies APP_VERSION is 3.8.52 and Loop 47 is registered', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(5[2-9]|[6-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-4[3-9]$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-47')
    expect(RELEASE_NOTES).toContain('فاز ۴')
  })

  it('2. verifies Appointments renders Royal Purple hero with live capacity metrics and quad-view segmented rail', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Routes>
          <Route path="/appointments" element={<Appointments />} />
        </Routes>
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-appointments-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(within(hero).getByText('کل نوبت‌ها')).toBeTruthy()
    expect(within(hero).getByText('در انتظار')).toBeTruthy()
    expect(within(hero).getByText('روی یونیت')).toBeTruthy()
    expect(within(hero).getByText('پایان درمان')).toBeTruthy()

    const pills = await screen.findByTestId('floot-appointments-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('امروز')).toBeTruthy()
    expect(within(pills).getByText('تقویم شمسی')).toBeTruthy()
    expect(within(pills).getByText('همه نوبت‌ها')).toBeTruthy()
    expect(within(pills).getByText('پزشکان و یونیت‌ها')).toBeTruthy()
  })

  it('3. verifies tapping appointment card expands flat Inline Action Hub with 1-tap status and clinical handoff', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Routes>
          <Route path="/appointments" element={<Appointments />} />
        </Routes>
      </MemoryRouter>
    )

    const card = await screen.findByTestId('floot-appointment-card')
    expect(card).toBeTruthy()

    // Initially inline hub is collapsed
    expect(screen.queryByTestId('appointment-inline-action-hub')).toBeNull()

    // Tap to expand
    fireEvent.click(card)

    const inlineHub = await screen.findByTestId('appointment-inline-action-hub')
    expect(inlineHub).toBeTruthy()

    // Status switcher buttons
    expect(within(inlineHub).getByText('تغییر سریع وضعیت بالینی نوبت:')).toBeTruthy()
    const arrivedBtn = within(inlineHub).getByRole('button', { name: /حضور در مطب/i })
    expect(arrivedBtn).toBeTruthy()
    fireEvent.click(arrivedBtn)
    expect(mockUpdateAppointment).toHaveBeenCalledWith('appt-1', expect.objectContaining({ status: 'arrived' }))

    // Clinical & Telephony command buttons
    expect(within(inlineHub).getByText('ثبت درمان بالینی')).toBeTruthy()
    expect(within(inlineHub).getByText('تسویه و صورت‌حساب')).toBeTruthy()
    expect(within(inlineHub).getByText('تماس مستقیم')).toBeTruthy()
    expect(within(inlineHub).getByText('فراخوان به یونیت')).toBeTruthy()
  })

  it('4. verifies Calendar page renders Royal Purple hero and quick access pills', async () => {
    render(
      <MemoryRouter initialEntries={['/calendar']}>
        <Routes>
          <Route path="/calendar" element={<CalendarPage />} />
        </Routes>
      </MemoryRouter>
    )

    const hero = await screen.findByTestId('floot-calendar-hero')
    expect(hero).toBeTruthy()
    expect(within(hero).getByText('تقویم جامع بالینی و زمان‌بندی کلینیک')).toBeTruthy()

    const pills = await screen.findByTestId('floot-calendar-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('نوبت‌دهی')).toBeTruthy()
    expect(within(pills).getByText('بیماران')).toBeTruthy()
    expect(within(pills).getByText('مالی')).toBeTruthy()
  })
})
