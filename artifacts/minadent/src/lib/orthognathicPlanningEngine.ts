/**
 * orthognathicPlanningEngine.ts — Orthognathic Surgical Planning & Jaw Biomechanics Engine
 *
 * Implements Epker & Wolford Orthognathic Surgical Principles:
 * 1. Maxillary LeFort I Osteotomy:
 *    - Superior Impaction (mm): For Vertical Maxillary Excess (VME) and anterior open-bite closure.
 *    - Advancement (mm): For Class III midface deficiency.
 *    - Segmentalization (2-piece/3-piece): For transverse expansion (> 5mm requires SARPE instead).
 *    - Vascular preservation of descending palatine neurovascular bundle.
 * 2. Mandibular Bilateral Sagittal Split Osteotomy (BSSO - Obwegeser/Epker):
 *    - Advancement (mm): For Class II mandibular retrognathia.
 *    - Setback (mm): For Class III prognathism.
 *    - Inferior Alveolar Nerve (IAN) neurosensory preservation in distal fragment.
 *    - Advancement > 10 mm requires rigid internal fixation (RIF) with bicortical screws to prevent relapse.
 * 3. Genioplasty (Osseous Chin Repositioning):
 *    - Advancement, vertical reduction, or asymmetrical correction.
 * 4. Soft-to-Hard Tissue Prediction Ratios (Holdaway/Epker Ratios):
 *    - Subnasale / Upper Lip: 0.6x of maxillary bone advancement.
 *    - Alar Base widening: ~0.25x of maxillary advancement (Alar cinch suture indicated).
 *    - Lower Lip: 0.75x of mandibular bone movement.
 *    - Soft tissue Pogonion (Chin): 0.9x to 1.0x of osseous genioplasty movement.
 */

export interface OrthognathicPlanInput {
  patientId: string
  skeletalClassification: 'CLASS_II_RETROGNATHIC' | 'CLASS_III_PROGNATHIC' | 'ASYMMETRY_CROSSBITE'
  maxillaryLeFortAdvancementMm: number // Positive = Advancement
  maxillaryLeFortImpactionMm: number // Positive = Superior impaction
  mandibularBssoAdvancementMm: number // Positive = Advancement, Negative = Setback
  mandibularAsymmetryCorrectionMm: number // Left/Right yaw shift
  genioplastyAdvancementMm: number
  genioplastyVerticalReductionMm: number
  transverseExpansionRequiredMm: number // > 5.0mm indicates SARPE
  patientAgeYears: number
  hasPreExistingIanSensoryDeficit: boolean
}

export interface OrthognathicSurgicalReport {
  isPlanSurgicallyFeasible: boolean
  surgicalProceduresFa: string[]
  softTissueAestheticPredictionsFa: string[]
  neurovascularPrecautionsFa: string[]
  relapseRiskTier: 'LOW' | 'MODERATE' | 'HIGH_RELAPSE_RISK'
  fixationGuidanceFa: string
  surgicalSafetyWarningsFa: string[]
  clinicalSummaryFa: string
}

/**
 * Calculates cephalometric jaw movements, predicts soft tissue profile changes, and monitors IAN safety.
 */
