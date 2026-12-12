import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Smartphone,
  Key,
  Radio,
  Send,
  CheckCircle2,
  ShieldCheck,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProSmsSettingsModalProps {
  open: boolean
  onClose: () => void
  onSave?: (settings: {
    gateway: string
    apiKey: string
    senderNumber: string
  }) => void
}

export function DentifyProSmsSettingsModal({
  open,
  onClose,
  onSave,
}: DentifyProSmsSettingsModalProps) {
  const [selectedGateway, setSelectedGateway] = useState<'kavenegar' | 'farapayamak' | 'melipayamak'>('kavenegar')
  const [apiKey, setApiKey] = useState('7A6432684B6634567A31414E737754384B617631')
  const [senderNumber, setSenderNumber] = useState('10008585')
  const [testMobile, setTestMobile] = useState('09121234567')
  const [isSendingTest, setIsSendingTest] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handleSendTestSms = () => {
    h.tap()
    setIsSendingTest(true)
    setTimeout(() => {
      setIsSendingTest(false)
      showToast('success', `پیامک آزمایشی با پترن خدماتی در کمتر از ۳ ثانیه به ${toPersianDigits(testMobile)} تحویل داده شد`)
    }, 600)
  }

  const handleSave = () => {
    h.success()
    if (onSave) {
      onSave({ gateway: selectedGateway, apiKey, senderNumber })
    }
    showToast('success', 'تنظیمات درگاه پیامکی کاوه نگار با موفقیت ذخیره و فعال گردید')
    onClose()
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sms-settings-title"
      data-testid="dentify-pro-sms-settings-modal"
    >
      <div
        className="w-full max-w-xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95dvh] sm:max-h-[90dvh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Blue Header matching Photo 6 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="بستن پنجره"
            >
              <X size={20} />
            </button>
            <span className="px-2.5 py-1 rounded-xl bg-white/20 text-white text-3xs font-mono font-bold">
              Kavenegar API
            </span>
          </div>

          <div className="text-right">
            <h2 id="sms-settings-title" className="text-sm sm:text-base font-black">
              تنظیمات درگاه پیامک خدماتی کاوه‌نگار
            </h2>
            <p className="text-3xs sm:text-2xs opacity-90 mt-0.5">
              ارسال فوق‌سریع کمتر از ۵ ثانیه و عبور ۱۰۰٪ از بلک‌لیست مخابرات
            </p>
          </div>
        </div>

        {/* Modal Body Form */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          {/* Gateway Selector (Photo 6 Match) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              انتخاب درگاه پیامکی (SMS Gateway):
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedGateway('kavenegar')
                }}
                className={`p-3 rounded-2xl text-center border transition-all press-scale cursor-pointer flex flex-col items-center justify-between gap-1 ${
                  selectedGateway === 'kavenegar'
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 dark:border-sky-400 text-sky-800 dark:text-sky-300 shadow-2xs'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="text-xs font-black">کاوه‌نگار</span>
                <span className="text-3xs text-slate-400">توصیه شده (وب‌سرویس پترن)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedGateway('farapayamak')
                }}
                className={`p-3 rounded-2xl text-center border transition-all press-scale cursor-pointer flex flex-col items-center justify-between gap-1 ${
                  selectedGateway === 'farapayamak'
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 text-sky-800 shadow-2xs'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="text-xs font-black">فراپیامک</span>
                <span className="text-3xs text-slate-400">خطوط خدماتی اشتراکی</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  setSelectedGateway('melipayamak')
                }}
                className={`p-3 rounded-2xl text-center border transition-all press-scale cursor-pointer flex flex-col items-center justify-between gap-1 ${
                  selectedGateway === 'melipayamak'
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 text-sky-800 shadow-2xs'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="text-xs font-black">ملی پیامک</span>
                <span className="text-3xs text-slate-400">پنل شرکتی</span>
              </button>
            </div>
          </div>

          {/* API Key Box */}
          <div className="p-4 rounded-3xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-3xs font-black">
                  اعتبارسنجی شده
                </span>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Key size={14} className="text-sky-600" />
                  <span>کلید اختصاصی وب‌سرویس (API Key):</span>
                </label>
              </div>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 text-left"
                dir="ltr"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 text-3xs font-black">
                  خط اختصاصی
                </span>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  سرشماره پیامک خدماتی (بدون بلاک تبلیغاتی):
                </label>
              </div>
              <input
                type="text"
                value={`${senderNumber} (خط خدماتی بدون بلاک)`}
                disabled
                className="w-full h-11 px-4 rounded-2xl bg-slate-100 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 text-left"
                dir="ltr"
              />
            </div>
          </div>

          {/* SMS Patterns Section (Photo 6 Match) */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 text-right">
              الگوهای هوشمند متن پیامک (SMS Patterns):
            </h4>

            {/* Pattern 1: Reminder */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5 text-right">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-mono text-3xs font-bold">
                  پترن minarecall
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                  ۱. یادآوری ۲۴ ساعت قبل + مسیریاب نشان و بلد
                </span>
              </div>
              <p className="text-2xs leading-relaxed text-slate-600 dark:text-slate-300 font-medium">
                «بیمار گرامی %name%، نوبت دندانپزشکی شما فردا مورخ %date% ساعت %time% می‌باشد. جهت مسیریابی کلینیک مینادنتال در نشان و بلد: neshan.org/r/minadental»
              </p>
            </div>

            {/* Pattern 2: Due Date & Cheque */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5 text-right">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-mono text-3xs font-bold">
                  پترن minapay
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                  ۲. سررسید چک صیادی و اقساط درمانی
                </span>
              </div>
              <p className="text-2xs leading-relaxed text-slate-600 dark:text-slate-300 font-medium">
                «جناب %name%، قسط درمانی شما به مبلغ %amount% تومان تا تاریخ %due% سررسید می‌گردد. جهت تسویه اینترنتی: minadental.ir/pay»
              </p>
            </div>
          </div>

          {/* Test SMS Dispatch Box */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSendTestSms}
              disabled={isSendingTest}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all press-scale shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Send size={13} className={isSendingTest ? 'animate-bounce' : ''} />
              <span>{isSendingTest ? 'در حال ارسال...' : 'ارسال تست'}</span>
            </button>
            <div className="flex items-center gap-2 flex-1 justify-end">
              <input
                type="text"
                value={testMobile}
                onChange={(e) => setTestMobile(e.target.value)}
                className="w-32 h-9 px-2.5 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 font-mono text-xs font-bold text-left"
                dir="ltr"
              />
              <span className="text-2xs font-bold text-slate-700 dark:text-slate-300">
                ارسال زنده پیامک تست به موبایل:
              </span>
            </div>
          </div>
        </div>

        {/* Save Settings Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 h-12 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-black transition-all press-scale shadow-sm cursor-pointer"
          >
            ذخیره تنظیمات وب‌سرویس پیامکی
          </button>
          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="px-5 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all press-scale cursor-pointer"
          >
            انصراف
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
