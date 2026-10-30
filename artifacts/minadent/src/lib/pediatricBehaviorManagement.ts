/**
 * pediatricBehaviorManagement.ts — Pediatric Behavior Guidance & Anesthetic Safety Engine
 *
 * Implements AAPD (American Academy of Pediatric Dentistry) clinical standards:
 * 1. Frankl Behavior Rating Scale (Rating 1 Definitely Negative to Rating 4 Definitely Positive).
 * 2. Behavior Guidance Techniques:
 *    - Basic: Tell-Show-Do (TSD), Distraction, Positive Reinforcement, Voice Control.
 *    - Advanced: Nitrous Oxide (N2O/O2) Conscious Sedation, Outpatient General Anesthesia (GA).
 * 3. Pediatric Local Anesthetic Maximum Dose Calculator (Prevention of LAST - Systemic Toxicity):
 *    - Lidocaine 2% with 1:100k Epi: 4.4 mg/kg (36 mg lidocaine per 1.8 mL carpule).
 *    - Articaine 4%: Prohibited under 4 years of age; 7.0 mg/kg max (72 mg articaine per 1.8 mL carpule).
 *    - Mepivacaine 3% plain: 4.4 mg/kg (54 mg per 1.8 mL carpule).
 */

export type FranklBehaviorScale =
  | 'RATING_1_DEFINITELY_NEGATIVE' // --
  | 'RATING_2_NEGATIVE' // -
  | 'RATING_3_POSITIVE' // +
  | 'RATING_4_DEFINITELY_POSITIVE' // ++

export type AnestheticAgentType = 'LIDOCAINE_2_PERCENT_EPI' | 'ARTICAINE_4_PERCENT_EPI' | 'MEPIVACAINE_3_PERCENT_PLAIN'

export interface PediatricPatientEncounter {
  patientId: string
  childAgeYears: number
  childWeightKg: number
  franklRating: FranklBehaviorScale
  hasHistoryOfDentalTraumaOrPhobia: boolean
  isMultipleQuadInvasiveCarePlanned: boolean
  chosenAnesthetic: AnestheticAgentType
}

export interface PediatricBehaviorPlanResult {
  franklRating: FranklBehaviorScale
  franklDescriptionFa: string
  recommendedBehaviorTechniquesFa: string[]
  isSedationOrGaIndicated: boolean
  sedationRecommendationFa?: string
  maximumAllowableDoseMg: number
  mgPerCarpule: number
  maximumSafeCarpulesCount: number
  anestheticSafetyAlertsFa: string[]
}

/**
 * Calculates pediatric behavior guidance strategy and exact safe local anesthetic carpule limits.
 */
export function evaluatePediatricEncounter(input: PediatricPatientEncounter): PediatricBehaviorPlanResult {
  const techniques: string[] = []
  const alerts: string[] = []

  // 1. Frankl scale analysis
  let franklDesc = ''
  let isGaIndicated = false
  let sedationNote: string | undefined

  switch (input.franklRating) {
    case 'RATING_1_DEFINITELY_NEGATIVE':
      franklDesc = 'درجه ۱ فرانکل (کاملاً منفی --): امتناع شدید از درمان، فریاد، ترس شدید و مقاومت فیزیکی'
      techniques.push('تکنیک‌های آرام‌سازی تدریجی و شرطی‌سازی مثبت با حضور یکی از والدین')
      if (input.isMultipleQuadInvasiveCarePlanned || input.childAgeYears < 4) {
        isGaIndicated = true
        sedationNote = 'اندیکاسیون بیهوشی عمومی (General Anesthesia) در اتاق عمل بیمارستان یا سدیشن استنشاقی عمیق'
      } else {
        techniques.push('سدیشن هوشیارانه با اکسید نیترو (N2O/O2 Inhalation Sedation)')
      }
      break

    case 'RATING_2_NEGATIVE':
      franklDesc = 'درجه ۲ فرانکل (منفی -): عدم تمایل اولیه به همکاری، بی‌میل و گوشه‌گیر ولی بدون مقاومت حاد فیزیکی'
      techniques.push('تکنیک بگو-نشان‌بده-انجام‌بده (Tell-Show-Do)')
      techniques.push('پرت‌کردن حواس (Distraction) با پخش کارتون یا عینک واقعیت مجازی')
      techniques.push('تقویت مثبت کلامی (Positive Reinforcement) پس از هر مرحله موفق')
      if (input.childAgeYears >= 4) {
        sedationNote = 'سدیشن اکسید نیترو (گاز خنده N2O تا حداکثر ۵۰٪) جهت تسهیل تزریق بی‌حسی'
      }
      break

    case 'RATING_3_POSITIVE':
      franklDesc = 'درجه ۳ فرانکل (مثبت +): پذیرش درمان همراه با احتیاط و رعایت دستورات پزشک'
      techniques.push('تکنیک Tell-Show-Do استاندارد و پاداش تشویقی در انتهای جلسه')
      break

    case 'RATING_4_DEFINITELY_POSITIVE':
      franklDesc = 'درجه ۴ فرانکل (کاملاً مثبت ++): رابطه صمیمانه عالی با دندانپزشک، خندان و علاقه‌مند به وسایل'
      techniques.push('درمان روتین دندانپزشکی همراه با تشویق و تقویت اعتماد به نفس کودک')
      break
  }

  // 2. Anesthetic dosage safety calculations (Clark's rule & AAPD mg/kg limits)
  let maxMgPerKg = 4.4
  let mgPerCarpule = 36 // 1.8 mL of 2% (20 mg/mL * 1.8 = 36 mg)

  if (input.chosenAnesthetic === 'ARTICAINE_4_PERCENT_EPI') {
    if (input.childAgeYears < 4) {
      alerts.push('هشدار قرمز دارویی اطفال: مصرف آرتیکائین در کودکان زیر ۴ سال طبق FDA/AAPD منع مصرف دارد!')
    }
    maxMgPerKg = 7.0
    mgPerCarpule = 72 // 1.8 mL of 4% (40 mg/mL * 1.8 = 72 mg)
  } else if (input.chosenAnesthetic === 'MEPIVACAINE_3_PERCENT_PLAIN') {
    maxMgPerKg = 4.4
    mgPerCarpule = 54 // 1.8 mL of 3% (30 mg/mL * 1.8 = 54 mg)
  }

  const maxTotalMg = Number((input.childWeightKg * maxMgPerKg).toFixed(1))
  const maxCarpules = Number((maxTotalMg / mgPerCarpule).toFixed(2))

  if (maxCarpules < 1.0) {
    alerts.push(
      `هشدار دوز اطفال: به دلیل وزن پایین کودک (${input.childWeightKg} کیلوگرم)، حداکثر دوز مجاز کمتر از ۱ کارپول کامل (${maxCarpules} کارپول) است! تزریق بیش از این مقدار خطر سمیت سیستمیک دارد.`
    )
  }

  return {
    franklRating: input.franklRating,
    franklDescriptionFa: franklDesc,
    recommendedBehaviorTechniquesFa: techniques,
    isSedationOrGaIndicated: isGaIndicated,
    sedationRecommendationFa: sedationNote,
    maximumAllowableDoseMg: maxTotalMg,
    mgPerCarpule,
    maximumSafeCarpulesCount: maxCarpules,
    anestheticSafetyAlertsFa: alerts,
  }
}
