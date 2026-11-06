import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Laboratory from '../pages/Laboratory'
import Reminders from '../pages/Reminders'
import Staff from '../pages/Staff'
import Appointments from '../pages/Appointments'

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    cancel: vi.fn(),
    select: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
    playError: vi.fn(),
    playDelete: vi.fn(),
    playPop: vi.fn(),
  },
}))

vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: () => ({
    user_id: 'test-user',
    clinic_id: 'clinic-1',
    role: 'owner',
    display_name: 'مدیر کلینیک',
  }),
}))

vi.mock('../lib/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/permissions')>()
  return {
    ...actual,
    canAccess: () => true,
  }
})

vi.mock('../lib/api', () => ({
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchManualReminders: vi.fn().mockResolvedValue([]),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  fetchStaff: vi.fn().mockResolvedValue([]),
  fetchStaffLoginStatuses: vi.fn().mockResolvedValue([]),
  fetchAuditLogs: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchUnits: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  peekNextFileNumber: vi.fn().mockResolvedValue(100),
  createLabOrder: vi.fn(),
  updateLabOrder: vi.fn(),
  createLab: vi.fn(),
  updateLab: vi.fn(),
  updateTreatment: vi.fn(),
  updateImplantCase: vi.fn(),
  createManualReminder: vi.fn(),
  updateManualReminder: vi.fn(),
  createStaff: vi.fn(),
  updateStaff: vi.fn(),
  createExpense: vi.fn(),
  setStaffLoginActive: vi.fn(),
  createAppointment: vi.fn(),
  updateAppointment: vi.fn(),
  checkConflict: vi.fn().mockReturnValue(null),
  updatePatient: vi.fn(),
  createPatient: vi.fn(),
  createEncounter: vi.fn(),
  createPayment: vi.fn(),
  rejectBookingRequest: vi.fn(),
  updateWaitingEntry: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  CLINIC_ID: 'clinic-1',
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    }),
  },
}))

describe('Phase 14 Global UI Transformation Contract Tests (MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-14)', () => {
  it('MD-UIUX-VERSION-3008019: verifies unified app version 3.8.19 and Phase 14 loop phase', () => {
    expect(APP_VERSION).toBe('3.8.19')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-11')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-14')
  })

  it('MD-UIUX-LAB-HERO: renders DentalCare Photo 7 hero card in Laboratory page', async () => {
    render(
      <MemoryRouter>
        <Laboratory />
      </MemoryRouter>
    )

    const labHero = await screen.findByTestId('dentalcare-lab-hero')
    expect(labHero).toBeTruthy()
    expect(screen.getAllByText('لابراتوار').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('ارسال و دریافت کار لابراتوار')).toBeTruthy()
  })

  it('MD-UIUX-REMINDERS-HERO: renders DentalCare Photo 8 hero and stats while preserving dual-ledger banner', async () => {
    render(
      <MemoryRouter>
        <Reminders />
      </MemoryRouter>
    )

    const remindersHero = await screen.findByTestId('dentalcare-reminders-hero')
    expect(remindersHero).toBeTruthy()
    expect(screen.getByText('یادآوری‌ها')).toBeTruthy()
    expect(screen.getByText('یادآوری دقیق همه بخش‌ها')).toBeTruthy()

    const reminderStats = await screen.findByTestId('dentalcare-reminder-stats')
    expect(reminderStats).toBeTruthy()
    expect(screen.getByText('فوری')).toBeTruthy()
    expect(screen.getByText('گذشته')).toBeTruthy()
    expect(screen.getByText('امروز')).toBeTruthy()

    const dualLedger = await screen.findByTestId('dual-ledger-reminders-banner')
    expect(dualLedger).toBeTruthy()
  })

  it('MD-UIUX-STAFF-HERO: renders DentalCare Photo 10 hero card in Staff page', async () => {
    render(
      <MemoryRouter>
        <Staff />
      </MemoryRouter>
    )

    const staffHero = await screen.findByTestId('dentalcare-staff-hero')
    expect(staffHero).toBeTruthy()
    expect(screen.getByText('پرسنل و پزشکان')).toBeTruthy()
  })

  it('MD-UIUX-APPOINTMENTS-HERO: renders DentalCare Photo 3 hero card in Appointments page', async () => {
    render(
      <MemoryRouter>
        <Appointments />
      </MemoryRouter>
    )

    const appointmentsHero = await screen.findByTestId('dentalcare-appointments-hero')
    expect(appointmentsHero).toBeTruthy()
    expect(screen.getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(screen.getByText('زمان‌بندی و مدیریت نوبت')).toBeTruthy()
  })
})
