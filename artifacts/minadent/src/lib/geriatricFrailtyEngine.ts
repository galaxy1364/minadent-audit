/**
 * geriatricFrailtyEngine.ts — Geriatric Dentistry & Cognitive Polypharmacy Frailty Engine
 *
 * Implements WHO ICOPE, Beers Criteria, and Rockwood Clinical Frailty protocols:
 * 1. Rockwood Clinical Frailty Scale (CFS 1-9):
 *    - CFS 1-3: Robust / Well.
 *    - CFS 4: Vulnerable.
 *    - CFS 5-6: Mild to Moderate Frailty.
 *    - CFS 7-8: Severe to Very Severe Frailty (Completely dependent on caregivers).
 * 2. Anticholinergic Cognitive Burden (ACB) & Xerostomia Risk (Beers Criteria):
 *    - Drugs with high anticholinergic properties (Amitriptyline, Oxybutynin, Diphenhydramine).
 *    - Unstimulated salivary flow < 0.1 mL/min indicates severe hyposalivation and root caries avalanche.
 * 3. Minimally Invasive Root Caries Arrest Protocol:
 *    - Silver Diamine Fluoride (SDF 38%) application (potassium iodide KI option to reduce black staining).
 *    - High-fluoride toothpaste (Prevident 5000 ppm NaF) and 5% NaF varnish every 3 months.
 * 4. Dysphagia & Aspiration Pneumonia Risk Gate:
 *    - Stroke/Parkinson's dysphagia + poor oral hygiene = lethal aspiration of oral anaerobes.
 *    - Mandatory 0.12% Chlorhexidine sponge swabs for oral decontamination.
 * 5. Prosthetic Safety in Cognitive Impairment:
 *    - Mini-Cog < 3: Removable small unilateral prostheses contraindicated (choking/swallowing hazard).
 */

export type ClinicalFrailtyScale = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export interface GeriatricPatientInput {
  patientId: string
  ageYears: number // Typically >= 65
  cfsScore: ClinicalFrailtyScale
  miniCogScore: number // 0-5 (Score < 3 indicates cognitive impairment)
  unstimulatedSalivaryFlowMlMin: number // Normal >= 0.3, Hyposalivation < 0.1
  dailyMedicationsList: string[] // Scanned for Beers anticholinergic drugs
  exposedDecayedRootsCount: number
  hasDysphagiaOrSwallowingDifficulties: boolean
  hasParkinsonsOrPostStrokeDeficit: boolean
  hasSmallUnilateralRemovableDentures: boolean
}

export interface GeriatricFrailtyReport {
  frailtyTier: 'ROBUST_FIT' | 'PRE_FRAIL' | 'MODERATE_FRAILTY' | 'SEVERE_DEPENDENT'
  frailtyDescriptionFa: string
  anticholinergicBurdenScore: number
  xerostomiaSeverityFa: string
  aspirationPneumoniaRiskTier: 'LOW' | 'MODERATE' | 'CRITICAL_HIGH'
  aspirationPneumoniaAlertFa?: string
  isRemovableProsthesisAspirationHazard: boolean
  prostheticSafetyAdviceFa: string
  rootCariesTreatmentProtocolFa: string[]
  caregiverHygieneActionPlanFa: string[]
  clinicalSummaryFa: string
}

/**
 * Assesses geriatric frailty, anticholinergic drug burden, root caries arrest, and aspiration pneumonia risk.
 */
