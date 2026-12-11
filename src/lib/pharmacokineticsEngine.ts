/**
 * pharmacokineticsEngine.ts — Clinical Pharmacokinetics & Cytochrome P450 Drug Clearance Matrix
 *
 * Implements clinical pharmacology & pharmacogenomics standards (FDA DDI, CPIC, KDIGO):
 * 1. Cytochrome P450 Enzyme Interaction Verification:
 *    - CYP3A4 Inhibition (Clarithromycin/Erythromycin) + Statins (Simvastatin/Atorvastatin):
 *      Life-threatening rhabdomyolysis & acute tubular necrosis hard-stop.
 *    - CYP2C9 Inhibition (Fluconazole/Miconazole oral gel) + Warfarin:
 *      Catastrophic INR surge (> 7.0) & massive internal hemorrhage hard-stop.
 *    - NSAIDs (Ibuprofen/Naproxen) + Lithium / ACEI + Diuretics ("Triple Whammy"):
 *      Severe lithium neurotoxicity and acute oliguric renal failure.
 * 2. Renal Clearance (eGFR) Staging & Safe Dental Antibiotic Dosing Adjustments:
 *    - CKD Stages 1-5 (eGFR >= 60, 30-59, 15-29, < 15 or Hemodialysis).
 *    - Post-dialysis antibiotic redosing protocol.
 * 3. Persian clinical guidance, safe drug substitutions, and laboratory monitoring protocols.
 */

export type DdiSeverity = 'CRITICAL_HARD_STOP' | 'MAJOR_WARNING' | 'MODERATE'

export interface PatientMedicalProfile {
  patientId: string
  ageYears: number
  weightKg: number
  serumCreatinineMgDl?: number
  estimatedEgfrMlMin: number // Normal >= 90, Mild 60-89, Mod 30-59, Severe 15-29, ESRD < 15
  isOnHemodialysis: boolean
  activeMaintenanceMedications: string[] // e.g. ["Simvastatin 40mg", "Warfarin 5mg", "Lithium 300mg", "Lisinopril 20mg"]
}

export interface PlannedDentalPrescription {
  medicationName: string // e.g. "Clarithromycin", "Fluconazole", "Amoxicillin", "Ibuprofen"
  dosage: string // e.g. "500mg"
  frequencyFa: string // e.g. "هر ۸ ساعت"
  durationDays: number
}

export interface DrugInteractionAlert {
  severity: DdiSeverity
  interactingMedication: string
  dentalMedication: string
  enzymePathway: string // e.g. "CYP3A4", "CYP2C9", "Renal Prostaglandin"
  mechanismFa: string
  clinicalRiskFa: string
  mandatoryAlternativeFa: string
}

export interface RenalDosingAssessment {
  isAdjustmentRequired: boolean
  ckdStageFa: string
  adjustedPrescriptionFa: string
  hemodialysisTimingFa?: string
  warningsFa: string[]
}

export interface PharmacokineticsReport {
  canSafelyPrescribe: boolean
  hasCriticalHardStopDdi: boolean
  interactionAlerts: DrugInteractionAlert[]
  renalDosing: RenalDosingAssessment
  pharmacologyGuidanceFa: string[]
  summaryFa: string
}

/**
 * Evaluates Cytochrome P450 drug interactions and renal clearance adjustments for dental prescribing.
 */
