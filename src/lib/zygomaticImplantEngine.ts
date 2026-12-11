/**
 * zygomaticImplantEngine.ts — Zygomatic & Pterygoid Implant Quad-Zygoma Biomechanics Engine
 *
 * Implements Brånemark zygomatic protocol & Bedrossian ZAGA (Zygoma Anatomy-Guided Approach):
 * 1. Severe Maxillary Atrophy (Cawood & Howell Class V/VI):
 *    - Indication for Zygomatic implants when residual alveolar crest is < 3.0 mm.
 *    - Quad-Zygoma (4 zygomatic fixtures) vs Hybrid Zygoma (2 zygomatic + 2-4 anterior standard).
 *    - Pterygoid implants engaging the sphenoid pterygomaxillary junction.
 * 2. Bedrossian ZAGA Classification (ZAGA 0 to 4):
 *    - ZAGA 0: Intra-sinus path (anterior sinus window required).
 *    - ZAGA 1: Slight anterior sinus wall penetration.
 *    - ZAGA 2: Extra-sinus concave wall trajectory.
 *    - ZAGA 3: Significant extra-sinus trajectory with crestal and malar contact.
 *    - ZAGA 4: Complete extra-sinus path (sinus cavity untouched, sinusitis risk near 0%).
 * 3. Malar Bone Apical Engagement & Orbital Rim Safety:
 *    - Minimum apical zygomatic bone engagement >= 4.0 mm cortical bone.
 *    - Safe buffer >= 3.0 mm from lower orbital rim to avoid orbital cavity perforation.
 * 4. Immediate Loading Torque Threshold:
 *    - Primary stability torque >= 45 N.cm per zygomatic fixture for immediate rigid cross-arch loading.
 */

export type ZagaClassification = 'ZAGA_0' | 'ZAGA_1' | 'ZAGA_2' | 'ZAGA_3' | 'ZAGA_4'
export type ZygomaTreatmentModality = 'QUAD_ZYGOMA' | 'HYBRID_ZYGOMA' | 'PTERYGOID_AUGMENTED'

export interface ZygomaFixtureSite {
  id: string
  side: 'RIGHT' | 'LEFT'
  position: 'ANTERIOR_ZYGOMA' | 'POSTERIOR_ZYGOMA' | 'PTERYGOID'
  lengthMm: number // Zygomatic fixtures are typically 30mm - 52.5mm
  apicalZygomaticBoneEngagementMm: number // >= 4.0mm required
  insertionTorqueNcm: number // >= 45 N.cm for immediate loading
  distanceToLowerOrbitalRimMm: number // >= 3.0mm required
  anteriorSinusWallConcavityMm: number // Defines ZAGA type (0=flat, >5mm=concave ZAGA 3/4)
}

export interface ZygomaticCaseInput {
  patientId: string
  modality: ZygomaTreatmentModality
  cawoodHowellAtrophyClass: 'CLASS_IV' | 'CLASS_V' | 'CLASS_VI'
  anteriorMaxillaBoneHeightMm: number // Zone 1 (<4mm indicates Quad-Zygoma)
  posteriorMaxillaBoneHeightMm: number // Zone 2 & 3 (<3mm)
  fixtures: ZygomaFixtureSite[]
  hasPreExistingChronicSinusitis: boolean
}

export type ZygomaCaseInput = ZygomaticCaseInput

export interface ZygomaAssessmentReport {
  isSurgicallyFeasible: boolean
  predominantZagaType: ZagaClassification
  zagaDescriptionFa: string
  isQuadZygomaIndicated: boolean
  immediateLoadingFeasible: boolean
  sinusitisRiskTier: 'LOW' | 'MODERATE' | 'HIGH'
  anatomicalViolationsFa: string[]
  surgicalGuidelinesFa: string[]
  summaryFa: string
}

/**
 * Evaluates severe maxillary atrophy, determines ZAGA trajectory, and verifies malar/orbital safety.
 */
