/**
 * oralPathologyStaging.ts — WHO Oral Cancer TNM Staging, Dysplasia Grading & Biopsy Protocol
 *
 * Implements international oral pathology & head/neck oncology guidelines:
 * 1. AJCC 8th Edition TNM Staging for Oral Cavity Carcinoma:
 *    - T-category with Depth of Invasion (DOI):
 *      T1 (<=2cm & DOI <=5mm), T2 (<=2cm & DOI 5-10mm, or 2-4cm & DOI <=10mm),
 *      T3 (>4cm or DOI >10mm), T4a (cortical bone/deep extrinsic muscle invasion), T4b (masticator space/skull base).
 *    - N-category with Extranodal Extension (ENE): N0, N1, N2a/b/c, N3a/b.
 *    - M-category: M0 vs M1.
 *    - Prognostic Stage Groups: Stage I, II, III, IVA, IVB, IVC.
 * 2. WHO Dysplasia Grading for Oral Potentially Malignant Disorders (OPMD / Leukoplakia):
 *    - Mild, Moderate, Severe Dysplasia, Carcinoma In Situ (CIS).
 * 3. Surgical Margin Adequacy:
 *    - Clear (>= 5 mm), Close (1-5 mm), Involved/Positive (< 1 mm).
 * 4. Persian oncology referral report, biopsy urgency, and follow-up timeline.
 */

export type OralLesionSite =
  | 'LATERAL_TONGUE'
  | 'FLOOR_OF_MOUTH'
  | 'BUCCAL_MUCOSA'
  | 'HARD_PALATE'
  | 'GINGIVA_ALVEOLAR_RIDGE'
  | 'RETROMOLAR_TRIGONE'
  | 'LIP'

export type DysplasiaGrade = 'NONE' | 'MILD_DYSPLASIA' | 'MODERATE_DYSPLASIA' | 'SEVERE_DYSPLASIA' | 'CARCINOMA_IN_SITU'

export type MarginStatus = 'CLEAR' | 'CLOSE' | 'INVOLVED_POSITIVE' | 'NOT_APPLICABLE'

export type ClinicalStageGroup =
  'STAGE_0_IN_SITU' | 'STAGE_I' | 'STAGE_II' | 'STAGE_III' | 'STAGE_IVA' | 'STAGE_IVB' | 'STAGE_IVC'

export interface OralLesionClinicalInput {
  patientId: string
  site: OralLesionSite
  clinicalDescriptionFa: string // e.g. "زخم ایندوریت با حاشیه‌های برجسته و خونریزی خودبخودی"
  diameterMaxCm: number // Clinical or macroscopic tumor size
  depthOfInvasionMm: number // DOI in mm from reconstructed baseline
  hasCorticalBoneInvasion: boolean
  hasDeepExtrinsicMuscleInvasion: boolean // genioglossus, hyoglossus, palatoglossus
  hasMasticatorSpaceOrSkullBaseInvasion: boolean
  // Regional Nodal Status
  ipsilateralLymphNodesCount: number
  largestLymphNodeDiameterCm: number
  hasContralateralOrBilateralNodes: boolean
  hasExtranodalExtensionEne: boolean // ENE clinical or pathological
  // Metastasis
  hasDistantMetastasis: boolean // e.g. pulmonary nodules
  // Histopathology
  histopathologicalDysplasia?: DysplasiaGrade
  surgicalMarginClearanceMm?: number
}

export interface OralPathologyReport {
  tCategory: 'Tis' | 'T1' | 'T2' | 'T3' | 'T4a' | 'T4b'
  nCategory: 'N0' | 'N1' | 'N2a' | 'N2b' | 'N2c' | 'N3a' | 'N3b'
  mCategory: 'M0' | 'M1'
  overallStage: ClinicalStageGroup
  overallStageFa: string
  dysplasiaLevelFa: string
  marginStatus: MarginStatus
  marginStatusFa: string
  malignancyRiskTier: 'BENIGN' | 'LOW_PREMALIGNANT' | 'HIGH_PREMALIGNANT' | 'INVASIVE_MALIGNANCY'
  urgentOncologyReferralRequired: boolean
  biopsyProtocolGuidanceFa: string[]
  clinicalActionPlanFa: string[]
  oncologyReportSummaryFa: string
}

/**
 * Calculates AJCC 8th edition TNM stage, WHO dysplasia classification, and surgical margin safety.
 */
