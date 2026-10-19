/**
 * sterilizationTracking.ts — CDC & ADA Infection Control Autoclave Tracking Engine
 *
 * Implements dental infection control standards (CDC, ADA, Ministry of Health):
 * 1. Autoclave Class B Vacuum Sterilization Cycles (134°C / 121°C, 2.1 bar, holding time).
 * 2. Weekly Biological Indicator Spore Tests (Geobacillus stearothermophilus) logging.
 * 3. Daily Bowie-Dick & Helix steam penetration tests.
 * 4. Traceable Sterile Pouch Barcode Tracking: Links instruments directly to patient treatment encounters.
 * 5. Instant Recall Query: Identifies all patients treated from an implicated autoclave cycle.
 */

export interface AutoclaveCycleRecord {
  cycleId: string
  autoclaveMachineId: string
  cycleNumber: number
  program: 'B_134_WRAPPED' | 'B_121_PLASTIC' | 'PRION_134' | 'BOWIE_DICK_TEST'
  temperatureCelsius: number
  pressureBar: number
  holdTimeMinutes: number
  sterilizationDate: string
  operatorName: string
  chemicalIndicatorPassed: boolean
  biologicalIndicatorPassed?: boolean
  status: 'passed' | 'failed' | 'quarantined'
  sterilizedPouchIds: string[]
}

export interface InstrumentPouchBarcode {
  pouchBarcode: string
  cycleId: string
  instrumentSetType: 'SURGERY_KIT' | 'IMPLANT_CASSETTE' | 'ENDO_FILES' | 'DIAGNOSTIC_TRAY'
  sterilizationDate: string
  expirationDate: string // Typically 30 to 180 days based on pouch standard
  isExpired: boolean
  usedInPatientEncounterId?: string
}

/**
 * Validates a sterilization autoclave cycle against international Class B criteria.
 */
export function validateSterilizationCycle(cycle: Omit<AutoclaveCycleRecord, 'status'>): AutoclaveCycleRecord {
  let passed = true

  // Temperature check
  if (cycle.program.includes('134') && cycle.temperatureCelsius < 134.0) {
    passed = false
  } else if (cycle.program.includes('121') && cycle.temperatureCelsius < 121.0) {
    passed = false
  }

  // Pressure check (Standard 2.0 to 2.2 bar for 134°C)
  if (cycle.program.includes('134') && cycle.pressureBar < 2.0) {
    passed = false
  }

  // Duration holding time check
  if (cycle.holdTimeMinutes < 3.5 && cycle.program.includes('134')) {
    passed = false
  }

  // Chemical indicator
  if (!cycle.chemicalIndicatorPassed) {
    passed = false
  }

  // Biological indicator check if present
  if (cycle.biologicalIndicatorPassed === false) {
    passed = false
  }

  return {
    ...cycle,
    status: passed ? 'passed' : 'quarantined',
  }
}

/**
 * Generates traceable instrument pack barcodes for a validated cycle.
 */
export function generateSterilePouchBarcodes(
  cycleId: string,
  setTypes: InstrumentPouchBarcode['instrumentSetType'][],
  sterilizationDate = new Date().toISOString()
): InstrumentPouchBarcode[] {
  const dateObj = new Date(sterilizationDate)
  const expDateObj = new Date(dateObj)
  expDateObj.setDate(expDateObj.getDate() + 90) // 90 days validity

  return setTypes.map((type, idx) => ({
    pouchBarcode: `PK-${cycleId.slice(-6)}-${type.slice(0, 3)}-${String(idx + 1).padStart(3, '0')}`,
    cycleId,
    instrumentSetType: type,
    sterilizationDate,
    expirationDate: expDateObj.toISOString(),
    isExpired: false,
  }))
}

/**
 * Performs a recall investigation to locate all patients exposed to a specific autoclave cycle.
 */
export function traceCyclePatients(
  implicatedCycleId: string,
  allPouches: InstrumentPouchBarcode[]
): { totalPacks: number; recalledEncounters: string[]; requiresNotification: boolean } {
  const matches = allPouches.filter((p) => p.cycleId === implicatedCycleId && p.usedInPatientEncounterId)
  const encounters = matches.map((m) => m.usedInPatientEncounterId!).filter(Boolean)

  return {
    totalPacks: matches.length,
    recalledEncounters: Array.from(new Set(encounters)),
    requiresNotification: encounters.length > 0,
  }
}
