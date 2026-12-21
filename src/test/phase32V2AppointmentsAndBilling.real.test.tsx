import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2AppointmentsView } from '../v2/components/V2AppointmentsView'
import { V2BillingView } from '../v2/components/V2BillingView'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 32 — Calm v2 Appointments & Billing Views', () => {
  it('renders V2AppointmentsView cleanly with Jalali day strip and single primary CTA', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2AppointmentsView, {
        appointments: [],
        patients: [],
        onReload: async () => {},
        onOpenPatient: () => {},
      }),
    )

    expect(html).toContain('نوبت‌ها')
    expect(html).toContain('امروز')
    expect(html).toContain('همه')
    expect(html).toContain('انتظار')
    expect(html).toContain('تکمیل')
    expect(html).toContain('min-h-[44px]')
  })

  it('renders V2BillingView with single receive CTA and 3 unified tabs', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2BillingView, {
        patients: [],
        payments: [],
        treatments: [],
        implantCases: [],
        cheques: [],
        outstanding: 0,
        onReload: async () => {},
        onOpenPatient: () => {},
      }),
    )

    expect(html).toContain('مالی و چک')
    expect(html).toContain('دریافت')
    expect(html).toContain('پرداخت‌ها')
    expect(html).toContain('چک‌ها')
    expect(html).toContain('بدهکاران')
  })

  it('keeps Phase 32 v2 files free of sub-12px fonts and specificity overrides', () => {
    for (const rel of ['src/v2/components/V2AppointmentsView.tsx', 'src/v2/components/V2BillingView.tsx']) {
      const src = readSrc(rel)
      expect(src).not.toContain('text-[10px]')
      expect(src).not.toContain('text-[11px]')
      expect(src).not.toContain('text-2xs')
      expect(src).not.toContain('text-3xs')
      expect(src).not.toContain('!important')
    }
  })
})
