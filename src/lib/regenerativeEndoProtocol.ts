/**
 * regenerativeEndoProtocol.ts — Regenerative Endodontics & SCAP Stem-Cell Revascularization Protocol
 *
 * Implements American Association of Endodontists (AAE 2021) Clinical Considerations for Regenerative Procedures:
 * 1. Case Selection Criteria:
 *    - Immature permanent tooth with necrotic pulp and open apex (Apical diameter > 1.0 mm).
 *    - Presence of Stem Cells of the Apical Papilla (SCAP) capable of odontogenic differentiation.
 * 2. First Appointment (Disinfection without Mechanical Weakening):
 *    - Minimal or NO mechanical filing of fragile, thin root dentin walls.
 *    - Low-concentration Sodium Hypochlorite (1.5% NaOCl, 20 mL per canal): High concentrations (>= 5.25%)
 *      are cytotoxic and kill viable SCAP stem cells!
 *    - 17% EDTA flush: Demineralizes dentin and releases bound growth factors (TGF-β1, FGF-2, BMP-7).
 *    - Intracanal Medicament: Double Antibiotic Paste (DAP: Ciprofloxacin + Metronidazole 1:1, concentration 1-5 mg/mL)
 *      or Calcium Hydroxide Ca(OH)2. Triple paste (TAP) with Minocycline is avoided due to severe crown staining.
 * 3. Second Appointment (Revascularization & Blood Clot Induction):
 *    - Local anesthesia WITHOUT vasoconstrictor (3% Mepivacaine plain; Epinephrine blocks apical bleeding).
 *    - Irrigation with 20 mL 17% EDTA to condition dentin for stem cell attachment.
 *    - Bleeding induction: Mechanical irritation with pre-curved #20 K-file 2 mm beyond apical foramen.
 *    - Blood clot stabilization up to 3-4 mm below CEJ.
 *    - Resorbable collagen matrix (CollaPlug/CollaTape) over blood clot.
 *    - Bioceramic barrier: 3-4 mm of White MTA or Biodentine capped with bonded resin restoration.
 * 4. Outcome Assessment Tiers:
 *    - Primary Goal: Resolution of symptoms and periapical radiolucency healing (6-12 months).
 *    - Secondary Goal: Increased root dentin thickness and root lengthening (12-24 months).
 *    - Tertiary Goal: Positive response to vitality testing.
 */

export interface RegenerativeCaseInput {
  patientId: string
  toothFdi: number // e.g. 11, 21, 36, 46
  patientAgeYears: number // Typically 7 - 16 years
  apicalDiameterMm: number // > 1.0 mm required
  rootDevelopmentStage: 'STAGE_1_APICAL_THIRD' | 'STAGE_2_HALF_ROOT' | 'STAGE_3_TWO_THIRDS' | 'STAGE_4_CLOSED_APEX'
  hasPulpNecrosisAndPeriapicalLesion: boolean
  plannedNaOclConcentrationPercent: number // Must be <= 1.5% to spare stem cells
  plannedIntracanalMedicament: 'DOUBLE_ANTIBIOTIC_PASTE_DAP' | 'TRIPLE_ANTIBIOTIC_PASTE_TAP' | 'CALCIUM_HYDROXIDE'
  isMechanicalCanalInstrumentationPlanned: boolean // False required (no aggressive filing)
  anestheticForSecondVisit: 'MEPIVACAINE_3_PERCENT_PLAIN' | 'LIDOCAINE_2_PERCENT_WITH_EPI'
}

export interface RegenerativeReport {
  isRegenerativeEndoIndicated: boolean
  firstVisitDisinfectionProtocolFa: string[]
  secondVisitRevascularizationProtocolFa: string[]
  biologicalSafetyWarningsFa: string[]
  expectedOutcomesTimelineFa: string[]
  summaryFa: string
}

/**
 * Validates regenerative endodontics protocol, enforces SCAP stem-cell viability, and prevents coronal discoloration.
 */
