import React, { useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  BookOpen,
  Search,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Filter,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentalTariffCode {
  code: string
  title: string
  category: 'diagnostic' | 'restorative' | 'endo' | 'surgery' | 'prostho' | 'perio'
  categoryName: string
  kValue: number
  standardFee: number
  description: string
}

export const NATIONAL_TARIFF_CODES: DentalTariffCode[] = [
  {
    code: '901005',
    title: 'معاینه، تشخیص و ثبت پرونده سلامت دهان و دندان',
    category: 'diagnostic',
    categoryName: 'تشخیصی',
    kValue: 2.0,
    standardFee: 350000,
    description: 'معاینه با پروب، آینه، ثبت چارت پالمر/FDI و ارزیابی ریسک پوسیدگی',
  },
  {
    code: '901025',
    title: 'رادیوگرافی پری‌اپیکال دیجیتال (تک گرافی PA)',
    category: 'diagnostic',
    categoryName: 'تشخیصی',
    kValue: 1.5,
    standardFee: 220000,
    description: 'تصویربرداری موازی با سنسور RVG فسفرپلیت دیجیتال',
  },
  {
    code: '901040',
    title: 'رادیوگرافی پانورامیک دیجیتال فک و صورت (OPG)',
    category: 'diagnostic',
    categoryName: 'تشخیصی',
    kValue: 3.2,
    standardFee: 550000,
    description: 'بررسی لندمارک‌های آناتومیک فک، سینوس‌ها و موقعیت دندان‌های نهفته',
  },
  {
    code: '901115',
    title: 'جرم‌گیری کامل دو فک و اولتراسونیک پروفیلاکسی',
    category: 'perio',
    categoryName: 'پریو و بهداشت',
    kValue: 4.8,
    standardFee: 850000,
    description: 'حذف پلاک و جرم‌های سوپرا و ساب ژینژیوال با قلم پیزو التراسونیک',
  },
  {
    code: '901140',
    title: 'بروساژ و پولیش کامل دندان‌های دو فک',
    category: 'perio',
    categoryName: 'پریو و بهداشت',
    kValue: 2.2,
    standardFee: 400000,
    description: 'حذف استین‌های خارجی با خمیر پروفیلاکسی و کاپ رابری',
  },
  {
    code: '901205',
    title: 'ترمیم کامپوزیت یک سطحی قدامی یا خلفی',
    category: 'restorative',
    categoryName: 'ترمیمی',
    kValue: 6.5,
    standardFee: 1400000,
    description: 'پاکسازی پوسیدگی، اچ، باندینگ نسل هشتم و کیور لایه‌ای نانوهیبرید',
  },
  {
    code: '901210',
    title: 'ترمیم کامپوزیت دو سطحی (کلاس II / MO / DO)',
    category: 'restorative',
    categoryName: 'ترمیمی',
    kValue: 8.5,
    standardFee: 1950000,
    description: 'بازسازی نقطه تماس اینترپروگزیمال با ماتریکس سکشنال و وج چوبی',
  },
  {
    code: '901215',
    title: 'ترمیم کامپوزیت سه سطحی MOD یا بازسازی وسیع تاج',
    category: 'restorative',
    categoryName: 'ترمیمی',
    kValue: 11.0,
    standardFee: 2400000,
    description: 'بیلداپ ساختاری تاج دندان‌های اندو شده یا کاویتی‌های وسیع تخریب‌شده',
  },
  {
    code: '901305',
    title: 'درمان ریشه تخصصی دندان تک‌کانال (اندو قدامی)',
    category: 'endo',
    categoryName: 'درمان ریشه',
    kValue: 12.0,
    standardFee: 2600000,
    description: 'دسترسی، تعیین طول کارکرد با اپکس‌لوکیتور، شیپینگ روتاری و آبچوریشن گوتاپرکا',
  },
  {
    code: '901310',
    title: 'درمان ریشه دندان دو کانال (اندو پرمولر)',
    category: 'endo',
    categoryName: 'درمان ریشه',
    kValue: 14.5,
    standardFee: 3100000,
    description: 'آماده‌سازی کانال‌های باکال و لینگوال، شستشو با NaOCl فعال‌شده',
  },
  {
    code: '901315',
    title: 'درمان ریشه دندان سه کانال و بیشتر (اندو مولر)',
    category: 'endo',
    categoryName: 'درمان ریشه',
    kValue: 17.5,
    standardFee: 3800000,
    description: 'پیدا کردن MB2، پاکسازی سیستم پیچیده کانال‌های مولر و مهر و موم آپیکال',
  },
  {
    code: '901405',
    title: 'خارج کردن دندان خلفی / قدامی غیرجراحی (کشیدن)',
    category: 'surgery',
    categoryName: 'جراحی فک و دهان',
    kValue: 4.0,
    standardFee: 750000,
    description: 'سندسموتومی، لق کردن الواتوری و خارج کردن تروماتیک مینیمال',
  },
  {
    code: '901420',
    title: 'جراحی خارج کردن دندان عقل نهفته در استخوان',
    category: 'surgery',
    categoryName: 'جراحی فک و دهان',
    kValue: 14.0,
    standardFee: 3200000,
    description: 'فلپ موکوپریوستال، استئوتومی استخوان با سرم خنک‌کننده، ادنتوسکشنی و بخیه',
  },
  {
    code: '901505',
    title: 'جراحی کاشت فیکسچر ایمپلنت دندانی داخل استخوان',
    category: 'surgery',
    categoryName: 'ایمپلنت',
    kValue: 35.0,
    standardFee: 18000000,
    description: 'دریلینگ ترتیبی استئوتومی، تورک نشاندن فیکسچر تیتانیومی و بستن کاوراسکرو',
  },
  {
    code: '901525',
    title: 'روکش تمام سرامیک زیرکونیا مولتی‌لیر روی ایمپلنت / دندان',
    category: 'prostho',
    categoryName: 'پروتز ثابت',
    kValue: 18.0,
    standardFee: 6500000,
    description: 'اسکن یا قالب‌گیری ایمپرشن، طراحی CAD/CAM، تفجوشی زیرکونیا و سمنتیشن رزینی',
  },
]

export interface DentifyProTariffBookletModalProps {
  open: boolean
  onClose: () => void
  onSelectCode?: (code: DentalTariffCode) => void
}

export const DENTAL_NATIONAL_TARIFF_CODES = NATIONAL_TARIFF_CODES

export function DentifyProTariffBookletModal({
  open,
  onClose,
  onSelectCode,
}: DentifyProTariffBookletModalProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const categories = useMemo(() => [
    { id: 'all', name: 'همه کدها' },
    { id: 'diagnostic', name: 'تشخیصی و گرافی' },
    { id: 'restorative', name: 'ترمیمی و کامپوزیت' },
    { id: 'endo', name: 'درمان ریشه (اندو)' },
    { id: 'perio', name: 'پریو و بهداشت' },
    { id: 'surgery', name: 'جراحی و ایمپلنت' },
    { id: 'prostho', name: 'پروتز و روکش' },
  ], [])

  const filteredCodes = useMemo(() => {
    return NATIONAL_TARIFF_CODES.filter((item) => {
      const matchCat = selectedCategory === 'all' || item.category === selectedCategory
      const q = searchQuery.trim().toLowerCase()
      const matchQuery =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      return matchCat && matchQuery
    })
  }, [searchQuery, selectedCategory])

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const handleCopyCode = (code: string) => {
    h.tap()
    navigator.clipboard?.writeText(code)
    setCopiedCode(code)
    showToast('success', `کد ملی تعرفه ${code} کپی شد`)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tariff-booklet-title"
      data-testid="dentify-pro-tariff-booklet-modal"
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95dvh] sm:max-h-[90dvh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header matching Photo 2 */}
        <div className="p-4 sm:p-5 border-b border-blue-500/20 flex items-center justify-between gap-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="بستن کتابچه تعرفه"
            >
              <X size={20} />
            </button>
            <span className="px-2.5 py-1 rounded-xl bg-white/20 text-white text-3xs font-mono font-bold">
              RVU Dental Codes
            </span>
          </div>

          <div className="text-right flex-1 min-w-0 pr-1">
            <h2 id="tariff-booklet-title" className="text-sm sm:text-base font-black truncate">
              کتابچه کدهای تعرفه ملی ارزش نسبی سلامت
            </h2>
            <p className="text-3xs sm:text-2xs opacity-90 mt-0.5">
              کدهای استاندارد وزارت بهداشت و بیمه‌های پایه و تکمیلی درمان
            </p>
          </div>

          <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen size={20} strokeWidth={2.4} />
          </div>
        </div>

        {/* Search & Filter Strip */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div className="relative">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با عنوان خدمت یا کد ۶ رقمی..."
              className="w-full pr-10 pl-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  h.tap()
                  setSelectedCategory(c.id)
                }}
                className={`px-3 py-1.5 rounded-full text-3xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategory === c.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Code List Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-2.5">
          {filteredCodes.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              کد تعرفه‌ای منطبق با جستجوی شما یافت نشد
            </div>
          ) : (
            filteredCodes.map((item) => {
              const isCopied = copiedCode === item.code
              return (
                <div
                  key={item.code}
                  className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs hover:shadow-sm hover:border-blue-300/80 transition-all flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-right flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-mono font-black text-blue-700 dark:text-blue-400 text-xs px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
                          کد: {toPersianDigits(item.code)}
                        </span>
                        <span className="text-3xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {item.categoryName}
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                        {item.title}
                      </h4>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyCode(item.code)}
                      className={`px-2.5 py-1.5 rounded-xl border text-3xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                        isCopied
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                      title="کپی کد جهت درج در سند بیمه"
                    >
                      {isCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      <span>{isCopied ? 'کپی شد' : 'کپی کد'}</span>
                    </button>
                  </div>

                  <p className="text-3xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.description}
                  </p>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800 text-3xs">
                    <span className="text-slate-500">
                      ضریب کا (K): <strong className="font-mono font-black text-slate-700 dark:text-slate-200">{toPersianDigits(item.kValue)}</strong>
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 font-bold">
                      تعرفه مصوب پایه: <strong className="font-mono font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(item.standardFee)} تومان</strong>
                    </span>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-3xs text-slate-500">
          <span>تعداد کدهای مصوب: {toPersianDigits(NATIONAL_TARIFF_CODES.length)} خدمت</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
          >
            بستن کتابچه
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
