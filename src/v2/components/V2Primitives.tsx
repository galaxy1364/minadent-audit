import React, { useEffect, useRef, useState } from 'react'
import { X, MoreHorizontal } from 'lucide-react'
import { toPersianDigits } from '../../lib/persianDate'

/**
 * Minadent v2 Calm Design System Primitives
 * Rules:
 * - Pure flat surfaces (#FFFFFF on #F4F7F6) with hairline 1px borders (#E2E8F0)
 * - Zero gradients, zero heavy stacked shadows, zero specificity overrides
 * - Unified radius: 16px cards, 12px buttons/inputs, full pills
 * - Minimum 12px typography and 44px touch targets everywhere
 */

export function V2Card({
  children,
  className = '',
  padding = 'p-4',
}: {
  children: React.ReactNode
  className?: string
  padding?: string
}) {
  return (
    <div
      className={`bg-white border border-slate-200/90 rounded-2xl ${padding} ${className}`}
    >
      {children}
    </div>
  )
}

export function V2PageHeader({
  title,
  subtitle,
  leading,
  actions,
}: {
  title: string
  subtitle?: string
  leading?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <header className="sticky top-0 z-30 bg-[#F4F7F6]/95 backdrop-blur-md border-b border-slate-200/70 pt-[env(safe-area-inset-top)]">
      <div className="max-w-3xl mx-auto px-2.5 sm:px-4 h-16 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {leading}
          <div className="min-w-0">
            <h1 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs font-medium text-slate-500 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
      </div>
    </header>
  )
}

export function V2StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'teal',
  onClick,
}: {
  label: string
  value: string | number
  hint?: string
  icon: React.ReactNode
  tone?: 'teal' | 'slate' | 'amber' | 'rose'
  onClick?: () => void
}) {
  const toneStyles: Record<string, string> = {
    teal: 'bg-teal-50 text-teal-700',
    slate: 'bg-slate-100 text-slate-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
  }

  const content = (
    <div className="flex flex-col gap-2.5 text-right w-full">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 truncate">{label}</span>
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${toneStyles[tone]}`}
        >
          {icon}
        </span>
      </div>
      <div className="text-[20px] font-black text-slate-900 tabular-nums leading-none truncate">
        {typeof value === 'number' ? toPersianDigits(value) : value}
      </div>
      {hint && <span className="text-xs font-medium text-slate-400 truncate">{hint}</span>}
    </div>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="bg-white border border-slate-200/90 hover:border-teal-300 active:scale-[0.99] rounded-2xl p-4 min-h-[108px] transition-colors cursor-pointer touch-manipulation text-right w-full"
      >
        {content}
      </button>
    )
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 min-h-[108px]">
      {content}
    </div>
  )
}

export interface V2TabOption<T extends string> {
  id: T
  label: string
  count?: number
}

export function V2SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'تب‌ها',
}: {
  options: V2TabOption<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel?: string
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-xl overflow-x-auto no-scrollbar"
    >
      {options.map((opt) => {
        const active = opt.id === value
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`flex-1 min-w-fit min-h-[44px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer touch-manipulation ${
              active
                ? 'bg-white text-teal-800 border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-full ${
                  active ? 'bg-teal-50 text-teal-700' : 'text-slate-400'
                }`}
              >
                {toPersianDigits(opt.count)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export interface V2ActionMenuItem {
  id: string
  label: string
  icon: React.ReactNode
  onSelect: () => void
  destructive?: boolean
  dividerBefore?: boolean
}

/**
 * Manus-style clean popover menu:
 * 1 floating white card, hairline dividers, 1 icon + 1 concise label per row.
 */
export function V2ActionMenu({
  items,
  ariaLabel = 'منوی اقدامات',
  testId = 'v2-action-menu',
}: {
  items: V2ActionMenuItem[]
  ariaLabel?: string
  testId?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onClickOutside)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative" data-testid={testId}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
      >
        <MoreHorizontal size={20} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-[calc(100%+8px)] w-56 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-50 overflow-hidden"
        >
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.dividerBefore && <div className="my-1 border-t border-slate-100" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
                className={`w-full min-h-[44px] px-4 flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer text-right ${
                  item.destructive
                    ? 'text-rose-600 hover:bg-rose-50'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="shrink-0 opacity-80">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Single unified v2 overlay primitive:
 * - Fullscreen on mobile (zero phantom drag handle, single X close button)
 * - Centered rounded dialog on desktop
 * - Escape key & backdrop click dismiss
 */
export function V2Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="v2-sheet"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-lg bg-white sm:rounded-2xl sm:border sm:border-slate-200 flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] sm:pt-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-14 px-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-base font-extrabold text-slate-900 truncate">{title}</h2>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-slate-500 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{children}</div>

        {footer && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/70 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export function V2EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 gap-3">
      <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
        {icon}
      </div>
      <div className="space-y-1 max-w-xs">
        <p className="text-sm font-extrabold text-slate-900">{title}</p>
        {description && <p className="text-xs text-slate-500 leading-relaxed">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
