import { useMemo } from 'react'
import { X } from 'lucide-react'
import { Select, Input } from './ui'
import { CurrencyInput } from './CurrencyInput'
import { formatCurrency, toPersianDigits, toEnglishDigits } from '../lib/persianDate'
import {
  COST_KINDS,
  GROUP_LABELS,
  RETENTION_LABELS,
  costKindMeta,
  lineTotal,
  itemsTotal,
  totalsByGroup,
  type CostItemLike,
  type CostGroup,
} from '../lib/implantCosting'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import type { Doctor } from '../types'

/**
 * MOD-FIX-022 | یک ویرایشگر اقلام هزینه، نه دو
 *
 * v1.223 shipped two cost editors on one form — a chip section writing
 * a JSON column, and a dropdown editor writing a table — both by the
 * same author on the same day, either side of a context reset. Mehdi saw
 * both and said the form was not smart. He was right.
 *
 * This is the one that stays. The chips (the better interaction: tap
 * what was done) sit on top of the table (the better model: quantity,
 * retention, whose fee). Tap a chip, a priced row appears beneath. Tap
 * again, it goes.
 */

export interface EditableCostItem extends CostItemLike {
  /** شناسه‌ی موقت برای ردیف‌های تازه، تا ذخیره. */
  _key: string
}

export interface ImplantCostItemsEditorProps {
  items: EditableCostItem[]
  onChange: (items: EditableCostItem[]) => void
  doctors: Doctor[]
  /** قیمت خودِ فیکسچر، برای جمع کل. */
  fixturePrice: number
}

let seq = 0
const nextKey = () => `new-${Date.now()}-${seq++}`

const GROUP_ORDER: CostGroup[] = ['surgical', 'fee', 'prosthetic']

/** Four core optional surgical adjuncts shown upfront with empty-by-default amounts. */
const QUICK_ADJUNCT_KINDS: ReadonlyArray<{ kind: string; label: string }> = [
  { kind: 'bone_graft', label: 'پودر استخوان (پیوند استخوان)' },
  { kind: 'membrane', label: 'ممبران' },
  { kind: 'extraction', label: 'کشیدن دندان' },
  { kind: 'sinus_lift', label: 'سینوس لیفت' },
]
const QUICK_ADJUNCT_SET = new Set(QUICK_ADJUNCT_KINDS.map((k) => k.kind))

