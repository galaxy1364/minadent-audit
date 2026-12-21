import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 40 — Iranian Market Benchmark (Doctor Filter, Reminder SMS & Implant Passport)', () => {
  it('includes doctor filter and 1-tap call/SMS reminder actions in V2AppointmentsView', () => {
    const src = readSrc('src/v2/components/V2AppointmentsView.tsx')
    expect(src).toContain('همه پزشکان')
    expect(src).toContain('پیامک یادآوری')
    expect(src).toContain('sms:')
  })

  it('includes Implant Passport fields (diameter/length, LOT number, warranty) in V2LabImplantsView', () => {
    const src = readSrc('src/v2/components/V2LabImplantsView.tsx')
    expect(src).toContain('قطر × طول (شناسنامه)')
    expect(src).toContain('lot_number')
    expect(src).toContain('warranty_years')
  })
})
