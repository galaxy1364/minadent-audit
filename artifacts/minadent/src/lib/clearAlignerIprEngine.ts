/**
 * clearAlignerIprEngine.ts — Digital Orthodontic Clear Aligner Staging & IPR Protocol Engine
 *
 * Implements orthodontic biomechanics & clear aligner treatment planning standards (ABO, Sheridan):
 * 1. Per-Tray Staging Velocity Limits:
 *    - Translation (mesiodistal, buccolingual): Max safe 0.25 mm / tray.
 *    - Extrusion / Intrusion: Max safe 0.15 mm / tray.
 *    - Rotation: Max 2.0° / tray (canines/premolars) and 3.0° / tray (incisors).
 *    - Angulation / Torque: Max 1.5° / tray.
 * 2. Interproximal Reduction (IPR) Safety Protocols:
 *    - Max safe stripping per contact: <= 0.5 mm (0.25 mm per proximal enamel face).
 *    - Max total arch IPR: <= 4.0 mm to prevent pulpal thermal hypersensitivity.
 *    - Precision stage timing & strip thickness gauge assignment.
 * 3. Smart Engineered Attachment Prescriptions:
 *    - Rotation bevels, extrusion wings, and deep-bite anterior bite ramps.
 * 4. Persian patient wear instructions, tracking evaluation, and compliance monitoring.
 */

export type ToothMovementType =
  'TRANSLATION_MESIODISTAL' | 'TRANSLATION_BUCCOLINGUAL' | 'EXTRUSION' | 'INTRUSION' | 'ROTATION' | 'ANGULATION_TORQUE'

export type AttachmentType =
  | 'OPTIMIZED_ROTATION'
  | 'OPTIMIZED_EXTRUSION'
  | 'VERTICAL_RECTANGULAR_ROOT_CONTROL'
  | 'HORIZONTAL_BEVELLED'
  | 'ANTERIOR_BITE_RAMP'
  | 'NONE'

export interface ToothStagingMovement {
  toothFdi: number // 11-48
  totalMovementMmOrDegrees: number
  totalTraysCount: number
  movementType: ToothMovementType
  isCanineOrPremolar: boolean
}

export interface IprPrescription {
  contactSite: string // e.g. "12-11", "11-21", "21-22", "33-32"
  scheduledTrayNumber: number // At which tray IPR must be performed
  reductionAmountMm: number // Amount to reduce (0.1 to 0.5mm)
  enamelThicknessRemainingEstimateMm: number // Normal proximal enamel is ~0.8-1.0mm
}

export interface AlignerPlanInput {
  patientId: string
  arch: 'MAXILLA' | 'MANDIBLE'
  totalTrays: number
  dailyWearHours: number // Recommended 20-22 hours/day
  movements: ToothStagingMovement[]
  iprPrescriptions: IprPrescription[]
  patientHasPeriodontalBoneLoss: boolean
  isDeepBiteCase: boolean
}

export interface VelocityViolation {
  toothFdi: number
  movementType: ToothMovementType
  velocityPerTray: number
  maximumSafeVelocity: number
  unit: 'mm/tray' | 'degrees/tray'
  severity: 'WARNING' | 'CRITICAL_TRACKING_LOSS'
  explanationFa: string
}

export interface AlignerStagingReport {
  isStagingSafe: boolean
  hasCriticalVelocityViolation: boolean
  velocityViolations: VelocityViolation[]
  totalArchIprMm: number
  isIprSafe: boolean
  iprWarningsFa: string[]
  prescribedAttachments: Array<{ toothFdi: number; attachment: AttachmentType; rationaleFa: string }>
  recommendedWearDaysPerTray: number
  treatmentDurationMonths: number
  patientWearGuidelinesFa: string[]
  clinicalSummaryFa: string
}

/**
 * Validates and analyzes clear aligner velocity staging, IPR stripping protocols, and attachments.
 */
