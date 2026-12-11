/**
 * patientRecallLoyalty.ts — CAMBRA Risk Assessment & Patient Recall Loyalty Engine
 *
 * Implements evidence-based preventive recall protocols (CAMBRA, ADA, EFP):
 * 1. CAMBRA (Caries Management by Risk Assessment) Risk Stratification (Low, Moderate, High, Extreme).
 * 2. Periodontal Maintenance Recall Schedule (3 Months, 6 Months, 12 Months).
 * 3. Churn Prevention Analytics (Identifies lost patients absent for > 9 months).
 * 4. Patient Engagement & Preventive Loyalty Incentives.
 */

export type CambraRiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME'

export interface PatientOralHealthProfile {
  patientId: string
  activeCariesCount: number
  deepPocketSitesCount: number
  hasHyposalivationOrXerostomia: boolean // خشکی دهان ناشی از دارو یا رادیوتراپی
  frequentSugarOrSnacking: boolean
  fluorideExposure: boolean
  lastVisitDateIso: string
}

export interface RecallRecommendationResult {
  riskLevel: CambraRiskLevel
  recommendedRecallIntervalMonths: number
  nextRecallDateShamsiOffsetDays: number
  isAtRiskOfChurn: boolean
  monthsSinceLastVisit: number
  preventiveProtocolsFa: string[]
  loyaltyIncentiveOfferFa: string
}

/**
 * Assesses CAMBRA dental caries risk and calculates preventive recall scheduling.
 */
export function calculateCambraRecallPlan(
  profile: PatientOralHealthProfile,
  referenceDate = new Date().toISOString()
): RecallRecommendationResult {
  let riskScore = 0

  if (profile.activeCariesCount >= 3) riskScore += 4
  else if (profile.activeCariesCount > 0) riskScore += 2

  if (profile.deepPocketSitesCount >= 4) riskScore += 3
  if (profile.hasHyposalivationOrXerostomia) riskScore += 4
  if (profile.frequentSugarOrSnacking) riskScore += 2
  if (!profile.fluorideExposure) riskScore += 1

  let riskLevel: CambraRiskLevel = 'LOW'
  let intervalMonths = 12
  const protocols: string[] = []

  if (riskScore >= 7 || profile.hasHyposalivationOrXerostomia) {
    riskLevel = 'EXTREME'
    intervalMonths = 3
    protocols.push('تجویز خمیردندان پرفلوئوراید ۵۰۰۰ppm (سدیم فلوراید ۱.۱٪)')
    protocols.push('استفاده از آدامس زایلیتول و ژل جایگزین بزاق جهت رفع زروستومیا')
    protocols.push('وارنیش فلوراید مطب هر ۳ ماه یک‌بار')
  } else if (riskScore >= 4) {
    riskLevel = 'HIGH'
    intervalMonths = 3
    protocols.push('پیگیری ویزیت و جرم‌گیری زیرلثه‌ای هر ۳ ماه یک‌بار')
    protocols.push('کاربرد دهان‌شویه کلرهگزیدین ۰.۱۲٪ به مدت ۲ هفته در هر فصل')
  } else if (riskScore >= 2) {
    riskLevel = 'MODERATE'
    intervalMonths = 6
    protocols.push('ویزیت دوره‌ای و جرم‌گیری هر ۶ ماه یک‌بار')
    protocols.push('کاربرد نخ دندان منظم و آموزش بهداشت اختصاصی')
  } else {
    protocols.push('ادامه مسواک منظم روزی ۲ بار و چکاپ سالیانه')
  }

  // Churn analysis
  const lastTime = new Date(profile.lastVisitDateIso).getTime()
  const nowTime = new Date(referenceDate).getTime()
  const daysSince = Math.max(0, Math.floor((nowTime - lastTime) / (1000 * 60 * 60 * 24)))
  const monthsSince = Number((daysSince / 30.4).toFixed(1))
  const isChurn = monthsSince >= 9.0

  const loyaltyOffer = isChurn
    ? 'بسته بازگشت به سلامت: معاینه کامل و ۵۰٪ تخفیف جرم‌گیری و بروساژ'
    : 'طرح حفظ لبخند: چکاپ دوره‌ای رایگان و فلورایدتراپی تشویقی'

  return {
    riskLevel,
    recommendedRecallIntervalMonths: intervalMonths,
    nextRecallDateShamsiOffsetDays: intervalMonths * 30,
    isAtRiskOfChurn: isChurn,
    monthsSinceLastVisit: monthsSince,
    preventiveProtocolsFa: protocols,
    loyaltyIncentiveOfferFa: loyaltyOffer,
  }
}
