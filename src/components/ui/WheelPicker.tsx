import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { h } from '../../lib/haptics'
import type { WheelOption } from '../../lib/dentalLabCatalog'

const ITEM_HEIGHT = 44

export interface WheelPickerProps {
  options: WheelOption[]
  value: string
  onChange: (value: string) => void
  accentColor?: string
  ariaLabel?: string
  className?: string
  dir?: 'rtl' | 'ltr'
}

/**
 * iPhone-style scrollable drum wheel picker with snap physics,
 * pointer drag-to-roll support on desktop, and touch momentum on mobile.
 */
export function WheelPicker({
  options,
  value,
  onChange,
  accentColor = '#8B5CF6',
  ariaLabel,
  className = '',
  dir,
}: WheelPickerProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const dragState = useRef<{ active: boolean; startY: number; startTop: number; moved: boolean }>({
    active: false,
    startY: 0,
    startTop: 0,
    moved: false,
  })
  const scrollTimer = useRef<number | null>(null)

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value || o.label === value)
  )

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const targetTop = selectedIndex * ITEM_HEIGHT
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      if (typeof el.scrollTo === 'function') {
        el.scrollTo({ top: targetTop, behavior: 'auto' })
      } else {
        el.scrollTop = targetTop
      }
    }
  }, [selectedIndex])

  const commitFromScroll = () => {
    const el = listRef.current
    if (!el || options.length === 0) return
    const idx = Math.min(options.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)))
    const opt = options[idx]
    if (opt && opt.value !== value) {
      h.tap()
      onChange(opt.value)
    }
  }

  const handleScroll = () => {
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(commitFromScroll, 80)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    const el = listRef.current
    if (!el) return
    dragState.current = { active: true, startY: e.clientY, startTop: el.scrollTop, moved: false }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !listRef.current) return
    const delta = e.clientY - dragState.current.startY
    if (Math.abs(delta) > 4) dragState.current.moved = true
    listRef.current.scrollTop = dragState.current.startTop - delta
  }

  const handlePointerUp = () => {
    if (!dragState.current.active) return
    dragState.current.active = false
    commitFromScroll()
  }

  const selectIndex = (idx: number) => {
    if (dragState.current.moved) return
    const el = listRef.current
    const opt = options[idx]
    if (!opt) return
    h.tap()
    onChange(opt.value)
    if (el) {
      if (typeof el.scrollTo === 'function') {
        el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' })
      } else {
        el.scrollTop = idx * ITEM_HEIGHT
      }
    }
  }

  return (
    <div
      className={`relative h-[132px] rounded-2xl bg-slate-100/85 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 overflow-hidden select-none ${className}`}
      aria-label={ariaLabel}
      dir={dir}
    >
      {/* Center iOS selection band */}
      <div
        className="pointer-events-none absolute inset-x-1.5 top-[44px] h-[44px] rounded-xl border shadow-2xs z-10"
        style={{
          backgroundColor: `${accentColor}14`,
          borderColor: `${accentColor}40`,
        }}
      />
      {/* Top & bottom fade masks */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[40px] bg-gradient-to-b from-slate-100/95 dark:from-slate-800/95 to-transparent z-20" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[40px] bg-gradient-to-t from-slate-100/95 dark:from-slate-800/95 to-transparent z-20" />

      <div
        ref={listRef}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        role="listbox"
        aria-label={ariaLabel}
        className="h-full overflow-y-auto no-scrollbar snap-y snap-mandatory touch-pan-y cursor-grab active:cursor-grabbing"
        style={{ paddingTop: ITEM_HEIGHT, paddingBottom: ITEM_HEIGHT }}
      >
        {options.map((opt, idx) => {
          const isSelected = opt.value === value || opt.label === value
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => selectIndex(idx)}
              className={`w-full h-[44px] min-h-[44px] px-3 snap-center flex items-center justify-center text-center transition-all cursor-pointer truncate ${
                isSelected
                  ? 'text-xs font-black text-slate-900 dark:text-white scale-100'
                  : 'text-[11px] font-semibold text-slate-500 dark:text-slate-400 opacity-60 scale-95'
              }`}
            >
              <span className="truncate">{opt.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export interface WheelSelectFieldProps {
  label: string
  options: WheelOption[]
  value: string
  onChange: (value: string) => void
  accentColor?: string
  placeholder?: string
  dir?: 'rtl' | 'ltr'
}

/**
 * Compact Bolt-style form field that opens an inline iPhone WheelPicker on tap,
 * keeping forms compact while providing smooth scroll-wheel selection.
 */
export function WheelSelectField({
  label,
  options,
  value,
  onChange,
  accentColor = '#8B5CF6',
  placeholder = 'انتخاب کنید...',
  dir,
}: WheelSelectFieldProps) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value || o.label === value)

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">
          {label}
        </label>
      )}
      <select
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          h.tap()
          setOpen((prev) => !prev)
        }}
        aria-expanded={open}
        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 transition-all cursor-pointer touch-manipulation"
      >
        <span className="truncate">{current?.label || value || placeholder}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="space-y-1.5 pt-0.5 animate-in fade-in duration-150">
          <WheelPicker
            options={options}
            value={value}
            onChange={onChange}
            accentColor={accentColor}
            ariaLabel={label}
            dir={dir}
          />
          <button
            type="button"
            onClick={() => {
              h.tap()
              setOpen(false)
            }}
            className="w-full min-h-[44px] py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            style={{ backgroundColor: accentColor }}
          >
            <Check size={14} />
            <span>تأیید انتخاب</span>
          </button>
        </div>
      )}
    </div>
  )
}
