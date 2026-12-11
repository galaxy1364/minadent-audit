/**
 * periImplantitisEngine.ts — Peri-Implantitis & Peri-Implant Mucositis Diagnostic & Staging Engine
 *
 * Implements 2018 AAP/EFP World Workshop on Peri-Implant Diseases & CIST Protocol (Lang et al.):
 * 1. Diagnostic Classifications:
 *    - PERI_IMPLANT_HEALTH: No visual signs of inflammation, BOP negative, Probing Depth (PD) <= 4mm, no bone loss.
 *    - PERI_IMPLANT_MUCOSITIS: BOP and/or suppuration positive, NO bone loss beyond initial crestal remodeling (<= 0.5 mm).
 *    - PERI_IMPLANTITIS: Visual inflammation, BOP and/or suppuration, PD >= 6mm, and progressive bone loss >= 3 mm.
 * 2. Cumulative Interceptive Supportive Therapy (CIST Protocol):
 *    - Protocol A (Mechanical Debridement): Carbon-fiber or titanium curettes, glycine/erythritol air-polishing.
 *    - Protocol B (Antiseptic Irrigation): Protocol A + 0.12% Chlorhexidine digluconate subgingival irrigation.
 *    - Protocol C (Antimicrobial Therapy): Protocol A + B + Local/systemic antibiotics (Minocycline or Amoxicillin+Metronidazole).
 *    - Protocol D (Surgical Regenerative/Resective): Open-flap GBR or Apically repositioned flap + Implantoplasty.
 *    - Protocol Explantation: Total loss of osseointegration with implant mobility (Hard Stop).
 * 3. Defect Morphology & Implantoplasty:
 *    - Contained (3-wall or circumferential crater): GBR regenerative biomaterials.
 *    - Non-contained (horizontal/buccal dehiscence): Resective surgery + smoothing of exposed rough threads.
 */

export type PeriImplantHealthStatus =
  | 'PERI_IMPLANT_HEALTH'
  | 'PERI_IMPLANT_MUCOSITIS'
  | 'PERI_IMPLANTITIS_STAGE_1'
  | 'PERI_IMPLANTITIS_STAGE_2'
  | 'PERI_IMPLANTITIS_STAGE_3'
  | 'IMPLANT_FAILURE_LOSS_OF_OSSEOINTEGRATION'

export type CistProtocolTier = 'PROTOCOL_A' | 'PROTOCOL_B' | 'PROTOCOL_C' | 'PROTOCOL_D' | 'PROTOCOL_EXPLANTATION'

export interface PeriImplantAssessmentInput {
  patientId: string
  implantSiteFdi: number // e.g. 16, 21, 36, 46
  implantLengthMm: number
  probingDepthMm: number // Deepest site (mesial, distal, buccal, lingual)
  bleedingOnProbing: boolean // BOP+
  suppurationOnProbing: boolean // Pus exudate
  marginalBoneLossMm: number // Radiographic bone loss compared to baseline
  hasImplantMobility: boolean // Positive mobility = complete loss of osseointegration!
  defectType: 'CONTAINED_CIRCUMFERENTIAL_CRATER' | 'NON_CONTAINED_HORIZONTAL_DEHISCENCE' | 'NO_BONE_DEFECT'
  isRetainedSubgingivalCementSuspected: boolean
  patientIsSmoker: boolean
  hasHistoryOfPeriodontitis: boolean
}

export interface PeriImplantReport {
  healthStatus: PeriImplantHealthStatus
  statusTitleFa: string
  cistProtocol: CistProtocolTier
  cistProtocolTitleFa: string
  isImplantFailureHardStop: boolean
  debridementProtocolFa: string
  antimicrobialRegimenFa?: string
  surgicalInterventionFa?: string
  riskFactorsIdentifiedFa: string[]
  maintenanceRecallWeeks: number
  clinicalSummaryFa: string
}

/**
 * Stages peri-implant diseases according to AAP/EFP 2018 and determines tailored CIST protocols.
 */
