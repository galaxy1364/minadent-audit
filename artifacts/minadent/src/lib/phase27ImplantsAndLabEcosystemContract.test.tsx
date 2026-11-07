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
      medical_conditions: 'دیابت کنترل شده',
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
    medical_conditions: 'دیابت کنترل شده',
    allergies: 'پنی‌سیلین',
    is_active: true,
  }),
  fetchDoctors: vi.fn().mockResolvedValue([
    { id: 'doc-1', name: 'دکتر مهدی امیری', specialization: 'جراح فک و صورت و ایمپلنتولوژیست', medical_code: '۹۸۴۳۲' },
  ]),
  fetchTreatments: vi.fn().mockResolvedValue([]),
  updateTreatment: vi.fn().mockResolvedValue({ id: 't-1' }),
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchExpenses: vi.fn().mockResolvedValue([]),
  createExpense: vi.fn().mockResolvedValue({ id: 'exp-1' }),
  fetchPrescriptions: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  createImplantCase: vi.fn().mockResolvedValue({ id: 'imp-1' }),
  updateImplantCase: vi.fn().mockResolvedValue({ id: 'imp-1' }),
  createImplantComponent: vi.fn().mockResolvedValue({ id: 'comp-1' }),
  deactivateImplantComponent: vi.fn().mockResolvedValue(true),
  fetchInventoryItems: vi.fn().mockResolvedValue([]),
  fetchImplantCostItems: vi.fn().mockResolvedValue([]),
  createImplantCostItem: vi.fn().mockResolvedValue({ id: 'ci-1' }),
  updateImplantCostItem: vi.fn().mockResolvedValue({ id: 'ci-1' }),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  createLabOrder: vi.fn().mockResolvedValue({ id: 'lo-1' }),
  updateLabOrder: vi.fn().mockResolvedValue({ id: 'lo-1' }),
  fetchLabs: vi.fn().mockResolvedValue([
    { id: 'lab-1', name: 'لابراتوار تخصصی پارس پروتز', phone: '02188223344' },
  ]),
  createLab: vi.fn().mockResolvedValue({ id: 'lab-1' }),
  updateLab: vi.fn().mockResolvedValue({ id: 'lab-1' }),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  fetchManualReminders: vi.fn().mockResolvedValue([]),
  createManualReminder: vi.fn().mockResolvedValue({ id: 'rem-1' }),
  updateManualReminder: vi.fn().mockResolvedValue({ id: 'rem-1' }),
  fetchPersonalFinanceItems: vi.fn().mockResolvedValue([]),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import { DentifyProImplantProtocolModal } from '../components/DentifyProImplantProtocolModal'
import { DentifyProLabWorkOrderModal } from '../components/DentifyProLabWorkOrderModal'
import { DentifyProModulesHub } from '../components/DentifyProModulesHub'

