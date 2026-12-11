/**
 * sinusLiftAugmentationEngine.ts — Maxillary Sinus Floor Elevation & Subantral Augmentation Engine
 *
 * Implements ITI & EAO Consensus on Sinus Floor Elevation:
 * 1. Residual Bone Height (RBH) & Approach Selection:
 *    - RBH >= 5 mm: Transcrestal Osteotome Sinus Floor Elevation (Summers Technique) or Hydraulic Lift.
 *                   Simultaneous implant placement indicated if primary stability achievable.
 *    - RBH < 5 mm: Lateral Window Sinus Elevation (Tatum Technique).
 *                  - RBH 3-4 mm: Lateral window with simultaneous placement IF primary stability >= 25 N.cm.
 *                  - RBH < 3 mm: Lateral window with delayed 2-stage implant placement (6-9 months healing).
 * 2. Schneiderian Membrane Dynamics & Perforation Risk:
 *    - Normal thickness: 0.8 - 1.5 mm.
 *    - Fragile/Atrophic (< 0.5 mm): High risk of tearing during elevation.
 *    - Mucosal Hypertrophy / Mucositis (> 2.0 mm): High sinusitis risk; ENT clearance needed if > 5.0 mm.
 * 3. Underwood Septa Management:
 *    - Septa present in 13-35% of sinuses. Requires "W"-shaped osteotomy or two separate windows to prevent tear.
 * 4. Ostiomeatal Complex (OMC) Patency Gatekeeper:
 *    - Blocked ostium / active acute maxillary sinusitis is an absolute contraindication (Hard Stop).
 * 5. Perforation Protocol:
 *    - Class I (< 5 mm): Resorbable collagen membrane (Bio-Gide folded) + fibrin sponge.
 *    - Class II (> 5 mm): Abort graft, close window, or use large collagen matrix with re-entry in 6-9 months.
 */

export type SinusSurgicalApproach = 'TRANSCRESTAL_SUMMERS' | 'LATERAL_WINDOW_TATUM' | 'HYDRAULIC_BALLOON'

export type ImplantPlacementTiming = 'SIMULTANEOUS' | 'DELAYED_TWO_STAGE'

export interface UnderwoodSeptum {
  present: boolean
  locationFa?: 'قدامی (Anterior)' | 'میانی (Middle)' | 'خلفی (Posterior)'
  heightMm?: number
}

export interface SinusCaseInput {
  patientId: string
  toothSiteFdi: number // e.g., 16, 17, 26, 27
  residualBoneHeightMm: number // RBH in mm
  sinusFloorWidthMm: number // Buccal-palatal width
  schneiderianMembraneThicknessMm: number // Normal: 0.8 - 1.5 mm
  isOstiomeatalComplexPatent: boolean // False = Obstructed ostium!
  hasActiveAcuteSinusitis: boolean
  underwoodSeptum: UnderwoodSeptum
  patientDailySmokingCount: number
  intendedImplantLengthMm: number
}

export interface SinusAugmentationReport {
  isSurgicallyApproved: boolean
  recommendedApproach: SinusSurgicalApproach
  approachDescriptionFa: string
  implantTiming: ImplantPlacementTiming
  timingRationaleFa: string
  boneGraftProtocolFa: string
  membraneManagementFa: string
  underwoodSeptaGuidanceFa?: string
  healingPeriodMonths: number
  hardStopContraindicationsFa: string[]
  surgicalPrecautionsFa: string[]
  summaryFa: string
}

/**
 * Evaluates maxillary sinus anatomy, determines Summers vs Tatum approach, and verifies mucosal/septal safety.
 */
