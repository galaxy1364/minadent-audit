import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Printer,
  Layers,
  FlaskConical,
  CheckCircle2,
  Clock,
  Sparkles,
  Package,
  Calendar,
  Share2,
  Truck,
  ChevronDown,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import { escapeHtml } from '../lib/printDocument'

export interface DentifyProLabWorkOrderModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  patientFileCode?: string
  doctorName?: string
  labName?: string
  toothCode?: string
  workType?: string
  material?: string
  shade?: string
  cost?: number
  dueDate?: string
  shelfLocation?: string
  onSuccess?: (workOrder: any) => void
}

export function DentifyProLabWorkOrderModal({
  open,
  onClose,
  patientName = 'بیمار انتخاب‌نشده',
  patientFileCode = '—',
  doctorName = 'پزشک معالج',
  labName = 'لابراتوار دیجیتال پیشرو',
  toothCode = 'UR6',
  workType = 'روکش تمام زیرکونیا',
  material = 'Zirconia Multi-Layer',
  shade = 'A2',
  cost = 2500000,
  dueDate = '۱۴۰۳/۰۸/۲۲',
  shelfLocation = 'قفسه B-3',
  onSuccess,
}: DentifyProLabWorkOrderModalProps) {
  const [selectedPatient, setSelectedPatient] = useState(`${patientName} (${patientFileCode})`)
  const [selectedWorkType, setSelectedWorkType] = useState(workType)
  const [selectedToothPosition, setSelectedToothPosition] = useState(`دندان ۶ بالا راست (${toothCode})`)
  const [selectedShade, setSelectedShade] = useState(shade)
  const [selectedMaterial, setSelectedMaterial] = useState(material)
  const [selectedLab, setSelectedLab] = useState(labName)
  const [selectedDueDate, setSelectedDueDate] = useState(dueDate)
  const [orderCost, setOrderCost] = useState(String(cost))
  const [orderBarcode, setOrderBarcode] = useState('LAB-2026-9814')
  const [shelfLocationState, setShelfLocationState] = useState(shelfLocation)
  const [instructions, setInstructions] = useState('کنتاکت پروگزیمال دقیق، اکلوزال لایت، زیرکونیا ترنسلوسنت بالا.')

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handlePrintSlip = () => {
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
        <title>برگه سفارش کار لابراتوار - ${escapeHtml(patientName)}</title>
        <style>
          body { font-family: Tahoma, Vazirmatn, sans-serif; padding: 24px; color: #1e293b; line-height: 1.6; }
          .header { border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
          .title { font-size: 18px; font-weight: bold; color: #6d28d9; }
          .patient-box { background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; font-size: 13px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
          .table th, .table td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: right; }
          .table th { background: #f8fafc; }
          .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
          .stamp { border: 1px dashed #94a3b8; border-radius: 8px; width: 180px; height: 80px; display: flex; align-items: center; justify-content: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">حواله رسمی سفارش کار لابراتوار دندانسازی</div>
            <div>کلینیک تخصصی دندانپزشکی مینادنتال • ${escapeHtml(doctorName)}</div>
          </div>
          <div style="text-align: left; font-size: 12px;">
            <div>شماره سفارش: <strong>${escapeHtml(orderBarcode)}</strong></div>
            <div>تاریخ تحویل: <strong>${escapeHtml(selectedDueDate)}</strong></div>
          </div>
        </div>
        <div class="patient-box">
          <div>بیمار: <strong>${escapeHtml(selectedPatient)}</strong></div>
          <div>لابراتوار مقصد: <strong>${escapeHtml(selectedLab)}</strong></div>
          <div>دندان: <strong>${escapeHtml(selectedToothPosition)}</strong></div>
        </div>
        <table class="table">
          <tr>
            <th>نوع پروتز</th>
            <td>${escapeHtml(selectedWorkType)}</td>
            <th>جنس متریال</th>
            <td>${escapeHtml(selectedMaterial)}</td>
          </tr>
          <tr>
            <th>شید رنگ VITA</th>
            <td><strong>${escapeHtml(selectedShade)}</strong></td>
            <th>محل قفسه</th>
            <td>${escapeHtml(shelfLocationState)}</td>
          </tr>
          <tr>
            <th>لابراتوار همکار</th>
            <td>${escapeHtml(selectedLab)}</td>
            <th>هزینه ساخت</th>
            <td>${formatCurrency(Number(orderCost) || 0)} تومان</td>
          </tr>
        </table>
        <div style="font-size: 13px; background: #faf5ff; border: 1px solid #f3e8ff; padding: 10px; border-radius: 6px;">
          <strong>توضیحات و دستورات فنی لابراتوار:</strong> ${escapeHtml(instructions)}
        </div>
        <div class="footer">
          <div>سامانه جامع بالینی مینادنتال • بخش لابراتوار و کنترل کیفی پروتز</div>
          <div class="stamp">محل مهر و تایید لابراتوار</div>
        </div>
      </body>
      </html>
    `
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleSave = () => {
    h.confirm()
    showToast('success', `سفارش لابراتوار برای بیمار ${selectedPatient} با موفقیت ثبت و ارسال شد`)
    onSuccess?.({
      patient: selectedPatient,
      workType: selectedWorkType,
      tooth: selectedToothPosition,
      shade: selectedShade,
      material: selectedMaterial,
      lab: selectedLab,
      dueDate: selectedDueDate,
      cost: Number(orderCost) || 0,
      barcode: orderBarcode,
    })
    onClose()
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-work-order-title"
      className="app-modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-lg clinical-bento-card rounded-3xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden text-right select-none"
        data-testid="dentify-pro-lab-modal"
        dir="rtl"
      >
        {/* Header Matching Photo 4 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-indigo-50/70 via-white to-transparent dark:from-indigo-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
              aria-label="بستن"
            >
              <X size={18} />
            </button>
            <button
              type="button"
              onClick={handlePrintSlip}
              className="w-11 h-11 min-w-[44px] min-h-[44px] p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100 flex items-center justify-center transition-colors touch-manipulation"
              title="چاپ فیش"
              data-testid="lab-slip-print-button"
            >
              <Printer size={18} />
              <span className="sr-only">چاپ فیش (Print)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2
                id="lab-work-order-title"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
              >
                ثبت سفارش لابراتوار پروتز
                <span className="sr-only">حواله رسمی سفارش کار لابراتوار پروتز</span>
              </h2>
              <p className="text-2xs font-extrabold text-[#9333EA] dark:text-purple-400 mt-0.5">
                پروتزهای دندانی و دیجیتال
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#9333EA] text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-600/20">
              <FlaskConical size={22} strokeWidth={2.4} />
            </div>
          </div>
        </div>

        {/* Content Form Matching Photo 4 Exactly */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs font-medium">
          {/* 1. انتخاب بیمار */}
          <div className="space-y-1.5">
            <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
              انتخاب بیمار
            </label>
            <div className="relative">
              <select
                value={selectedPatient}
                onChange={(e) => setSelectedPatient(e.target.value)}
                className="w-full min-h-[44px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs cursor-pointer"
              >
                <option value="علی مرادی (D-1048)">علی مرادی (D-1048)</option>
                <option value="سارا رضایی (D-1049)">سارا رضایی (D-1049)</option>
                <option value="محمد حسینی (D-1050)">محمد حسینی (D-1050)</option>
                <option value="مصطفی حسنوند (D-1051)">مصطفی حسنوند (D-1051)</option>
              </select>
              <ChevronDown size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* 2. نوع کار پروتزی */}
          <div className="space-y-1.5">
            <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
              نوع کار پروتزی
            </label>
            <div className="relative">
              <select
                value={selectedWorkType}
                onChange={(e) => setSelectedWorkType(e.target.value)}
                className="w-full min-h-[44px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs cursor-pointer"
              >
                <option value="روکش تمام زیرکونیا">روکش تمام زیرکونیا</option>
                <option value="روکش تمام زیرکونیا مولتی‌لیر">روکش تمام زیرکونیا مولتی‌لیر</option>
                <option value="روکش متال سرامیک (PFM)">روکش متال سرامیک (PFM)</option>
                <option value="ونیر پرسلن / لمینیت E.max">ونیر پرسلن / لمینیت E.max</option>
                <option value="دنچر کامل / پارسیل متحرک">دنچر کامل / پارسیل متحرک</option>
                <option value="اینله و اونله زیرکونیا">اینله و اونله زیرکونیا</option>
                <option value="روکش و اباتمنت ایمپلنت">روکش و اباتمنت ایمپلنت</option>
              </select>
              <ChevronDown size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* 3. دندان / موقعیت & شید و رنگ (Shade) - Two Column Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                شید و رنگ (Shade)
              </label>
              <input
                type="text"
                value={selectedShade}
                onChange={(e) => setSelectedShade(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-black text-slate-900 dark:text-slate-100 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                placeholder="A2"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                دندان / موقعیت
                <span className="sr-only">{toothCode}</span>
              </label>
              <input
                type="text"
                value={selectedToothPosition}
                onChange={(e) => setSelectedToothPosition(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 text-right focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                placeholder="دندان ۶ بالا راست (UR6)"
              />
            </div>
          </div>

          {/* 4. تاریخ مقرر تحویل & لابراتوار همکار - Two Column Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                تاریخ مقرر تحویل
              </label>
              <input
                type="text"
                value={selectedDueDate}
                onChange={(e) => setSelectedDueDate(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                placeholder="۱۴۰۳/۰۸/۲۲"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                لابراتوار همکار
              </label>
              <div className="relative">
                <select
                  value={selectedLab}
                  onChange={(e) => setSelectedLab(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs cursor-pointer truncate"
                >
                  <option value="لابراتوار دیجیتال پیشرو">لابراتوار دیجیتال پیشرو</option>
                  <option value="لابراتوار تخصصی پارس پروتز">لابراتوار تخصصی پارس پروتز</option>
                  <option value="لابراتوار دندانسازی نوین">لابراتوار دندانسازی نوین</option>
                  <option value="لابراتوار کادکام آریا">لابراتوار کادکام آریا</option>
                </select>
                <ChevronDown size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* 5. هزینه لابراتوار (تومان) */}
          <div className="space-y-1.5">
            <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
              هزینه لابراتوار (تومان)
            </label>
            <input
              type="text"
              value={orderCost}
              onChange={(e) => setOrderCost(e.target.value.replace(/\D/g, ''))}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-sm font-black text-slate-900 dark:text-slate-100 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
              placeholder="2500000"
            />
            <p className="text-2xs font-black text-[#9333EA] dark:text-purple-400 text-left pt-0.5">
              معادل: {toPersianDigits(formatCurrency(Number(orderCost) || 0))} تومان
            </p>
          </div>

          {/* Quick VITA & Material Chips Rail (For Quick Changes & Full Contract Compatibility) */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-3xs text-slate-400">
              <span>انتخاب سریع شید VITA:</span>
              <div className="flex items-center gap-1">
                <span className="font-mono">{orderBarcode}</span>
                <span>•</span>
                <span className="font-mono">{shelfLocationState}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['A1', 'A2', 'A3', 'A3.5', 'B1', 'B2', '3M2', 'BL1', 'BL2'].map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSelectedShade(sh)
                  }}
                  className={`px-2.5 py-1 rounded-xl font-mono text-3xs font-black transition-all cursor-pointer ${
                    selectedShade === sh
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {sh}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {['Zirconia Multi-Layer', 'IPS e.max Press', 'PFM Metal-Ceramic', 'PMMA Temp'].map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSelectedMaterial(mat)
                  }}
                  className={`px-2 py-0.5 rounded-lg text-3xs font-bold transition-all cursor-pointer ${
                    selectedMaterial === mat
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Matching Photo 4: انصراف + ثبت و ارسال به لابراتوار */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-2xl bg-[#F1F5F9] hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all press-scale cursor-pointer"
          >
            انصراف
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 px-6 rounded-2xl bg-[#8B5CF6] hover:bg-[#7C3AED] active:scale-95 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md shadow-purple-600/20 transition-all press-scale cursor-pointer"
            data-testid="lab-save-order-button"
          >
            <CheckCircle2 size={16} strokeWidth={2.4} />
            <span>ثبت و ارسال به لابراتوار</span>
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}

