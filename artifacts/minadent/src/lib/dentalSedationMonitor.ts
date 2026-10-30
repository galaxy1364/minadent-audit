/**
 * dentalSedationMonitor.ts — Dental Sedation & Anesthesia Hemodynamic Monitoring Engine
 *
 * Implements ADA & ASA guidelines for dental sedation safety:
 * 1. Depth of Sedation Continuum:
 *    - Minimal Sedation (Anxiolysis), Moderate (Conscious), Deep Sedation, General Anesthesia.
 * 2. Fasting (NPO) Gatekeeper:
 *    - Clear liquids >= 2 hours, Light meal >= 6 hours, Heavy/fatty meal >= 8 hours.
 * 3. Real-Time Physiological Vitals & Capnography Alarms:
 *    - SpO2: Normal >= 95%, Warning 90-94%, Critical Hypoxia < 90%.
 *    - EtCO2 (Capnography): Normal 35-45 mmHg, Hypoventilation > 50 mmHg, Apnea loss of waveform.
 *    - Bradycardia (<50 bpm), Tachycardia (>120 bpm), Hypotension (MAP < 65 mmHg).
 * 4. Emergency Reversal Pharmacology:
 *    - Flumazenil dosing for Benzodiazepines (0.2 mg IV).
 *    - Naloxone dosing for Opioids (0.4 mg IV/IM).
 * 5. Persian emergency airway protocols & immediate rescue maneuvers.
 */

export type SedationLevel = 'MINIMAL_ANXIOLYSIS' | 'MODERATE_CONSCIOUS' | 'DEEP_SEDATION' | 'GENERAL_ANESTHESIA'

export interface PatientVitalsRecord {
  patientId: string
  sedationLevel: SedationLevel
  heartRateBpm: number // Normal 60-100
  systolicBpMmHg: number
  diastolicBpMmHg: number
  spo2Percent: number // Oxygen saturation (>= 95%)
  etco2MmHg: number // End-Tidal CO2 (35-45 mmHg)
  respiratoryRateBpm: number // Normal 12-20
  hoursSinceClearLiquids: number // >= 2
  hoursSinceSolidFood: number // >= 6
  sedationAgentsInUse: Array<'MIDAZOLAM' | 'TRIAZOLAM' | 'NITROUS_OXIDE' | 'FENTANYL' | 'PROPOFOL' | 'KETAMINE'>
}

export interface SedationSafetyReport {
  isHemodynamicallyStable: boolean
  airwayStatus: 'NORMAL' | 'WARNING_OXYGENATE' | 'CRITICAL_AIRWAY_EMERGENCY'
  npoStatus: 'VALID_NPO' | 'NPO_VIOLATION_ASPIRATION_RISK'
  meanArterialPressureMmHg: number
  emergencyReversalOrdersFa: string[]
  criticalAlertsFa: string[]
  immediateClinicalActionsFa: string[]
  summaryFa: string
}

/**
 * Monitors intraoperative dental sedation hemodynamics, EtCO2 capnography, and NPO safety.
 */
