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
      // Announced politely rather than assertively: it is important, but it
      // should not interrupt whatever a screen reader is currently saying.
      role="status"
      aria-live="polite"
      style={{
        position: 'relative',
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        flexWrap: 'wrap',
        padding: '10px 14px',
        background: '#b45309',
        color: '#fff',
        fontSize: 13,
        fontWeight: 700,
        lineHeight: 1.6,
        boxShadow: '0 -2px 12px rgba(0,0,0,.35)',
        // In document flow so the notice never hides patient actions or navigation.
      }}
    >
      <span>حالت نمایشی — داده‌ها ساختگی است و هیچ ارتباطی با سرور کلینیک برقرار نمی‌شود.</span>
      <button
        type="button"
        onClick={leave}
        style={{
          pointerEvents: 'auto',
          cursor: 'pointer',
          border: '1px solid rgba(255,255,255,.7)',
          background: 'transparent',
          color: '#fff',
          borderRadius: 6,
          padding: '4px 10px',
          font: 'inherit',
        }}
      >
        خروج از حالت نمایشی
      </button>
    </div>
  )
}
