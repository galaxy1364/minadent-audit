import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Megaphone,
  Plus,
  Send,
  Copy,
  Gift,
  Users,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentifyProCampaignsModalProps {
  open: boolean
  onClose: () => void
  onSendBulkSms?: (campaignId: string) => void
}

interface Campaign {
  id: string
  title: string
  couponCode: string
  targetGroup: string
  targetCount: number
  discountPercent: number
  convertedPatients: number
  revenueEarned: number
  smsText: string
  expiryDate: string
  status: 'running' | 'completed'
}

const INITIAL_CAMPAIGNS: Campaign[] = [
  {
    id: 'c1',
    title: 'جشنواره لبخند طلایی (کامپوزیت و لمینت زیبایی)',
    couponCode: 'MINA-SMILE',
    targetGroup: 'بیماران متقاضی زیبایی و ونیر',
    targetCount: 340,
    discountPercent: 15,
    convertedPatients: 28,
    revenueEarned: 84000000,
    smsText:
      'سلام [نام] عزیز؛ جشنواره پاییزه زیبایی مینادنتال آغاز شد! تا پایان آبان با ۱۵٪ تخفیف ویژه روی کامپوزیت IPS و لمینت سرامیکی در خدمتتان هستیم. رزرو وقت: ۰۲۱۸۸۲۲۳۲۴۴',
    expiryDate: '۱۴۰۲/۰۸/۳۰',
    status: 'running',
  },
  {
    id: 'c2',
    title: 'تبریک تولد بیماران متولد آبان‌ماه',
    couponCode: 'BDAY-ABAN',
    targetGroup: 'متولدین ماه جاری',
    targetCount: 42,
    discountPercent: 25,
    convertedPatients: 16,
    revenueEarned: 32000000,
    smsText:
      'زادروزتان فرخنده باد! هدیه کلینیک دندانپزشکی مینادنتال به شما: جرم‌گیری و بروساژ رایگان یا ۲۵٪ تخفیف کلیه خدمات تا پایان ماه تولدتان. کد هدیه: BDAY-ABAN',
    expiryDate: '۱۴۰۲/۰۸/۳۰',
    status: 'running',
  },
]

