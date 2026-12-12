// FlootNestedDrawer.tsx — Reusable Multi-Level Nested Opening Drawer
// Designed for Floot / MinaDental nested opening experiences (صفحه های باز شونده تو در تو)
// Zero-scroll compact view, luminous pastel styling, keyboard and haptic enabled.

import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { h } from '../lib/haptics'
import { useBackDismiss } from '../lib/useBackDismiss'
import { toPersianDigits } from '../lib/persianDate'

export interface FlootNestedDrawerProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  icon?: React.ReactNode
  badge?: {
    label: string
    variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  }
  children: React.ReactNode
  footerActions?: React.ReactNode
  level?: number // 1 for primary drawer, 2 for nested sub-drawer
  onBack?: () => void
  maxWidthClass?: string
  'data-testid'?: string
}

const BADGE_STYLES: Record<string, string> = {
  primary: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  warning: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
}

export function FlootNestedDrawer({
  open,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  children,
  footerActions,
  level = 1,
  onBack,
  maxWidthClass = 'max-w-2xl',
  'data-testid': testId,
}: FlootNestedDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null)

  // Hardware/gesture back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, () => {
    if (onBack) onBack()
    else onClose()
  })

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        h.cancel()
        if (onBack) onBack()
        else onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onBack, onClose])

  if (!open) return null

  const zIndex = level > 1 ? 'z-[80]' : 'z-[70]'
  const backdropOpacity = level > 1 ? 'bg-slate-950/45' : 'bg-slate-950/60'

  const drawerContent = (
    <div
      className={`app-modal-overlay fixed inset-0 ${zIndex} flex flex-col justify-end`}
      role="dialog"
      aria-modal="true"
      data-testid={testId || `floot-nested-drawer-level-${level}`}
    >
      {/* Backdrop */}
      <div
        className={`fixed inset-0 ${backdropOpacity} backdrop-blur-sm transition-opacity duration-200`}
        onClick={() => {
          h.cancel()
          onClose()
        }}
      />

      {/* Drawer Surface */}
      <div
        ref={drawerRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${maxWidthClass} mx-auto clinical-bento-card rounded-none sm:rounded-t-[32px] border-t border-slate-200/80 dark:border-slate-700/80 shadow-2xl flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92dvh] pt-safe sm:pt-0 pb-safe overflow-hidden transition-transform duration-300 transform translate-y-0`}
      >
        {/* Grab Handle */}
        <div className="flex justify-center pt-2 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Drawer Header — Luminous Liquid Colorful Header */}
        <div className="flex items-center justify-between px-3.5 sm:px-5 py-2.5 border-b border-teal-200/60 dark:border-teal-800/50 bg-gradient-to-l from-teal-500/15 via-sky-500/10 to-indigo-500/15 dark:from-teal-900/40 dark:via-sky-900/30 dark:to-indigo-950/40 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  onBack()
                }}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 touch-manipulation"
                aria-label="بازگشت به سطح قبلی"
              >
                <ChevronRight size={18} />
              </button>
            )}

            {icon && (
              <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-300 border border-teal-200/60 dark:border-teal-800/60 flex items-center justify-center shrink-0 shadow-2xs">
                {icon}
              </div>
            )}

            <div className="min-w-0 text-right">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 truncate">
                  {title}
                </h2>
                {level > 1 && (
                  <span className="px-2 py-0.5 rounded-full text-2xs font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 shrink-0">
                    مرحله {toPersianDigits(level)}
                  </span>
                )}
                {badge && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-2xs font-extrabold border ${
                      BADGE_STYLES[badge.variant || 'primary']
                    }`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-2xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 press-scale cursor-pointer touch-manipulation"
            aria-label="بستن پنجره"
          >
            <X size={18} />
          </button>
        </div>

        {/* Drawer Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3 text-right">
          {children}
        </div>

        {/* Drawer Footer Actions (Optional) */}
        {footerActions && (
          <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/70 shrink-0">
            {footerActions}
          </div>
        )}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(drawerContent, document.body) : drawerContent
}
