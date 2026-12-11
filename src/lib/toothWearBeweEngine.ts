/**
 * toothWearBeweEngine.ts — Full-Mouth Dental Erosion & Tooth Wear Evaluation Engine
 *
 * Implements the Basic Erosive Wear Examination (BEWE) & The Dahl Principle for VDO Reconstruction:
 * 1. BEWE 6-Sextant Assessment (Bartlett et al. Consensus):
 *    - Sextant 1 (17-14), Sextant 2 (13-23), Sextant 3 (24-27)
 *    - Sextant 4 (37-34), Sextant 5 (33-43), Sextant 6 (44-47)
 *    - Scoring per Sextant (Highest surface score):
 *      - 0: No erosive wear.
 *      - 1: Initial loss of surface texture / chalky enamel.
 *      - 2: Distinct defect, hard tissue loss < 50% of surface area (dentin exposure).
 *      - 3: Severe defect, hard tissue loss >= 50% of surface area (pulpal proximity).
 * 2. Cumulative BEWE Risk Levels:
 *    - 0 - 2: None (Routine prophylaxis).
 *    - 3 - 8: Low Risk (Oral hygiene & diet counseling).
 *    - 9 - 13: Medium Risk (Fluoride varnish, localized resin restoration, 6-month recall).
 *    - 14 - 18: High Risk (Severe pathological wear, loss of VDO, Dahl principle, 3-month recall).
 * 3. Etiological Profiling:
 *    - Intrinsic: Gastroesophageal Reflux Disease (GERD), Bulimia, morning nausea.
 *    - Extrinsic: Citrus, carbonated sodas, energy drinks, occupational acid fumes.
 *    - Mechanical Co-factors: Sleep bruxism (attrition), aggressive brushing (abrasion).
 * 4. Vertical Dimension of Occlusion (VDO) & Dahl Concept:
 *    - If anterior wear with loss of space: Anterior composite resin stops creating 1.5-2.0mm posterior open bite.
 *    - Eruption of posterior teeth and intrusion of anterior teeth re-establishes contact over 4-6 months,
 *      avoiding biological cost of full-mouth crowning.
 */

export type BeweScore = 0 | 1 | 2 | 3

export interface SextantBeweInput {
  sextantId: 1 | 2 | 3 | 4 | 5 | 6
  sextantNameFa: string
  worstToothFdi: number
  score: BeweScore
  dentinExposed: boolean
}

export interface ToothWearPatientProfile {
  patientId: string
  ageYears: number
  sextants: SextantBeweInput[]
  hasGerdOrAcidReflux: boolean
  hasFrequentVomitingOrBulimia: boolean
  dailyAcidicDrinkIntakeCount: number // Citrus, sodas, energy drinks
  hasNocturnalBruxism: boolean
  freewaySpaceMm: number // Normal 2-4 mm; >4 mm indicates loss of VDO
  anteriorInterocclusalClearanceMm: number // Space available for anterior restorations (<1mm = lack of space)
}

export type BeweRiskLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH'

export interface ToothWearManagementReport {
  cumulativeBeweScore: number // 0 - 18
  riskLevel: BeweRiskLevel
  riskLevelTitleFa: string
  primaryEtiologyFa: string
  isVdoLossDetected: boolean
  isDahlPrincipleIndicated: boolean
  dahlProtocolGuidanceFa?: string
  dietaryAndMedicalRecommendationsFa: string[]
  restorativeInterventionsFa: string[]
  recallIntervalMonths: number
  summaryFa: string
}

/**
 * Calculates cumulative BEWE index, analyzes erosion etiology, and determines Dahl principle indication.
 */
