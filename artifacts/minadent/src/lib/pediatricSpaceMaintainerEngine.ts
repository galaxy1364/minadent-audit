/**
 * pediatricSpaceMaintainerEngine.ts — Pediatric Space Maintainers & Mixed Dentition Eruption Guidance Engine
 *
 * Implements Tanaka-Johnston & Moyers Mixed Dentition Space Analysis & AAPD Guidelines:
 * 1. Tanaka-Johnston Predictive Equations:
 *    - Predicted Mandibular Canine/Premolar Width (per quadrant) = (Sum of 4 Lower Incisors / 2) + 10.5 mm.
 *    - Predicted Maxillary Canine/Premolar Width (per quadrant) = (Sum of 4 Lower Incisors / 2) + 11.0 mm.
 * 2. Leeway Space & E-Space Preservation:
 *    - Mandibular Leeway Space ~ 2.5 mm per quadrant (total ~5.0 mm).
 *    - Maxillary Leeway Space ~ 1.5 mm per quadrant (total ~3.0 mm).
 * 3. Space Maintainer Selection Logic:
 *    - Unilateral loss of Primary First Molar (D): Band and Loop appliance.
 *    - Unilateral loss of Primary Second Molar (E) BEFORE eruption of Permanent First Molar (6):
 *      - Distal Shoe Maintainer (Intra-alveolar blade guiding unerupted 6).
 *      - Hard Stop: Immunocompromised or high infective endocarditis risk (subgingival blade contraindication).
 *    - Bilateral premature loss in Mandible (Incisors erupted): Lingual Holding Arch (LHA).
 *    - Bilateral premature loss in Maxilla: Nance Palatal Holding Arch or Transpalatal Arch (TPA).
 * 4. Eruption Proximity Gatekeeper:
 *    - Successor root development >= 2/3 or overlying bone < 1.0 mm means eruption is imminent (< 6 months);
 *      Space maintainer is NOT needed.
 */

export type LostPrimaryToothType =
  | 'MAXILLARY_FIRST_PRIMARY_MOLAR_D'
  | 'MAXILLARY_SECOND_PRIMARY_MOLAR_E'
  | 'MANDIBULAR_FIRST_PRIMARY_MOLAR_D'
  | 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E'

export type ApplianceType =
  | 'BAND_AND_LOOP'
  | 'DISTAL_SHOE'
  | 'LINGUAL_HOLDING_ARCH_LHA'
  | 'NANCE_PALATAL_ARCH'
  | 'TRANSPALATAL_ARCH_TPA'
  | 'NO_APPLIANCE_ERUPTION_IMMINENT'

export interface MixedDentitionCaseInput {
  patientId: string
  patientAgeYears: number // Typically 4 - 11 years
  sumOfFourLowerIncisorWidthsMm: number // Sum of 31, 32, 41, 42
  spaceAvailableInQuadrantMm: number
  lostTooth: LostPrimaryToothType
  isUnilateralOrBilateral: 'UNILATERAL' | 'BILATERAL'
  hasPermanentFirstMolarErupted: boolean // Tooth 6 present?
  hasPermanentLowerIncisorsErupted: boolean
  successorRootFormationRatio: number // 0.0 to 1.0 (>= 0.67 is 2/3)
  overlyingAlveolarBoneMm: number // Bone over unerupted premolar
  hasCardiacEndocarditisOrImmunodeficiencyRisk: boolean
}

export interface SpaceMaintainerPlanReport {
  isSpaceMaintainerIndicated: boolean
  recommendedAppliance: ApplianceType
  applianceNameFa: string
  predictedSuccessorWidthMm: number
  spaceDiscrepancyMm: number // Space Available - Space Required
  leewaySpaceSignificanceFa: string
  applianceDesignGuidanceFa: string
  contraindicationAlertsFa: string[]
  followUpChecklistFa: string[]
  summaryFa: string
}

/**
 * Executes mixed dentition space analysis and selects indicated pediatric space maintainer appliance.
 */
