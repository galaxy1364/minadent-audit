import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2BillingView } from '../v2/components/V2BillingView'
import { V2PatientsView } from '../v2/components/V2PatientsView'
import type { Patient, Treatment } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'مریم',
  last_name: 'حسینی',
  phone: '09127778899',
  allergies: 'پنی‌سیلین',
  anticoagulant_use: true,
  is_active: true,
} as unknown as Patient

const treatment = {
  id: 't1',
  clinic_id: 'c1',
  patient_id: 'p1',
  procedure_name: 'روکش',
  total_price: 7000000,
  status: 'completed',
  created_at: '2026-12-10T10:00:00Z',
} as unknown as Treatment

describe('Phase 46 — Debtor 1-tap SMS reminder & patient list risk badges', () => {
  it('shows 1-tap SMS debt reminder link in V2BillingView debtors tab', () => {
    render(
      <V2BillingView
        patients={[patient]}
        payments={[]}
        treatments={[treatment]}
        implantCases={[]}
        cheques={[]}
        outstanding={7000000}
        onReload={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: /بدهکاران/ }))
    const smsLink = screen.getByRole('link', { name: 'پیامک یادآوری بدهی' })
    expect(smsLink.getAttribute('href')).toContain('sms:09127778899?body=')
    expect(decodeURIComponent(smsLink.getAttribute('href') || '')).toContain('مانده حساب')
  })

  it('shows allergy and anticoagulant badges directly on V2PatientsView list row', () => {
    render(
      <V2PatientsView
        patients={[patient]}
        payments={[]}
        treatments={[treatment]}
        implantCases={[]}
        onSelectPatient={vi.fn()}
        onPatientCreated={vi.fn()}
      />
    )

    expect(screen.getByText('آلرژی')).toBeTruthy()
    expect(screen.getByText('ضدانعقاد')).toBeTruthy()
  })
})
