import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2BillingView } from '../v2/components/V2BillingView'
import { V2PatientProfile } from '../v2/components/V2PatientProfile'
import type { Patient, Payment, Treatment } from '../types'

const patient: Patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'سارا',
  last_name: 'کریمی',
  phone: '09121112233',
  file_number: '1001',
  allergies: 'پنی‌سیلین',
  medical_history: 'فشار خون بالا',
  anticoagulant_use: true,
  is_active: true,
  created_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-01-01T10:00:00Z',
} as Patient

const treatment = {
  id: 't1',
  clinic_id: 'c1',
  patient_id: 'p1',
  procedure_name: 'ایمپلنت',
  total_price: 10000000,
  status: 'completed',
  created_at: '2026-12-01T10:00:00Z',
  completed_at: '2026-12-01T10:00:00Z',
} as unknown as Treatment

const payment: Payment = {
  id: 'pay1',
  clinic_id: 'c1',
  patient_id: 'p1',
  amount: 4000000,
  payment_method: 'card',
  payment_date: '2026-12-05',
  status: 'completed',
  created_at: '2026-12-05T10:00:00Z',
} as Payment

describe('Phase 43 — Digital payment receipt SMS/print & medical/allergy safety banner', () => {
  it('opens digital receipt sheet with remaining balance and SMS/print actions on payment tap', () => {
    render(
      <V2BillingView
        patients={[patient]}
        payments={[payment]}
        treatments={[treatment]}
        implantCases={[]}
        cheques={[]}
        outstanding={6000000}
        onReload={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByText('سارا کریمی'))
    expect(screen.getByText('رسید پرداخت')).toBeTruthy()
    expect(screen.getByText('چاپ رسید')).toBeTruthy()
    const smsLink = screen.getByText('پیامک رسید').closest('a')
    expect(smsLink?.getAttribute('href')).toContain('sms:09121112233?body=')
    expect(decodeURIComponent(smsLink?.getAttribute('href') || '')).toContain('بدهکار')
  })

  it('displays prominent allergy, anticoagulant, and medical history alert on V2PatientProfile', () => {
    render(
      <V2PatientProfile
        patient={patient}
        treatments={[treatment]}
        payments={[payment]}
        cheques={[]}
        labOrders={[]}
        implantCases={[]}
        onBack={vi.fn()}
        onOpenLegacyRoute={vi.fn()}
      />
    )

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('پنی‌سیلین')
    expect(alert.textContent).toContain('ضدانعقاد')
    expect(alert.textContent).toContain('فشار خون بالا')
  })
})
