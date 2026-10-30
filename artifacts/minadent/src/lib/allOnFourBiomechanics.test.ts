import { describe, it, expect } from 'vitest'
import { evaluateAllOnFourBiomechanics, AllOnFourCasePlan } from './allOnFourBiomechanics'

describe('Full-Mouth All-on-4 / All-on-6 Biomechanics Engine (Malo / Rangert Protocols)', () => {
  it('confirms sound mandibular All-on-4 biomechanics with immediate loading feasibility', () => {
    const plan: AllOnFourCasePlan = {
      patientId: 'PT-AO4-1',
      arch: 'MANDIBLE',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D2',
      implants: [
        {
          id: 'imp-32',
          fdiPosition: 32,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 45,
          isqStability: 75,
          apCoordinateMm: 5.0,
          lateralCoordinateMm: -10,
        },
        {
          id: 'imp-42',
          fdiPosition: 42,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 45,
          isqStability: 74,
          apCoordinateMm: 5.0,
          lateralCoordinateMm: 10,
        },
        {
          id: 'imp-35',
          fdiPosition: 35,
          tiltAngleDegrees: 30,
          insertionTorqueNcm: 50,
          isqStability: 78,
          apCoordinateMm: 15.0,
          lateralCoordinateMm: -20,
        },
        {
          id: 'imp-45',
          fdiPosition: 45,
          tiltAngleDegrees: 30,
          insertionTorqueNcm: 50,
          isqStability: 76,
          apCoordinateMm: 15.0,
          lateralCoordinateMm: 20,
        },
      ],
      plannedDistalCantileverMm: 12.0, // 10mm AP spread * 1.5 = 15mm max permissible
      patientHasParafunctionBruxism: false,
      opposingDentition: 'COMPLETE_DENTURE',
    }

    const assessment = evaluateAllOnFourBiomechanics(plan)

    expect(assessment.isBiomechanicallySound).toBe(true)
    expect(assessment.apSpreadMm).toBe(10.0)
    expect(assessment.maxPermissibleCantileverMm).toBe(15.0)
    expect(assessment.cantileverStatus).toBe('SAFE')
    expect(assessment.immediateLoadingFeasible).toBe(true)
    expect(assessment.totalCumulativeTorqueNcm).toBe(190)
    expect(assessment.averageIsq).toBeGreaterThanOrEqual(75)

    // Check MUA recommendations (0 for anterior, 30 for posterior)
    const antMua = assessment.muaRecommendations.find((m) => m.fdiPosition === 32)
    const postMua = assessment.muaRecommendations.find((m) => m.fdiPosition === 35)
    expect(antMua?.recommendedMuaAngleDegrees).toBe(0)
    expect(postMua?.recommendedMuaAngleDegrees).toBe(30)
  })

  it('detects critical cantilever overload when planned cantilever exceeds permissible threshold', () => {
    const plan: AllOnFourCasePlan = {
      patientId: 'PT-AO4-2',
      arch: 'MAXILLA',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D3',
      implants: [
        {
          id: 'imp-12',
          fdiPosition: 12,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 40,
          isqStability: 70,
          apCoordinateMm: 4.0,
          lateralCoordinateMm: -10,
        },
        {
          id: 'imp-22',
          fdiPosition: 22,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 40,
          isqStability: 70,
          apCoordinateMm: 4.0,
          lateralCoordinateMm: 10,
        },
        {
          id: 'imp-15',
          fdiPosition: 15,
          tiltAngleDegrees: 25,
          insertionTorqueNcm: 40,
          isqStability: 70,
          apCoordinateMm: 12.0,
          lateralCoordinateMm: -20,
        },
        {
          id: 'imp-25',
          fdiPosition: 25,
          tiltAngleDegrees: 25,
          insertionTorqueNcm: 40,
          isqStability: 70,
          apCoordinateMm: 12.0,
          lateralCoordinateMm: 20,
        },
      ],
      plannedDistalCantileverMm: 14.0, // Maxilla 1.0 * AP (8mm) = 8.0mm max permissible
      patientHasParafunctionBruxism: false,
      opposingDentition: 'NATURAL_DENTITION',
    }

    const assessment = evaluateAllOnFourBiomechanics(plan)

    expect(assessment.isBiomechanicallySound).toBe(false)
    expect(assessment.cantileverStatus).toBe('CRITICAL_OVERLOAD')
    expect(assessment.clinicalAlertsFa.some((a) => a.includes('خطر بحرانی شل‌شدن پیچ'))).toBe(true)
  })

  it('rejects immediate loading if any fixture fails to reach 35 N.cm insertion torque', () => {
    const plan: AllOnFourCasePlan = {
      patientId: 'PT-AO4-3',
      arch: 'MANDIBLE',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D3',
      implants: [
        {
          id: 'imp-32',
          fdiPosition: 32,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 20,
          isqStability: 58,
          apCoordinateMm: 5.0,
          lateralCoordinateMm: -10,
        }, // Low torque & ISQ
        {
          id: 'imp-42',
          fdiPosition: 42,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 45,
          isqStability: 70,
          apCoordinateMm: 5.0,
          lateralCoordinateMm: 10,
        },
        {
          id: 'imp-35',
          fdiPosition: 35,
          tiltAngleDegrees: 30,
          insertionTorqueNcm: 45,
          isqStability: 70,
          apCoordinateMm: 15.0,
          lateralCoordinateMm: -20,
        },
        {
          id: 'imp-45',
          fdiPosition: 45,
          tiltAngleDegrees: 30,
          insertionTorqueNcm: 45,
          isqStability: 70,
          apCoordinateMm: 15.0,
          lateralCoordinateMm: 20,
        },
      ],
      plannedDistalCantileverMm: 10.0,
      patientHasParafunctionBruxism: false,
      opposingDentition: 'COMPLETE_DENTURE',
    }

    const assessment = evaluateAllOnFourBiomechanics(plan)

    expect(assessment.immediateLoadingFeasible).toBe(false)
    expect(assessment.clinicalAlertsFa.some((a) => a.includes('کمتر از ۳۵ N.cm'))).toBe(true)
    expect(assessment.prostheticGuidelinesFa.some((g) => g.includes('بارگذاری سنتی تاخیری'))).toBe(true)
  })

  it('flags extreme tilt angles exceeding 45 degrees as uncorrectable by standard MUAs', () => {
    const plan: AllOnFourCasePlan = {
      patientId: 'PT-AO4-4',
      arch: 'MAXILLA',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D2',
      implants: [
        {
          id: 'imp-12',
          fdiPosition: 12,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 45,
          isqStability: 75,
          apCoordinateMm: 4.0,
          lateralCoordinateMm: -10,
        },
        {
          id: 'imp-22',
          fdiPosition: 22,
          tiltAngleDegrees: 0,
          insertionTorqueNcm: 45,
          isqStability: 75,
          apCoordinateMm: 4.0,
          lateralCoordinateMm: 10,
        },
        {
          id: 'imp-15',
          fdiPosition: 15,
          tiltAngleDegrees: 52,
          insertionTorqueNcm: 45,
          isqStability: 75,
          apCoordinateMm: 14.0,
          lateralCoordinateMm: -20,
        }, // 52 degrees > 45
        {
          id: 'imp-25',
          fdiPosition: 25,
          tiltAngleDegrees: 30,
          insertionTorqueNcm: 45,
          isqStability: 75,
          apCoordinateMm: 14.0,
          lateralCoordinateMm: 20,
        },
      ],
      plannedDistalCantileverMm: 8.0,
      patientHasParafunctionBruxism: false,
      opposingDentition: 'COMPLETE_DENTURE',
    }

    const assessment = evaluateAllOnFourBiomechanics(plan)

    expect(assessment.isBiomechanicallySound).toBe(false)
    expect(assessment.clinicalAlertsFa.some((a) => a.includes('بیش از ۴۵ درجه'))).toBe(true)
  })
})
