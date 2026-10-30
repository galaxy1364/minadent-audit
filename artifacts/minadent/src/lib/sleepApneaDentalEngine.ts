/**
 * sleepApneaDentalEngine.ts — Dental Sleep Medicine & Obstructive Sleep Apnea (OSA) Engine
 *
 * Implements AASM & AADSM dental sleep medicine protocols:
 * 1. Screening Metrics:
 *    - STOP-BANG score (Low 0-2, Intermediate 3-4, High 5-8).
 *    - Epworth Sleepiness Scale (ESS 0-24).
 *    - Polysomnography AHI classification (Normal <5, Mild 5-14.9, Moderate 15-29.9, Severe >=30).
 * 2. Mandibular Advancement Device (MAD) Candidacy & Hard-Stop Contraindications:
 *    - Minimum retention teeth count (>= 8-10 sound teeth per arch).
 *    - Periodontal mobility >= Grade 2 hard-stop.
 *    - Active TMD / TMJ severe arthralgia hard-stop.
 * 3. George Gauge Protrusion Titration Protocol:
 *    - Baseline 60-70% of maximum voluntary protrusion.
 *    - Weekly titration steps (0.5 - 1.0 mm).
 * 4. Morning Occlusal Repositioner & Side-Effect Prevention (Preventing posterior open bite).
 * 5. Persian sleep clinic referral reports & CPAP co-therapy guidelines.
 */

export type OsaSeverity = 'NORMAL' | 'MILD_OSA' | 'MODERATE_OSA' | 'SEVERE_OSA'
export type StopBangRisk = 'LOW_RISK' | 'INTERMEDIATE_RISK' | 'HIGH_RISK'

export interface SleepScreeningInput {
  patientId: string
  ageYears: number
  bmi: number // BMI > 35 is a STOP-BANG factor
  neckCircumferenceCm: number // > 43cm (men) or > 40cm (women)
  stopBangScore: number // 0-8
  epworthSleepinessScore: number // 0-24
  polysomnographyAhi?: number // Apnea-Hypopnea Index from PSG
  minimumOxygenSaturationPercent?: number // SpO2 nadir
  isCpapIntolerantOrRefusing: boolean
  // Dental & Oral Exam Metrics
  soundTeethMaxillaCount: number
  soundTeethMandibleCount: number
  hasSeverePeriodontalMobility: boolean // Grade 2 or 3
  hasActiveTmdPainOrSevereTrismus: boolean
  maxVoluntaryProtrusionMm: number // George gauge measurement (typically 8-12mm)
}

export interface SleepApneaAssessmentReport {
  osaSeverity: OsaSeverity
  stopBangRisk: StopBangRisk
  isMadApplianceIndicated: boolean
  dentalContraindicationsFa: string[]
  recommendedInitialProtrusionMm: number
  protrusionPercentageOfMax: number
  maxSafeTitrationMm: number
  titrationProtocolFa: string
  morningRepositionerGuidanceFa: string
  clinicalRecommendationsFa: string[]
  summaryFa: string
}

/**
 * Assesses patient OSA status, MAD oral appliance eligibility, and George gauge titration.
 */
