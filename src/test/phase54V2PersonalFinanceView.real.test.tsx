import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2PersonalFinanceView } from '../v2/components/V2PersonalFinanceView'

describe('Phase 54 — Native V2PersonalFinanceView (separate from clinic accounts)', () => {
  it('tracks personal obligations, calculates pending/paid totals, and toggles paid status', () => {
    render(
      <V2PersonalFinanceView
        onBack={vi.fn()}
        initialEntries={[
          { id: '1', title: 'اجاره مطب', category: 'اجاره مطب', amount: 25000000, dueDate: '2026-12-25', paid: false },
          { id: '2', title: 'قبض برق', category: 'قبوض', amount: 1500000, dueDate: '2026-12-10', paid: true },
        ]}
      />
    )

    expect(screen.getByText('کاملاً جدا از حساب مطب و بیماران')).toBeTruthy()
    expect(screen.getByText('۲۵,۰۰۰,۰۰۰')).toBeTruthy()
    expect(screen.getByText('۱,۵۰۰,۰۰۰')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'علامت پرداخت' }))
    expect(screen.getByText('۲۶,۵۰۰,۰۰۰')).toBeTruthy()
  })
})
