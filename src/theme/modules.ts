import type { ComponentType } from 'react'
import {
  GlyphAppointments,
  GlyphPatients,
  GlyphTreatments,
  GlyphBilling,
  GlyphLaboratory,
  GlyphDashboard,
  GlyphImplants,
  GlyphInsurance,
  GlyphPersonalFinance,
  GlyphSms,
  GlyphReminders,
  GlyphInventory,
  GlyphPrescriptions,
  GlyphRadiology,
  GlyphStaff,
  GlyphReports,
  GlyphWaitingList,
  GlyphSettings,
  GlyphArchive,
  GlyphCalendar,
  GlyphRoadmap,
  GlyphDoctorShares,
} from '../components/ModuleGlyphs'

export interface ModuleIdentity {
  path: string
  label: string
  // Widened from lucide-react's own LucideIcon type so the six primary
  // modules can use real custom-drawn glyphs (ModuleGlyphs.tsx) instead
  // of a recolored generic icon — both shapes accept the same size prop.
  icon: ComponentType<{ size?: number | string; strokeWidth?: number | string }>
  color: string
  colorLight: string
  colorDark: string
  gradient: [string, string]
}

export const modules: Record<string, ModuleIdentity> = {
  dashboard: {
    path: '/',
    label: 'داشبورد',
    icon: GlyphDashboard,
    color: '#3B82F6',
    colorLight: '#DBEAFE',
    colorDark: '#1E40AF',
    gradient: ['#60A5FA', '#2563EB'],
  },
  patients: {
    path: '/patients',
    label: 'بیماران',
    icon: GlyphPatients,
    color: '#10b981',
    colorLight: '#ecfdf5',
    colorDark: '#065f46',
    gradient: ['#34d399', '#059669'],
  },
  appointments: {
    path: '/appointments',
    label: 'نوبت‌دهی',
    icon: GlyphAppointments,
    color: '#f59e0b',
    colorLight: '#fffbeb',
    colorDark: '#92400e',
    gradient: ['#fbbf24', '#d97706'],
  },
  treatments: {
    path: '/treatments',
    label: 'درمان‌ها',
    icon: GlyphTreatments,
    color: '#8b5cf6',
    colorLight: '#f5f3ff',
    colorDark: '#5b21b6',
    gradient: ['#a78bfa', '#7c3aed'],
  },
  billing: {
    path: '/billing',
    label: 'مالی',
    icon: GlyphBilling,
    color: '#22C55E',
    colorLight: '#DCFCE7',
    colorDark: '#15803D',
    gradient: ['#4ADE80', '#16A34A'],
  },
  laboratory: {
    path: '/laboratory',
    label: 'لابراتوار',
    icon: GlyphLaboratory,
    color: '#ec4899',
    colorLight: '#fdf2f8',
    colorDark: '#9d174d',
    gradient: ['#f472b6', '#db2777'],
  },
  implants: {
    path: '/implants',
    label: 'ایمپلنت',
    icon: GlyphImplants,
    color: '#06b6d4',
    colorLight: '#ecfeff',
    colorDark: '#155e75',
    gradient: ['#22d3ee', '#0891b2'],
  },
  insurance: {
    path: '/insurance',
    label: 'بیمه',
    icon: GlyphInsurance,
    color: '#4f46e5',
    colorLight: '#eef2ff',
    colorDark: '#312e81',
    gradient: ['#818cf8', '#4f46e5'],
  },
  inventory: {
    path: '/inventory',
    label: 'انبار',
    icon: GlyphInventory,
    color: '#f97316',
    colorLight: '#fff7ed',
    colorDark: '#9a3412',
    gradient: ['#fb923c', '#ea580c'],
  },
  prescriptions: {
    path: '/prescriptions',
    label: 'نسخه',
    icon: GlyphPrescriptions,
    color: '#c026d3',
    colorLight: '#fdf4ff',
    colorDark: '#701a75',
    gradient: ['#e879f9', '#c026d3'],
  },
  radiology: {
    path: '/radiology',
    label: 'رادیولوژی',
    icon: GlyphRadiology,
    color: '#0284c7',
    colorLight: '#f0f9ff',
    colorDark: '#075985',
    gradient: ['#38bdf8', '#0284c7'],
  },
  staff: {
    path: '/staff',
    label: 'پرسنل',
    icon: GlyphStaff,
    color: '#6366f1',
    colorLight: '#eef2ff',
    colorDark: '#3730a3',
    gradient: ['#818cf8', '#4f46e5'],
  },
  reports: {
    path: '/reports',
    label: 'گزارش‌ها',
    icon: GlyphReports,
    color: '#0284c7',
    colorLight: '#f0f9ff',
    colorDark: '#0c4a6e',
    gradient: ['#38bdf8', '#0284c7'],
  },
  waitingList: {
    path: '/waiting-list',
    label: 'انتظار',
    icon: GlyphWaitingList,
    color: '#f59e0b',
    colorLight: '#fffbeb',
    colorDark: '#92400e',
    gradient: ['#fbbf24', '#d97706'],
  },
  settings: {
    path: '/settings',
    label: 'تنظیمات',
    icon: GlyphSettings,
    color: '#475569',
    colorLight: '#f8fafc',
    colorDark: '#1e293b',
    gradient: ['#64748b', '#475569'],
  },
  archive: {
    path: '/archive',
    label: 'بایگانی',
    icon: GlyphArchive,
    color: '#64748b',
    colorLight: '#f8fafc',
    colorDark: '#334155',
    gradient: ['#94a3b8', '#475569'],
  },
  calendar: {
    path: '/calendar',
    label: 'تقویم',
    icon: GlyphCalendar,
    color: '#f59e0b',
    colorLight: '#fffbeb',
    colorDark: '#92400e',
    gradient: ['#fbbf24', '#d97706'],
  },
  personalFinance: {
    path: '/personal-finance',
    label: 'مالی شخصی',
    icon: GlyphPersonalFinance,
    color: '#0891b2',
    colorLight: '#ecfeff',
    colorDark: '#164e63',
    gradient: ['#22d3ee', '#0891b2'],
  },
  sms: {
    path: '/sms',
    label: 'پیام‌ها',
    icon: GlyphSms,
    color: '#0ea5e9',
    colorLight: '#f0f9ff',
    colorDark: '#075985',
    gradient: ['#38bdf8', '#0284c7'],
  },
  reminders: {
    path: '/reminders',
    label: 'یادآوری',
    icon: GlyphReminders,
    color: '#ef4444',
    colorLight: '#fef2f2',
    colorDark: '#991b1b',
    gradient: ['#f87171', '#dc2626'],
  },
  roadmap: {
    path: '/roadmap',
    label: 'نقشه راه و هوشمندی',
    icon: GlyphRoadmap,
    color: '#10b981',
    colorLight: '#ecfdf5',
    colorDark: '#065f46',
    gradient: ['#34d399', '#059669'],
  },
  doctorShares: {
    path: '/doctor-shares',
    label: 'سهم پزشکان',
    icon: GlyphDoctorShares,
    color: '#7c3aed',
    colorLight: '#f5f3ff',
    colorDark: '#4c1d95',
    gradient: ['#a78bfa', '#6d28d9'],
  },
}

