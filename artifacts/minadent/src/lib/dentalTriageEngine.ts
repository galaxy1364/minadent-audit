/**
 * dentalTriageEngine.ts — Emergency Dental Triage & Acute Critical Prioritization Engine
 *
 * Implements national and international emergency dental triage protocols (ADA, NHS England):
 * 1. Category 1 - RED (اورژانس حیاتی / Immediate):
 *    - Facial space cellulitis / Ludwig's Angina (airway obstruction risk).
 *    - Avulsed permanent tooth (Golden 60-minute window for periodontal ligament survival).
 *    - Uncontrolled arterial / venous post-extraction bleeding unresponsive to compression.
 * 2. Category 2 - YELLOW (فوری / Urgent within 24 hours):
 *    - Acute periapical abscess, severe irreversible pulpitis with swelling (VAS pain >= 8/10).
 *    - Traumatic crown fracture with direct pulp exposure.
 * 3. Category 3 - GREEN (غیرفوری / Routine Care):
 *    - Mild thermal sensitivity, lost restoration, debonded orthodontic bracket.
 */

export type TriageCategory = 'RED_IMMEDIATE' | 'YELLOW_URGENT' | 'GREEN_ROUTINE'

export interface TriageSymptomInput {
  hasAirwayDifficulty: boolean // تنگی نفس یا اختلال در بلع
  hasExpandingFacialSwelling: boolean // تورم در حال گسترش زیر فک یا اطراف چشم
  hasAvulsedPermanentTooth: boolean // دندان دائمی از ریشه خارج شده در اثر ضربه
  avulsionElapsedMinutes?: number
  hasUncontrolledBleeding: boolean // خونریزی مداوم بیش از ۳۰ دقیقه علی‌رغم گاز استریل
  painScoreVas: number // 0 to 10
  hasDirectPulpExposure: boolean
}

export interface TriageEvaluationResult {
  category: TriageCategory
  categoryTitleFa: string
  priorityScore: number // 100=highest emergency
  actionRequiredFa: string
  patientFirstAidInstructionsFa: string
  notifyOnCallDoctorImmediately: boolean
  maxWaitTimeMinutes: number
}

/**
 * Triages dental emergency symptoms into international urgency tiers.
 */
export function evaluateEmergencyTriage(input: TriageSymptomInput): TriageEvaluationResult {
  // 1. Life-Threatening / Airway / Ludwig's Angina Hard-Stop (RED)
  if (input.hasAirwayDifficulty || input.hasExpandingFacialSwelling) {
    return {
      category: 'RED_IMMEDIATE',
      categoryTitleFa: 'کد قرمز: اورژانس حیاتی (سلولیت پیش‌رونده / خطر انسداد مجاری تنفسی)',
      priorityScore: 100,
      actionRequiredFa: 'اعزام فوری به اورژانس جراحی فک و صورت بیمارستان یا تماس بیدرنگ با اورژانس ۱۱۵.',
      patientFirstAidInstructionsFa:
        'بیمار در وضعیت نشسته قرار گیرد، از دراز کشیدن خودداری شود و سریعاً اکسیژن دریافت نماید.',
      notifyOnCallDoctorImmediately: true,
      maxWaitTimeMinutes: 0,
    }
  }

  // 2. Avulsed Tooth (Time-critical: Golden Hour < 60 min)
  if (input.hasAvulsedPermanentTooth) {
    const elapsed = input.avulsionElapsedMinutes || 30
    const isWithinGoldenHour = elapsed <= 60

    return {
      category: 'RED_IMMEDIATE',
      categoryTitleFa: `کد قرمز: آولشن دندان دائمی (${elapsed} دقیقه از تروما گذشته)`,
      priorityScore: 95,
      actionRequiredFa: 'آماده‌سازی فوری یونیت دندانپزشکی جهت جایگذاری مجدد دندان (Reimplantation) و اسپلینت منعطف.',
      patientFirstAidInstructionsFa: isWithinGoldenHour
        ? 'به ریشه دندان دست نزنید! دندان را از تاج گرفته و در یک لیوان شیر سرد یا محلول سرم سالین قرار داده و در کمتر از ۳۰ دقیقه به کلینیک مراجعه کنید.'
        : 'دندان را مرطوب نگه داشته و جهت معاینه فوری استخوان آلوئولار و اسپلینت به مطب بیایید.',
      notifyOnCallDoctorImmediately: true,
      maxWaitTimeMinutes: 15,
    }
  }

  // 3. Uncontrolled Bleeding
  if (input.hasUncontrolledBleeding) {
    return {
      category: 'RED_IMMEDIATE',
      categoryTitleFa: 'کد قرمز: خونریزی فعال پس از جراحی دهان',
      priorityScore: 90,
      actionRequiredFa: 'پذیرش اورژانس، بررسی محل ساکت دندان، استفاده از ژلفوم/سرجیسل و بخیه فوری بافت نرم.',
      patientFirstAidInstructionsFa:
        'یک گاز استریل مرطوب یا چای کیسه‌ای خنک را روی محل خونریزی گذاشته و با دندان‌های مقابل به مدت ۳۰ دقیقه محکم فشار دهید. از تف کردن مداوم خودداری نمایید.',
      notifyOnCallDoctorImmediately: true,
      maxWaitTimeMinutes: 20,
    }
  }

  // 4. Acute Severe Pain / Abscess / Pulp Exposure (YELLOW)
  if (input.painScoreVas >= 7 || input.hasDirectPulpExposure) {
    return {
      category: 'YELLOW_URGENT',
      categoryTitleFa: 'کد زرد: وضعیت حاد اورژانس دندانپزشکی (درد شدید یا اکسپوز پالپ)',
      priorityScore: 60 + input.painScoreVas * 3,
      actionRequiredFa: 'پذیرش در نوبت اضطراری امروز جهت پالپوتومی اورژانس، بی‌حسی عمیق و تخلیه فشار آبسه.',
      patientFirstAidInstructionsFa:
        'استفاده از مسکن ضدالتهاب (ژلوفن یا استامینوفن کدئین)، پرهیز از گذاشتن قرص آسپرین روی لثه و کمپرس سرد روی گونه.',
      notifyOnCallDoctorImmediately: false,
      maxWaitTimeMinutes: 120,
    }
  }

  // 5. Routine / Elective (GREEN)
  return {
    category: 'GREEN_ROUTINE',
    categoryTitleFa: 'کد سبز: مراقبت غیرفوری و انتخابی',
    priorityScore: 20,
    actionRequiredFa: 'ثبت نوبت معاینه و درمان در اولین وقت خالی برنامه پزشک.',
    patientFirstAidInstructionsFa:
      'بهداشت دهان و دندان را با مسواک نرم رعایت فرمایید تا در موعد مقرر ویزیت انجام پذیرد.',
    notifyOnCallDoctorImmediately: false,
    maxWaitTimeMinutes: 1440, // 24 hours
  }
}
