// artifacts/minadent/src/lib/phase59WaitingRoomAndArchiveContract.test.tsx
// Contract test suite for Phase 59: Waiting Room Display & Archive Excellence (WAIT & ARCH)

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import WaitingRoomDisplay from '../pages/WaitingRoomDisplay'
import Archive from '../pages/Archive'

vi.mock('../lib/waitingRoomData', () => ({
  fetchWaitingRoomData: vi.fn().mockResolvedValue({
    appointments: [
      {
        id: 'appt-1',
        date: '2026-11-09',
        status: 'arrived',
        doctor_id: 'doc-1',
        unit_id: 'u-1',
        start_time: '10:00',
        check_in_time: '10:05',
        patient: { first_name: 'رضا', last_name: 'صادقی' },
      },
      {
        id: 'appt-2',
        date: '2026-11-09',
        status: 'in_chair',
        doctor_id: 'doc-1',
        unit_id: 'u-2',
        start_time: '10:15',
        chair_entry_time: '10:20',
        patient: { first_name: 'مریم', last_name: 'کاظمی' },
      },
    ],
    doctors: [
      { id: 'doc-1', name: 'احمدی', specialty: 'جراح و دندانپزشک' },
    ],
    units: [
      { id: 'u-1', name: 'یونیت ۱', number: 1, is_active: true },
      { id: 'u-2', name: 'یونیت ۲', number: 2, is_active: true },
    ],
  }),
}))

vi.mock('../lib/clinicDate', () => ({
  useClinicDate: () => '2026-11-09',
}))

vi.mock('../lib/api', () => ({
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'p-arch-1',
      clinic_id: 'clinic-1',
      first_name: 'کامبیز',
      last_name: 'دیرباز',
      phone: '09120000001',
      is_active: false,
      created_at: '2026-05-10T10:00:00Z',
    },
  ]),
  fetchStaff: vi.fn().mockResolvedValue([
    {
      id: 's-arch-1',
      clinic_id: 'clinic-1',
      full_name: 'سعید آقاخانی',
      phone: '09120000002',
      is_active: false,
    },
  ]),
  fetchInsuranceCompanies: vi.fn().mockResolvedValue([
    { id: 'ins-arch-1', name: 'بیمه ایران قدیم', is_active: false },
  ]),
  fetchImplantCases: vi.fn().mockResolvedValue([
    { id: 'imp-arch-1', brand: 'DIO', is_active: false },
  ]),
  fetchLabs: vi.fn().mockResolvedValue([
    { id: 'lab-arch-1', name: 'لابراتوار دندان البرز', is_active: false },
  ]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchUnits: vi.fn().mockResolvedValue([]),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchTreatmentPackages: vi.fn().mockResolvedValue([]),
  fetchSmsTemplates: vi.fn().mockResolvedValue([]),
  updatePatient: vi.fn().mockResolvedValue({}),
  updateStaff: vi.fn().mockResolvedValue({}),
  updateInsuranceCompany: vi.fn().mockResolvedValue({}),
  updateImplantCase: vi.fn().mockResolvedValue({}),
  updateLab: vi.fn().mockResolvedValue({}),
  updateDoctor: vi.fn().mockResolvedValue({}),
  updateUnit: vi.fn().mockResolvedValue({}),
  updateProcedure: vi.fn().mockResolvedValue({}),
  updateInventoryItem: vi.fn().mockResolvedValue({}),
  updateTreatmentPackage: vi.fn().mockResolvedValue({}),
  updateSmsTemplate: vi.fn().mockResolvedValue({}),
}))

