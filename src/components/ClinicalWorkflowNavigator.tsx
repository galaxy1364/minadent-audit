import React, { useRef, useEffect } from 'react'
import {
  UserCheck,
  AlertTriangle,
  Smile,
  ShieldCheck,
  Layers,
  FileSignature,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { toPersianDigits } from '../lib/persianDate'

export interface WorkflowStep {
  id: string
  tabKey: string
  title: string
  shortTitle: string
  subtitle: string
  icon: LucideIcon
  color: string
}

export const CLINICAL_WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'intake',
    tabKey: 'overview',
    title: 'پذیرش و مشخصات',
    shortTitle: 'پذیرش',
    subtitle: 'هویت، اطلاعات فردی و پرونده',
    icon: UserCheck,
    color: '#0284c7', // Sky
  },
  {
    id: 'triage',
    tabKey: 'overview',
    title: 'تریاژ و هشدارها',
    shortTitle: 'هشدارها',
    subtitle: 'آلرژی، فشارخون، ضد انعقاد و سیستمیک',
    icon: AlertTriangle,
    color: '#e11d48', // Rose
  },
  {
    id: 'chart',
    tabKey: 'teeth',
    title: 'چارت و معاینه دندان',
    shortTitle: 'چارت دندان',
    subtitle: 'ثبت وضعیت ۳۲ دندان و سطوح FDI',
    icon: Smile,
    color: '#0d9488', // Teal
  },
  {
    id: 'safety',
    tabKey: 'prescriptions',
    title: 'ایمنی بالینی و بیحسی',
    shortTitle: 'ایمنی دارو/بیحسی',
    subtitle: 'دوز مالامد (MRD) و ایمنی اندو',
    icon: ShieldCheck,
    color: '#d97706', // Amber
  },
  {
    id: 'plan',
    tabKey: 'treatments',
    title: 'طرح درمان و فازها',
    shortTitle: 'طرح درمان',
    subtitle: 'برنامه‌ریزی فازبندی‌شده و تعرفه‌ها',
    icon: Layers,
    color: '#4f46e5', // Indigo
  },
  {
    id: 'consent',
    tabKey: 'consent',
    title: 'رضایت دیجیتال',
    shortTitle: 'رضایت‌نامه',
    subtitle: 'امضای الکترونیک و پلمپ ضد جعل',
    icon: FileSignature,
    color: '#7c3aed', // Violet
  },
  {
    id: 'checkout',
    tabKey: 'payments',
    title: 'صندوق و تسویه',
    shortTitle: 'صندوق و ریکال',
    subtitle: 'صدور فاکتور، چک صیادی و نوبت بعدی',
    icon: CreditCard,
    color: '#059669', // Emerald
  },
]

export interface StepBadgeInfo {
  count?: number
  label?: string
  alert?: boolean
  completed?: boolean
}

interface ClinicalWorkflowNavigatorProps {
  activeTabKey: string
  onSelectStep: (tabKey: string, stepId: string) => void
  badges?: Record<string, StepBadgeInfo>
  className?: string
}

