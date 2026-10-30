import { toPersianDigits } from './persianDate'
/**
 * periodontalPlasticSurgeryEngine.ts — Periodontal Plastic Surgery & Cairo Root Coverage Engine
 *
 * Implements Cairo et al. (2011) Classification & Consensus on Root Coverage Periodontal Plastic Surgery:
 * 1. Cairo Recession Types:
 *    - RT1: Gingival recession with NO loss of interproximal attachment (Interdental CEJ not clinically detectable).
 *           Complete Root Coverage (100% CRC) is highly predictable.
 *    - RT2: Gingival recession with interproximal attachment loss <= buccal attachment loss.
 *           Partial root coverage is predictable.
 *    - RT3: Gingival recession with interproximal attachment loss > buccal attachment loss.
 *           Root coverage is NOT predictable; focus is on preventing further apical migration.
 * 2. Surgical Modality Selection:
 *    - Coronally Advanced Flap (CAF) + Subepithelial Connective Tissue Graft (SCTG): Gold Standard for RT1/RT2.
 *    - Modified Coronally Advanced Tunnel (MCAT / VISTA): Avoids vertical releasing incisions,
 *      maintains papillary vascularity in aesthetic anterior zone.
 *    - Free Gingival Graft (FGG): Indicated when primary goal is augmenting Keratinized Tissue Width (KTW < 2.0 mm)
 *      in non-aesthetic zones (mandibular anterior/premolars).
 * 3. Gingival Phenotype & Root Conditioning:
 *    - Thin Phenotype (< 0.8 mm): SCTG required to convert biotype to thick (> 1.2 mm) and prevent relapse.
 *    - Chemical Root Conditioning: 24% EDTA gel for 2 minutes to remove smear layer and expose collagen fibrils.
 */

export type CairoRecessionType = 'CAIRO_RT1' | 'CAIRO_RT2' | 'CAIRO_RT3'

export type PeriodontalSurgicalApproach =
  | 'CAF_PLUS_CONNECTIVE_TISSUE_GRAFT_SCTG'
  | 'CORONALLY_ADVANCED_TUNNEL_MCAT'
  | 'FREE_GINGIVAL_GRAFT_FGG'
  | 'NON_SURGICAL_MAINTENANCE_MONITORING'

export interface GingivalRecessionInput {
  patientId: string
  toothFdi: number // e.g. 11, 21, 23, 31, 41
  isAestheticZone: boolean // Anterior / Premolar zone
  buccalRecessionDepthMm: number // Gingival margin to CEJ
  interproximalAttachmentLossMm: number // Loss at interdental papilla
  keratinizedTissueWidthMm: number // KTW in mm (< 2.0 mm is inadequate)
  gingivalThicknessMm: number // < 0.8 mm = Thin Phenotype, >= 1.0 mm = Thick
  hasNonCariousCervicalLesionNccl: boolean // Abfraction / wedge defect on root
  patientIsActiveSmoker: boolean
}

export interface PeriodontalPlasticReport {
  cairoClassification: CairoRecessionType
  cairoDescriptionFa: string
  rootCoveragePredictabilityFa: string
  recommendedSurgicalApproach: PeriodontalSurgicalApproach
  approachNameFa: string
  donorSiteSelectionFa: string
  rootSurfaceConditioningFa: string
  phenotypeModificationGuidanceFa: string
  surgicalPrecautionsFa: string[]
  summaryFa: string
}

/**
 * Stages gingival recessions (Cairo RT1-RT3), predicts root coverage percentage, and formulates surgical flap design.
 */
