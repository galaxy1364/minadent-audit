import { describe, it, expect } from 'vitest'
import { evaluateEndodonticIrrigationSafety, EndodonticIrrigationInput } from './endodonticIrrigationSafetyEngine'

describe('Endodontic Irrigation & Hypochlorite Safety Engine (AAE Guidelines)', () => {
  it('confirms 100% safe protocol with 2.0mm apical buffer, side-vented needle and ultrasonic activation', () => {
    const input: EndodonticIrrigationInput = {
      patientId: 'PT-ENDO-1',
      toothFdi: 16,
      workingLengthMm: 21.0,
      needleInsertionDepthMm: 19.0, // 2.0mm buffer
      needleTipDesign: 'SIDE_VENTED_SAFETY',
      isNeedleBindingOrWedgedInCanal: false,
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_5_PERCENT',
      secondaryIrrigant: 'EDTA_17_PERCENT',
      isIntermediateSalineFlushPlanned: true,
      isPassiveUltrasonicActivationPlanned: true,
      isApicalForamenOpenOrResorbed: false,
    }

    const report = evaluateEndodonticIrrigationSafety(input)

    expect(report.isIrrigationProtocolSafe).toBe(true)
    expect(report.apicalSafetyBufferMm).toBe(2.0)
    expect(report.needleSafetyStatus).toBe('SAFE_SIDE_VENTED')
    expect(report.isToxicPcaPrecipitateRisk).toBe(false)
    expect(report.activationProtocolFa).toContain('PUI')
    expect(report.smearLayerDebridementGuidanceFa).toContain('EDTA')
    expect(report.criticalSafetyHardStopsFa.length).toBe(0)
  })

  it('triggers critical hard stop for toxic Parachloroaniline (PCA) when mixing NaOCl and Chlorhexidine without saline wash', () => {
    const input: EndodonticIrrigationInput = {
      patientId: 'PT-ENDO-2',
      toothFdi: 21,
      workingLengthMm: 22.0,
      needleInsertionDepthMm: 20.0,
      needleTipDesign: 'SIDE_VENTED_SAFETY',
      isNeedleBindingOrWedgedInCanal: false,
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_2_5_PERCENT',
      secondaryIrrigant: 'CHLORHEXIDINE_2_PERCENT',
      isIntermediateSalineFlushPlanned: false, // Critical failure!
      isPassiveUltrasonicActivationPlanned: false,
      isApicalForamenOpenOrResorbed: false,
    }

    const report = evaluateEndodonticIrrigationSafety(input)

    expect(report.isIrrigationProtocolSafe).toBe(false)
    expect(report.isToxicPcaPrecipitateRisk).toBe(true)
    expect(report.criticalSafetyHardStopsFa.some((h) => h.includes('پاراکلروآنیلین (PCA)'))).toBe(true)
  })

  it('detects wedged needle binding and returns immediate Hypochlorite Accident Rescue Protocol', () => {
    const input: EndodonticIrrigationInput = {
      patientId: 'PT-ENDO-3',
      toothFdi: 36,
      workingLengthMm: 20.0,
      needleInsertionDepthMm: 19.5, // Buffer < 1.0mm
      needleTipDesign: 'OPEN_ENDED_FLAT',
      isNeedleBindingOrWedgedInCanal: true, // Wedged!
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_5_PERCENT',
      secondaryIrrigant: 'STERILE_SALINE',
      isIntermediateSalineFlushPlanned: true,
      isPassiveUltrasonicActivationPlanned: false,
      isApicalForamenOpenOrResorbed: false,
    }

    const report = evaluateEndodonticIrrigationSafety(input)

    expect(report.isIrrigationProtocolSafe).toBe(false)
    expect(report.needleSafetyStatus).toBe('CRITICAL_EXTRUSION_HAZARD')
    expect(report.criticalSafetyHardStopsFa.some((h) => h.includes('Needle Binding'))).toBe(true)
    expect(report.hypochloriteAccidentEmergencyProtocolFa).toBeDefined()
    expect(report.hypochloriteAccidentEmergencyProtocolFa!.some((s) => s.includes('NaOCl Accident Management'))).toBe(
      true
    )
  })

  it('flags open-ended needle on an immature root with open apex as critical extrusion hazard', () => {
    const input: EndodonticIrrigationInput = {
      patientId: 'PT-ENDO-4',
      toothFdi: 11,
      workingLengthMm: 18.0,
      needleInsertionDepthMm: 16.5,
      needleTipDesign: 'OPEN_ENDED_BEVELED',
      isNeedleBindingOrWedgedInCanal: false,
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_2_5_PERCENT',
      secondaryIrrigant: 'STERILE_SALINE',
      isIntermediateSalineFlushPlanned: true,
      isPassiveUltrasonicActivationPlanned: false,
      isApicalForamenOpenOrResorbed: true, // Open apex
    }

    const report = evaluateEndodonticIrrigationSafety(input)

    expect(report.isIrrigationProtocolSafe).toBe(false)
    expect(report.needleSafetyStatus).toBe('CRITICAL_EXTRUSION_HAZARD')
    expect(report.criticalSafetyHardStopsFa.some((h) => h.includes('Open-ended'))).toBe(true)
  })
})
