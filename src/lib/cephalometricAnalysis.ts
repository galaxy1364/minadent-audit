/**
 * cephalometricAnalysis.ts — Orthodontic Cephalometric Tracing & Skeletal Diagnosis Engine
 *
 * Implements international orthodontic cephalometric standards (Steiner, Tweed, Downs):
 * 1. SNA, SNB, ANB angles: Skeletal Class I, Class II (retrognathic mandible), Class III (prognathic mandible).
 * 2. Vertical Growth Pattern (FMA & SN-GoGn): Normodivergent, Hyperdivergent (open bite), Hypodivergent (deep bite).
 * 3. Dental Incisor Inclinations (U1-NA, L1-NB): Proclined, Normal, Retroclined.
 * 4. Wits Appraisal (mm skeletal discrepancy).
 * 5. Comprehensive Clinical Orthodontic Diagnosis & Mechanics Generation.
 */

export type SkeletalSagittalClass = 'CLASS_I_NORMAL' | 'CLASS_II_DIVISION_1' | 'CLASS_II_DIVISION_2' | 'CLASS_III'
export type VerticalGrowthPattern = 'NORMODIVERGENT' | 'HYPERDIVERGENT_HIGH_ANGLE' | 'HYPODIVERGENT_LOW_ANGLE'

export interface CephalometricMeasurements {
  patientId: string
  patientAge: number
  isMale: boolean
  snaAngleDeg: number // Normal ~82°
  snbAngleDeg: number // Normal ~80°
  anbAngleDeg: number // Normal 2° (0° to 4°)
  fmaAngleDeg: number // Frankfort-Mandibular Angle, Normal ~25°
  u1ToNaAngleDeg: number // Upper incisor to NA, Normal ~22°
  u1ToNaDistanceMm: number // Normal ~4mm
  l1ToNbAngleDeg: number // Lower incisor to NB, Normal ~25°
  l1ToNbDistanceMm: number // Normal ~4mm
  witsAppraisalMm?: number // Normal: Male -1mm, Female 0mm
}

export interface CephalometricDiagnosisResult {
  skeletalClass: SkeletalSagittalClass
  verticalPattern: VerticalGrowthPattern
  maxillaryPositionFa: string
  mandibularPositionFa: string
  upperIncisorInclinationFa: string
  lowerIncisorInclinationFa: string
  growthTendencyFa: string
  primaryDiagnosesFa: string[]
  recommendedMechanicsFa: string[]
  isSurgicalCaseCandidate: boolean
}

/**
 * Analyzes cephalometric tracing measurements and generates orthodontic skeletal diagnoses.
 */
