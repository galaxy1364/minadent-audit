import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2BillingView } from '../v2/components/V2BillingView'

describe('Phase 35 — Calm v2 Installments (اقساط)', () => {
  it('renders Installments tab inside V2BillingView alongside Payments, Cheques & Debtors', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2BillingView, {
        patients: [],
        payments: [],
        treatments: [],
        implantCases: [],
        cheques: [],
        paymentPlans: [],
        outstanding: 0,
        onReload: async () => {},
        onOpenPatient: () => {},
      }),
    )

    expect(html).toContain('پرداخت‌ها')
    expect(html).toContain('چک‌ها')
    expect(html).toContain('اقساط')
    expect(html).toContain('بدهکاران')
  })
})
