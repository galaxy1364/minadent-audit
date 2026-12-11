/**
 * tmdOcclusionEngine.ts — Temporomandibular Joint (TMJ) & Occlusal TMD Diagnostic Engine
 *
 * Implements international orofacial pain & DC/TMD (Diagnostic Criteria for TMD) standards:
 * 1. Maximum Unassisted Mouth Opening (Normal >= 40mm, Restricted < 35mm / Trismus).
 * 2. TMJ Joint Sounds (Reciprocal Click: Disc Displacement with Reduction vs Crepitus: Osteoarthritis).
 * 3. Masticatory Muscle Tenderness Palpation (Masseter, Temporalis, Pterygoid spasm).
 * 4. Bruxism & Attrition Wear Index (Smith & Knight Index 0-3, Scalloped Tongue, Linea Alba).
 * 5. Centric Relation (CR) to Maximum Intercuspation (MIP) slide & occlusal interferences.
 * 6. Treatment Modalities (Michigan Stabilization Splint, LLLT laser, Physiotherapy).
 */

export type JointSoundType = 'NONE' | 'RECIPROCAL_CLICK' | 'CREPITUS_GRATING' | 'TERMINAL_THUD'

export type TmdDiagnosisCategory =
  | 'NORMAL_MASTICATORY_FUNCTION'
  | 'MYOFASCIAL_PAIN_MASTICATORY_MUSCLE_SPASM'
  | 'DISC_DISPLACEMENT_WITH_REDUCTION'
  | 'DISC_DISPLACEMENT_WITHOUT_REDUCTION_CLOSED_LOCK'
  | 'TMJ_OSTEOARTHRITIS_DEGENERATIVE'
  | 'SEVERE_BRUXISM_OCCLUSAL_COLLAPSE'

export interface TmdExaminationRecord {
  patientId: string
  maximumMouthOpeningMm: number // Normal >= 40mm
  lateralExcursionRightMm: number // Normal >= 8mm
  lateralExcursionLeftMm: number // Normal >= 8mm
  protrusionMm: number // Normal >= 7mm
  jointSoundRight: JointSoundType
  jointSoundLeft: JointSoundType
  hasMasseterTenderness: boolean
  hasTemporalisTenderness: boolean
  hasJointCapsuleTenderness: boolean
  toothWearAttritionGrade: 0 | 1 | 2 | 3 // 0=None, 1=Enamel, 2=Dentin, 3=Secondary dentin/Pulp
  hasScallopedTongueOrLineaAlba: boolean
  crToMipSlideMm: number // > 2mm indicates significant slide
}

export interface TmdDiagnosticReport {
  primaryDiagnosis: TmdDiagnosisCategory
  diagnosisTitleFa: string
  isMouthOpeningRestricted: boolean
  trismusAlertFa?: string
  jointPathologyFa: string
  muscleInvolvementFa: string
  occlusalWearAssessmentFa: string
  clinicalRecommendationsFa: string[]
  recommendedSplintTypeFa: string
}

/**
 * Diagnoses TMJ pathology and occlusal dysfunction based on DC/TMD criteria.
 */