describe('Phase 27 - Implants Protocol, Lab Work Order, FHIR Procedure & Ecosystem Verification', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('1. verifies app version bump to 3.8.32 and release ID MD-AUDIT-20261106-24', () => {
    expect(APP_VERSION >= '3.8.32').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-24').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-27')
  })

  it('2. verifies DentifyProImplantProtocolModal renders 5-stage osseointegration stepper, biomechanics, and FHIR export', () => {
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    render(
      <DentifyProImplantProtocolModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        toothCode="UR6"
        torque="۳۵"
        isq="۷۲"
        currentStage={3}
        onSuccess={handleSuccess}
      />
    )

    // Modal is present and accessible
    const modal = screen.getByTestId('dentify-pro-implant-modal')
    expect(modal).toBeTruthy()

    // 5-stage stepper headers
    expect(screen.getByText('کاشت فیکسچر')).toBeTruthy()
    expect(screen.getByText('هیلینگ کپ')).toBeTruthy()
    expect(screen.getByText('قالب‌گیری')).toBeTruthy()
    expect(screen.getByText('فریم و اباتمنت')).toBeTruthy()
    expect(screen.getByText('تحویل روکش')).toBeTruthy()

    // Biomechanical parameters
    expect(screen.getByText('Ø ۴.۰ mm')).toBeTruthy()
    expect(screen.getByText('۱۰ mm')).toBeTruthy()
    expect(screen.getByText('۳۵ N.cm')).toBeTruthy()
    expect(screen.getByText('۷۲ ISQ')).toBeTruthy()

    // Interactive step advance
    const step4Button = screen.getByText('فریم و اباتمنت')
    fireEvent.click(step4Button)

    // Passport print and FHIR export buttons
    const fhirButton = screen.getByTestId('implant-fhir-export-button')
    expect(fhirButton).toBeTruthy()

    const passportButton = screen.getByTestId('implant-passport-print-button')
    expect(passportButton).toBeTruthy()

    // Save and submit
    const saveButton = screen.getByTestId('implant-save-protocol-button')
    fireEvent.click(saveButton)
    expect(handleSuccess).toHaveBeenCalled()
    expect(handleClose).toHaveBeenCalled()
  })

  it('3. verifies DentifyProLabWorkOrderModal renders VITA shade selection, materials, barcode, and slip print', () => {
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    render(
      <DentifyProLabWorkOrderModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        toothCode="UR5"
        shade="A2"
        material="Zirconia Multi-Layer"
        onSuccess={handleSuccess}
      />
    )

    const modal = screen.getByTestId('dentify-pro-lab-modal')
    expect(modal).toBeTruthy()

    // Details check
    expect(screen.getByText('حواله رسمی سفارش کار لابراتوار پروتز')).toBeTruthy()
    expect(screen.getByText(/UR5/)).toBeTruthy()

    // VITA Shade picker options
    expect(screen.getByText('A1')).toBeTruthy()
    expect(screen.getByText('A2')).toBeTruthy()
    expect(screen.getByText('A3')).toBeTruthy()
    expect(screen.getByText('3M2')).toBeTruthy()
    expect(screen.getByText('BL1')).toBeTruthy()

    // Materials
    expect(screen.getByText('Zirconia Multi-Layer')).toBeTruthy()
    expect(screen.getByText('IPS e.max Press')).toBeTruthy()

    // Barcode and shelf
    expect(screen.getByText('LAB-2026-9814')).toBeTruthy()
    expect(screen.getByText('قفسه B-3')).toBeTruthy()

    // Print slip trigger
    const printButton = screen.getByTestId('lab-slip-print-button')
    expect(printButton).toBeTruthy()

    // Save order
    const saveButton = screen.getByTestId('lab-save-order-button')
    fireEvent.click(saveButton)
    expect(handleSuccess).toHaveBeenCalled()
    expect(handleClose).toHaveBeenCalled()
  })

  it('4. verifies DentifyProModulesHub triggers onOpenImplantProtocolModal and onOpenLabWorkOrderModal', () => {
    const onOpenImplant = vi.fn()
    const onOpenLab = vi.fn()

    render(
      <MemoryRouter>
        <DentifyProModulesHub
          onOpenImplantProtocolModal={onOpenImplant}
          onOpenLabWorkOrderModal={onOpenLab}
        />
      </MemoryRouter>
    )

    // Click implant module card
    const implantTitle = screen.getByText('کاشت ایمپلنت')
    const implantCard = implantTitle.closest('div[class*="rounded-3xl"]')
    expect(implantCard).toBeTruthy()
    fireEvent.click(implantCard!)
    expect(onOpenImplant).toHaveBeenCalledTimes(1)

    // Click lab module card
    const labTitle = screen.getByText('لابراتوار پروتز')
    const labCard = labTitle.closest('div[class*="rounded-3xl"]')
    expect(labCard).toBeTruthy()
    fireEvent.click(labCard!)
    expect(onOpenLab).toHaveBeenCalledTimes(1)
  })

  it('5. verifies Implants and Laboratory pages render Dentify Pro quick action triggers', async () => {
    const { default: ImplantsPage } = await import('../pages/Implants')
    const { unmount } = render(
      <MemoryRouter>
        <ImplantsPage />
      </MemoryRouter>
    )
    expect(await screen.findByTestId('dentify-implant-modal-button')).toBeTruthy()
    unmount()

    const { default: LaboratoryPage } = await import('../pages/Laboratory')
    render(
      <MemoryRouter>
        <LaboratoryPage />
      </MemoryRouter>
    )
    expect(await screen.findByTestId('dentify-lab-modal-button')).toBeTruthy()
  })

  it('6. verifies Reminders page renders SMS balance, settings, and campaigns triggers matching Photo 6', async () => {
    const { default: RemindersPage } = await import('../pages/Reminders')
    render(
      <MemoryRouter>
        <RemindersPage />
      </MemoryRouter>
    )
    expect(screen.getByTestId('reminders-sms-settings-button')).toBeTruthy()
    expect(screen.getByTestId('reminders-campaigns-button')).toBeTruthy()
    expect(screen.getByText('۲,۸۵۰')).toBeTruthy()
  })
})
