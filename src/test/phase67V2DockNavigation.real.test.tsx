import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import V2App from '../v2/V2App'
import { V2_ONBOARDING_STORAGE_KEY } from '../v2/components/V2Onboarding'

vi.mock('../lib/api', () => ({
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([]),
  fetchStaff: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
}))

vi.mock('../lib/sync', () => ({
  subscribeSync: vi.fn(() => () => {}),
}))

describe('Phase 67 — Bottom dock always escapes open sub-modules without pressing Back', () => {
  beforeEach(() => {
    window.localStorage.setItem(V2_ONBOARDING_STORAGE_KEY, '1')
  })

  it('switches directly from lab/implants sub-module to home, patients, appointments, and billing via bottom dock', async () => {
    render(<V2App />)

    await waitFor(() => {
      expect(screen.getByTestId('v2-dashboard-view')).toBeTruthy()
    })

    // Open sub-module from dashboard urgent action
    fireEvent.click(screen.getByRole('button', { name: 'ثبت آزمایشگاه' }))
    await waitFor(() => {
      expect(screen.getByTestId('v2-lab-implants-view')).toBeTruthy()
    })

    // Tap "پیشخوان" on bottom dock — MUST immediately escape lab sub-module without clicking Back
    fireEvent.click(screen.getByRole('button', { name: 'پیشخوان' }))
    await waitFor(() => {
      expect(screen.getByTestId('v2-dashboard-view')).toBeTruthy()
    })

    // Open "مراحل ایمپلنت", then jump straight to "بیماران" via bottom dock
    fireEvent.click(screen.getByRole('button', { name: 'مراحل ایمپلنت' }))
    await waitFor(() => {
      expect(screen.getByTestId('v2-lab-implants-view')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: 'بیماران' }))
    await waitFor(() => {
      expect(screen.queryByTestId('v2-lab-implants-view')).toBeNull()
    })

    // Open "بخش‌ها" -> "انبار", then jump straight to "مالی" via bottom dock
    fireEvent.click(screen.getByRole('button', { name: 'بخش‌ها' }))
    await waitFor(() => {
      expect(screen.getByTestId('v2-modules-hub')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: /انبار/ }))
    await waitFor(() => {
      expect(screen.queryByTestId('v2-modules-hub')).toBeNull()
    })
    fireEvent.click(screen.getByRole('button', { name: 'مالی' }))
    await waitFor(() => {
      expect(screen.queryByTestId('v2-dashboard-view')).toBeNull()
      expect(screen.queryByTestId('v2-modules-hub')).toBeNull()
    })
  })
})
