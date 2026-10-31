import { vi, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DoctorDashboard from './DoctorDashboard'

vi.mock('../lib/clinicDate', async (original) => ({
  ...(await original<typeof import('../lib/clinicDate')>()),
  useClinicDate: () => '2026-10-31',
}))
vi.mock('../lib/realtimeSync', () => ({ useDataRefresh: () => {} }))
vi.mock('../lib/api', () => ({
  fetchAppointments: async () => [],
  fetchTreatments: async () => [
    {
      id: 'done',
      doctor_id: 'doctor-a',
      total_price: 10_000_000,
      patient_share: 200_000,
      status: 'completed',
      created_at: '2026-10-31',
    },
    { id: 'planned', doctor_id: 'doctor-a', total_price: 9_000_000, status: 'planned', created_at: '2026-10-31' },
    {
      id: 'earlier-jalali-month',
      doctor_id: 'doctor-a',
      total_price: 7_000_000,
      status: 'completed',
      created_at: '2026-10-10',
    },
    {
      id: 'another-doctor',
      doctor_id: 'doctor-b',
      total_price: 8_000_000,
      status: 'completed',
      created_at: '2026-10-31',
    },
  ],
  fetchWaitingList: async () => [],
  fetchLabOrders: async () => [],
  fetchPatients: async () => [],
  updateAppointment: vi.fn(),
  updateWaitingEntry: vi.fn(),
}))

it('shows only this doctor’s completed full-price work inside the clinic Jalali month', async () => {
  render(
    <MemoryRouter>
      <DoctorDashboard doctorId="doctor-a" doctorName="پزشک آزمون" />
    </MemoryRouter>
  )
  const label = await screen.findByText(/کارکرد.*ماه/)
  await within(label.parentElement!).findByText('۱۰,۰۰۰,۰۰۰')
  expect(within(label.parentElement!).queryByText('۲۶,۰۰۰,۰۰۰')).toBeNull()
})
