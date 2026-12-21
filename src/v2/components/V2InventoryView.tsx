import React, { useMemo, useState } from 'react'
import { ChevronRight, Package, Plus, Minus, AlertTriangle, Download } from 'lucide-react'
import { createInventoryItem, updateInventoryItem } from '../../lib/api'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { InventoryItem } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
  V2StatCard,
} from './V2Primitives'

type InvTab = 'all' | 'low'

export function V2InventoryView({
  items,
  onBack,
  onReload,
}: {
  items: InventoryItem[]
  onBack: () => void
  onReload: () => Promise<void>
}) {
  const [tab, setTab] = useState<InvTab>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [unit, setUnit] = useState('عدد')
  const [quantity, setQuantity] = useState('1')
  const [minQuantity, setMinQuantity] = useState('2')
  const [supplier, setSupplier] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeItems = useMemo(() => items.filter((i) => i.is_active !== false), [items])
  const lowItems = useMemo(
    () => activeItems.filter((i) => (Number(i.quantity) || 0) <= (Number(i.min_quantity) || 0)),
    [activeItems],
  )
  const filtered = tab === 'low' ? lowItems : activeItems

  const adjustQty = async (item: InventoryItem, delta: number) => {
    const next = Math.max(0, (Number(item.quantity) || 0) + delta)
    setSaving(true)
    try {
      await updateInventoryItem(item.id, { quantity: next })
      await onReload()
    } finally {
      setSaving(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('نام کالا الزامی است.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await createInventoryItem({
        name: name.trim(),
        brand: brand.trim() || null,
        unit: unit.trim() || 'عدد',
        quantity: Number(quantity) || 0,
        min_quantity: Number(minQuantity) || 0,
        supplier: supplier.trim() || null,
        expiry_date: expiryDate || null,
      })
      setName('')
      setBrand('')
      setSupplier('')
      setExpiryDate('')
      setQuantity('1')
      setMinQuantity('2')
      setCreateOpen(false)
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت کالا ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div data-testid="v2-inventory-view">
      <V2PageHeader
        title="انبار و مصرفی"
        subtitle="موجودی مواد و هشدار کسری"
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="خروجی اکسل انبار"
              onClick={() =>
                downloadUtf8BomCsv(
                  'minadent-inventory',
                  ['نام کالا', 'برند', 'موجودی', 'واحد', 'حداقل هشدار', 'تامین‌کننده', 'انقضا'],
                  activeItems.map((i) => [
                    i.name,
                    i.brand || '',
                    Number(i.quantity) || 0,
                    i.unit || 'عدد',
                    Number(i.min_quantity) || 0,
                    i.supplier || '',
                    i.expiry_date || '',
                  ]),
                )
              }
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Download size={18} />
            </button>
            <button
              type="button"
              aria-label="ثبت کالای جدید"
              onClick={() => {
                setError(null)
                setCreateOpen(true)
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Plus size={18} />
              <span>کالا</span>
            </button>
          </div>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <V2StatCard
            label="کل اقلام"
            value={toPersianDigits(activeItems.length)}
            hint="کالای فعال"
            icon={<Package size={18} />}
            tone="teal"
          />
          <V2StatCard
            label="موجودی کم"
            value={toPersianDigits(lowItems.length)}
            hint="نیازمند سفارش"
            icon={<AlertTriangle size={18} />}
            tone="rose"
          />
        </div>

        <V2SegmentedTabs<InvTab>
          ariaLabel="فیلتر انبار"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'all', label: 'همه', count: activeItems.length },
            { id: 'low', label: 'کسری موجودی', count: lowItems.length },
          ]}
        />

        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState
              icon={<Package size={24} />}
              title={tab === 'low' ? 'کسری موجودی وجود ندارد' : 'کالایی ثبت نشده است'}
              actionLabel={tab === 'all' ? 'ثبت کالای جدید' : undefined}
              onAction={tab === 'all' ? () => setCreateOpen(true) : undefined}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const qty = Number(item.quantity) || 0
                const min = Number(item.min_quantity) || 0
                const isLow = qty <= min
                return (
                  <div key={item.id} className="px-3.5 py-3 min-h-[72px] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                        {isLow && (
                          <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700">
                            کسری
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.brand || item.supplier || 'مواد مصرفی'}
                        {item.expiry_date ? ` • انقضا ${toJalaliStringPretty(item.expiry_date.slice(0, 10))}` : ''}
                        {item.unit_cost ? ` • ${formatCurrency(item.unit_cost)} ت` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={saving || qty <= 0}
                        aria-label={`کاهش موجودی ${item.name}`}
                        onClick={() => void adjustQty(item, -1)}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center disabled:opacity-40 cursor-pointer touch-manipulation"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="min-w-[42px] text-center text-sm font-black text-slate-900 tabular-nums">
                        {toPersianDigits(qty)}
                      </span>
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={`افزایش موجودی ${item.name}`}
                        onClick={() => void adjustQty(item, 1)}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-teal-200 bg-teal-50 text-teal-800 flex items-center justify-center disabled:opacity-40 cursor-pointer touch-manipulation"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>

      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت کالای جدید در انبار"
        footer={
          <button
            type="submit"
            form="v2-inventory-form"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer touch-manipulation"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره کالا'}
          </button>
        }
      >
        <form id="v2-inventory-form" onSubmit={handleCreate} className="space-y-3.5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-slate-700">نام کالا *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً کامپوزیت A2"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">برند</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">واحد</span>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">موجودی فعلی</span>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">حداقل هشدار</span>
              <input
                type="number"
                min={0}
                value={minQuantity}
                onChange={(e) => setMinQuantity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">تامین‌کننده</span>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">تاریخ انقضا</span>
              <input
                type="date"
                dir="ltr"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
        </form>
      </V2Sheet>
    </div>
  )
}
