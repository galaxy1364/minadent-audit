import { describe, it, expect } from 'vitest'
import { evaluateSmileDynamics, PatientSmileInput } from './smileDynamicsEngine'
import { analyzeDigitalSmileDesign, DsdPatientMeasurements } from './digitalSmileDesign'

describe('Item 1: 3D Dynamic Smile Design & Duchenne Lip Dynamics Studio', () => {
  describe('evaluateSmileDynamics (Fradeani Esthetic Analysis)', () => {
    it('evaluates aesthetically harmonious smile with consonant arc and ideal parameters', () => {
      const input: PatientSmileInput = {
        patientId: 'P-101',
        gender: 'FEMALE',
        dentalMidlineDeviationMm: 0.5,
        incisalCantingDegrees: 0.8,
        incisalDisplayAtRestMm: 3.0,
        continuousGingivalExposureMm: 1.5,
        smileArc: 'CONSONANT',
        fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
        sSoundClosestSpeakingSpaceMm: 1.2,
        isAlteredPassiveEruptionDetected: false,
        isUpperLipHypermobile: false,
        hasVerticalMaxillaryExcessVme: false,
      }

      const report = evaluateSmileDynamics(input)

      expect(report.isSmileAestheticallyHarmonious).toBe(true)
      expect(report.lipLineCategory).toBe('AVERAGE_AESTHETIC')
      expect(report.aestheticInterventionsFa.length).toBe(0)
      expect(report.clinicalSummaryFa).toContain('تعادل و هارمونی کامل')
    })

    it('detects high gummy smile with Altered Passive Eruption (APE) and prescribes crown lengthening', () => {
      const input: PatientSmileInput = {
        patientId: 'P-102',
        gender: 'FEMALE',
        dentalMidlineDeviationMm: 1.0,
        incisalCantingDegrees: 1.0,
        incisalDisplayAtRestMm: 3.0,
        continuousGingivalExposureMm: 4.5, // > 3.0mm
        smileArc: 'CONSONANT',
        fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
        sSoundClosestSpeakingSpaceMm: 1.3,
        isAlteredPassiveEruptionDetected: true,
        isUpperLipHypermobile: false,
        hasVerticalMaxillaryExcessVme: false,
      }

      const report = evaluateSmileDynamics(input)

      expect(report.isSmileAestheticallyHarmonious).toBe(false)
      expect(report.lipLineCategory).toBe('HIGH_GUMMY_SMILE')
      expect(report.gummySmileTreatmentPlanFa).toBeDefined()
      expect(report.gummySmileTreatmentPlanFa?.some((t) => t.includes('افزایش طول تاج زیبایی'))).toBe(true)
    })

    it('detects hypermobile upper lip and vertical maxillary excess (VME)', () => {
      const input: PatientSmileInput = {
        patientId: 'P-103',
        gender: 'MALE',
        dentalMidlineDeviationMm: 0.0,
        incisalCantingDegrees: 0.5,
        incisalDisplayAtRestMm: 2.0,
        continuousGingivalExposureMm: 5.0,
        smileArc: 'CONSONANT',
        fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
        sSoundClosestSpeakingSpaceMm: 1.4,
        isAlteredPassiveEruptionDetected: false,
        isUpperLipHypermobile: true,
        hasVerticalMaxillaryExcessVme: true,
      }

      const report = evaluateSmileDynamics(input)

      expect(report.lipLineCategory).toBe('HIGH_GUMMY_SMILE')
      expect(report.gummySmileTreatmentPlanFa?.some((t) => t.includes('ریپوزیشنینگ لب') || t.includes('بوتاکس'))).toBe(
        true
      )
      expect(report.gummySmileTreatmentPlanFa?.some((t) => t.includes('لوفورت ۱'))).toBe(true)
    })

    it('detects incisal plane canting > 2.0 degrees and midline deviation > 2.0 mm', () => {
      const input: PatientSmileInput = {
        patientId: 'P-104',
        gender: 'FEMALE',
        dentalMidlineDeviationMm: 3.2, // > 2.0mm
        incisalCantingDegrees: 3.8, // > 2.0 deg
        incisalDisplayAtRestMm: 3.0,
        continuousGingivalExposureMm: 2.0,
        smileArc: 'FLAT',
        fSoundLipContactQuality: 'TOO_LABIAL_IMPACT',
        sSoundClosestSpeakingSpaceMm: 0.6, // < 1.0mm
        isAlteredPassiveEruptionDetected: false,
        isUpperLipHypermobile: false,
        hasVerticalMaxillaryExcessVme: false,
      }

      const report = evaluateSmileDynamics(input)

      expect(report.isSmileAestheticallyHarmonious).toBe(false)
      expect(report.aestheticInterventionsFa.some((i) => i.includes('Incisal Canting'))).toBe(true)
      expect(report.aestheticInterventionsFa.some((i) => i.includes('انحراف خط وسط دندانی'))).toBe(true)
      expect(report.aestheticInterventionsFa.some((i) => i.includes('قوس صاف'))).toBe(true)
      expect(report.aestheticInterventionsFa.some((i) => i.includes('فضای تکلم سوت‌زنی'))).toBe(true)
    })
  })

  describe('analyzeDigitalSmileDesign (Golden Proportion & DSD)', () => {
    it('identifies ideal central incisor width-to-length ratio (80%) and high golden proportion compliance', () => {
      const input: DsdPatientMeasurements = {
        patientId: 'P-201',
        centralIncisorWidthMm: 8.5,
        centralIncisorLengthMm: 10.6, // Ratio ~ 80.2%
        lateralIncisorApparentWidthMm: 5.25, // Ideal ~ 8.5 * 0.618 = 5.25mm
        canineApparentWidthMm: 3.25,
        midlineDeviationMm: 0.2,
        gingivalDisplayOnFullSmileMm: 1.5,
        targetShade: 'BL1_BLEACH',
      }

      const result = analyzeDigitalSmileDesign(input)

      expect(result.isCentralRatioIdeal).toBe(true)
      expect(result.widthToLengthRatioPercent).toBeGreaterThanOrEqual(75)
      expect(result.widthToLengthRatioPercent).toBeLessThanOrEqual(85)
      expect(result.goldenProportionCompliancePercent).toBeGreaterThanOrEqual(95)
      expect(result.smileLineType).toBe('MEDIUM')
      expect(result.labPrescriptionFa).toContain('BL1_BLEACH')
    })

    it('diagnoses overly wide/square teeth with low ratio (< 75% or > 85%)', () => {
      const inputSquare: DsdPatientMeasurements = {
        patientId: 'P-202',
        centralIncisorWidthMm: 9.5,
        centralIncisorLengthMm: 10.0, // Ratio = 95%
        lateralIncisorApparentWidthMm: 7.0, // High deviation
        canineApparentWidthMm: 4.5,
        midlineDeviationMm: 2.5,
        gingivalDisplayOnFullSmileMm: 4.0, // Gummy
        targetShade: 'A1',
      }

      const result = analyzeDigitalSmileDesign(inputSquare)

      expect(result.isCentralRatioIdeal).toBe(false)
      expect(result.smileLineType).toBe('HIGH_GUMMY')
      expect(result.estheticDiagnosesFa.some((d) => d.includes('مربعی و کوتاه'))).toBe(true)
      expect(result.recommendedProceduresFa.some((r) => r.includes('کراون لنکتنینگ'))).toBe(true)
      expect(result.recommendedProceduresFa.some((r) => r.includes('شیفت خط وسط'))).toBe(true)
    })
  })
})
