import React, { useId } from 'react'

/**
 * MinadentLogo — 2026 Obsidian & Ivory Clinical Pro Geometric Emblem
 * Tracking: MD-REDESIGN-02 / TRK-20261115-T02
 */
export function MinadentLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const bgId = `md-emblem-bg-${uid}`
  const shineId = `md-emblem-shine-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label="مینادنتال"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={shineId} x1="12" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#D1FAE5" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="13" fill={`url(#${bgId})`} />
      <rect
        x="3.75"
        y="3.75"
        width="40.5"
        height="40.5"
        rx="12.25"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path
        d="M24 12.2c-3.1-1.6-7.6-1.2-9.8 1.9-2.6 3.7-.7 8.8.8 13.3 1 3.1 1.7 7.1 4.2 7.1 2.7 0 2.3-7.8 4.8-7.8s2.1 7.8 4.8 7.8c2.5 0 3.2-4 4.2-7.1 1.5-4.5 3.4-9.6.8-13.3-2.2-3.1-6.7-3.5-9.8-1.9Z"
        fill={`url(#${shineId})`}
      />
      <path
        d="M17.5 19.5c2 1.4 4.2 1.6 6.5.3 2.3 1.3 4.5 1.1 6.5-.3"
        stroke="#059669"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function MinadentLogoMonochrome({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-label="مینادنتال">
      <path
        d="M12 4.8c-2.2-1.1-5.3-.8-6.8 1.4-1.8 2.6-.5 6.1.6 9.2.7 2.2 1.2 4.9 2.9 4.9 1.9 0 1.6-5.4 3.3-5.4s1.4 5.4 3.3 5.4c1.7 0 2.2-2.7 2.9-4.9 1.1-3.1 2.4-6.6.6-9.2-1.5-2.2-4.6-2.5-6.8-1.4Z"
        fill="currentColor"
      />
    </svg>
  )
}
