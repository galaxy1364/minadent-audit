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
import { DentifyProModulesHub } from '../components/DentifyProModulesHub'
import { AppointmentNestedDetailDrawer } from '../components/AppointmentNestedDetailDrawer'
import Appointments from '../pages/Appointments'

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

// Mock API and external modules for Appointments page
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
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  updateAppointment: vi.fn().mockResolvedValue({ success: true }),
  createAppointment: vi.fn().mockResolvedValue({ id: 'appt-new' }),
  deleteAppointment: vi.fn().mockResolvedValue({ success: true }),
}))

describe('Phase 44 Appointments Complete Redesign & Dashboard 2-Col Mobile Fix Contract', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('1. verifies APP_VERSION is 3.8.49 and Phase 44 loop is registered', () => {
    expect(APP_VERSION).toBe('3.8.49')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-41')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-44')
    expect(RELEASE_NOTES).toContain('۳.۸.۴۹')
    expect(RELEASE_NOTES).toContain('Zero Nested Drawers')
  })

  it('2. verifies DentifyProModulesHub switches between two_column and full_width and persists in localStorage', () => {
    render(
      <MemoryRouter>
        <DentifyProModulesHub />
      </MemoryRouter>
    )

    const grid = screen.getByTestId('modules-hub-grid')
    expect(grid).toBeTruthy()
    // Default is two_column -> grid-cols-2
    expect(grid.className).toContain('grid-cols-2')

    const fullWidthBtn = screen.getByTestId('toggle-full-width')
    fireEvent.click(fullWidthBtn)

    // Grid updates to full_width -> grid-cols-1
    expect(grid.className).toContain('grid-cols-1')
    expect(localStorage.getItem('minadent-modules-hub-layout')).toBe('full_width')

    const twoColBtn = screen.getByTestId('toggle-two-column')
    fireEvent.click(twoColBtn)

    // Grid switches back to two_column -> grid-cols-2
    expect(grid.className).toContain('grid-cols-2')
    expect(localStorage.getItem('minadent-modules-hub-layout')).toBe('two_column')
  })

  it('3. verifies AppointmentNestedDetailDrawer is flat with zero nested drawers and full direct action capabilities', () => {
    const handleClose = vi.fn()
    const handleStatusChange = vi.fn()
    const handleStartEncounter = vi.fn()
    const handleOpenBilling = vi.fn()

    const mockAppointment: any = {
      id: 'appt-1',
      date: new Date().toISOString().slice(0, 10),
      start_time: '14:30',
      end_time: '15:00',
      status: 'scheduled',
      type: 'examination',
      notes: 'معاینه اولیه',
      patient: {
        id: 'p-1',
        first_name: 'مصطفی',
        last_name: 'حسنوند',
        phone: '09121234567',
      },
    }

    render(
      <AppointmentNestedDetailDrawer
        open={true}
        onClose={handleClose}
        appointment={mockAppointment}
        patientName="مصطفی حسنوند"
        doctorName="دکتر مهدی امیری"
        unitName="یونیت ۱"
        onStatusChange={handleStatusChange}
        onStartEncounter={handleStartEncounter}
        onOpenBilling={handleOpenBilling}
      />
    )

    // Flat main container
    const drawer = screen.getByTestId('appointment-nested-detail-drawer')
    expect(drawer).toBeTruthy()
    expect(screen.getAllByText(/مصطفی حسنوند/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/دکتر مهدی امیری/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/یونیت ۱/).length).toBeGreaterThanOrEqual(1)

    // Direct telephony links
    const callLink = screen.getByRole('link', { name: /تماس/i })
    expect(callLink.getAttribute('href')).toBe('tel:989121234567')

    const waLink = screen.getByRole('link', { name: /واتساپ/i })
    expect(waLink.getAttribute('href')).toContain('https://wa.me/989121234567')

    // Status change action
    const confirmBtn = screen.getByRole('button', { name: 'تایید شده' })
    fireEvent.click(confirmBtn)
    expect(handleStatusChange).toHaveBeenCalledWith('confirmed')

    // Switch to Reschedule tab on the same flat canvas
    const rescheduleTab = screen.getByRole('button', { name: /جابجایی زمان/i })
    fireEvent.click(rescheduleTab)
    expect(screen.getByTestId('appointment-reschedule-nested-subdrawer')).toBeTruthy()
    expect(screen.getByText('انتقال به فردا همین ساعت')).toBeTruthy()

    // Switch to SMS tab on the same flat canvas
    const smsTab = screen.getByRole('button', { name: /پیامک یادآوری/i })
    fireEvent.click(smsTab)
    expect(screen.getByTestId('appointment-sms-nested-subdrawer')).toBeTruthy()
    expect(screen.getByText(/پیش‌نمایش پیامک یادآوری:/i)).toBeTruthy()

    // Master Clinical & Billing actions
    const startVisitBtn = screen.getByRole('button', { name: /شروع ویزیت در یونیت/i })
    fireEvent.click(startVisitBtn)
    expect(handleStartEncounter).toHaveBeenCalled()

    const billingBtn = screen.getByRole('button', { name: /تسویه حساب/i })
    fireEvent.click(billingBtn)
    expect(handleOpenBilling).toHaveBeenCalled()
  })

  it('4. verifies Appointments page renders with floot cards and direct quick actions', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Routes>
          <Route path="/appointments" element={<Appointments />} />
        </Routes>
      </MemoryRouter>
    )

    // Hero and navigation
    const hero = await screen.findByTestId('floot-appointments-hero')
    expect(hero).toBeTruthy()

    const pills = await screen.findByTestId('floot-appointments-pills')
    expect(pills).toBeTruthy()
    expect(within(pills).getByText('امروز')).toBeTruthy()
    expect(within(pills).getByText('تقویم شمسی')).toBeTruthy()

    const addBtn = await screen.findByTestId('appointments-quick-add')
    expect(addBtn).toBeTruthy()

    // Floot card
    const card = await screen.findByTestId('floot-appointment-card')
    expect(card).toBeTruthy()
    expect(within(card).getAllByText(/مصطفی/i).length).toBeGreaterThanOrEqual(1)
    expect(within(card).getAllByText(/حسنوند/i).length).toBeGreaterThanOrEqual(1)

    // Sub action links
    expect(within(card).getByText(/درمان‌های بیمار ↗/i)).toBeTruthy()
    expect(within(card).getByText(/امور مالی بیمار ↗/i)).toBeTruthy()
    expect(within(card).getByText(/روند ایمپلنت ↗/i)).toBeTruthy()
  })
})