export function evaluateTmdOcclusalStatus(exam: TmdExaminationRecord): TmdDiagnosticReport {
  const recommendations: string[] = []

  // 1. Mouth opening & Trismus
  const isRestricted = exam.maximumMouthOpeningMm < 35
  let trismusAlert: string | undefined
  if (exam.maximumMouthOpeningMm < 25) {
    trismusAlert = `تریسموس شدید و قفل‌شدگی مفصل (محدوده باز شدن: ${exam.maximumMouthOpeningMm}mm). احتمال جابجایی دیسک بدون جاافتادن (Closed Lock)!`
    recommendations.push('اقدام اورژانسی مانیپولاسیون فک و تزریق شستشوی مفصل (آرتروسنتز) یا کورتیکواستروئید')
  } else if (isRestricted) {
    trismusAlert = `محدودیت خفیف تا متوسط باز کردن دهان (${exam.maximumMouthOpeningMm}mm - نرمال بالای ۴۰mm)`
  }

  // 2. Joint Sounds & Pathology
  let jointDescFa = 'مفصل گیجگاهی-فکی دوطرفه فاقد صدا و کلیک پاتولوژیک است.'
  const hasCrepitus = exam.jointSoundRight === 'CREPITUS_GRATING' || exam.jointSoundLeft === 'CREPITUS_GRATING'
  const hasClick = exam.jointSoundRight === 'RECIPROCAL_CLICK' || exam.jointSoundLeft === 'RECIPROCAL_CLICK'

  if (hasCrepitus) {
    jointDescFa = 'وجود کریپیتاسیون (صدای سایش شن‌ریزه): تغییرات دژنراتیو غضروف و استئوآرتریت مفصل گیجگاهی-فکی'
    recommendations.push('درخواست رادیوگرافی CBCT اختصاصی مفصل TMJ جهت بررسی تحلیل کندیل و استئوفیت')
  } else if (hasClick) {
    jointDescFa =
      'صدای کلیک متقابل (Reciprocal Click): جابجایی قدامی دیسک با جاافتادن (Disc Displacement with Reduction)'
    recommendations.push('طراحی نایت‌گارد پایدارساز قدامی (Anterior Repositioning Appliance)')
  }

  // 3. Muscle involvement
  let muscleDescFa = 'عضلات جونده فاقد تندرنس یا اسپاسم هستند.'
  const hasMuscleSpasm = exam.hasMasseterTenderness || exam.hasTemporalisTenderness
  if (hasMuscleSpasm) {
    muscleDescFa = 'درد میوفاشیال و اسپاسم فعال در عضلات ماستر و تمپورالیس'
    recommendations.push('لیزرتراپی کم‌توان (LLLT) عضلات ماستر و تجویز شل‌کننده عضلانی (متوکاربامول/دیازپام)')
  }

  // 4. Wear & Occlusion
  let wearDesc = 'سایش دندانی در حد نرمال فیزیولوژیک'
  if (exam.toothWearAttritionGrade >= 2 || exam.hasScallopedTongueOrLineaAlba) {
    wearDesc = `سایش پاتولوژیک عاجی دندان‌ها (گرید ${exam.toothWearAttritionGrade}) به همراه کنگره‌ای شدن کناره زبان ناشی از براکسیسم شدید شبانه`
    recommendations.push('ساخت نایت‌گارد سخت اکریلیکی میشیگان (Michigan Hard Occlusal Splint) با ضخامت ۲ میلی‌متر')
  }

  if (exam.crToMipSlideMm > 2.0) {
    recommendations.push('اصلاح تداخلات اکلوزالی سنتریم در برابر اکلوژن حداکثری (Occlusal Equilibration)')
  }

  // Primary Diagnosis Determination
  let primary: TmdDiagnosisCategory = 'NORMAL_MASTICATORY_FUNCTION'
  let titleFa = 'عملکرد مفصل گیجگاهی-فکی و سیستم جونده نرمال'

  if (exam.maximumMouthOpeningMm < 25 && !hasClick) {
    primary = 'DISC_DISPLACEMENT_WITHOUT_REDUCTION_CLOSED_LOCK'
    titleFa = 'قفل‌شدگی حاد فک ناشی از جابجایی دیسک بدون جاافتادن (Closed Lock)'
  } else if (hasCrepitus) {
    primary = 'TMJ_OSTEOARTHRITIS_DEGENERATIVE'
    titleFa = 'استئوآرتریت دژنراتیو مفصل گیجگاهی-فکی (TMJ Osteoarthritis)'
  } else if (hasClick) {
    primary = 'DISC_DISPLACEMENT_WITH_REDUCTION'
    titleFa = 'جابجایی قدامی دیسک با جاافتادن (Disc Displacement with Reduction)'
  } else if (exam.toothWearAttritionGrade >= 2) {
    primary = 'SEVERE_BRUXISM_OCCLUSAL_COLLAPSE'
    titleFa = 'دندان‌قروچه شدید با سایش پیشرونده و کاهش بعد عمودی اکلوژن (Bruxism)'
  } else if (hasMuscleSpasm) {
    primary = 'MYOFASCIAL_PAIN_MASTICATORY_MUSCLE_SPASM'
    titleFa = 'درد میوفاشیال و اسپاسم شدید عضلات جونده (Myofascial Pain)'
  }

  const splintTypeFa =
    primary === 'DISC_DISPLACEMENT_WITH_REDUCTION'
      ? 'اسپلینت قدامی ژل‌بیس یا ریپوزیشنر قدامی (Anterior Repositioning Splint)'
      : 'اسپلینت سخت اکریلیکی میشیگان فک بالا (Maxillary Flat-Plane Michigan Splint) با راهنمای کانین'

  return {
    primaryDiagnosis: primary,
    diagnosisTitleFa: titleFa,
    isMouthOpeningRestricted: isRestricted,
    trismusAlertFa: trismusAlert,
    jointPathologyFa: jointDescFa,
    muscleInvolvementFa: muscleDescFa,
    occlusalWearAssessmentFa: wearDesc,
    clinicalRecommendationsFa: recommendations,
    recommendedSplintTypeFa: splintTypeFa,
  }
}
