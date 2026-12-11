/**
 * implantCbctAnalysis.ts — 3D CBCT Implant Planning & Surgical Safety Engine
 *
 * Implements digital implantology & anatomical safety protocols (Misch, ITI Consensus):
 * 1. Bone Density Classification by Hounsfield Units (HU):
 *    - D1: > 1250 HU (Dense cortical bone, anterior mandible)
 *    - D2: 850 - 1250 HU (Thick porous cortical & coarse trabecular)
 *    - D3: 350 - 850 HU (Thin porous cortical & fine trabecular, posterior maxilla)
 *    - D4: 150 - 350 HU (Fine trabecular soft bone)
 * 2. Mandibular Canal / Inferior Alveolar Nerve (IAN) Safety Margin:
 *    - Mandatory >= 2.0 mm safety zone coronal to nerve canal to prevent permanent paresthesia.
 * 3. Maxillary Sinus Floor Residual Bone Height (RBH):
 *    - RBH >= 8mm: Standard placement without grafting.
 *    - RBH 5-8mm: Internal / Closed sinus lift (Summers osteotome / hydraulic).
 *    - RBH < 5mm: Lateral window sinus lift (Caldwell-Luc modification) with delayed placement.
 * 4. Immediate Loading Criteria: Insertion torque >= 35 N.cm AND ISQ >= 70.
 * 5. Drilling Protocol Recommendations (Undersized drilling for D4 vs tap/countersink for D1).
 */

export type MischBoneDensity = 'D1_DENSE_CORTICAL' | 'D2_POROUS_CORTICAL' | 'D3_FINE_TRABECULAR' | 'D4_SOFT_BONE'

export type SinusAugmentationPlan = 'NONE_CONVENTIONAL' | 'INTERNAL_CRESTAL_SINUS_LIFT' | 'LATERAL_WINDOW_SINUS_LIFT'

export interface CbctSiteMeasurement {
  siteFdiNumber: number // e.g. 36 (mandibular molar) or 16 (maxillary molar)
  alveolarRidgeWidthMm: number // Minimum ~6.0mm for 4.0mm fixture
  availableVerticalBoneHeightMm: number
  distanceToNerveCanalMm?: number // Mandibular sites only
  maxillarySinusRbhMm?: number // Maxillary molar/premolar sites
  hounsfieldUnits: number // HU from CBCT voxel data
  plannedFixtureDiameterMm: number
  plannedFixtureLengthMm: number
  measuredInsertionTorqueNcm?: number
  measuredIsqScore?: number // Implant Stability Quotient (1-100)
}

export interface ImplantSurgicalPlanResult {
  boneDensity: MischBoneDensity
  boneDensityFa: string
  nerveSafetyMarginMm?: number
  isNerveBufferViolated: boolean
  sinusPlan: SinusAugmentationPlan
  sinusPlanFa: string
  isImmediateLoadingSafe: boolean
  immediateLoadingCriteriaFa: string
  drillingProtocolFa: string
  safetyAlertsFa: string[]
  surgicalRecommendationFa: string
  canProceedWithPlannedFixture: boolean
}

/**
 * Classifies bone density according to Misch criteria based on Hounsfield Units.
 */
export function classifyMischBoneDensity(hu: number): { type: MischBoneDensity; labelFa: string } {
  if (hu > 1250) {
    return { type: 'D1_DENSE_CORTICAL', labelFa: 'استخوان متراکم کورتیکال D1 (بیش از ۱۲۵۰ HU)' }
  }
  if (hu >= 850) {
    return { type: 'D2_POROUS_CORTICAL', labelFa: 'استخوان متراکم ترابکولار متخلخل D2 (۸۵۰ تا ۱۲۵۰ HU)' }
  }
  if (hu >= 350) {
    return { type: 'D3_FINE_TRABECULAR', labelFa: 'استخوان نرم با ترابکولاسیون ظریف D3 (۳۵۰ تا ۸۵۰ HU)' }
  }
  return { type: 'D4_SOFT_BONE', labelFa: 'استخوان بسیار نرم و اسفنجی D4 (زیر ۳۵۰ HU)' }
}

/**
 * Analyzes CBCT site anatomy and evaluates surgical implant safety.
 */
