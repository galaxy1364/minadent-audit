import React from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Printer,
  FileText,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Building2,
  Stethoscope,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProInvoiceModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  patientFileCode?: string
  nationalId?: string
  phone?: string
  invoiceNumber?: string
  issueDate?: string
  doctorName?: string
  doctorMedicalCode?: string
  treatmentsList?: Array<{
    id: number
    tooth: string
    description: string
    status: 'in_progress' | 'completed'
    fee: number
  }>
  paymentsList?: Array<{
    title: string
    date: string
    amount: number
  }>
  sayadChequesNote?: string
  totalCost?: number
  totalPaid?: number
  remainingDebt?: number
}

const DEFAULT_TREATMENTS = [
  {
    id: 1,
    tooth: 'UR6',
    description: 'جراحی کاشت فیکسچر ایمپلنت دندان',
    status: 'in_progress' as const,
    fee: 18000000,
  },
  {
    id: 2,
    tooth: 'UR5',
    description: 'روکش تمام زیرکونیا مولتی‌لیر',
    status: 'in_progress' as const,
    fee: 6500000,
  },
  {
    id: 3,
    tooth: 'LL6',
    description: 'ترمیم کامپوزیت زیبایی / بیلداپ',
    status: 'completed' as const,
    fee: 3400000,
  },
]

const DEFAULT_PAYMENTS = [
  { title: 'پیش‌پرداخت جراحی ایمپلنت', date: '۱۴۰۳/۰۷/۱۵', amount: 16000000 },
  { title: 'قسط اول درمانی', date: '۱۴۰۳/۰۷/۲۵', amount: 6000000 },
]

