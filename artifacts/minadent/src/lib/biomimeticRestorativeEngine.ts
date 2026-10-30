/**
 * biomimeticRestorativeEngine.ts — Restorative Biomimetic Dentistry & C-Factor Cavity Stress Engine
 *
 * Implements modern adhesive & biomimetic dentistry protocols (Alleman-Deliperi, Magne, Feilzer):
 * 1. Feilzer C-Factor (Cavity Configuration) Stress Calculation:
 *    - C-Factor = Bonded Walls / Unbonded (Free) Walls.
 *    - Class I (5.0 - Extreme polymerization shrinkage stress).
 *    - Class II MO/DO (2.0), Class II MOD (1.0), Class V (4.0).
 * 2. Deep Margin Elevation (DME) vs Surgical Crown Lengthening:
 *    - Subgingival margin relocation when distance to crestal bone is >= 2.0 mm (preserving biological width).
 *    - Hard-stop for surgical crown lengthening if biological width is violated (< 2.0 mm).
 * 3. Cuspal Protection & Wall Thickness Rules:
 *    - Wall thickness < 2.0 mm indicates cuspal reduction and biomimetic overlay/onlay.
 *    - Wall thickness < 1.0 mm carries extreme fracture risk.
 * 4. Biomimetic Stress-Reducing Execution Steps:
 *    - Immediate Dentin Sealing (IDS) on clean dentin.
 *    - Resin Coating with 5-minute decoupling with time.
 *    - Polyethylene fiber reinforcement (Ribbond / EverX) on pulpal floor.
 *    - Oblique incremental layering (<= 1.5 mm).
 */

export type CavityClassType = 'CLASS_I' | 'CLASS_II_MO' | 'CLASS_II_DO' | 'CLASS_II_MOD' | 'CLASS_V' | 'CLASS_IV'

export interface CavityDimensionInput {
  toothFdi: number // e.g. 16, 26, 36, 46
  cavityClass: CavityClassType
  cavityDepthMm: number // Depth from occlusal surface to pulpal floor
  isVitalTooth: boolean
  minimumRemainingWallThicknessMm: number // Thinnest remaining axial cusp wall
  gingivalMarginRelationToBoneCrestMm: number // Distance from gingival cavosurface margin to alveolar crest (Normal >= 2.0mm)
  hasHeavyOcclusalFacetWear: boolean
}

export interface BiomimeticProtocolReport {
  cFactor: number
  polymerizationStressLevel: 'EXTREME_STRESS' | 'HIGH_STRESS' | 'MODERATE_STRESS' | 'LOW_STRESS'
  isDeepMarginElevationIndicated: boolean
  requiresSurgicalCrownLengthening: boolean
  requiresCuspalCoverageOverlay: boolean
  recommendedRestorationTypeFa: string
  biomimeticStepsFa: string[]
  clinicalWarningsFa: string[]
  summaryFa: string
}

/**
 * Evaluates cavity geometry, calculates the Feilzer C-Factor, and specifies biomimetic restorative steps.
 */
