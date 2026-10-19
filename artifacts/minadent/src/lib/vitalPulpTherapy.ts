/**
 * vitalPulpTherapy.ts — Vital Pulp Therapy & Regenerative Endodontics Engine
 *
 * Implements AAE (American Association of Endodontists) & ESE guidelines:
 * 1. Pulp Diagnostic Categories (Normal, Reversible Pulpitis, Symptomatic Irreversible, Necrosis).
 * 2. Thermal & Electrical Vitality Testing (Endo-Ice Cold, Heat, EPT).
 * 3. Bleeding Control Timing (< 2 mins DPC vs > 5 mins Pulpotomy / Pulpectomy).
 * 4. Immature Teeth with Open Apex Management:
 *    - Vital Pulp: Apexogenesis (Bioceramic MTA / Biodentine).
 *    - Necrotic Pulp: Regenerative Endodontic Procedure (REP / Revascularization) or Apexification.
 * 5. Coronal Seal & Long-term Follow-up Protocol.
 */

export type PulpDiagnosis =
  | 'NORMAL_PULP'
  | 'REVERSIBLE_PULPITIS'
  | 'SYMPTOMATIC_IRREVERSIBLE_PULPITIS'
  | 'ASYMPTOMATIC_IRREVERSIBLE_PULPITIS'
  | 'PULP_NECROSIS'

export type ApicalDiagnosis =
  | 'NORMAL_APICAL_TISSUES'
  | 'SYMPTOMATIC_APICAL_PERIODONTITIS'
  | 'ASYMPTOMATIC_APICAL_PERIODONTITIS'
  | 'CHRONIC_APICAL_ABSCESS'
  | 'ACUTE_APICAL_ABSCESS'

export type RecommendedPulpTherapy =
  | 'INDIRECT_PULP_CAPPING'
  | 'DIRECT_PULP_CAPPING_MTA'
  | 'PARTIAL_PULPOTOMY_CVEK'
  | 'FULL_CORONAL_PULPOTOMY'
  | 'PULPECTOMY_AND_ROOT_CANAL_THERAPY'
  | 'APEXOGENESIS_VITAL_PULP'
  | 'REGENERATIVE_ENDODONTICS_REVASCULARIZATION'

export interface PulpExaminationInput {
  toothNumberFdi: number // e.g. 11, 21, 36, 46
  coldTestResponse: 'IMMEDIATE_SHARP_RESOLVES_QUICKLY' | 'LINGERING_PAIN_OVER_10_SECONDS' | 'NO_RESPONSE'
  eptReading: number // 0-80 (80 = non-responsive)
  hasSpontaneousNocturnalPain: boolean
  isPercussionTender: boolean
  hasPeriapicalRadiolucency: boolean
  isApicalForamenOpenImmature: boolean // Open apex in young patient
  pulpExposureDiameterMm?: number
  hemostasisAchievedWithinMinutes?: number
}

export interface PulpTherapyPlanResult {
  pulpDiagnosis: PulpDiagnosis
  apicalDiagnosis: ApicalDiagnosis
  pulpDiagnosisFa: string
  apicalDiagnosisFa: string
  recommendedTherapy: RecommendedPulpTherapy
  recommendedTherapyFa: string
  biomaterialOfChoiceFa: string
  clinicalGuidanceFa: string[]
  isToothVital: boolean
}

/**
 * Evaluates endodontic vitality tests and generates vital pulp therapy recommendations.
 */