export function DentifyProInvoiceModal({
  open,
  onClose,
  patientName = 'علی مرادی',
  patientFileCode = 'D-1048',
  nationalId = '۰۰۱۲۸۴۷۵۹۱',
  phone = '۰۹۱۲۳۴۵۶۷۸۹',
  invoiceNumber = '۲۶۳۴۲۳',
  issueDate = '۱۴۰۲/۰۸/۱۵',
  doctorName = 'دکتر مهدی امیری',
  doctorMedicalCode = '۱۲۸۴۷',
  treatmentsList = DEFAULT_TREATMENTS,
  paymentsList = DEFAULT_PAYMENTS,
  sayadChequesNote = '۲ فقره چک صیادی به مبلغ ۴٬۱۵۰٬۰۰۰ تومان نزد کلینیک',
  totalCost = 38500000,
  totalPaid = 22000000,
  remainingDebt = 16500000,
}: DentifyProInvoiceModalProps) {
  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handlePrint = () => {
    h.tap()
    showToast('info', 'در حال آماده‌سازی نسخه چاپ صورتحساب رسمی...')
    setTimeout(() => {
      window.print()
    }, 300)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      data-testid="dentify-pro-invoice-modal"
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header Matching Photo 2 & 7 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-teal-50/70 via-white to-transparent dark:from-teal-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors press-scale cursor-pointer"
              aria-label="بستن پنجره"
            >
              <X size={20} />
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-2xl bg-[#008ba3] hover:bg-[#007a8f] text-white text-xs font-black shadow-sm transition-all press-scale flex items-center gap-2 cursor-pointer"
            >
              <Printer size={15} />
              <span>چاپ فیش (Print)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2
                id="invoice-modal-title"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
              >
                صدور و چاپ صورتحساب رسمی درمان
              </h2>
              <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                جهت ارائه به بیمار و بیمه‌های تکمیلی
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-[#008ba3] dark:bg-cyan-950 dark:text-cyan-300 flex items-center justify-center shrink-0">
              <Printer size={20} />
            </div>
          </div>
        </div>

        {/* Printable Official Receipt Sheet */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4 print:p-0 print:m-0">
          {/* Clinic & Doctor Official Header (Matching Photo 2) */}
          <div className="p-4 rounded-3xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-start justify-between">
              <div className="text-right">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-teal-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    MD
                  </span>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                    کلینیک تخصصی دندانپزشکی مینادنتال
                  </h3>
                </div>
                <p className="text-2xs sm:text-xs text-slate-600 dark:text-slate-300 font-bold mt-1">
                  {doctorName} • جراح و دندانپزشک (ن.پ: {toPersianDigits(doctorMedicalCode)})
                </p>
              </div>

              <div className="text-left font-mono text-2xs sm:text-xs text-slate-500 dark:text-slate-400 space-y-0.5" dir="ltr">
                <div>
                  <span className="text-slate-400">شماره قبض: </span>
                  <strong className="text-slate-800 dark:text-slate-200">{toPersianDigits(invoiceNumber)}</strong>
                </div>
                <div>
                  <span className="text-slate-400">تاریخ صدور: </span>
                  <strong className="text-slate-800 dark:text-slate-200">{toPersianDigits(issueDate)}</strong>
                </div>
              </div>
            </div>

            {/* Patient Credentials Box (Photo 2 Matching) */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-right">
              <div>
                <span className="text-3xs text-slate-400 block">نام بیمار</span>
                <strong className="text-xs font-black text-slate-900 dark:text-slate-100 mt-0.5 block">
                  {patientName}
                </strong>
              </div>
              <div>
                <span className="text-3xs text-slate-400 block">شماره پرونده</span>
                <strong className="text-xs font-mono font-black text-teal-700 dark:text-teal-300 mt-0.5 block">
                  {patientFileCode}
                </strong>
              </div>
              <div>
                <span className="text-3xs text-slate-400 block">کد ملی</span>
                <strong className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">
                  {toPersianDigits(nationalId)}
                </strong>
              </div>
              <div>
                <span className="text-3xs text-slate-400 block">شماره تماس</span>
                <strong className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">
                  {toPersianDigits(phone)}
                </strong>
              </div>
            </div>
          </div>

          {/* Table: Breakdown of Services & Treatments (Matching Photo 2) */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-teal-800 dark:text-teal-300">
              <FileText size={16} />
              <h4>ریز خدمات و درمان‌های انجام‌شده</h4>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 w-8 text-center">#</th>
                    <th className="py-2.5 px-3 w-16 text-center">دندان</th>
                    <th className="py-2.5 px-3">شرح خدمت دندانپزشکی</th>
                    <th className="py-2.5 px-3 text-center">وضعیت</th>
                    <th className="py-2.5 px-3 text-left">تعرفه (تومان)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {treatmentsList.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-3 text-center font-mono text-slate-400">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                        {item.tooth}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">
                        {item.description}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {item.status === 'in_progress' ? (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-3xs font-black">
                            در حال درمان
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-3xs font-black">
                            تکمیل شده
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-left font-mono font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                        {toPersianDigits(formatCurrency(item.fee))} تومان
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: Payments & POS Receipts (Matching Photo 2) */}
          <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs">
            <h5 className="font-black text-slate-800 dark:text-slate-200">
              پرداختی‌ها و رسید کارتخوان:
            </h5>
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              {paymentsList.map((p, i) => (
                <div key={i} className="flex items-center justify-between font-medium">
                  <span>
                    {p.title} ({toPersianDigits(p.date)})
                  </span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold" dir="ltr">
                    {toPersianDigits(formatCurrency(p.amount))} تومان
                  </span>
                </div>
              ))}
              {sayadChequesNote && (
                <p className="text-2xs font-semibold text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
                  {toPersianDigits(sayadChequesNote)}
                </p>
              )}
            </div>
          </div>

          {/* Big Emerald Gradient Summary Card (Matching Photo 2 & 7) */}
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#00897B] to-[#00695C] text-white shadow-md space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
              <span>مجموع هزینه‌های درمانی:</span>
              <span className="font-mono text-base font-black">
                {toPersianDigits(formatCurrency(totalCost))} تومان
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold opacity-90">
              <span>مجموع دریافتی کلینیک:</span>
              <span className="font-mono text-base font-black">
                {toPersianDigits(formatCurrency(totalPaid))} تومان
              </span>
            </div>
            <div className="pt-2 border-t border-white/20 flex items-center justify-between text-sm sm:text-base font-black">
              <span className="text-amber-200">مانده بدهی بیمار:</span>
              <span className="font-mono text-lg font-black text-amber-200">
                {toPersianDigits(formatCurrency(remainingDebt))} تومان
              </span>
            </div>
          </div>

          {/* Footer note & Stamp Area */}
          <div className="flex items-center justify-between pt-3 text-3xs text-slate-400 border-t border-slate-100 dark:border-slate-800">
            <div className="text-right">
              <p>این صورتحساب توسط سامانه یکپارچه بالینی مینادنتال صادر شده است.</p>
              <p className="mt-0.5">شناسه اصالت الکترونیکی: MD-INV-{toPersianDigits(invoiceNumber)}</p>
            </div>
            <div className="w-28 h-14 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex items-center justify-center text-center p-1 text-slate-400">
              محل امضا و مهر پزشک
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
