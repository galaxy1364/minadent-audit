import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  paymentMethods,
  paymentStatuses,
  chequeStatuses,
  planStatuses,
  persianMonthNames,
} from '../components/billing/BillingConstants'
import { BillingExpensesTab } from '../components/billing/BillingExpensesTab'
import type { Expense } from '../types'

describe('Phase 19 — BillingConstants & BillingExpensesTab Extraction (DEF-007)', () => {
  it('exports complete Iranian billing option sets and 12 Jalali months', () => {
    expect(paymentMethods.length).toBeGreaterThanOrEqual(7)
    expect(paymentStatuses.length).toBeGreaterThanOrEqual(5)
    expect(chequeStatuses.length).toBeGreaterThanOrEqual(6)
    expect(planStatuses.length).toBeGreaterThanOrEqual(4)
    expect(persianMonthNames).toHaveLength(12)
    expect(persianMonthNames[0]).toBe('فروردین')
    expect(persianMonthNames[11]).toBe('اسفند')
  })

  it('renders empty expenses state cleanly (SSR)', () => {
    const html = renderToStaticMarkup(
      <BillingExpensesTab
        expenses={[]}
        totalExpenses={0}
        onCreateExpense={() => {}}
        onEditExpense={() => {}}
        onDeleteExpense={() => {}}
      />
    )
    expect(html).toContain('data-testid="billing-expenses-tab"')
    expect(html).toContain('هزینه‌ای ثبت نشده است')
  })

  it('renders populated expenses newest-first without mutating caller array', () => {
    const expenses = [
      { id: 'e-old', category: 'اجاره', amount: 12_000_000, date: '2026-10-01', description: 'مهرماه' },
      { id: 'e-new', category: 'تجهیزات', amount: 4_500_000, date: '2026-12-01', description: 'کامپوزیت' },
    ] as Expense[]

    const html = renderToStaticMarkup(
      <BillingExpensesTab
        expenses={expenses}
        totalExpenses={16_500_000}
        onCreateExpense={() => {}}
        onEditExpense={() => {}}
        onDeleteExpense={() => {}}
      />
    )

    // Caller array order must stay intact (immutable sort fix)
    expect(expenses[0].id).toBe('e-old')
    expect(expenses[1].id).toBe('e-new')
    expect(html.indexOf('تجهیزات')).toBeLessThan(html.indexOf('اجاره'))
    expect(html).toContain('کامپوزیت')
  })
})