export function evaluatePediatricSpacePlan(input: MixedDentitionCaseInput): SpaceMaintainerPlanReport {
  const alerts: string[] = []
  const followUp: string[] = []

  // 1. Tanaka-Johnston Space Calculation
  const isMandibular =
    input.lostTooth === 'MANDIBULAR_FIRST_PRIMARY_MOLAR_D' || input.lostTooth === 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E'

  const constant = isMandibular ? 10.5 : 11.0
  const predictedSuccessorWidth = input.sumOfFourLowerIncisorWidthsMm / 2 + constant
  const spaceDiscrepancy = input.spaceAvailableInQuadrantMm - predictedSuccessorWidth

  // 2. Eruption Imminence Check (Gatekeeper)
  const isEruptionImminent = input.successorRootFormationRatio >= 0.67 || input.overlyingAlveolarBoneMm < 1.0

  if (isEruptionImminent) {
    return {
      isSpaceMaintainerIndicated: false,
      recommendedAppliance: 'NO_APPLIANCE_ERUPTION_IMMINENT',
      applianceNameFa: 'عدم نیاز به فضا‌نگه‌دار (رویش قریب‌الوقوع دندان دائمی جانشین)',
      predictedSuccessorWidthMm: Number(predictedSuccessorWidth.toFixed(2)),
      spaceDiscrepancyMm: Number(spaceDiscrepancy.toFixed(2)),
      leewaySpaceSignificanceFa: 'رویش دندان پرمولر جانشین در کمتر از ۶ ماه آینده مورد انتظار است.',
      applianceDesignGuidanceFa:
        'به دلیل تشکیل بیش از دو‌سوم ریشه دندان دائمی جانشین یا ضخامت استخوان رویی کمتر از ۱ میلی‌متر، رویش طبیعی به زودی رخ می‌دهد و نیازی به قرار دادن پلاک فضا‌نگه‌دار نیست.',
      contraindicationAlertsFa: [],
      followUpChecklistFa: ['ویزیت و رادیوگرافی کنترلی ۳ ماه بعد جهت ارزیابی مسیر رویش.'],
      summaryFa:
        'فضا‌نگه‌دار اندیکاسیون ندارد؛ ریشه پرمولر جانشین به حد کافی رشد کرده و رویش خودبه‌خودی قریب‌الوقوع است.',
    }
  }

  // 3. Space Maintainer Selection
  let appliance: ApplianceType = 'BAND_AND_LOOP'
  let applianceName = ''
  let designGuidance = ''

  if (input.isUnilateralOrBilateral === 'BILATERAL') {
    if (isMandibular) {
      if (input.hasPermanentLowerIncisorsErupted) {
        appliance = 'LINGUAL_HOLDING_ARCH_LHA'
        applianceName = 'قوس نگهدارنده زبانی فک پایین (Lingual Holding Arch - LHA)'
        designGuidance =
          'بند روی دندان‌های آسیای اول دائمی (۳۶ و ۴۶) به همراه سیم زبانی ۰.۰۳۶ اینچ مماس بر سطح لینگوال ثنایا با امگا لوپ‌های تنظیمی.'
      } else {
        appliance = 'BAND_AND_LOOP'
        applianceName = 'دو عدد فضا‌نگه‌دار بند و لوپ مجزا در دو طرف'
        designGuidance =
          'به دلیل عدم رویش ثنایای دائمی پایین، قرار دادن LHA می‌تواند جوانه دندان‌ها را به سمت لبیال شیفت دهد؛ لذا دو دستگاه بند و لوپ یکطرفه مستقل توصیه می‌شود.'
      }
    } else {
      // Maxillary Bilateral
      appliance = 'NANCE_PALATAL_ARCH'
      applianceName = 'پلاک کام نانس (Nance Palatal Holding Arch) یا TPA'
      designGuidance =
        'بند روی مولرهای اول دائمی بالا با دکمه آکریلی روی برجستگی قدام کام جهت مقاومت حداکثری در برابر مزیال دریفت.'
    }
  } else {
    // Unilateral
    const isToothE =
      input.lostTooth === 'MAXILLARY_SECOND_PRIMARY_MOLAR_E' || input.lostTooth === 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E'

    if (isToothE && !input.hasPermanentFirstMolarErupted) {
      // Distal Shoe Indication
      appliance = 'DISTAL_SHOE'
      applianceName = 'فضا‌نگه‌دار دیستال شو (Distal Shoe Space Maintainer)'
      designGuidance =
        'بند روی آسیای اول شیری (D) با تیغه فلزی داخل آلوئول مماس بر سطح مزیال جوانه مولر اول دائمی رویش نیافته جهت هدایت مسیر رویش.'

      if (input.hasCardiacEndocarditisOrImmunodeficiencyRisk) {
        alerts.push(
          'ایست سخت پزشکی: بیمار دارای ریسک اندوکاردیت عفونی یا نقص ایمنی است. کاربرد دیستال شو به دلیل امتداد داخل آلوئول و ایجاد فیستول مزمن عفونی مطلقاً ممنوع است. جایگزینی با پروتز متحرک یا نظارت منظم الزامی است.'
        )
      }
    } else {
      appliance = 'BAND_AND_LOOP'
      applianceName = 'فضا‌نگه‌دار بند و لوپ ثابت (Band and Loop Space Maintainer)'
      designGuidance =
        'بند محکم روی دندان پایه شیری یا دائمی با لوپ سیم استنلس استیل مماس بر سطح دیستال دندان قدامی بدون تداخل با رویش پرمولر.'
    }
  }

  const leewaySignificance = isMandibular
    ? 'فضای لی‌وی مندیبل (~۲.۵ میلی‌متر در هر کوادرانت): حفظ این فضا برای تبدیل رابطه مولری به کلاس ۱ نرمال و برطرف شدن کروودینگ قدام حیاتی است.'
    : 'فضای لی‌وی ماگزیلا (~۱.۵ میلی‌متر در هر کوادرانت): حفظ موقعیت مولر اول در برابر چرخش مزیوپالاتال الزامی است.'

  followUp.push('بررسی پایداری سمان و عدم لقی بند در هر ویزیت ۶ ماهه.')
  followUp.push('پایش رادیوگرافیک سالانه جهت خارج کردن دستگاه به محض لمس دندان جانشین در زیر مخاط دهان.')

  const summaryFa = `طرح فضا‌نگه‌دار کودکان: تجویز دستگاه ${applianceName}. کسری فضا: ${spaceDiscrepancy < 0 ? Math.abs(spaceDiscrepancy).toFixed(1) + 'mm کمبود فضا' : 'فضای کافی'}.`

  return {
    isSpaceMaintainerIndicated: true,
    recommendedAppliance: appliance,
    applianceNameFa: applianceName,
    predictedSuccessorWidthMm: Number(predictedSuccessorWidth.toFixed(2)),
    spaceDiscrepancyMm: Number(spaceDiscrepancy.toFixed(2)),
    leewaySpaceSignificanceFa: leewaySignificance,
    applianceDesignGuidanceFa: designGuidance,
    contraindicationAlertsFa: alerts,
    followUpChecklistFa: followUp,
    summaryFa,
  }
}
