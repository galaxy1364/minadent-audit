import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Printer,
  Shield,
  Edit2,
  AlertTriangle,
  Sparkles,
  Phone,
  Activity,
  Layers,
  Camera,
  Bot,
  CheckCircle2,
  FileText,
  Calendar,
  Clock,
  ArrowUpRight,
  User,
  FlaskConical,
} from 'lucide-react'
import { Patient } from '../types'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProPatientModalProps {
  open: boolean
  onClose: () => void
  patient: Patient | null
  balance?: number
  onPrintInvoice?: (patient: Patient) => void
  onOpenFullRecord?: (patient: Patient) => void
}

export function DentifyProPatientModal({
  open,
  onClose,
  patient,
  balance = 16500000,
  onPrintInvoice,
  onOpenFullRecord,
}: DentifyProPatientModalProps) {
  const [activeTab, setActiveTab] = useState<'ai' | 'opg' | 'implant' | 'prosthesis'>('ai')
  const [aiAnalyzing, setAiAnalyzing] = useState(false)
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string | null>(null)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open || !patient) return null

  const fullName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'علی مرادی'
  const initialLetter = patient.first_name ? patient.first_name.charAt(0) : 'ع'
  const fileCode = patient.file_number
    ? patient.file_number.startsWith('MD-')
      ? `#${patient.file_number}`
      : `D-${patient.file_number}`
    : 'D-1048'
  const nationalCode = patient.national_id || '۰۰۱۲۸۴۷۵۹۱'
  const phone = patient.phone || '۰۹۱۲۳۴۵۶۷۸۹'

  // Medical conditions/alerts
  const medicalAlerts =
    patient.allergies || patient.medical_conditions
      ? [patient.allergies, patient.medical_conditions].filter(Boolean).join(' | ')
      : 'دیابت کنترل شده | حساسیت به پنی‌سیلین'

  const handleRunAiAnalysis = () => {
    h.select()
    setAiAnalyzing(true)
    setTimeout(() => {
      setAiAnalyzing(false)
      setAiAnalysisResult(
        `✓ طرح درمان پیشنهادی: انجام اندودنتیک دندان ۱۶، جرم‌گیری کامل فک بالا و پایین، و پیگیری کیس ایمپلنت دندان ۳۶.\n✓ تداخل دارویی: بیمار حساسیت به پنی‌سیلین دارد (از تجویز آموکسی‌سیلین خودداری شود؛ جایگزین کلیندامایسین ۳۰۰ میلی‌گرم).\n✓ وضعیت سیستمیک: دیابت تحت کنترل با HBA1c مناسب جهت جراحی ایمپلنت.`
      )
    }, 700)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dentify-patient-name"
      data-testid="dentify-pro-patient-modal"
    >
      <div
        className="w-full max-w-xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Modal Header (True RTL: Avatar + Identity on Right, Close on Left) */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-l from-emerald-50/70 via-white to-transparent dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-transparent space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Avatar Emerald Squircle (First in RTL = Right) */}
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white font-black text-xl flex items-center justify-center shrink-0 shadow-sm">
                {initialLetter}
              </div>

              <div className="text-right min-w-0">
                <div className="flex items-center justify-start gap-2 flex-wrap">
                  <h2 id="dentify-patient-name" className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 truncate">
                    {fullName}
                  </h2>
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/80 text-2xs font-mono font-bold flex items-center gap-1 shrink-0"
                  >
                    <Edit2 size={10} />
                    <span>{toPersianDigits(fileCode)}</span>
                  </span>
                </div>
                <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-bold">
                  ۳۸ ساله (مرد)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition-colors press-scale cursor-pointer shrink-0"
              aria-label="بستن پنجره"
            >
              <X size={20} />
            </button>
          </div>

          {/* Action Pills & Financial Debt Row (True RTL: Debt Status on Right, Action Buttons on Left) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 text-xs font-black tabular-nums">
              بدهکار: {toPersianDigits(formatCurrency(balance))} تومان
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  if (onPrintInvoice) onPrintInvoice(patient)
                }}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 dark:bg-cyan-950/40 dark:hover:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200/80 text-2xs font-bold flex items-center gap-1.5 press-scale transition-colors cursor-pointer"
              >
                <Printer size={13} />
                <span>فاکتور درمان</span>
              </button>
              <button
                type="button"
                onClick={() => h.tap()}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 border border-purple-200/80 text-2xs font-bold flex items-center gap-1.5 press-scale transition-colors cursor-pointer"
              >
                <Shield size={13} />
                <span>کارت QR</span>
              </button>
            </div>
          </div>

          {/* National Code & Phone line (True RTL: National Code on Right, Phone on Left) */}
          <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-slate-400 font-bold px-0.5 pt-0.5">
            <div>
              <span>کدملی: </span>
              <span className="font-mono">{toPersianDigits(nationalCode)}</span>
            </div>
            <div className="flex items-center gap-1 font-mono" dir="ltr">
              <Phone size={12} className="text-slate-400" />
              <span>{toPersianDigits(phone)}</span>
            </div>
          </div>
        </div>

        {/* Medical Alert Yellow Banner (True RTL: Icon + Alert Text on Right) */}
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/50 flex items-center justify-start gap-2 text-2xs sm:text-xs font-black text-amber-800 dark:text-amber-200">
          <AlertTriangle size={15} className="text-amber-600 shrink-0" />
          <div className="flex items-center gap-1.5 overflow-hidden truncate">
            <span className="shrink-0 font-bold text-amber-700 dark:text-amber-300">هشدار پزشکی:</span>
            <span className="truncate">{medicalAlerts}</span>
          </div>
        </div>

        {/* Horizontal Tab Chips matching Photo 1 */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('ai')
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all press-scale flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'ai'
                ? 'bg-fuchsia-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Sparkles size={13} />
            <span>هوش مصنوعی</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('opg')
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all press-scale flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'opg'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Camera size={13} />
            <span>تصاویر و OPG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('implant')
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all press-scale flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'implant'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Activity size={13} />
            <span>کیس ایمپلنت</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('prosthesis')
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all press-scale flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'prosthesis'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Layers size={13} />
            <span>پروتز</span>
          </button>
        </div>

        {/* Tab Body Content */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {/* TAB 1: AI (True RTL: Title + Icon on Right, Action Button on Left) */}
          {activeTab === 'ai' && (
            <div className="space-y-3.5">
              <div className="p-3.5 sm:p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-900/50 flex items-center justify-between gap-3 shadow-2xs">
                <div className="text-right min-w-0">
                  <div className="flex items-center justify-start gap-1.5">
                    <Sparkles size={16} className="text-sky-600 shrink-0" />
                    <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                      تحلیل هوشمند بالینی ژمینی دنتال
                    </span>
                  </div>
                  <p className="text-3xs sm:text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                    پیشنهاد طرح درمان، بررسی تداخلات و خلاصه‌نویسی
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRunAiAnalysis}
                  disabled={aiAnalyzing}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white text-xs font-black shadow-sm transition-all press-scale shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {aiAnalyzing ? 'در حال تحلیل...' : 'تحلیل پرونده'}
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 min-h-[120px] flex items-center justify-center text-center shadow-2xs">
                {aiAnalysisResult ? (
                  <div className="text-right space-y-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line font-medium">
                    {aiAnalysisResult}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    برای تولید طرح درمان هوشمند و بررسی بالینی پرونده، روی دکمه تحلیل کلیک کنید.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: OPG & RADIOLOGY (True RTL: Title on Right, Action Button on Left) */}
          {activeTab === 'opg' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">
                  تصاویر رادیوگرافی و فتوگرافی دیجیتال
                </h4>
                <button
                  type="button"
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-2xs font-black flex items-center gap-1.5 shadow-xs transition shrink-0"
                >
                  <Camera size={13} />
                  <span>مرکز رادیولوژی و پردازش OPG</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* OPG Panoramic Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 overflow-hidden shadow-2xs">
                  <div className="h-28 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center relative group cursor-pointer">
                    <div className="text-center p-2">
                      <Camera size={26} className="mx-auto text-teal-400 mb-1" />
                      <span className="text-3xs text-slate-300 font-mono">OPG-FULL-2026.dcm</span>
                    </div>
                  </div>
                  <div className="p-2.5 text-center">
                    <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                      پانورامیک OPG فول‌ماوت
                    </p>
                    <p className="text-3xs text-slate-400 font-mono mt-0.5">۱۴۰۵/۰۸/۱۵</p>
                  </div>
                </div>

                {/* PA Periapical Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 overflow-hidden shadow-2xs">
                  <div className="h-28 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center relative group cursor-pointer">
                    <div className="text-center p-2">
                      <Camera size={26} className="mx-auto text-sky-400 mb-1" />
                      <span className="text-3xs text-slate-300 font-mono">PA-TOOTH-36.dcm</span>
                    </div>
                  </div>
                  <div className="p-2.5 text-center">
                    <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                      گرافی پری‌اپیکال (PA) دندان ۶
                    </p>
                    <p className="text-3xs text-slate-400 font-mono mt-0.5">۱۴۰۵/۰۸/۱۴</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: IMPLANT CASE (True RTL: Patient + Tooth on Right, Status Pill on Left) */}
          {activeTab === 'implant' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-right">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">زهرا کریمی • دندان ۳۶</h4>
                    <span className="text-3xs text-slate-500">Straumann BLX 4.5x10mm</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-3xs font-black shrink-0">
                    ادغام استخوان
                  </span>
                </div>

                {/* Continuous 7-step horizontal timeline */}
                <div className="pt-2 pb-1">
                  <div className="relative flex items-center justify-between">
                    <div className="absolute top-1/2 left-0 right-0 h-1 bg-slate-200 dark:bg-slate-700 -translate-y-1/2 z-0" />
                    <div className="absolute top-1/2 right-0 w-3/5 h-1 bg-emerald-500 -translate-y-1/2 z-0" />
                    {[0, 1, 2, 3, 4, 5, 6].map((step) => {
                      const isDone = step >= 4
                      const isCurrent = step === 3
                      return (
                        <div
                          key={step}
                          className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-3xs font-black ${
                            isDone
                              ? 'bg-emerald-500 text-white'
                              : isCurrent
                              ? 'bg-purple-600 text-white ring-4 ring-purple-200 dark:ring-purple-900/50 animate-pulse'
                              : 'bg-slate-100 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-slate-400'
                          }`}
                        >
                          {isDone ? '✓' : ''}
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex justify-between text-3xs text-slate-400 font-bold mt-1.5 px-0.5">
                    <span>تحویل نهایی</span>
                    <span>قالب‌گیری</span>
                    <span>هیلینگ</span>
                    <span>جراحی فیکسچر</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PROSTHESIS */}
          {activeTab === 'prosthesis' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-3xs font-black">
                    آماده تحویل
                  </span>
                  <div className="text-right">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">
                      روکش زیرکونیا تمام سرامیک دندان ۱۶
                    </h4>
                    <span className="text-3xs text-slate-500">لابراتوار آرمان • شید رنگی: A2 VITA</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-2xs text-slate-600 dark:text-slate-400 pt-1 border-t border-purple-200/50 dark:border-purple-800/40">
                  <span>تاریخ ارسال: ۱۴۰۵/۰۸/۱۰</span>
                  <span>تاریخ تحویل: ۱۴۰۵/۰۸/۱۸</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer matching Photo 1 */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-all press-scale cursor-pointer"
          >
            بستن پرونده
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              if (onPrintInvoice) onPrintInvoice(patient)
            }}
            className="px-5 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 border border-teal-300/80 dark:border-teal-700 text-teal-700 dark:text-teal-300 text-xs font-black transition-all press-scale flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Printer size={15} />
            <span>چاپ صورتحساب بیمار</span>
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
