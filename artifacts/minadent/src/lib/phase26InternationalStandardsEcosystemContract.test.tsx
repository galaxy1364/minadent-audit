// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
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
      allergies: 'پنی‌سیلین',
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
    allergies: 'پنی‌سیلین',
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
  fetchPrescriptions: vi.fn().mockResolvedValue([
    {
      id: 'rx-101',
      patient_id: 'patient-101',
      doctor_id: 'doc-1',
      status: 'active',
      medications: {
        items: [
          { name: 'آموکسی‌سیلین', dose: '۵۰۰mg', frequency: 'هر ۸ ساعت' },
          { name: 'ایبوپروفن', dose: '۴۰۰mg', frequency: 'هر ۸ ساعت در صورت درد' },
        ],
      },
      electronic_tracking_code: 'TMN-998877',
      insurance_system: 'tamin',
      created_at: new Date().toISOString(),
    },
  ]),
  createPrescription: vi.fn().mockResolvedValue({ id: 'rx-new' }),
  updatePrescription: vi.fn().mockResolvedValue({ id: 'rx-new' }),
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

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import { DentifyProPrescriptionModal } from '../components/DentifyProPrescriptionModal'
import { DentifyProModulesHub } from '../components/DentifyProModulesHub'
import { exportPrescriptionToFhirCollection } from './electronicPrescription'
import Prescriptions from '../pages/Prescriptions'

afterEach(cleanup)

describe('Phase 26 Contract — International Engineering & Intelligent Health Standards', () => {
  it('1. verifies version bump to 3.8.31, release ID MD-AUDIT-20261106-23, and Loop 26', () => {
    expect(APP_VERSION).toBe('3.8.31')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-23')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-26')
    expect(RELEASE_NOTES).toContain('۳.۸.۳۱')
    expect(RELEASE_NOTES).toContain('MD-AUDIT-20261106-23')
  })

  it('2. verifies DentifyProPrescriptionModal renders patient info, allergy warning, and fast presets', () => {
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    render(
      <DentifyProPrescriptionModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        allergies="حساسیت به پنی‌سیلین"
        doctorName="دکتر مهدی امیری"
        doctorMedicalCode="۱۲۸۴۷"
        onSuccess={handleSuccess}
      />
    )

    // Header & Modal Title
    expect(screen.getByText(/نسخه رسمی و فارماکوپه بالینی/)).toBeTruthy()
    expect(screen.getByText(/دکتر مهدی امیری/)).toBeTruthy()
    expect(screen.getByText(/علی مرادی/)).toBeTruthy()

    // Allergy Alert Banner
    expect(screen.getByText(/هشدار ایمنی دارویی/)).toBeTruthy()
    expect(screen.getByText(/حساسیت به پنی‌سیلین/)).toBeTruthy()

    // Preset buttons
    expect(screen.getByText(/پک کاشت ایمپلنت و جراحی/)).toBeTruthy()
    expect(screen.getByText(/پک بدون پنی‌سیلین/)).toBeTruthy()

    // Action button
    const submitBtn = screen.getByText(/ثبت نهایی و صدور نسخه الکترونیک/)
    expect(submitBtn).toBeTruthy()
  })

  it('3. verifies FHIR R4 interoperability bundle generation with MedicationRequest resource', () => {
    const rx: any = {
      id: 'rx-test-01',
      patient_id: 'pat-1',
      doctor_id: 'doc-1',
      medications: {
        items: [
          { name: 'آموکسی‌سیلین', dose: '۵۰۰mg', frequency: 'هر ۸ ساعت' },
        ],
      },
      status: 'active',
      created_at: new Date().toISOString(),
    }
    const pat: any = {
      id: 'pat-1',
      first_name: 'علی',
      last_name: 'مرادی',
      national_id: '0012847591',
      birth_date: '1985-01-01',
      gender: 'male',
    }
    const doc: any = {
      id: 'doc-1',
      name: 'دکتر مهدی امیری',
    }

    const bundle = exportPrescriptionToFhirCollection(rx, pat, doc)
    expect(bundle.resourceType).toBe('Bundle')
    expect(bundle.type).toBe('collection')
    expect(bundle.entry.length).toBeGreaterThanOrEqual(1)
    expect(bundle.entry[0].resource.resourceType).toBe('MedicationRequest')
    expect(bundle.entry[0].resource.medicationCodeableConcept.text).toContain('آموکسی‌سیلین')
  })

  it('4. verifies Prescriptions module integrates Floot card, Dentify quick button, and FHIR export', async () => {
    render(
      <MemoryRouter initialEntries={['/prescriptions']}>
        <Routes>
          <Route path="/prescriptions" element={<Prescriptions />} />
        </Routes>
      </MemoryRouter>
    )

    // Quick Button in Header
    const dentifyRxBtn = await screen.findByTestId('dentify-rx-modal-button')
    expect(dentifyRxBtn).toBeTruthy()

    // Card with Floot testid
    const cards = await screen.findAllByTestId('floot-prescription-card')
    expect(cards.length).toBeGreaterThanOrEqual(1)

    // FHIR R4 Export Button on Card
    const fhirButtons = await screen.findAllByTestId('export-fhir-button')
    expect(fhirButtons.length).toBeGreaterThanOrEqual(1)
  })

  it('5. verifies DentifyProModulesHub supports 1-click launch of clinical prescriptions', () => {
    const handleOpenRx = vi.fn()
    render(
      <MemoryRouter>
        <DentifyProModulesHub onOpenPrescriptionModal={handleOpenRx} />
      </MemoryRouter>
    )

    const rxModule = screen.getByText(/نسخه و فارماکوپه بالینی/)
    expect(rxModule).toBeTruthy()

    fireEvent.click(rxModule)
    expect(handleOpenRx).toHaveBeenCalledTimes(1)
  })
})