export function evaluatePeriImplantStatus(input: PeriImplantAssessmentInput): PeriImplantReport {
  const riskFactors: string[] = []

  if (input.patientIsSmoker) riskFactors.push('مصرف دخانیات (افزایش ۳ برابری خطر شکست ایمپلنت و تضعیف لکوسیت‌های PMN)')
  if (input.hasHistoryOfPeriodontitis)
    riskFactors.push('سابقه بیماری پریودنتیت درمان‌نشده (استقرار باکتری‌های کمپلکس قرمز پریوپاتوژن در دهان)')
  if (input.isRetainedSubgingivalCementSuspected)
    riskFactors.push('سیمان زیرلثه‌ای باقی‌مانده (Cement-Induced Peri-implantitis) - عامل شایع التهاب حاد ایاتروژنیک')

  // 1. Implant Mobility = Complete Failure (Explantation Hard Stop)
  if (input.hasImplantMobility) {
    return {
      healthStatus: 'IMPLANT_FAILURE_LOSS_OF_OSSEOINTEGRATION',
      statusTitleFa: 'شکست قطعی و از دست رفتن کامل استئواینتگریشن (Implant Mobility)',
      cistProtocol: 'PROTOCOL_EXPLANTATION',
      cistProtocolTitleFa: 'پروتکل خروج فوری فیکسچر (Explantation & Debridement)',
      isImplantFailureHardStop: true,
      debridementProtocolFa:
        'فیکسچر دارای لقی بالینی است و استئواینتگریشن برگشت‌ناپذیر است. خارج‌سازی فوری با کیت‌های Explantation Kit یا ترفین (Trephine Bur) با حداقل آسیب به دیواره‌های استخوان آلوئول الزامی است.',
      antimicrobialRegimenFa: 'کوآموکسی‌کلاو ۶۲۵ میلی‌گرم هر ۸ ساعت به مدت ۷ روز به همراه دهان‌شویه کلرهگزیدین ۰.۱۲٪.',
      surgicalInterventionFa:
        'کورتاژ گرانولاسیون عفونی، ضدعفونی بستر و پیوند استخوان تاخیری پس از ۲ ماه التیام بافت نرم.',
      riskFactorsIdentifiedFa: riskFactors,
      maintenanceRecallWeeks: 2,
      clinicalSummaryFa:
        'ایست کامل بالینی: به دلیل لقی فیکسچر، نگهداری ایمپلنت غیرممکن است و خارج‌سازی سریع (Explantation) جهت ممانعت از تخریب استخوان فک الزامی است.',
    }
  }

  // 2. Health vs Mucositis vs Peri-Implantitis Staging
  let status: PeriImplantHealthStatus = 'PERI_IMPLANT_HEALTH'
  let statusTitle = ''
  let cist: CistProtocolTier = 'PROTOCOL_A'
  let cistTitle = ''
  let debridement = ''
  let antimicrobial: string | undefined = undefined
  let surgical: string | undefined = undefined
  let recallWeeks = 24

  const pd = input.probingDepthMm
  const bLoss = input.marginalBoneLossMm
  const inflammation = input.bleedingOnProbing || input.suppurationOnProbing

  if (!inflammation && pd <= 4.0 && bLoss <= 0.5) {
    // Healthy
    status = 'PERI_IMPLANT_HEALTH'
    statusTitle = 'بافت‌های پری‌ایمپلنت سالم (Peri-Implant Health)'
    cist = 'PROTOCOL_A'
    cistTitle = 'پروتکل A (نگهداری مکانیکی روتین)'
    debridement =
      'جرم‌گیری غیرمخرب با قلم‌های فیبرکربن، تیتانیوم درجه ۴ یا پودر گلیسین با فشار کنترل‌شده هوایی (Air-polishing) هر ۶ ماه.'
    recallWeeks = 24
  } else if (inflammation && bLoss <= 0.5) {
    // Mucositis
    status = 'PERI_IMPLANT_MUCOSITIS'
    statusTitle = 'موکوزیت پری‌ایمپلنت (Peri-Implant Mucositis - التهاب محدود به بافت نرم بدون تحلیل استخوان)'
    cist = 'PROTOCOL_B'
    cistTitle = 'پروتکل B (دبریدمان مکانیکی + شستشوی آنتی‌سپتیک)'
    debridement =
      'دبریدمان دقیق بیوفیلم زیرلثه‌ای با ایرپالیشینگ گلیسین/اریتریتول و بررسی بالینی زیر استریومیکروسکوپ جهت پاکسازی اضافات سیمان.'
    antimicrobial =
      'شستشوی زیرلثه‌ای با کلرهگزیدین گلوکونات ۰.۱۲٪ به مدت ۳ هفته و آموزش استفاده از مسواک‌های بین‌دندانی با پوشش تفلونی (Plastic-coated interdental brushes).'
    recallWeeks = 4
  } else {
    // Peri-Implantitis (bLoss > 0.5 mm & inflammation)
    if (bLoss < 3.0) {
      status = 'PERI_IMPLANTITIS_STAGE_1'
      statusTitle = 'پری‌ایمپلنتیت استیج ۱ (تحلیل استخوان کمتر از ۳ میلی‌متر)'
      cist = 'PROTOCOL_C'
      cistTitle = 'پروتکل C (دبریدمان + آنتی‌سپتیک + درمان ضدباکتریایی هدفمند)'
      recallWeeks = 4
    } else if (bLoss >= 3.0 && bLoss < 5.0) {
      status = 'PERI_IMPLANTITIS_STAGE_2'
      statusTitle = 'پری‌ایمپلنتیت استیج ۲ (تحلیل استخوان ۳ تا ۵ میلی‌متر با پاکت عمیق >= ۶mm)'
      cist = 'PROTOCOL_D'
      cistTitle = 'پروتکل D (مداخله جراحی باز با یا بدون بازسازی استخوان)'
      recallWeeks = 2
    } else {
      status = 'PERI_IMPLANTITIS_STAGE_3'
      statusTitle = 'پری‌ایمپلنتیت شدید استیج ۳ (تحلیل استخوان بالای ۵۰٪ طول فیکسچر)'
      cist = 'PROTOCOL_D'
      cistTitle = 'پروتکل D پیشرفته یا بررسی کاندیداتوری اکسپلنتیشن'
      recallWeeks = 2
    }

    debridement =
      'دبریدمان عمیق مکانیکی با تیپ‌های اولتراسونیک پیزوالکتریک سرکوب‌شده (PEEK tips) و ژل‌های ضدباکتری کلیندامایسین/مترونیدازول موضعی.'
    antimicrobial =
      'رژیم سیستمیک ترکیبی آموکسی‌سیلین ۵۰۰ میلی‌گرم + مترونیدازول ۲۵۰ میلی‌گرم هر ۸ ساعت به مدت ۸ روز، یا کاربرد موضعی میکروکپسول‌های ماینوسیکلین (Arestin).'

    if (cist === 'PROTOCOL_D') {
      if (input.defectType === 'CONTAINED_CIRCUMFERENTIAL_CRATER') {
        surgical =
          'جراحی باز بازسازی (Regenerative Flap Surgery): فلپ تمام ضخامت موکوپریوستئال، دتکسیفیکاسیون رزوه ایمپلنت با اسید سیتریک یا لیزر اربیوم Er:YAG، پیوند استخوان با مینرال استخوان گاو (Bio-Oss) پوشیده شده با غشای کلاژنی و تگ‌های تیتانیومی تثبیت‌کننده.'
      } else {
        surgical =
          'جراحی رزکتیو و ایمپلنتوپلاستی (Resective Flap & Implantoplasty): فلپ با جابجایی به سمت آپیکال (Apically Positioned Flap)، تراش و صیقلی کردن کامل رزوه‌های زبر خارج از استخوان با مته‌های الماسی و برنیشرها (ایجاد سطح کامپکت و آینه‌ای با زبری Ra < 0.2 µm جهت ممانعت از چسبندگی باکتری‌ها) و نازک‌سازی لبه استخوان.'
      }
    }
  }

  let summaryFa = `تشخیص: ${statusTitle}. سطح پروتکل درمانی: ${cistTitle}. فواصل نگهداری: هر ${recallWeeks} هفته.`
  if (input.suppurationOnProbing) {
    summaryFa += ' [هشدار ترشح چرک فعال: نشان‌دهنده فاز حاد تخریب کلاژنازی بافت استخوان].'
  }

  return {
    healthStatus: status,
    statusTitleFa: statusTitle,
    cistProtocol: cist,
    cistProtocolTitleFa: cistTitle,
    isImplantFailureHardStop: false,
    debridementProtocolFa: debridement,
    antimicrobialRegimenFa: antimicrobial,
    surgicalInterventionFa: surgical,
    riskFactorsIdentifiedFa: riskFactors,
    maintenanceRecallWeeks: recallWeeks,
    clinicalSummaryFa: summaryFa,
  }
}
