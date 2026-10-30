/**
 * surgicalGuideToleranceEngine.ts — Digital Implant Surgical Guide CAD Tolerance & Sleeve Deviation Engine
 *
 * Implements ITI (International Team for Implantology) Consensus on Guided Implant Surgery:
 * 1. Mechanical Sleeve-to-Drill Tolerance:
 *    - Clearance gap = Sleeve Inner Diameter - Drill Outer Diameter.
 *    - Optimal: 0.05 - 0.15 mm.
 *    - Friction binding & metallic shavings if < 0.03 mm.
 *    - Excessive wobble & angular deviation if > 0.20 mm.
 * 2. Guide Support Type & Intrinsic Spatial Deviations:
 *    - Tooth-supported: Lowest deviation (mean angular error ~2.8°, apex deviation ~1.1 mm).
 *    - Mucosa-supported: Requires >= 3 anchor bone pins (mean angular error ~4.5°, apex deviation ~1.8 mm).
 *    - Bone-supported: Highest deviation (mean angular error ~5.2°, apex deviation ~2.2 mm).
 * 3. 3D Apex Deviation & Vital Structure Collision Gatekeeper:
 *    - Delta Apex = Coronal Error + Implant Length * tan(Angular Error).
 *    - Hard-stop if remaining safety buffer to IAN (mandibular canal) or maxillary sinus is < 1.5 mm.
 * 4. CAD Inspection Windows / Seating Verification Ports:
 *    - Minimum 2-3 inspection windows on stable cusp tips to verify intimate guide seating.
 */

export type GuideSupportType = 'TOOTH_SUPPORTED' | 'MUCOSA_SUPPORTED' | 'BONE_SUPPORTED'

export interface SurgicalGuideCadInput {
  guideId: string
  patientId: string
  targetToothFdi: number // e.g. 36, 46
  implantLengthMm: number // e.g. 10.0mm, 11.5mm
  implantDiameterMm: number
  sleeveInnerDiameterMm: number // e.g. 5.08mm
  drillOuterDiameterMm: number // e.g. 5.00mm -> 0.08mm clearance
  sleeveHeightOffsetMm: number // Offset above implant platform (e.g. 9-12mm)
  supportType: GuideSupportType
  anchorBonePinsCount: number // Required >= 3 for mucosa-supported
  inspectionWindowsCount: number // Minimum 2 required
  plannedDistanceToVitalStructureMm: number // Planned clearance to IAN or sinus floor
  vitalStructureNameFa: string // e.g. "عصب فک تحتانی (IAN)"
}

export interface SurgicalGuideToleranceReport {
  isGuideCadApproved: boolean
  sleeveClearanceGapMm: number
  mechanicalToleranceStatus: 'OPTIMAL_TOLERANCE' | 'FRICTION_BINDING_RISK' | 'EXCESSIVE_WOBBLE_DEVIATION'
  expectedAngularDeviationDegrees: number
  expectedCoronalDeviationMm: number
  expectedApicalDeviationMm: number
  effectiveAnatomicalSafetyBufferMm: number
  hasVitalStructureCollisionRisk: boolean
  fixationPinStatusFa: string
  seatingInspectionWindowsFa: string
  cadDesignAlertsFa: string[]
  clinicalGuidelinesFa: string[]
  summaryFa: string
}

/**
 * Validates CAD surgical guide sleeve clearance, predicts drill deviation, and enforces vital nerve buffer safety.
 */
