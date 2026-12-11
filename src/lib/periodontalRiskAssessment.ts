/**
 * periodontalRiskAssessment.ts — Lang & Tonetti Periodontal Risk Assessment (PRA) Engine
 *
 * Implements the University of Bern / Lang & Tonetti (2003) Periodontal Risk Hexagon:
 * 1. BOP Site Percentage (< 10% Low, 10-25% Mod, > 25% High).
 * 2. Residual Periodontal Pockets >= 5mm (<= 4 Low, 5-8 Mod, >= 9 High).
 * 3. Tooth Loss from Periodontitis (<= 4 Low, 5-8 Mod, > 8 High).
 * 4. Alveolar Bone Loss / Age Ratio (BL/Age) (<= 0.5 Low, 0.5-1.0 Mod, > 1.0 High).
 * 5. Systemic Factor (Diabetes HbA1c %: Non-diabetic Low, HbA1c < 7.0% Mod, HbA1c >= 7.0% High).
 * 6. Environmental Factor (Smoking: Non-smoker Low, <= 10 cig/day Mod, > 10 cig/day High).
 *
 * Computes Overall Periodontal Recurrence Risk and Maintenance Recall Interval.
 */

export type PraVectorRisk = 'LOW' | 'MODERATE' | 'HIGH'

export type OverallPraCategory = 'LOW_RISK' | 'MODERATE_RISK' | 'HIGH_RISK'

export interface PraInputData {
  patientId: string
  patientAge: number
  bopPercentage: number
  pocketsFiveMmOrGreaterCount: number
  lostTeethCount: number
  worstSiteBoneLossPercent: number // e.g. 35% bone loss on radiograph
  isDiabetic: boolean
  hbA1cPercent?: number
  isSmoker: boolean
  cigarettesPerDay?: number
}

export interface PraVectorResult {
  score: number
  category: PraVectorRisk
  descriptionFa: string
}

export interface PraComprehensiveResult {
  bopVector: PraVectorResult
  pocketsVector: PraVectorResult
  toothLossVector: PraVectorResult
  boneLossAgeRatioVector: PraVectorResult
  systemicVector: PraVectorResult
  smokingVector: PraVectorResult
  highRiskVectorsCount: number
  moderateRiskVectorsCount: number
  overallRisk: OverallPraCategory
  overallRiskFa: string
  recommendedMaintenanceMonths: number
  clinicalActionPlanFa: string[]
}

/**
 * Evaluates the full 6-vector Lang & Tonetti Periodontal Risk Spider-Web.
 */
