import { describe, it, expect } from 'vitest'
import { evaluateDigitalOcclusion, TScanOcclusalRecordingInput } from './digitalOcclusionTScanEngine'

describe('Item 6: Digital Occlusion T-Scan & DTR Studio', () => {
  it('confirms balanced occlusion with ideal 50/50 distribution and rapid disclusion time (< 0.40s)', () => {
    const input: TScanOcclusalRecordingInput = {
      patientId: 'PAT-OC-1',
      leftSideForcePercentage: 49.5,
      rightSideForcePercentage: 50.5,
      anteriorForcePercentage: 10.0, // Ideal 8-12%
      posteriorForcePercentage: 90.0,
      rightLateralDisclusionTimeSeconds: 0.32,
      leftLateralDisclusionTimeSeconds: 0.28,
      protrusiveDisclusionTimeSeconds: 0.3,
      individualToothForces: [
        { toothFdi: 16, percentageOfTotalForce: 12.0, hasPorcelainRestorationOrImplant: false },
        { toothFdi: 26, percentageOfTotalForce: 11.5, hasPorcelainRestorationOrImplant: false },
        { toothFdi: 17, percentageOfTotalForce: 14.0, hasPorcelainRestorationOrImplant: false },
        { toothFdi: 27, percentageOfTotalForce: 13.0, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: false,
    }

    const report = evaluateDigitalOcclusion(input)

    expect(report.isOcclusalBalanceHarmonious).toBe(true)
    expect(report.isForceSpikeDetected).toBe(false)
    expect(report.isDtrTherapyIndicated).toBe(false)
    expect(report.forceBalanceStatusFa).toContain('تعادل کامل و متقارن')
    expect(report.disclusionTimeDiagnosisFa).toContain('زمان دیسکلوژن ایده‌آل')
  })

  it('detects acute force spike (> 20%) on an implant restoration and prescribes coronoplasty', () => {
    const input: TScanOcclusalRecordingInput = {
      patientId: 'PAT-OC-2',
      leftSideForcePercentage: 62.0, // High imbalance
      rightSideForcePercentage: 38.0,
      anteriorForcePercentage: 8.0,
      posteriorForcePercentage: 92.0,
      rightLateralDisclusionTimeSeconds: 0.35,
      leftLateralDisclusionTimeSeconds: 0.38,
      protrusiveDisclusionTimeSeconds: 0.35,
      individualToothForces: [
        { toothFdi: 26, percentageOfTotalForce: 28.5, hasPorcelainRestorationOrImplant: true }, // Spike > 20%
        { toothFdi: 27, percentageOfTotalForce: 12.0, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: false,
    }

    const report = evaluateDigitalOcclusion(input)

    expect(report.isOcclusalBalanceHarmonious).toBe(false)
    expect(report.isForceSpikeDetected).toBe(true)
    expect(report.highestForceToothFdi).toBe(26)
    expect(report.highestForcePercent).toBe(28.5)
    expect(report.occlusalTraumaRiskAlertsFa.some((a) => a.includes('Force Spike') && a.includes('26'))).toBe(true)
    expect(report.clinicalCoronoplastyGuidanceFa.some((g) => g.includes('تعدیل انتخابی اکلوژن'))).toBe(true)
  })

  it('diagnoses prolonged disclusion time (>= 0.50s) and indicates Kerstein DTR Therapy', () => {
    const input: TScanOcclusalRecordingInput = {
      patientId: 'PAT-OC-3',
      leftSideForcePercentage: 51.0,
      rightSideForcePercentage: 49.0,
      anteriorForcePercentage: 12.0,
      posteriorForcePercentage: 88.0,
      rightLateralDisclusionTimeSeconds: 0.85, // Highly prolonged
      leftLateralDisclusionTimeSeconds: 0.72,
      protrusiveDisclusionTimeSeconds: 0.65,
      individualToothForces: [
        { toothFdi: 16, percentageOfTotalForce: 12.0, hasPorcelainRestorationOrImplant: false },
        { toothFdi: 26, percentageOfTotalForce: 11.0, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: true,
    }

    const report = evaluateDigitalOcclusion(input)

    expect(report.isDtrTherapyIndicated).toBe(true)
    expect(report.disclusionTimeDiagnosisFa).toContain('زمان دیسکلوژن به شدت طولانی')
    expect(report.clinicalCoronoplastyGuidanceFa.some((c) => c.includes('DTR Therapy'))).toBe(true)
  })

  it('flags anterior hyper-loading (> 18%) risk of abfraction and porcelain fracture', () => {
    const input: TScanOcclusalRecordingInput = {
      patientId: 'PAT-OC-4',
      leftSideForcePercentage: 50.0,
      rightSideForcePercentage: 50.0,
      anteriorForcePercentage: 24.5, // Severe anterior overload
      posteriorForcePercentage: 75.5,
      rightLateralDisclusionTimeSeconds: 0.35,
      leftLateralDisclusionTimeSeconds: 0.35,
      protrusiveDisclusionTimeSeconds: 0.35,
      individualToothForces: [
        { toothFdi: 11, percentageOfTotalForce: 12.0, hasPorcelainRestorationOrImplant: true },
        { toothFdi: 21, percentageOfTotalForce: 12.5, hasPorcelainRestorationOrImplant: true },
      ],
      hasMyofascialTmdHeadaches: false,
    }

    const report = evaluateDigitalOcclusion(input)

    expect(report.isOcclusalBalanceHarmonious).toBe(false)
    expect(report.occlusalTraumaRiskAlertsFa.some((a) => a.includes('بارگذاری شدید و غیرطبیعی دندان‌های قدامی'))).toBe(
      true
    )
  })
})
