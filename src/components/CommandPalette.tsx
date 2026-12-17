import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  Moon,
  Sun,
  Eye,
  EyeOff,
  Sparkles,
  Database,
  ArrowLeft,
  Command,
} from 'lucide-react'
import { modules } from '../theme/modules'
import { canAccess, canOpenSettingsSection } from '../lib/permissions'
import { useAuth } from '../lib/auth'
import { usePrivacyMode } from '../lib/privacyMask'
import { h } from '../lib/haptics'
import { showToast } from './ui'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onQuickBackup?: () => void
}

export function CommandPalette({ open, onClose, onQuickBackup }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { privacyMode, togglePrivacyMode } = usePrivacyMode()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const role = profile?.role || 'other'

  useEffect(() => {
    if (!open) return undefined
    setQuery('')
    setSelectedIndex(0)
    const t = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => window.clearTimeout(t)
  }, [open])

  const allItems = useMemo(() => {
    const moduleEntries = Object.entries(modules)
      .filter(([, m]) => canAccess(role, m.path))
      .map(([key, m]) => ({
        id: `mod-${key}`,
        kind: 'ماژول' as const,
        label: m.label,
        subtitle: `انتقال به بخش ${m.label}`,
        color: m.color,
        icon: m.icon,
        action: () => {
          navigate(m.path)
          onClose()
        },
      }))

    const isDark = document.documentElement.classList.contains('dark')
    const quickActions = [
      {
        id: 'act-ai',
        kind: 'ابزار هوشمند' as const,
        label: 'دستیار هوشمند بالینی مینادنت',
        subtitle: 'باز کردن گفتگوی صوتی و متنی هوش مصنوعی',
        color: '#4f46e5',
        icon: Sparkles,
        action: () => {
          onClose()
          window.dispatchEvent(new CustomEvent('minadent-open-clinic-ai'))
        },
      },
      {
        id: 'act-theme',
        kind: 'تنظیم ظاهر' as const,
        label: isDark ? 'تغییر به تم روشن (Ivory)' : 'تغییر به تم تاریک (Obsidian)',
        subtitle: 'تغییر آنی حالت نمایش رابط کاربری',
        color: '#059669',
        icon: isDark ? Sun : Moon,
        action: () => {
          const next = !isDark
          document.documentElement.classList.toggle('dark', next)
          document.documentElement.dataset.theme = next ? 'dark' : 'light'
          localStorage.setItem('minadent-dark', String(next))
          window.dispatchEvent(new StorageEvent('storage', { key: 'minadent-dark', newValue: String(next) }))
          onClose()
        },
      },
      {
        id: 'act-privacy',
        kind: 'حریم خصوصی' as const,
        label: privacyMode ? 'غیرفعال‌سازی حالت محرمانگی پیشخوان' : 'فعال‌سازی حالت محرمانگی پیشخوان',
        subtitle: 'ماسک کردن کد ملی و شماره تماس مراجعین',
        color: '#0d9488',
        icon: privacyMode ? EyeOff : Eye,
        action: () => {
          const next = togglePrivacyMode()
          showToast('info', next ? 'حالت محرمانگی پیشخوان فعال شد' : 'حالت محرمانگی غیرفعال شد')
          onClose()
        },
      },
      ...(onQuickBackup && canOpenSettingsSection(role, 'backup')
        ? [
            {
              id: 'act-backup',
              kind: 'پشتیبان' as const,
              label: 'تهیه نسخه پشتیبان فوری',
              subtitle: 'ذخیره ایمن داده‌های کلینیک',
              color: '#0284c7',
              icon: Database,
              action: () => {
                onClose()
                onQuickBackup()
              },
            },
          ]
        : []),
    ]

    return [...quickActions, ...moduleEntries]
  }, [role, privacyMode, navigate, onClose, togglePrivacyMode, onQuickBackup])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allItems
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
    )
  }, [allItems, query])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="app-modal-overlay fixed inset-0 z-[100] flex items-start justify-center pt-[max(10dvh,env(safe-area-inset-top,16px))] px-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-150"
      dir="rtl"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع و فرمان‌های سامانه"
    >
      <div
        className="w-full max-w-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/15 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200/70 dark:border-white/10">
          <Search size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSelectedIndex((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSelectedIndex((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && filtered[selectedIndex]) {
                e.preventDefault()
                h.select()
                filtered[selectedIndex].action()
              }
            }}
            placeholder="جستجوی بخش‌ها یا فرمان سریع..."
            className="flex-1 min-h-[44px] py-2 bg-transparent text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 rounded-lg"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جستجوی سریع"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[55dvh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              نتیجه‌ای برای «{query}» یافت نشد
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon
              const selected = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    h.select()
                    item.action()
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-right transition-all cursor-pointer ${
                    selected
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30'
                      : 'border border-transparent hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-white/10 bg-white dark:bg-slate-900"
                      style={{ color: item.color }}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </p>
                      <p className="text-3xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-md text-3xs font-semibold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300">
                      {item.kind}
                    </span>
                    <ArrowLeft size={14} className={selected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300'} />
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200/70 dark:border-white/10 text-3xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Command size={12} />
            <span>جستجوی سریع فرمان‌ها و ماژول‌ها</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 font-mono">
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">↑↓</kbd>
            <span>انتخاب</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">Enter</kbd>
            <span>اجرا</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">Esc</kbd>
            <span>بستن</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