export function evaluateOrthognathicPlan(input: OrthognathicPlanInput): OrthognathicSurgicalReport {
  const procedures: string[] = []
  const predictions: string[] = []
  const neurovascular: string[] = []
  const warnings: string[] = []

  // 1. Maxillary LeFort I Planning
  if (input.maxillaryLeFortAdvancementMm > 0 || input.maxillaryLeFortImpactionMm > 0) {
    let desc = `استئوتومی لوفورت یک ماگزیلا (LeFort I Osteotomy): `
    if (input.maxillaryLeFortAdvancementMm > 0)
      desc += `جلوآوردن (Advancement) به میزان ${input.maxillaryLeFortAdvancementMm}mm `
    if (input.maxillaryLeFortImpactionMm > 0)
      desc += `بالابردن عمودی (Impaction) به میزان ${input.maxillaryLeFortImpactionMm}mm `
    procedures.push(desc.trim())

    // Soft tissue prediction for upper lip & alar base
    const upperLipMove = (input.maxillaryLeFortAdvancementMm * 0.6).toFixed(1)
    predictions.push(
      `برجستگی لب بالا (Upper Lip Projection): پیش‌بینی جابجایی قدامی ${upperLipMove} میلی‌متر (ضریب ۰.۶ نسبت به استخوان).`
    )

    if (input.maxillaryLeFortAdvancementMm >= 3.0) {
      predictions.push(
        'اتساع پره‌های بینی (Alar Base Widening): الزام به بخیه محکم پایه بینی (Alar Cinch Suture) جهت ممانعت از پهن شدن ناخواسته پره‌ها.'
      )
    }

    neurovascular.push(
      'حفظ عروق پالاتین نزولی (Descending Palatine Artery) حین دیس‌جانکشن پتریگوماگزیلاری جهت خونرسانی فلپ پالاتال.'
    )
  }

  // Transverse Gatekeeper (SARPE vs Segmental)
  if (input.transverseExpansionRequiredMm > 5.0) {
    warnings.push(
      `نیاز به گسترش عرضی ماگزیلا به میزان ${input.transverseExpansionRequiredMm}mm (بیش از ۵ میلی‌متر): استئوتومی چندقطعه‌ای در این وسعت ریسک نکروز عروقی دارد؛ جراحی دو مرحله‌ای گسترش کام با کمک جراحی (SARPE) یا MARPE به شدت الزامی است.`
    )
  } else if (input.transverseExpansionRequiredMm > 2.0) {
    procedures.push(
      `استئوتومی چندقطعه‌ای ماگزیلا (Segmental LeFort I 3-piece): جهت تعریض عرضی بین‌کانینی به میزان ${input.transverseExpansionRequiredMm}mm.`
    )
  }

  // 2. Mandibular BSSO Planning
  const bssoAbs = Math.abs(input.mandibularBssoAdvancementMm)
  let relapseRisk: 'LOW' | 'MODERATE' | 'HIGH_RELAPSE_RISK' = 'LOW'

  if (input.mandibularBssoAdvancementMm > 0) {
    procedures.push(
      `استئوتومی باهوش ساجیتال دوجانبه مندیبل (BSSO Advancement): جلوآوردن فک پایین به میزان ${input.mandibularBssoAdvancementMm}mm.`
    )
    const lowerLipMove = (input.mandibularBssoAdvancementMm * 0.75).toFixed(1)
    predictions.push(
      `حرکت لب پایین به جلو: پیش‌بینی پیشروی ${lowerLipMove} میلی‌متر (ضریب ۰.۷۵ نسبت به استخوان مندیبل).`
    )

    if (input.mandibularBssoAdvancementMm > 8.0) {
      relapseRisk = 'HIGH_RELAPSE_RISK'
      warnings.push(
        `جلوآوردن شدید فک پایین بیش از ۸ میلی‌متر (${input.mandibularBssoAdvancementMm}mm): تنش بالای عضله پتریگوئید داخلی و بافت‌های کپسولار؛ ریسک شدید عود اسکلتی (Skeletal Relapse).`
      )
    } else if (input.mandibularBssoAdvancementMm > 5.0) {
      relapseRisk = 'MODERATE'
    }
  } else if (input.mandibularBssoAdvancementMm < 0) {
    procedures.push(
      `استئوتومی ساجیتال مندیبل به عقب (BSSO Setback): عقب‌نشینی فک پایین به میزان ${bssoAbs}mm جهت درمان ناهنجاری کلاس سه اسکلتی.`
    )
    predictions.push(`کاهش برجستگی لب پایین: عقب‌نشینی به میزان ${(bssoAbs * 0.7).toFixed(1)} میلی‌متر.`)
  }

  // IAN Precautions
  neurovascular.push(
    'آزادسازی و حفاظت میکروسرجیکال عصب آلوئولار تحتانی (IAN) در سگمنت دیستال مندیبل حین اسپلیت ساجیتال استخوان.'
  )
  if (input.hasPreExistingIanSensoryDeficit) {
    warnings.push(
      'سابقه اختلال حسی قبلی در عصب فک پایین: الزام به ثبت رضایت‌نامه قانونی کتبی فوق تخصصی و مانیتورینگ نوروفیزیولوژیک حین جراحی.'
    )
  }

  // 3. Genioplasty Planning
  if (input.genioplastyAdvancementMm > 0 || input.genioplastyVerticalReductionMm > 0) {
    procedures.push(
      `جنیوپلاستی استئوتومی چانه: پیشروی به جلو به میزان ${input.genioplastyAdvancementMm}mm${input.genioplastyVerticalReductionMm > 0 ? ` و کاهش عمودی ${input.genioplastyVerticalReductionMm}mm` : ''}.`
    )
    const chinMove = (input.genioplastyAdvancementMm * 0.9).toFixed(1)
    predictions.push(
      `برجستگی بافت نرم چانه (Soft Tissue Pogonion): پیشروی تقریبی ${chinMove} میلی‌متر (ضریب ۰.۹ تا ۱.۰ تطابق بافت نرم با استخوان).`
    )
  }

  // 4. Rigid Internal Fixation (RIF) Guidance
  let fixationGuidance = ''
  if (relapseRisk === 'HIGH_RELAPSE_RISK') {
    fixationGuidance =
      'فیکساسیون ریجید مستحکم دوگانه (Bicortical Positional Screws + Miniplates): استفاده از ۳ عدد پیچ موقعیت‌دهنده بیکورتیکال ۲.۰ میلی‌متری در هر طرف به همراه مینی‌پلیت ارتوگناتیک جهت خنثی‌سازی تنش عضلانی عودکننده.'
  } else {
    fixationGuidance =
      'مینی‌پلیت‌های تیتانیومی آناتومیک مونوکورتیکال ۱.۵ و ۲.۰ میلی‌متری با پیچ‌های خودقلاویز (Champy Technique).'
  }

  const isFeasible = warnings.filter((w) => w.includes('SARPE')).length === 0

  const summaryFa = `طرح درمان ارتوگناتیک: ${procedures.join(' + ')}. سطح ریسک بازگشت اسکلتی: ${relapseRisk === 'HIGH_RELAPSE_RISK' ? 'بالا (الزام RIF محکم)' : 'پایین/متوسط'}. تطابق کامل بافت نرم پیش‌بینی شد.`

  return {
    isPlanSurgicallyFeasible: isFeasible,
    surgicalProceduresFa: procedures,
    softTissueAestheticPredictionsFa: predictions,
    neurovascularPrecautionsFa: neurovascular,
    relapseRiskTier: relapseRisk,
    fixationGuidanceFa: fixationGuidance,
    surgicalSafetyWarningsFa: warnings,
    clinicalSummaryFa: summaryFa,
  }
}