export function evaluateSleepApneaOralAppliance(input: SleepScreeningInput): SleepApneaAssessmentReport {
  const contraindications: string[] = []
  const recommendations: string[] = []

  // 1. STOP-BANG Risk
  let stopBangRisk: StopBangRisk = 'LOW_RISK'
  if (input.stopBangScore >= 5) {
    stopBangRisk = 'HIGH_RISK'
  } else if (input.stopBangScore >= 3) {
    stopBangRisk = 'INTERMEDIATE_RISK'
  }

  // 2. AHI Severity
  let osaSeverity: OsaSeverity = 'NORMAL'
  const ahi = input.polysomnographyAhi

  if (typeof ahi === 'number') {
    if (ahi >= 30) {
      osaSeverity = 'SEVERE_OSA'
    } else if (ahi >= 15) {
      osaSeverity = 'MODERATE_OSA'
    } else if (ahi >= 5) {
      osaSeverity = 'MILD_OSA'
    }
  } else if (stopBangRisk === 'HIGH_RISK') {
    recommendations.push(
      'بیمار فاقد تست پلی‌سومنوگرافی (تست خواب شبانه PSG) است. ارجاع فوری جهت انجام تست خواب شبانه الزامی است.'
    )
  }

  // 3. Dental Contraindications
  if (input.soundTeethMaxillaCount < 8 || input.soundTeethMandibleCount < 8) {
    contraindications.push(
      `تعداد ناکافی دندان‌های تکیه‌گاه (فک بالا: ${input.soundTeethMaxillaCount}، فک پایین: ${input.soundTeethMandibleCount}). حداقل ۸ الی ۱۰ دندان پایدار در هر فک جهت گیر دستگاه پیش‌آورنده فک (MAD) الزامی است.`
    )
  }

  if (input.hasSeverePeriodontalMobility) {
    contraindications.push(
      'وجود لقی شدید دندانی (درجه ۲ یا ۳): نیروهای افقی جلوآورنده فک باعث لقی بیشتر و از دست رفتن دندان‌ها می‌شود.'
    )
  }

  if (input.hasActiveTmdPainOrSevereTrismus) {
    contraindications.push(
      'وجود اختلال فعال، درد شدید و التهاب حاد در مفصل گیجگاهی-فکی (TMJ): دستگاه MAD به دلیل اعمال کشش بر کندیل منع مصرف اولیه دارد.'
    )
  }

  // 4. MAD Appliance Indication
  let isMadIndicated = false

  if (contraindications.length === 0) {
    if (osaSeverity === 'MILD_OSA' || osaSeverity === 'MODERATE_OSA') {
      isMadIndicated = true
      recommendations.push('دستگاه داخل دهانی جلوآورنده فک پایین (MAD) به عنوان خط اول درمان تایید می‌شود.')
    } else if (osaSeverity === 'SEVERE_OSA') {
      if (input.isCpapIntolerantOrRefusing) {
        isMadIndicated = true
        recommendations.push(
          'در آپنه شدید، خط اول درمان CPAP است. به دلیل عدم تحمل یا امتناع بیمار از ماسک CPAP، ساخت اورال اپلاینس سفارشی تایید می‌گردد.'
        )
      } else {
        recommendations.push('در آپنه شدید خواب (AHI >= 30)، درمان ارجح استاندارد طلایی ماسک تنفسی CPAP است.')
      }
    }
  }

  // 5. George Gauge Titration Calculations
  const maxProtrusion = Math.max(1, input.maxVoluntaryProtrusionMm)
  const initialPercentage = 65 // Standard baseline 65% of max voluntary protrusion
  const initialProtrusionMm = Number(((maxProtrusion * initialPercentage) / 100).toFixed(1))
  const maxSafeTitrationMm = Number((maxProtrusion * 0.85).toFixed(1))

  const titrationProtocolFa =
    `شروع با پروتکشن اولیه ۶۵٪ حداکثر پیش‌آوردگی فک (${initialProtrusionMm} میلی‌متر با بایت جورج گیج). ` +
    `در صورت تداوم خروپف یا خستگی روزانه، تیتراسیون هفتگی به میزان ۰.۵ میلی‌متر تا سقف حداکثر ایمن ${maxSafeTitrationMm} میلی‌متر مجاز است.`

  const morningRepositionerGuidanceFa =
    'تحویل پلاک ریپوزیشنر صبحگاهی (Morning Occlusal Positioner): ' +
    'بیمار باید هر روز صبح بلافاصله پس از بیدار شدن به مدت ۱۰ تا ۱۵ دقیقه پلاک صبحگاهی را در دهان قرار داده و آدامس بجود تا عضلات پتریگوئید لترال به اکلوژن مرکزی بازگردند و از اپن‌بایت خلفی پیشگیری شود.'

  let summaryFa = `ارزیابی اسلیپ آپنه و اورال اپلاینس: `
  if (contraindications.length > 0) {
    summaryFa += `دستگاه جلوآورنده فک به دلیل موانع بالینی و دندانی (${contraindications.length} مورد) مسدود شد.`
  } else if (isMadIndicated) {
    summaryFa += `بیمار کاندید مطلوب دستگاه MAD سفارشی فک پایین است (پروتروژن اولیه: ${initialProtrusionMm}mm).`
  } else {
    summaryFa += `نیازمند انجام تست خواب تکمیلی یا ارجاع به متخصص ریه و طب خواب.`
  }

  return {
    osaSeverity,
    stopBangRisk,
    isMadApplianceIndicated: isMadIndicated,
    dentalContraindicationsFa: contraindications,
    recommendedInitialProtrusionMm: initialProtrusionMm,
    protrusionPercentageOfMax: initialPercentage,
    maxSafeTitrationMm,
    titrationProtocolFa,
    morningRepositionerGuidanceFa,
    clinicalRecommendationsFa: recommendations,
    summaryFa,
  }
}
