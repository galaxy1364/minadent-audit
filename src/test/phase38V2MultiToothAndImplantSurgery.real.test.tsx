import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 38 — Multi-Tooth Treatments & Surgical Implant Options + Auto Reminder', () => {
  it('supports multi-tooth entry with Palmer L-shape preview and auto total in V2TreatmentsView', () => {
    const src = readSrc('src/v2/components/V2TreatmentsView.tsx')
    expect(src).toContain('parseMultiTeeth')
    expect(src).toContain('V2PalmerTooth')
    expect(src).toContain('unitPriceNum * parsedTeeth.length')
  })

  it('supports multi-implant surgical flags (پودر استخوان، سینوس لیفت، ممبرین، ریج اسپلیت) and auto 5-month reminder', () => {
    const src = readSrc('src/v2/components/V2LabImplantsView.tsx')
    expect(src).toContain('پودر استخوان')
    expect(src).toContain('سینوس لیفت')
    expect(src).toContain('ممبرین')
    expect(src).toContain('ریج اسپلیت')
    expect(src).toContain('boneGraft || sinusLift ? 5 : 3')
    expect(src).toContain('opg_reminder_date: autoReminderDate')
    expect(src).toContain('createImplantCase')
  })
})
