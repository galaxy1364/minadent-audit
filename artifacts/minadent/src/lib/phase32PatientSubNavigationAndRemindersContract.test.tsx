// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MobilePatientsDemo } from '../components/MobilePatientsDemo'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
} from './appVersion'

afterEach(() => {
  cleanup()
})

describe('Phase 32 Contract — Patient Direct Navigation Rows & Smart Reminders & Floating Action', () => {
  it('verifies app version 3.8.37+ and audit release ID MD-AUDIT-20261106-29+', () => {
    expect(APP_VERSION >= '3.8.37').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-29').toBe(true)
    expect(
      AUDIT_EXTENDED_LOOP_PHASES.includes('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-32')
    ).toBe(true)
  })

  it('renders MobilePatientsDemo patient card with 3 direct navigation rows matching Photo 7', () => {
    const mockPatient = {
      id: 'patient-test-1',
      file_number: '1',
      first_name: 'مصطفی',
      last_name: 'حسنوند',
      phone: '09191145612',
      national_id: '8980816452',
      is_active: true,
      created_at: '2026-10-01',
    }

    render(
      <MemoryRouter>
        <MobilePatientsDemo
          patients={[mockPatient as any]}
          patientFinances={new Map()}
          patientChequesMap={new Map()}
          patientPlansMap={new Map()}
          patientImplantsMap={new Map()}
          patientLabOrdersMap={new Map()}
          cheques={[]}
          installments={[]}
          paymentPlans={[]}
          labOrders={[]}
          treatments={[]}
          payments={[]}
          onOpenCreate={vi.fn()}
          onOpenEdit={vi.fn()}
          onDeactivate={vi.fn()}
        />
      </MemoryRouter>
    )

    // Patient card header
    expect(screen.getByText(/مصطفی حسنوند/)).toBeDefined()
    expect(screen.getByText(/شماره پرونده: ۱/)).toBeDefined()

    // 3 Direct Navigation rows matching Image 7
    const treatmentsLink = screen.getByTestId('patient-card-treatments-link-patient-test-1')
    expect(treatmentsLink).toBeDefined()
    expect(screen.getAllByText('درمان‌های بیمار').length).toBeGreaterThan(0)

    const financeLink = screen.getByTestId('patient-card-finance-link-patient-test-1')
    expect(financeLink).toBeDefined()
    expect(screen.getAllByText('امور مالی بیمار').length).toBeGreaterThan(0)

    const implantsLink = screen.getByTestId('patient-card-implants-link-patient-test-1')
    expect(implantsLink).toBeDefined()
    expect(screen.getAllByText('روند ایمپلنت').length).toBeGreaterThan(0)
  })
})
