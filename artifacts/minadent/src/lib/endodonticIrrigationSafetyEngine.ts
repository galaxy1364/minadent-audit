/**
 * endodonticIrrigationSafetyEngine.ts — Endodontic Ultrasonic Irrigation & Hypochlorite Safety Engine
 *
 * Implements AAE (American Association of Endodontists) & ESE Irrigation Guidelines:
 * 1. Chemical Irrigation Protocols:
 *    - Sodium Hypochlorite (NaOCl 2.5% - 5.25%): Organic dissolution & antimicrobial action.
 *    - EDTA 17%: Chelating agent for inorganic smear layer removal (optimal exposure: 1 minute).
 *    - Saline / Sterile Water flush: Intermediate wash between incompatible irrigants.
 * 2. Toxic Interaction Gatekeeper (PCA Precipitation):
 *    - Contact between NaOCl and Chlorhexidine (CHX) produces Parachloroaniline (PCA):
 *      an orange-brown cytotoxic, carcinogenic precipitate that clogs dentinal tubules.
 * 3. Needle Delivery & Hydraulic Safety Gatekeeper:
 *    - Needle Type: Side-vented / double-side vented needle is required.
 *    - Open-ended needle wedged in apical canal is an absolute hard-stop hazard for apical extrusion.
 *    - Depth of Needle: Must remain 1.5 - 2.0 mm short of Working Length (WL).
 * 4. Activation Regimen:
 *    - Passive Ultrasonic Irrigation (PUI): 3 x 20-second cycles producing acoustic microstreaming and cavitation.
 * 5. Hypochlorite Accident Emergency Protocol:
 *    - Immediate rescue protocol for accidental apical extrusion of NaOCl.
 */

export type IrrigantType =
  | 'SODIUM_HYPOCHLORITE_5_PERCENT'
  | 'SODIUM_HYPOCHLORITE_2_5_PERCENT'
  | 'EDTA_17_PERCENT'
  | 'CHLORHEXIDINE_2_PERCENT'
  | 'STERILE_SALINE'

export type NeedleTipDesign =
  'SIDE_VENTED_SAFETY' | 'DOUBLE_SIDE_VENTED_SAFETY' | 'OPEN_ENDED_FLAT' | 'OPEN_ENDED_BEVELED'

export interface EndodonticIrrigationInput {
  patientId: string
  toothFdi: number // e.g. 16, 21, 36, 46
  workingLengthMm: number // e.g. 21.5 mm
  needleInsertionDepthMm: number // Depth needle enters canal
  needleTipDesign: NeedleTipDesign
  isNeedleBindingOrWedgedInCanal: boolean // True = Hydraulic pressure hazard!
  primaryIrrigant: IrrigantType
  secondaryIrrigant: IrrigantType
  isIntermediateSalineFlushPlanned: boolean
  isPassiveUltrasonicActivationPlanned: boolean
  isApicalForamenOpenOrResorbed: boolean // Immature root or severe apical resorption
}

export interface IrrigationSafetyReport {
  isIrrigationProtocolSafe: boolean
  apicalSafetyBufferMm: number
  needleSafetyStatus: 'SAFE_SIDE_VENTED' | 'WARNING_OPEN_ENDED' | 'CRITICAL_EXTRUSION_HAZARD'
  isToxicPcaPrecipitateRisk: boolean
  smearLayerDebridementGuidanceFa: string
  activationProtocolFa: string
  criticalSafetyHardStopsFa: string[]
  hypochloriteAccidentEmergencyProtocolFa?: string[]
  summaryFa: string
}

/**
 * Validates endodontic irrigation chemistry, delivery needle depth, and PCA toxic precipitate prevention.
 */
