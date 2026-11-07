import React, { useState } from 'react'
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
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'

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
  patientName = 'علی مرادی',
  patientFileCode = 'D-1048',
  doctorName = 'دکتر مهدی امیری',
  labName = 'لابراتوار تخصصی پارس پروتز',
  toothCode = 'UR5',
  workType = 'روکش تمام زیرکونیا مولتی‌لیر',
  material = 'Zirconia Multi-Layer',
  shade = 'A2',
  cost = 6500000,
  dueDate = '۱۴۰۲/۰۸/۲۵',
  shelfLocation = 'قفسه B-3',
  onSuccess,
}: DentifyProLabWorkOrderModalProps) {
  const [selectedShade, setSelectedShade] = useState(shade)
  const [selectedMaterial, setSelectedMaterial] = useState(material)
  const [orderBarcode, setOrderBarcode] = useState('LAB-2026-9814')
  const [courierDispatch, setCourierDispatch] = useState('پیک کلینیک (تحویل حضوری)')
  const [instructions, setInstructions] = useState('کنتاکت پروگزیمال دقیق، اکلوزال لایت، زیرکونیا ترنسلوسنت بالا.')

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
        <title>برگه سفارش کار لابراتوار - ${patientName}</title>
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
            <div>کلینیک تخصصی دندانپزشکی مینادنتال • ${doctorName}</div>
          </div>
          <div style="text-align: left; font-size: 12px;">
            <div>شماره سفارش: <strong>${orderBarcode}</strong></div>
            <div>تاریخ تحویل: <strong>${dueDate}</strong></div>
          </div>
        </div>
        <div class="patient-box">
          <div>بیمار: <strong>${patientName}</strong> (${patientFileCode})</div>
          <div>لابراتوار مقصد: <strong>${labName}</strong></div>
          <div>دندان: <strong>${toothCode}</strong></div>
        </div>
        <table class="table">
          <tr>
            <th>نوع پروتز</th>
            <td>${workType}</td>
            <th>جنس متریال</th>
            <td>${selectedMaterial}</td>
          </tr>
          <tr>
            <th>شید رنگ VITA</th>
            <td><strong>${selectedShade}</strong></td>
            <th>محل قفسه</th>
            <td>${shelfLocation}</td>
          </tr>
          <tr>
            <th>روش ارسال / پیک</th>
            <td>${courierDispatch}</td>
            <th>هزینه ساخت</th>
            <td>${formatCurrency(cost)} تومان</td>
          </tr>
        </table>
        <div style="font-size: 13px; background: #faf5ff; border: 1px solid #f3e8ff; padding: 10px; border-radius: 6px;">
          <strong>توضیحات و دستورات فنی لابراتوار:</strong> ${instructions}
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
    showToast('success', `سفارش لابراتوار برای بیمار ${patientName} با موفقیت ثبت شد`)
    onSuccess?.({
      toothCode,
      labName,
      selectedShade,
      selectedMaterial,
      orderBarcode,
    })
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-work-order-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden text-right select-none"
        data-testid="dentify-pro-lab-modal"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-white dark:from-slate-900 dark:to-slate-900">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintSlip}
              className="px-3 py-1.5 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all press-scale cursor-pointer"
              title="چاپ برگه سفارش کار"
              data-testid="lab-slip-print-button"
            >
              <Printer size={15} />
              <span>چاپ فیش (Print)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2 id="lab-work-order-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                حواله رسمی سفارش کار لابراتوار پروتز
              </h2>
              <p className="text-3xs text-purple-700 dark:text-purple-400 font-bold">
                مشخصات فنی پروتز، شید رنگ VITA و زمان‌بندی تحویل
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 flex items-center justify-center shrink-0">
              <FlaskConical size={20} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="بستن"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs font-medium">
          {/* Patient and Lab Info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 text-center">
            <div>
              <span className="text-3xs text-slate-400 block">بیمار</span>
              <strong className="text-xs font-black text-slate-800 dark:text-slate-100">{patientName}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">شماره پرونده</span>
              <strong className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400">{toPersianDigits(patientFileCode)}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">دندان سفارش</span>
              <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black font-mono">
                {toothCode}
              </span>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">پزشک معالج</span>
              <strong className="text-xs text-slate-700 dark:text-slate-300">{doctorName}</strong>
            </div>
          </div>

          {/* Destination Lab & Barcode */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <span className="text-3xs text-slate-400 block">لابراتوار طرف قرارداد</span>
              <strong className="text-xs font-black text-purple-900 dark:text-purple-200">{labName}</strong>
            </div>
            <div className="text-left font-mono">
              <span className="text-3xs text-slate-400 block">بارکد سفارش</span>
              <span className="text-xs font-bold text-purple-700 dark:text-purple-400">{orderBarcode}</span>
            </div>
          </div>

          {/* VITA Shade Selector */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-2">
              شید رنگ استاندارد VITA:
            </label>
            <div className="flex flex-wrap gap-2">
              {['A1', 'A2', 'A3', 'A3.5', 'B1', 'B2', '3M2', 'BL1', 'BL2'].map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSelectedShade(sh)
                  }}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-black transition-all cursor-pointer ${
                    selectedShade === sh
                      ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-300'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-purple-300'
                  }`}
                >
                  {sh}
                </button>
              ))}
            </div>
          </div>

          {/* Material Selector */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-2">
              جنس و متریال ساخت پروتز:
            </label>
            <div className="flex flex-wrap gap-2">
              {['Zirconia Multi-Layer', 'IPS e.max Press', 'PFM Metal-Ceramic', 'PMMA Temp'].map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSelectedMaterial(mat)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedMaterial === mat
                      ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-300'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-purple-300'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>

          {/* Material & Due Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">نوع پروتز</span>
              <strong className="text-xs text-slate-900 dark:text-slate-100">{workType}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">محل قفسه بالینی</span>
              <strong className="text-xs text-purple-700 dark:text-purple-300 font-mono font-bold">{shelfLocation}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-3xs text-slate-400 block mb-1">موعد تحویل</span>
              <strong className="text-xs text-emerald-600 font-bold">{toPersianDigits(dueDate)}</strong>
            </div>
          </div>

          {/* Technical Instructions */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              دستورات فنی و نکات ساخت تکنسین:
            </label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Footer */}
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
            className="flex-1 py-2.5 px-4 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] active:scale-95 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            data-testid="lab-save-order-button"
          >
            <CheckCircle2 size={16} />
            <span>ثبت نهایی و ارسال به لابراتوار</span>
          </button>
        </div>
      </div>
    </div>
  )
}
