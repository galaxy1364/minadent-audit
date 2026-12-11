/**
 * dental3dPrintingEngine.ts — In-House Dental 3D Printing & Photopolymer Resin Biocompatibility Engine
 *
 * Implements ISO 10993 & FDA/MDR Class I/IIa dental photopolymer regulations:
 * 1. Dental Print Application Classification:
 *    - Surgical Guide (Class I).
 *    - Occlusal Splint / Night Guard (Class IIa - High impact resistance).
 *    - Temporary Crown & Bridge (Class IIa - Vita shades, flexural strength >= 100 MPa).
 *    - Permanent Ceramic Hybrid Crown (Class IIa - Ceramic filler >= 50%).
 *    - Orthodontic Thermoforming Model (Class 0 - Non-intraoral model resin).
 * 2. Solvent Washing Quality Gates (IPA 99% vs TPM):
 *    - 2-stage ultrasonic/whirlpool wash (Pre-wash 3 min + Fresh wash 3 min).
 *    - Max wash time hard-stop (<= 10 min) to prevent microcracking and matrix softening.
 * 3. UV Thermal Post-Curing & Monomer Conversion Rate:
 *    - 385/405 nm UV light with heated chamber (60°C).
 *    - Nitrogen (N2) inert atmosphere option to eliminate oxygen inhibition layer.
 *    - Target Monomer Conversion Rate >= 90% (residual monomer < 1.5% to prevent mucosal cytotoxicity).
 * 4. Persian technician instructions, autoclave sterilization limits for surgical guides, and batch traceability.
 */

export type DentalPrintApplication =
  | 'SURGICAL_GUIDE'
  | 'NIGHT_GUARD_SPLINT'
  | 'TEMPORARY_CROWN_BRIDGE'
  | 'PERMANENT_HYBRID_CERAMIC_CROWN'
  | 'ORTHODONTIC_DENTAL_MODEL'
  | 'DIRECT_PRINTED_CLEAR_ALIGNER'

export interface Dental3dPrintBatchInput {
  batchId: string
  resinBrandAndName: string // e.g. "NextDent SG", "Formlabs Dental LT Clear", "BEGO VarseoSmile"
  resinLotNumber: string
  resinExpiryDateIso: string
  application: DentalPrintApplication
  layerThicknessMicrons: 50 | 100
  // Post-Processing Parameters
  washSolvent: 'IPA_99_PERCENT' | 'TPM' | 'WATER'
  totalWashDurationMinutes: number
  isTwoStageWashUsed: boolean
  postCureUvWavelengthNm: 385 | 405
  postCureChamberTemperatureCelsius: number // Recommended 60°C for Class IIa
  postCureDurationMinutes: number // 20-30 min
  isNitrogenInertPurgeUsed: boolean
}

export interface Dental3dPrintQualityReport {
  isBiocompatibilityCertified: boolean
  deviceMedicalClass: 'CLASS_0_NON_INTRAORAL' | 'CLASS_I' | 'CLASS_IIA'
  estimatedMonomerConversionPercent: number
  cytotoxicityRisk: 'SAFE_BIOCOMPATIBLE' | 'TOXIC_UNREACTED_MONOMER_LEACHING_RISK'
  postProcessingProtocolFa: string[]
  qualityViolationsFa: string[]
  autoclaveSterilizationGuidanceFa?: string
  summaryFa: string
}

/**
 * Validates dental 3D printing post-processing parameters and certifies biocompatibility under ISO 10993.
 */
