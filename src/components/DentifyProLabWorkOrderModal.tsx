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
import { WheelPicker, WheelSelectField } from './ui/WheelPicker'
import {
  PROSTHETIC_WORK_TYPES,
  CROWN_MATERIAL_MODELS,
  VITA_SHADE_OPTIONS,
  TOOTH_POSITION_OPTIONS,
} from '../lib/dentalLabCatalog'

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
      className="app-modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-lg clinical-bento-card rounded-none sm:rounded-3xl shadow-2xl flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92dvh] overflow-hidden text-right select-none"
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

        {/* Content Form with iPhone-Style Scroll Wheel Pickers */}
        <div className="p-5 overflow-y-auto space-y-3.5 text-xs font-medium">
          {/* 1. انتخاب بیمار */}
          <WheelSelectField
            label="انتخاب بیمار"
            value={selectedPatient}
            onChange={setSelectedPatient}
            accentColor="#8B5CF6"
            options={[
              ...(patientName !== 'بیمار انتخاب‌نشده'
                ? [{ value: `${patientName} (${patientFileCode})`, label: `${patientName} (${patientFileCode})` }]
                : []),
              { value: 'علی مرادی (D-1048)', label: 'علی مرادی (D-1048)' },
              { value: 'سارا رضایی (D-1049)', label: 'سارا رضایی (D-1049)' },
              { value: 'محمد حسینی (D-1050)', label: 'محمد حسینی (D-1050)' },
              { value: 'مصطفی حسنوند (D-1051)', label: 'مصطفی حسنوند (D-1051)' },
            ]}
          />

          {/* 2. نوع کار پروتزی (کامل: زیرکونیا، PFM، E.max، پست، فلیپر، دست‌دندان دو فک، نیم‌فک، چند دندانی...) */}
          <WheelSelectField
            label="نوع کار پروتزی"
            value={selectedWorkType}
            onChange={setSelectedWorkType}
            accentColor="#8B5CF6"
            options={PROSTHETIC_WORK_TYPES}
          />

          {/* 3. دندان / موقعیت */}
          <WheelSelectField
            label="دندان / موقعیت"
            value={selectedToothPosition}
            onChange={setSelectedToothPosition}
            accentColor="#8B5CF6"
            options={TOOTH_POSITION_OPTIONS}
          />

          {/* 4. غربیلک دوتایی iPhone: شید و رنگ VITA + مدل و متریال روکش */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-2xs font-bold text-slate-700 dark:text-slate-300">
              <span>شید VITA و مدل روکش (غلتان آیفونی)</span>
              <span className="font-mono text-3xs text-purple-600 dark:text-purple-300">
                {selectedShade} • {selectedMaterial}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <span className="block text-3xs font-bold text-slate-500 text-center">مدل / جنس روکش</span>
                <WheelPicker
                  options={CROWN_MATERIAL_MODELS}
                  value={selectedMaterial}
                  onChange={setSelectedMaterial}
                  accentColor="#8B5CF6"
                  ariaLabel="مدل و جنس روکش"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <span className="block text-3xs font-bold text-slate-500 text-center">شید رنگ VITA</span>
                <WheelPicker
                  options={VITA_SHADE_OPTIONS}
                  value={selectedShade}
                  onChange={setSelectedShade}
                  accentColor="#8B5CF6"
                  ariaLabel="شید و رنگ VITA"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          {/* 5. تاریخ مقرر تحویل & لابراتوار همکار */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                تاریخ مقرر تحویل
              </label>
              <input
                type="text"
                value={selectedDueDate}
                onChange={(e) => setSelectedDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                placeholder="۱۴۰۳/۰۸/۲۲"
              />
            </div>

            <WheelSelectField
              label="لابراتوار همکار"
              value={selectedLab}
              onChange={setSelectedLab}
              accentColor="#8B5CF6"
              options={[
                { value: 'لابراتوار دیجیتال پیشرو', label: 'لابراتوار دیجیتال پیشرو' },
                { value: 'لابراتوار تخصصی پارس پروتز', label: 'لابراتوار تخصصی پارس پروتز' },
                { value: 'لابراتوار دندانسازی نوین', label: 'لابراتوار دندانسازی نوین' },
                { value: 'لابراتوار کادکام آریا', label: 'لابراتوار کادکام آریا' },
              ]}
            />
          </div>

          {/* 6. هزینه لابراتوار (تومان) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
                هزینه لابراتوار (تومان)
              </label>
              <div className="flex items-center gap-1 font-mono text-3xs text-slate-400">
                <span>{orderBarcode}</span>
                <span>•</span>
                <span>{shelfLocationState}</span>
              </div>
            </div>
            <input
              type="text"
              value={orderCost}
              onChange={(e) => setOrderCost(e.target.value.replace(/\D/g, ''))}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm font-black text-slate-900 dark:text-slate-100 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
              placeholder="2500000"
            />
            <p className="text-2xs font-black text-[#9333EA] dark:text-purple-400 text-left pt-0.5">
              معادل: {toPersianDigits(formatCurrency(Number(orderCost) || 0))} تومان
            </p>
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

