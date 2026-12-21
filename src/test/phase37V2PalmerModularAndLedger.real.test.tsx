import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({ profile: { full_name: 'دکتر مهدی', role: 'owner' } }),
}))

import { parseToothToPalmer, V2PalmerTooth } from '../v2/components/V2PalmerTooth'
import { V2ModulesHub } from '../v2/components/V2ModulesHub'
import { V2SettingsView } from '../v2/components/V2SettingsView'
import { V2PatientProfile } from '../v2/components/V2PatientProfile'
import type { Patient } from '../types'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 37 — Palmer L-Shape, Dedicated Modules Hub & Clean Settings', () => {
  it('parses FDI and Palmer notations into canonical Palmer L-shape quadrants', () => {
    expect(parseToothToPalmer('16')).toEqual({ quadrant: 'UR', digit: '6' })
    expect(parseToothToPalmer('21')).toEqual({ quadrant: 'UL', digit: '1' })
    expect(parseToothToPalmer('36')).toEqual({ quadrant: 'LL', digit: '6' })
    expect(parseToothToPalmer('44')).toEqual({ quadrant: 'LR', digit: '4' })
    expect(parseToothToPalmer('UR6')).toEqual({ quadrant: 'UR', digit: '6' })

    const html = renderToStaticMarkup(React.createElement(V2PalmerTooth, { tooth: '16' }))
    expect(html).toContain('data-testid="v2-palmer-tooth"')
    expect(html).toContain('data-quadrant="UR"')
    expect(html).toContain('۶')
  })

  it('separates clinical modules into V2ModulesHub and keeps V2SettingsView strictly for settings', () => {
    const hubHtml = renderToStaticMarkup(
      React.createElement(V2ModulesHub, {
        pendingLabs: 2,
        pendingCheques: 1,
        onBack: () => {},
        onOpenV2SubView: () => {},
        onOpenLegacyRoute: () => {},
      }),
    )
    expect(hubHtml).toContain('درمان‌ها')
    expect(hubHtml).toContain('لابراتوار')
    expect(hubHtml).toContain('ایمپلنت')
    expect(hubHtml).toContain('یادآوری‌ها')
    expect(hubHtml).toContain('پیامک')
    expect(hubHtml).toContain('سهم پزشکان')
    expect(hubHtml).toContain('مالی شخصی')

    const settingsHtml = renderToStaticMarkup(
      React.createElement(V2SettingsView, { onOpenLegacyRoute: () => {} }),
    )
    expect(settingsHtml).toContain('تنظیمات')
    expect(settingsHtml).toContain('فضای ذخیره‌سازی')
    expect(settingsHtml).not.toContain('لابراتوار')
    expect(settingsHtml).not.toContain('مالی شخصی')
  })

  it('renders vertical stacked بدهکار / بستانکار color-coded ledger in V2PatientProfile', () => {
    const pt = { id: 'p1', clinic_id: 'c1', first_name: 'سارا', last_name: 'موسوی', is_active: true } as Patient
    const html = renderToStaticMarkup(
      React.createElement(V2PatientProfile, {
        patient: pt,
        treatments: [{ id: 't1', patient_id: 'p1', total_price: 5000000, status: 'completed', tooth_number: '16', procedure_name: 'عصب‌کشی' } as any],
        payments: [{ id: 'pay1', patient_id: 'p1', amount: 2000000, status: 'completed', payment_date: '2026-12-20', payment_method: 'card' } as any],
        cheques: [],
        labOrders: [],
        implantCases: [],
        onBack: () => {},
        onOpenLegacyRoute: () => {},
      }),
    )
    expect(html).toContain('بدهکار:')
    expect(html).toContain('text-rose-600')
    expect(html).toContain('data-testid="v2-palmer-tooth"')
  })

  it('keeps Phase 37 files free of sub-12px fonts and specificity hacks', () => {
    for (const rel of ['src/v2/components/V2PalmerTooth.tsx', 'src/v2/components/V2ModulesHub.tsx']) {
      const src = readSrc(rel)
      expect(src).not.toContain('text-[10px]')
      expect(src).not.toContain('text-[11px]')
      expect(src).not.toContain('text-2xs')
      expect(src).not.toContain('!important')
    }
  })
})
