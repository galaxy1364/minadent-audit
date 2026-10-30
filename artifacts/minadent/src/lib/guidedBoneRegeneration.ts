/**
 * guidedBoneRegeneration.ts — Regenerative Periodontal & Bone Grafting Membrane Resorption Engine
 *
 * Implements Buser & Sculean Guided Bone Regeneration (GBR) & GTR protocols:
 * 1. PASS Principles Verification:
 *    - P: Primary closure without tension (periosteal releasing incision).
 *    - A: Angiogenesis (cortical bone decortication holes).
 *    - S: Space maintenance (tenting screws / titanium-reinforced membrane).
 *    - S: Stability of initial blood clot (membrane fixation tacks/pins).
 * 2. Defect Morphology & Biomaterial Matcher:
 *    - 3-Wall Intrabony: High self-contained osteogenic capacity (Collagen + 50:50 Autograft/Xenograft).
 *    - 1-Wall or Vertical Ridge: Severe non-contained defect (Titanium-reinforced dPTFE + Tenting screws, 6-9 months).
 *    - Furcation Class II: Enamel Matrix Derivative (Emdogain) or Collagen GTR.
 * 3. Membrane Resorption Dynamics & Suture Selection:
 *    - Native Collagen (4-8 weeks), Cross-linked Collagen (12-16 weeks), Non-resorbable dPTFE (removal at re-entry).
 *    - Tension-free monofilament sutures (PTFE 4-0 / 5-0) with horizontal mattress.
 */

export type BoneDefectMorphology =
  | 'INTRABONY_3_WALL'
  | 'INTRABONY_2_WALL'
  | 'INTRABONY_1_WALL'
  | 'FURCATION_CLASS_II'
  | 'HORIZONTAL_RIDGE_AUGMENTATION'
  | 'VERTICAL_RIDGE_AUGMENTATION'

export interface GbrSurgicalPlanInput {
  patientId: string
  toothOrImplantSiteFdi: number // e.g. 11, 21, 36, 46
  defectMorphology: BoneDefectMorphology
  defectDepthMm: number
  defectWidthMm: number
  isCorticalDecorticationPlanned: boolean // Angiogenesis holes
  isTensionFreePeriostealReleasePlanned: boolean // Primary closure
  isMembraneTackFixationPlanned: boolean // Stability
  isSpaceMaintenanceSecured: boolean // Tenting screws or rigid barrier
  plannedSutureMaterial: 'PTFE_MONOFILAMENT' | 'POLYPROPYLENE_MONOFILAMENT' | 'SILK_BRAIDED' | 'VICRYL_BRAIDED'
  patientIsHeavySmoker: boolean // > 10 cig/day
}

export interface GbrProtocolReport {
  isPassPrincipleCompliant: boolean
  recommendedGraftMatrixFa: string
  recommendedMembraneTypeFa: string
  membraneStabilizationFa: string
  softTissueClosureGuidanceFa: string
  healingPeriodMonths: number
  gbrWarningsFa: string[]
  surgicalChecklistFa: string[]
  summaryFa: string
}

/**
 * Evaluates bone defect morphology, checks Buser PASS principles, and formulates GBR biomaterial protocols.
 */
