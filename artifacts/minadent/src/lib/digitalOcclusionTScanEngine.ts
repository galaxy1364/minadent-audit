/**
 * digitalOcclusionTScanEngine.ts — Digital Occlusion & T-Scan Force-Balance Biomechanics Engine
 *
 * Implements Kerstein Disclusion Time Reduction (DTR) & T-Scan Computerized Occlusal Analysis:
 * 1. Left/Right Total Force Balance:
 *    - Ideal: 50.0% Left / 50.0% Right (Clinically balanced: 48.0% - 52.0%).
 *    - Imbalance (> 53% on one side): Triggers ipsilateral muscular hyperactivity (Masseter/Temporalis)
 *      and contralateral TMJ clicking/subluxation.
 * 2. Anterior vs Posterior Occlusal Loading:
 *    - Maximum Intercuspation (MIP): Posterior teeth should carry 88% - 92% of bite force;
 *      Anterior teeth should carry light guiding contact (8% - 12%).
 *    - Overload (> 20% anterior force) causes abfraction, tooth mobility, and fremitus.
 * 3. Premature Contact & Stress Spike Detection:
 *    - Any single tooth absorbing > 20.0% of total bite force represents a destructive force spike
 *      (leading to implant crestal bone loss, screw loosening, or ceramic chipping).
 * 4. Excursive Disclusion Time (DT):
 *    - Normal: DT < 0.40 seconds from MIP to complete disclusion of posterior teeth.
 *    - Prolonged (DT >= 0.50 seconds): Harmful posterior friction during lateral excursive movements
 *      triggering chronic tension headaches, myofascial pain dysfunction (MPD), and tooth wear.
 *    - Indication for Disclusion Time Reduction (DTR) precision coronoplasty under T-Scan/BioEMG guidance.
 */

export interface ToothForceReading {
  toothFdi: number // e.g. 16, 21, 36, 46
  percentageOfTotalForce: number // 0 to 100%
  hasPorcelainRestorationOrImplant: boolean
}

export interface TScanOcclusalRecordingInput {
  patientId: string
  leftSideForcePercentage: number // e.g. 58.5%
  rightSideForcePercentage: number // e.g. 41.5%
  anteriorForcePercentage: number // Ideal 8-12%
  posteriorForcePercentage: number // Ideal 88-92%
  rightLateralDisclusionTimeSeconds: number // Ideal < 0.40s
  leftLateralDisclusionTimeSeconds: number // Ideal < 0.40s
  protrusiveDisclusionTimeSeconds: number // Ideal < 0.40s
  individualToothForces: ToothForceReading[]
  hasMyofascialTmdHeadaches: boolean
}

export interface DigitalOcclusionReport {
  isOcclusalBalanceHarmonious: boolean
  forceBalanceStatusFa: string
  isForceSpikeDetected: boolean
  highestForceToothFdi?: number
  highestForcePercent?: number
  isDtrTherapyIndicated: boolean
  disclusionTimeDiagnosisFa: string
  clinicalCoronoplastyGuidanceFa: string[]
  occlusalTraumaRiskAlertsFa: string[]
  summaryFa: string
}

/**
 * Evaluates digital occlusal force percentages, detects premature spikes, and diagnoses prolonged Disclusion Time.
 */
