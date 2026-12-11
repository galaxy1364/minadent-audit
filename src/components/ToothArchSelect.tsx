/**
 * MOD-FEAT-024 | یک انتخابگر دندان برای تمام برنامه
 *
 * گزارش مهدی: «همه جا که باید دندون انتخاب بکنم با همین شکل واقعی نشون
 * بده، یک‌پارچه همه جا.»
 *
 * تا امروز دو زبان برای یک کار وجود داشت: در ویزیت، دندان‌های تصویری
 * چارت؛ و در ثبت درمان، لابراتوار و ایمپلنت، یک ردیف دکمه‌ی عددی. پزشک
 * در یک صفحه دندان را می‌دید و دو صفحه بعد آن را می‌شمرد.
 *
 * این کامپوننت همان `ToothGlyph` چارت را به کار می‌برد — نه یک نسخه‌ی
 * شبیه به آن. اگر روزی شکل دندان عوض شود، همه‌جا با هم عوض می‌شود.
 *
 * چیدمان از رقیب (مینادنت.ir) گرفته شده و در عکس‌های واقعی برنامه‌شان
 * دیده شد: هر فک یک ردیف پیوسته، برچسب ربع‌دار زیر هر دندان، و خط وسط
 * دهان بین دو نیمه.
 */
import React, { useState } from 'react'
import { ToothGlyph } from './ToothGlyph'
import { toothLabel, toothSideLabel } from '../lib/toothLabel'
import { PalmerMark } from './PalmerMark'
import { upperRow, lowerRow, upperRowPrimary, lowerRowPrimary, isMidlineStart } from '../lib/palmerArch'
import type { ToothEntry } from '../lib/palmerArch'
import type { ToothCondition, ToothSurfaceCondition } from '../lib/toothConditions'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { toPersianDigits } from '../lib/persianDate'

export interface ToothArchSelectProps {
  label?: string
  /** شماره‌ی FDI انتخاب‌شده، یا رشته‌ی خالی. */
  value: string
  onChange: (fdi: string) => void
  /** فعال‌سازی انتخاب هم‌زمان چند دندان برای ثبت دسته‌ای چنددندانی */
  multiSelect?: boolean
  /** آرایه‌ی شماره‌های FDI انتخاب‌شده در حالت چنددندانی */
  selectedValues?: string[]
  /** تغییر انتخاب یک دندان در حالت چنددندانی */
  onToggleMulti?: (fdi: string) => void
  /** پاک‌سازی همه‌ی دندان‌های انتخاب‌شده در حالت چنددندانی */
  onClearMulti?: () => void
  /** نمایش دکمه‌ی «دندان شیری». */
  allowPrimary?: boolean
  /**
   * وضعیت ثبت‌شده‌ی هر دندان، اگر در دسترس باشد. بدون این هم کار می‌کند —
   * فرم‌هایی که پرونده‌ی دندانی را بارگذاری نکرده‌اند همه را سالم می‌بینند.
   */
  conditions?: Record<number, { condition: ToothCondition; surfaces: ToothSurfaceCondition[] }>
}

