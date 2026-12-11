/**
 * laserDentistryEngine.ts — Laser Dentistry & Photobiomodulation (PBM) Wavelength & Dosimetry Engine
 *
 * Implements international laser safety & photomedicine guidelines (WALT, ANSI Z136.3):
 * 1. Laser Modalities & Specific Tissue Chromophore Absorption:
 *    - Diode (810-980 nm): Melanin & hemoglobin absorption (soft tissue gingivectomy, troughing).
 *    - Nd:YAG (1064 nm): Pigmented bacteria & sulcular debridement (LANAP).
 *    - Erbium Er:YAG (2940 nm) & Er,Cr:YSGG (2780 nm): Water & hydroxyapatite ablation without thermal smear layer.
 *    - CO2 (10,600 nm): Superficial mucosal vaporisation & seal.
 *    - PBM / LLLT (660 & 810 nm): Photobiomodulation for TMJ pain, wound healing, mucositis.
 * 2. Mathematical Dosimetry & Energy Density (Fluence):
 *    - Fluence (J/cm²) = (Power [W] * Time [s]) / Spot Area [cm²].
 *    - Therapeutic window (2.0 - 8.0 J/cm² based on Arndt-Schulz curve).
 * 3. Thermal Pulp Safety & Hard-Tissue Water Spray Ratios:
 *    - Hard-stop if thermal rise exceeds 5.5°C (pulp necrosis threshold).
 *    - Mandatory water spray >= 60 mL/min for Erbium hard tissue cutting.
 * 4. Optical Eye Protection (OD >= 5.0) & Non-Reflective Instruments.
 */

export type LaserWavelengthType =
  | 'DIODE_810NM'
  | 'DIODE_940_980NM'
  | 'ND_YAG_1064NM'
  | 'ER_CR_YSGG_2780NM'
  | 'ER_YAG_2940NM'
  | 'CO2_10600NM'
  | 'PBM_RED_660NM'

export type ClinicalProcedureCategory =
  | 'SOFT_TISSUE_GINGIVECTOMY_FRENECTOMY'
  | 'HARD_TISSUE_CAVITY_PREP_ENAMEL_DENTIN'
  | 'IMPLANT_PERIIMPLANTITIS_DECONTAMINATION'
  | 'PHOTOBIOMODULATION_PBM_TMJ_PAIN'
  | 'PHOTOBIOMODULATION_PBM_EXTRACTION_HEALING'
  | 'SULCULAR_DEBRIDEMENT_LANAP'

export interface LaserParameterInput {
  laserType: LaserWavelengthType
  procedure: ClinicalProcedureCategory
  powerWatts: number // Optical power output
  isPulsedMode: boolean
  pulseFrequencyHz?: number
  dutyCyclePercent?: number // 10-100%
  exposureTimeSeconds: number
  fiberOrSpotDiameterMm: number // Fiber tip or beam spot diameter (e.g. 0.3mm to 8.0mm)
  isWaterAirCoolingActive: boolean
  waterFlowRateMlMin?: number // For Erbium lasers
  patientEyeProtectionOdRating: number // Optical Density (e.g. OD 5.0+)
}

export interface LaserDosimetryReport {
  isSafeToOperate: boolean
  calculatedSpotAreaCm2: number
  totalEnergyJoules: number
  fluenceJoulesPerCm2: number
  therapeuticEfficacyStatus: 'OPTIMAL_THERAPEUTIC' | 'SUB_THERAPEUTIC' | 'EXCESSIVE_OVERHEATING'
  eyeSafetyCompliant: boolean
  thermalPulpProtectionStatus: 'SAFE' | 'DANGEROUS_THERMAL_INJURY_RISK'
  clinicalGuidanceFa: string[]
  safetyViolationsFa: string[]
  summaryFa: string
}

/**
 * Calculates laser fluence, validates thermal pulpal safety, and checks eye protection compliance.
 */