export function evaluateVitalPulpTherapy(exam: PulpExaminationInput): PulpTherapyPlanResult {
  const guidance: string[] = []

  // 1. Pulp Vitality Status
  let pDiag: PulpDiagnosis = 'NORMAL_PULP'
  let pDiagFa = 'پالپ زنده و نرمال (Normal Pulp)'
  let isVital = true

  if (exam.coldTestResponse === 'NO_RESPONSE' && exam.eptReading >= 80) {
    pDiag = 'PULP_NECROSIS'
    pDiagFa = 'نکروز کامل پالپ دندان (Pulp Necrosis - فاقد حیات)'
    isVital = false
  } else if (exam.coldTestResponse === 'LINGERING_PAIN_OVER_10_SECONDS' || exam.hasSpontaneousNocturnalPain) {
    pDiag = 'SYMPTOMATIC_IRREVERSIBLE_PULPITIS'
    pDiagFa = 'پالپیت برگشت‌ناپذیر علامت‌دار با درد تیرکشنده مداوم (Symptomatic Irreversible Pulpitis)'
  } else if (exam.coldTestResponse === 'IMMEDIATE_SHARP_RESOLVES_QUICKLY') {
    pDiag = 'REVERSIBLE_PULPITIS'
    pDiagFa = 'پالپیت برگشت‌پذیر به تحریکات حرارتی (Reversible Pulpitis)'
  }

  // 2. Apical Status
  let aDiag: ApicalDiagnosis = 'NORMAL_APICAL_TISSUES'
  let aDiagFa = 'بافت‌های پری‌اپیکال طبیعی فاقد حساسیت'

  if (exam.hasPeriapicalRadiolucency && exam.isPercussionTender) {
    aDiag = 'SYMPTOMATIC_APICAL_PERIODONTITIS'
    aDiagFa = 'پریودنتیت اپیکال علامت‌دار به همراه ضایعه رادیولوسنت دور ریشه'
  } else if (exam.hasPeriapicalRadiolucency) {
    aDiag = 'ASYMPTOMATIC_APICAL_PERIODONTITIS'
    aDiagFa = 'پریودنتیت اپیکال بدون علامت مزمن (کیست/گرانولوم رادیوگرافیک)'
  } else if (exam.isPercussionTender) {
    aDiag = 'SYMPTOMATIC_APICAL_PERIODONTITIS'
    aDiagFa = 'پریودنتیت اپیکال علامت‌دار (حساسیت شدید به دق دندان)'
  }

  // 3. Therapy Decision Tree
  let therapy: RecommendedPulpTherapy = 'INDIRECT_PULP_CAPPING'
  let therapyFa = 'پالپ کپینگ غیرمستقیم (حفظ لایه نازک عاج سالم)'
  let biomaterialFa = 'بایودنتین (Biodentine) یا کلسیم سیلیکات اصلاح‌شده با رزین'

  if (!isVital) {
    if (exam.isApicalForamenOpenImmature) {
      therapy = 'REGENERATIVE_ENDODONTICS_REVASCULARIZATION'
      therapyFa = 'درمان باززنده‌سازی پالپ (Regenerative Endodontics / Revascularization)'
      biomaterialFa = 'پاست سه‌گانه آنتی‌بیوتیک (Triple Antibiotic Paste)، ایجاد لخته خون در کانال و سیل با MTA'
      guidance.push('القای خونریزی از پری‌اپکس برای ورود سلول‌های بنیادی پاپیلا به داخل کانال ریشه')
      guidance.push('هدف: ضخیم شدن دیواره عاجی ریشه و بسته شدن طبیعی اپکس دندان نابالغ')
    } else {
      therapy = 'PULPECTOMY_AND_ROOT_CANAL_THERAPY'
      therapyFa = 'روت کانال تراپی کامل و پالپکتومی (Conventional RCT)'
      biomaterialFa = 'سیلر بایوسرامیک با گوتاپرکا با تکنیک تراکم عمقی گرم (Warm Vertical)'
    }
  } else {
    // Tooth is vital
    if (exam.isApicalForamenOpenImmature) {
      therapy = 'APEXOGENESIS_VITAL_PULP'
      therapyFa = 'آپکسوژنزیس جهت تکمیل طول ریشه با حفظ بافت زنده پالپ ریشه‌ای'
      biomaterialFa = 'پالپوتومی با کلسیم متاسیلیکات بیوسرامیک (MTA / Biodentine)'
      guidance.push('حفظ بافت زنده پالپ رادیکولار جهت ادامه عاج‌سازی و طویل‌شدن فیزیولوژیک ریشه')
    } else if (pDiag === 'SYMPTOMATIC_IRREVERSIBLE_PULPITIS') {
      const hemostasisTime = exam.hemostasisAchievedWithinMinutes || 10
      if (hemostasisTime <= 5) {
        therapy = 'FULL_CORONAL_PULPOTOMY'
        therapyFa = 'پالپوتومی کامل تاجی با بیوسرامیک (Vital Coronal Pulpotomy طبق گایدلاین جدید AAE)'
        biomaterialFa = 'ام‌تی‌ای بیوسرامیک خالص (White ProRoot MTA / Bio-C Repair)'
        guidance.push('هموستاز موفق با پنبه آغشته به سدیم هایپوکلریت ۲.۵٪ در کمتر از ۵ دقیقه')
      } else {
        therapy = 'PULPECTOMY_AND_ROOT_CANAL_THERAPY'
        therapyFa = 'روت کانال کامل به علت عدم دستیابی به هموستاز عروقی پالپ تاج'
        biomaterialFa = 'سیلر بیوسرامیک و گوتاپرکا'
      }
    } else {
      // Reversible or normal
      if (exam.pulpExposureDiameterMm && exam.pulpExposureDiameterMm <= 1.5) {
        therapy = 'DIRECT_PULP_CAPPING_MTA'
        therapyFa = 'پالپ کپینگ مستقیم با ام‌تی‌ای (Direct Pulp Capping)'
        biomaterialFa = 'بایودنتین یا ام‌تی‌ای با سیل تاجی فوری کامپوزیت'
      }
    }
  }

  guidance.push('مهر و موم تاجی نفوذناپذیر (Coronal Seal) بلافاصله در همان جلسه درمان الزامی است.')
  guidance.push('پیگیری رادیوگرافیک و تست حیات در فواصل ۶ و ۱۲ ماه جهت بررسی سلامت بافت پری‌اپکس.')

  return {
    pulpDiagnosis: pDiag,
    apicalDiagnosis: aDiag,
    pulpDiagnosisFa: pDiagFa,
    apicalDiagnosisFa: aDiagFa,
    recommendedTherapy: therapy,
    recommendedTherapyFa: therapyFa,
    biomaterialOfChoiceFa: biomaterialFa,
    clinicalGuidanceFa: guidance,
    isToothVital: isVital,
  }
}