describe('Phase 59: Waiting Room Display & Archive Excellence (WAIT & ARCH)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders WaitingRoomDisplay with Dentify Pro Header, Clock, Quick Stats and Sections', async () => {
    render(
      <MemoryRouter>
        <WaitingRoomDisplay />
      </MemoryRouter>
    )

    // Container
    const display = await screen.findByTestId('waiting-room-display')
    expect(display).toBeDefined()

    // Header
    const header = await screen.findByTestId('waiting-room-header')
    expect(header).toBeDefined()
    expect(within(header).getByText('کلینیک تخصصی دندانپزشکی مینا')).toBeDefined()
    expect(within(header).getByText('سالن انتظار')).toBeDefined()

    // Clock
    const clock = await screen.findByTestId('waiting-room-clock')
    expect(clock).toBeDefined()

    // 4 Quick Stats Capsules
    const stats = await screen.findByTestId('waiting-room-quick-stats')
    expect(stats).toBeDefined()
    expect(within(stats).getByText('کل مراجعین امروز')).toBeDefined()
    expect(within(stats).getByText('در صف انتظار')).toBeDefined()
    expect(within(stats).getByText('روی یونیت درمان')).toBeDefined()
    expect(within(stats).getByText('یونیت‌های فعال')).toBeDefined()

    // Queue & Units Sections
    const queueSec = await screen.findByTestId('waiting-room-queue-section')
    expect(queueSec).toBeDefined()
    expect(within(queueSec).getByText('صف حاضرین در سالن انتظار')).toBeDefined()

    const unitsSec = await screen.findByTestId('waiting-room-units-section')
    expect(unitsSec).toBeDefined()
    expect(within(unitsSec).getByText('وضعیت یونیت‌های کلینیک')).toBeDefined()

    // Marquee Ticker
    const ticker = await screen.findByTestId('waiting-room-ticker')
    expect(ticker).toBeDefined()
    expect(within(ticker).getByText('پیام سلامت')).toBeDefined()
  })

  it('toggles privacy mode and triggers active patient call alert in WaitingRoomDisplay', async () => {
    render(
      <MemoryRouter>
        <WaitingRoomDisplay />
      </MemoryRouter>
    )

    // Privacy button exists and is clickable
    const privacyBtn = await screen.findByTestId('waiting-room-privacy-btn')
    expect(privacyBtn).toBeDefined()
    fireEvent.click(privacyBtn)

    // Audio button exists and is clickable
    const audioBtn = await screen.findByTestId('waiting-room-audio-btn')
    expect(audioBtn).toBeDefined()
    fireEvent.click(audioBtn)

    // Test call button triggers active call banner
    const testCallBtn = await screen.findByTestId('waiting-room-test-call-btn')
    expect(testCallBtn).toBeDefined()
    fireEvent.click(testCallBtn)

    // Active call hero banner appears
    const activeCall = await screen.findByTestId('waiting-room-active-call')
    expect(activeCall).toBeDefined()
    expect(within(activeCall).getByText(/فراخوان بیمار به یونیت درمان/)).toBeDefined()

    // Dismiss active call
    const dismissBtn = await screen.findByTestId('waiting-room-dismiss-call-btn')
    expect(dismissBtn).toBeDefined()
    fireEvent.click(dismissBtn)

    await waitFor(() => {
      expect(screen.queryByTestId('waiting-room-active-call')).toBeNull()
    })
  })

  it('renders Archive with Dentify Pro Ultra-Compact Header, 4 Pastel Capsules and Tab navigation', async () => {
    render(
      <MemoryRouter>
        <Archive />
      </MemoryRouter>
    )

    // Floot Archive Hero
    const hero = await screen.findByTestId('floot-archive-hero')
    expect(hero).toBeDefined()
    expect(within(hero).getByText('بایگانی و بازیابی سوابق غیرفعال کلینیک')).toBeDefined()
    expect(within(hero).getByText(/Soft Delete/)).toBeDefined()

    // 4 Tinted Pastel Metric Capsules
    const stats = await screen.findByTestId('archive-quick-stats')
    expect(stats).toBeDefined()
    expect(within(stats).getByText('کل رکوردهای بایگانی')).toBeDefined()
    expect(within(stats).getByText('پرونده‌های بیمار')).toBeDefined()
    expect(within(stats).getByText('پرسنل و لابراتوار')).toBeDefined()
    expect(within(stats).getByText('ایمپلنت، بیمه و تنظیمات')).toBeDefined()

    // Pills & Subheader
    const pills = await screen.findByTestId('floot-archive-pills')
    expect(pills).toBeDefined()

    const sectionHeader = await screen.findByTestId('floot-archive-section-header')
    expect(sectionHeader).toBeDefined()
    expect(within(sectionHeader).getByText('سوابق بیماران غیرفعال')).toBeDefined()

    // Patient card in grid
    const cards = await screen.findAllByTestId('floot-archive-card')
    expect(cards.length).toBeGreaterThanOrEqual(1)
    expect(within(cards[0]).getByText('کامبیز دیرباز')).toBeDefined()
  })
})
