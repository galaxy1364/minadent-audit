// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MobilePatientsDemo } from './MobilePatientsDemo'
import type { Patient, Treatment } from '../types'
import * as chequeSummary from '../lib/chequeSummary'

afterEach(cleanup)

const makePatient = (overrides: Partial<Patient> & { id: string; first_name: string; last_name: string }): Patient => ({
  clinic_id: 'clinic-1',
  national_id: '0012345678',
  phone: '09121234567',
  phone2: null,
  email: null,
  birth_date: null,
  gender: 'male',
  blood_type: null,
  address: null,
  city: null,
  province: null,
  postal_code: null,
  medical_history: null,
  allergies: null,
  medications: null,
  medical_conditions: null,
  insurance_info: null,
  insurance_number: null,
  notes: null,
  vip_level: 0,
  file_number: '1001',
  file_number_manual: false,
  is_active: true,
  primary_doctor_id: null,
  tags: [],
  avatar_url: null,
  credit_limit: null,
  referral_source: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  sync_version: 1,
  ...overrides,
  file_number_assigned_at: overrides.file_number_assigned_at ?? null,
})

describe('MobilePatientsDemo — Unified Patient Hub Workflow', () => {
  const pWithTreatment = makePatient({ id: 'p-1', first_name: 'سارا', last_name: 'احمدی', file_number: '1001' })
  const pWithoutFollowUp = makePatient({ id: 'p-2', first_name: 'رضا', last_name: 'رضایی', file_number: '1002' })

  const sampleTreatments: Treatment[] = [
    {
      id: 't-1',
      encounter_id: 'enc-1',
      clinic_id: 'clinic-1',
      patient_id: 'p-1',
      doctor_id: 'd-1',
      tooth_number: '18',
      tooth_surface: null,
      procedure_code: 'S-10',
      procedure_name: 'جراحی دندان عقل',
      description: null,
      quantity: 1,
      unit_price: 5_000_000,
      discount: 0,
      total_price: 5_000_000,
      lab_id: null,
      lab_cost: null,
      status: 'completed',
      notes: null,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
      sync_version: 1,
      procedure_category: null,
      doctor_share: 0,
      doctor_share_calculated: false,
      insurance_share: 0,
      patient_share: 5_000_000,
    },
  ]

  const renderHub = (
    onOpenEdit = vi.fn(),
    onDeactivate = vi.fn(),
    onOpenCreate = vi.fn(),
    patientRows = [pWithTreatment, pWithoutFollowUp]
  ) =>
    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={patientRows}
          patientFinances={
            new Map([
              ['p-1', { balance: 1_000_000, paid: 4_000_000, totalCost: 5_000_000 }],
              ['p-2', { balance: 0, paid: 0, totalCost: 0 }],
            ])
          }
          patientChequesMap={new Map()}
          patientPlansMap={new Map()}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={[]}
          installments={[]}
          paymentPlans={[]}
          labOrders={[]}
          treatments={sampleTreatments}
          payments={[]}
          onOpenCreate={onOpenCreate}
          onOpenEdit={onOpenEdit}
          onDeactivate={onDeactivate}
        />
      </MemoryRouter>
    )

  it('does not allocate a full financial summary for every empty historical patient', () => {
    const summary = vi.spyOn(chequeSummary, 'summariseCheques')
    try {
      const patients = [
        pWithTreatment,
        ...Array.from({ length: 999 }, (_, i) =>
          makePatient({ id: `empty-${i}`, first_name: 'آزمون', last_name: String(i) })
        ),
      ]
      renderHub(undefined, undefined, undefined, patients)
      expect(screen.getByRole('button', { name: /پرونده بیماران/ })).toBeTruthy()
      expect(summary.mock.calls.length).toBeLessThan(10)
    } finally {
      summary.mockRestore()
    }
  })

  it('wires onOpenEdit on recent patient cards so staff can edit patient records directly', () => {
    const onOpenEdit = vi.fn()
    renderHub(onOpenEdit)

    const editButtons = screen.getAllByRole('button', { name: 'ویرایش پرونده بیمار' })
    expect(editButtons.length).toBe(2)

    fireEvent.click(editButtons[0])
    expect(onOpenEdit).toHaveBeenCalledTimes(1)
    expect(onOpenEdit).toHaveBeenCalledWith(pWithTreatment)
  })

  it('wires both onOpenEdit and onDeactivate inside the fullscreen directory drilldown', () => {
    const onOpenEdit = vi.fn()
    const onDeactivate = vi.fn()
    renderHub(onOpenEdit, onDeactivate)

    const directoryCard = screen.getByRole('button', { name: /پرونده بیماران/i })
    fireEvent.click(directoryCard)

    const deactivateButtons = screen.getAllByRole('button', { name: 'غیرفعال کردن پرونده بیمار' })
    expect(deactivateButtons.length).toBe(2)

    fireEvent.click(deactivateButtons[1])
    expect(onDeactivate).toHaveBeenCalledTimes(1)
    expect(onDeactivate).toHaveBeenCalledWith(pWithoutFollowUp)
  })

  it('filters patients in the recall drilldown to only those with active clinical follow-up items', () => {
    renderHub()

    const recallCard = screen.getByRole('button', { name: /پیگیری و ریکال/i })
    fireEvent.click(recallCard)

    // Heading for recall view appears
    expect(screen.getByText('پیگیری‌های پس از درمان')).toBeDefined()

    // pWithTreatment ('سارا احمدی') appears in the recall drilldown, whereas pWithoutFollowUp ('رضا رضایی') does not
    expect(screen.getByRole('button', { name: /جزئیات مالی و درمانی سارا احمدی/i })).toBeDefined()
    expect(screen.queryByRole('button', { name: /جزئیات مالی و درمانی رضا رضایی/i })).toBeNull()
  })
})