export function evaluateImplantCbctSafety(site: CbctSiteMeasurement): ImplantSurgicalPlanResult {
  const alerts: string[] = []
  let canProceed = true

  // 1. Bone Density
  const density = classifyMischBoneDensity(site.hounsfieldUnits)

  // 2. Drilling Protocol based on density
  let drillingProtocol = 'دریلینگ استاندارد طبق پروتکل کیت جراحی ایمپلنت'
  if (density.type === 'D1_DENSE_CORTICAL') {
    drillingProtocol =
      'استفاده از بوردریل فاینال کامل و بن‌تپ (Bone Tap) یا کانتور دریل جهت جلوگیری از نکروز حرارتی استخوان'
  } else if (density.type === 'D4_SOFT_BONE') {
    drillingProtocol =
      'آندر دریلینگ (Undersized Drilling) یا متراکم‌سازی استخوان با استئوتوم جهت افزایش گیر اولیه (Primary Stability)'
  }

  // 3. Mandibular Nerve Canal Safety
  let nerveBuffer: number | undefined
  let isNerveViolated = false

  if (site.distanceToNerveCanalMm !== undefined) {
    nerveBuffer = Number((site.distanceToNerveCanalMm - site.plannedFixtureLengthMm).toFixed(1))
    if (nerveBuffer < 2.0) {
      isNerveViolated = true
      canProceed = false
      alerts.push(
        `هشدار قرمز جراحی: فاصله ایمن تا کانال عصب فک تحتانی (IAN) نقض شده است (حاشیه باقیمانده: ${nerveBuffer}mm - حداقل الزامی ۲.۰mm). خطر بی‌حسی مادام‌العمر لب (Paresthesia)!`
      )
    }
  }

  // 4. Maxillary Sinus Floor RBH
  let sinusPlan: SinusAugmentationPlan = 'NONE_CONVENTIONAL'
  let sinusFa = 'ارتفاع استخوان خلف فک بالا مناسب است و نیازی به لیفت سینوس ندارد.'

  if (site.maxillarySinusRbhMm !== undefined) {
    if (site.maxillarySinusRbhMm < 5.0) {
      sinusPlan = 'LATERAL_WINDOW_SINUS_LIFT'
      sinusFa = `ارتفاع استخوان زیر سینوس کمتر از ۵mm است (${site.maxillarySinusRbhMm}mm): الزام جراحی سینوس لیفت باز از پنجره لترال با پودر استخوان و ممبرین کلاژن (کاشت تاخیری ایمپلنت)`
      if (site.plannedFixtureLengthMm > site.maxillarySinusRbhMm) {
        alerts.push(
          'طول فیکسچر انتخابی فراتر از استخوان زیر سینوس است؛ پرفوراسیون غشای اشنایدر در غیاب سینوس‌لیفت حتمی است.'
        )
      }
    } else if (site.maxillarySinusRbhMm < 8.0) {
      sinusPlan = 'INTERNAL_CRESTAL_SINUS_LIFT'
      sinusFa = `ارتفاع استخوان بین ۵ تا ۸mm است (${site.maxillarySinusRbhMm}mm): جراحی سینوس‌لیفت بسته (کرستال) همزمان با کاشت ایمپلنت`
    }
  }

  // 5. Ridge Width Check
  const minRequiredRidge = site.plannedFixtureDiameterMm + 2.0 // at least 1mm buccal and 1mm lingual bone
  if (site.alveolarRidgeWidthMm < minRequiredRidge) {
    alerts.push(
      `عرض ریج آلوئولار (${site.alveolarRidgeWidthMm}mm) برای فیکسچر قطر ${site.plannedFixtureDiameterMm}mm ناکافی است. نیاز به پیوند استخوان عرضی (GBR) یا اسپلیت ریج.`
    )
  }

  // 6. Immediate Loading
  let isImmediateLoadingSafe = false
  let immediateLoadingCriteriaFa =
    'شرایط بارگذاری فوری مهیا نیست؛ درمان به صورت پروتکل تاخیری (Conventional 2-Stage) توصیه می‌شود.'

  if (
    site.measuredInsertionTorqueNcm !== undefined &&
    site.measuredIsqScore !== undefined &&
    site.measuredInsertionTorqueNcm >= 35 &&
    site.measuredIsqScore >= 70 &&
    density.type !== 'D4_SOFT_BONE' &&
    !isNerveViolated
  ) {
    isImmediateLoadingSafe = true
    immediateLoadingCriteriaFa = `تایید بارگذاری فوری (Immediate Loading): گشتاور بستن ${site.measuredInsertionTorqueNcm} N.cm و شاخص پایداری ISQ=${site.measuredIsqScore} پایداری اولیه فوق‌العاده را نشان می‌دهد.`
  }

  const surgicalRecFa = isNerveViolated
    ? 'تعویض طول فیکسچر به سایز کوتاه‌تر یا شیفت زاویه کاشت با راهنمای جراحی (Surgical Guide)'
    : canProceed
      ? `مجوز جراحی ایمپلنت تایید شد. استفاده از فیکسچر با طول ${site.plannedFixtureLengthMm}mm و قطر ${site.plannedFixtureDiameterMm}mm.`
      : 'اصلاح طرح درمان قبل از ورود به اتاق جراحی الزامی است.'

  return {
    boneDensity: density.type,
    boneDensityFa: density.labelFa,
    nerveSafetyMarginMm: nerveBuffer,
    isNerveBufferViolated: isNerveViolated,
    sinusPlan,
    sinusPlanFa: sinusFa,
    isImmediateLoadingSafe,
    immediateLoadingCriteriaFa,
    drillingProtocolFa: drillingProtocol,
    safetyAlertsFa: alerts,
    surgicalRecommendationFa: surgicalRecFa,
    canProceedWithPlannedFixture: canProceed,
  }
}