export function evaluateOralPathologyStaging(input: OralLesionClinicalInput): OralPathologyReport {
  const actions: string[] = []
  const biopsyGuidance: string[] = []

  // 1. T-Category (Tumor size & Depth of Invasion - DOI)
  let tCat: 'Tis' | 'T1' | 'T2' | 'T3' | 'T4a' | 'T4b' = 'T1'

  if (input.histopathologicalDysplasia === 'CARCINOMA_IN_SITU' && input.depthOfInvasionMm === 0) {
    tCat = 'Tis'
  } else if (input.hasMasticatorSpaceOrSkullBaseInvasion) {
    tCat = 'T4b'
  } else if (input.hasCorticalBoneInvasion || input.hasDeepExtrinsicMuscleInvasion) {
    tCat = 'T4a'
  } else if (input.diameterMaxCm > 4.0 || input.depthOfInvasionMm > 10.0) {
    tCat = 'T3'
  } else if (
    (input.diameterMaxCm <= 2.0 && input.depthOfInvasionMm > 5.0 && input.depthOfInvasionMm <= 10.0) ||
    (input.diameterMaxCm > 2.0 && input.diameterMaxCm <= 4.0 && input.depthOfInvasionMm <= 10.0)
  ) {
    tCat = 'T2'
  } else {
    tCat = 'T1'
  }

  // 2. N-Category (Lymph Nodes & ENE)
  let nCat: 'N0' | 'N1' | 'N2a' | 'N2b' | 'N2c' | 'N3a' | 'N3b' = 'N0'

  if (input.hasExtranodalExtensionEne) {
    nCat = input.hasContralateralOrBilateralNodes || input.largestLymphNodeDiameterCm > 3.0 ? 'N3b' : 'N3b'
  } else if (input.largestLymphNodeDiameterCm > 6.0) {
    nCat = 'N3a'
  } else if (input.hasContralateralOrBilateralNodes && input.largestLymphNodeDiameterCm <= 6.0) {
    nCat = 'N2c'
  } else if (input.ipsilateralLymphNodesCount > 1 && input.largestLymphNodeDiameterCm <= 6.0) {
    nCat = 'N2b'
  } else if (
    input.ipsilateralLymphNodesCount === 1 &&
    input.largestLymphNodeDiameterCm > 3.0 &&
    input.largestLymphNodeDiameterCm <= 6.0
  ) {
    nCat = 'N2a'
  } else if (input.ipsilateralLymphNodesCount === 1 && input.largestLymphNodeDiameterCm <= 3.0) {
    nCat = 'N1'
  } else {
    nCat = 'N0'
  }

  // 3. M-Category
  const mCat: 'M0' | 'M1' = input.hasDistantMetastasis ? 'M1' : 'M0'

  // 4. Overall Stage Grouping (AJCC 8th Edition)
  let stage: ClinicalStageGroup = 'STAGE_I'
  let stageFa = 'مرحله ۱ (Stage I - بیماری موضعی اولیه با پیش‌آگهی مطلوب)'

  if (mCat === 'M1') {
    stage = 'STAGE_IVC'
    stageFa = 'مرحله ۴-سی (Stage IVC - متاستاز دوردست سیستمیک)'
  } else if (tCat === 'T4b' || nCat === 'N3a' || nCat === 'N3b') {
    stage = 'STAGE_IVB'
    stageFa = 'مرحله ۴-بی (Stage IVB - بیماری پیشرفته موضعی با گسترش به قاعده جمجمه یا غدد لنفاوی حجیم)'
  } else if (tCat === 'T4a' || nCat === 'N2a' || nCat === 'N2b' || nCat === 'N2c') {
    stage = 'STAGE_IVA'
    stageFa = 'مرحله ۴-آ (Stage IVA - تهاجم به استخوان کورتیکال فک یا درگیری چندگانه غدد لنفاوی)'
  } else if (tCat === 'T3' || nCat === 'N1') {
    stage = 'STAGE_III'
    stageFa = 'مرحله ۳ (Stage III - تومور بزرگتر از ۴ سانتیمتر یا عمق تهاجم بیش از ۱۰ میلیمتر یا درگیری تک‌گره لنفاوی)'
  } else if (tCat === 'T2' && nCat === 'N0') {
    stage = 'STAGE_II'
    stageFa = 'مرحله ۲ (Stage II - تومور ۲ تا ۴ سانتیمتر با غدد لنفاوی پاک)'
  } else if (tCat === 'Tis') {
    stage = 'STAGE_0_IN_SITU'
    stageFa = 'مرحله صفر (Stage 0 - کارسینوم درجا فاقد تهاجم به بافت همبند)'
  }

  // 5. Margin Status
  let marginStatus: MarginStatus = 'NOT_APPLICABLE'
  let marginStatusFa = 'بیوپسی تشخیصی اولیه (فاقد حاشیه رزکسیون قطعی)'

  if (typeof input.surgicalMarginClearanceMm === 'number') {
    if (input.surgicalMarginClearanceMm >= 5.0) {
      marginStatus = 'CLEAR'
      marginStatusFa = `حاشیه جراحی کاملاً پاک و ایمن (Clear Margin: ${input.surgicalMarginClearanceMm}mm >= 5mm)`
    } else if (input.surgicalMarginClearanceMm >= 1.0) {
      marginStatus = 'CLOSE'
      marginStatusFa = `حاشیه جراحی نزدیک و در معرض خطر عود (Close Margin: ${input.surgicalMarginClearanceMm}mm بین ۱ تا ۵ میلیمتر)`
      actions.push(
        'حاشیه جراحی نزدیک است. بررسی مجدد در توموربورد جهت تصمیم‌گیری در خصوص رادیوتراپی کمکی یا رزکسیون مجدد.'
      )
    } else {
      marginStatus = 'INVOLVED_POSITIVE'
      marginStatusFa = `حاشیه جراحی درگیر و مثبت (Positive Margin: کمتر از ۱ میلیمتر یا تماس سلول‌های تومور با مارژین)`
      actions.push('ایست انکولوژی: حاشیه جراحی مثبت است! الزام قطعی به جراحی مجدد جهت پاکسازی حاشیه یا پرتوفرمانی.')
    }
  }

  // 6. Dysplasia Level & Malignancy Risk
  let dysplasiaFa = 'فاقد دیسپلازی اپی‌تلیال'
  let riskTier: 'BENIGN' | 'LOW_PREMALIGNANT' | 'HIGH_PREMALIGNANT' | 'INVASIVE_MALIGNANCY' = 'INVASIVE_MALIGNANCY'

  if (input.histopathologicalDysplasia === 'CARCINOMA_IN_SITU') {
    dysplasiaFa = 'کارسینوم درجا (Carcinoma in Situ - آتیپی تمام ضخامت اپی‌تلیوم)'
    riskTier = 'HIGH_PREMALIGNANT'
  } else if (input.histopathologicalDysplasia === 'SEVERE_DYSPLASIA') {
    dysplasiaFa = 'دیسپلازی شدید (Severe Dysplasia - ریسک بالای بدخیمی)'
    riskTier = 'HIGH_PREMALIGNANT'
  } else if (input.histopathologicalDysplasia === 'MODERATE_DYSPLASIA') {
    dysplasiaFa = 'دیسپلازی متوسط (Moderate Dysplasia)'
    riskTier = 'LOW_PREMALIGNANT'
  } else if (input.histopathologicalDysplasia === 'MILD_DYSPLASIA') {
    dysplasiaFa = 'دیسپلازی خفیف (Mild Dysplasia)'
    riskTier = 'LOW_PREMALIGNANT'
  } else if (input.histopathologicalDysplasia === 'NONE') {
    dysplasiaFa = 'ضایعه خوش‌خیم بدون دیسپلازی'
    riskTier = 'BENIGN'
  }

  // Urgent Referral Determination
  const urgentOncologyReferralRequired =
    stage !== 'STAGE_0_IN_SITU' ||
    input.histopathologicalDysplasia === 'SEVERE_DYSPLASIA' ||
    input.histopathologicalDysplasia === 'CARCINOMA_IN_SITU' ||
    input.hasExtranodalExtensionEne ||
    input.hasCorticalBoneInvasion

  // Biopsy Guidance
  if (input.diameterMaxCm > 1.0) {
    biopsyGuidance.push(
      'ضایعه بزرگتر از ۱ سانتیمتر است: انجام بیوپسی اینسیژنال (Incisional Biopsy) از مرز بافت سالم و بیمار.'
    )
    biopsyGuidance.push('پرهیز اکید از بیوپسی در مرکز ضایعه به دلیل احتمال وجود بافت نکروتیک غیرتشخیصی.')
  } else {
    biopsyGuidance.push(
      'ضایعه کوچکتر از ۱ سانتیمتر: امکان انجام بیوپسی اکسینسیونال (Excisional Biopsy) با مارژین ۲ میلی‌متر بافت سالم.'
    )
  }
  biopsyGuidance.push(
    'نمونه فوراً در فرمالین ۱۰ درصد بافر خنثی (Neutral Buffered Formalin) با حجم ۱۰ برابر نمونه قرار گیرد.'
  )

  if (urgentOncologyReferralRequired) {
    actions.push('ارجاع اورژانسی در کمتر از ۴۸ ساعت به جراح فک و صورت / انکولوژیست سر و گردن.')
    actions.push('درخواست تصویربرداری تکمیلی CT/MRI گردن و تزریق کنتراست جهت بررسی تهاجم عروقی و لنفادنوپاتی.')
  }

  const oncologyReportSummaryFa = `گزارش پاتولوژی دهان ناحیه ${input.site}: استیجینگ AJCC 8th به صورت ${tCat} ${nCat} ${mCat} (${stageFa}). وضعیت حاشیه: ${marginStatusFa}.`

  return {
    tCategory: tCat,
    nCategory: nCat,
    mCategory: mCat,
    overallStage: stage,
    overallStageFa: stageFa,
    dysplasiaLevelFa: dysplasiaFa,
    marginStatus,
    marginStatusFa,
    malignancyRiskTier: riskTier,
    urgentOncologyReferralRequired,
    biopsyProtocolGuidanceFa: biopsyGuidance,
    clinicalActionPlanFa: actions,
    oncologyReportSummaryFa,
  }
}
