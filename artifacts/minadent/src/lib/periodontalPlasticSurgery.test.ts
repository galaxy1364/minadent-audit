import { describe, it, expect } from 'vitest'
import {
  evaluatePeriodontalPlasticSurgery,
  GingivalRecessionInput,
} from './periodontalPlasticSurgeryEngine'

describe('Item 5: Periodontal Plastic Surgery & Cairo Root Coverage Studio', () => {
  it('classifies Cairo RT1 with zero interproximal loss and 100% complete root coverage predictability', () => {
    const input: GingivalRecessionInput = {
      patientId: 'PAT-P1',
      toothFdi: 13,
      isAestheticZone: true,
      buccalRecessionDepthMm: 3.5,
      interproximalAttachmentLossMm: 0.0, // RT1: no interproximal loss
      keratinizedTissueWidthMm: 1.5, // KTW < 2.0 mm
      gingivalThicknessMm: 0.6, // Thin phenotype
      hasNonCariousCervicalLesionNccl: true,
      patientIsActiveSmoker: false,
    }

    const report = evaluatePeriodontalPlasticSurgery(input)

    expect(report.cairoClassification).toBe('CAIRO_RT1')
    expect(report.rootCoveragePredictabilityFa).toContain('پوشش ۱۰۰٪ کامل ریشه')
    expect(report.recommendedSurgicalApproach).toBe('CORONALLY_ADVANCED_TUNNEL_MCAT')
    expect(report.rootSurfaceConditioningFa).toContain('EDTA')
    expect(report.phenotypeModificationGuidanceFa).toContain('فنوتیپ نازک')
  })

  it('classifies Cairo RT2 with partial interproximal loss <= buccal recession', () => {
    const input: GingivalRecessionInput = {
      patientId: 'PAT-P2',
      toothFdi: 21,
      isAestheticZone: true,
      buccalRecessionDepthMm: 4.0,
      interproximalAttachmentLossMm: 2.0, // <= buccal recession
      keratinizedTissueWidthMm: 2.5,
      gingivalThicknessMm: 1.1, // Thick phenotype
      hasNonCariousCervicalLesionNccl: false,
      patientIsActiveSmoker: false,
    }

    const report = evaluatePeriodontalPlasticSurgery(input)

    expect(report.cairoClassification).toBe('CAIRO_RT2')
    expect(report.rootCoveragePredictabilityFa).toContain('پوشش نسبی ریشه')
    expect(report.recommendedSurgicalApproach).toBe('CORONALLY_ADVANCED_TUNNEL_MCAT')
    expect(report.phenotypeModificationGuidanceFa).toContain('فنوتیپ ضخیم')
  })

  it('classifies Cairo RT3 with severe interproximal loss > buccal recession with non-surgical management', () => {
    const input: GingivalRecessionInput = {
      patientId: 'PAT-P3',
      toothFdi: 41,
      isAestheticZone: false,
      buccalRecessionDepthMm: 2.5,
      interproximalAttachmentLossMm: 4.5, // > buccal recession
      keratinizedTissueWidthMm: 1.0,
      gingivalThicknessMm: 0.7,
      hasNonCariousCervicalLesionNccl: false,
      patientIsActiveSmoker: true,
    }

    const report = evaluatePeriodontalPlasticSurgery(input)

    expect(report.cairoClassification).toBe('CAIRO_RT3')
    expect(report.recommendedSurgicalApproach).toBe('NON_SURGICAL_MAINTENANCE_MONITORING')
    expect(report.donorSiteSelectionFa).toContain('پیوند بافتی اندیکاسیون ندارد')
    expect(report.surgicalPrecautionsFa.some(p => p.includes('مصرف فعال دخانیات'))).toBe(true)
  })

  it('recommends Free Gingival Graft (FGG) for non-aesthetic zone with inadequate KTW (< 2.0mm)', () => {
    const input: GingivalRecessionInput = {
      patientId: 'PAT-P4',
      toothFdi: 44, // Mandibular premolar, non-aesthetic
      isAestheticZone: false,
      buccalRecessionDepthMm: 3.0,
      interproximalAttachmentLossMm: 0.0,
      keratinizedTissueWidthMm: 1.0, // KTW < 2.0 mm
      gingivalThicknessMm: 0.8,
      hasNonCariousCervicalLesionNccl: false,
      patientIsActiveSmoker: false,
    }

    const report = evaluatePeriodontalPlasticSurgery(input)

    expect(report.cairoClassification).toBe('CAIRO_RT1')
    expect(report.recommendedSurgicalApproach).toBe('FREE_GINGIVAL_GRAFT_FGG')
    expect(report.approachNameFa).toContain('پیوند لثه آزاد')
  })
})
