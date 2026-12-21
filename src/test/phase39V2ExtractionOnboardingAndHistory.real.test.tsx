import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2Onboarding } from '../v2/components/V2Onboarding'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 39 — Implant Extraction, Persian Onboarding Tour & Running Balance History', () => {
  it('supports simultaneous extraction (کشیدن هم‌زمان) with surgical badges in V2LabImplantsView', () => {
    const src = readSrc('src/v2/components/V2LabImplantsView.tsx')
    expect(src).toContain('کشیدن هم‌زمان')
    expect(src).toContain('extraction_needed: extractionNeeded')
    expect(src).toContain('پودر استخوان')
    expect(src).toContain('سینوس لیفت')
  })

  it('renders simple Persian 4-step V2Onboarding tour with skip & next controls', () => {
    const html = renderToStaticMarkup(React.createElement(V2Onboarding, { onDone: () => {} }))
    expect(html).toContain('data-testid="v2-onboarding"')
    expect(html).toContain('نوبت‌دهی ساده با پیش‌نمایش')
    expect(html).toContain('رد کردن')
    expect(html).toContain('بعدی')
  })
})
