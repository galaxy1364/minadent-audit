import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Printer,
  Activity,
  CheckCircle2,
  Clock,
  ShieldCheck,
  FileText,
  Sparkles,
  Stethoscope,
  Share2,
  Calendar,
  Layers,
  Award,
} from 'lucide-react'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import { escapeHtml } from '../lib/printDocument'

export interface DentifyProImplantProtocolModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  patientFileCode?: string
  toothCode?: string
  doctorName?: string
  brandName?: string
  modelName?: string
  diameter?: string
  length?: string
  torque?: string
  isq?: string
  currentStage?: 1 | 2 | 3 | 4 | 5
  onSuccess?: (implantProtocol: any) => void
}

const STAGES = [
  { id: 1, name: 'کاشت فیکسچر', desc: 'جراحی مرحله اول و استئوتومی' },
  { id: 2, name: 'هیلینگ کپ', desc: 'فرم‌دهی لثه و جایگذاری پیچ بهبودی' },
  { id: 3, name: 'قالب‌گیری', desc: 'ترانسفر کوپینگ و ایمپرشن ایمپلنت' },
  { id: 4, name: 'فریم و اباتمنت', desc: 'امتحان فریم، تایتنینگ اباتمنت' },
  { id: 5, name: 'تحویل روکش', desc: 'سمنت و تحویل روکش نهایی زیرکونیا' },
]

