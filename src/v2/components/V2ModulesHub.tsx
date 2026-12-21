import React from 'react'
import {
  ChevronRight,
  Stethoscope,
  FlaskConical,
  Anchor,
  Bell,
  MessageSquare,
  Wallet,
  Users,
  Shield,
  Home,
  Package,
  CalendarDays,
  Settings,
} from 'lucide-react'
import { toPersianDigits } from '../../lib/persianDate'
import { V2PageHeader } from './V2Primitives'

export type V2SubViewKey =
  | 'treatments'
  | 'lab'
  | 'implants'
  | 'reminders'
  | 'doctor-shares'
  | 'sms'
  | 'inventory'
  | 'jalali-calendar'
  | 'staff'
  | 'personal-finance'
  | 'insurance'
  | 'settings'

/**
 * Dedicated Modules Launcher — completely separate from Settings!
 * Uses borderless modern colored icons on calm white tiles and full phone width.
 */
export function V2ModulesHub({
  pendingLabs,
  pendingCheques,
  lowStockCount = 0,
  onBack,
  onOpenV2SubView,
}: {
  pendingLabs: number
  pendingCheques: number
  lowStockCount?: number
  onBack: () => void
  onOpenV2SubView: (view: V2SubViewKey) => void
  onOpenLegacyRoute?: (route: string) => void
}) {
  const modules = [
    {
      id: 'treatments',
      title: 'درمان‌ها',
      subtitle: 'طرح و اجرا',
      icon: <Stethoscope size={26} className="text-violet-600" />,
      onClick: () => onOpenV2SubView('treatments'),
    },
    {
      id: 'lab',
      title: 'لابراتوار',
      subtitle: 'سفارش و تحویل',
      badge: pendingLabs > 0 ? toPersianDigits(pendingLabs) : undefined,
      icon: <FlaskConical size={26} className="text-pink-600" />,
      onClick: () => onOpenV2SubView('lab'),
    },
    {
      id: 'implants',
      title: 'ایمپلنت',
      subtitle: 'جراحی و پروتز',
      icon: <Anchor size={26} className="text-cyan-600" />,
      onClick: () => onOpenV2SubView('implants'),
    },
    {
      id: 'reminders',
      title: 'یادآوری‌ها',
      subtitle: 'نوبت و سررسید',
      badge: pendingCheques > 0 ? toPersianDigits(pendingCheques) : undefined,
      icon: <Bell size={26} className="text-amber-600" />,
      onClick: () => onOpenV2SubView('reminders'),
    },
    {
      id: 'sms',
      title: 'پیام و تبلیغات',
      subtitle: 'اعلان و کمپین',
      icon: <MessageSquare size={26} className="text-sky-600" />,
      onClick: () => onOpenV2SubView('sms'),
    },
    {
      id: 'inventory',
      title: 'انبار',
      subtitle: 'مواد و تجهیزات',
      badge: lowStockCount > 0 ? toPersianDigits(lowStockCount) : undefined,
      icon: <Package size={26} className="text-orange-600" />,
      onClick: () => onOpenV2SubView('inventory'),
    },
    {
      id: 'jalali-calendar',
      title: 'تقویم ایرانی',
      subtitle: 'ماهانه و تعطیلات',
      icon: <CalendarDays size={26} className="text-emerald-700" />,
      onClick: () => onOpenV2SubView('jalali-calendar'),
    },
    {
      id: 'doctor-shares',
      title: 'سهم پزشکان',
      subtitle: 'محاسبه کارکرد',
      icon: <Wallet size={26} className="text-emerald-600" />,
      onClick: () => onOpenV2SubView('doctor-shares'),
    },
    {
      id: 'staff',
      title: 'پرسنل',
      subtitle: 'نقش و دسترسی',
      icon: <Users size={26} className="text-indigo-600" />,
      onClick: () => onOpenV2SubView('staff'),
    },
    {
      id: 'personal-finance',
      title: 'مالی شخصی',
      subtitle: 'جدا از مطب',
      icon: <Home size={26} className="text-rose-600" />,
      onClick: () => onOpenV2SubView('personal-finance'),
    },
    {
      id: 'insurance',
      title: 'بیمه‌ها',
      subtitle: 'پایه و تکمیلی',
      icon: <Shield size={26} className="text-teal-600" />,
      onClick: () => onOpenV2SubView('insurance'),
    },
    {
      id: 'settings',
      title: 'تنظیمات',
      subtitle: 'کلینیک و ابزار',
      icon: <Settings size={26} className="text-slate-600" />,
      onClick: () => onOpenV2SubView('settings'),
    },
  ]

  return (
    <div data-testid="v2-modules-hub">
      <V2PageHeader
        title="بخش‌ها"
        subtitle="ماژول‌های تخصصی کلینیک"
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-teal-800 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={22} />
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3">
        <div className="grid grid-cols-3 gap-2">
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={m.onClick}
              className="relative bg-white border border-slate-200/90 hover:border-teal-300 active:scale-[0.99] rounded-2xl py-4 px-2 min-h-[108px] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation"
            >
              {m.badge && (
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 tabular-nums">
                  {m.badge}
                </span>
              )}
              <span className="flex items-center justify-center">{m.icon}</span>
              <span className="text-sm font-extrabold text-slate-900 leading-tight">{m.title}</span>
              <span className="text-xs text-slate-500 leading-none truncate max-w-full">{m.subtitle}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}
