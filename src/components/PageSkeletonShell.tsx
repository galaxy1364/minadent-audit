import React from 'react'

export interface StatStripItem {
  id: string
  mobileLabel: string
  desktopLabel?: string
  value: React.ReactNode
  tone?: 'teal' | 'sky' | 'emerald' | 'amber' | 'rose' | 'purple' | 'indigo'
}

const TONE_STYLES: Record<NonNullable<StatStripItem['tone']>, { box: string; label: string; value: string }> = {
  teal: {
    box: 'bg-teal-100/90 dark:bg-teal-950/60 border-teal-200/80 dark:border-teal-800/60',
    label: 'text-teal-800 dark:text-teal-300',
    value: 'text-teal-950 dark:text-teal-100',
  },
  sky: {
    box: 'bg-sky-100/90 dark:bg-sky-950/60 border-sky-200/80 dark:border-sky-800/60',
    label: 'text-sky-800 dark:text-sky-300',
    value: 'text-sky-950 dark:text-sky-100',
  },
  emerald: {
    box: 'bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-800/60',
    label: 'text-emerald-800 dark:text-emerald-300',
    value: 'text-emerald-950 dark:text-emerald-100',
  },
  amber: {
    box: 'bg-amber-100/90 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-800/60',
    label: 'text-amber-800 dark:text-amber-300',
    value: 'text-amber-950 dark:text-amber-100',
  },
  rose: {
    box: 'bg-rose-100/90 dark:bg-rose-950/60 border-rose-200/80 dark:border-rose-800/60',
    label: 'text-rose-800 dark:text-rose-300',
    value: 'text-rose-950 dark:text-rose-100',
  },
  purple: {
    box: 'bg-purple-100/90 dark:bg-purple-950/60 border-purple-200/80 dark:border-purple-800/60',
    label: 'text-purple-800 dark:text-purple-300',
    value: 'text-purple-950 dark:text-purple-100',
  },
  indigo: {
    box: 'bg-indigo-100/90 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800/60',
    label: 'text-indigo-800 dark:text-indigo-300',
    value: 'text-indigo-950 dark:text-indigo-100',
  },
}

/**
 * Standardized 4-column responsive stat strip shared across clinic modules.
 * Renders concise `mobileLabel` on <640px and full `desktopLabel` on >=640px
 * to prevent ellipsis truncation on narrow mobile screens.
 */
export function ResponsiveStatStrip({
  items,
  testId,
}: {
  items: StatStripItem[]
  testId: string
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid={testId}>
      {items.map((item) => {
        const tone = TONE_STYLES[item.tone ?? 'teal']
        return (
          <div
            key={item.id}
            className={`p-3 sm:p-3.5 rounded-2xl border flex flex-col items-center justify-center text-center shadow-xs min-w-0 ${tone.box}`}
          >
            <span className={`text-2xs font-extrabold mb-0.5 truncate max-w-full ${tone.label}`}>
              {item.desktopLabel ? (
                <>
                  <span className="sm:hidden">{item.mobileLabel}</span>
                  <span className="hidden sm:inline">{item.desktopLabel}</span>
                </>
              ) : (
                item.mobileLabel
              )}
            </span>
            <span className={`text-base sm:text-xl font-black font-mono tabular-nums truncate max-w-full ${tone.value}`}>
              {item.value}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Zero-CLS layout-matching shimmer card skeleton for module loading states.
 * Replaces bare spinners so cards hold stable vertical geometry while fetching.
 */
export function PageCardSkeletonList({
  count = 4,
  label = 'در حال بارگذاری اطلاعات...',
}: {
  count?: number
  label?: string
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      data-testid="page-card-skeleton-list"
      className="space-y-2.5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="module-surface rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-slate-200/80 dark:bg-slate-800 animate-pulse shrink-0" />
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="h-3.5 w-36 max-w-full rounded-md bg-slate-200/90 dark:bg-slate-800 animate-pulse" />
                <div className="h-3 w-24 max-w-full rounded-md bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
              </div>
            </div>
            <div className="h-6 w-16 rounded-full bg-slate-200/80 dark:bg-slate-800 animate-pulse shrink-0" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 flex-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-9 flex-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-9 w-11 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 animate-pulse shrink-0" />
          </div>
        </div>
      ))}
    </div>
  )
}
