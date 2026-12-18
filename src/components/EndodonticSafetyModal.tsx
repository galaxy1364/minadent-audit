import { useState, useMemo } from 'react'
import {
  evaluateEndodonticIrrigationSafety,
  type IrrigantType,
  type NeedleTipDesign,
  type EndodonticIrrigationInput,
  type IrrigationSafetyReport,
} from '../lib/endodonticIrrigationSafetyEngine'
import { Modal, Button, showToast } from './ui'
import { ShieldAlert, ShieldCheck, AlertTriangle, Droplets, Copy, ChevronDown, ChevronUp, Zap } from 'lucide-react'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { parseLocalizedNumber } from '../lib/persianDate'

interface EndodonticSafetyModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  initialToothFdi?: number
  initialWorkingLengthMm?: number
  onApplyProtocol?: (report: IrrigationSafetyReport) => void
}

export function EndodonticSafetyModal({
  open,
  onClose,
  patientName = 'بیمار',
  initialToothFdi = 16,
  initialWorkingLengthMm = 21.5,
  onApplyProtocol,
}: EndodonticSafetyModalProps) {
  const [toothFdi, setToothFdi] = useState(initialToothFdi)
  const [workingLengthMm, setWorkingLengthMm] = useState(initialWorkingLengthMm)
  const [needleInsertionDepthMm, setNeedleInsertionDepthMm] = useState(19.5)
  const [needleTipDesign, setNeedleTipDesign] = useState<NeedleTipDesign>('SIDE_VENTED_SAFETY')
  const [isNeedleBinding, setIsNeedleBinding] = useState(false)
  const [primaryIrrigant, setPrimaryIrrigant] = useState<IrrigantType>('SODIUM_HYPOCHLORITE_5_PERCENT')
  const [secondaryIrrigant, setSecondaryIrrigant] = useState<IrrigantType>('EDTA_17_PERCENT')
  const [isIntermediateSalineFlush, setIsIntermediateSalineFlush] = useState(true)
  const [isPuiPlanned, setIsPuiPlanned] = useState(true)
  const [isApicalForamenOpen, setIsApicalForamenOpen] = useState(false)
  const [showRescueProtocol, setShowRescueProtocol] = useState(false)

  const input: EndodonticIrrigationInput = useMemo(
    () => ({
      patientId: 'active-patient',
      toothFdi,
      workingLengthMm: Number(workingLengthMm) || 21.0,
      needleInsertionDepthMm: Number(needleInsertionDepthMm) || 19.0,
      needleTipDesign,
      isNeedleBindingOrWedgedInCanal: isNeedleBinding,
      primaryIrrigant,
      secondaryIrrigant,
      isIntermediateSalineFlushPlanned: isIntermediateSalineFlush,
      isPassiveUltrasonicActivationPlanned: isPuiPlanned,
      isApicalForamenOpenOrResorbed: isApicalForamenOpen,
    }),
    [
      toothFdi,
      workingLengthMm,
      needleInsertionDepthMm,
      needleTipDesign,
      isNeedleBinding,
      primaryIrrigant,
      secondaryIrrigant,
      isIntermediateSalineFlush,
      isPuiPlanned,
      isApicalForamenOpen,
    ]
  )

  const report: IrrigationSafetyReport = useMemo(() => evaluateEndodonticIrrigationSafety(input), [input])

  const copyToChart = () => {
    h.tap()
    chimes.playSuccess()
    const text = [
      `چک‌لیست ایمنی شستشوی روت‌کانال — ${patientName} (دندان FDI: ${toothFdi})`,
      `طول کارکرد (WL): ${workingLengthMm}mm | عمق ورود سوزن: ${needleInsertionDepthMm}mm | حاشیه ایمنی آپکس: ${report.apicalSafetyBufferMm}mm`,
      `نوع سرسوزن: ${needleTipDesign} | گیر مکانیکی سوزن: ${isNeedleBinding ? 'دارد (خطرناک)' : 'ندارد (آزاد)'}`,
      `محلول‌های شستشو: ${primaryIrrigant} + ${secondaryIrrigant} (شستشوی میانی با سالین: ${isIntermediateSalineFlush ? 'بله' : 'خیر'})`,
      `اکتیویشن اولتراسونیک (PUI): ${isPuiPlanned ? 'فعال (۳ سیکل ۲۰ ثانیه)' : 'دستی'}`,
      `وضعیت نهایی پروتکل: ${report.isIrrigationProtocolSafe ? 'تایید ایمنی کامل' : 'هشدار ایست ایمنی'}`,
      report.criticalSafetyHardStopsFa.length > 0 ? `موارد منع: ${report.criticalSafetyHardStopsFa.join(' — ')}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    navigator.clipboard?.writeText(text)
    showToast('success', 'پروتکل ایمنی روت‌کانال با موفقیت در کلیپ‌بورد کپی شد')
    if (onApplyProtocol) {
      onApplyProtocol(report)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="ایمنی شستشوی روت‌کانال و پیشگیری از حوادث هیپوکلریت">
      <div className="space-y-5 py-1 text-slate-800 dark:text-slate-100 text-xs sm:text-sm">
        {/* Banner Alert based on Safety Status */}
        {report.isIrrigationProtocolSafe ? (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
            <ShieldCheck size={22} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-emerald-800 dark:text-emerald-200 text-sm">
                پروتکل شستشو تایید شد (ایمن)
              </span>
              <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">{report.summaryFa}</p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-error-50 dark:bg-error-950/40 border border-error-200 dark:border-error-800 flex items-start gap-3">
            <ShieldAlert size={22} className="text-error-600 dark:text-error-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-error-800 dark:text-error-200 text-sm">
                ایست بحرانی ایمنی هیدرولیک و شیمیایی روت‌کانال
              </span>
              <ul className="text-xs text-error-700 dark:text-error-300 space-y-1 list-disc list-inside leading-relaxed">
                {report.criticalSafetyHardStopsFa.map((stop, idx) => (
                  <li key={idx}>{stop}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Toxic PCA Warning */}
        {report.isToxicPcaPrecipitateRisk && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center gap-2.5">
            <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-xs text-amber-800 dark:text-amber-200 font-bold">
              خطر تولید رسوب سمی و سرطان‌زای پاراکلروآنیلین (PCA)! شستشوی میانی پرحجم با نرمال سالین بین NaOCl و
              کلرهگزیدین الزامی است.
            </span>
          </div>
        )}

        {/* Clinical Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              شماره دندان (FDI)
            </label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={toothFdi}
              onChange={(e) => setToothFdi(parseLocalizedNumber(e.target.value, 11))}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold"
            />
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              طول کارکرد ریشه (Working Length - mm)
            </label>
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={workingLengthMm}
              onChange={(e) => setWorkingLengthMm(parseLocalizedNumber(e.target.value))}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold"
            />
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              عمق ورود سرسوزن شستشو (Needle Depth - mm)
            </label>
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={needleInsertionDepthMm}
              onChange={(e) => setNeedleInsertionDepthMm(parseLocalizedNumber(e.target.value))}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold"
            />
            <span className="text-3xs text-slate-500 mt-1 block">
              فاصله تا آپکس: {report.apicalSafetyBufferMm}mm (حداقل مجاز: ۱.۵ تا ۲.۰ میلی‌متر)
            </span>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              طراحی تیپ سرسوزن شستشو
            </label>
            <select
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={needleTipDesign}
              onChange={(e) => setNeedleTipDesign(e.target.value as NeedleTipDesign)}
            >
              <option value="SIDE_VENTED_SAFETY">سوزن ایمن روزنه جانبی یک‌طرفه (Side-Vented)</option>
              <option value="DOUBLE_SIDE_VENTED_SAFETY">سوزن ایمن روزنه جانبی دوطرفه (Double Side-Vented)</option>
              <option value="OPEN_ENDED_FLAT">سوزن انتهای باز تخت (Open-Ended Flat - پرخطر)</option>
              <option value="OPEN_ENDED_BEVELED">سوزن انتهای باز زاویه‌دار (Beveled - پرخطر)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              محلول شستشوی اولیه
            </label>
            <select
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={primaryIrrigant}
              onChange={(e) => setPrimaryIrrigant(e.target.value as IrrigantType)}
            >
              <option value="SODIUM_HYPOCHLORITE_5_PERCENT">هیپوکلریت سدیم ۵.۲۵٪ (NaOCl)</option>
              <option value="SODIUM_HYPOCHLORITE_2_5_PERCENT">هیپوکلریت سدیم ۲.۵٪ (NaOCl)</option>
              <option value="CHLORHEXIDINE_2_PERCENT">کلرهگزیدین ۲٪ (CHX)</option>
              <option value="EDTA_17_PERCENT">اسید ادتا ۱۷٪ (EDTA)</option>
              <option value="STERILE_SALINE">سرم نمکی استریل (Saline)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              محلول شستشوی ثانویه / نهایی
            </label>
            <select
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={secondaryIrrigant}
              onChange={(e) => setSecondaryIrrigant(e.target.value as IrrigantType)}
            >
              <option value="EDTA_17_PERCENT">اسید ادتا ۱۷٪ (EDTA - حذف لایه اسمیر)</option>
              <option value="SODIUM_HYPOCHLORITE_5_PERCENT">هیپوکلریت سدیم ۵.۲۵٪ (NaOCl)</option>
              <option value="CHLORHEXIDINE_2_PERCENT">کلرهگزیدین ۲٪ (CHX)</option>
              <option value="STERILE_SALINE">سرم نمکی استریل (Saline)</option>
            </select>
          </div>
        </div>

        {/* Clinical Safety Toggles */}
        <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <label className="flex items-center justify-between cursor-pointer py-1">
            <span className="font-medium text-xs">شستشوی میانی حجیم با نرمال سالین / آب مقطر</span>
            <input
              type="checkbox"
              checked={isIntermediateSalineFlush}
              onChange={(e) => setIsIntermediateSalineFlush(e.target.checked)}
              className="toggle-checkbox w-4 h-4 rounded text-primary-600"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer py-1 border-t border-slate-200/50 dark:border-slate-800">
            <span className="font-medium text-xs">اکتیویشن اولتراسونیک غیرفعال (PUI - Passive Ultrasonic)</span>
            <input
              type="checkbox"
              checked={isPuiPlanned}
              onChange={(e) => setIsPuiPlanned(e.target.checked)}
              className="toggle-checkbox w-4 h-4 rounded text-primary-600"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer py-1 border-t border-slate-200/50 dark:border-slate-800">
            <span className="font-medium text-xs text-error-700 dark:text-error-400">
              قفل شدن و گیر مکانیکی سوزن در کانال (Needle Binding Hazard)
            </span>
            <input
              type="checkbox"
              checked={isNeedleBinding}
              onChange={(e) => setIsNeedleBinding(e.target.checked)}
              className="toggle-checkbox w-4 h-4 rounded text-error-600"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer py-1 border-t border-slate-200/50 dark:border-slate-800">
            <span className="font-medium text-xs text-amber-700 dark:text-amber-400">
              آپکس باز، دندان نابالغ یا تحلیل شدید آپیکال
            </span>
            <input
              type="checkbox"
              checked={isApicalForamenOpen}
              onChange={(e) => setIsApicalForamenOpen(e.target.checked)}
              className="toggle-checkbox w-4 h-4 rounded text-amber-600"
            />
          </label>
        </div>

        {/* Clinical Guidelines Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-2xs">
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40">
            <span className="font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1 mb-1">
              <Droplets size={14} /> پروتکل لایه اسمیر (EDTA ۱۷٪)
            </span>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {report.smearLayerDebridementGuidanceFa}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40">
            <span className="font-bold text-purple-800 dark:text-purple-300 flex items-center gap-1 mb-1">
              <Zap size={14} /> پروتکل اکتیویشن (PUI)
            </span>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{report.activationProtocolFa}</p>
          </div>
        </div>

        {/* Hypochlorite Accident Emergency Protocol Accordion */}
        {report.hypochloriteAccidentEmergencyProtocolFa && (
          <div className="rounded-2xl border border-error-200 dark:border-error-800 overflow-hidden bg-error-50/50 dark:bg-error-950/20">
            <button
              type="button"
              onClick={() => setShowRescueProtocol(!showRescueProtocol)}
              className="w-full p-3.5 flex items-center justify-between text-right text-xs font-bold text-error-800 dark:text-error-300 hover:bg-error-100/50 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle size={16} /> پروتکل اورژانس نجات در حادثه خروج هیپوکلریت (NaOCl Accident Rescue)
              </span>
              {showRescueProtocol ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showRescueProtocol && (
              <div className="p-3.5 border-t border-error-200 dark:border-error-800/60 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 space-y-2">
                {report.hypochloriteAccidentEmergencyProtocolFa.map((step, idx) => (
                  <p key={idx} className={idx === 0 ? 'font-bold text-error-700 dark:text-error-400' : 'pr-2'}>
                    {step}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal Action Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            بستن
          </Button>

          <Button variant="primary" onClick={copyToChart} className="flex items-center gap-1.5">
            <Copy size={16} /> کپی پروتکل به پرونده روت‌کانال
          </Button>
        </div>
      </div>
    </Modal>
  )
}