export function DentifyProCampaignsModal({
  open,
  onClose,
  onSendBulkSms,
}: DentifyProCampaignsModalProps) {
  const [activeTab, setActiveTab] = useState<'promotions' | 'birthday' | 'recall'>('promotions')
  const [campaigns, setCampaigns] = useState<Campaign[]>(INITIAL_CAMPAIGNS)
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)

  // New Campaign Form State (Matching Photo 5)
  const [newTitle, setNewTitle] = useState('')
  const [newDiscount, setNewDiscount] = useState('15')
  const [newCoupon, setNewCoupon] = useState('MINA-SPECIAL')
  const [newTarget, setNewTarget] = useState('همه بیماران کلینیک (۶۰ مخاطب)')
  const [newSmsText, setNewSmsText] = useState(
    'سلام [نام] گرامی؛ تخفیف ویژه کلینیک مینادنتال به مناسبت جشنواره لبخند. جهت رزرو با ما تماس بگیرید.'
  )

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, () => {
    if (isNewModalOpen) setIsNewModalOpen(false)
    else onClose()
  })

  if (!open) return null

  const handleCopyCode = (code: string) => {
    h.tap()
    navigator.clipboard?.writeText(code)
    showToast('success', `کد تخفیف ${code} در کلیپ‌بورد کپی شد`)
  }

  const handleSendGroupSms = (c: Campaign) => {
    h.select()
    showToast('info', `در حال ارسال پیامک گروهی به ${toPersianDigits(c.targetCount)} بیمار...`)
    setTimeout(() => {
      showToast('success', `پیامک جشنواره به تمام مخاطبان هدف با موفقیت دیسپچ شد`)
      if (onSendBulkSms) onSendBulkSms(c.id)
    }, 800)
  }

  const handleCreateCampaignSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) {
      showToast('error', 'لطفاً عنوان جشنواره را وارد نمایید')
      return
    }

    h.success()
    const newCamp: Campaign = {
      id: `c-${Date.now()}`,
      title: newTitle,
      couponCode: newCoupon || 'MINA-PROMO',
      targetGroup: newTarget,
      targetCount: 60,
      discountPercent: parseInt(newDiscount, 10) || 15,
      convertedPatients: 0,
      revenueEarned: 0,
      smsText: newSmsText,
      expiryDate: '۱۴۰۲/۰۹/۳۰',
      status: 'running',
    }

    setCampaigns([newCamp, ...campaigns])
    setIsNewModalOpen(false)
    setNewTitle('')
    showToast('success', 'کمپین تبلیغاتی جدید با موفقیت فعال و ذخیره گردید')
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaigns-modal-title"
      data-testid="dentify-pro-campaigns-modal"
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header matching Photo 6 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-pink-50/70 via-white to-transparent dark:from-pink-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={() => {
                h.pop()
                setIsNewModalOpen(true)
              }}
              className="px-4 py-2 rounded-2xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-black shadow-sm transition-all press-scale flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} strokeWidth={2.4} />
              <span>کمپین جدید</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2
                id="campaigns-modal-title"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
              >
                تبلیغات و کمپین‌های کلینیک
              </h2>
              <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                جشنواره‌ها، باشگاه وفاداری، تبریک تولد و بازاریابی
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-pink-100 dark:bg-pink-950/50 text-[#E11D48] flex items-center justify-center shrink-0 shadow-2xs">
              <Megaphone size={22} />
            </div>
          </div>
        </div>

        {/* 3 Horizontal Tabs (Photo 6 Match) */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('promotions')
            }}
            className={`px-4 py-2 rounded-2xl text-xs font-black transition-all press-scale flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'promotions'
                ? 'bg-[#E11D48] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Megaphone size={14} />
            <span>جشنواره‌های پیامکی ({toPersianDigits(campaigns.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('birthday')
            }}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all press-scale flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'birthday'
                ? 'bg-[#E11D48] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Gift size={14} />
            <span>هدیه تولد بیماران</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setActiveTab('recall')
            }}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all press-scale flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'recall'
                ? 'bg-[#E11D48] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Users size={14} />
            <span>فراخوان دوره‌ای</span>
          </button>
        </div>

        {/* Modal Body: Campaign Cards */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-3.5 hover:border-pink-200 dark:hover:border-pink-900 transition-all"
            >
              {/* Top Row: Title, Coupon badge, Status */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-3xs font-black">
                    در حال اجرا
                  </span>
                  <span className="px-3 py-0.5 rounded-xl bg-pink-50 dark:bg-pink-950/40 border border-pink-200/80 text-[#E11D48] font-mono text-xs font-black">
                    {camp.couponCode}
                  </span>
                </div>

                <div className="text-right flex-1">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 leading-snug">
                    {camp.title}
                  </h3>
                  <p className="text-3xs sm:text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مخاطبان هدف: {camp.targetGroup} ({toPersianDigits(camp.targetCount)} نفر)
                  </p>
                </div>
              </div>

              {/* 3 Metrics Chips Row (Photo 6 Match) */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-3xs text-slate-400 block">تخفیف جشنواره</span>
                  <strong className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 mt-0.5 block">
                    {toPersianDigits(camp.discountPercent)}٪
                  </strong>
                </div>

                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-3xs text-slate-400 block">بیماران جذب‌شده</span>
                  <strong className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                    {toPersianDigits(camp.convertedPatients)} نفر
                  </strong>
                </div>

                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-3xs text-slate-400 block">درآمد حاصله</span>
                  <strong className="text-xs sm:text-sm font-mono font-black text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {toPersianDigits(formatCurrency(camp.revenueEarned))} تومان
                  </strong>
                </div>
              </div>

              {/* SMS Text Box */}
              <div className="p-3.5 rounded-2xl bg-pink-50/50 dark:bg-pink-950/20 border border-pink-100 dark:border-pink-900/40 text-right space-y-1">
                <span className="text-3xs font-black text-[#E11D48] block">متن پیامک ارسالی:</span>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                  {camp.smsText}
                </p>
              </div>

              {/* Action Footer: Expiry, Copy, Send */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendGroupSms(camp)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-black text-xs transition-all press-scale flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Send size={13} />
                    <span>ارسال گروهی پیامک</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(camp.couponCode)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-2xs transition-all press-scale flex items-center gap-1 cursor-pointer"
                  >
                    <Copy size={12} />
                    <span>کپی کد</span>
                  </button>
                </div>

                <span className="text-3xs text-slate-400 font-mono">
                  مهلت اعتبار: {toPersianDigits(camp.expiryDate)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Sub-modal: New Campaign Creation (Matching Photo 5) */}
        {isNewModalOpen && (
          <div
            className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-lg clinical-bento-card rounded-3xl shadow-2xl overflow-hidden animate-slide-up"
              dir="rtl"
            >
              <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-pink-50/70 via-white to-transparent dark:from-pink-950/30 dark:via-slate-900/80 dark:to-transparent">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
                <div className="text-right">
                  <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                    تعریف کمپین تبلیغاتی جدید
                  </h3>
                  <p className="text-2xs text-[#E11D48] font-bold mt-0.5">
                    جشنواره و پیامک تخفیف کلینیک
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateCampaignSubmit} className="p-5 space-y-4 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    عنوان جشنواره یا مناسبت
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="مثال: جشنواره لبخند بهاری / روز دندانپزشک"
                    className="w-full h-11 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      درصد تخفیف
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={newDiscount}
                      onChange={(e) => setNewDiscount(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-center text-xs font-black text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      کد تخفیف (کوپن)
                    </label>
                    <input
                      type="text"
                      value={newCoupon}
                      onChange={(e) => setNewCoupon(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-center text-xs font-black text-[#E11D48] focus:outline-none focus:ring-2 focus:ring-pink-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    مخاطبان هدف
                  </label>
                  <select
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    className="w-full h-11 px-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  >
                    <option value="همه بیماران کلینیک (۶۰ مخاطب)">همه بیماران کلینیک (۶۰ مخاطب)</option>
                    <option value="بیماران متقاضی زیبایی و کامپوزیت (۳۴۰ نفر)">بیماران متقاضی زیبایی و کامپوزیت (۳۴۰ نفر)</option>
                    <option value="بیماران ایمپلنت نیازمند فالوآپ">بیماران ایمپلنت نیازمند فالوآپ</option>
                    <option value="متولدین ماه جاری">متولدین ماه جاری</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    متن پیامک تبلیغاتی
                  </label>
                  <textarea
                    rows={3}
                    value={newSmsText}
                    onChange={(e) => setNewSmsText(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500 resize-none"
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    className="flex-1 h-12 rounded-2xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-black text-xs sm:text-sm transition-all shadow-md cursor-pointer"
                  >
                    ثبت و راه‌اندازی کمپین
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNewModalOpen(false)}
                    className="px-5 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
