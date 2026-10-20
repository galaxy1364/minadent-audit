import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LocalAnestheticSafetyModal } from './LocalAnestheticSafetyModal'

describe('LocalAnestheticSafetyModal Component', () => {
  it('renders correctly when open with initial values', () => {
    render(
      <LocalAnestheticSafetyModal
        open={true}
        onClose={vi.fn()}
        patientName="علی رضایی"
        initialWeightKg={70}
        hasCardiacRisk={false}
      />
    )

    expect(screen.getByText(/محاسبه‌گر دوز حداکثر بی‌حسی موضعی/)).toBeDefined()
    expect(screen.getByText(/علی رضایی/)).toBeDefined()
    expect(screen.getByText(/لیدوکائین ۲٪ با اپی‌نفرین ۱:۱۰۰٬۰۰۰/)).toBeDefined()
  })

  it('restricts cartridges when cardiac risk is toggled', () => {
    render(
      <LocalAnestheticSafetyModal
        open={true}
        onClose={vi.fn()}
        patientName="مریم حسینی"
        initialWeightKg={75}
        hasCardiacRisk={true}
      />
    )

    expect(screen.getByText(/محدودیت قلبی-عروقی \(ASA III\/IV\)/)).toBeDefined()
    // In Persian digits, 2 is '۲'
    expect(screen.getByText('۲')).toBeDefined()
  })
})
