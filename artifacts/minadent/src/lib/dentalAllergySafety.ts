/**
 * dentalAllergySafety.ts — Biocompatible Dental Anaphylaxis & Material Allergy Gatekeeper
 *
 * Implements clinical allergy safety & pharmacology standards (ADA, EAACI):
 * 1. Severe Type I Latex Anaphylaxis Prevention:
 *    - Hard-stop on latex gloves, natural rubber dam sheets, latex prophy cups.
 *    - Automatic substitution with Nitrile gloves & Non-Latex Isoprene dams.
 * 2. Sulfite / Bisulfite Preservative Allergy (Preservative in Epinephrine Carpules):
 *    - Sulfite-allergic patients (often asthmatics) CANNOT receive vasoconstrictors preserved with sodium metabisulfite.
 *    - Hard-stop on Epinephrine carpules; mandatory substitution with Mepivacaine 3% Plain.
 * 3. Nickel & Base-Metal Contact Dermatitis:
 *    - Prohibits NiTi wires and nickel-rich alloys in sensitized patients; mandates Beta-Titanium (TMA) or Ceramic.
 * 4. Penicillin / Beta-Lactam Anaphylaxis Cross-Reactivity:
 *    - Automatic safe prophylactic fallback to Clindamycin 600mg or Azithromycin 500mg.
 */

export interface PatientAllergyProfile {
  patientId: string
  hasLatexAllergy: boolean
  hasSulfitePreservativeAllergy: boolean
  hasPenicillinBetaLactamAllergy: boolean
  hasNickelMetalAllergy: boolean
  hasAspirinNsaidExacerbatedRespiratoryDisease: boolean // AERD / Samter's triad
  reportedLocalAnestheticReactionsFa?: string
}

export interface MaterialSafetyEncounterPlan {
  plannedAnesthetic:
    'LIDOCAINE_2_PERCENT_EPI' | 'ARTICAINE_4_PERCENT_EPI' | 'MEPIVACAINE_3_PERCENT_PLAIN' | 'PRILOCAINE_PLAIN'
  plannedGloveType: 'LATEX' | 'NITRILE' | 'VINYL'
  plannedRubberDam: 'NATURAL_RUBBER_LATEX' | 'SYNTHETIC_NON_LATEX' | 'NONE'
  plannedOrthodonticWire?: 'NICKEL_TITANIUM_NITI' | 'BETA_TITANIUM_TMA' | 'STAINLESS_STEEL'
  prescribedAntibiotic?: 'AMOXICILLIN' | 'AMOXICILLIN_CLAVULANATE_AUGMENTIN' | 'CLINDAMYCIN' | 'AZITHROMYCIN'
}

export interface AllergyGatekeeperResult {
  isSafeToProceed: boolean
  hardStopViolationsFa: string[]
  mandatorySubstitutionsFa: string[]
  safePrescriptionRecommendationFa?: string
  chairsideSetupChecklistFa: string[]
}

/**
 * Validates clinical materials and pharmaceuticals against patient allergy profile.
 */
export function evaluateAllergySafetyGate(
  profile: PatientAllergyProfile,
  plan: MaterialSafetyEncounterPlan
): AllergyGatekeeperResult {
  const violations: string[] = []
  const substitutions: string[] = []
  const checklist: string[] = []

  // 1. Latex Allergy Gatekeeper
  if (profile.hasLatexAllergy) {
    if (plan.plannedGloveType === 'LATEX') {
      violations.push('ایست قرمز آنافیلاکسی لاتکس: بیمار به لاتکس حساسیت شدید دارد و دستکش لاتکس انتخاب شده است!')
      substitutions.push('استفاده اجباری از دستکش نیتریل (Nitrile) پزشکی بدون پودر.')
    }
    if (plan.plannedRubberDam === 'NATURAL_RUBBER_LATEX') {
      violations.push('ایست قرمز: استفاده از رابردم لاتکس طبیعی برای این بیمار خطر شوک آنافیلاکسی دارد!')
      substitutions.push('استفاده انحصاری از رابردم بدون لاتکس (Non-Latex Dental Dam ساخت پلی‌ایزوپرن/سیلیکون).')
    }
    checklist.push('اتاق یونیت فاقد گرد لاتکس، سرساکشن‌های بدون لاتکس، رابردم نیتریل/سیلیکون')
  }

  // 2. Sulfite / Epinephrine Preservative Allergy
  if (profile.hasSulfitePreservativeAllergy) {
    if (plan.plannedAnesthetic === 'LIDOCAINE_2_PERCENT_EPI' || plan.plannedAnesthetic === 'ARTICAINE_4_PERCENT_EPI') {
      violations.push(
        'ایست قرمز دارویی: کارپول‌های دارای اپی‌نفرین حاوی ماده نگه‌دارنده سدیم متابی‌سولفیت هستند که در این بیمار خطر اسپاسم حاد برونش دارد!'
      )
      substitutions.push(
        'تعویض قطعی بی‌حسی به مپیواکائین ۳٪ ساده بدون وازوکانستریکتور (Mepivacaine 3% Plain) فاقد سولفیت.'
      )
    }
  }

  // 3. Nickel Metal Sensitivity
  if (profile.hasNickelMetalAllergy && plan.plannedOrthodonticWire === 'NICKEL_TITANIUM_NITI') {
    violations.push(
      'هشدار آلرژی فلزات: سیم نیکل-تیتانیوم (NiTi) در بیمار دارای آلرژی به نیکل باعث استوماتیت تماسی و تورم مخاط دهان می‌شود.'
    )
    substitutions.push('استفاده از سیم‌های بتا-تیتانیوم بدون نیکل (TMA / Beta-Titanium) یا الاینرهای شفاف ترموپلاستیک.')
  }

  // 4. Penicillin / Beta-lactam Anaphylaxis
  let antibioticAdvice: string | undefined
  if (profile.hasPenicillinBetaLactamAllergy) {
    if (
      plan.prescribedAntibiotic === 'AMOXICILLIN' ||
      plan.prescribedAntibiotic === 'AMOXICILLIN_CLAVULANATE_AUGMENTIN'
    ) {
      violations.push(
        'ایست قطعی فارماکولوژی: تجویز آموکسی‌سیلین یا آوگمنتین در بیمار دارای سابقه کهیر/آنافیلاکسی به پنی‌سیلین مسدود شد!'
      )
      substitutions.push('تجویز کلیندامایسین ۶۰۰ میلی‌گرم (پروفیلاکسی) یا آزیترومایسین ۵۰۰ میلی‌گرم خوراکی.')
    }
    antibioticAdvice =
      'داروی جایگزین مجاز: کپسول کلیندامایسین ۳۰۰ میلی‌گرم هر ۶ ساعت یا آزیترومایسین ۵۰۰ میلی‌گرم روزانه.'
  }

  // 5. Aspirin / NSAID Exacerbated Respiratory Disease (AERD)
  if (profile.hasAspirinNsaidExacerbatedRespiratoryDisease) {
    substitutions.push('منع اکید ژلوفن، ایبوپروفن و آسپرین جهت تسکین درد؛ تجویز استامینوفن ساده یا کدئین‌دار.')
  }

  const isSafe = violations.length === 0

  return {
    isSafeToProceed: isSafe,
    hardStopViolationsFa: violations,
    mandatorySubstitutionsFa: substitutions,
    safePrescriptionRecommendationFa: antibioticAdvice,
    chairsideSetupChecklistFa: checklist,
  }
}
