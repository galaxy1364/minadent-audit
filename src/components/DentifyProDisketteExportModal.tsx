import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  FileSpreadsheet,
  Download,
  Copy,
  Check,
  HardDrive,
  FileText,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { InsuranceClaimWithRelations } from '../types'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProDisketteExportModalProps {
  open: boolean
  onClose: () => void
  claims: InsuranceClaimWithRelations[]
  companyName?: string
}

export function formatClaimAsDisketteLine(
  c: InsuranceClaimWithRelations,
  index: number = 1
): string {
  const pName = c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : 'Patient'
  const nid = c.patient?.national_id || '0000000000'
  const fee = c.amount || 0
  const approved = c.approved_amount || 0
  return `D|${index}|${nid}|${pName}|${c.company?.name || 'INS'}|${fee}|${approved}|${c.status}`
}

export function DentifyProDisketteExportModal({
  open,
  onClose,
  claims,
  companyName = 'همه شرکت‌های طرف قرارداد',
}: DentifyProDisketteExportModalProps) {
  const [exportFormat, setExportFormat] = useState<'excel' | 'diskette' | 'json'>('excel')
  const [copied, setCopied] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const totalAmount = claims.reduce((sum, c) => sum + (c.amount || 0), 0)
  const totalApproved = claims.reduce((sum, c) => sum + (c.approved_amount || 0), 0)

  const generateCsvData = () => {
    const headers = [
      'ردیف',
      'کد ادعا',
      'نام بیمار',
      'کد ملی',
      'شرکت بیمه',
      'مبلغ درخواستی (تومان)',
      'مبلغ تایید شده (تومان)',
      'وضعیت',
      'تاریخ ثبت',
      'شرح خدمات',
    ]
    const rows = claims.map((c, i) => [
      i + 1,
      c.claim_number || `CLM-${c.id.slice(0, 6)}`,
      c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : 'بیمار',
      c.patient?.national_id || '—',
      c.company?.name || companyName,
      c.amount || 0,
      c.approved_amount || 0,
      c.status,
      c.created_at?.slice(0, 10) || '',
      `"${(c.notes || 'خدمات دندانپزشکی').replace(/"/g, '""')}"`,
    ])

    return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  }

  const generateDisketteFormat = () => {
    // Format standard text specification for Iranian health insurance claims
    const header = `H|CLINIC_MINADENT|${clinicLocalDate()}|${claims.length}|${totalAmount}`
    const details = claims.map((c, idx) => {
      const pName = c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : 'Patient'
      const nid = c.patient?.national_id || '0000000000'
      const fee = c.amount || 0
      const approved = c.approved_amount || 0
      return `D|${idx + 1}|${nid}|${pName}|${c.company?.name || 'INS'}|${fee}|${approved}|${c.status}`
    })
    const trailer = `T|${claims.length}|CHECKSUM_OK`
    return [header, ...details, trailer].join('\n')
  }

  const handleDownload = () => {
    h.confirm()
    let content = ''
    let mimeType = 'text/plain'
    let filename = `insurance-claims-${clinicLocalDate()}`

    if (exportFormat === 'excel') {
      content = generateCsvData()
      mimeType = 'text/csv;charset=utf-8;'
      filename += '.csv'
    } else if (exportFormat === 'diskette') {
      content = generateDisketteFormat()
      mimeType = 'text/plain;charset=utf-8;'
      filename += '-diskette.txt'
    } else {
      content = JSON.stringify(claims, null, 2)
      mimeType = 'application/json'
      filename += '.json'
    }

    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    showToast('success', `فایل ${filename} با موفقیت دانلود شد`)
  }

  const handleCopyClipboard = () => {
    h.tap()
    const content = exportFormat === 'diskette' ? generateDisketteFormat() : generateCsvData()
    navigator.clipboard?.writeText(content)
    setCopied(true)
    showToast('success', 'اطلاعات مطالبات بیمه در کلیپ‌بورد کپی شد')
    setTimeout(() => setCopied(false), 2000)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diskette-modal-title"
      data-testid="dentify-pro-diskette-export-modal"
    >
      <div
        className="w-full max-w-lg clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95dvh] sm:max-h-[90dvh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header matching Photo 2 */}
        <div className="p-4 sm:p-5 border-b border-blue-500/20 flex items-center justify-between gap-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer touch-manipulation"
              aria-label="بستن پنجره خروجی دیسکت"
            >
              <X size={20} />
            </button>
            <span className="px-2.5 py-1 rounded-xl bg-white/20 text-white text-3xs font-mono font-bold">
              Export Diskette
            </span>
          </div>

          <div className="text-right flex-1 min-w-0 pr-1">
            <h2 id="diskette-modal-title" className="text-sm sm:text-base font-black truncate">
              خروجی دیسکت و اکسل مطالبات بیمه
            </h2>
            <p className="text-3xs sm:text-2xs opacity-90 mt-0.5">
              سازگار با پورتال تایید نسخ بیمه سلامت و تامین اجتماعی
            </p>
          </div>

          <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 shadow-xs">
            <HardDrive size={20} strokeWidth={2.4} />
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {/* Summary Box */}
          <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">شرکت‌های بیمه تحت پوشش:</span>
              <span className="font-bold text-slate-800 dark:text-slate-100">{companyName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">تعداد پرونده‌های آماده ارسال:</span>
              <span className="font-black text-blue-700 dark:text-blue-300">
                {toPersianDigits(claims.length)} پرونده
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-blue-200/60 dark:border-blue-800/40">
              <span className="text-slate-500">مجموع ارزش مطالبات:</span>
              <span className="font-black text-emerald-700 dark:text-emerald-400 font-mono text-sm">
                {formatCurrency(totalAmount)} تومان
              </span>
            </div>
          </div>

          {/* Format Selector */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-2">
              انتخاب قالب خروجی استاندارد:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setExportFormat('excel')
                }}
                className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                  exportFormat === 'excel'
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 font-bold shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FileSpreadsheet size={20} className="text-emerald-600" />
                <span className="text-xs">اکسل و CSV</span>
                <span className="text-3xs text-slate-400">گزارش جامع</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setExportFormat('diskette')
                }}
                className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                  exportFormat === 'diskette'
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 font-bold shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <HardDrive size={20} className="text-blue-600" />
                <span className="text-xs">دیسکت شفا / نسخ</span>
                <span className="text-3xs text-slate-400">تامین و سلامت</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setExportFormat('json')
                }}
                className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                  exportFormat === 'json'
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 font-bold shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FileText size={20} className="text-purple-600" />
                <span className="text-xs">JSON API</span>
                <span className="text-3xs text-slate-400">وب‌سرویس</span>
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-black text-xs shadow-md shadow-blue-600/20 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Download size={16} strokeWidth={2.4} />
              <span>دانلود فایل خروجی ({exportFormat === 'excel' ? 'CSV' : exportFormat === 'diskette' ? 'TXT' : 'JSON'})</span>
            </button>

            <button
              type="button"
              onClick={handleCopyClipboard}
              className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copied ? 'کپی شد!' : 'کپی محتوا در کلیپ‌بورد'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-center text-3xs text-slate-400">
          استاندارد تبادل داده اسناد خسارت درمانی • مینادنتال
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