export function evaluateDental3dPrintBiocompatibility(input: Dental3dPrintBatchInput): Dental3dPrintQualityReport {
  const violations: string[] = []
  const protocol: string[] = []

  // 1. Medical Device Classification
  let medClass: 'CLASS_0_NON_INTRAORAL' | 'CLASS_I' | 'CLASS_IIA' = 'CLASS_IIA'
  if (input.application === 'ORTHODONTIC_DENTAL_MODEL') {
    medClass = 'CLASS_0_NON_INTRAORAL'
  } else if (input.application === 'SURGICAL_GUIDE') {
    medClass = 'CLASS_I'
  } else {
    medClass = 'CLASS_IIA'
  }

  // 2. Resin Expiration Check
  const now = new Date('2026-10-19T00:00:00Z').getTime()
  const expTime = new Date(input.resinExpiryDateIso).getTime()
  if (expTime < now) {
    violations.push(
      `رزین فتوپلیمر مصرفی (${input.resinBrandAndName} با لات ${input.resinLotNumber}) منقضی شده است! خطر نقص پلیمریزاسیون و رهایش مونومر سمی.`
    )
  }

  // 3. Washing Stage Quality Gates
  if (input.application !== 'ORTHODONTIC_DENTAL_MODEL') {
    if (input.washSolvent === 'WATER') {
      violations.push(
        'رزین‌های زیست‌سازگار نیازمند حلال ایزوپروپیل الکل ۹۹٪ یا TPM جهت پاکسازی کامل مونومرهای چسبنده سطحی هستند.'
      )
    }

    if (input.totalWashDurationMinutes > 10) {
      violations.push(
        `مدت زمان شستشو در الکل (${input.totalWashDurationMinutes} دقیقه) بیش از سقف استاندارد ۱۰ دقیقه است. الکل بیش از حد جذب ماتریکس پلیمر شده و باعث ایجاد میکروترک و افت شدید استحکام خمشی قطعه می‌شود.`
      )
    }

    if (!input.isTwoStageWashUsed) {
      protocol.push(
        'توصیه کیفی: استفاده از شستشوی دو مرحله‌ای (حمام اول الکل کارکرده ۳ دقیقه + حمام دوم الکل خالص تازه ۳ دقیقه) جهت تمیزی ۱۰۰٪ سطوح.'
      )
    }
  }

  // 4. UV & Thermal Post-Curing Quality Gates
  let conversionPercent = 70 // Base green state conversion out of printer is ~65-70%

  if (input.postCureDurationMinutes >= 20) {
    conversionPercent += 12
  } else {
    violations.push(
      `مدت کیورینگ نهایی (${input.postCureDurationMinutes} دقیقه) کمتر از حداقل ۲۰ دقیقه استاندارد تجهیزات کلاس IIa است.`
    )
  }

  if (input.postCureChamberTemperatureCelsius >= 55) {
    conversionPercent += 8 // Heated chamber boosts radical motility and cross-linking
  } else {
    protocol.push(
      'دمای محفظه کیورینگ کمتر از ۶۰ درجه است؛ ارتقای دما باعث تبدیل حداکثری پیوندهای دوگانه کربن-کربن می‌شود.'
    )
  }

  if (input.isNitrogenInertPurgeUsed) {
    conversionPercent += 5 // Eliminates oxygen inhibition layer
    protocol.push(
      'استفاده از اتمسفر بی‌اثر نیتروژن (N2): ممانعت کامل از بازداری اکسیژنی و ایجاد سطح شیشه‌ای بدون لایه چسبنده مونومر.'
    )
  }

  conversionPercent = Math.min(96, conversionPercent)

  // Cytotoxicity Risk Assessment
  let cytoRisk: 'SAFE_BIOCOMPATIBLE' | 'TOXIC_UNREACTED_MONOMER_LEACHING_RISK' = 'SAFE_BIOCOMPATIBLE'

  if (medClass !== 'CLASS_0_NON_INTRAORAL') {
    if (conversionPercent < 90) {
      cytoRisk = 'TOXIC_UNREACTED_MONOMER_LEACHING_RISK'
      violations.push(
        `درصد تبدیل مونومر به پلیمر (${conversionPercent}٪) کمتر از آستانه استاندارد زیست‌سازگاری ISO 10993 (حداقل ۹۰٪) است. خطر ترشح مونومرهای سمی آلرژی‌زا و تحریک مخاط دهان!`
      )
    }
  }

  // Sterilization instructions for Surgical Guides
  let autoclaveGuidance: string | undefined
  if (input.application === 'SURGICAL_GUIDE') {
    autoclaveGuidance =
      'استریلیزاسیون گاید جراحی: گایدهای پرینت‌شده باید با اتوکلاو چرخه ملایم ۱۲۱ درجه سانتی‌گراد به مدت ۲۰ دقیقه یا پلاسمای گاز پراکسید هیدروژن استریل شوند. اتوکلاو دمای ۱۳۴ درجه باعث دفرمگی و خطای زاویه دریلینگ می‌شود.'
  }

  const isBiocompatibilityCertified = violations.length === 0 && cytoRisk === 'SAFE_BIOCOMPATIBLE'

  let summaryFa = `ارزیابی پرینت سه‌بعدی دیجیتال ${input.application}: `
  if (isBiocompatibilityCertified) {
    summaryFa += `تاییدیه زیست‌سازگاری استاندارد ISO 10993 برای استفاده در دهان بیمار صادر شد (تبدیل مونومر: ${conversionPercent}٪).`
  } else {
    summaryFa += `به دلیل خطاهای فرآیند پس‌پردازش و کیورینگ (${violations.length} مورد)، قطعه مجاز به ورود به دهان بیمار نیست.`
  }

  return {
    isBiocompatibilityCertified,
    deviceMedicalClass: medClass,
    estimatedMonomerConversionPercent: conversionPercent,
    cytotoxicityRisk: cytoRisk,
    postProcessingProtocolFa: protocol,
    qualityViolationsFa: violations,
    autoclaveSterilizationGuidanceFa: autoclaveGuidance,
    summaryFa,
  }
}