export function evaluateClearAlignerPlan(input: AlignerPlanInput): AlignerStagingReport {
  const violations: VelocityViolation[] = []
  const iprWarnings: string[] = []
  const attachments: Array<{ toothFdi: number; attachment: AttachmentType; rationaleFa: string }> = []
  const guidelines: string[] = []

  // 1. Velocity Staging Verification
  for (const m of input.movements) {
    const velocityPerTray = Number((m.totalMovementMmOrDegrees / Math.max(1, m.totalTraysCount)).toFixed(2))

    let maxVelocity = 0.25
    let unit: 'mm/tray' | 'degrees/tray' = 'mm/tray'

    if (m.movementType === 'EXTRUSION' || m.movementType === 'INTRUSION') {
      maxVelocity = 0.15
      unit = 'mm/tray'
    } else if (m.movementType === 'ROTATION') {
      maxVelocity = m.isCanineOrPremolar ? 2.0 : 3.0
      unit = 'degrees/tray'
    } else if (m.movementType === 'ANGULATION_TORQUE') {
      maxVelocity = 1.5
      unit = 'degrees/tray'
    }

    // Tighten limits if patient has periodontal bone loss
    if (input.patientHasPeriodontalBoneLoss) {
      maxVelocity = Number((maxVelocity * 0.75).toFixed(2))
    }

    if (velocityPerTray > maxVelocity) {
      const isCritical = velocityPerTray > maxVelocity * 1.4
      violations.push({
        toothFdi: m.toothFdi,
        movementType: m.movementType,
        velocityPerTray,
        maximumSafeVelocity: maxVelocity,
        unit,
        severity: isCritical ? 'CRITICAL_TRACKING_LOSS' : 'WARNING',
        explanationFa: `سرعت حرکت دندان ${m.toothFdi} (${velocityPerTray} ${unit}) از حداکثر نرخ ایمن بیومکانیکی (${maxVelocity} ${unit}) بیشتر است. احتمال خارج شدن الاینر از ترکینگ (Tracking Lag) و تحلیل ریشه.`,
      })
    }

    // Smart Attachment Prescription
    if (m.movementType === 'ROTATION' && m.totalMovementMmOrDegrees > 15) {
      attachments.push({
        toothFdi: m.toothFdi,
        attachment: 'OPTIMIZED_ROTATION',
        rationaleFa: `چرخش شدید بیش از ۱۵ درجه (${m.totalMovementMmOrDegrees}°): اتچمنت بهینه‌ساز چرخش جهت اعمال کوپل نیرو الزامی است.`,
      })
    } else if (m.movementType === 'EXTRUSION' && m.totalMovementMmOrDegrees > 0.5) {
      attachments.push({
        toothFdi: m.toothFdi,
        attachment: 'OPTIMIZED_EXTRUSION',
        rationaleFa: `اکستروژن فعال بیش از ۰.۵ میلی‌متر: اتچمنت بهینه‌ساز گیر جهت ممانعت از لیز خوردن الاینر الزامی است.`,
      })
    } else if (m.movementType === 'TRANSLATION_MESIODISTAL' && m.totalMovementMmOrDegrees > 1.5) {
      attachments.push({
        toothFdi: m.toothFdi,
        attachment: 'VERTICAL_RECTANGULAR_ROOT_CONTROL',
        rationaleFa: `حرکت بدنه (Bodily movement) مزیودیستال: اتچمنت مستطیلی عمودی جهت جلوگیری از تیپینگ تاج و کنترل گشتاور ریشه.`,
      })
    }
  }

  // Deep bite bite ramps
  if (input.isDeepBiteCase && input.arch === 'MAXILLA') {
    attachments.push({
      toothFdi: 11,
      attachment: 'ANTERIOR_BITE_RAMP',
      rationaleFa:
        'اصلاح دیپ‌بایت با ریمپ اکلوزالی پالاتال سنترال (Bite Ramp) جهت باز کردن بایت خلفی و تسهیل اکستروژن پرمولرها.',
    })
    attachments.push({
      toothFdi: 21,
      attachment: 'ANTERIOR_BITE_RAMP',
      rationaleFa: 'ریمپ اکلوزالی پالاتال سنترال چپ.',
    })
  }

  // 2. IPR Stripping Analysis
  let totalArchIprMm = 0
  for (const ipr of input.iprPrescriptions) {
    totalArchIprMm += ipr.reductionAmountMm

    if (ipr.reductionAmountMm > 0.5) {
      iprWarnings.push(
        `سایش بین‌دندانی در ناحیه ${ipr.contactSite} به میزان ${ipr.reductionAmountMm}mm از سقف ایمن ۰.۵mm فراتر رفته است! خطر نمایان شدن عاج و پوسیدگی ثانویه.`
      )
    }

    if (ipr.enamelThicknessRemainingEstimateMm - ipr.reductionAmountMm < 0.5) {
      iprWarnings.push(
        `ضخامت مینای باقیمانده در ناحیه ${ipr.contactSite} به کمتر از ۰.۵ میلی‌متر می‌رسد. خطر افزایش حساسیت دندان به سرما و گرما.`
      )
    }
  }

  totalArchIprMm = Number(totalArchIprMm.toFixed(2))
  if (totalArchIprMm > 4.0) {
    iprWarnings.push(
      `مجموع IPR کل قوس فکی (${totalArchIprMm}mm) بیش از سقف مجاز ۴.۰ میلی‌متر است. خطر تغییر شکل غیرطبیعی کانتور دندان‌ها.`
    )
  }

  const isIprSafe = iprWarnings.length === 0
  const hasCriticalVelocityViolation = violations.some((v) => v.severity === 'CRITICAL_TRACKING_LOSS')
  const isStagingSafe = !hasCriticalVelocityViolation && isIprSafe

  // 3. Wear Schedule & Guidelines
  let recommendedDays = 14
  if (input.dailyWearHours < 20) {
    recommendedDays = 21
    guidelines.push(
      `مدت زمان استفاده روزانه (${input.dailyWearHours} ساعت) کمتر از حد نصاب ۲۲ ساعت است. بازه تعویض پلاک به ۳ هفته افزایش یافت تا از انحراف ترکینگ جلوگیری شود.`
    )
  } else if (!violations.length && !input.patientHasPeriodontalBoneLoss) {
    recommendedDays = 10
    guidelines.push(
      'به دلیل سرعت بهینه استیجینگ و سلامت پریودنتال، پروتکل تعویض تسریع‌شده هر ۱۰ روز یکبار قابل اجرا است.'
    )
  } else {
    guidelines.push('پروتکل استاندارد تعویض هر ۲ هفته یکبار (۱۴ روز) با استفاده ۲۲ ساعت در شبانه‌روز.')
  }

  const treatmentDurationMonths = Number(((input.totalTrays * recommendedDays) / 30).toFixed(1))

  guidelines.push(`طول کل دوره درمان تقریبی: ${treatmentDurationMonths} ماه با ${input.totalTrays} ست پلاک شفاف.`)
  guidelines.push(
    'استفاده از چوی (Chewies) به مدت ۱۰ دقیقه پس از هر بار قرار دادن پلاک جهت نشست کامل الاینر روی اتچمنت‌ها الزامی است.'
  )
  guidelines.push('پلاک‌ها هنگام مصرف نوشیدنی‌های گرم یا غذاهای رنگی خارج شوند.')

  let clinicalSummaryFa = `طرح درمان الاینر شفاف فک ${input.arch === 'MAXILLA' ? 'بالا' : 'پایین'}: `
  if (isStagingSafe) {
    clinicalSummaryFa += `سرعت استیجینگ دندان‌ها کاملاً استاندارد و در محدوده فیزیولوژیک است (مجموع IPR قوس: ${totalArchIprMm}mm).`
  } else {
    clinicalSummaryFa += `طرح نیازمند بازنگری و افزایش تعداد پلاک‌ها جهت کاهش سرعت حرکت (${violations.length} خطا در سرعت استیجینگ) می‌باشد.`
  }

  return {
    isStagingSafe,
    hasCriticalVelocityViolation,
    velocityViolations: violations,
    totalArchIprMm,
    isIprSafe,
    iprWarningsFa: iprWarnings,
    prescribedAttachments: attachments,
    recommendedWearDaysPerTray: recommendedDays,
    treatmentDurationMonths,
    patientWearGuidelinesFa: guidelines,
    clinicalSummaryFa,
  }
}
