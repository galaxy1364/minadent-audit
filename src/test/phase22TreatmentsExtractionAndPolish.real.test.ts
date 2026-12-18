import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  encounterStatuses,
  treatmentStatuses,
  procedureCategories,
  labWorkTypes,
  labMaterials,
  CHART_COLORS,
} from '../components/treatments/TreatmentsConstants'

describe('Phase 22 — TreatmentsConstants Extraction (MND-001) & DoctorShares/PersonalFinance Polish', () => {
  it('exports concise 1-word status labels and complete clinical taxonomy from TreatmentsConstants', () => {
    expect(encounterStatuses.map((s) => s.label)).toEqual(['باز', 'جاری', 'تکمیل', 'لغو'])
    expect(treatmentStatuses.map((s) => s.label)).toEqual(['طرح', 'جاری', 'تکمیل', 'لغو'])
    expect(Object.keys(procedureCategories).length).toBeGreaterThanOrEqual(12)
    expect(labWorkTypes.length).toBeGreaterThanOrEqual(16)
    expect(labMaterials.length).toBeGreaterThanOrEqual(11)
    expect(CHART_COLORS.length).toBeGreaterThanOrEqual(12)
  })

  it('keeps DoctorShares alert concise with 44px CTA and PersonalFinance quick-add at 44px', () => {
    const shares = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/DoctorShares.tsx'), 'utf8')
    expect(shares).toContain('درمان تکمیل‌شده ندارد')
    expect(shares).toContain('min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600')

    const pf = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/PersonalFinance.tsx'), 'utf8')
    expect(pf).toContain('>تعهدات</h2>')
    expect(pf).toContain('<span>افزودن</span>')
    expect(pf).toContain('min-h-[44px] px-3 py-2 text-xs font-bold text-emerald-600')
  })
})
