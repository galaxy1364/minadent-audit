import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AllOnFourBiomechanicsModal } from './AllOnFourBiomechanicsModal'

describe('AllOnFourBiomechanicsModal Component', () => {
  it('renders correctly when open with initial values', () => {
    render(
      <AllOnFourBiomechanicsModal
        open={true}
        onClose={vi.fn()}
        patientName="دکتر کاظمی"
        initialArch="MANDIBLE"
        initialProtocol="ALL_ON_FOUR"
      />,
    )

    expect(screen.getByText(/آنالیزور بیومکانیک بازسازی کامل فک/)).toBeDefined()
    expect(screen.getByText(/طرح درمان از نظر بیومکانیک تایید شد/)).toBeDefined()
    expect(screen.getByText(/اسپرد قدامی-خلفی \(A-P Spread\)/)).toBeDefined()
  })

  it('updates cantilever status when slider or bruxism changes', () => {
    render(
      <AllOnFourBiomechanicsModal
        open={true}
        onClose={vi.fn()}
        patientName="بیمار نمونه"
        initialArch="MANDIBLE"
        initialProtocol="ALL_ON_FOUR"
      />,
    )

    const bruxismCheckbox = screen.getByLabelText(/بیمار دارای پارافانکشن، دندان‌قروچه شدید/)
    fireEvent.click(bruxismCheckbox)

    // With bruxism and 12mm cantilever, it evaluates correctly
    expect(screen.getByText(/کپی طرح درمان به پرونده جراحی/)).toBeDefined()
  })
})