export function evaluateEndodonticIrrigationSafety(input: EndodonticIrrigationInput): IrrigationSafetyReport {
  const hardStops: string[] = []

  // 1. Working Length & Needle Safety Distance
  const apicalBuffer = input.workingLengthMm - input.needleInsertionDepthMm

  let needleSafety: 'SAFE_SIDE_VENTED' | 'WARNING_OPEN_ENDED' | 'CRITICAL_EXTRUSION_HAZARD' = 'SAFE_SIDE_VENTED'

  if (apicalBuffer < 1.0) {
    needleSafety = 'CRITICAL_EXTRUSION_HAZARD'
    hardStops.push(
      `نفوذ بیش از حد سوزن شستشو به آپکس (فاصله تا طول کارکرد تنها ${apicalBuffer.toFixed(1)} میلی‌متر): سوزن باید حداقل ۱.۵ تا ۲.۰ میلی‌متر عقب‌تر از طول کارکرد (WL) قرار گیرد تا از تزریق هیپوکلریت به بافت پری‌آپیکال جلوگیری شود.`
    )
  }

  if (input.isNeedleBindingOrWedgedInCanal) {
    needleSafety = 'CRITICAL_EXTRUSION_HAZARD'
    hardStops.push(
      'گیر کردن و قفل شدن سوزن در کانال ریشه (Needle Binding): ایجاد فشار بسته هیدرولیکی فاجعه‌بار که محلول را مستقیماً از سوراخ آپیکال به استخوان فک شلیک می‌کند. سوزن باید در کانال آزادانه حرکت کند (Passive).'
    )
  }

  if (input.needleTipDesign === 'OPEN_ENDED_FLAT' || input.needleTipDesign === 'OPEN_ENDED_BEVELED') {
    if (input.isApicalForamenOpenOrResorbed || apicalBuffer < 2.0) {
      needleSafety = 'CRITICAL_EXTRUSION_HAZARD'
      hardStops.push(
        'استفاده از سرسوزن با انتهای باز (Open-ended) در مجاورت آپکس: فشار جریان رو به جلو ریسک حادثه هیپوکلریت را به شدت بالا می‌برد. الزام استفاده انحصاری از سوزن‌های ایمن دارای روزنه جانبی (Side-vented safety needle).'
      )
    } else {
      needleSafety = 'WARNING_OPEN_ENDED'
    }
  }

  // 2. Toxic PCA (Parachloroaniline) Reaction Check
  const usesNaOCl =
    input.primaryIrrigant.includes('SODIUM_HYPOCHLORITE') || input.secondaryIrrigant.includes('SODIUM_HYPOCHLORITE')
  const usesChx =
    input.primaryIrrigant === 'CHLORHEXIDINE_2_PERCENT' || input.secondaryIrrigant === 'CHLORHEXIDINE_2_PERCENT'

  const pcaRisk = usesNaOCl && usesChx && !input.isIntermediateSalineFlushPlanned
  if (pcaRisk) {
    hardStops.push(
      'ایست مسمومیت و رنگ‌پذیری عاج: ترکیب مستقیم هیپوکلریت سدیم و کلرهگزیدین ۲٪ رسوب قهوه‌ای-نارنجی پاراکلروآنیلین (PCA) تولید می‌کند که سیتوتوکسیک و جهش‌زا بوده و توبول‌های عاجی را مسدود می‌سازد. شستشوی میانی حجیم با نرمال سالین یا آب مقطر الزامی است.'
    )
  }

  // 3. Smear Layer Protocol (EDTA 17%)
  const smearLayerGuidance =
    'پروتکل حذف لایه اسمیر (Smear Layer Removal): کاربرد EDTA ۱۷٪ به مدت دقیق ۱ دقیقه در کانال به همراه اکتیویشن ملایم جهت کلاته کردن بخش معدنی لایه اسمیر و باز کردن توبول‌های عاجی؛ پرهیز از ماندگاری بیش از ۲ دقیقه EDTA به دلیل خطر اروژن عاج بین‌توبولی.'

  // 4. Ultrasonic Activation Protocol
  const activationProtocol = input.isPassiveUltrasonicActivationPlanned
    ? 'پروتکل فعال‌سازی اولتراسونیک غیرفعال (PUI): ۳ سیکل ۲۰ ثانیه‌ای با تیپ غیربرنده (سیم صاف یا پلی‌آمید) در حضور هیپوکلریت سدیم تازه جهت ایجاد جریان‌های میکروآکوستیک و کاویتاسیون موثر در از بین بردن بیوفیلم انتروکوکوس فکالیس و کانال‌های فرعی.'
    : 'توصیه به ارتقا از روش دستی سنتی به اکتیویشن اولتراسونیک (PUI) یا امواج صوتی (EndoActivator) جهت افزایش نفوذ هیپوکلریت به ایستموس‌ها و دلتاهای آپیکال.'

  // 5. Hypochlorite Accident Rescue Protocol
  let accidentProtocol: string[] | undefined = undefined
  if (needleSafety === 'CRITICAL_EXTRUSION_HAZARD') {
    accidentProtocol = [
      'اقدامات فوری در حادثه خروج هیپوکلریت (NaOCl Accident Management):',
      '۱. آرام‌سازی فوری بیمار و قطع بی درنگ شستشو.',
      '۲. شستشوی پرحجم داخل کانال با سرم نمکی خنک (Cold Saline) جهت رقیق‌سازی هیپوکلریت.',
      '۳. تزریق بی‌حسی طولانی‌اثر بدون وازوکانستریکتور (Marcaine / Bupivacaine) جهت کنترل درد شدید.',
      '۴. کمپرس سرد موضعی در ۲۴ ساعت اول (کاهش تورم) و سپس کمپرس گرم از روز دوم.',
      '۵. تجویز سیستمیک کورتیکواستروئید (دگزامتازون ۸ میلی‌گرم عضلانی یا پردنیزولون خوراکی) جهت کنترل ادم بافتی.',
      '۶. تجویز آنتی‌بیوتیک پیشگیرانه (آموکسی‌سیلین ۵۰۰ یا کلیندامایسین) جهت ممانعت از سوپرعفونت باکتریایی در بافت نکروزه.',
      '۷. مانیتورینگ روزانه بیمار و ارجاع اورژانسی بیمارستانی در صورت بروز علائم انسداد راه هوایی در تورم زیر فکی.',
    ]
  }

  const isSafe = hardStops.length === 0

  let summaryFa = ''
  if (!isSafe) {
    summaryFa = `ایست بحرانی ایمنی روت کانال: ${hardStops.join(' | ')}`
  } else {
    summaryFa = `پروتکل شستشوی روت کانال تایید شد. فاصله ایمنی سوزن تا آپکس: ${apicalBuffer.toFixed(1)}mm با تیپ محافظ جانبی. حذف لایه اسمیر با EDTA ۱۷٪ و اکتیویشن PUI در شرایط استاندارد.`
  }

  return {
    isIrrigationProtocolSafe: isSafe,
    apicalSafetyBufferMm: Number(apicalBuffer.toFixed(2)),
    needleSafetyStatus: needleSafety,
    isToxicPcaPrecipitateRisk: pcaRisk,
    smearLayerDebridementGuidanceFa: smearLayerGuidance,
    activationProtocolFa: activationProtocol,
    criticalSafetyHardStopsFa: hardStops,
    hypochloriteAccidentEmergencyProtocolFa: accidentProtocol,
    summaryFa,
  }
}
