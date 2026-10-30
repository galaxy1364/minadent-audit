/**
 * dentalTraumaIadtEngine.ts — Maxillofacial Trauma & Dental Traumatology IADT Protocol Engine
 *
 * Implements International Association of Dental Traumatology (IADT 2020) guidelines:
 * 1. Traumatic Dental Injury (TDI) Classifications:
 *    - Crown fractures (Infraction, Uncomplicated, Complicated with pulp exposure).
 *    - Root fractures (Apical, Middle, Coronal third).
 *    - Luxations (Concussion, Subluxation, Extrusive, Lateral, Intrusive).
 *    - Avulsion of permanent teeth (dry time threshold, storage media, replantation).
 * 2. Splinting Type & Duration:
 *    - Flexible physiological splint (0.016" NiTi/wire + composite): 2 weeks (subluxation, extrusive, avulsion).
 *    - 4 weeks for root fracture (middle third) & lateral luxation with bone breakdown.
 *    - 4 months for root fracture in coronal third.
 * 3. Endodontic Intervention Timing & Protocol:
 *    - Mature closed apex vs immature open apex (revascularization vs apexogenesis vs MTA plug).
 *    - Calcium hydroxide / Ledermix placement at 7-14 days to prevent inflammatory root resorption.
 * 4. Systemic Antibiotics & Tetanus Prophylaxis:
 *    - Doxycycline (patients > 8 yrs) or Amoxicillin (<= 8 yrs) for avulsion.
 *    - Tetanus toxoid booster referral if last vaccination > 5 years ago.
 * 5. Comprehensive Persian clinical reporting, follow-up timeline, and patient emergency advice.
 */

export type TraumaInjuryType =
  | 'ENAMEL_INFRACTION'
  | 'UNCOMPLICATED_CROWN_FRACTURE'
  | 'COMPLICATED_CROWN_FRACTURE'
  | 'CROWN_ROOT_FRACTURE'
  | 'ROOT_FRACTURE_APICAL_THIRD'
  | 'ROOT_FRACTURE_MIDDLE_THIRD'
  | 'ROOT_FRACTURE_CORONAL_THIRD'
  | 'CONCUSSION'
  | 'SUBLUXATION'
  | 'EXTRUSIVE_LUXATION'
  | 'LATERAL_LUXATION'
  | 'INTRUSIVE_LUXATION'
  | 'AVULSION'

export type AvulsionStorageMedium =
  'HBSS_OR_VIASPAN' | 'COLD_MILK' | 'SALIVA_BUCCAL_VESTIBULE' | 'NORMAL_SALINE' | 'TAP_WATER' | 'DRY'

export type SplintType = 'FLEXIBLE_PHYSIOLOGICAL' | 'SEMIRIGID' | 'RIGID_LABIAL_ARCH' | 'NONE'

export interface DentalTraumaEncounterInput {
  patientId: string
  patientAgeYears: number
  toothFdi: number // e.g. 11, 21
  injuryType: TraumaInjuryType
  isPrimaryDentition: boolean // Baby tooth
  isApexOpen: boolean // Immature root
  pulpExposureDiameterMm?: number
  mobilityGrade: 0 | 1 | 2 | 3
  hasTetanusImmunizationWithin5Years: boolean
  // Avulsion-specific metrics
  extraOralDryTimeMinutes?: number
  storageMedium?: AvulsionStorageMedium
}

export interface TraumaTreatmentProtocolReport {
  injuryDiagnosisFa: string
  recommendedSplintType: SplintType
  splintDurationWeeks: number
  splintGuidanceFa: string
  endodonticProtocolFa: string
  systemicAntibioticPrescriptionFa?: string
  tetanusBoosterRequired: boolean
  recallFollowUpScheduleWeeks: number[]
  prognosisAndComplicationRisksFa: string[]
  patientEmergencyHomeCareFa: string[]
  summaryFa: string
}

/**
 * Evaluates dental trauma injuries and generates evidence-based IADT 2020 clinical protocols.
 */
