import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Layers,
  FileCheck,
  Sparkles,
  Wallet,
  Boxes,
  Bell,
  Camera,
  Megaphone,
  AlertTriangle,
  ChevronDown,
  LayoutGrid,
  Square,
  ArrowUpRight,
  ShieldAlert,
  Pill,
  Calendar,
} from 'lucide-react'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'

export interface DentifyProModulesHubProps {
  onOpenPalmerChart?: () => void
  onOpenCampaigns?: () => void
  onOpenSmsSettings?: () => void
  onOpenPaymentModal?: () => void
  onOpenPrescriptionModal?: () => void
  onOpenImplantProtocolModal?: () => void
  onOpenLabWorkOrderModal?: () => void
  onOpenSelfBooking?: () => void
}

interface ModuleCard {
  id: string
  title: string
  description: string
  path: string
  badgeText: string
  badgeCount?: number
  icon: any
  pastelBg: string
  borderColor: string
  textColor: string
  iconBg: string
  onClickCustom?: () => void
}

export function DentifyProModulesHub({
  onOpenPalmerChart,
  onOpenCampaigns,
  onOpenSmsSettings,
  onOpenPaymentModal,
  onOpenPrescriptionModal,
  onOpenImplantProtocolModal,
  onOpenLabWorkOrderModal,
  onOpenSelfBooking,
}: DentifyProModulesHubProps) {
  const navigate = useNavigate()
  const [layoutMode, setLayoutMode] = useState<'two_column' | 'full_width'>(() => {
    try {
      const stored = localStorage.getItem('minadent-modules-hub-layout')
      return stored === 'full_width' || stored === 'two_column' ? stored : 'two_column'
    } catch {
      return 'two_column'
    }
  })
  const [showAlertDetails, setShowAlertDetails] = useState(false)

  const handleSetLayoutMode = (mode: 'two_column' | 'full_width') => {
    h.select()
    setLayoutMode(mode)
    try {
      localStorage.setItem('minadent-modules-hub-layout', mode)
    } catch {
      // ignore
    }
  }

  const modules: ModuleCard[] = [
    {
      id: 'implants',
      title: 'کاشت ایمپلنت',
      description: 'پروتکل جراحی، ادغام استخوان و قطعات',
      path: '/implants',
      badgeText: '۳ جراحی فعال',
      badgeCount: 3,
      icon: Activity,
      pastelBg: 'bg-[#E0F7FA]/70 dark:bg-cyan-950/30',
      borderColor: 'border-[#B2EBF2] dark:border-cyan-800/60',
      textColor: 'text-cyan-900 dark:text-cyan-200',
      iconBg: 'bg-cyan-600 text-white',
      onClickCustom: onOpenImplantProtocolModal,
    },
    {
      id: 'laboratory',
      title: 'لابراتوار پروتز',
      description: 'سفارش روکش، شید رنگ VITA و QC',
      path: '/laboratory',
      badgeText: '۱ تحویل معوق',
      badgeCount: 1,
      icon: Layers,
      pastelBg: 'bg-[#EDE7F6]/70 dark:bg-indigo-950/30',
      borderColor: 'border-[#D1C4E9] dark:border-indigo-800/60',
      textColor: 'text-indigo-900 dark:text-indigo-200',
      iconBg: 'bg-indigo-600 text-white',
      onClickCustom: onOpenLabWorkOrderModal,
    },
    {
      id: 'cheques',
      title: 'چک صیادی و اقساط',
      description: 'اسناد دریافتنی، تاییدیه صیاد و سررسید',
      path: '/billing',
      badgeText: '۳ چک در صف',
      badgeCount: 3,
      icon: FileCheck,
      pastelBg: 'bg-[#FFF8E1]/80 dark:bg-amber-950/30',
      borderColor: 'border-[#FFE082] dark:border-amber-800/60',
      textColor: 'text-amber-900 dark:text-amber-200',
      iconBg: 'bg-amber-600 text-white',
    },
    {
      id: 'ai_assistant',
      title: 'هوش مصنوعی ژمینی',
      description: 'تحلیل بالینی پرونده، OPG و نسخه‌نویسی',
      path: '/ai',
      badgeText: 'پالمر + ژمینی',
      icon: Sparkles,
      pastelBg: 'bg-[#F3E5F5]/70 dark:bg-fuchsia-950/30',
      borderColor: 'border-[#E1BEE7] dark:border-fuchsia-800/60',
      textColor: 'text-fuchsia-900 dark:text-fuchsia-200',
      iconBg: 'bg-fuchsia-600 text-white',
      onClickCustom: onOpenPalmerChart,
    },
    {
      id: 'billing_pos',
      title: 'اقساط و تسویه حساب',
      description: 'صندوق روزانه، تراکنش POS و حساب پزشک',
      path: '/billing',
      badgeText: 'تراز مالی سبز',
      icon: Wallet,
      pastelBg: 'bg-[#E8F5E9]/80 dark:bg-emerald-950/30',
      borderColor: 'border-[#C8E6C9] dark:border-emerald-800/60',
      textColor: 'text-emerald-900 dark:text-emerald-200',
      iconBg: 'bg-emerald-600 text-white',
      onClickCustom: onOpenPaymentModal,
    },
    {
      id: 'inventory',
      title: 'انبار و متریال بالینی',
      description: 'کنترل موجودی، LOT اتوکلاو و استریل',
      path: '/inventory',
      badgeText: 'موجودی کافی',
      icon: Boxes,
      pastelBg: 'bg-[#EDE7F6]/70 dark:bg-purple-950/30',
      borderColor: 'border-[#D1C4E9] dark:border-purple-800/60',
      textColor: 'text-purple-900 dark:text-purple-200',
      iconBg: 'bg-purple-600 text-white',
    },
    {
      id: 'reminders',
      title: 'پیامک و یادآوری',
      description: 'ارسال خودکار کاوه‌نگار و فالوآپ نوبت‌ها',
      path: '/reminders',
      badgeText: 'درگاه متصل',
      icon: Bell,
      pastelBg: 'bg-[#FCE4EC]/70 dark:bg-rose-950/30',
      borderColor: 'border-[#F8BBD0] dark:border-rose-800/60',
      textColor: 'text-rose-900 dark:text-rose-200',
      iconBg: 'bg-rose-600 text-white',
      onClickCustom: onOpenSmsSettings,
    },
    {
      id: 'radiology',
      title: 'رادیولوژی و تصاویر',
      description: 'آرشیو گرافی PA، پانورامیک OPG و فتوگرافی',
      path: '/radiology',
      badgeText: 'DICOM Viewer',
      icon: Camera,
      pastelBg: 'bg-[#E0F2F1]/80 dark:bg-teal-950/30',
      borderColor: 'border-[#B2DFDB] dark:border-teal-800/60',
      textColor: 'text-teal-900 dark:text-teal-200',
      iconBg: 'bg-teal-600 text-white',
    },
    {
      id: 'campaigns',
      title: 'تبلیغات و کمپین‌ها',
      description: 'باشگاه وفاداری، جشنواره و کوپن تخفیف',
      path: '/sms',
      badgeText: '۲ کمپین فعال',
      badgeCount: 2,
      icon: Megaphone,
      pastelBg: 'bg-[#FCE4EC]/70 dark:bg-pink-950/30',
      borderColor: 'border-[#F8BBD0] dark:border-pink-800/60',
      textColor: 'text-pink-900 dark:text-pink-200',
      iconBg: 'bg-pink-600 text-white',
      onClickCustom: onOpenCampaigns,
    },
    {
      id: 'prescriptions',
      title: 'نسخه و فارماکوپه بالینی',
      description: 'راهنمای مصرف دارو، کدرهگیری بیمه و تداخلات',
      path: '/prescriptions',
      badgeText: 'فارماکوپه دهان و دندان',
      icon: Pill,
      pastelBg: 'bg-[#E8F5E9]/80 dark:bg-emerald-950/30',
      borderColor: 'border-[#C8E6C9] dark:border-emerald-800/60',
      textColor: 'text-emerald-900 dark:text-emerald-200',
      iconBg: 'bg-emerald-600 text-white',
      onClickCustom: onOpenPrescriptionModal,
    },
    {
      id: 'self_booking',
      title: 'نوبت‌دهی آنلاین اختصاصی',
      description: 'پورتال سلف‌سرویس بیمار، انتخاب خدمت و بیعانه',
      path: '/appointments',
      badgeText: 'رزرو ۲۴ ساعته',
      icon: Calendar,
      pastelBg: 'bg-[#E0F2F1]/80 dark:bg-teal-950/30',
      borderColor: 'border-[#80CBC4] dark:border-teal-800/60',
      textColor: 'text-teal-900 dark:text-teal-200',
      iconBg: 'bg-teal-600 text-white',
      onClickCustom: onOpenSelfBooking,
    },
    {
      id: 'insurance',
      title: 'بیمه‌های پایه و تکمیلی',
      description: 'کدهای کتابچه ارزش نسبی، اسناد خسارت و دیسکت',
      path: '/insurance',
      badgeText: 'ارزش نسبی سلامت',
      icon: ShieldAlert,
      pastelBg: 'bg-[#EBF5FB]/80 dark:bg-blue-950/30',
      borderColor: 'border-[#AED6F1] dark:border-blue-800/60',
      textColor: 'text-blue-900 dark:text-blue-200',
      iconBg: 'bg-blue-600 text-white',
    },
  ]

  return (
    <div className="space-y-3.5" data-testid="dentify-pro-modules-hub" dir="rtl">
      {/* Top Urgent Alerts Bar (Matching Photo 1) */}
      <div className="p-3.5 rounded-3xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-900/60 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2 text-right">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
            <AlertTriangle size={17} />
          </div>
          <div>
            <span className="text-xs font-black text-amber-950 dark:text-amber-200">
              هشدارهای فوری ({toPersianDigits(4)}):
            </span>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-900 border border-indigo-200 text-3xs font-black">
                ۱ لابراتوار
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-200 text-3xs font-black">
                ۳ چک
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setShowAlertDetails(!showAlertDetails)
          }}
          className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 text-amber-900 dark:text-amber-300 border border-amber-200 text-3xs font-bold flex items-center gap-1 hover:bg-white transition-all cursor-pointer"
        >
          <span>جزئیات</span>
          <ChevronDown size={13} className={showAlertDetails ? 'rotate-180 transition-transform' : ''} />
        </button>
      </div>

      {/* Expanded Alert Details Box */}
      {showAlertDetails && (
        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-xs text-right space-y-1.5 animate-in fade-in">
          <p className="text-slate-800 dark:text-slate-200">
            • روکش زیرکونیا دندان ۱۶ (بیمار علی مرادی) در لابراتوار آماده تحویل است.
          </p>
          <p className="text-slate-800 dark:text-slate-200">
            • ۳ فقره چک صیادی به سررسید ۳ روز آینده نزدیک می‌شوند (اقدام: ارسال پیامک خودکار).
          </p>
        </div>
      )}

      {/* View Toggle Bar (Photo 1 Matching) */}
      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">
          ماژول‌های تخصصی کلینیک
        </h3>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-3xs font-bold">
          <span className="text-slate-500 px-1">چیدمان:</span>
          <button
            type="button"
            data-testid="toggle-two-column"
            onClick={() => handleSetLayoutMode('two_column')}
            className={`px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer ${
              layoutMode === 'two_column'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-black'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <LayoutGrid size={11} />
            <span>دو ستونه</span>
          </button>
          <button
            type="button"
            data-testid="toggle-full-width"
            onClick={() => handleSetLayoutMode('full_width')}
            className={`px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer ${
              layoutMode === 'full_width'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-black'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Square size={11} />
            <span>تمام عرض</span>
          </button>
        </div>
      </div>

      {/* Pastel 2-Column / Full-Width Bento Grid */}
      <div
        className={`grid gap-2 sm:gap-3 transition-all ${
          layoutMode === 'two_column' ? 'grid-cols-2' : 'grid-cols-1'
        }`}
        data-testid="modules-hub-grid"
      >
        {modules.map((m) => {
          const IconComponent = m.icon
          const isTwoCol = layoutMode === 'two_column'
          return (
            <div
              key={m.id}
              onClick={() => {
                h.tap()
                if (m.onClickCustom) {
                  m.onClickCustom()
                } else {
                  navigate(m.path)
                }
              }}
              className={`clinical-bento-card p-2.5 sm:p-3.5 rounded-2xl sm:rounded-3xl border ${m.pastelBg} ${m.borderColor} shadow-xs flex flex-col justify-between cursor-pointer group hover:scale-[1.01] transition-all`}
            >
              {isTwoCol ? (
                /* Two-Column Card: Ergonomic Vertical Squircle Architecture */
                <div className="flex flex-col justify-between h-full gap-2 text-right">
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-1">
                      <div className="w-5 h-5 rounded-lg bg-white/80 dark:bg-slate-900/70 flex items-center justify-center text-slate-400 group-hover:text-slate-700 shrink-0">
                        <ArrowUpRight size={11} />
                      </div>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/90 text-4xs font-black shadow-2xs truncate max-w-[80px]">
                        {m.badgeText}
                      </span>
                    </div>
                    <div
                      className={`w-8 h-8 rounded-xl ${m.iconBg} flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      <IconComponent size={16} />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h4 className={`text-xs font-black truncate ${m.textColor}`}>
                      {m.title}
                    </h4>
                    <p className="text-4xs text-slate-600 dark:text-slate-400 mt-0.5 font-medium line-clamp-1">
                      {m.description}
                    </p>
                  </div>
                </div>
              ) : (
                /* Full-Width Card: Expansive Horizontal Command Row */
                <div className="flex items-center justify-between gap-3 w-full">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/80 text-3xs font-black shadow-2xs">
                      {m.badgeText}
                    </span>
                    <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-900/70 flex items-center justify-center text-slate-400 group-hover:text-slate-700 shrink-0">
                      <ArrowUpRight size={13} />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right min-w-0">
                    <div className="min-w-0">
                      <h4 className={`text-sm font-black truncate ${m.textColor}`}>
                        {m.title}
                      </h4>
                      <p className="text-3xs text-slate-600 dark:text-slate-400 mt-0.5 font-medium line-clamp-1">
                        {m.description}
                      </p>
                    </div>
                    <div
                      className={`w-10 h-10 rounded-2xl ${m.iconBg} flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      <IconComponent size={18} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
