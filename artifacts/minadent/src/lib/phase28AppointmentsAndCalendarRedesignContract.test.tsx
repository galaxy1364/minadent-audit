// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import React from 'react'
import Appointments from '../pages/Appointments'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مهدی امیری' },
    role: 'owner',
    signOut: vi.fn(),
  }),
  useOptionalAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مهدی امیری' },
    role: 'owner',
    signOut: vi.fn(),
  }),
}))

vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: vi.fn().mockReturnValue({ id: 'usr-1', clinic_id: 'clinic-1', role: 'owner' }),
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

vi.mock('../lib/permissions', () => ({
  canAccess: vi.fn().mockReturnValue(true),
  roleLabel: (r: string) => (r === 'owner' ? 'مدیر کلینیک' : 'منشی'),
}))

const { mockAppointments } = vi.hoisted(() => ({
  mockAppointments: [
    {
      id: 'appt-1',
      patient_id: 'p-1',
      doctor_id: 'doc-1',
      unit_id: 'unit-1',
      date: new Date().toISOString().slice(0, 10),
      start_time: '10:00',
      end_time: '10:30',
      status: 'scheduled',
      type: 'cleaning',
      notes: 'مراجعه جهت جرم‌گیری دو فک',
      estimated_fee: 850000,
      patient: {
        id: 'p-1',
        first_name: 'مصطفی',
        last_name: 'حسوند',
        phone: '09191145612',
        national_id: '8980816421',
        file_number: '1',
      },
      doctor: { id: 'doc-1', name: 'مهدی امیری', color: '#7c3aed' },
      unit: { id: 'unit-1', name: 'یونیت ۱' },
    },
  ],
}))

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue(mockAppointments),
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'p-1',
      first_name: 'مصطفی',
      last_name: 'حسوند',
      phone: '09191145612',
      file_number: '1',
    },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([{ id: 'doc-1', name: 'مهدی امیری', color: '#7c3aed' }]),
  fetchUnits: vi.fn().mockResolvedValue([{ id: 'unit-1', name: 'یونیت ۱' }]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  createAppointment: vi.fn().mockResolvedValue({ id: 'appt-new' }),
  updateAppointment: vi.fn().mockResolvedValue({ id: 'appt-1' }),
  checkConflict: vi.fn().mockResolvedValue(null),
}))

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    confirm: vi.fn(),
    select: vi.fn(),
    pop: vi.fn(),
    warning: vi.fn(),
    swipe: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playChime: vi.fn(),
  },
}))

describe('Phase 28: Appointments & Calendar Complete Redesign and Top Dock Elevation', () => {
  afterEach(() => {
    cleanup()
  })

  it('MD-UIUX-LOOP-28-VERSION: bumps version to 3.8.33 with loop 28 in extended phases', () => {
    expect(APP_VERSION >= '3.8.33').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-25').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-28')
  })

  it('MD-UIUX-APPOINTMENTS-REDESIGN: renders unified top dock integration, RTL sub-tabs, search, and Photo 1 cards', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Routes>
          <Route path="/appointments" element={<Appointments />} />
        </Routes>
      </MemoryRouter>
    )

    // 1. Sleek Account Bar and Safety Banner
    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(screen.getByText(/حساب:/i)).toBeTruthy()

    const safetyBanner = await screen.findByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(screen.getByText(/نسخه در حال آزمون/i)).toBeTruthy()

    // 2. Hero Header Card matching Screenshot 10
    const heroCard = await screen.findByTestId('dentalcare-appointments-hero')
    expect(heroCard).toBeTruthy()
    expect(screen.getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(screen.getByText('زمان‌بندی و مدیریت نوبت')).toBeTruthy()
    expect(screen.getByText(/ثبت جدید/i)).toBeTruthy()

    // 3. Sub-tabs Navigation Bar in RTL order (امروز, تقویم شمسی, همه نوبت‌ها, پزشکان و یونیت‌ها)
    const navBar = await screen.findByTestId('dentalcare-appointments-nav')
    expect(navBar).toBeTruthy()
    expect(screen.getAllByText('امروز').length).toBeGreaterThan(0)
    expect(screen.getByText('تقویم شمسی')).toBeTruthy()
    expect(screen.getByText('همه نوبت‌ها')).toBeTruthy()
    expect(screen.getByText('پزشکان و یونیت‌ها')).toBeTruthy()

    // 4. Section Header with "+ افزودن" button
    const sectionHeader = await screen.findByTestId('appointments-section-header')
    expect(sectionHeader).toBeTruthy()
    const quickAddBtn = screen.getByTestId('appointments-quick-add')
    expect(quickAddBtn).toBeTruthy()
    expect(quickAddBtn.textContent).toContain('افزودن')

    // 5. Appointment Card in list view
    const apptCard = await screen.findByTestId('floot-appointment-card')
    expect(apptCard).toBeTruthy()
    expect(screen.getAllByText(/مصطفی حسوند/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/جرم‌گیری/i).length).toBeGreaterThan(0)

    // 6. Sub-action links inside the card
    expect(screen.getByText(/درمان‌های بیمار ↗/i)).toBeTruthy()
    expect(screen.getByText(/امور مالی بیمار ↗/i)).toBeTruthy()
    expect(screen.getByText(/روند ایمپلنت ↗/i)).toBeTruthy()
  })

  it('MD-UIUX-CALENDAR-TIMELINE-REDESIGN: switches to Persian calendar and renders daily timeline slots with 1-click booking', async () => {
    render(
      <MemoryRouter initialEntries={['/appointments']}>
        <Routes>
          <Route path="/appointments" element={<Appointments />} />
        </Routes>
      </MemoryRouter>
    )

    // Wait for appointments to load
    await screen.findByTestId('dentalcare-appointments-nav')

    // Click on "تقویم شمسی" tab
    const calTab = screen.getByText('تقویم شمسی')
    fireEvent.click(calTab)

    // Calendar month grid should be rendered
    expect(screen.getByText(/زمان‌بندی اسلات‌های کلینیک/i)).toBeTruthy()

    // Quick Day jump buttons
    expect(screen.getByText('روز قبل')).toBeTruthy()
    expect(screen.getByText('روز بعد')).toBeTruthy()

    // Empty slot 1-click booking button
    const bookSlotBtns = screen.getAllByText(/رزرو این ساعت/i)
    expect(bookSlotBtns.length).toBeGreaterThan(0)
  })
})