export function evaluatePeriodontalPlasticSurgery(input: GingivalRecessionInput): PeriodontalPlasticReport {
  const precautions: string[] = []

  if (input.patientIsActiveSmoker) {
    precautions.push(
      'مصرف فعال دخانیات: انقباض عروقی ناشی از نیکوتین خونرسانی پیوند بافت همبند (SCTG) را به شدت تضعیف کرده و شانس پوشش کامل ریشه را تا ۵۰٪ کاهش می‌دهد. الزام به قطع مصرف حداقل ۴ هفته قبل از جراحی.'
    )
  }

  // 1. Determine Cairo Classification
  let cairoType: CairoRecessionType = 'CAIRO_RT1'
  let cairoDesc = ''
  let predictability = ''

  if (input.interproximalAttachmentLossMm === 0) {
    cairoType = 'CAIRO_RT1'
    cairoDesc =
      'کلاس یک کایرو (Cairo RT1): تحلیل لثه باکال بدون هیچ‌گونه تخریب یا از دست رفتن اتصال در پاپیلاهای بین‌دندانی (CEJ اینترپروگزیمال غیرقابل لمس است).'
    predictability =
      'پیش‌آگهی عالی: دستیابی به پوشش ۱۰۰٪ کامل ریشه (100% Complete Root Coverage) با رعایت اصول جراحی کاملاً قابل پیش‌بینی است.'
  } else if (input.interproximalAttachmentLossMm <= input.buccalRecessionDepthMm) {
    cairoType = 'CAIRO_RT2'
    cairoDesc =
      'کلاس دو کایرو (Cairo RT2): تحلیل لثه باکال همراه با از دست رفتن خفیف تا متوسط استخوان و لثه بین‌دندانی (میزان تخریب بین‌دندانی کمتر یا مساوی تحلیل لثه باکال است).'
    predictability =
      'پیش‌آگهی متوسط: پوشش نسبی ریشه (Partial Root Coverage بین ۶۰ تا ۸۰ درصد) قابل دستیابی است؛ بازسازی کامل تا سطح اصلی CEJ به دلیل افت قله استخوان بین‌دندانی غیرممکن است.'
  } else {
    cairoType = 'CAIRO_RT3'
    cairoDesc =
      'کلاس سه کایرو (Cairo RT3): تخریب شدید استخوان و لثه بین‌دندانی که میزان آن فراتر از تحلیل لثه باکال است.'
    predictability =
      'عدم پیش‌بینی پوشش ریشه: جراحی پلاستیک جهت پوشش ریشه اندیکاسیون ندارد؛ تمرکز بر کنترل بیوفیلم، درمان غیرجراحی پریودنتال و حفظ پایداری بافت باقیمانده است.'
  }

  // 2. Surgical Modality Selection
  let approach: PeriodontalSurgicalApproach = 'CAF_PLUS_CONNECTIVE_TISSUE_GRAFT_SCTG'
  let approachName = ''
  let donorSite = ''

  if (cairoType === 'CAIRO_RT3') {
    approach = 'NON_SURGICAL_MAINTENANCE_MONITORING'
    approachName = 'درمان غیرجراحی و پایش بهداشت پریودنتال'
    donorSite = 'پیوند بافتی اندیکاسیون ندارد.'
  } else if (input.isAestheticZone) {
    approach = 'CORONALLY_ADVANCED_TUNNEL_MCAT'
    approachName = 'تکنیک تونل پیشرفته به سمت تاجی (Modified Coronally Advanced Tunnel - MCAT)'
    donorSite =
      'برداشت پیوند بافت همبند زیرمخاطی (SCTG) از ناحیه کام به روش تک‌برش یا توبروزیته فک بالا جهت دستیابی به بافت کلاژنه متراکم.'
  } else if (input.keratinizedTissueWidthMm < 2.0 && !input.isAestheticZone) {
    approach = 'FREE_GINGIVAL_GRAFT_FGG'
    approachName = 'پیوند لثه آزاد (Free Gingival Graft - FGG)'
    donorSite = 'برداشت گرافت اپیتلیالیزه از کام سخت جهت تعریض نوار لثه کراتینیزه و ممانعت از پیشرفت تحلیل.'
  } else {
    approach = 'CAF_PLUS_CONNECTIVE_TISSUE_GRAFT_SCTG'
    approachName = 'فلپ پیشرفته تاجی به همراه پیوند بافت همبند (CAF + SCTG)'
    donorSite = 'پیوند بافت همبند زیرمخاطی (SCTG) با ضخامت ۱.۰ تا ۱.۵ میلی‌متر از ناحیه پرمولرهای کام.'
  }

  // 3. Root Conditioning & Phenotype
  const rootConditioning = input.hasNonCariousCervicalLesionNccl
    ? 'پروتکل آماده‌سازی سطح ریشه: مسطح کردن لبه‌های تیز ضایعه گوه ابفرکشن (NCCL) با فرز الماسی بسیار نرم و سوهان ریشه، شستشو با ژل EDTA ۲۴٪ به مدت ۲ دقیقه جهت حذف لایه اسمیر و اکسپوز رشته‌های کلاژن عاجی.'
    : 'دبریدمان ملایم سطح ریشه با کورت‌های مینی گراسی و آماده‌سازی شیمیایی با EDTA ۲۴٪ به مدت ۲ دقیقه.'

  const phenotypeGuidance =
    input.gingivalThicknessMm < 0.8
      ? 'فنوتیپ لثه‌ای بسیار نازک (< 0.8 mm): تعبیه پیوند بافت همبند (SCTG) الزامی است تا فنوتیپ به بافت ضخیم (> 1.2 mm) تبدیل شده و از عود مجدد تحلیل در آینده جلوگیری به عمل آید.'
      : 'فنوتیپ لثه‌ای متوسط/ضخیم: پایداری بلندمدت فلپ پیشرفته تاجی با پیوند بافتی به حداکثر می‌رسد.'

  const summaryFa = `تشخیص: ${cairoDesc}. ${predictability} روش جراحی انتخابی: ${approachName}.`

  return {
    cairoClassification: cairoType,
    cairoDescriptionFa: cairoDesc,
    rootCoveragePredictabilityFa: predictability,
    recommendedSurgicalApproach: approach,
    approachNameFa: approachName,
    donorSiteSelectionFa: donorSite,
    rootSurfaceConditioningFa: rootConditioning,
    phenotypeModificationGuidanceFa: phenotypeGuidance,
    surgicalPrecautionsFa: precautions,
    summaryFa,
  }
}