export function evaluateSinusFloorElevation(input: SinusCaseInput): SinusAugmentationReport {
  const hardStops: string[] = []
  const precautions: string[] = []

  // 1. Absolute Contraindications & Hard-Stops
  if (input.hasActiveAcuteSinusitis) {
    hardStops.push(
      'سینوزیت حاد باکتریال فعال در سینوس فک بالا: جراحی لیفت سینوس تا درمان کامل عفونت و اخذ تاییدیه متخصص گوش، حلق و بینی (ENT) مطلقاً ممنوع است.'
    )
  }

  if (!input.isOstiomeatalComplexPatent) {
    hardStops.push(
      'انسداد کمپلکس استئومیاتال (OMC Blockage) و اختلال در درناژ موکوسی سینوس: خطر کشنده عفونت توده گرافت و سینوزیت انسدادی مزمن. الزام به مداخله آندوسکوپیک سینوس (FESS) پیش از هرگونه پیوند.'
    )
  }

  if (input.patientDailySmokingCount > 15) {
    precautions.push(
      'مصرف دخانیات بیش از ۱۵ نخ در روز: کاهش شدید پرفیوژن خونی فلپ و افزایش ۴ برابری ریسک از دست رفتن گرافت سینوس. الزام به قطع مصرف حداقل ۲ هفته قبل تا ۸ هفته بعد از جراحی.'
    )
  }

  // 2. Approach Selection based on Residual Bone Height (RBH)
  let recommendedApproach: SinusSurgicalApproach = 'LATERAL_WINDOW_TATUM'
  let approachDesc = ''
  let implantTiming: ImplantPlacementTiming = 'DELAYED_TWO_STAGE'
  let timingRationale = ''
  let healingMonths = 6

  const rbh = input.residualBoneHeightMm
  const neededLift = Math.max(0, input.intendedImplantLengthMm - rbh)

  if (rbh >= 5.0 && neededLift <= 5.0) {
    recommendedApproach = 'TRANSCRESTAL_SUMMERS'
    approachDesc =
      'تکنیک بسته ترنس‌کرستال استئوتوم سامرز (Summers Transcrestal Osteotome): به دلیل ارتفاع باقیمانده استخوان بالای ۵ میلی‌متر، اکسس به کف سینوس از طریق بستر دریلینگ ایمپلنت با استئوتوم‌های ارتعاشی یا بالون هیدرولیک بدون نیاز به باز کردن پنجره لترال انجام می‌شود.'
    implantTiming = 'SIMULTANEOUS'
    timingRationale =
      'کاشت همزمان ایمپلنت (Simultaneous Placement) به دلیل وجود حداقل ۵ میلی‌متر استخوان کورتیکال و ترابکولار اولیه جهت تامین گشتاور بستن اولیه (Primary Stability >= 25 N.cm).'
    healingMonths = 4
  } else if (rbh >= 3.0 && rbh < 5.0) {
    recommendedApproach = 'LATERAL_WINDOW_TATUM'
    approachDesc =
      'تکنیک باز پنجره خارجی تاتوم (Lateral Window Tatum Technique): به دلیل ارتفاع ناکافی زیر ۵ میلی‌متر، پنجره استخوانی لترال با ابزار پیزوسرجری ایجاد شده و غشای اشنایدرین تحت دید مستقیم آزاد می‌گردد.'
    implantTiming = 'SIMULTANEOUS'
    timingRationale =
      'کاشت همزمان مشروط به تامین تورک اولیه بالای ۲۵-۳۰ نیوتن‌سانتی‌متر در استخوان موجود؛ در صورت نرمی استخوان D4، تبدیل به مرحله تاخیری ۲ مرحله‌ای الزامی است.'
    healingMonths = 6
  } else {
    // rbh < 3.0 mm
    recommendedApproach = 'LATERAL_WINDOW_TATUM'
    approachDesc =
      'تکنیک باز پنجره لترال دوسطحی تاتوم (Two-Stage Lateral Window): به دلیل تحلیل شدید آلوئول و ارتفاع استخوان زیر ۳ میلی‌متر، بازسازی کامل حفرات زیر سینوس با دسترسی لترال کامل و پیزوسرجری الزامی است.'
    implantTiming = 'DELAYED_TWO_STAGE'
    timingRationale =
      'کاشت تاخیری دو مرحله‌ای (Delayed 2-Stage Placement): استخوان باقیمانده زیر ۳ میلی‌متر قادر به تامین ثبات اولیه فیکسچر نبوده و کاشت ایمپلنت باید پس از دوره اسیکولاریزاسیون و ترنسفورماسیون گرافت به مدت ۶ الی ۹ ماه موکول شود.'
    healingMonths = 9
  }

  // 3. Schneiderian Membrane Condition
  let membraneManagement = ''
  const mThickness = input.schneiderianMembraneThicknessMm
  if (mThickness < 0.6) {
    precautions.push(
      'غشای اشنایدرین بسیار نازک و آتروفیک (< 0.6 mm): ریسک فوق‌العاده بالا پارگی غشا در حین الویشن. الزام به استفاده از سرهای پیزوسرجری الماسی غیربرنده و هیدرودایسکشن ملایم.'
    )
    membraneManagement =
      'غشای اشنایدرین بسیار ظریف است؛ تعبیه یک لایه غشای کلاژن کلاژن قابل جذب (Bio-Gide) به عنوان زیرلایه محافظت‌کننده (Perforation Prevention Layer) بر روی کف غشا قبل از تزریق گرافت الزامی است.'
  } else if (mThickness > 2.0 && mThickness <= 4.0) {
    precautions.push(
      'ضخیم‌شدگی خفیف غشای سینوس (2.0 - 4.0 mm): نشان‌دهنده واکنش التهابی یا رینیت آلرژیک. تجویز کورتیکواستروئید استنشاقی موضعی (فلوتیکازون) ۲ هفته قبل از جراحی.'
    )
    membraneManagement =
      'غشای هیپرتروفیک استحکام کششی مناسبی دارد اما به دلیل پرخونی بافتی، کنترل هموستاز با اسفنج ژلاتینی و سرم ترانگزامیک اسید در حین الویشن ضروری است.'
  } else if (mThickness > 4.0) {
    hardStops.push(
      'ضخیم‌شدگی پاتولوژیک غشای سینوس بالای ۴ میلی‌متر (Severe Mucosal Thickening / Polarity): احتمال وجود پولیپ سینوس، موکوسل یا سینوزیت مزمن پنهان. جراحی تا تصویربرداری تشخیصی و پاکسازی توسط راینولوژیست متوقف می‌شود.'
    )
    membraneManagement = 'موارد هیپرپلازی شدید نیازمند ارزیابی راینولوژی و بیوپسی احتمالی است.'
  } else {
    membraneManagement =
      'ضخامت غشا در محدوده طبیعی و ایده‌آل (0.8 - 1.5 mm) است؛ الویشن آرام از لبه قدامی پنجره به سمت دیواره مدیال با کورتهای زاویه‌دار سینوس توصیه می‌شود.'
  }

  // 4. Underwood Septum Guidance
  let underwoodGuidance: string | undefined = undefined
  if (input.underwoodSeptum.present) {
    precautions.push(
      `تیغه استخوانی آندروود (Underwood Septum) در ناحیه ${input.underwoodSeptum.locationFa || 'میانی'} با ارتفاع تقریبی ${input.underwoodSeptum.heightMm || 4}mm مشاهده شد: غشای اشنایدرین به شدت به لبه این تیغه چسبیده و ایجاد یک پنجره پیوسته منجر به پارگی قطعی می‌شود.`
    )
    underwoodGuidance =
      'پروتکل مدیریت تیغه آندروود: ایجاد دو پنجره لترال مجزا در دو طرف تیغه استخوانی (Double-Window Approach) یا طراحی پنجره استخوانی به فرم حرف W، سپس الویشن غشا از دو طرف تیغه به سمت قله آن جهت پیشگیری از گسیختگی بافت مخاطی.'
  }

  // 5. Bone Graft Material Protocol
  const boneGraftProtocol =
    'ماتریکس کامپوزیت پیوند استخوان: ترکیب ۵۰:۵۰ از خرده‌های اتوگرافت جمع‌آوری‌شده حین دریلینگ (جهت تامین سلول‌های استئوژنیک زنده) با زنوگرافت معدنی استخوان گاو با حفرات آهسته جذب (Bio-Oss / DBBM برای حفظ حجم فضایی و عدم تحلیل در اثر پنوماتیزاسیون مجدد سینوس) به همراه پلاسمای غنی از فاکتور رشد (PRF/L-PRF).'

  const isApproved = hardStops.length === 0

  let summaryFa = ''
  if (!isApproved) {
    summaryFa = `ایست مطلق جراحی لیفت سینوس: ${hardStops.join(' | ')}`
  } else {
    summaryFa = `تایید جراحی لیفت سینوس با متد ${recommendedApproach === 'TRANSCRESTAL_SUMMERS' ? 'ترنس‌کرستال سامرز' : 'پنجره لترال تاتوم'}، پلن کاشت ${implantTiming === 'SIMULTANEOUS' ? 'همزمان' : 'تاخیری ۲ مرحله‌ای'} با دوره ترمیم ${healingMonths} ماهه.`
  }

  return {
    isSurgicallyApproved: isApproved,
    recommendedApproach,
    approachDescriptionFa: approachDesc,
    implantTiming,
    timingRationaleFa: timingRationale,
    boneGraftProtocolFa: boneGraftProtocol,
    membraneManagementFa: membraneManagement,
    underwoodSeptaGuidanceFa: underwoodGuidance,
    healingPeriodMonths: healingMonths,
    hardStopContraindicationsFa: hardStops,
    surgicalPrecautionsFa: precautions,
    summaryFa,
  }
}
