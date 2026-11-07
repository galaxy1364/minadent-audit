// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import React from 'react'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'owner@minadent.ir' },
    profile: { id: 'usr-1', role: 'owner', full_name: 'دکتر مهدی امیری' },
    role: 'owner',
    signOut: vi.fn(),
  }),
}))

vi.mock('../lib/tenantSession', () => ({
  getActivePrincipal: vi.fn().mockReturnValue({ id: 'usr-1', clinic_id: 'clinic-1', role: 'owner' }),
}))

vi.mock('../lib/billingPatientDirectory', () => ({
  fetchBillingPatientDirectory: vi.fn().mockResolvedValue({
    patients: [
      {
        id: 'patient-101',
        first_name: 'علی',
        last_name: 'مرادی',
        phone: '09123456789',
        national_id: '0012847591',
        file_number: 1048,
        medical_conditions: 'دیابت کنترل شده، حساسیت به پنی‌سیلین',
        is_active: true,
      },
    ],
    costs: [],
  }),
  projectedPatientBalances: vi.fn().mockReturnValue(new Map()),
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
}))

vi.mock('../lib/api', () => ({
  fetchPayments: vi.fn().mockResolvedValue([]),
  createPayment: vi.fn().mockResolvedValue({ id: 'p-1' }),
  updatePayment: vi.fn().mockResolvedValue({ id: 'p-1' }),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  createCheque: vi.fn().mockResolvedValue({ id: 'ch-1' }),
  updateCheque: vi.fn().mockResolvedValue({ id: 'ch-1' }),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  createPaymentPlan: vi.fn().mockResolvedValue({ id: 'plan-1' }),
  updatePaymentPlan: vi.fn().mockResolvedValue({ id: 'plan-1' }),
  updateInstallment: vi.fn().mockResolvedValue({ id: 'inst-1' }),
  fetchPatients: vi.fn().mockResolvedValue([
    {
      id: 'patient-101',
      first_name: 'علی',
      last_name: 'مرادی',
      phone: '09123456789',
      national_id: '0012847591',
      file_number: 1048,
      medical_conditions: 'دیابت کنترل شده، حساسیت به پنی‌سیلین',
      is_active: true,
    },
  ]),
  fetchPatient: vi.fn().mockResolvedValue({
    id: 'patient-101',
    first_name: 'علی',
    last_name: 'مرادی',
    phone: '09123456789',
    national_id: '0012847591',
    file_number: 1048,
    medical_conditions: 'دیابت کنترل شده، حساسیت به پنی‌سیلین',
    is_active: true,
  }),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  createExpense: vi.fn().mockResolvedValue({ id: 'e-1' }),
  updateExpense: vi.fn().mockResolvedValue({ id: 'e-1' }),
  deactivateExpense: vi.fn().mockResolvedValue(true),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  createTreatment: vi.fn().mockResolvedValue({ id: 'tr-1' }),
  updateTreatment: vi.fn().mockResolvedValue({ id: 'tr-1' }),
  fetchProcedures: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchDoctors: vi.fn().mockResolvedValue([{ id: 'doc-1', name: 'دکتر مهدی امیری' }]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchLabs: vi.fn().mockResolvedValue([]),
  fetchToothRecords: vi.fn().mockResolvedValue([]),
  fetchInstallments: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchPatientPolicies: vi.fn().mockResolvedValue([]),
  fetchInsuranceClaims: vi.fn().mockResolvedValue([]),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  updateInventoryItem: vi.fn().mockResolvedValue({ id: 'inv-1' }),
  fetchSmsTemplates: vi.fn().mockResolvedValue([]),
  createSmsTemplate: vi.fn().mockResolvedValue({ id: 'tmpl-1' }),
  updateSmsTemplate: vi.fn().mockResolvedValue({ id: 'tmpl-1' }),
  deactivateSmsTemplate: vi.fn().mockResolvedValue(true),
  fetchCashRegisterSessions: vi.fn().mockResolvedValue([]),
  fetchFinancialPatientCosts: vi.fn().mockResolvedValue([]),
  fetchTimeline: vi.fn().mockResolvedValue([]),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPrescriptions: vi.fn().mockResolvedValue([]),
  fetchRadiologyImages: vi.fn().mockResolvedValue([]),
  fetchTreatmentPhases: vi.fn().mockResolvedValue([]),
  fetchConsentForms: vi.fn().mockResolvedValue([]),
  fetchPerioExams: vi.fn().mockResolvedValue([]),
  fetchOrthoCases: vi.fn().mockResolvedValue([]),
  fetchOrthoExams: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue(null),
}))

vi.mock('../lib/supabase', () => ({
  supabase: {
    channel: vi.fn().mockReturnValue({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
      unsubscribe: vi.fn().mockReturnThis(),
    }),
    removeChannel: vi.fn(),
  },
}))

import Billing from '../pages/Billing'
import SMS from '../pages/SMS'
import Treatments from '../pages/Treatments'
import PatientDetail from '../pages/PatientDetail'

describe('Phase 25 Contract — Dentify Pro Deep Integration Across Modules', () => {
  it('Billing module integrates POS card reader and official invoice Dentify Pro buttons', async () => {
    render(
      <MemoryRouter>
        <Billing />
      </MemoryRouter>
    )

    const posBtn = await screen.findByTestId('dentify-pos-button')
    const invoiceBtn = await screen.findByTestId('dentify-invoice-button')

    expect(posBtn).toBeTruthy()
    expect(invoiceBtn).toBeTruthy()

    // Clicking POS button triggers Dentify Pro POS payment modal
    fireEvent.click(posBtn)
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByText(/ثبت پرداخت بیمار \(کارتخوان POS \/ نقد\)/)).toBeTruthy()
  })

  it('SMS module integrates clinic campaigns and Kavenegar gateway settings buttons', async () => {
    render(
      <MemoryRouter>
        <SMS />
      </MemoryRouter>
    )

    const campaignsBtn = await screen.findByTestId('dentify-campaigns-button')
    const smsSettingsBtn = await screen.findByTestId('dentify-sms-settings-button')

    expect(campaignsBtn).toBeTruthy()
    expect(smsSettingsBtn).toBeTruthy()

    // Clicking campaigns button triggers Dentify Pro Campaigns modal
    fireEvent.click(campaignsBtn)
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByText(/تبلیغات و کمپین‌های کلینیک/)).toBeTruthy()
  })

  it('Treatments module integrates Palmer Dental Chart 4-quadrant button', async () => {
    render(
      <MemoryRouter>
        <Treatments />
      </MemoryRouter>
    )

    const palmerBtn = await screen.findByTestId('dentify-palmer-button')
    expect(palmerBtn).toBeTruthy()

    // Clicking palmer button triggers Palmer Chart modal
    fireEvent.click(palmerBtn)
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByText(/چارت دندانی پالمر/)).toBeTruthy()
  })

  it('PatientDetail module integrates 4 Action Pills and Live Clinical Timeline matching Dentify Pro photo 3', async () => {
    render(
      <MemoryRouter initialEntries={['/patients/patient-101']}>
        <Routes>
          <Route path="/patients/:id" element={<PatientDetail />} />
        </Routes>
      </MemoryRouter>
    )

    const actionPills = await screen.findByTestId('dentify-action-pills')
    const liveTimeline = await screen.findByTestId('dentify-live-timeline')

    expect(actionPills).toBeTruthy()
    expect(liveTimeline).toBeTruthy()
    expect(screen.getByText(/چک و اقساط/)).toBeTruthy()
    expect(screen.getByText(/نسخه \(Rx\)/)).toBeTruthy()
    expect(screen.getByText(/چارت پالمر/)).toBeTruthy()
    expect(screen.getAllByText(/فاکتور/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/خط روند بالینی/)).toBeTruthy()
  })
})