export function evaluateZygomaticCase(input: ZygomaCaseInput): ZygomaAssessmentReport {
  const violations: string[] = []
  const guidelines: string[] = []

  // 1. Quad-Zygoma Indication
  const isQuadZygomaIndicated = input.anteriorMaxillaBoneHeightMm < 4.0 && input.posteriorMaxillaBoneHeightMm < 3.0
  if (isQuadZygomaIndicated && input.modality !== 'QUAD_ZYGOMA') {
    guidelines.push(
      'به دلیل تحلیل شدید استخوان آلوئول قدام و خلف ماگزیلا (ارتفاع زیر ۴mm در زون ۱ و زیر ۳mm در زون ۲ و ۳)، پروتکل ۴ ایمپلنت زایگوما (Quad-Zygoma) ارجح است.'
    )
  }

  // 2. Fixture Validations
  let minEngagement = 10
  let minOrbitalBuffer = 10
  let allTorqueAbove45 = true
  let maxConcavity = 0

  for (const f of input.fixtures) {
    if (f.apicalZygomaticBoneEngagementMm < minEngagement) {
      minEngagement = f.apicalZygomaticBoneEngagementMm
    }
    if (f.distanceToLowerOrbitalRimMm < minOrbitalBuffer) {
      minOrbitalBuffer = f.distanceToLowerOrbitalRimMm
    }
    if (f.insertionTorqueNcm < 45) {
      allTorqueAbove45 = false
    }
    if (f.anteriorSinusWallConcavityMm > maxConcavity) {
      maxConcavity = f.anteriorSinusWallConcavityMm
    }

    if (f.apicalZygomaticBoneEngagementMm < 4.0) {
      violations.push(
        `ایمپلنت ${f.position} سمت ${f.side}: درگیری کورتیکال در استخوان گونه (${f.apicalZygomaticBoneEngagementMm}mm) کمتر از کف مجاز ۴.۰ میلی‌متر است. خطر ناپایداری و شکست اسئواینتگریشن.`
      )
    }

    if (f.distanceToLowerOrbitalRimMm < 3.0) {
      violations.push(
        `ایمپلنت ${f.position} سمت ${f.side}: فاصله تا لبه تحتانی کاسه چشم (${f.distanceToLowerOrbitalRimMm}mm) کمتر از حاشیه ایمنی ۳ میلی‌متر است. خطر پرفوراسیون اربیت و عوارض چشمی/دوبینی!`
      )
    }
  }

  // 3. ZAGA Classification
  let zaga: ZagaClassification = 'ZAGA_0'
  let zagaDescFa = 'مسیر کاملاً داخل سینوسی با نیاز به پنجره‌سازی دیواره قدامی سینوس (ZAGA 0)'
  let sinusitisRisk: 'LOW' | 'MODERATE' | 'HIGH' = 'MODERATE'

  if (maxConcavity >= 5.0) {
    zaga = 'ZAGA_4'
    zagaDescFa =
      'مسیر کاملاً خارج سینوسی بدون سوراخ کردن مخاط سینوس؛ ایمپلنت از روی تقعر ماگزیلا مستقیماً به بدنه زایگوما می‌رسد (ZAGA 4).'
    sinusitisRisk = 'LOW'
  } else if (maxConcavity >= 3.5) {
    zaga = 'ZAGA_3'
    zagaDescFa = 'مسیر عمدتاً خارج سینوسی با تماس کورتیکال در کرست آلوئول و استخوان زایگوما (ZAGA 3).'
    sinusitisRisk = 'LOW'
  } else if (maxConcavity >= 2.0) {
    zaga = 'ZAGA_2'
    zagaDescFa = 'مسیر اکستراسینوس با انحنای ملایم در امتداد دیواره قدامی سینوس (ZAGA 2).'
    sinusitisRisk = 'MODERATE'
  } else if (maxConcavity >= 1.0) {
    zaga = 'ZAGA_1'
    zagaDescFa = 'ایمپلنت کمی دیواره قدامی سینوس را لمس و نفوذ جزئی دارد (ZAGA 1).'
    sinusitisRisk = 'MODERATE'
  }

  if (input.hasPreExistingChronicSinusitis) {
    sinusitisRisk = 'HIGH'
    violations.push(
      'بیمار دارای سابقه سینوزیت مزمن چرکی فعال است. پاکسازی آندوسکوپیک سینوس توسط متخصص گوش، حلق و بینی پیش از جراحی زایگوما الزامی است.'
    )
  }

  // 4. Immediate Loading Feasibility
  const immediateLoading = allTorqueAbove45 && violations.length === 0
  if (!allTorqueAbove45) {
    guidelines.push(
      'حداقل یکی از ایمپلنت‌های زایگوما تورک کمتر از ۴۵ N.cm دارد. بارگذاری فوری کراس‌آرچ منع شده و بارگذاری سنتی تاخیری الزامی است.'
    )
  } else if (immediateLoading) {
    guidelines.push(
      'ثبات اولیه عالی (تورک >= ۴۵ N.cm در تمام فیکسچرها): امکان تحویل پروتز پیچ‌شونده موقت ریجید در عرض ۴۸ ساعت.'
    )
  }

  const isSurgicallyFeasible = violations.length === 0

  let summaryFa = `ارزیابی جراحی ایمپلنت زایگوما (${input.modality}): `
  if (isSurgicallyFeasible) {
    summaryFa += `کیس واجد شرایط جراحی زایگوماتیک است (${zagaDescFa}). گیر استخوان گونه: ${minEngagement}mm.`
  } else {
    summaryFa += `جراحی به دلیل ${violations.length} مانع آناتومیک یا خطر نفوذ به مدار چشم مسدود شد.`
  }

  return {
    isSurgicallyFeasible,
    predominantZagaType: zaga,
    zagaDescriptionFa: zagaDescFa,
    isQuadZygomaIndicated,
    immediateLoadingFeasible: immediateLoading,
    sinusitisRiskTier: sinusitisRisk,
    anatomicalViolationsFa: violations,
    surgicalGuidelinesFa: guidelines,
    summaryFa,
  }
}
