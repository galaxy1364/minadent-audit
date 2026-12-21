import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2TreatmentsView } from '../v2/components/V2TreatmentsView'
import type { Doctor, Patient, Treatment } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'رضا',
  last_name: 'محمدی',
  phone: '09125556677',
  is_active: true,
} as unknown as Patient

const doctor = {
  id: 'd1',
  name: 'دکتر مهدی امیری',
} as unknown as Doctor

const rctTreatment = {
  id: 't1',
  clinic_id: 'c1',
  patient_id: 'p1',
  doctor_id: 'd1',
  procedure_name: 'عصب‌کشی',
  tooth_number: '16',
  total_price: 4500000,
  status: 'in_progress',
  created_at: '2026-12-20T10:00:00Z',
} as unknown as Treatment

describe('Phase 45 — V2 Treatments doctor attribution, quick chips & auto-recall suggestion', () => {
  it('shows treating doctor and smart 7-day recall suggestion with SMS link for RCT', () => {
    render(
      <V2TreatmentsView
        treatments={[rctTreatment]}
        patients={[patient]}
        doctors={[doctor]}
        onBack={vi.fn()}
        onReload={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByText('عصب‌کشی'))
    expect(screen.getByText('پزشک معالج')).toBeTruthy()
    expect(screen.getByText('دکتر مهدی امیری')).toBeTruthy()
    expect(screen.getByText('پیشنهاد نوبت پیگیری')).toBeTruthy()
    const smsLink = screen.getByText('پیامک یادآوری جلسه بعدی').closest('a')
    expect(smsLink?.getAttribute('href')).toContain('sms:09125556677?body=')
    expect(decodeURIComponent(smsLink?.getAttribute('href') || '')).toContain('۷ روز بعد')
  })

  it('shows quick Iranian procedure chips and doctor dropdown in create sheet', () => {
    render(
      <V2TreatmentsView
        treatments={[]}
        patients={[patient]}
        doctors={[doctor]}
        onBack={vi.fn()}
        onReload={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getAllByRole('button', { name: 'ثبت درمان جدید' })[0])
    expect(screen.getByText('پزشک معالج')).toBeTruthy()
    expect(screen.getByText('ترمیم کامپوزیت')).toBeTruthy()
    expect(screen.getByText('روکش زیرکونیا')).toBeTruthy()
  })
})
