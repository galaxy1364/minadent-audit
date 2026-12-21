import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2InsuranceView } from '../v2/components/V2InsuranceView'
import type { Patient } from '../types'

const insuredPatient = {
  id: 'p1',
  first_name: 'محمد',
  last_name: 'نوری',
  insurance_info: 'تأمین اجتماعی',
  insurance_number: '1234567890',
  is_active: true,
} as unknown as Patient

describe('Phase 55 — Native V2InsuranceView (completes 9/9 modules in V2)', () => {
  it('calculates insurer vs patient share live and lists insured patients', () => {
    render(
      <V2InsuranceView
        patients={[insuredPatient]}
        onBack={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    // Default 5,000,000 @ 70% => insurer 3,500,000 / patient 1,500,000
    expect(screen.getByText('۳,۵۰۰,۰۰۰')).toBeTruthy()
    expect(screen.getByText('۱,۵۰۰,۰۰۰')).toBeTruthy()
    expect(screen.getByText('محمد نوری')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('درصد پوشش بیمه'), { target: { value: '80' } })
    expect(screen.getByText('۴,۰۰۰,۰۰۰')).toBeTruthy()
    expect(screen.getByText('۱,۰۰۰,۰۰۰')).toBeTruthy()
  })
})