export function evaluateBiomimeticRestorativePlan(input: CavityDimensionInput): BiomimeticProtocolReport {
  const warnings: string[] = []
  const steps: string[] = []

  // 1. Feilzer C-Factor Calculation
  let bondedWalls = 5
  let unbondedWalls = 1

  switch (input.cavityClass) {
    case 'CLASS_I':
      bondedWalls = 5 // Mesial, Distal, Buccal, Lingual, Pulpal
      unbondedWalls = 1 // Occlusal
      break
    case 'CLASS_II_MO':
    case 'CLASS_II_DO':
      bondedWalls = 4 // 1 proximal missing
      unbondedWalls = 2 // Occlusal + 1 Proximal
      break
    case 'CLASS_II_MOD':
      bondedWalls = 3 // Buccal, Lingual, Pulpal
      unbondedWalls = 3 // Mesial, Distal, Occlusal
      break
    case 'CLASS_V':
      bondedWalls = 4 // Incisal/Occlusal, Gingival, Mesial, Distal
      unbondedWalls = 1 // Facial
      break
    case 'CLASS_IV':
      bondedWalls = 2 // Pulpal, Gingival
      unbondedWalls = 4
      break
  }

  const cFactor = Number((bondedWalls / unbondedWalls).toFixed(1))

  let stressLevel: 'EXTREME_STRESS' | 'HIGH_STRESS' | 'MODERATE_STRESS' | 'LOW_STRESS' = 'MODERATE_STRESS'
  if (cFactor >= 4.0) {
    stressLevel = 'EXTREME_STRESS'
    warnings.push(
      `ضریب هندسی حفره (C-Factor = ${cFactor}) بسیار بالا است! خطر شدید ایجاد تنش‌های انقباض پلیمریزاسیون، گپ در کف حفره و حساسیت پس از درمان (Post-op Sensitivity).`
    )
  } else if (cFactor >= 2.0) {
    stressLevel = 'HIGH_STRESS'
  } else if (cFactor >= 1.0) {
    stressLevel = 'MODERATE_STRESS'
  } else {
    stressLevel = 'LOW_STRESS'
  }

  // 2. Deep Margin Elevation (DME) vs Crown Lengthening
  let isDmeIndicated = false
  let requiresCrownLengthening = false

  if (input.gingivalMarginRelationToBoneCrestMm < 2.0) {
    requiresCrownLengthening = true
    warnings.push(
      `فاصله مارژین جینجیوال تا کرست استخوان (${input.gingivalMarginRelationToBoneCrestMm}mm) کمتر از ۲ میلی‌متر است. نقض پهنای بیولوژیک (Biological Width Violation). الزام قطعی جراحی افزایش طول تاج (Crown Lengthening) پیش از ترمیم.`
    )
  } else if (input.gingivalMarginRelationToBoneCrestMm <= 3.0 && input.cavityClass.includes('CLASS_II')) {
    isDmeIndicated = true
    steps.push(
      'اجرای پروتکل بالابردن مارژین عمیق (Deep Margin Elevation - DME) با ماتریس مقطعی، وج منحنی و کامپوزیت میکروهیبرید گرم‌شده یا فلو قابل اتکا.'
    )
  }

  // 3. Cuspal Coverage Rules
  let requiresCuspalCoverage = false
  if (input.minimumRemainingWallThicknessMm < 1.0) {
    requiresCuspalCoverage = true
    warnings.push(
      `ضخامت دیواره باقیمانده دندان کمتر از ۱ میلی‌متر (${input.minimumRemainingWallThicknessMm}mm) است. خطر قطعی شکست فاجعه‌بار عاج و ریشه زیر لودینگ جونده!`
    )
  } else if (input.minimumRemainingWallThicknessMm < 2.0) {
    requiresCuspalCoverage = true
    warnings.push(
      `ضخامت دیواره (${input.minimumRemainingWallThicknessMm}mm) کمتر از ۲ میلی‌متر است: تراش کوسپ به میزان ۲ میلی‌متر و پوشش کامل با اونلی/اورلی بیومیمتیک الزامی است.`
    )
  }

  // 4. Biomimetic Steps
  if (input.isVitalTooth) {
    steps.push(
      'مهر و موم فوری عاج (Immediate Dentin Sealing - IDS): اپلای فوری باندینگ عاجی طلایی نسل ۴ (OptiBond FL) بلافاصله پس از تراش عاج تازه.'
    )
  }
  steps.push(
    'پوشش رزینی و زمان‌دهی جداسازی (Resin Coating & Decoupling with Time): انتظار به مدت ۵ دقیقه جهت بلوغ لایه هیبرید بدون اعمال استرس انقباضی.'
  )

  if (input.cavityDepthMm >= 4.0 || input.hasHeavyOcclusalFacetWear) {
    steps.push(
      'قرار دادن لایه الیاف پلی‌اتیلن متراکم (Ribbond / EverX Flow) در کف حفره پالپال جهت مهار تنش‌های کششی و تقلید از اتصال مینا-عاج (DEJ).'
    )
  }

  steps.push(
    'لایه‌گذاری قطری تدریجی (Incremental Oblique Layering) با گوه‌های کامپوزیتی کمتر از ۱.۵ میلی‌متر جهت به حداقل رساندن C-Factor موثر.'
  )

  let recommendedRestorationTypeFa = 'ترمیم مستقیم کامپوزیت بیومیمتیک با لایه‌گذاری چندمرحله‌ای'
  if (requiresCuspalCoverage) {
    recommendedRestorationTypeFa =
      'اونلی/اورلی بیومیمتیک سرامیکی فلدسپاتیک یا لیتیم دی‌سیلیکات (CAD/CAM Overlay) با حفظ حداکثری بافت بیولوژیک'
  }

  let summaryFa = `طرح درمان بیومیمتیک دندان ${input.toothFdi}: `
  summaryFa += `ضریب تنش C-Factor برابر ${cFactor} (${stressLevel}). `
  if (requiresCrownLengthening) {
    summaryFa += `نیازمند جراحی افزایش طول تاج به دلیل نقض حریم بیولوژیک.`
  } else if (isDmeIndicated) {
    summaryFa += `کاندید تکنیک DME جهت انتقال مارژین به بالای لثه.`
  } else {
    summaryFa += `آماده‌سازی با پروتکل IDS و کامپوزیت لایه‌ای بدون استرس.`
  }

  return {
    cFactor,
    polymerizationStressLevel: stressLevel,
    isDeepMarginElevationIndicated: isDmeIndicated,
    requiresSurgicalCrownLengthening: requiresCrownLengthening,
    requiresCuspalCoverageOverlay: requiresCuspalCoverage,
    recommendedRestorationTypeFa,
    biomimeticStepsFa: steps,
    clinicalWarningsFa: warnings,
    summaryFa,
  }
}