export function evaluateDigitalOcclusion(input: TScanOcclusalRecordingInput): DigitalOcclusionReport {
  const alerts: string[] = []
  const coronoplastySteps: string[] = []

  // 1. Left/Right Balance Check
  const left = input.leftSideForcePercentage
  const right = input.rightSideForcePercentage
  const isBilateralBalanced = left >= 48.0 && left <= 52.0 && right >= 48.0 && right <= 52.0

  let balanceStatus = ''
  if (isBilateralBalanced) {
    balanceStatus = `تعادل کامل و متقارن دوطرفه: سمت چپ ${left.toFixed(1)}٪ و سمت راست ${right.toFixed(1)}٪ (در محدوده ایده‌آل ۵۰٪ ± ۲٪).`
  } else {
    const dominantSide = left > right ? 'سمت چپ' : 'سمت راست'
    const diff = Math.abs(left - right).toFixed(1)
    balanceStatus = `عدم تقارن و عدم تعادل نیروی اکلوزال: اعمال بار غالب بر روی ${dominantSide} با اختلاف ${diff}٪ بین طرفین.`
    alerts.push(
      `اضافه‌بار اکلوزال یک‌طرفه در ${dominantSide}: افزایش انقباض عضله ماستر و تمپورالیس همان‌طرف و انحراف فک.`
    )
  }

  // 2. Anterior vs Posterior Loading
  if (input.anteriorForcePercentage > 18.0) {
    alerts.push(
      `بارگذاری شدید و غیرطبیعی دندان‌های قدامی در اکلوژن سانتریک (${input.anteriorForcePercentage.toFixed(1)}٪ در برابر حد نرمال ۸-۱۲٪): خطر ایجاد فرِکشن و شکست ترمیم‌های ونیر/کامپوزیت، ایجاد فرسایش ابفرکشن (Abfraction) و لقی دندانی (Fremitus).`
    )
  }

  // 3. Force Spike / Single Tooth Concentration
  let hasSpike = false
  let highestTooth: ToothForceReading | undefined = undefined

  for (const t of input.individualToothForces) {
    if (!highestTooth || t.percentageOfTotalForce > highestTooth.percentageOfTotalForce) {
      highestTooth = t
    }
  }

  if (highestTooth && highestTooth.percentageOfTotalForce > 20.0) {
    hasSpike = true
    const type = highestTooth.hasPorcelainRestorationOrImplant ? 'روکش/ایمپلنت' : 'دندان طبیعی'
    alerts.push(
      `تمرکز بحرانی نیرو (Force Spike) روی دندان شماره ${highestTooth.toothFdi} (${type}): تحمل ${highestTooth.percentageOfTotalForce.toFixed(1)}٪ از کل نیروی فک تنها توسط یک دندان! ریسک شکست پرسلن، شل شدن پیچ اباتمنت ایمپلنت یا نکروز پالپ.`
    )
    coronoplastySteps.push(
      `تعدیل انتخابی اکلوژن (Selective Equilibration) روی کوسپ‌های دندان شماره ${highestTooth.toothFdi} جهت پخش یکنواخت نیرو.`
    )
  }

  // 4. Disclusion Time (DT) & DTR Indication (Kerstein Protocol)
  const maxDt = Math.max(
    input.rightLateralDisclusionTimeSeconds,
    input.leftLateralDisclusionTimeSeconds,
    input.protrusiveDisclusionTimeSeconds
  )

  const isDtrIndicated = maxDt >= 0.5 || (maxDt >= 0.4 && input.hasMyofascialTmdHeadaches)

  let dtDiagnosis = ''
  if (maxDt < 0.4) {
    dtDiagnosis = `زمان دیسکلوژن ایده‌آل و فیزیولوژیک (${maxDt.toFixed(2)} ثانیه < ۰.۴۰ ثانیه): خروج سریع دندان‌های خلفی از تماس در حرکات لترال با هدایت کانین موثر.`
  } else {
    dtDiagnosis = `زمان دیسکلوژن به شدت طولانی و پاتولوژیک (${maxDt.toFixed(2)} ثانیه >= ۰.۵۰ ثانیه): وجود سایش و اینترفرانس مخرب دندان‌های خلفی در حرکات طرفی فک.`
    alerts.push(
      `اینترفرانس حرکات طرفی فک و زمان طولانی دیسکلوژن (${maxDt.toFixed(2)}s): تحریک مداوم عضلات جونده، انقباض اسپاسمی ماستر و سردردهای مایوفاشیال گیجگاهی.`
    )

    coronoplastySteps.push(
      'اجرای پروتکل کاهش زمان دیسکلوژن (DTR Therapy): تراش میکرومتری با فرزهای الماسی زرد و قرمز روی شیب‌های تداخلی دندان‌های مولر و پرمولر سمت کارگر و غیرکارگر جهت کاهش زمان دیسکلوژن به زیر ۰.۴ ثانیه.'
    )
    coronoplastySteps.push(
      'تقویت راهنمای کانین (Canine Rise) با کامپوزیت هیبرید در صورت سایش نوک کانین جهت جداسازی آنی دندان‌های خلفی.'
    )
  }

  const isHarmonious = isBilateralBalanced && !hasSpike && maxDt < 0.4 && input.anteriorForcePercentage <= 18.0

  let summaryFa = ''
  if (isHarmonious) {
    summaryFa =
      'آنالیز دیجیتال تی-اسکن نشان‌دهنده تعادل کامل اکلوزال، توزیع متقارن نیرو و زمان دیسکلوژن استاندارد زیر ۰.۴ ثانیه است.'
  } else {
    summaryFa = `اختلال در بیومکانیک اکلوژن: ${alerts.length} فاکتور آسیب‌رسان کشف شد. ${isDtrIndicated ? 'اندیکاسیون قطعی درمان DTR کرونوپلاستی دقیق.' : 'تعدیل اکلوزال موضعی توصیه می‌شود.'}`
  }

  return {
    isOcclusalBalanceHarmonious: isHarmonious,
    forceBalanceStatusFa: balanceStatus,
    isForceSpikeDetected: hasSpike,
    highestForceToothFdi: highestTooth?.toothFdi,
    highestForcePercent: highestTooth ? Number(highestTooth.percentageOfTotalForce.toFixed(1)) : undefined,
    isDtrTherapyIndicated: isDtrIndicated,
    disclusionTimeDiagnosisFa: dtDiagnosis,
    clinicalCoronoplastyGuidanceFa: coronoplastySteps,
    occlusalTraumaRiskAlertsFa: alerts,
    summaryFa,
  }
}

