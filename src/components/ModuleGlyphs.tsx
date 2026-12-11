// ModuleGlyphs.tsx — 2026 Unified 24x24 Precision Duotone Clinical Icon System
// Tracking: MD-REDESIGN-02 / TRK-20261115-T02
// Consistent 1.75px stroke geometry + 16% duotone fill layer across all 21 modules.
import React from 'react'

type GlyphProps = { size?: number | string; strokeWidth?: number | string }

const BASE_STROKE = 1.75

// داشبورد — Bento grid command layout
export function GlyphDashboard({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="8" height="10" rx="2.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
      <rect x="13" y="3" width="8" height="6" rx="2.2" stroke="currentColor" strokeWidth={strokeWidth} />
      <rect x="13" y="11" width="8" height="10" rx="2.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
      <rect x="3" y="15" width="8" height="6" rx="2.2" stroke="currentColor" strokeWidth={strokeWidth} />
    </svg>
  )
}

// نوبت‌دهی — Precision clinical calendar with active slot
export function GlyphAppointments({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M3 9.5h18" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <path d="M8 2.5v3.5M16 2.5v3.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <path d="M9.5 14.8l1.8 1.8 3.5-3.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// بیماران — Patient dossier & identity
export function GlyphPatients({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="3.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M3.5 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <path d="M17.5 8.5v5M15 11h5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// درمان — Clinical dental arch & diagnostic pulse
export function GlyphTreatments({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4.5c-2.3-1.2-5.4-.8-6.9 1.5-1.8 2.7-.4 6.2.6 9.3.7 2.2 1.2 4.7 2.9 4.7 1.8 0 1.6-5 3.4-5s1.6 5 3.4 5c1.7 0 2.2-2.5 2.9-4.7 1-3.1 2.4-6.6.6-9.3-1.5-2.3-4.6-2.7-6.9-1.5Z"
        fill="currentColor"
        fillOpacity="0.15"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M9.5 10.2h5M12 7.7v5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// مالی — Precision ledger & clinic wallet
export function GlyphBilling({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="5.5" width="19" height="14" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M2.5 10h19" stroke="currentColor" strokeWidth={strokeWidth} />
      <rect x="14.5" y="13" width="4.5" height="3" rx="1" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth={1.4} />
      <path d="M6.5 14.5h4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// لابراتوار — Prosthetic lab flask
export function GlyphLaboratory({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 3h6M10 3v5.5L5.2 16.8A2.5 2.5 0 0 0 7.4 20.5h9.2a2.5 2.5 0 0 0 2.2-3.7L14 8.5V3"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.2 15h9.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// ایمپلنت — Precision titanium fixture screw
export function GlyphImplants({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7.5 3.5h9l-1 4h-7l-1-4Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
      <path d="M9 7.5h6v10l-3 3.5-3-3.5v-10Z" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
      <path d="M8.5 11l7-1M8.5 14.5l7-1M9 17.5l6-.8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// بیمه — Shield with medical cross
export function GlyphInsurance({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.8 4.5 6v5.8c0 4.8 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.4 7.5-10.2V6L12 2.8Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M12 8.8v5.4M9.3 11.5h5.4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// انبار — Isometric supply cube
export function GlyphInventory({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2L12 2.8Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  )
}

// نسخه — Digital Rx prescription sheet
export function GlyphPrescriptions({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.5" y="2.8" width="15" height="18.4" rx="2.5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M8.5 8.5h3.2a2 2 0 0 1 0 4H8.5v-4Zm0 4v4.5M11.5 12.5l4 4.5M15.5 12.5l-4 4.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// رادیولوژی — Panoramic imaging frame
export function GlyphRadiology({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M7.5 10.5c1.5-1.8 7.5-1.8 9 0M8.5 14.5c1.2 1.2 5.8 1.2 7 0" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
    </svg>
  )
}

// پرسنل — Clinical team & roles
export function GlyphStaff({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M3.5 19.5c0-3 2.4-5 5.5-5s5.5 2 5.5 5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="16.5" cy="9" r="2.5" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M16.5 14.5c2.2 0 4 1.4 4 4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// گزارش‌ها — Precision analytics chart
export function GlyphReports({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M8 16v-4M12 16V8M16 16v-6" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" />
    </svg>
  )
}

// لیست انتظار — Queue & triage time
export function GlyphWaitingList({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M12 7.5v4.8l3.2 2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// تنظیمات — Precision control sliders / gear
export function GlyphSettings({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth={strokeWidth} />
      <path
        d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </svg>
  )
}

// آرشیو — Secure clinical archive
export function GlyphArchive({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="4.5" rx="1.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M4.5 8.5v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-10" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M9.5 13h5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// تقویم — Jalali schedule grid
export function GlyphCalendar({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M3 9.5h18M8 2.5v3.5M16 2.5v3.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="8.5" cy="13.5" r="1" fill="currentColor" />
      <circle cx="12" cy="13.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="13.5" r="1" fill="currentColor" />
      <circle cx="8.5" cy="17" r="1" fill="currentColor" />
      <circle cx="12" cy="17" r="1" fill="currentColor" />
    </svg>
  )
}

// مالی شخصی — Doctor settlement & personal ledger
export function GlyphPersonalFinance({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M12 7v10M14.8 9.4c0-1.1-1.2-1.9-2.8-1.9s-2.8.8-2.8 1.9c0 1.3 1.4 1.8 2.8 2.2 1.4.4 2.8.9 2.8 2.3 0 1.2-1.2 2-2.8 2s-2.8-.8-2.8-2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// پیامک — Clinical SMS dispatch
export function GlyphSms({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H9l-4.5 3.5V5.5Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M8.5 8.5h7M8.5 12h4.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// یادآوری — Clinical follow-up bell
export function GlyphReminders({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 10a5.5 5.5 0 1 1 11 0c0 3.8 1.5 5.5 2.2 6.5H4.3c.7-1 2.2-2.7 2.2-6.5Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M10 19.5a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// نقشه راه — Strategic system roadmap
export function GlyphRoadmap({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="6" cy="18" r="2.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth={strokeWidth} />
      <circle cx="18" cy="6" r="2.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M8.5 18H13a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h4.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

// سهم پزشکان — Precision doctor share & commission ledger
export function GlyphDoctorShares({ size = 24, strokeWidth = BASE_STROKE }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M9 15l6-6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="9.2" cy="9.2" r="1.4" fill="currentColor" />
      <circle cx="14.8" cy="14.8" r="1.4" fill="currentColor" />
    </svg>
  )
}
