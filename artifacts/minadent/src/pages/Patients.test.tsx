import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Patient } from '../types'

const api = vi.hoisted(() => ({
  fetchPatients: vi.fn(),
  fetchDoctors: vi.fn(),
  fetchPayments: vi.fn(),
  fetchTreatments: vi.fn(),
  fetchImplantCases: vi.fn(),
  fetchCheques: vi.fn(),
  fetchPaymentPlans: vi.fn(),
  fetchLabOrders: vi.fn(),
  fetchAllInstallments: vi.fn(),
  createPatient: vi.fn(),
  updatePatient: vi.fn(),
  peekNextFileNumber: vi.fn(),
}))
const refresh = vi.hoisted(() => ({ run: (() => {}) as () => void | Promise<void> }))
vi.mock('../lib/api', () => api)
vi.mock('../lib/realtimeSync', () => ({
  useDataRefresh: (_tables: string[], callback: () => void | Promise<void>) => {
    refresh.run = callback
  },
}))
vi.mock('../components/ConfirmAction', () => ({
  useConfirmAction: () => ({ confirmAction: vi.fn(), ConfirmActionModal: () => null }),
}))
vi.mock('../lib/usePullToRefresh', () => ({
  usePullToRefresh: () => ({ handlers: {}, pullDistance: 0, isRefreshing: false }),
}))
vi.mock('../components/MobilePatientsDemo', async () => {
  const { useState } = await import('react')
  return {
    MobilePatientsDemo: ({ patients }: { patients: Patient[] }) => {
      const [search, setSearch] = useState('')
      return (
        <section>
          <input aria-label="Patient search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <output aria-label="Loaded patients">{patients.length}</output>
        </section>
      )
    },
  }
})
import Patients from './Patients'

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  for (const name of [
    'fetchDoctors',
    'fetchPayments',
    'fetchTreatments',
    'fetchImplantCases',
    'fetchCheques',
    'fetchPaymentPlans',
    'fetchLabOrders',
    'fetchAllInstallments',
  ] as const)
    api[name].mockResolvedValue([])
  api.fetchPatients.mockResolvedValue([])
})
afterEach(cleanup)

it('MD-PAT-REFRESH-001 preserves the active search while background data refreshes', async () => {
  render(<Patients />)
  const search = await screen.findByRole('textbox', { name: 'Patient search' })
  fireEvent.change(search, { target: { value: 'VOL-50000' } })
  let finish!: (rows: Patient[]) => void
  api.fetchPatients.mockImplementationOnce(
    () =>
      new Promise<Patient[]>((resolve) => {
        finish = resolve
      })
  )
  let pending: void | Promise<void>
  act(() => {
    pending = refresh.run()
  })
  expect(screen.getByRole('textbox', { name: 'Patient search' })).toBe(search)
  expect((search as HTMLInputElement).value).toBe('VOL-50000')
  await act(async () => {
    finish([{ id: 'new-patient' } as Patient])
    await pending
  })
  await waitFor(() => expect(screen.getByLabelText('Loaded patients').textContent).toBe('1'))
  expect(screen.getByRole('textbox', { name: 'Patient search' })).toBe(search)
  expect((search as HTMLInputElement).value).toBe('VOL-50000')
})