export function DentifyProImplantProtocolModal({
  open,
  onClose,
  patientName = 'بیمار انتخاب‌نشده',
  patientFileCode = '—',
  toothCode = 'UR6',
  doctorName = 'پزشک معالج',
  brandName = 'استراومن (Straumann BLX)',
  modelName = 'SLActive Ø4.0 x 10mm',
  diameter = '۴.۰',
  length = '۱۰',
  torque = '۳۵',
  isq = '۷۲',
  currentStage = 3,
  onSuccess,
}: DentifyProImplantProtocolModalProps) {
  const [activeStage, setActiveStage] = useState<number>(currentStage)
  const [boneGraft, setBoneGraft] = useState(true)
  const [sinusLift, setSinusLift] = useState(false)
  const [lotNumber, setLotNumber] = useState('STR-2026-X9412')
  const [notes, setNotes] = useState('تورک اولیه ۳۵ نیوتن‌سانتی‌متر، پایداری بیومکانیکی عالی، استئواینتگریشن مطلوب.')

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handlePrintPassport = () => {
    h.tap()
    const printWindow = window.open('', '_blank', 'width=800,height=900')
    if (!printWindow) {
      showToast('error', 'مرورگر اجازه باز کردن پنجره چاپ را نداد')
      return
    }

    const html = `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="utf-8">
        <title>شناسنامه کاشت ایمپلنت - ${escapeHtml(patientName)}</title>
        <style>
          body { font-family: Tahoma, Vazirmatn, sans-serif; padding: 24px; color: #1e293b; line-height: 1.6; }
          .header { border-bottom: 2px solid #0891b2; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
          .title { font-size: 18px; font-weight: bold; color: #0e7490; }
          .patient-box { background: #ecfeff; border: 1px solid #a5f3fc; border-radius: 8px; padding: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; font-size: 13px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
          .table th, .table td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: right; }
          .table th { background: #f8fafc; }
          .stepper { display: flex; justify-content: space-between; margin-bottom: 20px; padding: 12px; background: #f1f5f9; border-radius: 8px; font-size: 12px; }
          .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
          .stamp { border: 1px dashed #94a3b8; border-radius: 8px; width: 180px; height: 80px; display: flex; align-items: center; justify-content: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">شناسنامه رسمی کاشت ایمپلنت (Dental Implant Passport)</div>
            <div>کلینیک تخصصی دندانپزشکی مینادنتال • ${escapeHtml(doctorName)}</div>
          </div>
          <div style="text-align: left; font-size: 12px;">
            <div>شماره پرونده: <strong>${escapeHtml(patientFileCode)}</strong></div>
            <div>دندان: <strong>${escapeHtml(toothCode)}</strong></div>
          </div>
        </div>
        <div class="patient-box">
          <div>بیمار: <strong>${escapeHtml(patientName)}</strong></div>
          <div>برند فیکسچر: <strong>${escapeHtml(brandName)}</strong></div>
          <div>LOT: <strong>${escapeHtml(lotNumber)}</strong></div>
        </div>
        <table class="table">
          <tr>
            <th>قطر فیکسچر (Diameter)</th>
            <td>Ø ${escapeHtml(String(diameter))} mm</td>
            <th>طول فیکسچر (Length)</th>
            <td>${escapeHtml(String(length))} mm</td>
          </tr>
          <tr>
            <th>تورک جایگذاری (Torque)</th>
            <td>${escapeHtml(String(torque))} N.cm</td>
            <th>شاخص ثبات (ISQ)</th>
            <td>${escapeHtml(String(isq))} ISQ</td>
          </tr>
          <tr>
            <th>پیوند استخوان (Bone Graft)</th>
            <td>${boneGraft ? 'انجام شد (Bio-Oss / Allograft)' : 'نیاز نبود'}</td>
            <th>سینوس لیفت (Sinus Lift)</th>
            <td>${sinusLift ? 'انجام شد' : 'خیر'}</td>
          </tr>
        </table>
        <div class="stepper">
          ${STAGES.map(
            (s) => `
            <div>
              <strong>${s.id}. ${escapeHtml(s.name)}</strong>: ${s.id <= activeStage ? '✓ تکمیل/در حال اجرا' : 'در انتظار'}
            </div>
          `
          ).join('')}
        </div>
        <div style="font-size: 13px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 6px;">
          <strong>توضیحات جراحی:</strong> ${escapeHtml(notes)}
        </div>
        <div class="footer">
          <div>سامانه جامع بالینی مینادنتال • تضمین اصالت قطعات و گارانتی فیکسچر</div>
          <div class="stamp">محل مهر و امضای جراح</div>
        </div>
      </body>
      </html>
    `
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleFhirExport = () => {
    h.tap()
    const fhirProcedure = {
      resourceType: 'Procedure',
      id: `implant-proc-${toothCode}`,
      status: activeStage === 5 ? 'completed' : 'in-progress',
      code: {
        coding: [{ system: 'http://snomed.info/sct', code: '234281009', display: 'Placement of dental implant' }],
        text: `کاشت فیکسچر ایمپلنت دندان ${toothCode}`,
      },
      subject: { reference: `Patient/${patientFileCode}` },
      performedPeriod: { start: new Date().toISOString() },
      focalDevice: [
        {
          action: { text: 'implanted' },
          manipulated: {
            display: `${brandName} ${modelName} - LOT: ${lotNumber}`,
          },
        },
      ],
      note: [{ text: notes }],
    }

    navigator.clipboard.writeText(JSON.stringify(fhirProcedure, null, 2))
    showToast('success', 'بسته استاندارد FHIR R4 (Procedure/Device) در کلیپ‌بورد کپی شد')
  }

  const handleSave = () => {
    h.confirm()
    showToast('success', `پروتکل درمان ایمپلنت دندان ${toothCode} به‌روزرسانی شد`)
    onSuccess?.({
      toothCode,
      activeStage,
      brandName,
      lotNumber,
      torque,
      isq,
    })
    onClose()
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="implant-protocol-title"
      className="app-modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] pb-safe overflow-hidden text-right select-none"
        data-testid="dentify-pro-implant-modal"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-cyan-50/70 via-sky-50/40 to-white dark:from-cyan-950/30 dark:via-slate-900/80 dark:to-slate-900">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPassport}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0097A7] hover:bg-[#00838F] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all press-scale cursor-pointer touch-manipulation"
              title="چاپ شناسنامه رسمی ایمپلنت"
              data-testid="implant-passport-print-button"
            >
              <Printer size={15} />
              <span>چاپ شناسنامه (Passport)</span>
            </button>

            <button
              type="button"
              onClick={handleFhirExport}
              className="min-h-[44px] px-3 py-2 rounded-2xl bg-cyan-50 dark:bg-cyan-950/50 hover:bg-cyan-100 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 text-xs font-bold flex items-center gap-1 transition-all press-scale cursor-pointer touch-manipulation"
              title="صادرات بسته FHIR R4 به کلیپ‌بورد"
              data-testid="implant-fhir-export-button"
            >
              <FileText size={14} />
              <span className="hidden sm:inline">صادرات FHIR</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2 id="implant-protocol-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                پروتکل بالینی و خط روند ایمپلنت
              </h2>
              <p className="text-3xs text-cyan-700 dark:text-cyan-400 font-bold">
                رهگیری ۵ مرحله‌ای استئواینتگریشن و مشخصات فیکسچر
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 flex items-center justify-center shrink-0">
              <Activity size={20} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
              aria-label="بستن"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs font-medium">
          {/* Patient and Tooth Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/40 text-center">
            <div>
              <span className="text-3xs text-slate-400 block">بیمار</span>
              <strong className="text-xs font-black text-slate-800 dark:text-slate-100">{patientName}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">شماره پرونده</span>
              <strong className="text-xs font-mono font-bold text-cyan-700 dark:text-cyan-400">{toPersianDigits(patientFileCode)}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">دندان جراحی</span>
              <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black font-mono">
                {toothCode}
              </span>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">پزشک جراح</span>
              <strong className="text-xs text-slate-700 dark:text-slate-300">{doctorName}</strong>
            </div>
          </div>

          {/* 5-Stage Stepper (Exact Photo 2 Match) */}
          <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between text-2xs font-black text-slate-700 dark:text-slate-300">
              <span className="px-2.5 py-0.5 rounded-lg bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 text-3xs font-black">
                استپر درمانی
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} className="text-cyan-600" />
                <span>خط روند درمان بیمار (Live Clinical Timeline)</span>
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 text-center pt-1">
              {STAGES.map((s) => {
                const isCompleted = s.id < activeStage
                const isCurrent = s.id === activeStage
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      h.tap()
                      setActiveStage(s.id)
                    }}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-cyan-100/70 dark:bg-cyan-950/80 border-2 border-cyan-500 shadow-xs'
                        : isCompleted
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs ${
                        isCompleted
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : isCurrent
                            ? 'bg-cyan-600 text-white ring-2 ring-cyan-300 shadow-xs'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                      }`}
                    >
                      {isCompleted ? '✓' : toPersianDigits(s.id)}
                    </div>
                    <span
                      className={`text-3xs font-black leading-tight ${
                        isCurrent
                          ? 'text-cyan-900 dark:text-cyan-200'
                          : isCompleted
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-slate-500'
                      }`}
                    >
                      {s.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Biomechanical Parameters Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">قطر فیکسچر</span>
              <strong className="text-sm font-mono font-black text-slate-900 dark:text-slate-100">Ø {diameter} mm</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">طول فیکسچر</span>
              <strong className="text-sm font-mono font-black text-slate-900 dark:text-slate-100">{length} mm</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">تورک بستن</span>
              <strong className="text-sm font-mono font-black text-cyan-600">{torque} N.cm</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">شاخص ثبات (ISQ)</span>
              <strong className="text-sm font-mono font-black text-emerald-600">{isq} ISQ</strong>
            </div>
          </div>

          {/* Brand & Lot Number */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <span className="text-3xs text-slate-400 block">برند و سیستم فیکسچر</span>
              <strong className="text-xs font-black text-slate-900 dark:text-slate-100">{brandName}</strong>
            </div>
            <div className="text-left font-mono">
              <span className="text-3xs text-slate-400 block">شماره سریال / LOT</span>
              <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400">{lotNumber}</span>
            </div>
          </div>

          {/* Adjunct Surgical Procedures */}
          <div className="flex items-center gap-4 p-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={boneGraft}
                onChange={(e) => setBoneGraft(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500"
              />
              <span>پیوند استخوان (Bone Graft)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={sinusLift}
                onChange={(e) => setSinusLift(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500"
              />
              <span>سینوس لیفت (Sinus Lift)</span>
            </label>
          </div>

          {/* Surgical Notes */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              یادداشت‌های بالینی و شرح جراحی:
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer"
          >
            انصراف
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 px-4 rounded-2xl bg-[#0097A7] hover:bg-[#00838F] active:scale-95 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            data-testid="implant-save-protocol-button"
          >
            <CheckCircle2 size={16} />
            <span>ذخیره مرحله و به‌روزرسانی خط روند</span>
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