export function ImplantCostItemsEditor({ items, onChange, doctors, fixturePrice }: ImplantCostItemsEditorProps) {
  const active = useMemo(() => items.filter((i) => i.is_active !== false), [items])
  const groups = useMemo(() => totalsByGroup(active), [active])
  const total = fixturePrice + itemsTotal(active)

  const doctorOptions = [
    { value: '', label: 'بدون پزشک' },
    ...doctors.map((d) => ({ value: d.id, label: d.name || 'پزشک' })),
  ]
  const retentionOptions = Object.entries(RETENTION_LABELS).map(([value, label]) => ({ value, label }))

  const isOn = (kind: string) => active.some((i) => i.kind === kind)

  const getAdjunctValue = (kind: string): string => {
    const found = active.find((i) => i.kind === kind)
    return found && found.unit_price > 0 ? String(found.unit_price) : ''
  }

  const setAdjunctAmount = (kind: string, label: string, rawVal: string) => {
    const amount = Number(rawVal) || 0
    const existing = items.find((i) => i.kind === kind && i.is_active !== false)
    if (amount <= 0) {
      if (!existing) return
      onChange(
        items.flatMap((i) => (i._key !== existing._key ? [i] : i.id ? [{ ...i, is_active: false }] : []))
      )
      return
    }
    if (existing) {
      onChange(items.map((i) => (i._key === existing._key ? { ...i, unit_price: amount, quantity: 1 } : i)))
    } else {
      onChange([
        ...items,
        {
          _key: nextKey(),
          kind,
          label,
          variant: null,
          quantity: 1,
          unit_price: amount,
          doctor_id: null,
          is_active: true,
        },
      ])
    }
  }

  const toggle = (kind: string) => {
    chimes.playPop()
    h.select()
    // «سایر» can appear more than once — every "other" is a different
    // thing. Every named kind appears at most once; tap again removes it.
    if (kind !== 'other' && isOn(kind)) {
      onChange(
        items.flatMap((i) => {
          if (i.kind !== kind || i.is_active === false) return [i]
          return i.id ? [{ ...i, is_active: false }] : []
        })
      )
      return
    }
    const meta = costKindMeta(kind)
    onChange([
      ...items,
      {
        _key: nextKey(),
        kind,
        label: kind === 'other' ? '' : meta.label,
        variant: null,
        quantity: 1,
        unit_price: 0,
        doctor_id: null,
        is_active: true,
      },
    ])
  }

  const update = (key: string, patch: Partial<EditableCostItem>) =>
    onChange(items.map((i) => (i._key === key ? { ...i, ...patch } : i)))

  const remove = (key: string) => {
    chimes.playPop()
    h.delete()
    // Existing lines are deactivated, never deleted — same rule as every
    // table. A brand-new line that was never saved can simply go.
    onChange(items.flatMap((i) => (i._key !== key ? [i] : i.id ? [{ ...i, is_active: false }] : [])))
  }

  return (
    <div className="space-y-3">
      {/* ── هزینه‌های جانبی جراحی (اختیاری و خالی به‌صورت پیش‌فرض) ── */}
      <div className="p-3 rounded-2xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-900/50 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-black text-blue-900 dark:text-blue-200">
            هزینه‌های جانبی جراحی (اختیاری — خالی = صفر)
          </p>
          <span className="text-2xs font-bold text-blue-700/80 dark:text-blue-300/80">
            در صورت نیاز مبلغ را وارد کنید
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {QUICK_ADJUNCT_KINDS.map((adj) => (
            <CurrencyInput
              key={adj.kind}
              label={adj.label}
              value={getAdjunctValue(adj.kind)}
              onChange={(v) => setAdjunctAmount(adj.kind, adj.label, v)}
              placeholder="اختیاری (تومان)"
            />
          ))}
        </div>
      </div>

      {/* ── چیپ‌ها: سایر اقدامات جراحی، دستمزد و پروتز ──────────── */}
      {GROUP_ORDER.map((group) => (
        <div key={group}>
          <p className="text-2xs font-bold text-slate-500 mb-1.5">{GROUP_LABELS[group]}</p>
          <div className="flex flex-wrap gap-1.5">
            {COST_KINDS.filter((k) => k.group === group && k.kind !== 'other' && !QUICK_ADJUNCT_SET.has(k.kind)).map((k) => {
              const on = isOn(k.kind)
              return (
                <button
                  key={k.kind}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(k.kind)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all-smooth press-scale touch-manipulation ${
                    on
                      ? 'bg-primary-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {k.label}
                </button>
              )
            })}
            {group === 'surgical' && (
              <button
                type="button"
                onClick={() => toggle('other')}
                className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-slate-300 text-slate-500 press-scale touch-manipulation"
              >
                + سایر
              </button>
            )}
          </div>
        </div>
      ))}

      {/* ── ردیف‌ها: سایر اقلام انتخاب‌شده ─────────────────────── */}
      {active.filter((i) => !QUICK_ADJUNCT_SET.has(i.kind)).length > 0 && (
        <div className="space-y-2 pt-1">
          {active.filter((i) => !QUICK_ADJUNCT_SET.has(i.kind)).map((item) => {
            const meta = costKindMeta(item.kind)
            return (
              <div key={item._key} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-2">
                <div className="flex items-center gap-2">
                  {item.kind === 'other' ? (
                    <input
                      value={item.label}
                      onChange={(e) => update(item._key, { label: e.target.value })}
                      placeholder="عنوان — مثلاً لیزر"
                      className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-base sm:text-xs"
                    />
                  ) : (
                    <span className="flex-1 min-w-0 text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                      {item.label}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(item._key)}
                    aria-label={`حذف ${item.label}`}
                    className="p-1 rounded-lg text-slate-400 hover:text-error-600 press-scale transition-all-smooth"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className={`grid gap-2 ${meta.countable ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <CurrencyInput
                    label=""
                    value={String(item.unit_price || '')}
                    onChange={(v) => update(item._key, { unit_price: Number(v) || 0 })}
                    placeholder="قیمت (تومان)"
                  />
                  {meta.countable && (
                    <Input
                      label=""
                      type="text"
                      inputMode="numeric"
                      value={String(item.quantity)}
                      onChange={(v) =>
                        update(item._key, { quantity: Math.max(1, Number(toEnglishDigits(v).replace(/\D/g, '')) || 1) })
                      }
                      placeholder="تعداد"
                    />
                  )}
                </div>

                {meta.hasRetention && (
                  <Select
                    label=""
                    value={item.variant || ''}
                    onChange={(v) => update(item._key, { variant: v || null })}
                    options={retentionOptions}
                    placeholder="چسبی یا پیچ‌شونده"
                  />
                )}
                {meta.group === 'fee' && (
                  <Select
                    label=""
                    value={item.doctor_id || ''}
                    onChange={(v) => update(item._key, { doctor_id: v || null })}
                    options={doctorOptions}
                    placeholder="دستمزد مال کدام پزشک"
                  />
                )}
                {meta.countable && item.quantity > 1 && (
                  <p className="text-2xs text-slate-500">
                    {toPersianDigits(item.quantity)} × {formatCurrency(item.unit_price)} ={' '}
                    {formatCurrency(lineTotal(item))} ت
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── جمع، به شکلی که پول واقعاً حرکت می‌کند ──────────────── */}
      <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
        <div className="flex justify-between text-slate-500">
          <span>فیکسچر</span>
          <span>{formatCurrency(fixturePrice)} ت</span>
        </div>
        {groups.surgical > 0 && (
          <div className="flex justify-between text-slate-500">
            <span>جراحی</span>
            <span>{formatCurrency(groups.surgical)} ت</span>
          </div>
        )}
        {groups.fee > 0 && (
          <div className="flex justify-between text-slate-500">
            <span>دستمزد</span>
            <span>{formatCurrency(groups.fee)} ت</span>
          </div>
        )}
        {groups.prosthetic > 0 && (
          <div className="flex justify-between text-slate-500">
            <span>پروتز</span>
            <span>{formatCurrency(groups.prosthetic)} ت</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-slate-800 dark:text-slate-100 pt-1 border-t border-slate-200 dark:border-slate-700">
          <span>جمع کل</span>
          <span>{formatCurrency(total)} ت</span>
        </div>
      </div>
    </div>
  )
}

export default ImplantCostItemsEditor