export function evaluateGeriatricFrailtyProfile(input: GeriatricPatientInput): GeriatricFrailtyReport {
  const rootCariesProtocol: string[] = []
  const caregiverPlan: string[] = []

  // 1. Rockwood Clinical Frailty Scale (CFS)
  let frailtyTier: 'ROBUST_FIT' | 'PRE_FRAIL' | 'MODERATE_FRAILTY' | 'SEVERE_DEPENDENT' = 'ROBUST_FIT'
  let frailtyDescFa = 'سالمند با توانمندی عملکردی مستقل و بدون وابستگی (CFS 1-3)'

  if (input.cfsScore >= 7) {
    frailtyTier = 'SEVERE_DEPENDENT'
    frailtyDescFa = 'سالمند بسیار ناتوان و کاملاً وابسته به مراقبین جهت فعالیت‌های روزانه (CFS 7-8)'
  } else if (input.cfsScore >= 5) {
    frailtyTier = 'MODERATE_FRAILTY'
    frailtyDescFa = 'سالمند با ضعف و ناتوانی متوسط و نیازمند کمک در کارهای روزمره (CFS 5-6)'
  } else if (input.cfsScore === 4) {
    frailtyTier = 'PRE_FRAIL'
    frailtyDescFa = 'سالمند در معرض خطر ناتوانی و آسیب‌پذیر (Vulnerable - CFS 4)'
  }

  // 2. Anticholinergic Cognitive Burden (Beers Criteria)
  const highAnticholinergics = [
    'amitriptyline',
    'nortriptyline',
    'imipramine',
    'doxepin',
    'oxybutynin',
    'tolterodine',
    'solifenacin',
    'diphenhydramine',
    'hydroxyzine',
    'chlorpheniramine',
    'haloperidol',
    'chlorpromazine',
    'olanzapine',
    'clomipramine',
    'promethazine',
  ]

  let acbScore = 0
  const detectedDrugs: string[] = []

  for (const med of input.dailyMedicationsList) {
    const medLower = med.toLowerCase()
    for (const anti of highAnticholinergics) {
      if (medLower.includes(anti)) {
        acbScore += 3 // High score per Beers criteria
        detectedDrugs.push(med)
      }
    }
  }

  // 3. Salivary Flow & Xerostomia
  let xerostomiaFa = 'ترشح بزاق در حد نرمال فیزیولوژیک'
  if (input.unstimulatedSalivaryFlowMlMin < 0.1 || acbScore >= 3) {
    xerostomiaFa = `خشکی دهان و زروستومی شدید دارویی (نرخ ترشح بزاق غیرتحریکی: ${input.unstimulatedSalivaryFlowMlMin} mL/min، امتیاز آنتی‌کولینرژیک Beers: ${acbScore} با داروهای [${detectedDrugs.join(', ')}]).`
  } else if (input.unstimulatedSalivaryFlowMlMin < 0.2) {
    xerostomiaFa = 'کاهش متوسط ترشح بزاق و هیپوسالیواسیون'
  }

  // 4. Aspiration Pneumonia Risk
  let aspirationTier: 'LOW' | 'MODERATE' | 'CRITICAL_HIGH' = 'LOW'
  let aspirationAlert: string | undefined

  if (input.hasDysphagiaOrSwallowingDifficulties || input.hasParkinsonsOrPostStrokeDeficit) {
    if (input.cfsScore >= 5 || input.miniCogScore < 3) {
      aspirationTier = 'CRITICAL_HIGH'
      aspirationAlert =
        'هشدار بحرانی پنومونی آسپیراسیون: همزمانی اختلال بلع (دیسفاژی) با کلونیزاسیون باکتری‌های بی‌هوازی دهان در ریه عامل اصلی مرگ در سالمندان ناتوان است. ضدعفونی موضعی دهان الزامی است.'
      caregiverPlan.push(
        'ضدعفونی روزانه دهان با اسفنج آغشته به کلرهگزیدین ۰.۱۲٪ (بدون ریختن آب در گلو) قبل از غذا دادن.'
      )
      caregiverPlan.push('تغذیه سالمند با زاویه نشستن ۹۰ درجه کامل و حفظ وضعیت نشسته تا ۳۰ دقیقه پس از بلع.')
    } else {
      aspirationTier = 'MODERATE'
    }
  }

  // 5. Prosthetic Safety in Cognitive Impairment
  const isChokingHazard = input.miniCogScore < 3 && input.hasSmallUnilateralRemovableDentures
  let prostheticAdviceFa = 'پروتزهای متحرک با نظارت بیمار قابل استفاده هستند.'

  if (isChokingHazard) {
    prostheticAdviceFa =
      'ایست ایمنی پروتز: بیمار دارای افت شناختی بارز (Mini-Cog < 3) و پلاک متحرک کوچک یک‌طرفه (Flipper/Nesbit) است! خطر کشنده بلعیدن پروتز، انسداد نای و خفگی. خروج فوری پلاک از دهان و عدم استفاده بدون حضور مراقب.'
  } else if (input.miniCogScore < 3) {
    prostheticAdviceFa = 'به دلیل افت شناختی، مسئولیت نظافت شبانه و خروج دندان مصنوعی بر عهده مراقب بیمار است.'
  }

  // 6. Root Caries Arrest Protocols
  if (input.exposedDecayedRootsCount > 0) {
    rootCariesProtocol.push(
      `اعمال محلول دی‌آمین نیترات نقره (Silver Diamine Fluoride - SDF 38%) روی ${input.exposedDecayedRootsCount} ریشه درگیر بدون نیاز به بی‌حسی و تراش، جهت متوقف‌سازی قطعی پوسیدگی.`
    )
    rootCariesProtocol.push('تجویز خمیردندان پرفشار فلوراید ۵۰۰۰ پی‌پی‌ام (Prevident 5000 Plus) به صورت روزی دو بار.')
    rootCariesProtocol.push('وارنیش فلوراید سدیم ۵٪ در کلینیک هر ۳ ماه یکبار.')
    rootCariesProtocol.push(
      'استفاده از آدامس‌ها یا ژل‌های حاوی زایلیتول و بزاق مصنوعی با پایه موسین جهت مرطوب‌سازی محیط دهان.'
    )
  } else {
    rootCariesProtocol.push('اقدامات پیشگیرانه معمول و مانیتورینگ دوره‌ای سطوح ریشه در ویزیت‌های ۴ ماهه.')
  }

  let summaryFa = `ارزیابی سالمندپزشکی دندانپزشکی (رده ${frailtyTier}): `
  if (aspirationTier === 'CRITICAL_HIGH') {
    summaryFa += `ریسک بحرانی پنومونی آسپیراسیون و خشکی دهان شدید ناشی از داروهای آنتی‌کولینرژیک Beers.`
  } else if (isChokingHazard) {
    summaryFa += `خطر خفگی با پروتز متحرک یک‌طرفه به دلیل افت حافظه و شناخت.`
  } else {
    summaryFa += `پروتکل ارتقای کیفیت زندگی سالمند با توقف غیرتهاجمی پوسیدگی ریشه (SDF) فعال است.`
  }

  return {
    frailtyTier,
    frailtyDescriptionFa: frailtyDescFa,
    anticholinergicBurdenScore: acbScore,
    xerostomiaSeverityFa: xerostomiaFa,
    aspirationPneumoniaRiskTier: aspirationTier,
    aspirationPneumoniaAlertFa: aspirationAlert,
    isRemovableProsthesisAspirationHazard: isChokingHazard,
    prostheticSafetyAdviceFa: prostheticAdviceFa,
    rootCariesTreatmentProtocolFa: rootCariesProtocol,
    caregiverHygieneActionPlanFa: caregiverPlan,
    clinicalSummaryFa: summaryFa,
  }
}