export function evaluateGuidedBoneRegeneration(input: GbrSurgicalPlanInput): GbrProtocolReport {
  const warnings: string[] = []
  const checklist: string[] = []

  // 1. PASS Principles Compliance Check
  if (!input.isTensionFreePeriostealReleasePlanned) {
    warnings.push(
      'نقض اصل P در PASS: بدون برش آزادسازی پریوست (Periosteal Releasing Incision)، لبه‌های فلپ تحت کشش قرار گرفته و خطر بازشدن بخیه‌ها (Wound Dehiscence) و اکسپوز غشا بالای ۸۰ درصد است.'
    )
  }

  if (!input.isCorticalDecorticationPlanned) {
    warnings.push(
      'نقض اصل A در PASS: سوراخ کردن کورتکس استخوان (Decortication) جهت رهایش سلول‌های بنیادی مزانشیمی و خونریزی رگ‌زایی الزامی است.'
    )
  }

  if (!input.isSpaceMaintenanceSecured) {
    warnings.push(
      'نقض اصل اول S در PASS: عدم تعبیه پیچ چادر ساز (Tenting Screw) یا غشای تقویت‌شده با فریم تیتانیومی موجب خوابیدن غشا و شکست بازسازی حجم استخوان می‌شود.'
    )
  }

  if (!input.isMembraneTackFixationPlanned) {
    warnings.push(
      'نقض اصل دوم S در PASS: عدم فیکس کردن غشا با پین‌های تیتانیومی (Tacks/Pins) باعث لغزش و ناپایداری لخته خون اولیه می‌شود.'
    )
  }

  // 2. Suture Material Selection
  if (input.plannedSutureMaterial === 'SILK_BRAIDED' || input.plannedSutureMaterial === 'VICRYL_BRAIDED') {
    warnings.push(
      'نخ‌های بخیه بافته‌شده (Silk/Vicryl) به دلیل پدیده فتیله‌ای (Wicking Effect) باکتری‌ها را از محیط آلوده دهان به زیر غشا هدایت می‌کنند. استفاده انحصاری از مونوفیلامنت غیرقابل جذب (PTFE 4-0 یا 5-0) الزامی است.'
    )
  }

  if (input.patientIsHeavySmoker) {
    warnings.push(
      'بیمار مصرف‌کننده سنگین دخانیات است: نیکوتین عروق ریز فلپ را منقبض کرده و خطر اکسپوز زودرس غشا و عفونت گرافت را به شدت بالا می‌برد.'
    )
  }

  // 3. Defect-Specific Biomaterial Matching
  let graftMatrixFa = ''
  let membraneTypeFa = ''
  let stabilizationFa = ''
  let healingMonths = 6

  switch (input.defectMorphology) {
    case 'INTRABONY_3_WALL':
      graftMatrixFa =
        'ترکیب ۵۰:۵۰ اتوگرافت کورتیکوکنسلوس خردشده (استخوان اتولوگ طلا) با زنوگرافت آهسته‌جذب گاو (Bio-Oss) با گرانول ۰.۲۵ تا ۱ میلی‌متر.'
      membraneTypeFa = 'غشای کلاژن طبیعی جذبی خوک/گاو (Native Collagen Membrane - Bio-Gide) با زمان جذب ۴ تا ۸ هفته.'
      stabilizationFa = 'غشا با دو عدد پین تیتانیومی در دیواره باکال و لینگوال فیکس شود.'
      healingMonths = 4
      break

    case 'INTRABONY_2_WALL':
    case 'INTRABONY_1_WALL':
      graftMatrixFa = 'اتوگرافت متراکم به همراه زنوگرافت ماتریکس استخوانی و پلاسمای غنی از فیبرین (PRF/Sticky Bone).'
      membraneTypeFa =
        'غشای کلاژن متقاطع مقاوم (Cross-Linked Collagen - Ossix Plus) با مقاومت در برابر کلاژناز بزاق تا ۱۶ هفته.'
      stabilizationFa = 'فیکساسیون محکم با ۳ عدد پین تیتانیومی مینی و پیچ تنتینگ ۱.۵ میلی‌متری.'
      healingMonths = 6
      break

    case 'FURCATION_CLASS_II':
      graftMatrixFa =
        'پروتئین ماتریکس مینا (Emdogain - EMD) بر روی ریشه عاری از سموم اسمیر و باکتری با آماده‌سازی اسید اتیلن دی‌آمین تترااستیک (EDTA 24%).'
      membraneTypeFa = 'غشای کلاژنی مقطعی یا انحصاراً EMD طبق پروتکل اسکولین جهت بازسازی سمان و الیاف پریودنتال شارپی.'
      stabilizationFa = 'بخیه فیگور-۸ معکوس جهت نگهداری پاپیلا روی فورکیشن.'
      healingMonths = 6
      break

    case 'HORIZONTAL_RIDGE_AUGMENTATION':
      graftMatrixFa =
        'مخلوط ۶۰:۴۰ اتوگرافت موضعی استخوان با زنوگرافت هیدروکسی‌آپاتیت گاو (Bio-Oss) جهت حفظ کانتور طولانی‌مدت.'
      membraneTypeFa = 'غشای کلاژن جذبی دولایه با پوشش کامل حداقل ۳ میلی‌متر فراتر از لبه‌های نقص استخوانی.'
      stabilizationFa = 'حداقل ۴ عدد تک تیتانیومی در لبه‌های فوقانی و تحتانی.'
      healingMonths = 6
      break

    case 'VERTICAL_RIDGE_AUGMENTATION':
      graftMatrixFa = 'اتوگرافت بلوک یا براده استخوانی (حداقل ۵۰٪) با ذرات زنوگرافت استخوانی متراکم و فاکتورهای رشد.'
      membraneTypeFa =
        'غشای غیرقابل جذب فشرده dPTFE تقویت‌شده با فریم تیتانیومی (Titanium-Reinforced Cytoplast) یا مش تیتانیومی سه بعدی.'
      stabilizationFa = 'پیچ‌های تنتینگ عمودی (۳ تا ۵ میلی‌متر) و پین‌های کورتیکال دوطرفه.'
      healingMonths = 9
      break
  }

  const isPassCompliant = warnings.length === 0

  checklist.push('شستشوی سطح ریشه و پاکسازی کامل بافت گرانولاسیون تا مشاهده استخوان کورتیکال براق.')
  checklist.push('ایجاد سوراخ‌های کورتیکوتومی با دریل ۰.۸mm گرد جهت تحریک فیبرینوژن و عروق زایی مغز استخوان.')
  checklist.push('بخیه افقی ماتریکس بدون کشش در ارتفاع ۴mm بالای خط بخیه ساده جهت خنثی کردن کشش عضلانی.')

  let summaryFa = `ارزیابی پروتکل بازسازی هدایت‌شده استخوان (GBR) در نقص ${input.defectMorphology}: `
  if (isPassCompliant) {
    summaryFa += `طرح جراحی بر اساس اصول طلایی PASS منطبق و تایید است (مدت هیلینگ استخوانی: ${healingMonths} ماه).`
  } else {
    summaryFa += `طرح دارای ${warnings.length} خطای تکنیکی است که خطر اکسپوز غشا و عفونت گرافت را تشدید می‌کند.`
  }

  return {
    isPassPrincipleCompliant: isPassCompliant,
    recommendedGraftMatrixFa: graftMatrixFa,
    recommendedMembraneTypeFa: membraneTypeFa,
    membraneStabilizationFa: stabilizationFa,
    softTissueClosureGuidanceFa:
      'برش پریوست در عمق فلپ باکال، بخیه افقی ماتریکس با نخ مونوفیلامنت PTFE و عدم وجود کشش حین گره زدن.',
    healingPeriodMonths: healingMonths,
    gbrWarningsFa: warnings,
    surgicalChecklistFa: checklist,
    summaryFa,
  }
}
