import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2PatientProfile } from '../v2/components/V2PatientProfile'
import type { Patient, Treatment } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'حسین',
  last_name: 'اکبری',
  phone: '09128889900',
  is_active: true,
} as unknown as Patient

const treatment = {
  id: 't1',
  clinic_id: 'c1',
  patient_id: 'p1',
  procedure_name: 'عصب‌کشی',
  total_price: 5000000,
  status: 'completed',
  created_at: '2026-12-10T10:00:00Z',
} as unknown as Treatment

describe('Phase 47 — Inline patient payment sheet & balance SMS', () => {
  it('opens inline payment sheet prefilled with owed balance without leaving v2 profile', () => {
    const onOpenLegacyRoute = vi.fn()
    render(
      <V2PatientProfile
        patient={patient}
        treatments={[treatment]}
        payments={[]}
        cheques={[]}
        labOrders={[]}
        implantCases={[]}
        onBack={vi.fn()}
        onOpenLegacyRoute={onOpenLegacyRoute}
        onReload={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'دریافت وجه' }))
    expect(onOpenLegacyRoute).not.toHaveBeenCalled()
    expect(screen.getByText('دریافت وجه — حسین اکبری')).toBeTruthy()
    const amountInput = screen.getByLabelText(/مبلغ دریافتی/) as HTMLInputElement
    expect(amountInput.value).toBe('5000000')
  })

  it('provides 1-tap balance status SMS link on patient profile balance card', () => {
    render(
      <V2PatientProfile
        patient={patient}
        treatments={[treatment]}
        payments={[]}
        cheques={[]}
        labOrders={[]}
        implantCases={[]}
        onBack={vi.fn()}
        onOpenLegacyRoute={vi.fn()}
      />
    )

    const smsLink = screen.getByRole('link', { name: 'پیامک وضعیت حساب' })
    expect(smsLink.getAttribute('href')).toContain('sms:09128889900?body=')
    expect(decodeURIComponent(smsLink.getAttribute('href') || '')).toContain('بدهکار')
  })
})