export const primaryModuleKeys = ['dashboard', 'patients', 'appointments', 'treatments', 'billing', 'laboratory']
export const secondaryModuleKeys = [
  'doctorShares',
  'roadmap',
  'implants',
  'insurance',
  'inventory',
  'prescriptions',
  'radiology',
  'staff',
  'reports',
  'waitingList',
  'calendar',
  'personalFinance',
  'sms',
  'reminders',
  'archive',
  'settings',
]

export const primaryModules = primaryModuleKeys.map((k) => modules[k])
export const secondaryModules = secondaryModuleKeys.map((k) => modules[k])
export const allModules = [...primaryModules, ...secondaryModules]

export function getModuleByPath(pathname: string): ModuleIdentity | undefined {
  if (pathname === '/') return modules.dashboard
  return allModules.find((m) => m.path !== '/' && pathname.startsWith(m.path)) || modules.dashboard
}

export function setModuleTheme(mod: ModuleIdentity | undefined) {
  const root = document.documentElement
  if (!mod) {
    root.removeAttribute('data-module')
    return
  }
  root.setAttribute('data-module', mod.path)
  root.style.setProperty('--module-color', mod.color)
  root.style.setProperty('--module-color-light', mod.colorLight)
  root.style.setProperty('--module-color-dark', mod.colorDark)
  root.style.setProperty('--module-gradient-from', mod.gradient[0])
  root.style.setProperty('--module-gradient-to', mod.gradient[1])
}
