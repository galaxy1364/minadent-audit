/**
 * smileDynamicsEngine.ts — 3D Dynamic Smile Design & Duchenne Lip Dynamics Engine
 *
 * Implements Fradeani Esthetic Analysis & Coachman Digital Smile Design (DSD) principles:
 * 1. Facial and Dental Symmetry:
 *    - Facial Midline to Dental Midline deviation (imperceptible if < 2.0 mm).
 *    - Interpupillary line vs Incisal plane canting (aesthetic threshold < 2.0 degrees).
 * 2. Dynamic Lip Line & Gingival Exposure (Posed vs Duchenne Spontaneous Smile):
 *    - Low Lip Line: < 75% of clinical crown exposed.
 *    - Average Lip Line: 75-100% of crown + interdental papillae only.
 *    - High Lip Line (Gummy Smile): > 3.0 mm of continuous marginal gingiva exposed.
 * 3. Smile Arc Concordance:
 *    - Consonant: Curvature of maxillary incisal edges follows curvature of lower lip.
 *    - Flat: Straight incisal edge line with diminished youthfulness.
 *    - Reverse/Inverted: Incisal line curves away from lower lip (aesthetic disharmony).
 * 4. Phonetic Verification:
 *    - "M" Sound (Rest position): 2-4mm incisal display (Females), 1-2mm (Males).
 *    - "F/V" Sound: Incisal edges gently touch the inner vermilion wet-dry border of lower lip.
 *    - "S" Sound: Closest speaking space 1.0 - 1.5 mm without tooth clatter or phonetic lisp.
 * 5. Gummy Smile Etiological Triage:
 *    - Altered Passive Eruption (APE Type 1/2): Aesthetic crown lengthening with bone recontouring.
 *    - Hypermobile Upper Lip: Lip repositioning surgery or Botulinum Toxin A (2.5U per levator labii superioris alaeque nasi).
 *    - Vertical Maxillary Excess (VME): Orthognathic LeFort I superior repositioning.
 */

export type SmileArcType = 'CONSONANT' | 'FLAT' | 'REVERSE_INVERTED'

export type LipLineCategory = 'LOW_LIP_LINE' | 'AVERAGE_AESTHETIC' | 'HIGH_GUMMY_SMILE'

export interface PatientSmileInput {
  patientId: string
  gender: 'FEMALE' | 'MALE'
  dentalMidlineDeviationMm: number // Deviation from philtrum/facial midline
  incisalCantingDegrees: number // Angle between interpupillary line and incisal plane
  incisalDisplayAtRestMm: number // During "M" sound
  continuousGingivalExposureMm: number // During maximum spontaneous Duchenne smile
  smileArc: SmileArcType
  fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER' | 'TOO_LABIAL_IMPACT' | 'TOO_LINGUAL_DEFICIT'
  sSoundClosestSpeakingSpaceMm: number // Normal 1.0 - 1.5 mm
  isAlteredPassiveEruptionDetected: boolean // Short clinical crowns with CEJ under bone
  isUpperLipHypermobile: boolean // Lip excursion > 8.0 mm
  hasVerticalMaxillaryExcessVme: boolean
}

export interface SmileAssessmentReport {
  isSmileAestheticallyHarmonious: boolean
  lipLineCategory: LipLineCategory
  lipLineDescriptionFa: string
  phoneticEvaluationFa: string
  smileArcGuidanceFa: string
  gummySmileTreatmentPlanFa?: string[]
  aestheticInterventionsFa: string[]
  clinicalSummaryFa: string
}

/**
 * Analyzes dynamic smile parameters, phonetic clearances, and determines gummy smile interventions.
 */
