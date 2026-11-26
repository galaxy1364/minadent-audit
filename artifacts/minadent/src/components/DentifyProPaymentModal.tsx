import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  CreditCard,
  Receipt,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  FileCheck,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import type { Patient } from '../types'

export interface DentifyProPaymentModalProps {
  open: boolean
  onClose: () => void
  patientId?: string
  patientName?: string
  patientFileCode?: string
  currentDebt?: number
  patients?: Patient[]
  patientDebtMap?: Record<string, number>
  onSuccess?: (payment: {
    patientId?: string
    patientName: string
    method: 'pos' | 'card_to_card' | 'cash'
    amount: number
    referenceNumber: string
    description: string
  }) => void | Promise<void>
}

export function DentifyProPaymentModal({
  open,
  onClose,
  patientId,
  patientName = 'بیمار انتخاب‌نشده',
  patientFileCode = '—',
  currentDebt = 0,
  patients = [],
  patientDebtMap,
  onSuccess,
}: DentifyProPaymentModalProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(patientId || '')
  const [selectedMethod, setSelectedMethod] = useState<'pos' | 'card_to_card' | 'cash'>('pos')
  const [amountStr, setAmountStr] = useState<string>('')
  const [referenceNumber, setReferenceNumber] = useState<string>('')
  const [description, setDescription] = useState<string>('تسویه درمان / بیعانه')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const activePatient =
    patients.length > 0
      ? patients.find((p) => p.id === (selectedPatientId || patientId)) || patients[0]
      : undefined
  const resolvedPatientId = activePatient?.id || patientId
  const resolvedPatientName = activePatient
    ? `${activePatient.first_name} ${activePatient.last_name}`.trim()
    : patientName
  const resolvedFileCode = activePatient?.file_number || patientFileCode
  const resolvedDebt =
    resolvedPatientId && patientDebtMap && resolvedPatientId in patientDebtMap
      ? patientDebtMap[resolvedPatientId]
      : currentDebt

  const amountNumber = parseInt(amountStr.replace(/[^0-9]/g, ''), 10) || 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (patients.length > 0 && !resolvedPatientId) {
      showToast('error', 'لطفاً بیمار را انتخاب کنید')
      return
    }
    if (amountNumber <= 0) {
      showToast('error', 'لطفاً مبلغ پرداختی معتبر وارد کنید')
      return
    }

    h.success()
    setIsSubmitting(true)
    try {
      if (onSuccess) {
        await onSuccess({
          patientId: resolvedPatientId,
          patientName: resolvedPatientName,
          method: selectedMethod,
          amount: amountNumber,
          referenceNumber,
          description,
        })
      }
      showToast('success', `تراکنش ${toPersianDigits(formatCurrency(amountNumber))} تومانی با موفقیت در صندوق ثبت شد`)
      setAmountStr('')
      setReferenceNumber('')
      onClose()
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا در ثبت پرداخت')
    } finally {
      setIsSubmitting(false)
    }
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-payment-modal-title"
      data-testid="dentify-pro-payment-modal"
    >
      <div
        className="w-full max-w-lg clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] sm:max-h-[85dvh] pb-safe transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header Matching Photo 1 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-emerald-50/70 via-white to-transparent dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Receipt size={22} />
            </div>
            <div className="text-right">
              <h2
                id="pos-payment-modal-title"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
              >
                ثبت پرداخت بیمار (کارتخوان POS / نقد)
              </h2>
              <p className="text-2xs sm:text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">
                صندوق و تسویه حساب مطب
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors press-scale cursor-pointer touch-manipulation"
            aria-label="بستن پنجره"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          {/* Patient Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              انتخاب بیمار
            </label>
            <div className="relative">
              {patients.length > 0 ? (
                <select
                  aria-label="انتخاب بیمار"
                  value={resolvedPatientId || ''}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="w-full min-h-[44px] h-12 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.first_name} ${p.last_name}${p.file_number ? ` (${p.file_number})` : ''}`}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  disabled
                  aria-label="بیمار انتخاب‌شده"
                  className="w-full min-h-[44px] h-12 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100 appearance-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60"
                >
                  <option>{`${resolvedPatientName} (${resolvedFileCode})`}</option>
                </select>
              )}
            </div>
          </div>

          {/* Payment Method Selector (Photo 1 Matching 3-Pills) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              روش پرداخت
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedMethod('pos')
                }}
                className={`py-3 px-2 rounded-2xl text-xs font-black transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedMethod === 'pos'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <CreditCard size={15} />
                <span>دستگاه POS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedMethod('card_to_card')
                }}
                className={`py-3 px-2 rounded-2xl text-xs font-black transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedMethod === 'card_to_card'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <ArrowRightLeft size={15} />
                <span>کارت به کارت</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedMethod('cash')
                }}
                className={`py-3 px-2 rounded-2xl text-xs font-black transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedMethod === 'cash'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Banknote size={15} />
                <span>وجه نقد</span>
              </button>
            </div>
          </div>

          {/* Amount Input with Words Equivalent (Photo 1 Match) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              مبلغ پرداختی (تومان)
            </label>
            <input
              type="text"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full h-12 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left font-mono text-base font-black text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              dir="ltr"
            />
            <p className="text-2xs sm:text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-1 text-right">
              معادل: {toPersianDigits(formatCurrency(amountNumber))} تومان
            </p>
          </div>

          {/* Transaction / Reference Number */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              شماره پیگیری / ارجاع تراکنش
            </label>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full min-h-[44px] h-12 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left font-mono text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              dir="ltr"
              placeholder="شماره پیگیری تراکنش"
            />
          </div>

          {/* For Treatment / Purpose */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              بابت درمان
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[44px] h-12 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-right text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="تسویه درمان / بیعانه"
            />
          </div>

          {/* Current Debt Badge Info */}
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-center justify-between text-2xs font-bold text-amber-800 dark:text-amber-200">
            <span>مانده بدهی فعلی پرونده:</span>
            <span className="font-mono text-xs font-black">
              {toPersianDigits(formatCurrency(resolvedDebt))} تومان
            </span>
          </div>

          {/* Action Buttons (Photo 1 Match) */}
          <div className="pt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 h-12 rounded-2xl bg-[#0D9467] hover:bg-[#0b8058] active:scale-98 text-white font-black text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <FileCheck size={18} />
              <span>{isSubmitting ? 'در حال ثبت...' : 'ثبت تراکنش و کسر از بدهی'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="px-6 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all press-scale cursor-pointer"
            >
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
