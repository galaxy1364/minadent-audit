import React, { useState, useMemo } from 'react'
import {
  evaluateAllOnFourBiomechanics,
  type ArchType,
  type ImplantProtocol,
  type BoneDensityType,
  type OpposingDentitionType,
  type ImplantFixtureSite,
  type AllOnFourCasePlan,
  type AllOnFourBiomechanicalAssessment,
} from '../lib/allOnFourBiomechanics'
import { Modal, Button, Badge, showToast } from './ui'
import { ShieldCheck, ShieldAlert, Copy } from 'lucide-react'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { toPersianDigits, parseLocalizedNumber } from '../lib/persianDate'

interface AllOnFourBiomechanicsModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  initialArch?: ArchType
  initialProtocol?: ImplantProtocol
  onApplyPlan?: (assessment: AllOnFourBiomechanicalAssessment) => void
}

export function AllOnFourBiomechanicsModal({
  open,
  onClose,
  patientName = 'بیمار',
  initialArch = 'MANDIBLE',
  initialProtocol = 'ALL_ON_FOUR',
  onApplyPlan,
}: AllOnFourBiomechanicsModalProps) {
  const [arch, setArch] = useState<ArchType>(initialArch)
  const [protocol, setProtocol] = useState<ImplantProtocol>(initialProtocol)
  const [boneDensity, setBoneDensity] = useState<BoneDensityType>('D2')
  const [opposingDentition, setOpposingDentition] = useState<OpposingDentitionType>('COMPLETE_DENTURE')
  const [patientHasBruxism, setPatientHasBruxism] = useState(false)
  const [plannedCantileverMm, setPlannedCantileverMm] = useState(12.0)

  // Default fixtures for 4 implants (anterior straight, posterior tilted)
  const [implants, setImplants] = useState<ImplantFixtureSite[]>([
    {
      id: 'imp-1',
      fdiPosition: 32,
      tiltAngleDegrees: 0,
      insertionTorqueNcm: 45,
      isqStability: 75,
      apCoordinateMm: 5.0,
      lateralCoordinateMm: -10,
    },
    {
      id: 'imp-2',
      fdiPosition: 42,
      tiltAngleDegrees: 0,
      insertionTorqueNcm: 45,
      isqStability: 74,
      apCoordinateMm: 5.0,
      lateralCoordinateMm: 10,
    },
    {
      id: 'imp-3',
      fdiPosition: 35,
      tiltAngleDegrees: 30,
      insertionTorqueNcm: 50,
      isqStability: 78,
      apCoordinateMm: 15.0,
      lateralCoordinateMm: -20,
    },
    {
      id: 'imp-4',
      fdiPosition: 45,
      tiltAngleDegrees: 30,
      insertionTorqueNcm: 50,
      isqStability: 76,
      apCoordinateMm: 15.0,
      lateralCoordinateMm: 20,
    },
  ])

  const plan: AllOnFourCasePlan = useMemo(
    () => ({
      patientId: 'active-patient',
      arch,
      protocol,
      boneDensity,
      implants,
      plannedDistalCantileverMm: Number(plannedCantileverMm) || 0,
      patientHasParafunctionBruxism: patientHasBruxism,
      opposingDentition,
    }),
    [arch, protocol, boneDensity, implants, plannedCantileverMm, patientHasBruxism, opposingDentition]
  )

  const assessment: AllOnFourBiomechanicalAssessment = useMemo(() => evaluateAllOnFourBiomechanics(plan), [plan])

  const handleUpdateImplant = (index: number, field: keyof ImplantFixtureSite, value: any) => {
    setImplants((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
  }

  const copyPlanToChart = () => {
    h.tap()
    chimes.playSuccess()
    const text = [
      `طرح درمان و تحلیل بیومکانیک بازسازی کامل فک (${protocol === 'ALL_ON_FOUR' ? 'All-on-4' : 'All-on-6'}) — ${patientName}`,
      `فک درمان: ${arch === 'MANDIBLE' ? 'فک پایین (Mandible)' : 'فک بالا (Maxilla)'} | تراکم استخوان: ${boneDensity} | دندان‌های مقابل: ${opposingDentition}`,
      `اسپرد قدامی-خلفی (A-P Spread): ${assessment.apSpreadMm}mm | کانتلیور دیستال مجاز: حداکثر ${assessment.maxPermissibleCantileverMm}mm (طراحی شده: ${plannedCantileverMm}mm)`,
      `وضعیت کانتلیور: ${assessment.cantileverStatus === 'SAFE' ? 'ایمن و استاندارد' : assessment.cantileverStatus === 'BORDERLINE' ? 'مرزی' : 'اضافه‌بار بحرانی'}`,
      `امکان بارگذاری فوری (Immediate Loading): ${assessment.immediateLoadingFeasible ? 'بله (واجد شرایط)' : 'خیر (تاخیری)'}`,
      `گشتاور تجمعی: ${assessment.totalCumulativeTorqueNcm} N.cm | میانگین ISQ پایداری: ${assessment.averageIsq}`,
      `زوایای آباتمنت مولتی‌یونیت (MUA): ${assessment.muaRecommendations.map((m) => `دندان ${m.fdiPosition}: زاویه ${m.recommendedMuaAngleDegrees}°`).join(' | ')}`,
      assessment.clinicalAlertsFa.length > 0 ? `هشدارهای بیومکانیک: ${assessment.clinicalAlertsFa.join(' — ')}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    navigator.clipboard?.writeText(text)
    showToast('success', 'طرح بیومکانیک ایمپلنت با موفقیت در کلیپ‌بورد کپی شد')
    if (onApplyPlan) {
      onApplyPlan(assessment)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="آنالیزور بیومکانیک بازسازی کامل فک (All-on-4 / All-on-6 Biomechanics)">
      <div className="space-y-5 py-1 text-slate-800 dark:text-slate-100 text-xs sm:text-sm">
        {/* Biomechanical Soundness Banner */}
        {assessment.isBiomechanicallySound ? (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
            <ShieldCheck size={22} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-emerald-800 dark:text-emerald-200 text-sm">
                  طرح درمان از نظر بیومکانیک تایید شد
                </span>
                <Badge color="success">ایمن (Safe)</Badge>
                {assessment.immediateLoadingFeasible && <Badge color="primary">واجد شرایط بارگذاری فوری</Badge>}
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">{assessment.summaryFa}</p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-error-50 dark:bg-error-950/40 border border-error-200 dark:border-error-800 flex items-start gap-3">
            <ShieldAlert size={22} className="text-error-600 dark:text-error-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-error-800 dark:text-error-200 text-sm">
                هشدار بیومکانیک و اضافه‌بار کانتلیور
              </span>
              <ul className="text-xs text-error-700 dark:text-error-300 space-y-1 list-disc list-inside leading-relaxed">
                {assessment.clinicalAlertsFa.map((alert, idx) => (
                  <li key={idx}>{alert}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Global Case Configuration */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">فک تحت درمان</label>
            <select
              className="w-full px-3 py-2.5 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={arch}
              onChange={(e) => {
                const nextArch = e.target.value as ArchType
                setArch(nextArch)
                if (nextArch === 'MAXILLA') {
                  setImplants([
                    {
                      id: 'imp-1',
                      fdiPosition: 12,
                      tiltAngleDegrees: 0,
                      insertionTorqueNcm: 40,
                      isqStability: 70,
                      apCoordinateMm: 4.0,
                      lateralCoordinateMm: -10,
                    },
                    {
                      id: 'imp-2',
                      fdiPosition: 22,
                      tiltAngleDegrees: 0,
                      insertionTorqueNcm: 40,
                      isqStability: 70,
                      apCoordinateMm: 4.0,
                      lateralCoordinateMm: 10,
                    },
                    {
                      id: 'imp-3',
                      fdiPosition: 15,
                      tiltAngleDegrees: 30,
                      insertionTorqueNcm: 45,
                      isqStability: 72,
                      apCoordinateMm: 14.0,
                      lateralCoordinateMm: -20,
                    },
                    {
                      id: 'imp-4',
                      fdiPosition: 25,
                      tiltAngleDegrees: 30,
                      insertionTorqueNcm: 45,
                      isqStability: 72,
                      apCoordinateMm: 14.0,
                      lateralCoordinateMm: 20,
                    },
                  ])
                  setPlannedCantileverMm(8.0)
                } else {
                  setImplants([
                    {
                      id: 'imp-1',
                      fdiPosition: 32,
                      tiltAngleDegrees: 0,
                      insertionTorqueNcm: 45,
                      isqStability: 75,
                      apCoordinateMm: 5.0,
                      lateralCoordinateMm: -10,
                    },
                    {
                      id: 'imp-2',
                      fdiPosition: 42,
                      tiltAngleDegrees: 0,
                      insertionTorqueNcm: 45,
                      isqStability: 74,
                      apCoordinateMm: 5.0,
                      lateralCoordinateMm: 10,
                    },
                    {
                      id: 'imp-3',
                      fdiPosition: 35,
                      tiltAngleDegrees: 30,
                      insertionTorqueNcm: 50,
                      isqStability: 78,
                      apCoordinateMm: 15.0,
                      lateralCoordinateMm: -20,
                    },
                    {
                      id: 'imp-4',
                      fdiPosition: 45,
                      tiltAngleDegrees: 30,
                      insertionTorqueNcm: 50,
                      isqStability: 76,
                      apCoordinateMm: 15.0,
                      lateralCoordinateMm: 20,
                    },
                  ])
                  setPlannedCantileverMm(12.0)
                }
              }}
            >
              <option value="MANDIBLE">فک پایین (Mandible)</option>
              <option value="MAXILLA">فک بالا (Maxilla)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">پروتکل بازسازی</label>
            <select
              className="w-full px-3 py-2.5 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={protocol}
              onChange={(e) => setProtocol(e.target.value as ImplantProtocol)}
            >
              <option value="ALL_ON_FOUR">پروتکل All-on-4 (۴ فیکسچر)</option>
              <option value="ALL_ON_SIX">پروتکل All-on-6 (۶ فیکسچر)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              تراکم استخوان (Misch)
            </label>
            <select
              className="w-full px-3 py-2.5 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={boneDensity}
              onChange={(e) => setBoneDensity(e.target.value as BoneDensityType)}
            >
              <option value="D1">تراکم D1 (استخوان کورتیکال متراکم)</option>
              <option value="D2">تراکم D2 (کورتیکال ضخیم با ترابکولار)</option>
              <option value="D3">تراکم D3 (کورتیکال نازک با ترابکولار متخلخل)</option>
              <option value="D4">تراکم D4 (استخوان بسیار نرم اسفنجی)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              دندان‌های قوس مقابل
            </label>
            <select
              className="w-full px-3 py-2.5 border rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              value={opposingDentition}
              onChange={(e) => setOpposingDentition(e.target.value as OpposingDentitionType)}
            >
              <option value="COMPLETE_DENTURE">پروتز کامل متحرک (دست دندان)</option>
              <option value="NATURAL_DENTITION">دندان‌های طبیعی (نیروی جونده بالا)</option>
              <option value="IMPLANT_PROSTHESIS">پروتز متکی بر ایمپلنت</option>
            </select>
          </div>
        </div>

        {/* Biomechanical Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-2xl bg-primary-50/60 dark:bg-primary-950/30 border border-primary-200/60 dark:border-primary-900/40">
            <span className="text-3xs text-primary-700 dark:text-primary-300 block font-medium">
              اسپرد قدامی-خلفی (A-P Spread)
            </span>
            <span className="text-lg font-black text-primary-900 dark:text-primary-100">
              {toPersianDigits(assessment.apSpreadMm)} mm
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/40">
            <span className="text-3xs text-indigo-700 dark:text-indigo-300 block font-medium">
              حداکثر کانتلیور مجاز
            </span>
            <span className="text-lg font-black text-indigo-900 dark:text-indigo-100">
              {toPersianDigits(assessment.maxPermissibleCantileverMm)} mm
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40">
            <span className="text-3xs text-amber-700 dark:text-amber-300 block font-medium">گشتاور تجمعی فیکسچرها</span>
            <span className="text-lg font-black text-amber-900 dark:text-amber-100">
              {toPersianDigits(assessment.totalCumulativeTorqueNcm)} N.cm
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40">
            <span className="text-3xs text-emerald-700 dark:text-emerald-300 block font-medium">
              میانگین ISQ پایداری اولیه
            </span>
            <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">
              {toPersianDigits(assessment.averageIsq)}
            </span>
          </div>
        </div>

        {/* Cantilever Distance Slider and Bruxism Checkbox */}
        <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <label className="font-bold text-xs text-slate-700 dark:text-slate-300">
              میزان کانتلیور دیستال طراحی‌شده (Distal Cantilever)
            </label>
            <span className="text-sm font-black text-slate-900 dark:text-slate-100">
              {toPersianDigits(plannedCantileverMm)} میلی‌متر
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={22}
            step={0.5}
            value={plannedCantileverMm}
            onChange={(e) => setPlannedCantileverMm(Number(e.target.value))}
            className="w-full accent-primary-600 cursor-pointer"
          />

          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={patientHasBruxism}
                onChange={(e) => setPatientHasBruxism(e.target.checked)}
                className="w-4 h-4 rounded text-error-600"
              />
              بیمار دارای پارافانکشن، دندان‌قروچه شدید یا کلنچینگ است (کاهش طول کانتلیور)
            </label>

            <Badge
              color={
                assessment.cantileverStatus === 'SAFE'
                  ? 'success'
                  : assessment.cantileverStatus === 'BORDERLINE'
                    ? 'warning'
                    : 'error'
              }
            >
              {assessment.cantileverStatus === 'SAFE'
                ? 'کانتلیور ایمن'
                : assessment.cantileverStatus === 'BORDERLINE'
                  ? 'کانتلیور در مرز هشدار'
                  : 'اضافه‌بار بحرانی کانتلیور'}
            </Badge>
          </div>
        </div>

        {/* Fixtures Table & MUA Recommendations */}
        <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <span className="font-bold text-xs block mb-2 text-slate-700 dark:text-slate-300">
            جدول فیکسچرها و زوایای پیشنهادی آباتمنت مولتی‌یونیت (MUA)
          </span>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-2xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                  <th className="py-2 px-1">سایت (FDI)</th>
                  <th className="py-2 px-1">زاویه شیب (°)</th>
                  <th className="py-2 px-1">تورک ورود (N.cm)</th>
                  <th className="py-2 px-1">ISQ</th>
                  <th className="py-2 px-1">موقعیت AP (mm)</th>
                  <th className="py-2 px-1">زاویه MUA انتخابی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {implants.map((imp, idx) => {
                  const rec = assessment.muaRecommendations.find((m) => m.fdiPosition === imp.fdiPosition)
                  return (
                    <tr key={imp.id}>
                      <td className="py-2 px-1 font-bold text-slate-900 dark:text-slate-100">
                        دندان {toPersianDigits(imp.fdiPosition)}
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-center text-2xs"
                          value={imp.tiltAngleDegrees}
                          onChange={(e) => handleUpdateImplant(idx, 'tiltAngleDegrees', parseLocalizedNumber(e.target.value))}
                        />
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-center text-2xs"
                          value={imp.insertionTorqueNcm}
                          onChange={(e) => handleUpdateImplant(idx, 'insertionTorqueNcm', parseLocalizedNumber(e.target.value))}
                        />
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-center text-2xs"
                          value={imp.isqStability}
                          onChange={(e) => handleUpdateImplant(idx, 'isqStability', parseLocalizedNumber(e.target.value))}
                        />
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-center text-2xs"
                          value={imp.apCoordinateMm}
                          onChange={(e) => handleUpdateImplant(idx, 'apCoordinateMm', parseLocalizedNumber(e.target.value))}
                        />
                      </td>
                      <td className="py-2 px-1 font-bold text-primary-700 dark:text-primary-300">
                        {rec ? `${toPersianDigits(rec.recommendedMuaAngleDegrees)}° MUA` : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            بستن
          </Button>

          <Button variant="primary" onClick={copyPlanToChart} className="flex items-center gap-1.5">
            <Copy size={16} /> کپی طرح درمان به پرونده جراحی
          </Button>
        </div>
      </div>
    </Modal>
  )
}
