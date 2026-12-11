/**
 * allOnFourBiomechanics.ts — Full-Mouth Dental Implant All-on-4 / All-on-6 Biomechanics Engine
 *
 * Implements international implantology protocols (Malo Clinic, Rangert & Jemt, Misch):
 * 1. Anterior-Posterior (A-P) Spread calculation.
 * 2. Maximum safe distal cantilever limit:
 *    - Mandible: Max Cantilever = 1.5 * A-P spread (capped at 15mm; 12mm in bruxism/opposing natural).
 *    - Maxilla: Max Cantilever = 1.0 * A-P spread (capped at 10-12mm; 8mm in D4 bone/bruxism).
 * 3. Tilted posterior implants angle compensation (30° to 45°) with Multi-Unit Abutments (17° or 30° MUA).
 * 4. Immediate loading feasibility check (Insertion torque >= 35 N.cm per implant, ISQ >= 65, cumulative torque threshold).
 * 5. Comprehensive Persian clinical reporting & biomechanical stress risk warnings.
 */

export type ArchType = 'MAXILLA' | 'MANDIBLE'
export type ImplantProtocol = 'ALL_ON_FOUR' | 'ALL_ON_SIX'
export type BoneDensityType = 'D1' | 'D2' | 'D3' | 'D4'
export type CantileverStatus = 'SAFE' | 'BORDERLINE' | 'CRITICAL_OVERLOAD'
export type OpposingDentitionType = 'NATURAL_DENTITION' | 'COMPLETE_DENTURE' | 'IMPLANT_PROSTHESIS'

export interface ImplantFixtureSite {
  id: string
  fdiPosition: number // e.g. 12, 14, 16, 22, 24, 26 or 32, 34, 36, 42, 44, 46
  tiltAngleDegrees: number // 0 for straight anterior, 15-45 for tilted posterior
  insertionTorqueNcm: number // Primary stability torque
  isqStability: number // RFA resonance frequency analysis (ISQ 1-100)
  apCoordinateMm: number // Sagittal distance from anterior reference line (0 to 40mm)
  lateralCoordinateMm: number // Distance from midline (-25 to +25mm)
}

export interface AllOnFourCasePlan {
  patientId: string
  arch: ArchType
  protocol: ImplantProtocol
  boneDensity: BoneDensityType
  implants: ImplantFixtureSite[]
  plannedDistalCantileverMm: number // Planned posterior extension beyond distal-most implant
  patientHasParafunctionBruxism: boolean
  opposingDentition: OpposingDentitionType
}

export interface MuaRecommendation {
  implantId: string
  fdiPosition: number
  tiltAngleDegrees: number
  recommendedMuaAngleDegrees: 0 | 17 | 30
  notesFa: string
}

export interface AllOnFourBiomechanicalAssessment {
  isBiomechanicallySound: boolean
  apSpreadMm: number
  maxPermissibleCantileverMm: number
  plannedCantileverMm: number
  cantileverStatus: CantileverStatus
  immediateLoadingFeasible: boolean
  totalCumulativeTorqueNcm: number
  averageIsq: number
  muaRecommendations: MuaRecommendation[]
  clinicalAlertsFa: string[]
  prostheticGuidelinesFa: string[]
  summaryFa: string
}

/**
 * Evaluates the biomechanical viability of an All-on-4 or All-on-6 full-arch implant restoration.
 */
