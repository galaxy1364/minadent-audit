import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2DoctorSharesView } from '../v2/components/V2DoctorSharesView'
import type { Doctor, ImplantCase, Patient, Treatment } from '../types'

const doctor = { id: 'd1', name: 'دکتر مهدی امیری' } as unknown as Doctor
const patient = { id: 'p1', first_name: 'نازنین', last_name: 'رضایی' } as unknown as Patient
const treatments = [
  { id: 't1', doctor_id: 'd1', patient_id: 'p1', procedure_name: 'عصب‌کشی', tooth_number: '16', total_price: 5000000, status: 'completed', created_at: '2026-12-10T10:00:00Z' },
  { id: 't2', doctor_id: 'd1', patient_id: 'p1', procedure_name: 'لغو شده', total_price: 9000000, status: 'cancelled', created_at: '2026-12-11T10:00:00Z' },
] as unknown as Treatment[]
const implants = [
  { id: 'im1', doctor_id: 'd1', patient_id: 'p1', brand: 'Osstem', tooth_number: '26', total_cost: 10000000, created_at: '2026-12-12T10:00:00Z' },
] as unknown as ImplantCase[]

describe('Phase 51 — Native V2DoctorSharesView (production-only share)', () => {
  it('computes doctor share strictly from non-cancelled production (treatments + implants)', () => {
    render(
      <V2DoctorSharesView
        doctors={[doctor]}
        treatments={treatments}
        implantCases={implants}
        patients={[patient]}
        onBack={vi.fn()}
      />
    )

    // Gross = 5,000,000 + 10,000,000 = 15,000,000 (ignores 9,000,000 cancelled)
    // Default 40% share = 6,000,000
    expect(screen.getByText('۱۵,۰۰۰,۰۰۰')).toBeTruthy()
    expect(screen.getByText('۶,۰۰۰,۰۰۰')).toBeTruthy()

    // Change slider to 50% -> 7,500,000
    fireEvent.change(screen.getByLabelText('درصد سهم پزشک'), { target: { value: '50' } })
    expect(screen.getByText('۷,۵۰۰,۰۰۰')).toBeTruthy()

    // Open itemized breakdown sheet
    fireEvent.click(screen.getByText('دکتر مهدی امیری'))
    expect(screen.getByText('ریز کارکرد — دکتر مهدی امیری')).toBeTruthy()
    expect(screen.getByText('عصب‌کشی')).toBeTruthy()
    expect(screen.getByText('ایمپلنت Osstem')).toBeTruthy()
    expect(screen.queryByText('لغو شده')).toBeNull()
  })
})
