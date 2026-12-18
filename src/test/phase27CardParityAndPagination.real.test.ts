import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 27 — Card Label Polish & Mobile Touch Parity', () => {
  it('replaces technical FHIR R4 visible button text with Persian خروجی in Prescriptions.tsx', () => {
    const src = readSrc('src/pages/Prescriptions.tsx')
    expect(src).toContain('data-testid="export-fhir-button"')
    expect(src).toContain('<FileText size={13} /> خروجی')
    expect(src).not.toContain('<FileText size={13} /> FHIR R4')
  })

  it('upgrades DoctorShares.tsx mobile patient link to 44px touch target and shortens edit CTA', () => {
    const src = readSrc('src/pages/DoctorShares.tsx')
    expect(src).toContain('min-h-[44px] inline-flex items-center text-sm font-black')
    expect(src).not.toContain('ویرایش مبلغ / دندان / پزشک')
  })
})