export function evaluateAllOnFourBiomechanics(plan: AllOnFourCasePlan): AllOnFourBiomechanicalAssessment {
  const alerts: string[] = []
  const guidelines: string[] = []

  const requiredCount = plan.protocol === 'ALL_ON_FOUR' ? 4 : 6
  if (plan.implants.length < requiredCount) {
    alerts.push(
      `تعداد فیکسچرهای ثبت‌شده (${plan.implants.length}) کمتر از حداقل پروتکل ${plan.protocol} (${requiredCount} ایمپلنت) است.`
    )
  }

  // 1. Calculate A-P Spread (Anterior-Posterior distance)
  // Sort implants by sagittal position (apCoordinateMm)
  const sortedByAp = [...plan.implants].sort((a, b) => a.apCoordinateMm - b.apCoordinateMm)
  const anteriorImplants = sortedByAp.slice(0, 2)
  const posteriorImplants = sortedByAp.slice(-2)

  const avgAnteriorAp =
    anteriorImplants.reduce((sum, imp) => sum + imp.apCoordinateMm, 0) / (anteriorImplants.length || 1)
  const avgPosteriorAp =
    posteriorImplants.reduce((sum, imp) => sum + imp.apCoordinateMm, 0) / (posteriorImplants.length || 1)

  const rawApSpread = Math.max(0, avgPosteriorAp - avgAnteriorAp)
  const apSpreadMm = Number(rawApSpread.toFixed(1))

  if (apSpreadMm < 8.0) {
    alerts.push(
      `اسپرد قدامی-خلفی (A-P Spread) بسیار اندک است (${apSpreadMm}mm). این امر گشتاور چرخشی و نیروی اهرمی مخربی بر ایمپلنت‌های قدامی وارد می‌کند.`
    )
  }

  // 2. Calculate Maximum Permissible Distal Cantilever
  let cantileverMultiplier = plan.arch === 'MANDIBLE' ? 1.5 : 1.0
  let maxCapMm = plan.arch === 'MANDIBLE' ? 15.0 : 10.0

  // Adjust for bone density and parafunction
  if (plan.boneDensity === 'D4') {
    cantileverMultiplier *= 0.8
    maxCapMm = Math.min(maxCapMm, 8.0)
    alerts.push(
      'تراکم استخوانی بسیار ضعیف (D4): کاهش ظرفیت باربری و محدودیت شدید کانتلیور دیستال جهت پیشگیری از تحلیل استخوان حاشیه‌ای.'
    )
  }

  if (plan.patientHasParafunctionBruxism) {
    cantileverMultiplier *= 0.75
    maxCapMm = Math.min(maxCapMm, plan.arch === 'MANDIBLE' ? 12.0 : 8.0)
    alerts.push(
      'بیمار دارای دندان‌قروچه/براکسیسم فعال: کاهش اجباری طول کانتلیور برای جلوگیری از شکستن پیچ‌های پروتز و شکست مکرر فریم.'
    )
  }

  if (plan.opposingDentition === 'NATURAL_DENTITION') {
    cantileverMultiplier *= 0.85
    guidelines.push(
      'اکلوژن مقابل دندان‌های طبیعی است: نیروهای جونده بالا هستند؛ طراحی اکلوزال باید با لایت‌کانتکت در انتهای کانتلیور انجام شود.'
    )
  }

  const calculatedCantileverLimit = apSpreadMm * cantileverMultiplier
  const maxPermissibleCantileverMm = Number(Math.min(calculatedCantileverLimit, maxCapMm).toFixed(1))

  // 3. Cantilever Status
  let cantileverStatus: CantileverStatus = 'SAFE'
  if (plan.plannedDistalCantileverMm > maxPermissibleCantileverMm) {
    cantileverStatus = 'CRITICAL_OVERLOAD'
    alerts.push(
      `طول کانتلیور طراحی‌شده (${plan.plannedDistalCantileverMm}mm) از سقف ایمن بیومکانیکی (${maxPermissibleCantileverMm}mm) فراتر رفته است! خطر بحرانی شل‌شدن پیچ و شکستگی فریم ورزشی.`
    )
  } else if (plan.plannedDistalCantileverMm >= maxPermissibleCantileverMm - 1.0) {
    cantileverStatus = 'BORDERLINE'
    guidelines.push(
      `طول کانتلیور (${plan.plannedDistalCantileverMm}mm) در آستانه حداکثر مجاز (${maxPermissibleCantileverMm}mm) است. رعایت شیب هدایت قدامی ملایم الزامی است.`
    )
  }

  // 4. Multi-Unit Abutment (MUA) Angles
  const muaRecommendations: MuaRecommendation[] = plan.implants.map((imp) => {
    let angle: 0 | 17 | 30 = 0
    let note = 'اباتمنت مستقیم (Straight MUA 0°)'

    if (imp.tiltAngleDegrees >= 22) {
      angle = 30
      note = 'اباتمنت زاویه‌دار ۳۰ درجه (Angled MUA 30°) جهت اصلاح مسیر خروج پیچ به سمت لینگوال/پالاتال'
    } else if (imp.tiltAngleDegrees >= 8) {
      angle = 17
      note = 'اباتمنت زاویه‌دار ۱۷ درجه (Angled MUA 17°) جهت موازی‌سازی با ایمپلنت‌های مجاور'
    }

    if (imp.tiltAngleDegrees > 45) {
      alerts.push(
        `ایمپلنت شماره ${imp.fdiPosition} دارای شیب بیش از ۴۵ درجه (${imp.tiltAngleDegrees}°) است که خارج از توان تصحیح اباتمنت‌های استاندارد است!`
      )
    }

    return {
      implantId: imp.id,
      fdiPosition: imp.fdiPosition,
      tiltAngleDegrees: imp.tiltAngleDegrees,
      recommendedMuaAngleDegrees: angle,
      notesFa: note,
    }
  })

  // 5. Immediate Loading Feasibility
  const totalCumulativeTorqueNcm = plan.implants.reduce((sum, imp) => sum + imp.insertionTorqueNcm, 0)
  const averageIsq = plan.implants.length
    ? Number((plan.implants.reduce((sum, imp) => sum + imp.isqStability, 0) / plan.implants.length).toFixed(1))
    : 0

  const minTorqueThreshold = plan.protocol === 'ALL_ON_FOUR' ? 140 : 200
  const allImplantsAbove35 = plan.implants.every((imp) => imp.insertionTorqueNcm >= 35)
  const allImplantsIsqAbove65 = plan.implants.every((imp) => imp.isqStability >= 65)

  let immediateLoadingFeasible = true

  if (!allImplantsAbove35) {
    immediateLoadingFeasible = false
    alerts.push('حداقل یک ایمپلنت تورک کمتر از ۳۵ N.cm دارد. بارگذاری فوری تک‌تک فیکسچرها امکان‌پذیر نیست.')
  }

  if (totalCumulativeTorqueNcm < minTorqueThreshold) {
    immediateLoadingFeasible = false
    alerts.push(
      `مجموع تورک درج (${totalCumulativeTorqueNcm} N.cm) کمتر از آستانه اطمینان (${minTorqueThreshold} N.cm) است. پروتز فوری ممنوع است.`
    )
  }

  if (!allImplantsIsqAbove65) {
    immediateLoadingFeasible = false
    alerts.push('شاخص پایداری ISQ در برخی فیکسچرها کمتر از ۶۵ است که نشان‌دهنده لغزش میکرو (Micromotion > 100μm) است.')
  }

  if (plan.patientHasParafunctionBruxism && plan.boneDensity === 'D4') {
    immediateLoadingFeasible = false
    alerts.push(
      'همزمانی براکسیسم شدید و استخوان نرم D4: بارگذاری فوری اکیداً منع شده و بارگذاری تاخیری (۴ الی ۶ ماه) توصیه می‌شود.'
    )
  }

  if (immediateLoadingFeasible) {
    guidelines.push(
      'شرایط بارگذاری فوری (Immediate Loading) با پروتز موقت پیچ‌شونده کراس‌آرچ ریجید در عرض ۷۲ ساعت مهیا است.'
    )
    guidelines.push('رژیم غذایی نرم بدون جویدن غذاهای سخت به مدت ۱۰ هفته اول تجویز گردد.')
  } else {
    guidelines.push(
      'کیس کاندید بارگذاری سنتی تاخیری است. فیکسچرها به صورت دو مرحله‌ای (Submerged) یا بدون فشار اکلوزالی باقی بمانند.'
    )
  }

  // Final Soundness
  const isBiomechanicallySound =
    cantileverStatus !== 'CRITICAL_OVERLOAD' &&
    plan.implants.length >= requiredCount &&
    apSpreadMm >= 8.0 &&
    plan.implants.every((i) => i.tiltAngleDegrees <= 45)

  let summaryFa = `ارزیابی بیومکانیکی طرح درمان ${plan.protocol} فک ${plan.arch === 'MAXILLA' ? 'بالا' : 'پایین'}: `
  if (isBiomechanicallySound) {
    summaryFa += `توزیع نیروها استاندارد است (A-P Spread: ${apSpreadMm}mm، حداکثر کانتلیور مجاز: ${maxPermissibleCantileverMm}mm).`
  } else {
    summaryFa += `طرح دارای خطاهای بیومکانیکی پرخطر است و نیازمند اصلاح زاویه ایمپلنت‌ها یا حذف کانتلیور می‌باشد.`
  }

  return {
    isBiomechanicallySound,
    apSpreadMm,
    maxPermissibleCantileverMm,
    plannedCantileverMm: plan.plannedDistalCantileverMm,
    cantileverStatus,
    immediateLoadingFeasible,
    totalCumulativeTorqueNcm,
    averageIsq,
    muaRecommendations,
    clinicalAlertsFa: alerts,
    prostheticGuidelinesFa: guidelines,
    summaryFa,
  }
}
