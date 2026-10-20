import { describe, it, expect } from 'vitest'
import {
  analyzeKersteinPhases,
  KersteinPhaseTimingInput,
} from './digitalOcclusionTScanEngine'

describe('Kerstein Force vs. Time A-B-C-D Phase Curve & DTR Analysis', () => {
  it('confirms ideal physiologic timing with Occlusion Time < 0.20s and Disclusion Time < 0.40s', () => {
    const input: KersteinPhaseTimingInput = {
      timeToInitialContactSec: 0.10,
      occlusionTimeOtSec: 0.14, // < 0.20s: Ideal
      excursionInitiationSec: 1.50,
      disclusionTimeDtSec: 0.28, // < 0.40s: Ideal
    }

    const report = analyzeKersteinPhases(input)

    expect(report.isOcclusionTimeIdeal).toBe(true)
    expect(report.isDisclusionTimeIdeal).toBe(true)
    expect(report.occlusionTimeAssessmentFa).toContain('زمان اکلوژن ایده‌آل')
    expect(report.disclusionTimeAssessmentFa).toContain('زمان دیسکلوژن فیزیولوژیک')
    expect(report.phaseSummaryFa).toContain('تطابق ۱۰۰٪ با معیارهای فیزیولوژیک')
  })

  it('diagnoses prolonged Occlusion Time (OT >= 0.20s) caused by premature contacts', () => {
    const input: KersteinPhaseTimingInput = {
      timeToInitialContactSec: 0.10,
      occlusionTimeOtSec: 0.38, // >= 0.20s: Premature contacts
      excursionInitiationSec: 1.50,
      disclusionTimeDtSec: 0.32,
    }

    const report = analyzeKersteinPhases(input)

    expect(report.isOcclusionTimeIdeal).toBe(false)
    expect(report.isDisclusionTimeIdeal).toBe(true)
    expect(report.occlusionTimeAssessmentFa).toContain('کنتاکت‌های زودرس')
    expect(report.phaseSummaryFa).toContain('افزایش زمان اکلوژن (OT)')
  })

  it('diagnoses prolonged Disclusion Time (DT >= 0.40s) indicating friction and sustained masseter contraction', () => {
    const input: KersteinPhaseTimingInput = {
      timeToInitialContactSec: 0.10,
      occlusionTimeOtSec: 0.15,
      excursionInitiationSec: 1.50,
      disclusionTimeDtSec: 1.25, // >= 0.40s: High working/non-working friction
    }

    const report = analyzeKersteinPhases(input)

    expect(report.isOcclusionTimeIdeal).toBe(true)
    expect(report.isDisclusionTimeIdeal).toBe(false)
    expect(report.disclusionTimeAssessmentFa).toContain('زمان دیسکلوژن طولانی و مخرب')
    expect(report.phaseSummaryFa).toContain('افزایش پاتولوژیک زمان دیسکلوژن (DT)')
  })

  it('diagnoses dual OT and DT pathology requiring comprehensive DTR Coronoplasty', () => {
    const input: KersteinPhaseTimingInput = {
      timeToInitialContactSec: 0.10,
      occlusionTimeOtSec: 0.45,
      excursionInitiationSec: 1.50,
      disclusionTimeDtSec: 0.95,
    }

    const report = analyzeKersteinPhases(input)

    expect(report.isOcclusionTimeIdeal).toBe(false)
    expect(report.isDisclusionTimeIdeal).toBe(false)
    expect(report.phaseSummaryFa).toContain('افزایش زمان اکلوژن (OT)')
    expect(report.phaseSummaryFa).toContain('افزایش پاتولوژیک زمان دیسکلوژن (DT)')
  })
})