// ── Palatal Vault & Greater Palatine Artery (GPA) Safety ──
export type PalatalVaultShape = 'SHALLOW' | 'AVERAGE' | 'HIGH_U_SHAPED' | 'HIGH'

export interface PalatalDonorSiteReport {
  vaultShape: PalatalVaultShape
  gpaDistanceToCejMm: number
  safeHarvestHeightMm: number
  recommendedTechniqueFa: string
  arterySafetyAlertFa: string
}

/**
 * Assesses palatal vault depth to prevent severing the Greater Palatine Artery (Reiser et al. 1996).
 */
export function evaluatePalatalDonorSite(
  vaultShape: PalatalVaultShape,
  desiredGraftLengthMm: number
): PalatalDonorSiteReport {
  let gpaDistance = 12.0
  let safeHeight = 7.0
  let alert = ''

  if (vaultShape === 'SHALLOW') {
    gpaDistance = 7.0
    safeHeight = 4.0
    alert =
      'هشدار شریان پالاتین بزرگ (GPA): کام کم‌عمق و فاصله بسیار کم شریان تا لبه لثه (حدود ۷ میلی‌متر). خطر خونریزی شریانی بالا؛ توصیه به تکنیک تک‌برش یا برداشت از توبروزیته فک بالا.'
  } else if (vaultShape === 'AVERAGE') {
    gpaDistance = 12.0
    safeHeight = 8.0
    alert =
      'آناتومی کام متوسط: فاصله ایمن شریان پالاتین بزرگ حدود ۱۲ میلی‌متر از CEJ است. حاشیه امن ۲ میلی‌متری از ناودان عروقی رعایت شود.'
  } else {
    gpaDistance = 17.0
    safeHeight = 11.0
    alert =
      'کام عمیق U شکل (ایده‌آل): بیشترین فاصله تا شریان پالاتین (حدود ۱۷ میلی‌متر). امکان برداشت گرافت‌های همبند وسیع با ضخامت دلخواه.'
  }

  return {
    vaultShape,
    gpaDistanceToCejMm: gpaDistance,
    safeHarvestHeightMm: safeHeight,
    recommendedTechniqueFa:
      desiredGraftLengthMm > 15
        ? 'برداشت نواری گسترده ساب‌اپیتلیال از پرمولر اول تا مولر اول با تکنیک تک‌برش هرزیلر (Hürzeler Single Incision)'
        : 'برداشت بافت همبند با تکنیک پاکت جهت حفظ حداکثری خونرسانی فلپ اولیه کام',
    arterySafetyAlertFa: alert,
  }
}

// ── Root Coverage Esthetic Score (RES) Evaluation ──
export interface ResScoreInput {
  isCompleteRootCoverageAchieved: boolean // 6 pts if 100%, 3 pts if partial
  isMarginalContourHarmonious: boolean // 1 pt
  isSoftTissueTextureNatural: boolean // 1 pt
  isMucogingivalJunctionAligned: boolean // 1 pt
  isGingivalColorMatching: boolean // 1 pt
}

export interface ResScoreReport {
  totalScore: number // 0 to 10
  estheticOutcomeCategoryFa: 'عالی (ایده‌آل)' | 'خوب' | 'متوسط' | 'ضعیف'
  detailedBreakdownFa: string
}

/**
 * Evaluates clinical outcome using the Root Coverage Esthetic Score (RES - Cairo et al. 2009).
 */
export function calculateRootCoverageEstheticScore(input: ResScoreInput): ResScoreReport {
  let marginPts = 0
  if (input.isCompleteRootCoverageAchieved) {
    marginPts = 6
  } else {
    marginPts = 3
  }

  const total =
    marginPts +
    (input.isMarginalContourHarmonious ? 1 : 0) +
    (input.isSoftTissueTextureNatural ? 1 : 0) +
    (input.isMucogingivalJunctionAligned ? 1 : 0) +
    (input.isGingivalColorMatching ? 1 : 0)

  let outcome: 'عالی (ایده‌آل)' | 'خوب' | 'متوسط' | 'ضعیف' = 'ضعیف'
  if (total >= 9) outcome = 'عالی (ایده‌آل)'
  else if (total >= 7) outcome = 'خوب'
  else if (total >= 5) outcome = 'متوسط'

  return {
    totalScore: total,
    estheticOutcomeCategoryFa: outcome,
    detailedBreakdownFa: `امتیاز زیبایی پوشش ریشه (RES): ${toPersianDigits(total)} از ۱۰ امتیاز (${outcome}). مارجین لثه: ${marginPts}، کانتور: ${input.isMarginalContourHarmonious ? 1 : 0}، بافت: ${input.isSoftTissueTextureNatural ? 1 : 0}، خط موکوژینژیوال: ${input.isMucogingivalJunctionAligned ? 1 : 0}، رنگ لثه: ${input.isGingivalColorMatching ? 1 : 0}.`,
  }
}