export function ClinicalWorkflowNavigator({
  activeTabKey,
  onSelectStep,
  badges = {},
  className = '',
}: ClinicalWorkflowNavigatorProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  // Map active tab to current step
  const activeStep = CLINICAL_WORKFLOW_STEPS.find((s) => s.tabKey === activeTabKey) || CLINICAL_WORKFLOW_STEPS[0]
  const activeIndex = CLINICAL_WORKFLOW_STEPS.findIndex((s) => s.id === activeStep.id)

  // Scroll active item horizontally inside the navigator without disturbing vertical page scroll
  useEffect(() => {
    const container = scrollRef.current
    if (!container || container.scrollWidth <= container.clientWidth) return
    const activeEl = container.querySelector<HTMLElement>('[data-active="true"]')
    if (!activeEl) return
    const cRect = container.getBoundingClientRect()
    const eRect = activeEl.getBoundingClientRect()
    const delta = eRect.left + eRect.width / 2 - (cRect.left + cRect.width / 2)
    if (Math.abs(delta) > 1) {
      container.scrollBy({ left: delta, behavior: 'smooth' })
    }
  }, [activeTabKey])

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return
    const offset = direction === 'left' ? -220 : 220
    scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' })
  }

  return (
    <div
      className={`card-tactile-3d rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 backdrop-blur-xl shadow-md p-2.5 sm:p-3 relative overflow-hidden ${className}`}
      role="region"
      aria-label="روند بالینی بیمار و مراحل درمان"
    >
      {/* Background Subtle Gradient Glow */}
      <div
        className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl pointer-events-none opacity-20 dark:opacity-30 transition-all duration-500"
        style={{ background: activeStep.color }}
      />

      {/* Header Info Line */}
      <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-slate-100 dark:border-slate-800/80 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse"
            style={{ backgroundColor: activeStep.color }}
          />
          <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            روند استاندارد بالینی بیمار
          </h2>
          <span className="inline-block text-3xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
            {toPersianDigits(activeIndex + 1)}/{toPersianDigits(CLINICAL_WORKFLOW_STEPS.length)}
          </span>
        </div>

        {/* Scroll Controls for Touch/Trackpad Comfort */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              h.tap()
              scroll('right')
            }}
            aria-label="پیمایش روند به راست"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center transition-all press-scale touch-manipulation"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              h.tap()
              scroll('left')
            }}
            aria-label="پیمایش روند به چپ"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center transition-all press-scale touch-manipulation"
          >
            <ChevronLeft size={16} />
          </button>
        </div>
      </div>

      {/* Workflow Stepper Rail */}
      <div
        ref={scrollRef}
        tabIndex={0}
        role="tablist"
        aria-label="مراحل روند بالینی"
        className="flex items-center gap-2 overflow-x-auto dock-scroll no-scrollbar touch-pan-x [overscroll-behavior-x:contain] py-1 px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-xl"
      >
        {CLINICAL_WORKFLOW_STEPS.map((step, index) => {
          const Icon = step.icon
          const isActive = step.tabKey === activeTabKey
          const isPast = index < activeIndex
          const badge = badges[step.id]

          return (
            <button
              key={step.id}
              role="tab"
              aria-selected={isActive}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => {
                h.select()
                chimes.playPop()
                onSelectStep(step.tabKey, step.id)
              }}
              className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl border text-right transition-all-smooth press-scale touch-manipulation shrink-0 min-h-[46px] select-none ${
                isActive
                  ? 'bg-white dark:bg-slate-800 border-primary-500/70 shadow-md ring-2 ring-primary-500/20'
                  : isPast
                    ? 'bg-slate-50/90 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/50 dark:border-slate-800/50 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {/* Step Number or Completed Checkmark */}
              <div
                className={`w-7 h-7 min-w-[28px] min-h-[28px] rounded-lg flex items-center justify-center font-bold text-xs transition-all ${
                  isActive
                    ? 'text-white shadow-xs'
                    : isPast
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
                style={isActive ? { backgroundColor: step.color } : undefined}
              >
                {isPast ? <CheckCircle2 size={16} strokeWidth={2.5} /> : toPersianDigits(index + 1)}
              </div>

              {/* Step Titles */}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-black truncate ${isActive ? 'text-slate-900 dark:text-white' : ''}`}>
                    {step.title}
                  </span>
                  {badge?.alert && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900 animate-ping" />
                  )}
                  {badge?.count != null && badge.count > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-3xs font-black bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                      {toPersianDigits(badge.count)}
                    </span>
                  )}
                </div>
                <p className="text-3xs text-slate-400 dark:text-slate-500 truncate mt-0.5 hidden sm:block">
                  {step.subtitle}
                </p>
              </div>

              {/* Step Icon */}
              <div
                className="opacity-70 group-hover:opacity-100 transition-opacity shrink-0 mr-1"
                style={{ color: step.color }}
              >
                <Icon size={16} strokeWidth={isActive ? 2.5 : 2} />
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
