// Design tokens (icon scale, radius, spacing, color usage) are documented in
// docs/DESIGN-TOKENS.md — treat this file as the single source of truth for
// the values referenced there; do not introduce one-off literals elsewhere.
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // 2026 Obsidian & Ivory Clinical Pro — Primary Emerald-Teal
        primary: { 50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b' },
        // Precision Cobalt-Indigo as secondary architectural accent
        secondary: { 50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 300: '#cbd5e1', 400: '#94a3b8', 500: '#64748b', 600: '#475569', 700: '#334155', 800: '#1e293b', 900: '#0f172a', 950: '#060a12' },
        obsidian: { 800: '#141d31', 900: '#0e1525', 950: '#060a12' },
        ivory: { 50: '#ffffff', 100: '#f6f8fb', 200: '#eef2f6' },
        accent: { 50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81' },
        success: { 50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b' },
        warning: { 50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f' },
        error: { 50: '#fef2f2', 100: '#fee2e2', 200: '#fecaca', 300: '#fca5a5', 400: '#f87171', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c', 800: '#991b1b', 900: '#7f1d1d' },
      },
      fontSize: {
        // Micro-type tier below Tailwind's default `text-xs` (12px), used
        // heavily for badges/meta labels across the app. Named here so the
        // scale is documented and finite instead of scattered `text-[Npx]`
        // arbitrary values.
        '2xs': ['11.5px', { lineHeight: '15px' }],
        '3xs': ['11px', { lineHeight: '15px' }],
        '4xs': ['9px', { lineHeight: '12px' }],
      },
      fontFamily: {
        // Same stack as index.css — see MOD-FIX-029 there for why the
        // generic fallback was not enough.
        sans: ['Vazirmatn', 'Vazir', 'IRANSans', 'IRANYekan', 'Segoe UI', 'Tahoma', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        ios: '14px',
        'ios-lg': '22px',
        'ios-xl': '28px',
        // Standardized corner radius tokens for consistency
        'card': '12px',      // rounded-xl
        'button': '8px',     // rounded-lg
        'sheet': '16px',     // rounded-2xl
        'dialog': '20px',    // rounded-2xl
        'input': '8px',      // rounded-lg
        'badge': '20px',     // rounded-full equivalent
        'circle': '9999px',  // rounded-full
      },
      backdropBlur: {
        ios: '40px',
      },
      boxShadow: {
        ios: '0 2px 20px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)',
        'ios-lg': '0 8px 40px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.06)',
        'ios-xl': '0 20px 60px rgba(0,0,0,0.14), 0 4px 16px rgba(0,0,0,0.08)',
        nav: '0 -1px 0 rgba(0,0,0,0.06), 0 -8px 24px rgba(0,0,0,0.04)',
      },
    },
  },
  plugins: [],
}
