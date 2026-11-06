import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import Appointments from '../pages/Appointments'
import Settings from '../pages/Settings'

// Mock haptics and chimes
vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    toggle: vi.fn(),
    cancel: vi.fn(),
    success: vi.fn(),
  },
  getHapticsEnabled: vi.fn().mockReturnValue(true),
  setHapticsEnabled: vi.fn(),
  getSoundEnabled: vi.fn().mockReturnValue(true),
  setSoundEnabled: vi.fn(),
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
    playError: vi.fn(),
  },
}))

// Mock API
vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([
    {
      id: 'apt-test-1',
      date: new Date().toISOString().slice(0, 10),
      start_time: '10:30',
      end_time: '11:00',
      status: 'scheduled',
      type: 'cleaning',
      patient_id: 'p-1',
      notes: 'جرم‌گیری و بروساژ',
      patient: {
        id: 'p-1',
        first_name: 'مصطفی',
        last_name: 'حسوند',
        file_number: '1042',
        phone: '09121234567',
      },
      doctor: {
        id: 'd-1',
        name: 'دکتر مینا مازندرانی',
      },
      unit: {
        id: 'u-1',
        name: 'یونیت ۱',
      },
    },
  ]),
  fetchPatients: vi.fn().mockResolvedValue([
    { id: 'p-1', first_name: 'مصطفی', last_name: 'حسوند', file_number: '1042', phone: '09121234567' },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'd-1', name: 'دکتر مینا مازندرانی', specialty: 'جراح دندانپزشک', is_active: true },
  ]),
  fetchUnits: vi.fn().mockResolvedValue([
    { id: 'u-1', name: 'یونیت ۱', number: 1, is_active: true },
  ]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchSmsTemplates: vi.fn().mockResolvedValue([]),
  fetchTreatmentPackages: vi.fn().mockResolvedValue([]),
  fetchInventoryCategories: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchRolePermissions: vi.fn().mockResolvedValue([]),
  fetchCustomRoles: vi.fn().mockResolvedValue([]),
}))

vi.mock('../lib/clinicSettings', () => ({
  loadAllClinicSettings: vi.fn().mockResolvedValue({
    general: {
      clinic_name: 'کلینیک دندانپزشکی دکتر مینا مازندرانی',
      phone: '09105306142',
      address: 'تهران، خیابان ولیعصر',
      currency: 'تومان',
      default_duration: '30',
    },
  }),
  setClinicSetting: vi.fn().mockResolvedValue(true),
}))

vi.mock('../lib/realtimeSync', () => ({
  useDataRefresh: vi.fn(),
  pingRealtime: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      then: vi.fn().mockResolvedValue({ data: [], error: null }),
    }),
  },
  CLINIC_ID: 'clinic-1',
}))