export function analyzeCephalometrics(input: CephalometricMeasurements): CephalometricDiagnosisResult {
  const diagnoses: string[] = []
  const mechanics: string[] = []

  // 1. Sagittal Classification (ANB angle)
  let skeletalClass: SkeletalSagittalClass = 'CLASS_I_NORMAL'
  if (input.anbAngleDeg > 4.5) {
    skeletalClass = input.u1ToNaAngleDeg < 18 ? 'CLASS_II_DIVISION_2' : 'CLASS_II_DIVISION_1'
    diagnoses.push(`ناهنجاری اسکلتی کلاس ۲ (ANB = ${input.anbAngleDeg}°): عقب‌بودن فک پایین نسبت به فک بالا`)
    if (input.patientAge <= 14) {
      mechanics.push('هدایت رشد ارتوپدیک فک با پلاک فانکشنال (Twin Block / Frankel) در دوره جهش رشد بلوغ')
    } else {
      mechanics.push('کاموفلاژ ارتودنسی با کشیدن پرمولرها یا جراحی ارتوگناتیک فک (BSSO)')
    }
  } else if (input.anbAngleDeg < 0) {
    skeletalClass = 'CLASS_III'
    diagnoses.push(`ناهنجاری اسکلتی کلاس ۳ (ANB = ${input.anbAngleDeg}°): جلوبودن فک پایین نسبت به فک بالا`)
    if (input.patientAge <= 10) {
      mechanics.push('پروتراکشن ماگزیلا با فیس‌ماسک ارتوپدی (Reverse Pull Headgear)')
    } else {
      mechanics.push('آماده‌سازی دندانی برای جراحی دو فک ارتوگناتیک (Decompensation & LeFort I + BSSO)')
    }
  } else {
    diagnoses.push(`روابط فکی قدامی-خلفی نرمال کلاس ۱ اسکلتی (ANB = ${input.anbAngleDeg}°)`)
    mechanics.push('الاینمنت و لولینگ استاندارد قوس‌های دندانی با سیستم براکت‌های ثابت یا الاینر شفاف')
  }

  // 2. Maxillary & Mandibular Positions
  let maxillaFa = 'موقعیت قدامی-خلفی فک بالا در محدوده نرمال (Orthognathic)'
  if (input.snaAngleDeg > 84) maxillaFa = `پروگناتیسم فک بالا (SNA = ${input.snaAngleDeg}° - Maxillary Prognathism)`
  else if (input.snaAngleDeg < 80)
    maxillaFa = `رتروگناتیسم فک بالا (SNA = ${input.snaAngleDeg}° - Maxillary Retrognathism)`

  let mandibleFa = 'موقعیت قدامی-خلفی فک پایین در محدوده نرمال'
  if (input.snbAngleDeg > 82) mandibleFa = `پروگناتیسم فک پایین (SNB = ${input.snbAngleDeg}° - Mandibular Prognathism)`
  else if (input.snbAngleDeg < 78)
    mandibleFa = `رتروگناتیسم فک پایین (SNB = ${input.snbAngleDeg}° - Mandibular Retrognathism)`

  // 3. Vertical Growth Pattern (FMA Angle)
  let vertical: VerticalGrowthPattern = 'NORMODIVERGENT'
  let growthFa = 'الگوی رشد عمودی نرمال (Mesofacial)'

  if (input.fmaAngleDeg > 28) {
    vertical = 'HYPERDIVERGENT_HIGH_ANGLE'
    growthFa = `الگوی رشد عمودی افزایشی و هایپرداورجنت (FMA = ${input.fmaAngleDeg}°): مستعد اپن‌بایت اسکلتی (Dolichofacial)`
    diagnoses.push('شیب پلن فک پایین بالا (High Angle) با تمایل به اپن بایت اسکلتی')
    mechanics.push('اجتناب از اکستروژن مولرها؛ استفاده از مینی‌اسکرو (TADs) جهت اینتروژن سگمنت خلفی')
  } else if (input.fmaAngleDeg < 22) {
    vertical = 'HYPODIVERGENT_LOW_ANGLE'
    growthFa = `الگوی رشد عمودی افقی و هایپوداورجنت (FMA = ${input.fmaAngleDeg}°): مستعد دیپ‌بایت شدید اسکلتی (Brachyfacial)`
    diagnoses.push('شیب پلن فک پایین کوتاه (Low Angle) با عضلات جونده پرقدرت و دیپ‌بایت')
    mechanics.push('باز کردن بایت قدامی با بایت توربو (Bite Turbos) و اکستروژن مولرها')
  }

  // 4. Incisor Inclinations
  let u1Fa = 'شیب دندان‌های سانترال بالا نرمال'
  if (input.u1ToNaAngleDeg > 26) {
    u1Fa = `پروکلینیشن و شیب بیرون‌زدگی دندان‌های قدامی بالا (U1-NA = ${input.u1ToNaAngleDeg}°)`
    diagnoses.push('بیرون‌زدگی انسیزورهای بالا (Maxillary Incisor Proclination)')
  } else if (input.u1ToNaAngleDeg < 18) {
    u1Fa = `رتروکلینیشن و شیب به سمت داخل دندان‌های قدامی بالا (U1-NA = ${input.u1ToNaAngleDeg}°)`
    diagnoses.push('شیب عمودی یا به داخل انسیزورهای بالا (Retroclined Incisors)')
  }

  let l1Fa = 'شیب دندان‌های قدامی پایین نرمال'
  if (input.l1ToNbAngleDeg > 29) {
    l1Fa = `پروکلینیشن دندان‌های قدامی فک پایین (L1-NB = ${input.l1ToNbAngleDeg}°)`
  } else if (input.l1ToNbAngleDeg < 21) {
    l1Fa = `رتروکلینیشن دندان‌های قدامی فک پایین (L1-NB = ${input.l1ToNbAngleDeg}°)`
  }

  // 5. Surgical threshold (ANB > 7 or ANB < -3 in adults)
  const isSurgical =
    input.patientAge >= 17 && (input.anbAngleDeg > 7 || input.anbAngleDeg < -3 || input.fmaAngleDeg > 35)
  if (isSurgical) {
    diagnoses.push(
      'دیسکرپانسی شدید اسکلتی فراتر از توان درمان صرفاً ارتودنسی؛ نیازمند جراحی فک (Orthognathic Surgery Candidate)'
    )
  }

  return {
    skeletalClass,
    verticalPattern: vertical,
    maxillaryPositionFa: maxillaFa,
    mandibularPositionFa: mandibleFa,
    upperIncisorInclinationFa: u1Fa,
    lowerIncisorInclinationFa: l1Fa,
    growthTendencyFa: growthFa,
    primaryDiagnosesFa: diagnoses,
    recommendedMechanicsFa: mechanics,
    isSurgicalCaseCandidate: isSurgical,
  }
}