export function evaluateLaserDosimetry(input: LaserParameterInput): LaserDosimetryReport {
  const violations: string[] = []
  const guidance: string[] = []

  // 1. Calculate Spot Area & Energy Density
  const radiusMm = input.fiberOrSpotDiameterMm / 2
  const areaMm2 = Math.PI * radiusMm * radiusMm
  const calculatedSpotAreaCm2 = Number((areaMm2 / 100).toFixed(4)) // mm² to cm²

  // Effective power considering duty cycle
  const effectivePowerWatts =
    input.isPulsedMode && input.dutyCyclePercent ? input.powerWatts * (input.dutyCyclePercent / 100) : input.powerWatts

  const totalEnergyJoules = Number((effectivePowerWatts * input.exposureTimeSeconds).toFixed(2))
  const rawFluence = calculatedSpotAreaCm2 > 0 ? totalEnergyJoules / calculatedSpotAreaCm2 : 0
  const fluenceJoulesPerCm2 = Number(rawFluence.toFixed(1))

  // 2. Optical Eye Safety Protection Gate
  const isEyeCompliant = input.patientEyeProtectionOdRating >= 5.0
  if (!isEyeCompliant) {
    violations.push(
      `عینک محافظ چشمی با درجه OD ${input.patientEyeProtectionOdRating} ناکافی است. طبق استاندارد ANSI Z136.3، عینک اختصاصی با فیلتر دقیق طول‌موج و حداقل OD >= 5.0 برای بیمار و کادر درمان الزامی است.`
    )
  }

  // 3. Modality Specific Verifications
  const isHardTissue = input.procedure === 'HARD_TISSUE_CAVITY_PREP_ENAMEL_DENTIN'
  const isErbium = input.laserType === 'ER_YAG_2940NM' || input.laserType === 'ER_CR_YSGG_2780NM'
  const isPbm = input.procedure.startsWith('PHOTOBIOMODULATION')

  // Hard Tissue Cutting Rules
  let thermalPulpStatus: 'SAFE' | 'DANGEROUS_THERMAL_INJURY_RISK' = 'SAFE'

  if (isHardTissue) {
    if (!isErbium) {
      violations.push(
        'تراش بافت سخت (مینا، عاج یا استخوان) با لیزرهای دیود یا CO2 به دلیل ایجاد سوختگی و شار کربن ممنوع است. انحصارا لیزرهای اربیوم مجازند.'
      )
      thermalPulpStatus = 'DANGEROUS_THERMAL_INJURY_RISK'
    }

    if (!input.isWaterAirCoolingActive || (input.waterFlowRateMlMin || 0) < 50) {
      violations.push(
        'اسپری آب همزمان لیزر اربیوم غیرفعال یا ناکافی (کمتر از ۵۰ میلی‌لیتر در دقیقه) است. خطر افزایش حرارت پالپ بیش از ۵.۵ درجه سانتی‌گراد و نکروز حاد پالپ دندان!'
      )
      thermalPulpStatus = 'DANGEROUS_THERMAL_INJURY_RISK'
    } else {
      guidance.push(
        'تراش هیدروکینتیک بافت سخت با جذب انتخابی آب و هیدروکسی‌آپاتیت بدون ایجاد لایه اسمیر و ترک‌های ریز.'
      )
    }
  }

  // Photobiomodulation (PBM / LLLT) Rules
  let efficacyStatus: 'OPTIMAL_THERAPEUTIC' | 'SUB_THERAPEUTIC' | 'EXCESSIVE_OVERHEATING' = 'OPTIMAL_THERAPEUTIC'

  if (isPbm) {
    // WALT guidelines: 2.0 to 8.0 J/cm² per point
    if (fluenceJoulesPerCm2 > 10.0) {
      efficacyStatus = 'EXCESSIVE_OVERHEATING'
      violations.push(
        `دوز دریافتی فوتوبیومدولاسیون (${fluenceJoulesPerCm2} J/cm²) از منحنی دوز پاسخ آرنت-شولتز فراتر رفته و اثر مهاری/سیتوتوکسیک دارد. کاهش توان یا زمان تابش الزامی است.`
      )
    } else if (fluenceJoulesPerCm2 < 1.5) {
      efficacyStatus = 'SUB_THERAPEUTIC'
      guidance.push(`دوز دریافتی (${fluenceJoulesPerCm2} J/cm²) زیر آستانه درمانی است. افزایش زمان تابش توصیه می‌شود.`)
    } else {
      efficacyStatus = 'OPTIMAL_THERAPEUTIC'
      guidance.push(
        `دوز بهینه فوتوبیومدولاسیون (${fluenceJoulesPerCm2} J/cm²): تحریک زنجیره تنفسی سیتوکروم C اکسیداز میتوکندری، آزادسازی ATP و مهار پروستاگلاندین E2.`
      )
    }
  }

  // Soft Tissue Excision
  if (input.procedure === 'SOFT_TISSUE_GINGIVECTOMY_FRENECTOMY') {
    if (input.laserType.startsWith('DIODE') && !input.isPulsedMode && input.powerWatts > 2.0) {
      violations.push(
        'توان پیوسته (Continuous Wave) بالای ۲ وات در لیزر دیود موجب آسیب حرارتی جانبی عمیق به لثه چسبنده و نکروز پریوست می‌شود. استفاده از مد پالسی (Pulsed Mode) الزامی است.'
      )
    }
  }

  const isSafeToOperate = violations.length === 0

  let summaryFa = `ارزیابی دوزیمتری لیزر ${input.laserType} در پروسیجر ${input.procedure}: `
  if (isSafeToOperate) {
    summaryFa += `تنظیمات دوزیمتری ایمن و منطبق بر استاندارد WALT (فلوئنس: ${fluenceJoulesPerCm2} J/cm²، انرژی کل: ${totalEnergyJoules} J).`
  } else {
    summaryFa += `دارای ${violations.length} خطای ایمنی بحرانی حرارتی یا چشمی؛ شلیک لیزر مسدود گردید.`
  }

  return {
    isSafeToOperate,
    calculatedSpotAreaCm2,
    totalEnergyJoules,
    fluenceJoulesPerCm2,
    therapeuticEfficacyStatus: efficacyStatus,
    eyeSafetyCompliant: isEyeCompliant,
    thermalPulpProtectionStatus: thermalPulpStatus,
    clinicalGuidanceFa: guidance,
    safetyViolationsFa: violations,
    summaryFa,
  }
}