describe('Phase 17 UI/UX Global Full Transformation Contract Tests (MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-17)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('MD-UIUX-VERSION-3008022: verifies release ID MD-AUDIT-20261106-14+ and version 3.8.22+', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(2[2-9]|[3-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(1[4-9]|[2-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-17')
  })

  it('MD-UIUX-APPOINTMENTS-PHOTO1: renders Photo 1 Appointments layout with top account bar, safety banner, purple hero card, segmented filter tabs, and section header', async () => {
    render(
      <MemoryRouter>
        <Appointments />
      </MemoryRouter>
    )

    // 1. Top Account & Navigation bar (Photo 1)
    const accountBar = await screen.findByTestId('floot-account-bar')
    expect(accountBar).toBeTruthy()
    expect(screen.getByText(/حساب:/i)).toBeTruthy()
    expect(screen.getByText('مدیریت کارکنان')).toBeTruthy()
    expect(screen.getByText('حساب پزشکان')).toBeTruthy()
    expect(screen.getByText('خروج')).toBeTruthy()

    // 2. Testing safety advisory banner (Photo 1)
    const safetyBanner = await screen.findByTestId('floot-safety-banner')
    expect(safetyBanner).toBeTruthy()
    expect(screen.getByText(/نسخه در حال آزمون/i)).toBeTruthy()

    // 3. DentalCare Appointments Hero Card (Photo 1)
    const heroCard = await screen.findByTestId('dentalcare-appointments-hero')
    expect(heroCard).toBeTruthy()
    expect(screen.getByText('نوبت‌دهی و تقویم')).toBeTruthy()
    expect(screen.getByText('زمان‌بندی و مدیریت نوبت')).toBeTruthy()
    expect(screen.getByText(/ثبت جدید/i)).toBeTruthy()

    // 4. Segmented nav bar with pills & search button (Photo 1)
    const navBar = await screen.findByTestId('dentalcare-appointments-nav')
    expect(navBar).toBeTruthy()
    expect(screen.getAllByText('امروز').length).toBeGreaterThan(0)
    expect(screen.getByText('تقویم شمسی')).toBeTruthy()
    expect(screen.getByText('همه نوبت‌ها')).toBeTruthy()
    expect(screen.getByText('پزشکان و یونیت‌ها')).toBeTruthy()

    // 5. Section Header ("امروز" + "+ افزودن") (Photo 1)
    const sectionHeader = await screen.findByTestId('appointments-section-header')
    expect(sectionHeader).toBeTruthy()
    expect(screen.getByText(/افزودن/i)).toBeTruthy()

    // 6. Appointment card in list matching Photo 1
    const apptCards = await screen.findAllByText(/مصطفی حسوند/i)
    expect(apptCards.length).toBeGreaterThan(0)
  })

  it('MD-UIUX-SETTINGS-PHOTO7: renders Photo 7 Settings layout with clinic tab, pill inputs, and dark save button', async () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    )

    // 1. Settings Hero Card with segmented toggle (Photo 7 & 9)
    const settingsHero = await screen.findByTestId('dentalcare-settings-hero')
    expect(settingsHero).toBeTruthy()
    expect(screen.getByText('تنظیمات')).toBeTruthy()
    expect(screen.getByText('پیکربندی کلینیک و تبلیغات')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /کلینیک/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /تبلیغات/i })).toBeTruthy()

    // 2. Clinic Info Section (Photo 7)
    const clinicSection = await screen.findByTestId('clinic-info-section')
    expect(clinicSection).toBeTruthy()
    expect(screen.getByText('اطلاعات کلینیک')).toBeTruthy()

    // 3. Pill inputs matching Photo 7
    expect(screen.getByPlaceholderText('کلینیک دندانپزشکی دکتر مینا مازندرانی')).toBeTruthy()
    expect(screen.getByPlaceholderText('09105306142')).toBeTruthy()
    expect(screen.getByPlaceholderText('آدرس')).toBeTruthy()
    expect(screen.getByPlaceholderText('تومان')).toBeTruthy()
    expect(screen.getByPlaceholderText('30')).toBeTruthy()

    // 4. Full-width dark save button
    expect(screen.getByText('ذخیره تنظیمات')).toBeTruthy()
  })

  it('MD-UIUX-SETTINGS-PHOTO9: switches to promotions tab and renders announcement cards matching Photo 9', async () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    )

    // Wait for settings page to finish loading
    await screen.findByTestId('dentalcare-settings-hero')

    // Switch to promotions tab
    const promoTab = screen.getByRole('tab', { name: /تبلیغات/i })
    fireEvent.click(promoTab)

    // Verify promotions section
    const promoSection = await screen.findByTestId('promotions-section')
    expect(promoSection).toBeTruthy()
    expect(screen.getByText('تبلیغات و اطلاعیه‌ها')).toBeTruthy()
    expect(screen.getByTitle('افزودن تبلیغ')).toBeTruthy()

    // Verify promotion cards
    expect(screen.getByText('تخفیف ویژه پاییز')).toBeTruthy()
    expect(screen.getByText(/۲۰٪ تخفیف روی بلیچینگ/i)).toBeTruthy()

    expect(screen.getByText('ایمپلنت با شرایط اقساطی')).toBeTruthy()
    expect(screen.getByText(/ایمپلنت دندان با ۱۲ ماه پرداخت اقساطی/i)).toBeTruthy()

    expect(screen.getByText('معاینه رایگان')).toBeTruthy()
    expect(screen.getByText(/معاینه و مشاوره رایگان/i)).toBeTruthy()

    expect(screen.getByText('ارتودنسی نامرئی')).toBeTruthy()
    expect(screen.getByText(/اینوویزیلاین/i)).toBeTruthy()

    // Verify active/inactive status badges
    expect(screen.getAllByText('فعال').length).toBeGreaterThan(0)
    expect(screen.getAllByText('غیرفعال').length).toBeGreaterThan(0)
  })

  it('MD-UIUX-SETTINGS-IOS27-SUBVIEW: opens full-screen iOS 27 subview with SubViewHeader on tapping advanced setting', async () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    )

    // Wait for settings page to finish loading
    await screen.findByTestId('dentalcare-settings-hero')

    // Tap "پزشکان و یونیت‌ها" advanced button
    const doctorsBtn = screen.getByRole('button', { name: /پزشکان و یونیت‌ها/i })
    fireEvent.click(doctorsBtn)

    // Full-screen iOS 27 Subview opens
    const subview = await screen.findByTestId('ios27-settings-fullscreen-subview')
    expect(subview).toBeTruthy()
    expect(screen.getAllByText('پزشکان و یونیت‌ها').length).toBeGreaterThan(0)
    expect(screen.getByText('مدیریت و پیکربندی تخصصی کلینیک')).toBeTruthy()

    // Accessible back button is present
    const backBtn = screen.getByRole('button', { name: /بازگشت به تنظیمات/i })
    expect(backBtn).toBeTruthy()

    // Tapping back closes subview and returns to main view
    fireEvent.click(backBtn)
    await waitFor(() => {
      expect(screen.queryByTestId('ios27-settings-fullscreen-subview')).toBeNull()
    })
  })
})
