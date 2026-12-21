import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2TreatmentsView } from '../v2/components/V2TreatmentsView'
import { V2LabImplantsView } from '../v2/components/V2LabImplantsView'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 34 — Calm v2 Treatments, Lab & Implants Views', () => {
  it('renders V2TreatmentsView cleanly with 1-word status tabs and single CTA', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2TreatmentsView, {
        treatments: [],
        patients: [],
        onBack: () => {},
        onReload: async () => {},
        onOpenPatient: () => {},
      }),
    )

    expect(html).toContain('درمان‌ها')
    expect(html).toContain('همه')
    expect(html).toContain('طرح')
    expect(html).toContain('جاری')
    expect(html).toContain('تکمیل')
    expect(html).toContain('min-h-[44px]')
  })

  it('renders V2LabImplantsView cleanly with 2 unified tabs', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2LabImplantsView, {
        initialTab: 'lab',
        labOrders: [],
        implantCases: [],
        patients: [],
        onBack: () => {},
        onOpenPatient: () => {},
      }),
    )

    expect(html).toContain('لابراتوار و ایمپلنت')
    expect(html).toContain('لابراتوار')
    expect(html).toContain('ایمپلنت')
  })

  it('keeps Phase 34 v2 files free of sub-12px fonts and specificity overrides', () => {
    for (const rel of ['src/v2/components/V2TreatmentsView.tsx', 'src/v2/components/V2LabImplantsView.tsx']) {
      const src = readSrc(rel)
      expect(src).not.toContain('text-[10px]')
      expect(src).not.toContain('text-[11px]')
      expect(src).not.toContain('text-2xs')
      expect(src).not.toContain('text-3xs')
      expect(src).not.toContain('!important')
    }
  })
})