export function calculatePeriodontalRiskAssessment(input: PraInputData): PraComprehensiveResult {
  // 1. BOP %
  let bopCat: PraVectorRisk = 'LOW'
  if (input.bopPercentage > 25) bopCat = 'HIGH'
  else if (input.bopPercentage >= 10) bopCat = 'MODERATE'

  const bopVector: PraVectorResult = {
    score: input.bopPercentage,
    category: bopCat,
    descriptionFa: `خونریزی حین پروبینگ ${input.bopPercentage}٪ (معیار خطر: ${bopCat})`,
  }

  // 2. Residual pockets >= 5mm
  let pocketCat: PraVectorRisk = 'LOW'
  if (input.pocketsFiveMmOrGreaterCount >= 9) pocketCat = 'HIGH'
  else if (input.pocketsFiveMmOrGreaterCount >= 5) pocketCat = 'MODERATE'

  const pocketsVector: PraVectorResult = {
    score: input.pocketsFiveMmOrGreaterCount,
    category: pocketCat,
    descriptionFa: `تعداد پاکت‌های باقیمانده عمیق (>=5mm): ${input.pocketsFiveMmOrGreaterCount} پاکت`,
  }

  // 3. Tooth loss
  let toothCat: PraVectorRisk = 'LOW'
  if (input.lostTeethCount > 8) toothCat = 'HIGH'
  else if (input.lostTeethCount >= 5) toothCat = 'MODERATE'

  const toothLossVector: PraVectorResult = {
    score: input.lostTeethCount,
    category: toothCat,
    descriptionFa: `تعداد دندان‌های از دست رفته بر اثر پریودنتیت: ${input.lostTeethCount} دندان`,
  }

  // 4. Bone Loss / Age ratio
  const blRatio = Number((input.worstSiteBoneLossPercent / input.patientAge).toFixed(2))
  let blCat: PraVectorRisk = 'LOW'
  if (blRatio > 1.0) blCat = 'HIGH'
  else if (blRatio >= 0.5) blCat = 'MODERATE'

  const boneLossAgeRatioVector: PraVectorResult = {
    score: blRatio,
    category: blCat,
    descriptionFa: `نسبت تحلیل استخوان به سن بیمار (BL/Age): ${blRatio}`,
  }

  // 5. Systemic (Diabetes HbA1c)
  let sysCat: PraVectorRisk = 'LOW'
  let sysDesc = 'فاقد بیماری زمینه‌ای سیستمیک یا دیابت'
  if (input.isDiabetic) {
    const hba1c = input.hbA1cPercent || 8.0
    if (hba1c >= 7.0) {
      sysCat = 'HIGH'
      sysDesc = `دیابت با کنترل ضعیف (HbA1c = ${hba1c}٪)`
    } else {
      sysCat = 'MODERATE'
      sysDesc = `دیابت تحت کنترل مناسب (HbA1c = ${hba1c}٪)`
    }
  }

  const systemicVector: PraVectorResult = {
    score: input.hbA1cPercent || 0,
    category: sysCat,
    descriptionFa: sysDesc,
  }

  // 6. Smoking
  let smokeCat: PraVectorRisk = 'LOW'
  let smokeDesc = 'غیرسیگاری'
  const cigs = input.cigarettesPerDay || 0
  if (input.isSmoker) {
    if (cigs > 10) {
      smokeCat = 'HIGH'
      smokeDesc = `سیگاری سنگین (بیش از ۱۰ نخ در روز: ${cigs} نخ)`
    } else {
      smokeCat = 'MODERATE'
      smokeDesc = `سیگاری ملایم (تا ۱۰ نخ در روز: ${cigs} نخ)`
    }
  }

  const smokingVector: PraVectorResult = {
    score: cigs,
    category: smokeCat,
    descriptionFa: smokeDesc,
  }

  // Aggregate vectors
  const allVectors = [bopCat, pocketCat, toothCat, blCat, sysCat, smokeCat]
  const highCount = allVectors.filter((v) => v === 'HIGH').length
  const modCount = allVectors.filter((v) => v === 'MODERATE').length

  let overall: OverallPraCategory = 'LOW_RISK'
  let overallFa = 'ریسک پریودنتال پایین (Low Periodontal Risk)'
  let interval = 12
  const actions: string[] = []

  if (highCount >= 2) {
    overall = 'HIGH_RISK'
    overallFa = 'ریسک عود شدید پریودنتال (High Periodontal Recurrence Risk)'
    interval = 3
    actions.push('ویزیت و جرم‌گیری زیرلثه‌ای (SPT) هر ۳ ماه یک‌بار اجباری است.')
    actions.push('پایش عمق پروبینگ ۶ نقطه‌ای و ثبت شاخص پلاک دندانی در هر جلسه.')
    if (input.isSmoker) actions.push('مشاوره جدی ترک دخانیات جهت ممانعت از پیشرفت از دست رفتن استخوان.')
    if (input.isDiabetic) actions.push('ارجاع به متخصص غدد جهت بهینه‌سازی قند خون و کاهش HbA1c به زیر ۷٪.')
  } else if (highCount === 1 || modCount >= 2) {
    overall = 'MODERATE_RISK'
    overallFa = 'ریسک متوسط پریودنتال (Moderate Periodontal Risk)'
    interval = 6
    actions.push('جلسات نگهداری پریودنتال (SPT) هر ۶ ماه یک‌بار انجام شود.')
    actions.push('استفاده منظم از مسواک بین‌دندانی (Interdental Brush) و خمیردندان محافظ لثه.')
  } else {
    actions.push('ادامه چکاپ‌های سالیانه بهداشت دهان و دندان.')
  }

  return {
    bopVector,
    pocketsVector,
    toothLossVector,
    boneLossAgeRatioVector,
    systemicVector,
    smokingVector,
    highRiskVectorsCount: highCount,
    moderateRiskVectorsCount: modCount,
    overallRisk: overall,
    overallRiskFa: overallFa,
    recommendedMaintenanceMonths: interval,
    clinicalActionPlanFa: actions,
  }
}
