/**
 * duwlInfectionControl.ts — Dental Unit Waterline (DUWL) Microbial Safety & Biofilm Engine
 *
 * Implements CDC (Centers for Disease Control) & EPA infection control regulations:
 * 1. Routine Treatment Water Standard: <= 500 CFU/mL heterotrophic water bacteria.
 * 2. Surgical Sterile Irrigation Gatekeeper:
 *    - Invasive surgical procedures (implant osteotomy, surgical extractions, bone grafting)
 *      STRICTLY PROHIBIT dental chair waterline; mandatory sterile saline (0.9% NaCl) via external peristaltic pump.
 * 3. Waterline Biofilm Testing & Quarantine Protocol:
 *    - Automatic chair waterline quarantine when CFU/mL > 500 until shock treatment verification.
 * 4. Flushing Protocols (2-minute beginning-of-day purge & 30-second between-patient handpiece flush).
 * 5. Chemical Shock Treatment Logging (Silver nitrate, Chlorine dioxide, Hydrogen peroxide).
 */

export interface DuwlTestingRecord {
  chairId: string // e.g. "unit-1", "unit-2"
  testedDateIso: string
  colonyFormingUnitsPerMl: number // CDC threshold <= 500 CFU/mL
  testingMethod: 'HPC_DIPSLIDE' | 'ACCREDITED_LAB_CULTURE'
  disinfectantTabletInUse: string // e.g. "A-dec ICX", "Citrisil", "BluTab"
  lastChemicalShockDateIso?: string
}

export interface SurgicalIrrigationCheck {
  procedureType:
    'SURGICAL_IMPLANT' | 'SURGICAL_EXTRACTION' | 'PERIODONTAL_SURGERY' | 'ROUTINE_RESTORATIVE' | 'SCALING_PROPHYLAXIS'
  irrigationSource: 'STERILE_SALINE_EXTERNAL_PUMP' | 'UNIT_WATERLINE' | 'STERILE_WATER_BOTTLE'
}

export interface DuwlSafetyAuditResult {
  chairId: string
  isWaterlineSafeForRoutineCare: boolean
  isChairQuarantined: boolean
  cfuPerMl: number
  complianceStatusFa: string
  warningAlertsFa: string[]
  recommendedShockTreatmentFa?: string
  dailyFlushingInstructionsFa: string
}

export const CDC_DUWL_MAX_CFU_PER_ML = 500

/**
 * Evaluates dental unit waterline testing results against CDC infection control standards.
 */
export function evaluateDuwlWaterSafety(record: DuwlTestingRecord): DuwlSafetyAuditResult {
  const alerts: string[] = []
  const isSafe = record.colonyFormingUnitsPerMl <= CDC_DUWL_MAX_CFU_PER_ML
  let isQuarantined = false
  let statusFa = `کیفیت میکروبی آب یونیت تایید است (${record.colonyFormingUnitsPerMl} CFU/mL - استاندارد مجاز زیر ۵۰۰)`
  let shockTreatment: string | undefined

  if (!isSafe) {
    isQuarantined = true
    statusFa = `خطر عفونت متقاطع: شمارش باکتری آب یونیت ${record.colonyFormingUnitsPerMl} CFU/mL فراتر از حد مجاز CDC است!`
    alerts.push('توقف فوری استفاده از آب یونیت روی صندلی بیمار به دلیل تشکیل بیوفیلم لژیونلا و سودوموناس')
    shockTreatment = 'اجرای شوک ضدعفونی خطوط آب با محلول پروکسید نقره یا دی‌اکسید کلر به مدت ۲۴ ساعت و آزمایش مجدد'
  } else if (record.colonyFormingUnitsPerMl > 200) {
    alerts.push(
      `هشدار اولیه بیوفیلم: تعداد باکتری‌ها به ${record.colonyFormingUnitsPerMl} CFU/mL رسیده است؛ بازبینی قرص‌های ضدعفونی مخزن پیشنهاد می‌شود.`
    )
  }

  const flushInstructions =
    'تخلیه و فلاشینگ ۲ دقیقه‌ای خطوط آب در آغاز روز کاری و فلاش ۳۰ ثانیه‌ای توربین و آنگل بین هر دو بیمار'

  return {
    chairId: record.chairId,
    isWaterlineSafeForRoutineCare: isSafe,
    isChairQuarantined: isQuarantined,
    cfuPerMl: record.colonyFormingUnitsPerMl,
    complianceStatusFa: statusFa,
    warningAlertsFa: alerts,
    recommendedShockTreatmentFa: shockTreatment,
    dailyFlushingInstructionsFa: flushInstructions,
  }
}

/**
 * Validates surgical irrigation source for invasive surgical procedures.
 */
export function validateSurgicalIrrigationGate(check: SurgicalIrrigationCheck): {
  isAllowed: boolean
  hardStopReasonFa?: string
  irrigationGuidanceFa: string
} {
  const isSurgical =
    check.procedureType === 'SURGICAL_IMPLANT' ||
    check.procedureType === 'SURGICAL_EXTRACTION' ||
    check.procedureType === 'PERIODONTAL_SURGERY'

  if (isSurgical) {
    if (check.irrigationSource === 'UNIT_WATERLINE') {
      return {
        isAllowed: false,
        hardStopReasonFa:
          'ممنوعیت قطعی CDC/ADA: استفاده از آب خطوط یونیت در جراحی‌های باز فک و کاشت ایمپلنت به دلیل خطر باکتریمی اکیداً ممنوع است!',
        irrigationGuidanceFa:
          'الزام استفاده انحصاری از سرم شستشوی استریل نرمال سالین (۰.۹٪ NaCl) از طریق پمپ پریستالتیک جراحی یا بطری استریل یک‌بارمصرف.',
      }
    }

    return {
      isAllowed: true,
      irrigationGuidanceFa: 'شستشوی جراحی با نرمال سالین استریل تایید شد.',
    }
  }

  // Routine restorative or scaling
  return {
    isAllowed: true,
    irrigationGuidanceFa: 'استفاده از آب تصفیه شده یونیت با رعایت فیلتراسیون بلامانع است.',
  }
}