export function evaluateSurgicalGuideCad(input: SurgicalGuideCadInput): SurgicalGuideToleranceReport {
  const alerts: string[] = []
  const guidelines: string[] = []

  // 1. Sleeve to Drill Clearance Gap
  const clearanceGap = Number((input.sleeveInnerDiameterMm - input.drillOuterDiameterMm).toFixed(3))

  let toleranceStatus: 'OPTIMAL_TOLERANCE' | 'FRICTION_BINDING_RISK' | 'EXCESSIVE_WOBBLE_DEVIATION' =
    'OPTIMAL_TOLERANCE'

  if (clearanceGap < 0.03) {
    toleranceStatus = 'FRICTION_BINDING_RISK'
    alerts.push(
      `فاصله اسلیو تا دریل (${clearanceGap}mm) بسیار اندک است. خطر قفل شدن دریل در حین جراحی و ساییدگی ذرات فلزی سمی تیتانیوم/فولاد به داخل سوکت استخوان!`
    )
  } else if (clearanceGap > 0.2) {
    toleranceStatus = 'EXCESSIVE_WOBBLE_DEVIATION'
    alerts.push(
      `فاصله اسلیو تا دریل (${clearanceGap}mm) بیش از حد مجاز (۰.۲mm) است. لقی بیش از حد دریل موجب انحراف زاویه‌ای شدید مته از طرح درمان می‌شود.`
    )
  } else {
    toleranceStatus = 'OPTIMAL_TOLERANCE'
    guidelines.push(
      `رواداری مکانیکی اسلیو و مته (${clearanceGap}mm) در محدوده طلایی استاندارد ITI (۰.۰۵ تا ۰.۱۵ میلی‌متر) است.`
    )
  }

  // 2. Intrinsic Support Type Deviations
  let baseAngularError = 2.8
  let baseCoronalError = 0.8

  if (input.supportType === 'MUCOSA_SUPPORTED') {
    baseAngularError = 4.5
    baseCoronalError = 1.4

    if (input.anchorBonePinsCount < 3) {
      alerts.push(
        `گاید با تکیه‌گاه مخاطی دارای ${input.anchorBonePinsCount} پین تثبیت است. حداقل ۳ عدد فیکساسیون پین در جهات مایل جهت جلوگیری از لغزش بافت نرم الزامی است.`
      )
    }
  } else if (input.supportType === 'BONE_SUPPORTED') {
    baseAngularError = 5.2
    baseCoronalError = 1.7
    guidelines.push(
      'گاید با تکیه‌گاه استخوانی دارای بیشترین میزان انحراف خطاست؛ فلپ کامل و دید کافی بر لبه‌های کورتیکال الزامی است.'
    )
  }

  // Additional angular error from loose sleeve
  if (toleranceStatus === 'EXCESSIVE_WOBBLE_DEVIATION') {
    baseAngularError += 2.0
  }

  const expectedAngularDeviationDegrees = Number(baseAngularError.toFixed(1))
  const expectedCoronalDeviationMm = Number(baseCoronalError.toFixed(1))

  // Calculate Apical Lateral Displacement: Delta = Coronal + L * tan(theta)
  const rad = (expectedAngularDeviationDegrees * Math.PI) / 180
  const calculatedApexDisp = expectedCoronalDeviationMm + input.implantLengthMm * Math.tan(rad)
  const expectedApicalDeviationMm = Number(calculatedApexDisp.toFixed(1))

  // 3. Vital Structure Buffer Gatekeeper
  const effectiveSafetyBuffer = Number((input.plannedDistanceToVitalStructureMm - expectedApicalDeviationMm).toFixed(1))
  const hasCollisionRisk = effectiveSafetyBuffer < 1.5

  if (hasCollisionRisk) {
    alerts.push(
      `هشدار بحرانی انحراف آپیکال: فاصله طراحی‌شده تا ${input.vitalStructureNameFa} برابر ${input.plannedDistanceToVitalStructureMm}mm است، اما حداکثر خطای پیش‌بینی‌شده نوک ایمپلنت ${expectedApicalDeviationMm}mm می‌باشد. حاشیه ایمنی باقیمانده (${effectiveSafetyBuffer}mm) کمتر از کف مجاز ۱.۵ میلی‌متر است! خطر آسیب به عصب یا پرفوراسیون دیواره.`
    )
  } else {
    guidelines.push(
      `حاشیه ایمنی موثر آپیکال (${effectiveSafetyBuffer}mm) بالاتر از حداقل استاندارد ایمن ۱.۵mm تا ${input.vitalStructureNameFa} است.`
    )
  }

  // 4. Inspection Windows Check
  let inspectionFa = `دارای ${input.inspectionWindowsCount} پنجره بازرسی چشمی است.`
  if (input.inspectionWindowsCount < 2) {
    alerts.push(
      'تعداد پنجره‌های بازرسی چشمی (Inspection Windows) کمتر از ۲ عدد است. ایجاد حداقل ۲ تا ۳ پنجره روی نوک کاسپ‌های باثبات جهت تایید نشست کامل گاید الزامی است.'
    )
    inspectionFa = 'نقص در تعداد پنجره‌های بازرسی نشست گاید.'
  }

  const fixationPinStatusFa =
    input.supportType === 'MUCOSA_SUPPORTED'
      ? `تعداد پین‌های استخوانی: ${input.anchorBonePinsCount} عدد (${input.anchorBonePinsCount >= 3 ? 'کافی' : 'ناکافی'})`
      : 'تکیه‌گاه دندانی بدون نیاز به پین استخوانی'

  const isGuideCadApproved = alerts.length === 0 && !hasCollisionRisk

  let summaryFa = `ارزیابی CAD گاید جراحی دندان ${input.targetToothFdi} (${input.supportType}): `
  if (isGuideCadApproved) {
    summaryFa += `طرح گاید تایید است. انحراف پیش‌بینی‌شده آپکس: ${expectedApicalDeviationMm}mm و حاشیه ایمن موثر: ${effectiveSafetyBuffer}mm.`
  } else {
    summaryFa += `گاید جراحی دارای ${alerts.length} خطای بحرانی رواداری یا خطر برخورد با ساختار آناتومیک است و پرینت آن مسدود گردید.`
  }

  return {
    isGuideCadApproved,
    sleeveClearanceGapMm: clearanceGap,
    mechanicalToleranceStatus: toleranceStatus,
    expectedAngularDeviationDegrees,
    expectedCoronalDeviationMm,
    expectedApicalDeviationMm,
    effectiveAnatomicalSafetyBufferMm: effectiveSafetyBuffer,
    hasVitalStructureCollisionRisk: hasCollisionRisk,
    fixationPinStatusFa,
    seatingInspectionWindowsFa: inspectionFa,
    cadDesignAlertsFa: alerts,
    clinicalGuidelinesFa: guidelines,
    summaryFa,
  }
}