export function evaluateToothWearAndBewe(profile: ToothWearPatientProfile): ToothWearManagementReport {
  // 1. Calculate Cumulative Score
  const cumulativeScore = profile.sextants.reduce((sum, s) => sum + s.score, 0)

  // 2. Determine Risk Level
  let riskLevel: BeweRiskLevel = 'NONE'
  let riskTitle = ''
  let recallMonths = 12

  if (cumulativeScore <= 2) {
    riskLevel = 'NONE'
    riskTitle = 'عدم وجود سایش فرسایشی بالینی (بدون ریسک)'
    recallMonths = 12
  } else if (cumulativeScore >= 3 && cumulativeScore <= 8) {
    riskLevel = 'LOW'
    riskTitle = 'ریسک سایش فرسایشی پایین (Low Risk)'
    recallMonths = 12
  } else if (cumulativeScore >= 9 && cumulativeScore <= 13) {
    riskLevel = 'MEDIUM'
    riskTitle = 'ریسک سایش فرسایشی متوسط (Medium Risk - نیازمند مداخله محافظه‌کارانه)'
    recallMonths = 6
  } else {
    // 14 - 18
    riskLevel = 'HIGH'
    riskTitle = 'ریسک سایش فرسایشی شدید و پاتولوژیک (High Risk - تخریب عمیق انسیزال و اکلوزال)'
    recallMonths = 3
  }

  // 3. Primary Etiological Profiling
  const etiologicalFactors: string[] = []
  if (profile.hasGerdOrAcidReflux) {
    etiologicalFactors.push('اسید با منشا داخلی (ریفلاکس معده به مری GERD و بازگشت شبانه اسید معده با pH < 2.0)')
  }
  if (profile.hasFrequentVomitingOrBulimia) {
    etiologicalFactors.push('اسید با منشا داخلی روانی-گوارشی (استفراغ مکرر ناشی از بولیمیا نرووزا / پرخوری عصبی)')
  }
  if (profile.dailyAcidicDrinkIntakeCount >= 3) {
    etiologicalFactors.push(
      `اسید با منشا خارجی (مصرف روزانه مکرر ${profile.dailyAcidicDrinkIntakeCount} مرتبه نوشابه‌های گازدار، آبمیوه‌های اسیدی یا نوشابه‌های انرژی‌زا با pH < 3.5)`
    )
  }
  if (profile.hasNocturnalBruxism) {
    etiologicalFactors.push(
      'عامل هم‌افزای مکانیکی: دندان‌قروچه شبانه شدید (Sleep Bruxism) که روند ساییدگی عاج اکسپوزشده را تا ۱۰ برابر تسریع می‌کند'
    )
  }

  const primaryEtiology =
    etiologicalFactors.length > 0
      ? etiologicalFactors.join(' + ')
      : 'سایش فیزیولوژیک مرتبط با سن و سنباده‌ای خفیف ناشی از رژیم غذایی سخت'

  // 4. VDO Loss & Dahl Principle Indication
  const isVdoLoss =
    profile.freewaySpaceMm > 4.0 || (cumulativeScore >= 12 && profile.anteriorInterocclusalClearanceMm < 1.0)
  const isDahlIndicated = isVdoLoss && profile.anteriorInterocclusalClearanceMm < 1.5

  let dahlGuidance: string | undefined = undefined
  if (isDahlIndicated) {
    dahlGuidance =
      'پروتکل بازسازی با تکنیک دال (The Dahl Principle): به دلیل سایش شدید انسیزال دندان‌های قدامی و نبود فضای کافی بین‌اکلوزالی (< 1.5mm)، بیلدآپ قدامی با رزین کامپوزیت هیبرید مستقیم در بعد عمودی جدید (ایجاد بازشدگی ۱.۵ تا ۲ میلی‌متری در دندان‌های خلفی) انجام می‌شود. در طول ۴ الی ۶ ماه، اینتروژن ارتودنتیک دندان‌های قدامی و رویش سوپرااروپشن دندان‌های خلفی به صورت فیزیولوژیک رخ داده و تماس پایدار بدون نیاز به تراش تخریبی روکش تمام‌قدامی/خلفی تثبیت می‌گردد.'
  }

  // 5. Restorative & Clinical Interventions
  const restorativeActions: string[] = []
  const dietaryAdvice: string[] = []

  if (profile.hasGerdOrAcidReflux || profile.hasFrequentVomitingOrBulimia) {
    dietaryAdvice.push(
      'ارجاع فوری به فوق‌تخصص گوارش جهت مهار اسید معده با مهارکننده‌های پمپ پروتون (PPI مانند امپرازول/پنتوپرازول).'
    )
    dietaryAdvice.push(
      'ممنوعیت مطلق مسواک زدن بلافاصله پس از ریفلاکس یا استفراغ (مینای دکلسیفیه تا ۳۰ دقیقه بعد در برابر برس نرم آسیب‌پذیر است)؛ توصیه به شستشوی فوری با محلول بی‌کربنات سدیم (جوش شیرین) یا شیر جهت خنثی‌سازی اسید.'
    )
  }

  if (profile.dailyAcidicDrinkIntakeCount >= 2) {
    dietaryAdvice.push(
      'محدود کردن مصرف نوشیدنی‌های اسیدی منحصراً به وعده‌های اصلی غذایی و استفاده از نی جهت کاهش تماس مایع با سطوح پالاتال و لبیال.'
    )
  }

  if (riskLevel === 'MEDIUM' || riskLevel === 'HIGH') {
    restorativeActions.push(
      'کاربرد موضعی وارنیش سدیم فلوراید ۵٪ (Duraphat) یا ژل خنثی فلوراید ۲۲,۶۰۰ ppm هر ۳ ماه جهت رمینرالیزاسیون و کاهش حساسیت عاجی.'
    )
    restorativeActions.push(
      'استفاده از خمیردندان‌های حاوی کلسیم فسفات آمورف فسفوپپتید کازئین (CPP-ACP / GC Tooth Mousse) جهت بازسازی لایه هیدروکسی‌آپاتیت.'
    )
    if (isDahlIndicated) {
      restorativeActions.push(
        'اجرای پروتکل بازسازی دال (Dahl Composite Build-up) با کامپوزیت‌های نانوهیبرید مقاوم به سایش بر روی سطوح پالاتال دندان‌های قدامی ماگزیلا.'
      )
    } else {
      restorativeActions.push(
        'ترمیم‌های مستقیم چسبنده (Direct Adhesive Restorations) با رزین کامپوزیت در حفرات کاپینگ عاجی بدون تراش مازاد.'
      )
    }
    if (profile.hasNocturnalBruxism) {
      restorativeActions.push(
        'ساخت نایت‌گارد سخت آکریلی میشیگان (Hard Acrylic Occlusal Splint) جهت محافظت از دندان‌ها و ترمیم‌ها در برابر نیروهای پارافانکشنال شبانه.'
      )
    }
  } else {
    restorativeActions.push('پایش سالانه شاخص BEWE با فتوگرافی دیجیتال سطوح اکلوزال و انسیزال.')
    dietaryAdvice.push('بهداشت دهان استاندارد با مسواک با موهای نرم و خمیردندان کم‌سایش (RDA < 70).')
  }

  let summaryFa = ''
  if (riskLevel === 'HIGH') {
    summaryFa = `سایش شدید و پیشرفته فرسایشی (امتیاز BEWE: ${cumulativeScore}/18). منشا اصلی: ${primaryEtiology}. کاهش ارتفاع بعد عمودی صورت (VDO) تایید شد. اندیکاسیون قطعی پروتکل محافظه‌کارانه دال (Dahl Principle).`
  } else if (riskLevel === 'MEDIUM') {
    summaryFa = `سایش فرسایشی متوسط با عاج اکسپوز (امتیاز BEWE: ${cumulativeScore}/18). تمرکز بر حذف اسیدهای اتیولوژیک و سیل چسبنده دندان‌های حساس.`
  } else {
    summaryFa = `شاخص سایش BEWE با امتیاز ${cumulativeScore}/18 در محدوده خفیف/طبیعی است. پیگیری روتین بهداشتی و تغذیه‌ای توصیه می‌شود.`
  }

  return {
    cumulativeBeweScore: cumulativeScore,
    riskLevel,
    riskLevelTitleFa: riskTitle,
    primaryEtiologyFa: primaryEtiology,
    isVdoLossDetected: isVdoLoss,
    isDahlPrincipleIndicated: isDahlIndicated,
    dahlProtocolGuidanceFa: dahlGuidance,
    dietaryAndMedicalRecommendationsFa: dietaryAdvice,
    restorativeInterventionsFa: restorativeActions,
    recallIntervalMonths: recallMonths,
    summaryFa,
  }
}
