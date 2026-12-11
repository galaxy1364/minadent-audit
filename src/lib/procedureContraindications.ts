/**
 * procedureContraindications.ts — Clinical Dental Procedure Contraindication & Safety Engine
 *
 * Implements international clinical safety standards (ADA, AHA, AAOMS, ITI):
 * 1. Bisphosphonate Therapy & MRONJ (Medication-Related Osteonecrosis of the Jaw) Hard-Stop.
 * 2. Anticoagulant / Antiplatelet & High INR Bleeding Risk in Oral Surgery.
 * 3. Infective Endocarditis Antibiotic Prophylaxis (AHA Guidelines).
 * 4. Vasoconstrictor (Epinephrine) Contraindications in Severe Hypertension / Cardiac Disease.
 * 5. Pregnancy Trimester Precautions (Radiography, Elective Surgery, Teratogenic Drugs).
 * 6. Uncontrolled Diabetes (HbA1c > 8.0) Osseointegration & Healing Risk.
 */

import type { AlertPatientFields } from './patientAlerts'

export type ContraindicationSeverity = 'critical' | 'warning' | 'advisory'

export interface ProcedureContraindication {
  id: string
  ruleTitle: string
  severity: ContraindicationSeverity
  matchedCondition: string
  procedure: string
  riskDescription: string
  clinicalGuideline: string
  hardStop: boolean
}

// Surgical & invasive procedure patterns
const ORAL_SURGERY_PATTERNS = [
  'جراحی',
  'کشیدن',
  'ایمپلنت',
  'فیکسچر',
  'سینوس لیفت',
  'پیوند استخوان',
  'عقل نهفته',
  'اکسترکشن',
  'پریودنتال',
  'جراحی فلپ',
  'کورتاژ باز',
  'extraction',
  'implant',
  'sinus lift',
  'bone graft',
  'surgery',
]

const ANESTHESIA_VASOCONSTRICTOR_PATTERNS = [
  'بی‌حسی با آدرنالین',
  'اپی‌نفرین',
  'لیدوکائین ۲٪ با اپی‌نفرین',
  'لیدوکایین با آدرنالین',
  'epinephrine',
  'adrenaline',
]

const RADIOGRAPHY_PATTERNS = ['رادیولوژی', 'گرافی', 'opg', 'پری‌اپیکال', 'بایت وینگ', 'cbct', 'عکس دندان', 'رادیوگرافی']

function matchesAny(text: string, patterns: string[]): boolean {
  const lower = text.toLowerCase()
  return patterns.some((p) => lower.includes(p.toLowerCase()))
}

/**
 * Evaluates a planned procedure against a patient's medical history and structured alerts.
 */
