import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { EndodonticSafetyModal } from './EndodonticSafetyModal'

describe('EndodonticSafetyModal Component', () => {
  it('renders correctly when open with initial values', () => {
    render(
      <EndodonticSafetyModal
        open={true}
        onClose={vi.fn()}
        patientName="رضا مرادی"
        initialToothFdi={16}
        initialWorkingLengthMm={21.5}
      />,
    )

    expect(screen.getByText(/ایمنی شستشوی روت‌کانال و پیشگیری از حوادث هیپوکلریت/)).toBeDefined()
    expect(screen.getByText(/پروتکل شستشو تایید شد/)).toBeDefined()
    expect(screen.getByText(/پروتکل لایه اسمیر \(EDTA ۱۷٪\)/)).toBeDefined()
  })

  it('triggers critical extrusion alert when needle binding is toggled', () => {
    render(
      <EndodonticSafetyModal
        open={true}
        onClose={vi.fn()}
        patientName="سارا احمدی"
        initialToothFdi={21}
        initialWorkingLengthMm={20.0}
      />,
    )

    const bindingCheckbox = screen.getByLabelText(/قفل شدن و گیر مکانیکی سوزن در کانال/)
    fireEvent.click(bindingCheckbox)

    expect(screen.getByText(/ایست بحرانی ایمنی هیدرولیک و شیمیایی روت‌کانال/)).toBeDefined()
    expect(screen.getByText(/گیر کردن و قفل شدن سوزن در کانال ریشه/)).toBeDefined()
    expect(screen.getByText(/پروتکل اورژانس نجات در حادثه خروج هیپوکلریت/)).toBeDefined()
  })
})