export function ToothArchSelect({
  label = 'دندان',
  value,
  onChange,
  multiSelect = false,
  selectedValues = [],
  onToggleMulti,
  onClearMulti,
  allowPrimary = true,
  conditions,
}: ToothArchSelectProps) {
  const [primary, setPrimary] = useState(false)
  const [jawView, setJawView] = useState<'all' | 'upper' | 'lower'>('all')
  const upper = primary ? upperRowPrimary : upperRow
  const lower = primary ? lowerRowPrimary : lowerRow
  const selected = Number(value)
  const selectedSet = new Set(selectedValues.map((v) => Number(v)))

  const glyphSize = jawView === 'all' ? 36 : 42

  const renderRow = (row: ToothEntry[], jaw: 'upper' | 'lower') => {
    const desktopGridClass = primary
      ? 'sm:grid sm:grid-cols-[repeat(5,minmax(0,1fr))_auto_repeat(5,minmax(0,1fr))] sm:overflow-visible'
      : 'sm:grid sm:grid-cols-[repeat(8,minmax(0,1fr))_auto_repeat(8,minmax(0,1fr))] sm:overflow-visible'

    return (
      /* MOD-FIX-013: dir="ltr" is the whole fix for the mirrored arch.
         A dental chart is drawn as if you are facing the patient, so the
         patient's RIGHT belongs on the viewer's LEFT. On Windows/Desktop (sm+),
         a responsive 8+1+8 (or 5+1+5) grid ensures ALL 32 teeth fit 100%
         simultaneously with zero clipping or horizontal scroll. */
      <div
        dir="ltr"
        data-testid={`tooth-arch-row-${jaw}`}
        className={`flex items-center gap-0.5 dock-scroll overflow-x-auto touch-pan-x [overscroll-behavior-x:contain] py-1 ${desktopGridClass}`}
      >
        {row.map((t, i) => {
          const isToothSelected = multiSelect ? selectedSet.has(t.fdi) : selected === t.fdi
          return (
            <React.Fragment key={t.fdi}>
              {/* Same midline rule as the numeric picker — one divider, at the
                  real boundary between the two sides. See MOD-FIX-006. */}
              {isMidlineStart(row, i) && (
                <div className="flex items-center justify-center gap-0.5 sm:gap-0.5 shrink-0 px-0.5 sm:px-0.5">
                  <span className={`text-base sm:text-sm font-bold select-none ${primary ? 'text-amber-500' : 'text-slate-400'}`}>
                    {jaw === 'upper' ? '┘' : '┐'}
                  </span>
                  <div className="w-px h-10 sm:h-11 bg-slate-300 dark:bg-slate-500 mx-0.5 shrink-0" />
                  <span className={`text-base sm:text-sm font-bold select-none ${primary ? 'text-amber-500' : 'text-slate-400'}`}>
                    {jaw === 'upper' ? '└' : '┌'}
                  </span>
                </div>
              )}
              <button
                type="button"
                aria-label={`دندان ${toothLabel(t.fdi)}`}
                aria-pressed={isToothSelected}
                onClick={() => {
                  chimes.playPop()
                  h.select()
                  if (multiSelect && onToggleMulti) {
                    onToggleMulti(String(t.fdi))
                  } else {
                    onChange(String(t.fdi))
                  }
                }}
                className={`shrink-0 sm:shrink sm:w-full sm:min-w-0 flex flex-col items-center justify-center rounded-lg p-0.5 sm:px-0 sm:py-0.5 transition-all-smooth press-scale sm:[&_svg]:w-full sm:[&_svg]:max-w-[34px] sm:[&_svg]:h-auto ${
                  isToothSelected ? 'bg-violet-100 dark:bg-violet-950/60 ring-2 ring-violet-500' : ''
                }`}
              >
                {jaw === 'lower' && (
                  <span className="text-3xs font-bold text-slate-500 dark:text-slate-400 mb-0.5 select-none">
                    {toPersianDigits(t.palmer)}
                  </span>
                )}
                <ToothGlyph
                  number={t.fdi}
                  condition={conditions?.[t.fdi]?.condition ?? 'healthy'}
                  surfaces={conditions?.[t.fdi]?.surfaces ?? []}
                  size={glyphSize}
                  selected={isToothSelected}
                />
                {jaw === 'upper' && (
                  <span className="text-3xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 select-none">
                    {toPersianDigits(t.palmer)}
                  </span>
                )}
              </button>
            </React.Fragment>
          )
        })}
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1.5">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">{label}</label>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-2xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-slate-600/50">
            <button
              type="button"
              aria-label="نمایش هر دو فک"
              onClick={() => {
                chimes.playPop()
                h.select()
                setJawView('all')
              }}
              className={`px-2 py-0.5 rounded-lg transition-all-smooth ${
                jawView === 'all'
                  ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 font-semibold shadow-xs'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              هر دو
            </button>
            <button
              type="button"
              aria-label="نمایش فقط فک بالا"
              onClick={() => {
                chimes.playPop()
                h.select()
                setJawView('upper')
              }}
              className={`px-2 py-0.5 rounded-lg transition-all-smooth ${
                jawView === 'upper'
                  ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 font-semibold shadow-xs'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              بالا
            </button>
            <button
              type="button"
              aria-label="نمایش فقط فک پایین"
              onClick={() => {
                chimes.playPop()
                h.select()
                setJawView('lower')
              }}
              className={`px-2 py-0.5 rounded-lg transition-all-smooth ${
                jawView === 'lower'
                  ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 font-semibold shadow-xs'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              پایین
            </button>
          </div>
          {allowPrimary && (
            <button
              type="button"
              onClick={() => {
                chimes.playPop()
                h.toggle()
                setPrimary((p) => !p)
                onChange('')
              }}
              className={`text-xs font-semibold px-2 py-1 rounded-lg transition-all-smooth press-scale ${
                primary ? 'bg-primary-700 text-white' : 'text-primary-700 dark:text-primary-400'
              }`}
            >
              دندان شیری
            </button>
          )}
        </div>
      </div>

      <div
        className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 space-y-1 ${primary ? 'bg-amber-50/30 border-amber-100 dark:bg-amber-900/10' : ''}`}
      >
        {(jawView === 'all' || jawView === 'upper') && (
          <>
            <div dir="ltr" className="flex items-center justify-between px-1 text-3xs text-slate-400">
              <span>راست بیمار</span>
              <span className="font-medium text-xs">فک بالا</span>
              <span>چپ بیمار</span>
            </div>
            {renderRow(upper, 'upper')}
          </>
        )}
        {jawView === 'all' && <div className="h-px bg-slate-200 dark:bg-slate-600 my-1" />}
        {(jawView === 'all' || jawView === 'lower') && (
          <>
            {jawView === 'lower' && (
              <div dir="ltr" className="flex items-center justify-between px-1 text-3xs text-slate-400">
                <span>راست بیمار</span>
                <span className="font-medium text-xs">فک پایین</span>
                <span>چپ بیمار</span>
              </div>
            )}
            {renderRow(lower, 'lower')}
            {jawView === 'all' && (
              <div dir="ltr" className="flex items-center justify-between px-1 text-3xs text-slate-400">
                <span>راست بیمار</span>
                <span className="font-medium text-xs">فک پایین</span>
                <span>چپ بیمار</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* The chosen tooth is stated in words as well as highlighted. On a
          scrolling arch the selected tooth can be off-screen, and a form
          that shows no answer at all reads as though nothing was chosen. */}
      {/* MOD-FEAT-033: the drawn bracket rather than the box-drawing
          character, so the confirmation line shows the same shape the
          chart does instead of a smaller lookalike. */}
      {multiSelect ? (
        <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedValues.length > 0 ? (
              <>
                <span className="font-bold text-violet-700 dark:text-violet-300">
                  {toPersianDigits(selectedValues.length)} دندان انتخاب‌شده:
                </span>
                {selectedValues.map((fdi) => (
                  <button
                    key={fdi}
                    type="button"
                    onClick={() => onToggleMulti?.(fdi)}
                    title="برای حذف کلیک کنید"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 font-bold text-[11px] hover:bg-violet-200 cursor-pointer"
                  >
                    <PalmerMark fdi={fdi} size={15} />
                    <span>×</span>
                  </button>
                ))}
              </>
            ) : (
              <span>چند دندان را با لمس انتخاب کنید (یا برای درمان عمومی خالی بگذارید)</span>
            )}
          </div>
          {selectedValues.length > 0 && onClearMulti && (
            <button
              type="button"
              onClick={onClearMulti}
              className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
            >
              پاک کردن همه
            </button>
          )}
        </div>
      ) : (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          {value ? (
            <>
              <span>انتخاب‌شده:</span>
              <PalmerMark fdi={value} size={20} />
              <span>{toothSideLabel(value)}</span>
            </>
          ) : (
            'دندانی انتخاب نشده'
          )}
        </p>
      )}
    </div>
  )
}

export default ToothArchSelect
