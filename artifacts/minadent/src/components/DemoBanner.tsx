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
      className="relative z-40 flex items-center justify-between gap-2 px-3 py-1 min-h-[30px] bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 text-white text-3xs sm:text-2xs font-bold shadow-xs border-b border-amber-600/40 select-none"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
        <span className="sm:hidden text-3xs font-extrabold whitespace-nowrap">حالت نمایشی (داده‌های شبیه‌سازی‌شده)</span>
        <span className="hidden sm:inline truncate">حالت نمایشی — داده‌ها ساختگی است و هیچ ارتباطی با سرور کلینیک برقرار نمی‌شود.</span>
      </div>
      <button
        type="button"
        onClick={leave}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 text-white font-extrabold text-xs sm:text-2xs transition-all shrink-0 cursor-pointer touch-manipulation"
      >
        <span className="sm:hidden">خروج</span>
        <span className="hidden sm:inline">خروج از حالت نمایشی</span>
      </button>
    </div>
  )
}
