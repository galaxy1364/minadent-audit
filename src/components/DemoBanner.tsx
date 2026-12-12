import React from 'react'
import { isDemoMode, DEMO_AUTH_STORAGE_KEY } from '../lib/demoMode'

/**
 * MOD-DEMO-002 | Makes demo mode visible, so it is never mistaken for the real
 * clinic.
 *
 * This matters more than it looks. Demo mode shows a patient, a balance, a
 * payment and a doctor's share — every screen looks entirely plausible, and
 * this app is exactly the kind that gets left open on a clinic desk. Someone
 * who later sits down at that machine should not be able to read "demo data"
 * as a real patient chart, and someone filming their screen for a bug report
 * should not capture a real patient by accident.
 *
 * It renders only when `?demo=1` is present, so it cannot appear in normal use.
 */
export function DemoBanner() {
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    setVisible(isDemoMode())
  }, [])

  if (!visible) return null

  const leave = () => {
    window.sessionStorage.removeItem('minadent-demo-mode')
    window.sessionStorage.removeItem('minadent-demo-seeded')
    try {
      window.localStorage.removeItem(DEMO_AUTH_STORAGE_KEY)
    } catch {
      /* storage may be unavailable */
    }
    // Never remove `minadent-auth`: that may be the clinic's genuine session.
    window.location.href = window.location.pathname
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-40 max-w-[calc(100vw-16px)] sm:max-w-2xl lg:max-w-5xl mx-auto mt-1.5 px-3 py-1 rounded-2xl bg-amber-50/95 dark:bg-amber-950/95 backdrop-blur-md text-amber-950 dark:text-amber-100 text-[11px] font-bold border border-amber-200 dark:border-amber-700/70 flex items-center justify-between gap-2 select-none shadow-xs"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
        <span className="truncate">حالت نمایشی (داده‌های شبیه‌سازی‌شده)</span>
      </div>
      <button
        type="button"
        onClick={leave}
        className="inline-flex items-center justify-center h-7 min-h-0 min-w-0 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-extrabold text-[11px] transition-all shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
      >
        خروج
      </button>
    </div>
  )
}