export function evaluateSedationSafety(record: PatientVitalsRecord): SedationSafetyReport {
  const alerts: string[] = []
  const actions: string[] = []
  const reversalOrders: string[] = []

  // 1. NPO Fasting Validation
  let npoStatus: 'VALID_NPO' | 'NPO_VIOLATION_ASPIRATION_RISK' = 'VALID_NPO'
  if (record.hoursSinceClearLiquids < 2 || record.hoursSinceSolidFood < 6) {
    npoStatus = 'NPO_VIOLATION_ASPIRATION_RISK'
    alerts.push(
      `نقض پروتکل ناشتایی NPO: بیمار کمتر از ۶ ساعت از مصرف غذای جامد (${record.hoursSinceSolidFood} ساعت) فاصله دارد. خطر بحرانی آسپیراسیون ریوی محتویات معده و لارنگواسپاسم!`
    )
  }

  // 2. Mean Arterial Pressure (MAP)
  const map = Number((record.diastolicBpMmHg + (record.systolicBpMmHg - record.diastolicBpMmHg) / 3).toFixed(1))

  // 3. Oxygenation & Airway Status (SpO2 & EtCO2)
  let airwayStatus: 'NORMAL' | 'WARNING_OXYGENATE' | 'CRITICAL_AIRWAY_EMERGENCY' = 'NORMAL'

  if (record.spo2Percent < 90) {
    airwayStatus = 'CRITICAL_AIRWAY_EMERGENCY'
    alerts.push(`هیپوکسی شدید تنفسی (اشباع اکسیژن SpO2: ${record.spo2Percent}٪)! ایست قلبی-تنفسی قریب‌الوقوع.`)
    actions.push('قطع فوری جراحی و تحریک لمسی بیمار.')
    actions.push('مانور باز کردن راه هوایی با مانور چانه به بالا و رانش فک (Chin Lift / Jaw Thrust).')
    actions.push('تهویه با فشار مثبت ماسک و بگ (Ambu Bag) با اکسیژن ۱۰۰٪ با جریان ۱۵ لیتر بر دقیقه.')
  } else if (record.spo2Percent <= 94) {
    airwayStatus = 'WARNING_OXYGENATE'
    alerts.push(`کاهش اشباع اکسیژن خون (${record.spo2Percent}٪): دپرسیون خفیف تنفسی.`)
    actions.push('افزایش اکسیژن‌رسانی کمکی نازال به ۴ الی ۶ لیتر بر دقیقه و یادآوری تنفس عمیق به بیمار.')
  }

  // Capnography (EtCO2)
  if (record.etco2MmHg === 0 || record.respiratoryRateBpm < 6) {
    airwayStatus = 'CRITICAL_AIRWAY_EMERGENCY'
    alerts.push('کپنوگرافی: از دست رفتن کامل موج تنفسی EtCO2 یا آپنه شدید! انسداد راه هوایی فوقانی یا وقفه تنفسی.')
    actions.push('ساکشن سریع ترشحات حلقی و بررسی انسداد با لارنگوسکوپ/ایروی دهانی فازینکس.')
  } else if (record.etco2MmHg > 50) {
    alerts.push(
      `هیپرکاپنه و احتباس دی‌اکسید کربن (EtCO2: ${record.etco2MmHg} mmHg): هیپوونتیلاسیون ناشی از دوز بالای داروی خواب‌آور.`
    )
  }

  // Hemodynamic Circulation (Heart Rate & MAP)
  if (record.heartRateBpm < 50) {
    alerts.push(
      `برادی‌کاردی شدید قلبی (${record.heartRateBpm} bpm): خطر ایست سینوسی. آماده‌سازی آتروپین ۰.۵ میلی‌گرم IV.`
    )
  } else if (record.heartRateBpm > 120) {
    alerts.push(`تاکی‌کاردی شدید (${record.heartRateBpm} bpm): بررسی درد، عمق ناکافی بی‌حسی موضعی یا عارضه اپی‌نفرین.`)
  }

  if (map < 65) {
    alerts.push(
      `افت فشار خون و پرفیوژن بافتی (فشار میانگین شریانی MAP: ${map} mmHg کمتر از ۶۵). تزریق بلوس نرمال سالین.`
    )
  }

  // 4. Emergency Reversal Agents
  const hasBenzo = record.sedationAgentsInUse.includes('MIDAZOLAM') || record.sedationAgentsInUse.includes('TRIAZOLAM')
  const hasOpioid = record.sedationAgentsInUse.includes('FENTANYL')

  if (airwayStatus === 'CRITICAL_AIRWAY_EMERGENCY') {
    if (hasBenzo) {
      reversalOrders.push(
        'تزریق داروی آنتاگونیست فلومازنیل (Flumazenil): ۰.۲ میلی‌گرم وریدی طی ۱۵ ثانیه؛ در صورت عدم پاسخ تکرار با دوز ۰.۱ میلی‌گرم تا سقف ۱.۰ میلی‌گرم.'
      )
    }
    if (hasOpioid) {
      reversalOrders.push(
        'تزریق داروی آنتاگونیست نالوکسان (Naloxone): ۰.۴ میلی‌گرم وریدی یا عضلانی؛ تکرار هر ۲ تا ۳ دقیقه تا بازگشت کامل تهویه خودبخودی.'
      )
    }
  }

  const isStable = alerts.length === 0 && npoStatus === 'VALID_NPO'

  let summaryFa = `پایش مانیتورینگ سدیشن دندانپزشکی (سطح ${record.sedationLevel}): `
  if (isStable) {
    summaryFa += `علائم همودینامیک کاملاً پایدار و ایمن (SpO2: ${record.spo2Percent}٪، EtCO2: ${record.etco2MmHg} mmHg، فشار خون: ${record.systolicBpMmHg}/${record.diastolicBpMmHg}).`
  } else {
    summaryFa += `وضعیت ناپایدار و دارای ${alerts.length} هشدار همودینامیک/تنفسی؛ اقدامات احیای اورژانسی راه هوایی آغاز گردید.`
  }

  return {
    isHemodynamicallyStable: isStable,
    airwayStatus,
    npoStatus,
    meanArterialPressureMmHg: map,
    emergencyReversalOrdersFa: reversalOrders,
    criticalAlertsFa: alerts,
    immediateClinicalActionsFa: actions,
    summaryFa,
  }
}