// ── Kerstein A-B-C-D Phase Curve Analysis ──
export interface KersteinPhaseTimingInput {
  timeToInitialContactSec: number // Line A (start)
  occlusionTimeOtSec: number // Line B (time from initial contact to MIP, normal < 0.20s)
  excursionInitiationSec: number // Line C (start of lateral excursion)
  disclusionTimeDtSec: number // Line D (time from C to complete posterior disclusion, normal < 0.40s)
}

export interface KersteinPhaseReport {
  isOcclusionTimeIdeal: boolean // OT < 0.20s
  isDisclusionTimeIdeal: boolean // DT < 0.40s
  occlusionTimeAssessmentFa: string
  disclusionTimeAssessmentFa: string
  phaseSummaryFa: string
}

/**
 * Analyzes Kerstein Force vs. Time A-B-C-D Phase curves for DTR Therapy (Kerstein & Grundset 2001).
 */
export function analyzeKersteinPhases(input: KersteinPhaseTimingInput): KersteinPhaseReport {
  const isOtIdeal = input.occlusionTimeOtSec < 0.2
  const isDtIdeal = input.disclusionTimeDtSec < 0.4

  const otAssessment = isOtIdeal
    ? `زمان اکلوژن ایده‌آل (OT: ${input.occlusionTimeOtSec.toFixed(2)}s < ۰.۲۰s): رسیدن آنی و بدون تداخل از اولین تماس دندانی به حداکثر تماس (MIP).`
    : `زمان اکلوژن به شدت طولانی (OT: ${input.occlusionTimeOtSec.toFixed(2)}s >= ۰.۲۰s): وجود کنتاکت‌های زودرس (Premature Contacts) که مانع بسته شدن روان فک به موقعیت MIP می‌شوند.`

  const dtAssessment = isDtIdeal
    ? `زمان دیسکلوژن فیزیولوژیک (DT: ${input.disclusionTimeDtSec.toFixed(2)}s < ۰.۴۰s): قطع سریع فیدبک عضلانی ماستر با هدایت موثر دندان کانین.`
    : `زمان دیسکلوژن طولانی و مخرب (DT: ${input.disclusionTimeDtSec.toFixed(2)}s >= ۰.۴۰s): اصطکاک و تماس‌های سمت کارگر و غیرکارگر در حین حرکات طرفی.`

  return {
    isOcclusionTimeIdeal: isOtIdeal,
    isDisclusionTimeIdeal: isDtIdeal,
    occlusionTimeAssessmentFa: otAssessment,
    disclusionTimeAssessmentFa: dtAssessment,
    phaseSummaryFa:
      isOtIdeal && isDtIdeal
        ? 'منحنی زمانی فازهای A-B-C-D کرستاین در تطابق ۱۰۰٪ با معیارهای فیزیولوژیک سلامت TMD قرار دارد.'
        : `اختلال در فازهای حرکتی اکلوزال: ${!isOtIdeal ? 'افزایش زمان اکلوژن (OT)' : ''} ${!isDtIdeal ? 'افزایش پاتولوژیک زمان دیسکلوژن (DT)' : ''}.`,
  }
}