export function evaluateRegenerativeEndoCase(input: RegenerativeCaseInput): RegenerativeReport {
  const warnings: string[] = []
  const visit1: string[] = []
  const visit2: string[] = []
  const outcomes: string[] = []

  // 1. Indication Check
  const isIndicated =
    input.apicalDiameterMm >= 1.0 &&
    input.rootDevelopmentStage !== 'STAGE_4_CLOSED_APEX' &&
    input.hasPulpNecrosisAndPeriapicalLesion

  if (!isIndicated) {
    if (input.rootDevelopmentStage === 'STAGE_4_CLOSED_APEX' || input.apicalDiameterMm < 1.0) {
      warnings.push(
        'آپکس دندان بسته است یا قطر آپیکال کمتر از ۱ میلی‌متر است؛ درمان ریوکولاریزاسیون اندیکاسیون ندارد و روت کانال سنتی یا اپکسیفیکاسیون با پلاگ MTA توصیه می‌شود.'
      )
    }
  }

  // 2. First Visit Safety Checks
  if (input.isMechanicalCanalInstrumentationPlanned) {
    warnings.push(
      'هشدار سوراخ‌شدگی و شکستگی ریشه: سوهان‌کاری و اینسترومنتیشن مکانیکی دیواره‌های نازک ریشه در دندان‌های نابالغ مطلقاً ممنوع است. پاکسازی منحصراً از طریق شستشوی شیمیایی ملایم انجام می‌شود.'
    )
  }

  if (input.plannedNaOclConcentrationPercent > 1.5) {
    warnings.push(
      `غلظت بالای هیپوکلریت سدیم (${input.plannedNaOclConcentrationPercent}٪): غلظت‌های بالای ۱.۵٪ برای سلول‌های بنیادی پاپیلای آپیکال (SCAP) به شدت سیتوتوکسیک بوده و مانع باززنده‌سازی پالپ می‌شود. غلظت هیپوکلریت باید حداکثر ۱.۵٪ باشد.`
    )
  }

  if (input.plannedIntracanalMedicament === 'TRIPLE_ANTIBIOTIC_PASTE_TAP') {
    warnings.push(
      'هشدار تغییر رنگ شدید تاج دندان: خمیر آنتی‌بیوتیک سه‌گانه (TAP) حاوی ماینوسیکلین به دلیل پیوند با یون کلسیم دندان عاج را تیره و سیاه می‌کند؛ استفاده از خمیر دوگانه (DAP: سیپروفلوکساسین + مترونیدازول با دوز ۱-۵ mg/mL) یا هیدروکسید کلسیم الزامی است.'
    )
  }

  visit1.push('شستشوی پرحجم با ۲۰ میلی‌لیتر هیپوکلریت سدیم رقیق ۱.۵٪ (NaOCl 1.5%) به مدت ۵ دقیقه با سرسوزن ساید-ونت.')
  visit1.push('شستشو با ۲۰ میلی‌لیتر EDTA ۱۷٪ جهت آزاد کردن فاکتورهای رشد فیبروبلاستی و انکوژنز از ماتریکس عاج.')
  visit1.push(
    'تعبیه خمیر آنتی‌بیوتیک دوگانه (DAP: سیپروفلوکساسین و مترونیدازول با غلظت ۱ الی ۵ میلی‌گرم در میلی‌لیتر) به صورت خمیر کرمی در کانال.'
  )
  visit1.push('پانسمان تاجی دوگانه با کاویت و سمان زینک اکساید اوژنول به مدت ۲ تا ۴ هفته.')

  // 3. Second Visit Safety Checks
  if (input.anestheticForSecondVisit === 'LIDOCAINE_2_PERCENT_WITH_EPI') {
    warnings.push(
      'منع بی‌حسی حاوی منقبض‌کننده عروقی (Epinephrine): در جلسه دوم، وازوکانستریکتور مانع خونریزی از پری‌آپکس به داخل کانال می‌شود. استفاده انحصاری از مپیواکائین ۳٪ ساده بدون آدرنالین الزامی است.'
    )
  }

  visit2.push('تزریق بی‌حسی مپیواکائین ۳٪ بدون وازوکانستریکتور جهت امکان تحریک خونریزی.')
  visit2.push('شستشوی نهایی با ۲۰ میلی‌لیتر EDTA ۱۷٪ جهت فعال‌سازی مجدد سطح عاج برای چسبندگی سلول‌های بنیادی.')
  visit2.push(
    'تحریک خونریزی آپیکال (Blood Clot Induction) با یک فایل K شماره ۲۰ خم‌شده با خروج ۲ میلی‌متر از آپکس تا پر شدن کانال تا ۳ میلی‌متری زیر لبه CEJ.'
  )
  visit2.push('صبر به مدت ۱۵ دقیقه جهت تشکیل لخته پایدار فیبرینی در کانال.')
  visit2.push('قراردادن اسفنج کلاژنی قابل جذب (CollaPlug) روی لخته خون.')
  visit2.push(
    'تعبیه پلاگ بیوسرامیک ۳ میلی‌متری ام‌تی‌ای سفید (White MTA) یا بایودنتین (Biodentine) و ترمیم نهایی با کامپوزیت چسبنده.'
  )

  // 4. Expected Outcomes
  outcomes.push('هدف اولیه (۶ الی ۱۲ ماه): ناپدید شدن علائم بالینی (درد و فیستول) و استخوان‌سازی ضایعه پری‌اپیکال.')
  outcomes.push('هدف ثانویه (۱۲ الی ۲۴ ماه): افزایش ضخامت دیواره‌های عاجی ریشه و طویل شدن تدریجی طول ریشه.')
  outcomes.push('هدف نهایی: پاسخ مثبت به تست‌های حیات پالپ (سرما و الکتریکال پالپ تستر).')

  let summaryFa = ''
  if (!isIndicated) {
    summaryFa = 'عدم اندیکاسیون درمان باززنده‌سازی پالپ (دندان دارای آپکس بسته است).'
  } else if (warnings.length > 0) {
    summaryFa = `اندیکاسیون باززنده‌سازی پالپ با رعایت ${warnings.length} هشدار بیولوژیک سلول‌های بنیادی و منع تغییر رنگ تاج.`
  } else {
    summaryFa =
      'پروتکل باززنده‌سازی پالپ و سلول‌های بنیادی پاپیلای آپیکال (SCAP) منطبق بر آخرین گایدلاین AAE 2021 تایید شد.'
  }

  return {
    isRegenerativeEndoIndicated: isIndicated,
    firstVisitDisinfectionProtocolFa: visit1,
    secondVisitRevascularizationProtocolFa: visit2,
    biologicalSafetyWarningsFa: warnings,
    expectedOutcomesTimelineFa: outcomes,
    summaryFa,
  }
}
