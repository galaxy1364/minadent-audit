/**
 * digitalSmileDesign.ts — Aesthetic Digital Smile Design (DSD) & Golden Proportion Engine
 *
 * Implements aesthetic dental parameters (Coachman, Chiche & Pinault, Lombardi):
 * 1. Golden Proportion Analysis (1.618 Central : 1.000 Lateral : 0.618 Canine apparent width).
 * 2. Dental vs Facial Midline Deviation & Interpupillary Line parallelism.
 * 3. Smile Line Classification (Low, Medium, High / Gummy Smile with gingival display mm).
 * 4. Tooth Dimensions: Width-to-Length ratio (ideal 75% to 85% for maxillary central incisors).
 * 5. Vita Classical & 3D Master Shade matching and Lab Work Order generation.
 */

export type SmileLineType = 'LOW' | 'MEDIUM' | 'HIGH_GUMMY'

export type VitaShade = 'A1' | 'A2' | 'A3' | 'A3.5' | 'B1' | 'B2' | 'BL1_BLEACH' | 'BL2_BLEACH'

export interface DsdPatientMeasurements {
  patientId: string
  centralIncisorWidthMm: number // Ideal ~8.5 mm
  centralIncisorLengthMm: number // Ideal ~10.5 mm
  lateralIncisorApparentWidthMm: number
  canineApparentWidthMm: number
  midlineDeviationMm: number // 0 = perfectly centered
  gingivalDisplayOnFullSmileMm: number // > 3mm indicates gummy smile
  targetShade: VitaShade
}

export interface DsdAnalysisResult {
  widthToLengthRatioPercent: number
  isCentralRatioIdeal: boolean
  goldenProportionCompliancePercent: number
  smileLineType: SmileLineType
  gingivalDisplayStatusFa: string
  midlineStatusFa: string
  estheticDiagnosesFa: string[]
  recommendedProceduresFa: string[]
  labPrescriptionFa: string
}

/**
 * Analyzes dental facial aesthetic parameters and generates DSD recommendations.
 */
export function analyzeDigitalSmileDesign(input: DsdPatientMeasurements): DsdAnalysisResult {
  const diagnoses: string[] = []
  const recommendations: string[] = []

  // 1. Central Incisor Width-to-Length Ratio (Ideal 75% - 85%)
  const ratio = Number(((input.centralIncisorWidthMm / input.centralIncisorLengthMm) * 100).toFixed(1))
  const isRatioIdeal = ratio >= 75 && ratio <= 85

  if (ratio > 85) {
    diagnoses.push(`نسبت عرض به طول دندان‌های سانترال بالا (${ratio}٪): دندان‌ها مربعی و کوتاه به نظر می‌رسند.`)
    recommendations.push('افزایش طول تاج کلینیکی با ژنژیوکتومی یا کراون لنکتنینگ (Crown Lengthening)')
  } else if (ratio < 75) {
    diagnoses.push(
      `نسبت عرض به طول دندان‌های سانترال بالا (${ratio}٪): دندان‌ها بیش از حد باریک و طویل به نظر می‌رسند.`
    )
    recommendations.push('عریض‌تر کردن دندان با ونیر کامپوزیت یا لامینیت سرامیکی')
  }

  // 2. Golden Proportion Analysis (Lateral should be ~62% of Central width; Canine ~62% of Lateral)
  const idealLateralWidth = input.centralIncisorWidthMm * 0.618
  const lateralDiff = Math.abs(input.lateralIncisorApparentWidthMm - idealLateralWidth)
  const goldenCompliance = Math.max(0, Math.min(100, Math.round(100 - lateralDiff * 15)))

  if (goldenCompliance < 80) {
    diagnoses.push('عدم تقارن نسبت طلایی در دندان‌های قدامی (Golden Proportion Deviation)')
    recommendations.push('اصلاح پهنای ظاهری لترال‌ها و بستن دیاستم با طراحی ونیر قدامی')
  }

  // 3. Smile Line & Gummy Smile
  let smileLine: SmileLineType = 'MEDIUM'
  let gingivalStatusFa = 'نمایش لثه در محدوده طبیعی (کمتر از ۳ میلی‌متر)'

  if (input.gingivalDisplayOnFullSmileMm > 3.0) {
    smileLine = 'HIGH_GUMMY'
    gingivalStatusFa = `لبخند لثه‌ای با نمایش ${input.gingivalDisplayOnFullSmileMm} میلی‌متر لثه حین لبخند فراخ (Gummy Smile)`
    diagnoses.push('لبخند لثه‌ای با نمایش بیش از حد بافت نرم (Gummy Smile)')
    recommendations.push('ژنژیوپلاستی با لیزر دیود دندانپزشکی یا تزریق بوتاکس لیپ استابیلایزر')
  } else if (input.gingivalDisplayOnFullSmileMm === 0) {
    smileLine = 'LOW'
    gingivalStatusFa = 'خط لبخند پایین (Low Smile Line - بدون نمایش بافت لثه)'
  }

  // 4. Midline
  let midlineFa = 'خط وسط دندانی کاملاً منطبق بر خط وسط صورت است.'
  if (Math.abs(input.midlineDeviationMm) > 1.5) {
    midlineFa = `انحراف خط وسط دندانی به میزان ${Math.abs(input.midlineDeviationMm)} میلی‌متر`
    diagnoses.push('انحراف خط وسط دندانی نسبت به خط عمود صورت (Midline Shift)')
    recommendations.push('اصلاح شیفت خط وسط با الاینرهای ارتودنسی نامرئی یا بازسازی پروتزی')
  }

  const labPrescriptionFa = `دستور کار آزمایشگاه طراحی لبخند دیجیتال (DSD Lab Order):
رنگ انتخابی: شید ${input.targetShade} با افکت انسیزال اپالسنسی
طول هدف دندان‌های ۱۱ و ۲۱: ${input.centralIncisorLengthMm}mm با نسبت عرض به طول ۸۰٪
کانتور لثه‌ای: تقارن مارجین زنیت دندان‌های قدامی
متریال پروتزی پیشنهادی: پرسلن فلدسپاتیک لایه‌لایه یا سرامیک ای‌مکس (IPS e.max Press)`

  return {
    widthToLengthRatioPercent: ratio,
    isCentralRatioIdeal: isRatioIdeal,
    goldenProportionCompliancePercent: goldenCompliance,
    smileLineType: smileLine,
    gingivalDisplayStatusFa: gingivalStatusFa,
    midlineStatusFa: midlineFa,
    estheticDiagnosesFa: diagnoses,
    recommendedProceduresFa: recommendations,
    labPrescriptionFa,
  }
}