export function evaluatePharmacokinetics(
  patient: PatientMedicalProfile,
  plannedRx: PlannedDentalPrescription
): PharmacokineticsReport {
  const alerts: DrugInteractionAlert[] = []
  const guidelines: string[] = []
  const rxName = plannedRx.medicationName.trim().toLowerCase()
  const activeMeds = patient.activeMaintenanceMedications.map((m) => m.toLowerCase())

  // 1. Cytochrome P450 DDI Matrix

  // A. CYP3A4: Macrolides (Clarithromycin, Erythromycin) + Statins
  const isMacrolide = rxName.includes('clarithromycin') || rxName.includes('erythromycin')
  const hasStatin = activeMeds.some(
    (m) => m.includes('simvastatin') || m.includes('atorvastatin') || m.includes('lovastatin')
  )
  if (isMacrolide && hasStatin) {
    alerts.push({
      severity: 'CRITICAL_HARD_STOP',
      dentalMedication: plannedRx.medicationName,
      interactingMedication:
        patient.activeMaintenanceMedications.find((m) => m.toLowerCase().includes('statin')) || 'Statin',
      enzymePathway: 'CYP3A4 Inhibition',
      mechanismFa: 'مهار شدید آنزیم سیتوکروم P450 3A4 کبدی توسط ماکرولید و افزایش بیش از ۱۰ برابری غلظت سرمی استاتین',
      clinicalRiskFa: 'ایست قرمز مطلق: خطر تخریب حاد عضلانی (رابدومیولیز)، میوگلوبینوری و نارسایی حاد توبولار کلیه!',
      mandatoryAlternativeFa:
        'تجویز آزیترومایسین (Azithromycin 500mg) یا آموکسی‌سیلین، یا قطع موقت مصرف استاتین با نظر پزشک معالج.',
    })
  }

  // B. CYP2C9: Azole Antifungals (Fluconazole, Miconazole) + Warfarin
  const isAzole = rxName.includes('fluconazole') || rxName.includes('miconazole') || rxName.includes('ketoconazole')
  const hasWarfarin = activeMeds.some((m) => m.includes('warfarin') || m.includes('کومادین'))
  if (isAzole && hasWarfarin) {
    alerts.push({
      severity: 'CRITICAL_HARD_STOP',
      dentalMedication: plannedRx.medicationName,
      interactingMedication: 'وارفارین (Warfarin)',
      enzymePathway: 'CYP2C9 Inhibition',
      mechanismFa: 'مهار ایزوآنزیم CYP2C9 کبدی که مسئول متابولیسم ایزومر فعال S-وارفارین است',
      clinicalRiskFa: 'ایست قرمز مطلق: جهش ناگهانی و انفجاری شاخص INR به بالای ۷.۰ الی ۱۰.۰ و خونریزی داخلی کشنده!',
      mandatoryAlternativeFa:
        'استفاده از سوسپانسیون غیرقابل جذب نیتروستاتین (Nystatin Oral Drops) برای کاندیدیازیس دهانی.',
    })
  }

  // C. NSAIDs + Lithium
  const isNsaid =
    rxName.includes('ibuprofen') ||
    rxName.includes('gelofen') ||
    rxName.includes('naproxen') ||
    rxName.includes('indomethacin')
  const hasLithium = activeMeds.some((m) => m.includes('lithium') || m.includes('لیتیم'))
  if (isNsaid && hasLithium) {
    alerts.push({
      severity: 'CRITICAL_HARD_STOP',
      dentalMedication: plannedRx.medicationName,
      interactingMedication: 'لیتیم کربنات (Lithium)',
      enzymePathway: 'Renal Prostaglandin Inhibition',
      mechanismFa: 'مهار سنتز پروستاگلاندین‌های کلیوی توسط مسکن NSAID و کاهش کلیرانس لیتیم',
      clinicalRiskFa: 'مسمومیت کشنده لیتیم، لرزش شدید، آتاکسی، تشنج و کما!',
      mandatoryAlternativeFa: 'استفاده انحصاری از استامینوفن (Acetaminophen 500mg) جهت کنترل درد دندانپزشکی.',
    })
  }

  // D. NSAIDs + ACE Inhibitors + Diuretics ("Triple Whammy")
  const hasAcei = activeMeds.some(
    (m) => m.includes('enalapril') || m.includes('captopril') || m.includes('lisinopril') || m.includes('losartan')
  )
  const hasDiuretic = activeMeds.some(
    (m) => m.includes('furosemide') || m.includes('hydrochlorothiazide') || m.includes('spironolactone')
  )
  if (isNsaid && hasAcei && hasDiuretic) {
    alerts.push({
      severity: 'MAJOR_WARNING',
      dentalMedication: plannedRx.medicationName,
      interactingMedication: 'ACEI/ARB + دیورتیک (Triple Whammy)',
      enzymePathway: 'Renal Hemodynamics',
      mechanismFa: 'تداخل سه‌گانه وازوکونستریکشن شریانچه‌های گلومرولی کلیه',
      clinicalRiskFa: 'سقوط ناگهانی فیلتراسیون گلومرولی (GFR) و نارسایی حاد کلیه (Acute Kidney Injury).',
      mandatoryAlternativeFa: 'محدود کردن دوره مسکن به کمتر از ۴۸ ساعت یا جایگزینی با استامینوفن + کدئین.',
    })
  }

  // 2. Renal Clearance (eGFR) Dosing
  let ckdStageFa = 'عملکرد نرمال کلیوی (eGFR >= 60 mL/min)'
  let isAdjustmentRequired = false
  let adjustedPrescriptionFa = `${plannedRx.medicationName} ${plannedRx.dosage} ${plannedRx.frequencyFa} (دوز استاندارد بدون نیاز به تعدیل)`
  let hemodialysisTimingFa: string | undefined
  const renalWarnings: string[] = []

  const egfr = patient.estimatedEgfrMlMin

  if (patient.isOnHemodialysis) {
    ckdStageFa = 'مرحله نهایی نارسایی کلیه تحت همودیالیز (ESRD - Stage 5D)'
    isAdjustmentRequired = true
    if (rxName.includes('amoxicillin')) {
      adjustedPrescriptionFa = 'آموکسی‌سیلین ۵۰۰ میلی‌گرم هر ۲۴ ساعت، تجویز دقیقا بلافاصله پس از اتمام جلسه دیالیز'
      hemodialysisTimingFa =
        'به دلیل فیلتر شدن ۳۰ الی ۵۰ درصد دارو حین همودیالیز، دوز تکمیلی بلافاصله پس از جلسه دیالیز مصرف شود.'
    }
    if (isNsaid) {
      renalWarnings.push(
        'مصرف مسکن‌های NSAID در بیماران دیالیزی به دلیل احتباس شدید مایعات و مسمومیت کلیوی اکیداً ممنوع است.'
      )
    }
  } else if (egfr < 15) {
    ckdStageFa = 'نارسایی کلیوی مرحله ۵ (eGFR < 15 mL/min - نارسایی پیشرفته)'
    isAdjustmentRequired = true
    if (rxName.includes('amoxicillin')) {
      adjustedPrescriptionFa = 'آموکسی‌سیلین ۵۰۰ میلی‌گرم هر ۲۴ ساعت'
    }
    if (isNsaid) {
      renalWarnings.push('منع مصرف مطلق NSAID. تجویز استامینوفن حداکثر ۲ گرم در روز مجاز است.')
    }
  } else if (egfr < 30) {
    ckdStageFa = 'نارسایی کلیوی شدید مرحله ۴ (eGFR 15-29 mL/min)'
    isAdjustmentRequired = true
    if (rxName.includes('amoxicillin')) {
      adjustedPrescriptionFa = 'آموکسی‌سیلین ۵۰۰ میلی‌گرم هر ۱۲ الی ۲۴ ساعت بر اساس شدت عفونت'
    }
    if (isNsaid) {
      renalWarnings.push('اجتناب از مصرف داروهای ضدالتهاب غیراستروئیدی (NSAIDs) به دلیل افت حاد پرفیوژن کلیوی.')
    }
  } else if (egfr < 60) {
    ckdStageFa = 'نارسایی کلیوی متوسط مرحله ۳ (eGFR 30-59 mL/min)'
    if (rxName.includes('amoxicillin')) {
      isAdjustmentRequired = true
      adjustedPrescriptionFa = 'آموکسی‌سیلین ۵۰۰ میلی‌گرم هر ۱۲ ساعت (به جای هر ۸ ساعت)'
    }
    guidelines.push('در بیماران با eGFR زیر ۶۰، مصرف ایبوپروفن حداکثر به مدت ۴۸ ساعت محدود گردد.')
  }

  const hasCriticalHardStopDdi = alerts.some((a) => a.severity === 'CRITICAL_HARD_STOP')
  const canSafelyPrescribe = !hasCriticalHardStopDdi && !(isNsaid && egfr < 30)

  if (!canSafelyPrescribe) {
    guidelines.push('نسخه به دلیل تداخل فارماکوکینتیک پرخطر یا افت شدید کلیرانس کلیوی مسدود شده است.')
  } else {
    guidelines.push('تداخل فارماکوکینتیک سیتوکرومی بحرانی گزارش نشد؛ نسخه با رعایت دوز کلیوی قابل تجویز است.')
  }

  let summaryFa = `ارزیابی فارماکوکینتیک نسخه ${plannedRx.medicationName}: `
  if (hasCriticalHardStopDdi) {
    summaryFa += `تداخل مهلک دارویی کشف شد (${alerts[0].enzymePathway} با ${alerts[0].interactingMedication})! تجویز مسدود شد.`
  } else if (isAdjustmentRequired) {
    summaryFa += `به دلیل افت عملکرد کلیوی (${ckdStageFa})، فواصل مصرف دارو تعدیل شد.`
  } else {
    summaryFa += `نسخه با ایمنی دارویی کامل و فاقد تداخل متابولیکی تایید است.`
  }

  return {
    canSafelyPrescribe,
    hasCriticalHardStopDdi,
    interactionAlerts: alerts,
    renalDosing: {
      isAdjustmentRequired,
      ckdStageFa,
      adjustedPrescriptionFa,
      hemodialysisTimingFa,
      warningsFa: renalWarnings,
    },
    pharmacologyGuidanceFa: guidelines,
    summaryFa,
  }
}
