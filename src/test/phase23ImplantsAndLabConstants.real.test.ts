import { describe, it, expect } from 'vitest'
import {
  implantStages,
  implantBrands,
  componentTypes,
  successStatuses,
} from '../components/implants/ImplantsConstants'
import {
  labOrderStatuses,
  typicalTurnaroundDays,
  workTypes,
} from '../components/laboratory/LaboratoryConstants'

describe('Phase 23 — ImplantsConstants & LaboratoryConstants Extraction (DEF-007)', () => {
  it('exports concise 1-word implant stages and full brand/component taxonomies', () => {
    expect(implantStages.map((s) => s.label)).toEqual([
      'طرح',
      'جراحی',
      'لابراتوار',
      'هیلینگ',
      'قالب',
      'تحویل',
      'تکمیل',
      'ناموفق',
    ])
    expect(successStatuses.map((s) => s.label)).toEqual(['جاری', 'هیلینگ', 'موفق', 'ناموفق'])
    expect(implantBrands.length).toBeGreaterThanOrEqual(17)
    expect(componentTypes.length).toBeGreaterThanOrEqual(7)
  })

  it('exports concise 1-word lab statuses and positive turnaround days for every work type', () => {
    expect(labOrderStatuses.map((s) => s.label)).toEqual(['ثبت', 'جاری', 'آماده', 'تحویل', 'لغو'])
    expect(workTypes.length).toBeGreaterThanOrEqual(18)
    for (const wt of workTypes) {
      expect(typicalTurnaroundDays[wt.value]).toBeGreaterThan(0)
    }
  })
})
