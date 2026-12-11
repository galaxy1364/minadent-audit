import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  QrCode,
  Smartphone,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Shield,
  FileCheck,
} from 'lucide-react'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProQrKioskModalProps {
  open: boolean
  onClose: () => void
  clinicName?: string
  waitingRoomUrl?: string
}

export function DentifyProQrKioskModal({
  open,
  onClose,
  clinicName = 'کلینیک دندانپزشکی مینادنتال',
  waitingRoomUrl = 'https://minadent-audit.vercel.app/kiosk/admit',
}: DentifyProQrKioskModalProps) {
  const [syncedCount, setSyncedCount] = useState<number>(3)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handlePullKioskForm = () => {
    h.tap()
    setIsRefreshing(true)
    setTimeout(() => {
      setIsRefreshing(false)
      setSyncedCount((prev) => prev + 1)
      showToast('success', 'یک فرم جدید خودپذیرش از کیوسک سالن انتظار دریافت گردید')
    }, 600)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-kiosk-modal-title"
      data-testid="dentify-pro-qr-kiosk-modal"
    >
      <div
        className="w-full max-w-md clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] sm:max-h-[85dvh] pb-safe transition-transform animate-slide-up text-center"
        dir="rtl"
      >
        {/* Header matching Photo 9 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-purple-50/70 via-indigo-50/40 to-transparent dark:from-purple-950/30 dark:via-slate-900/80 dark:to-transparent">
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

          <div className="text-right">
            <h2
              id="qr-kiosk-modal-title"
              className="text-base font-black text-slate-900 dark:text-slate-100"
            >
              کیوسک دیجیتال خودپذیرش سالن انتظار
            </h2>
            <p className="text-2xs text-purple-700 dark:text-purple-300 font-bold mt-0.5">
              اسکن QR توسط بیمار و تکمیل خودکار پرونده
            </p>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-5 flex flex-col items-center">
          {/* Stylized QR Code Box with MINA Badge */}
          <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border-2 border-dashed border-purple-300 dark:border-purple-800 relative group shadow-inner">
            <div className="w-52 h-52 bg-white rounded-2xl p-3 shadow-md relative flex items-center justify-center">
              {/* Detailed Stylized SVG QR Code */}
              <svg viewBox="0 0 100 100" className="w-full h-full text-slate-900">
                {/* 3 Corner squares */}
                <rect x="5" y="5" width="28" height="28" rx="4" fill="currentColor" />
                <rect x="9" y="9" width="20" height="20" rx="2" fill="white" />
                <rect x="13" y="13" width="12" height="12" rx="1" fill="#6E42B0" />

                <rect x="67" y="5" width="28" height="28" rx="4" fill="currentColor" />
                <rect x="71" y="9" width="20" height="20" rx="2" fill="white" />
                <rect x="75" y="13" width="12" height="12" rx="1" fill="#6E42B0" />

                <rect x="5" y="67" width="28" height="28" rx="4" fill="currentColor" />
                <rect x="9" y="71" width="20" height="20" rx="2" fill="white" />
                <rect x="13" y="75" width="12" height="12" rx="1" fill="#6E42B0" />

                {/* Random Pattern Dots */}
                <circle cx="45" cy="15" r="3" fill="currentColor" />
                <circle cx="55" cy="20" r="3" fill="currentColor" />
                <circle cx="40" cy="28" r="3" fill="currentColor" />
                <circle cx="60" cy="28" r="3" fill="currentColor" />

                <circle cx="15" cy="45" r="3" fill="currentColor" />
                <circle cx="25" cy="55" r="3" fill="currentColor" />
                <circle cx="28" cy="40" r="3" fill="currentColor" />

                <circle cx="75" cy="45" r="3" fill="currentColor" />
                <circle cx="85" cy="55" r="3" fill="currentColor" />
                <circle cx="70" cy="60" r="3" fill="currentColor" />

                <circle cx="45" cy="75" r="3" fill="currentColor" />
                <circle cx="55" cy="85" r="3" fill="currentColor" />
                <circle cx="65" cy="70" r="3" fill="currentColor" />
                <circle cx="40" cy="88" r="3" fill="currentColor" />
              </svg>

              {/* Central MINA Pill Emblem */}
              <div className="absolute inset-0 m-auto w-12 h-12 rounded-xl bg-[#6E42B0] text-white flex flex-col items-center justify-center font-black shadow-lg border-2 border-white">
                <span className="text-3xs tracking-wider">MINA</span>
                <span className="text-4xs font-normal">DENT</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-2 text-2xs font-bold text-slate-600 dark:text-slate-300">
              <Smartphone size={14} className="text-purple-600" />
              <span>اسکن با دوربین گوشی موبایل بیمار</span>
            </div>
          </div>

          {/* Instructions Box */}
          <div className="w-full text-right p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/50 space-y-1.5 text-2xs text-purple-900 dark:text-purple-200 font-medium">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles size={14} className="text-purple-600 shrink-0" />
              <span>پذیرش بدون نیاز به حضور منشی</span>
            </div>
            <p className="leading-relaxed">
              بیمار با اسکن این بارکد روی تبلت سالن انتظار یا استند پذیرش، اطلاعات هویتی و سوابق پزشکی خود را ثبت کرده و بلافاصله پرونده صادر می‌گردد.
            </p>
          </div>

          {/* Sync Stats */}
          <div className="flex items-center justify-between w-full px-2 text-xs font-bold text-slate-600 dark:text-slate-400">
            <span>فرم‌های پذیرش امروز:</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono font-black">
              {toPersianDigits(syncedCount)} پذیرش تکمیل شده
            </span>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePullKioskForm}
            disabled={isRefreshing}
            className="flex-1 h-11 rounded-2xl bg-[#6E42B0] hover:bg-[#5D3EA8] text-white text-xs font-black shadow-sm transition-all press-scale flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isRefreshing ? 'در حال همگام‌سازی...' : 'دریافت آنی فرم بیمار از کیوسک'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="px-5 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all press-scale cursor-pointer"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