export function evaluateSmileDynamics(input: PatientSmileInput): SmileAssessmentReport {
  const interventions: string[] = []
  let gummyTreatments: string[] | undefined = undefined

  // 1. Lip Line & Gummy Smile Analysis
  let lipLine: LipLineCategory = 'AVERAGE_AESTHETIC'
  let lipLineDesc = ''

  if (input.continuousGingivalExposureMm > 3.0) {
    lipLine = 'HIGH_GUMMY_SMILE'
    lipLineDesc = `لبخند لثه‌ای شدید (Gummy Smile): نمایش پیوسته ${input.continuousGingivalExposureMm.toFixed(1)} میلی‌متر لثه مارژینال در لبخند ماکزیمم دوشن (Duchenne Smile).`

    gummyTreatments = []
    if (input.isAlteredPassiveEruptionDetected) {
      gummyTreatments.push(
        'جراحی افزایش طول تاج زیبایی (Esthetic Crown Lengthening): ژنژیوکتومی همراه با استئوتومی و استئوپلاستی استخوان آلوئول جهت بازآفرینی پهنای بیولوژیک (فاصله ۳ میلی‌متری لبه استخوان تا CEJ).'
      )
    }
    if (input.isUpperLipHypermobile) {
      gummyTreatments.push(
        'جراحی ریپوزیشنینگ لب (Lip Repositioning Surgery) یا تزریق بوتاکس (Botulinum Toxin A) در عضله بالابرنده لب بالا و پره بینی (LLSAN) با دوز ۲.۵ واحد در هر طرف.'
      )
    }
    if (input.hasVerticalMaxillaryExcessVme) {
      gummyTreatments.push(
        'ارتودنسی جراحی و استئوتومی لوفورت ۱ فک بالا (LeFort I Superior Impaction) جهت اصلاح رشد بیش از حد عمودی اسکلت ماگزیلا.'
      )
    }
  } else if (input.continuousGingivalExposureMm < 0.0) {
    lipLine = 'LOW_LIP_LINE'
    lipLineDesc =
      'خط لبخند پایین (Low Lip Line): عدم نمایش کافی طول تاج دندان‌ها در لبخند که منجر به پیر به نظر رسیدن چهره می‌شود.'
  } else {
    lipLine = 'AVERAGE_AESTHETIC'
    lipLineDesc =
      'خط لبخند ایده‌آل و هماهنگ (Average Aesthetic Lip Line): نمایش کامل دندان‌ها به همراه راس پاپیلاهای بین دندانی بدون نمایش بیش از حد بافت لثه مارژینال.'
  }

  // 2. Incisal Display at Rest ("M" Sound)
  const idealRestDisplayMin = input.gender === 'FEMALE' ? 2.5 : 1.0
  const idealRestDisplayMax = input.gender === 'FEMALE' ? 4.0 : 2.5

  if (input.incisalDisplayAtRestMm < idealRestDisplayMin) {
    interventions.push(
      `طول دندان‌های انسیزال در حالت استراحت کمتر از حد ایده‌آل است (${input.incisalDisplayAtRestMm}mm در برابر کف مجاز ${idealRestDisplayMin}mm). افزایش طول لبه انسیزال با ونیرهای پرسلنی یا رزین بیومیمتیک توصیه می‌شود.`
    )
  } else if (input.incisalDisplayAtRestMm > idealRestDisplayMax + 1.0) {
    interventions.push(
      `طول بیش از حد لبه انسیزال در استراحت (${input.incisalDisplayAtRestMm}mm) که موجب تداخل با لب پایین و لبخند خرگوشی می‌شود.`
    )
  }

  // 3. Incisal Canting & Midline
  if (input.incisalCantingDegrees > 2.0) {
    interventions.push(
      `انحراف زاویه‌ای خط انسیزال (Incisal Canting: ${input.incisalCantingDegrees}°): فراتر از آستانه تشخیص چشم انسان (>۲ درجه)؛ نیازمند تصحیح ارتودنتیک اینتروژن/اکستروژن یا اصلاح تراش کانتور لبه ونیرها.`
    )
  }

  if (input.dentalMidlineDeviationMm > 2.0) {
    interventions.push(
      `انحراف خط وسط دندانی از خط تقارن صورت (${input.dentalMidlineDeviationMm}mm): بالاتر از آستانه ۲ میلی‌متر؛ نیازمند اصلاح مزیودیستال با ارتودنسی یا ونیر زیبایی.`
    )
  }

  // 4. Smile Arc
  let smileArcGuidance = ''
  if (input.smileArc === 'CONSONANT') {
    smileArcGuidance =
      'قوس لبخند هماهنگ و موازی با انحنای لب پایین (Consonant Smile Arc)؛ حفظ روابط ایده‌آل دندانی-لبی.'
  } else if (input.smileArc === 'FLAT') {
    smileArcGuidance =
      'قوس لبخند صاف (Flat Smile Arc): کاهش انحنای انسیزال سانترال‌ها؛ توصیه به بازسازی انحنای انسیزال با ونیر یا کامپوزیت لیرینگ.'
    interventions.push('اصلاح قوس صاف با بلندتر کردن انسیزال دندان‌های سانترال ماگزیلا نسبت به لترال‌ها.')
  } else {
    smileArcGuidance =
      'قوس لبخند معکوس (Reverse/Inverted Smile Arc): افت لبه‌های دندان‌های لترال یا سایش شدید سانترال‌ها که منجر به نمای منفی خنده می‌شود.'
    interventions.push('اصلاح قوس معکوس از طریق بازسازی کامل لبه‌های انسیزال با ونیر ای-مکس یا کامپوزیت لایه‌ای.')
  }

  // 5. Phonetic Evaluation
  const phoneticAlerts: string[] = []
  if (input.fSoundLipContactQuality === 'TOO_LABIAL_IMPACT') {
    phoneticAlerts.push(
      'صدای F/V با لب لبیال‌تر از خط وت-درای لب پایین تداخل دارد (دندان‌ها بیش از حد برجسته/لبیالی شده‌اند).'
    )
  } else if (input.fSoundLipContactQuality === 'TOO_LINGUAL_DEFICIT') {
    phoneticAlerts.push('صدای F/V به حد کافی به لبه لب پایین نمی‌رسد (دندان‌ها بیش از حد لینگوالی شده‌اند).')
  } else {
    phoneticAlerts.push('تلفظ حروف F و V کاملاً استاندارد با تماس دقیق لبه انسیزال بر خط وت-درای لب پایین.')
  }

  if (input.sSoundClosestSpeakingSpaceMm < 1.0) {
    phoneticAlerts.push(
      `فضای تکلم حروف صفیری (S Sound Space) بسیار فشرده است (${input.sSoundClosestSpeakingSpaceMm}mm)؛ خطر سایش لبه‌های دندان و صدای سوت (Lisping).`
    )
    interventions.push('اصلاح سطح پالاتال دندان‌های قدامی ماگزیلا جهت تامین حداقل ۱ میلی‌متر فضای تکلم سوت‌زنی.')
  }

  const isHarmonious =
    input.dentalMidlineDeviationMm <= 2.0 &&
    input.incisalCantingDegrees <= 2.0 &&
    input.continuousGingivalExposureMm <= 3.0 &&
    input.smileArc === 'CONSONANT' &&
    input.sSoundClosestSpeakingSpaceMm >= 1.0

  let summaryFa = ''
  if (isHarmonious) {
    summaryFa = 'آنالیز زیبایی لبخند در تعادل و هارمونی کامل با معیارهای فاشیال و فونتیک قرار دارد.'
  } else {
    summaryFa = `ناهماهنگی زیبایی در طراحی لبخند شناسایی شد (${lipLineDesc}). ${interventions.length} اقدام اصلاحی زیبایی توصیه گردید.`
  }

  return {
    isSmileAestheticallyHarmonious: isHarmonious,
    lipLineCategory: lipLine,
    lipLineDescriptionFa: lipLineDesc,
    phoneticEvaluationFa: phoneticAlerts.join(' | '),
    smileArcGuidanceFa: smileArcGuidance,
    gummySmileTreatmentPlanFa: gummyTreatments,
    aestheticInterventionsFa: interventions,
    clinicalSummaryFa: summaryFa,
  }
}
