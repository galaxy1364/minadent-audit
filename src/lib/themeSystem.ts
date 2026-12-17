/**
 * themeSystem.ts — Headless Theme & Visual Customization Engine
 *
 * Provides complete visual decoupling for Minadent:
 * 1. Semantic Design Tokens: Primary, Surface, Background, Text, Accent, Border, Radius, Transitions.
 * 2. Curated Clinical Themes: Classic Medical Blue, Modern Prestige Dark, Emerald Health, Amethyst Dental.
 * 3. Dynamic CSS Variable Injection: Themes can be switched instantly at runtime without touching business logic.
 * 4. Safe Contract: Changing themes or visual layouts never affects clinical or financial computation.
 */

export interface ThemeTokens {
  id: string
  name: string
  persianName: string
  mode: 'light' | 'dark'
  primary: string
  primaryHover: string
  primaryLight: string
  background: string
  surface: string
  surfaceBorder: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  accent: string
  success: string
  warning: string
  danger: string
  radius: string // e.g. '0.75rem', '1rem', '1.25rem'
  fontFamily: string
}

export const CLINICAL_THEMES: Record<string, ThemeTokens> = {
  'classic-blue': {
    id: 'classic-blue',
    name: 'Classic Dental Blue',
    persianName: 'آبی بالینی کلاسیک',
    mode: 'light',
    primary: '#0284c7', // Sky-600
    primaryHover: '#0369a1', // Sky-700
    primaryLight: '#f0f9ff', // Sky-50
    background: '#f8fafc', // Slate-50
    surface: '#ffffff',
    surfaceBorder: '#e2e8f0', // Slate-200
    textPrimary: '#0f172a', // Slate-900
    textSecondary: '#475569', // Slate-600
    textMuted: '#94a3b8', // Slate-400
    accent: '#6366f1', // Indigo-500
    success: '#10b981', // Emerald-500
    warning: '#f59e0b', // Amber-500
    danger: '#ef4444', // Red-500
    radius: '1rem',
    fontFamily: 'Vazirmatn, system-ui, sans-serif',
  },
  'emerald-health': {
    id: 'emerald-health',
    name: 'Emerald Health Clinic',
    persianName: 'سبز زمردی سلامت',
    mode: 'light',
    primary: '#059669', // Emerald-600
    primaryHover: '#047857', // Emerald-700
    primaryLight: '#ecfdf5', // Emerald-50
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceBorder: '#d1fae5',
    textPrimary: '#064e3b',
    textSecondary: '#374151',
    textMuted: '#9ca3af',
    accent: '#0d9488', // Teal-600
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    radius: '1.25rem',
    fontFamily: 'Vazirmatn, system-ui, sans-serif',
  },
  'violet-prestige': {
    id: 'violet-prestige',
    name: 'Violet Prestige Aesthetics',
    persianName: 'بنفش پرستیژ و زیبایی',
    mode: 'light',
    primary: '#7c3aed', // Violet-600
    primaryHover: '#6d28d9', // Violet-700
    primaryLight: '#f5f3ff', // Violet-50
    background: '#faf5ff',
    surface: '#ffffff',
    surfaceBorder: '#ede9fe',
    textPrimary: '#2e1065',
    textSecondary: '#581c87',
    textMuted: '#a855f7',
    accent: '#ec4899', // Pink-500
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    radius: '1.25rem',
    fontFamily: 'Vazirmatn, system-ui, sans-serif',
  },
  'modern-dark': {
    id: 'modern-dark',
    name: 'Modern Operatory Dark',
    persianName: 'تاریک مدرن یونیت شب',
    mode: 'dark',
    primary: '#38bdf8', // Sky-400
    primaryHover: '#0ea5e9', // Sky-500
    primaryLight: '#082f49', // Sky-950
    background: '#0b0f19', // Deep dark
    surface: '#111827', // Slate-900
    surfaceBorder: '#1f2937', // Slate-800
    textPrimary: '#f9fafb', // Gray-50
    textSecondary: '#9ca3af', // Gray-400
    textMuted: '#6b7280', // Gray-500
    accent: '#818cf8', // Indigo-400
    success: '#34d399', // Emerald-400
    warning: '#fbbf24', // Amber-400
    danger: '#f87171', // Red-400
    radius: '1rem',
    fontFamily: 'Vazirmatn, system-ui, sans-serif',
  },
}

export const THEME_STORAGE_KEY = 'minadent-active-theme'

/**
 * Returns the currently active theme or default 'classic-blue'
 */
export function getActiveTheme(): ThemeTokens {
  if (typeof localStorage === 'undefined') return CLINICAL_THEMES['classic-blue']
  const savedKey = localStorage.getItem(THEME_STORAGE_KEY)
  if (savedKey && CLINICAL_THEMES[savedKey]) {
    return CLINICAL_THEMES[savedKey]
  }
  return CLINICAL_THEMES['classic-blue']
}

/**
 * Injects CSS Custom Properties on document root for dynamic runtime theme switching.
 */
export function applyTheme(themeKey: string): ThemeTokens {
  const theme = CLINICAL_THEMES[themeKey] || CLINICAL_THEMES['classic-blue']

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(THEME_STORAGE_KEY, theme.id)
  }

  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.style.setProperty('--md-color-primary', theme.primary)
    root.style.setProperty('--md-color-primary-hover', theme.primaryHover)
    root.style.setProperty('--md-color-primary-light', theme.primaryLight)
    root.style.setProperty('--md-color-background', theme.background)
    root.style.setProperty('--md-color-surface', theme.surface)
    root.style.setProperty('--md-color-surface-border', theme.surfaceBorder)
    root.style.setProperty('--md-color-text-primary', theme.textPrimary)
    root.style.setProperty('--md-color-text-secondary', theme.textSecondary)
    root.style.setProperty('--md-color-text-muted', theme.textMuted)
    root.style.setProperty('--md-color-accent', theme.accent)
    root.style.setProperty('--md-color-success', theme.success)
    root.style.setProperty('--md-color-warning', theme.warning)
    root.style.setProperty('--md-color-danger', theme.danger)
    root.style.setProperty('--md-radius-card', theme.radius)

    if (theme.mode === 'dark') {
      root.classList.add('dark')
      root.dataset.theme = 'dark'
    } else {
      root.classList.remove('dark')
      root.dataset.theme = 'light'
    }
  }

  return theme
}