export function evaluateProcedureContraindications(
  procedureName: string,
  patient: AlertPatientFields
): ProcedureContraindication[] {
  const alerts: ProcedureContraindication[] = []
  const proc = procedureName.trim()
  if (!proc) return alerts

  const isSurgery = matchesAny(proc, ORAL_SURGERY_PATTERNS)
  const isRadiography = matchesAny(proc, RADIOGRAPHY_PATTERNS)
  const isVasoAnesthesia = matchesAny(proc, ANESTHESIA_VASOCONSTRICTOR_PATTERNS)

  const medHistory = (patient.medical_history || '').toLowerCase()
  const conditions = (patient.medical_conditions || '').toLowerCase()
  const meds = (patient.medications || '').toLowerCase()
  const allClinicalText = `${medHistory} ${conditions} ${meds}`

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Bisphosphonate Therapy & MRONJ (AAOMS Guideline)
  // ───────────────────────────────────────────────────────────────────────────
  const hasBisphosphonate =
    Boolean(patient.bisphosphonate_use) ||
    allClinicalText.includes('بیس‌فسفونات') ||
    allClinicalText.includes('آلندرونات') ||
    allClinicalText.includes('زومتا') ||
    allClinicalText.includes('fosamax') ||
    allClinicalText.includes('alendronate') ||
    allClinicalText.includes('zoledronic')

  if (hasBisphosphonate && isSurgery) {
    alerts.push({
      id: 'mronj-hard-stop',
      ruleTitle: 'خطر بحرانی استئونکروز فک ناشی از بیس‌فسفونات‌ها (MRONJ)',
      severity: 'critical',
      matchedCondition: 'مصرف داروهای بیس‌فسفونات (آلندرونات، زومتا و...)',
      procedure: proc,
      riskDescription:
        'جراحی‌های داخل دهانی، کشیدن دندان و ایمپلنت در این بیماران خطر بالای نکروز استخوان فک، عدم ترمیم و عفونت پایدار را به همراه دارد.',
      clinicalGuideline:
        'طبق دستورالعمل AAOMS: جراحی غیراورژانس کنترااندیکه است. در صورت ضرورت قطعی، رضایت‌نامه کتبی اخذ و تکنیک جراحی با حداقل تروما همراه با آنتی‌بیوتیک تراپی انجام شود.',
      hardStop: true,
    })
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Anticoagulant / Antiplatelet & INR Bleeding Risk
  // ───────────────────────────────────────────────────────────────────────────
  const hasAnticoagulant =
    Boolean(patient.anticoagulant_use) ||
    allClinicalText.includes('وارفارین') ||
    allClinicalText.includes('پلاویکس') ||
    allClinicalText.includes('کلوپیدوگرل') ||
    allClinicalText.includes('ریواروکسابان') ||
    allClinicalText.includes('آسپرین') ||
    allClinicalText.includes('warfarin') ||
    allClinicalText.includes('xarelto')

  if (hasAnticoagulant && isSurgery) {
    const inr = patient.inr_value
    const isCriticalInr = inr != null && inr > 3.0

    alerts.push({
      id: 'anticoagulant-bleeding-risk',
      ruleTitle: isCriticalInr
        ? 'خطر حاد خونریزی مهارنشدنی (INR > 3.0)'
        : 'احتیاط جراحی: مصرف داروهای ضد انعقاد و رقیق‌کننده خون',
      severity: isCriticalInr ? 'critical' : 'warning',
      matchedCondition: inr ? `داروی ضدانعقاد با INR = ${inr}` : 'سابقه مصرف داروهای ضد انعقاد/پلاکت',
      procedure: proc,
      riskDescription: 'احتمال خونریزی شدید و طولانی پس از جراحی لثه، کشیدن دندان یا کاشت ایمپلنت.',
      clinicalGuideline: isCriticalInr
        ? 'بیمار دارای INR بالای ۳.۰ است. انجام جراحی در مطب ممنوع است و نیازمند مشاوره با پزشک معالج قلب جهت تنظیم دوز و آمادگی با ترانگزامیک اسید است.'
        : 'استفاده از هموستاتیک‌های موضعی (سرجیسل، ژلفوم)، بخیه دقیق بافت نرم و دستورالعمل گاز استریل کمپرس الزامی است.',
      hardStop: isCriticalInr,
    })
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Infective Endocarditis Risk (AHA Guideline)
  // ───────────────────────────────────────────────────────────────────────────
  const hasEndocarditisRisk =
    Boolean(patient.endocarditis_prophylaxis) ||
    allClinicalText.includes('اندوکاردیت') ||
    allClinicalText.includes('دریچه مصنوعی') ||
    allClinicalText.includes('نقص مادرزادی قلب') ||
    allClinicalText.includes('endocarditis') ||
    allClinicalText.includes('prosthetic valve')

  if (hasEndocarditisRisk && (isSurgery || proc.includes('جرم‌گیری') || proc.includes('درمان ریشه'))) {
    const isPenicillinAllergic =
      (patient.allergies || '').toLowerCase().includes('پنی') ||
      (patient.allergies || '').toLowerCase().includes('penicillin')

    alerts.push({
      id: 'endocarditis-prophylaxis-alert',
      ruleTitle: 'الزام آنتی‌بیوتیک پروفیلاکسی اندوکاردیت عفونی (دستورالعمل انجمن قلب آمریکا AHA)',
      severity: 'critical',
      matchedCondition: 'سابقه بیماری پرخطر قلبی / دریچه مصنوعی',
      procedure: proc,
      riskDescription:
        'باکتریمی ناشی از دستکاری مخاط و پری‌اپیکال دندان می‌تواند موجب کلونیزاسیون باکتری‌ها روی بافت قلب و اندوکاردیت کشنده شود.',
      clinicalGuideline: isPenicillinAllergic
        ? 'حساسیت به پنی‌سیلین: کلیندامایسین ۶۰۰ میلی‌گرم یا آزیترومایسین ۵۰۰ میلی‌گرم خوراکی، ۳۰ تا ۶۰ دقیقه قبل از شروع درمان مصرف شود.'
        : 'آموکسی‌سیلین ۲ گرم خوراکی، ۳۰ الی ۶۰ دقیقه قبل از ورود بیمار به یونیت دندانپزشکی تجویز گردد.',
      hardStop: false,
    })
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Vasoconstrictor Contraindication in Severe Hypertension / Cardiac
  // ───────────────────────────────────────────────────────────────────────────
  const isSevereHypertension =
    (patient.bp_systolic != null && patient.bp_systolic >= 160) ||
    (patient.bp_diastolic != null && patient.bp_diastolic >= 100) ||
    allClinicalText.includes('فشار خون بالا') ||
    allClinicalText.includes('سکته قلبی') ||
    allClinicalText.includes('آریتمی')

  if (isSevereHypertension && (isVasoAnesthesia || isSurgery)) {
    alerts.push({
      id: 'vasoconstrictor-cardiac-alert',
      ruleTitle: 'منع مصرف داروی بی‌حسی دارای آدرنالین (اپی‌نفرین)',
      severity: 'critical',
      matchedCondition: `فشار خون بالا (${patient.bp_systolic || '?'}/${patient.bp_diastolic || '?'}) یا ایسکمی قلبی`,
      procedure: proc,
      riskDescription:
        'اپی‌نفرین می‌تواند موجب تپش قلب حاد، تاکیکاردی، جهش ناگهانی فشار خون و بحران قلبی-عروقی روی یونیت دندانپزشکی گردد.',
      clinicalGuideline:
        'از کارپول بی‌حسی مپیواکائین ۳٪ بدون آدرنالین (Mepivacaine 3% plain) استفاده شود و فشار خون بیمار حین درمان پایش گردد.',
      hardStop: false,
    })
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Pregnancy Trimester Safety Precautions
  // ───────────────────────────────────────────────────────────────────────────
  const isPregnant =
    patient.pregnancy_trimester != null ||
    allClinicalText.includes('باردار') ||
    allClinicalText.includes('حامله') ||
    allClinicalText.includes('pregnancy')

  if (isPregnant) {
    const trimester = patient.pregnancy_trimester || 1
    if (isRadiography) {
      alerts.push({
        id: 'pregnancy-radiography-precaution',
        ruleTitle: 'ملاحظات بارداری در تصویربرداری دندانپزشکی',
        severity: trimester === 1 ? 'critical' : 'warning',
        matchedCondition: `دوران بارداری (سه‌ماهه ${trimester === 1 ? 'اول - ارگانوژنز' : trimester === 2 ? 'دوم' : 'سوم'})`,
        procedure: proc,
        riskDescription: 'پرتوگیری جنین به ویژه در سه‌ماهه اول تشکیل اندام‌ها باید به حداقل ممکن برسد.',
        clinicalGuideline:
          'فقط در موارد اورژانسی غیرقابل اجتناب با استفاده از پیش‌بند سربی دوطرفه و محافظ تیروئید و فیلم دیجیتال انجام گیرد.',
        hardStop: trimester === 1,
      })
    }
    if (isSurgery && trimester !== 2) {
      alerts.push({
        id: 'pregnancy-surgery-advisory',
        ruleTitle: 'تعویق جراحی‌های غیراورژانس در بارداری',
        severity: 'warning',
        matchedCondition: `دوران بارداری (سه‌ماهه ${trimester === 1 ? 'اول' : 'سوم'})`,
        procedure: proc,
        riskDescription: 'استرس جراحی و داروهای تسکین درد می‌تواند بر سلامت مادر و جنین اثر سوء بگذارد.',
        clinicalGuideline:
          'بهترین زمان انجام اقدامات ضروری دندانپزشکی سه‌ماهه دوم بارداری است. درمان‌های زیبایی و ایمپلنت به بعد از زایمان موکول شود.',
        hardStop: false,
      })
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Uncontrolled Diabetes (HbA1c > 8.0) Osseointegration Risk
  // ───────────────────────────────────────────────────────────────────────────
  const isHighA1c = patient.diabetes_hba1c != null && patient.diabetes_hba1c >= 8.0
  const hasDiabetes = isHighA1c || allClinicalText.includes('دیابت') || allClinicalText.includes('قند خون')

  if (hasDiabetes && isSurgery) {
    alerts.push({
      id: 'diabetes-osseointegration-risk',
      ruleTitle: isHighA1c
        ? 'خطر حاد شکست ایمپلنت: قند خون کنترل‌نشده (HbA1c ≥ ۸.۰)'
        : 'احتیاط ترمیم بافت در بیماران دیابتی',
      severity: isHighA1c ? 'critical' : 'warning',
      matchedCondition: `دیابت قندی ${patient.diabetes_hba1c ? `(HbA1c: ${patient.diabetes_hba1c}%)` : ''}`,
      procedure: proc,
      riskDescription:
        'هایپرگلیسمی سبب اختلال در عملکرد نوتروفیل‌ها، تاخیر شدید در جوش‌خوردن استخوان و شکست استئواینتگریشن ایمپلنت می‌شود.',
      clinicalGuideline: isHighA1c
        ? 'کاشت ایمپلنت تا کنترل HbA1c زیر ۷.۵٪ به تعویق بیفتد. در صورت ضرورت، پروتکل پیشگیری آنتی‌بیوتیکی و دهان‌شویه کلرهگزیدین ۰.۲٪ اعمال شود.'
        : 'کنترل قند خون قبل از کار و رعایت اصول استریل اکید در جراحی دندان الزامی است.',
      hardStop: isHighA1c && proc.includes('ایمپلنت'),
    })
  }

  return alerts
}
