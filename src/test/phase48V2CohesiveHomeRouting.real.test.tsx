import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Phase 48 (updated by Phase 49) — Cohesive native v2 home routing', () => {
  it('routes home hero CTA and 4 quick actions natively inside v2 instead of legacy redirects', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/V2App.tsx'), 'utf8')
    expect(src).toContain("id: 'new-appt', label: 'نوبت'")
    expect(src).toContain("onClick: () => setActiveTab('appointments')")
    expect(src).toContain("id: 'new-trt', label: 'درمان'")
    expect(src).toContain("onClick: () => setSubView('treatments')")
    expect(src).toContain("id: 'new-pay', label: 'پرداخت'")
    expect(src).toContain("onClick: () => setActiveTab('billing')")
    expect(src).not.toContain("navigateLegacy('/appointments')")
    expect(src).not.toContain("navigateLegacy('/treatments')")
    expect(src).not.toContain("navigateLegacy('/billing')")
  })

  it('removes classic shell switch completely from V2App overflow menu', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/V2App.tsx'), 'utf8')
    expect(src).not.toContain("navigateLegacy('/classic')")
    expect(src).not.toContain("navigateLegacy('/')")
    expect(src).not.toContain('نمای کلاسیک')
  })
})
