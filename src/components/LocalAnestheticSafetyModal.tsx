import React, { useState, useMemo } from 'react'
import { calculateLocalAnestheticMrd, LocalAnestheticAgent, LocalAnestheticMrdReport } from '../lib/drugSafety'
import { Modal, Button, showToast } from './ui'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { ShieldAlert, HeartPulse, AlertTriangle, Copy, Scale } from 'lucide-react'

interface LocalAnestheticSafetyModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  initialWeightKg?: number
  hasCardiacRisk?: boolean
}

export function LocalAnestheticSafetyModal({
  open,
  onClose,
  patientName = 'بیمار',
  initialWeightKg = 70,
  hasCardiacRisk = false,
}: LocalAnestheticSafetyModalProps) {
  const [weightKg, setWeightKg] = useState<number>(initialWeightKg)
  const [selectedAgent, setSelectedAgent] = useState<LocalAnestheticAgent>('lidocaine_2_epi_100k')
  const [isCardiacRisk, setIsCardiacRisk] = useState<boolean>(hasCardiacRisk)

  const report = useMemo<LocalAnestheticMrdReport>(() => {
    return calculateLocalAnestheticMrd({
      agent: selectedAgent,
      patientWeightKg: weightKg,
      isCardiacRiskAsa3Or4: isCardiacRisk,
    })
  }, [selectedAgent, weightKg, isCardiacRisk])

  const handleCopy = () => {
    h.confirm()
    const text = `💉 دستور و سقف مجاز بی‌حسی موضعی (Malamed MRD Safety Guideline)
بیمار: ${patientName} | وزن: ${toPersianDigits(weightKg)} کیلوگرم | سابقه قلبی ASA III/IV: ${isCardiacRisk ? 'بله' : 'خیر'}
داروی انتخابی: ${report.agentNameFa}
--------------------------------------------------
حداکثر دوز مجاز: ${toPersianDigits(report.maxSafeDoseMg)} میلی‌گرم
محتوای هر کارپول ۱.۸ میلی‌لیتری: ${toPersianDigits(report.mgPerCartridge)} میلی‌گرم
سقف کارپول بر اساس وزن: ${toPersianDigits(report.maxCartridgesByWeight)} کارپول
سقف کارپول بر اساس اپی‌نفرین: ${report.maxCartridgesByEpinephrine < 99 ? toPersianDigits(report.maxCartridgesByEpinephrine) : 'نامحدود'} کارپول
سقف ایمن مطلق تزریق (Absolute Safe): ${toPersianDigits(report.absoluteSafeCartridges)} کارپول
${report.clinicalWarningsFa.length > 0 ? `\nهشدارها:\n• ${report.clinicalWarningsFa.join('\n• ')}` : ''}
--------------------------------------------------
سامانه هوشمند مینادنت (Minadent Clinical Safety Engine)`

    navigator.clipboard.writeText(text)
    showToast('success', 'دستور و سقف ایمن تزریق بی‌حسی در کلیپ‌بورد کپی شد')
  }

  return (
    <Modal open={open} onClose={onClose} title="محاسبه‌گر دوز حداکثر بی‌حسی موضعی (MRD) و سقف قلبی اپی‌نفرین" size="lg">
      <div className="space-y-5 text-slate-800 dark:text-slate-100 text-right" dir="rtl">
        {/* Banner */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-700 text-white shadow-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h4 className="text-sm font-bold">پروتکل فارماکولوژی بالینی مالامد (Malamed / ADA)</h4>
              <p className="text-2xs text-teal-100">
                پیشگیری قطعی از مسمومیت سیستمیک داروی بی‌حسی (LAST) و عوارض ایسکمیک قلبی برای {patientName}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-2xs font-mono">FDA / ADA CDT</span>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Agent Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              محلول بی‌حسی موضعی (کارپول ۱.۸ میلی‌لیتری):
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {[
                { id: 'lidocaine_2_epi_100k', name: 'لیدوکائین ۲٪ با اپی‌نفرین ۱:۱۰۰٬۰۰۰', badge: 'رایج‌ترین' },
                {
                  id: 'articaine_4_epi_100k',
                  name: 'آرتیکائین ۴٪ با اپی‌نفرین ۱:۱۰۰٬۰۰۰',
                  badge: 'نفوذ استخوانی بالا',
                },
                { id: 'mepivacaine_3_plain', name: 'مپیواکائین ۳٪ ساده (بدون وازوکنستریکتور)', badge: 'ایمن قلبی' },
                {
                  id: 'prilocaine_4_epi_200k',
                  name: 'پریلوکائین ۴٪ با اپی‌نفرین ۱:۲۰۰٬۰۰۰',
                  badge: 'وازوکنستریکتور کم',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSelectedAgent(item.id as LocalAnestheticAgent)
                  }}
                  className={`p-2.5 rounded-xl border text-right transition-all flex items-center justify-between text-xs ${
                    selectedAgent === item.id
                      ? 'border-teal-500 bg-teal-50/80 dark:bg-teal-950/40 text-teal-950 dark:text-teal-200 font-bold shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span>{item.name}</span>
                  <span className="text-2xs opacity-75 font-normal px-2 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800">
                    {item.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Weight & Cardiac Controls */}
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-teal-600" />
                  وزن دقیق بیمار:
                </span>
                <span className="text-sm font-extrabold text-teal-700 dark:text-teal-300 font-mono">
                  {toPersianDigits(weightKg)} kg
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={120}
                step={1}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <div className="flex justify-between text-3xs text-slate-400 font-mono">
                <span>۱۰ kg (کودک)</span>
                <span>۶۰ kg</span>
                <span>۱۲۰ kg</span>
              </div>
            </div>

            {/* Cardiac Risk Toggle */}
            <div
              onClick={() => {
                h.tap()
                setIsCardiacRisk(!isCardiacRisk)
              }}
              className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                isCardiacRisk
                  ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={isCardiacRisk}
                onChange={() => {}}
                className="mt-1 w-4 h-4 accent-rose-600 rounded cursor-pointer"
              />
              <div>
                <span className="text-xs font-bold flex items-center gap-1">
                  <HeartPulse className="w-4 h-4 text-rose-600" />
                  بیماری قلبی-عروقی شدید یا پرفشاری خون (ASA III / IV)
                </span>
                <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  فعال‌سازی سقف محافظتی قلب برای اپی‌نفرین (حداکثر دوز ۰.۰۴ میلی‌گرم = حداکثر ۲ کارپول لیدوکائین)
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Calculated Results Display */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 text-center">
            <span className="text-2xs text-slate-500 dark:text-slate-400">سقف مجاز مطلق تزریق</span>
            <p className="text-2xl font-black text-teal-700 dark:text-teal-300 font-mono mt-1">
              {toPersianDigits(report.absoluteSafeCartridges)}
            </p>
            <span className="text-3xs text-teal-600 font-medium">کارپول (۱.۸ml)</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
            <span className="text-2xs text-slate-500 dark:text-slate-400">حداکثر دوز دارو</span>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-200 font-mono mt-1">
              {toPersianDigits(report.maxSafeDoseMg)}
            </p>
            <span className="text-3xs text-slate-400 font-medium">میلی‌گرم (mg)</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
            <span className="text-2xs text-slate-500 dark:text-slate-400">محتوای داروی هر کارپول</span>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-200 font-mono mt-1">
              {toPersianDigits(report.mgPerCartridge)}
            </p>
            <span className="text-3xs text-slate-400 font-medium">میلی‌گرم (mg)</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
            <span className="text-2xs text-slate-500 dark:text-slate-400">سقف اپی‌نفرین</span>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-200 font-mono mt-1">
              {report.epinephrineLimitMg < 1 ? toPersianDigits(report.epinephrineLimitMg) : '۰'}
            </p>
            <span className="text-3xs text-slate-400 font-medium">میلی‌گرم (mg)</span>
          </div>
        </div>

        {/* Warnings & Alerts */}
        {report.clinicalWarningsFa.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>هشدارهای ایمنی و ملاحظات مسمومیت سیستمیک:</span>
            </div>
            {report.clinicalWarningsFa.map((w: string, idx: number) => (
              <p key={idx} className="text-2xs text-amber-900 dark:text-amber-300 pr-5 leading-relaxed">
                • {w}
              </p>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose} size="sm">
            بستن پنجره
          </Button>

          <Button variant="primary" onClick={handleCopy} size="sm" className="flex items-center gap-1.5 font-bold">
            <Copy className="w-4 h-4" />
            کپی دستور دوز ایمن در پرونده
          </Button>
        </div>
      </div>
    </Modal>
  )
}
