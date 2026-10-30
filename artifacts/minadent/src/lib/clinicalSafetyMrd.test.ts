import { describe, it, expect } from 'vitest'
import { calculateLocalAnestheticMrd } from './drugSafety'

describe('Local Anesthetic MRD & Epinephrine Cardiac Safety Calculator (Malamed / ADA)', () => {
  it('calculates safe dose for Lidocaine 2% with 1:100,000 Epinephrine in a healthy 70kg adult', () => {
    const result = calculateLocalAnestheticMrd({
      agent: 'lidocaine_2_epi_100k',
      patientWeightKg: 70,
      isCardiacRiskAsa3Or4: false,
    })

    expect(result.agentNameFa).toContain('لیدوکائین ۲٪')
    expect(result.patientWeightKg).toBe(70)
    // 70 * 4.4 = 308mg capped at 300mg absolute max
    expect(result.maxSafeDoseMg).toBe(300)
    expect(result.mgPerCartridge).toBe(36)
    // 300 / 36 = 8 cartridges by weight
    expect(result.maxCartridgesByWeight).toBe(8)
    // Healthy epi limit 0.20mg / 0.018mg = 11 cartridges
    expect(result.maxCartridgesByEpinephrine).toBe(11)
    expect(result.absoluteSafeCartridges).toBe(8)
    expect(result.isCardiacRiskRestricted).toBe(false)
  })

  it('strictly restricts cartridges to 2 for cardiac risk patients (ASA III/IV) receiving Epinephrine', () => {
    const result = calculateLocalAnestheticMrd({
      agent: 'lidocaine_2_epi_100k',
      patientWeightKg: 85,
      isCardiacRiskAsa3Or4: true, // Cardiac ceiling: 0.04 mg epinephrine
    })

    expect(result.epinephrineLimitMg).toBe(0.04)
    // 0.04 / 0.018 = 2.22 -> floor is 2 cartridges
    expect(result.maxCartridgesByEpinephrine).toBe(2)
    expect(result.absoluteSafeCartridges).toBe(2)
    expect(result.isCardiacRiskRestricted).toBe(true)
    expect(result.clinicalWarningsFa.some((w) => w.includes('محدودیت قلبی-عروقی (ASA III/IV)'))).toBe(true)
  })

  it('calculates Articaine 4% 1:100,000 with 7.0 mg/kg Malamed ceiling', () => {
    const result = calculateLocalAnestheticMrd({
      agent: 'articaine_4_epi_100k',
      patientWeightKg: 60,
      isCardiacRiskAsa3Or4: false,
    })

    expect(result.agentNameFa).toContain('آرتیکائین ۴٪')
    // 60 * 7.0 = 420mg
    expect(result.maxSafeDoseMg).toBe(420)
    expect(result.mgPerCartridge).toBe(72)
    // 420 / 72 = 5 cartridges
    expect(result.maxCartridgesByWeight).toBe(5)
    expect(result.absoluteSafeCartridges).toBe(5)
  })

  it('warns and calculates conservative limits for pediatric / low weight patients (< 30kg)', () => {
    const childWeightKg = 20
    const result = calculateLocalAnestheticMrd({
      agent: 'lidocaine_2_epi_100k',
      patientWeightKg: childWeightKg,
      isCardiacRiskAsa3Or4: false,
    })

    // 20 * 4.4 = 88mg
    expect(result.maxSafeDoseMg).toBe(88)
    // 88 / 36 = 2 cartridges
    expect(result.absoluteSafeCartridges).toBe(2)
    expect(result.clinicalWarningsFa.some((w) => w.includes('بیمار اطفال/وزن کم'))).toBe(true)
  })

  it('supports plain Mepivacaine 3% without vasoconstrictor (no epinephrine restriction)', () => {
    const result = calculateLocalAnestheticMrd({
      agent: 'mepivacaine_3_plain',
      patientWeightKg: 70,
      isCardiacRiskAsa3Or4: true, // Mepivacaine plain has 0 epi, so cardiac epi constraint does not apply
    })

    expect(result.epinephrinePerCartridgeMg).toBe(0)
    expect(result.maxCartridgesByEpinephrine).toBe(99)
    // 70 * 4.4 = 308mg capped at 300mg / 54mg = 5 cartridges
    expect(result.absoluteSafeCartridges).toBe(5)
    expect(result.isCardiacRiskRestricted).toBe(false)
  })
})
