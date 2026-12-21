import React, { useMemo, useState } from 'react'
import { ChevronRight, Home, Plus, CheckCircle2, Clock } from 'lucide-react'
import { clinicLocalDate } from '../../lib/clinicDate'
import { formatCurrency, toJalaliStringPretty } from '../../lib/persianDate'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
  V2StatCard,
} from './V2Primitives'

export const V2_PERSONAL_FINANCE_KEY = 'minadent_v2_personal_finance_v1'

export interface PersonalFinanceEntry {
  id: string
  title: string
  category: string
  amount: number
  dueDate: string
  paid: boolean
  archived?: boolean
}

const CATEGORIES = ['اجاره مطب', 'اجاره منزل', 'قبوض', 'قسط شخصی', 'خرج‌شده به غیر', 'سایر']

function loadEntries(): PersonalFinanceEntry[] {
  try {
    if (typeof window === 'undefined') return []
    const raw = window.localStorage.getItem(V2_PERSONAL_FINANCE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveEntries(entries: PersonalFinanceEntry[]) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(V2_PERSONAL_FINANCE_KEY, JSON.stringify(entries))
    }
  } catch {
    // ignore quota errors
  }
}

type FilterTab = 'pending' | 'paid' | 'all'

export function V2PersonalFinanceView({
  onBack,
  initialEntries,
}: {
  onBack: () => void
  initialEntries?: PersonalFinanceEntry[]
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [entries, setEntries] = useState<PersonalFinanceEntry[]>(() => initialEntries ?? loadEntries())
  const [tab, setTab] = useState<FilterTab>('pending')
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(todayIso)
  const [error, setError] = useState<string | null>(null)

  const activeEntries = useMemo(() => entries.filter((e) => !e.archived), [entries])
  const filtered = useMemo(() => {
    const sorted = [...activeEntries].sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
    if (tab === 'pending') return sorted.filter((e) => !e.paid)
    if (tab === 'paid') return sorted.filter((e) => e.paid)
    return sorted
  }, [activeEntries, tab])

  const totalPending = useMemo(
    () => activeEntries.filter((e) => !e.paid).reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [activeEntries],
  )
  const totalPaid = useMemo(
    () => activeEntries.filter((e) => e.paid).reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [activeEntries],
  )

  const persist = (next: PersonalFinanceEntry[]) => {
    setEntries(next)
    saveEntries(next)
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount.replace(/[^\d]/g, ''))
    if (!title.trim()) {
      setError('عنوان مورد الزامی است.')
      return
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('مبلغ معتبر وارد کنید.')
      return
    }
    const next: PersonalFinanceEntry[] = [
      {
        id: `pf-${Date.now()}`,
        title: title.trim(),
        category,
        amount: num,
        dueDate: dueDate || todayIso,
        paid: false,
      },
      ...entries,
    ]
    persist(next)
    setTitle('')
    setAmount('')
    setError(null)
    setCreateOpen(false)
  }

  const togglePaid = (id: string) => {
    persist(entries.map((item) => (item.id === id ? { ...item, paid: !item.paid } : item)))
  }

  return (
    <div data-testid="v2-personal-finance-view">
      <V2PageHeader
        title="مالی شخصی"
        subtitle="کاملاً جدا از حساب مطب و بیماران"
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
          <button
            type="button"
            aria-label="ثبت مورد شخصی"
            onClick={() => {
              setError(null)
              setCreateOpen(true)
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Plus size={18} />
            <span>جدید</span>
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <V2StatCard
            label="مانده پرداخت‌نشده"
            value={formatCurrency(totalPending)}
            hint="تومان"
            icon={<Clock size={18} />}
            tone="rose"
          />
          <V2StatCard
            label="پرداخت‌شده"
            value={formatCurrency(totalPaid)}
            hint="تومان"
            icon={<CheckCircle2 size={18} />}
            tone="teal"
          />
        </div>

        <V2SegmentedTabs<FilterTab>
          ariaLabel="فیلتر مالی شخصی"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'pending', label: 'در انتظار', count: activeEntries.filter((e) => !e.paid).length },
            { id: 'paid', label: 'پرداخت‌شده', count: activeEntries.filter((e) => e.paid).length },
            { id: 'all', label: 'همه', count: activeEntries.length },
          ]}
        />

        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState
              icon={<Home size={24} />}
              title="موردی ثبت نشده است"
              actionLabel="ثبت مورد جدید"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 min-h-[68px] flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {item.category}
                      {item.dueDate ? ` • سررسید ${toJalaliStringPretty(item.dueDate)}` : ''}
                      {` • ${formatCurrency(item.amount)} ت`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePaid(item.id)}
                    className={`shrink-0 min-h-[40px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer touch-manipulation ${
                      item.paid
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:text-teal-800'
                    }`}
                  >
                    {item.paid ? 'پرداخت شد' : 'علامت پرداخت'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </V2Card>
      </main>

      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت هزینه / تعهد شخصی"
        footer={
          <button
            type="submit"
            form="v2-personal-finance-form"
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer touch-manipulation"
          >
            ذخیره
          </button>
        }
      >
        <form id="v2-personal-finance-form" onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">عنوان *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً اجاره آذر مطب"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700 block">دسته‌بندی</span>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    category === c
                      ? 'bg-teal-900 text-white border-teal-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">مبلغ (تومان) *</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="25000000"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm text-left tabular-nums"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">تاریخ سررسید</span>
              <input
                type="date"
                dir="ltr"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
        </form>
      </V2Sheet>
    </div>
  )
}