export function evaluateDentalTraumaProtocol(input: DentalTraumaEncounterInput): TraumaTreatmentProtocolReport {
  const complicationRisks: string[] = []
  const homeCare: string[] = []
  let splintType: SplintType = 'NONE'
  let splintDurationWeeks = 0
  let splintGuidanceFa = 'بدون نیاز به اسپلینت دندانی.'
  let endoProtocolFa = 'مانیتورینگ و تست دوره‌ای حیات پالپ (تست سرما و EPT).'
  let antibioticFa: string | undefined
  const recallWeeks: number[] = [2, 4, 8, 12, 24, 52]

  // Primary Dentition Rule: Do NOT replant primary teeth
  if (input.isPrimaryDentition) {
    if (input.injuryType === 'AVULSION') {
      return {
        injuryDiagnosisFa: `اوولسیون دندان شیری شماره ${input.toothFdi}: عدم جاگذاری مجدد`,
        recommendedSplintType: 'NONE',
        splintDurationWeeks: 0,
        splintGuidanceFa:
          'دندان‌های شیری اوولس‌شده نباید به هیچ وجه ریپلنت شوند تا به جوانه دندان دائمی زیرین صدمه نزند.',
        endodonticProtocolFa: 'درمان ریشه منتفی است. بررسی رادیوگرافی جوانه دندان دائمی جانشین الزامی است.',
        tetanusBoosterRequired: !input.hasTetanusImmunizationWithin5Years,
        recallFollowUpScheduleWeeks: [1, 8, 52],
        prognosisAndComplicationRisksFa: ['خطر آسیب به مینای دندان دائمی (هیپوپلازی ترنر یا تغییر رنگ)'],
        patientEmergencyHomeCareFa: ['شستشوی ملایم دهان با کلرهگزیدین ۰.۱۲٪ و رژیم غذایی نرم'],
        summaryFa: 'صدمه ترومایی دندان شیری: ممنوعیت قطعی ریپلنت به دلیل حفظ جوانه دندان دائمی زیرین.',
      }
    }
  }

  // Evaluate by permanent injury classification
  let diagnosisFa = ''

  switch (input.injuryType) {
    case 'ENAMEL_INFRACTION':
      diagnosisFa = 'ترک‌های میکروسکوپی مینا بدون از دست رفتن نسج دندان (Enamel Infraction)'
      splintType = 'NONE'
      splintDurationWeeks = 0
      splintGuidanceFa = 'نیاز به اسپلینت ندارد. سیل کردن ترک‌ها با رزین باندینگ در صورت لزوم.'
      endoProtocolFa = 'مانیتورینگ حیات پالپ در ویزیت‌های پیگیری.'
      break

    case 'UNCOMPLICATED_CROWN_FRACTURE':
      diagnosisFa = 'شکستگی غیرپیچیده تاج شامل مینا و عاج بدون اکسپوز پالپ (Uncomplicated Crown Fracture)'
      splintType = 'NONE'
      splintDurationWeeks = 0
      endoProtocolFa =
        'پوشش فوری عاج اکسپوز شده با گلاس‌آینومر یا باندینگ عاجی و سپس ترمیم با کامپوزیت یا چسباندن قطعه شکسته.'
      break

    case 'COMPLICATED_CROWN_FRACTURE':
      diagnosisFa = 'شکستگی پیچیده تاج با اکسپوز باز پالپ (Complicated Crown Fracture)'
      splintType = 'NONE'
      splintDurationWeeks = 0
      if (input.isApexOpen) {
        endoProtocolFa =
          'پالپوتومی پارسیل (تکنیک Cvek) با بایوسرامیک MTA یا کلسیم هیدروکسید جهت حفظ حیات پالپ و ادامه ریشه‌زایی (Apexogenesis).'
      } else {
        endoProtocolFa =
          (input.pulpExposureDiameterMm || 1) < 1.5
            ? 'پالپوتومی پارسیل Cvek با MTA و سیل با گلاس‌آینومر رزینی.'
            : 'پالپکتومی کامل و درمان ریشه (Root Canal Treatment).'
      }
      break

    case 'ROOT_FRACTURE_APICAL_THIRD':
      diagnosisFa = 'شکستگی ریشه در یک‌سوم راسی/آپیکال (Apical Root Fracture)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 4
      splintGuidanceFa = 'اسپلینت انعطاف‌پذیر فیزیولوژیک به مدت ۴ هفته در صورت وجود لقی.'
      endoProtocolFa =
        'مانیتورینگ حیات پالپ. در اکثر موارد قطعه راسی زنده باقی می‌ماند. اندو فقط در صورت بروز نکروز در قطعه تاجی.'
      break

    case 'ROOT_FRACTURE_MIDDLE_THIRD':
      diagnosisFa = 'شکستگی ریشه در یک‌سوم میانی (Middle Third Root Fracture)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 4
      splintGuidanceFa = 'ریپوزیشن دقیق قطعه تاجی و اسپلینت فیزیولوژیک به مدت ۴ هفته.'
      endoProtocolFa =
        'کنترل رادیوگرافی و حیات پالپ. در صورت نکروز، درمان ریشه تا خط شکستگی قطعه تاجی با پلاگ بایوسرامیک MTA.'
      complicationRisks.push('خطر تحلیل استخوان بین قطعات و عدم اتصال کلسیفیه (تشکیل بافت گرانولاسیون بین‌قطعه‌ای)')
      break

    case 'ROOT_FRACTURE_CORONAL_THIRD':
      diagnosisFa = 'شکستگی ریشه در یک‌سوم تاجی نزدیک سالکوس لثه‌ای (Coronal Third Root Fracture)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 16 // Up to 4 months
      splintGuidanceFa =
        'اسپلینت طولانی‌مدت تا ۴ ماه یا اکستروژن ارتودنسی/جراحی قطعه ریشه باقیمانده جهت افزایش طول تاج.'
      endoProtocolFa = 'درمان ریشه قطعه ریشه باقیمانده و بازسازی با فایبرپست و روکش.'
      break

    case 'CONCUSSION':
      diagnosisFa = 'کوفتگی دندان بدون لقی یا جابجایی با تندرنس به دق (Concussion)'
      splintType = 'NONE'
      splintDurationWeeks = 0
      endoProtocolFa = 'تعدیل اکلوژن جهت حذف لودینگ و مانیتورینگ حیات به مدت حداقل ۱ سال.'
      break

    case 'SUBLUXATION':
      diagnosisFa = 'نیمه‌دررفتگی دندان با لقی بدون جابجایی مکانی و خونریزی از سالکوس (Subluxation)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 2
      splintGuidanceFa = 'اسپلینت منعطف ۲ هفته‌ای برای راحتی بیمار در جویدن.'
      endoProtocolFa = 'مانیتورینگ حیات پالپ. خطر نکروز پالپ در اپکس بسته حدود ۱۵-۲۵ درصد است.'
      break

    case 'EXTRUSIVE_LUXATION':
      diagnosisFa = 'دررفتگی اکستروزیو با بیرون‌زدگی دندان از حفره آلوئول (Extrusive Luxation)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 2
      splintGuidanceFa = 'جااندازی ملایم دندان با فشار انگشت به داخل سوکت و اسپلینت منعطف به مدت ۲ هفته.'
      endoProtocolFa = input.isApexOpen
        ? 'مانیتورینگ دقیق بازعروق‌زایی (Revascularization) در دندان آپکس باز.'
        : 'درمان ریشه پیشگیرانه در دندان با اپکس بسته، آغاز درمان با کلسیم هیدروکسید در هفته دوم.'
      complicationRisks.push('تحلیل ریشه التهابی خارجی و آنکیلوز')
      break

    case 'LATERAL_LUXATION':
      diagnosisFa = 'دررفتگی لترال با گیر کردن نوک ریشه در استخوان کورتیکال و صدای متالیک (Lateral Luxation)'
      splintType = 'FLEXIBLE_PHYSIOLOGICAL'
      splintDurationWeeks = 4 // 4 weeks due to bone fracture
      splintGuidanceFa =
        'آزادسازی تاج از حالت قفل در استخوان با فورسپس و فشار آپیکال، اسپلینت فیزیولوژیک به مدت ۴ هفته.'
      endoProtocolFa = input.isApexOpen
        ? 'پیگیری دقیق بالینی جهت بررسی بازعروق‌زایی پالپ.'
        : 'آغاز درمان ریشه در هفته دوم با پانسمان هیدروکسید کلسیم جهت جلوگیری از تحلیل التهابی.'
      complicationRisks.push('نکروز پالپ در دندان‌های بالغ بالای ۸۰ درصد است')
      break

    case 'INTRUSIVE_LUXATION':
      diagnosisFa = 'فرورفتگی شدید دندان به داخل استخوان آلوئول (Intrusive Luxation)'
      if (input.isApexOpen) {
        splintGuidanceFa = 'اجازه رویش مجدد خودبخودی (Spontaneous Re-eruption) در صورت فرورفتگی زیر ۷ میلی‌متر.'
        splintType = 'NONE'
        splintDurationWeeks = 0
        endoProtocolFa = 'مانیتورینگ دقیق؛ در صورت عدم حرکت در عرض ۴ هفته، مداخله ارتودنسی یا جراحی.'
      } else {
        splintGuidanceFa = 'اکستروژن جراحی فوری با فورسپس یا اکستروژن تدریجی ارتودنسی و اسپلینت به مدت ۴ هفته.'
        splintType = 'FLEXIBLE_PHYSIOLOGICAL'
        splintDurationWeeks = 4
        endoProtocolFa = 'آغاز درمان ریشه ظرف ۲ تا ۳ هفته اول با کلسیم هیدروکسید یا داروی ضدالتهاب تریکلوزان/لدرمیکس.'
      }
      complicationRisks.push('خطر بسیار بالای آنکیلوزیس، تحلیل جایگزینی (Replacement Resorption) و انسداد کانال')
      break

    case 'AVULSION': {
      const dryMin = input.extraOralDryTimeMinutes || 0
      const isDryOver60 = dryMin > 60

      if (isDryOver60) {
        diagnosisFa = `اوولسیون کامل دندان با زمان خشکی خارج دهانی بیش از ۶۰ دقیقه (سلول‌های PDL مرده و نکروتیک)`
        splintType = 'FLEXIBLE_PHYSIOLOGICAL'
        splintDurationWeeks = 4
        splintGuidanceFa =
          'شستشوی ریشه با سرم نرمال سالین، خارج کردن لخته سوکت، غوطه‌وری در ژل فلوراید سدیم ۲٪ یا امین‌فلوراید به مدت ۲۰ دقیقه جهت تاخیر آنکیلوز، سپس ریپلنت و اسپلینت ۴ هفته‌ای.'
        endoProtocolFa =
          'درمان ریشه می‌تواند خارج از دهان قبل از ریپلنت یا ۷ الی ۱۰ روز پس از اسپلینت داخل دهان انجام شود.'
        complicationRisks.push('بروز قطعی آنکیلوز و تحلیل جایگزینی ریشه در درازمدت')
      } else {
        diagnosisFa = `اوولسیون کامل دندان با زمان خشکی کمتر از ۶۰ دقیقه یا نگهداری در محیط مناسب (${input.storageMedium || 'محیط بیولوژیک'})`
        splintType = 'FLEXIBLE_PHYSIOLOGICAL'
        splintDurationWeeks = 2
        splintGuidanceFa =
          'شستشوی ملایم دندان با سرم سالین، جاگذاری آرام در سوکت با فشار ملایم دست، اسپلینت فیزیولوژیک سبک به مدت ۲ هفته.'
        if (input.isApexOpen) {
          endoProtocolFa =
            'غوطه‌وری دندان در محلول ماینوسایکلین یا داکسی‌سیکلین (1mg/20mL) به مدت ۵ دقیقه جهت ارتقای بازعروق‌زایی پالپ، و مانیتورینگ بدون اندوی اولیه.'
        } else {
          endoProtocolFa =
            'درمان ریشه الزامی است: آغاز درمان در روز ۷ تا ۱۰ (قبل از برداشتن اسپلینت) با پانسمان هیدروکسید کلسیم حداقل ۲ هفته.'
        }
      }

      // Antibiotic choice for Avulsion
      if (input.patientAgeYears > 8) {
        antibioticFa = 'کپسول داکسی‌سیکلین ۱۰۰ میلی‌گرم: روز اول ۲ عدد، سپس روزی یک عدد تا ۷ روز.'
      } else {
        antibioticFa = 'شربت آموکسی‌سیلین ۵۰ میلی‌گرم بر کیلوگرم روزانه منقسم در ۳ دوز به مدت ۷ روز.'
      }
      break
    }
  }

  // Tetanus Check
  const tetanusBoosterRequired = !input.hasTetanusImmunizationWithin5Years

  // Home Care Instructions
  homeCare.push('پرهیز از گاز زدن لقمه و جویدن غذاهای سخت روی دندان ترومادیده به مدت مدت درمان.')
  homeCare.push('شستشوی موضعی دهان با دهانشویه کلرهگزیدین ۰.۱۲٪ روزی ۲ بار جهت کنترل پلاک میکروبی.')
  homeCare.push('مسواک زدن ملایم با مسواک فوق نرم (Ultra Soft) در ناحیه دندان‌های آسیب‌دیده.')

  let summaryFa = `پروتکل IADT 2020 دندان شماره ${input.toothFdi}: ${diagnosisFa}. `
  summaryFa +=
    splintType !== 'NONE' ? `اسپلینت نوع ${splintType} به مدت ${splintDurationWeeks} هفته.` : 'بدون نیاز به اسپلینت.'

  return {
    injuryDiagnosisFa: diagnosisFa,
    recommendedSplintType: splintType,
    splintDurationWeeks,
    splintGuidanceFa,
    endodonticProtocolFa: endoProtocolFa,
    systemicAntibioticPrescriptionFa: antibioticFa,
    tetanusBoosterRequired,
    recallFollowUpScheduleWeeks: recallWeeks,
    prognosisAndComplicationRisksFa: complicationRisks,
    patientEmergencyHomeCareFa: homeCare,
    summaryFa,
  }
}
