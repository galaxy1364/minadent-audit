// PersonalFinance.tsx — مالی شخصی: وام، اجاره، چک شخصی، بدهی
// Deliberately separate from Billing.tsx (clinic business finances) —
// this tracks the owner's personal financial obligations.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import {
  PiggyBank,
  Plus,
  Landmark,
  Home,
  Banknote,
  HandCoins,
  Edit2,
  CalendarClock,
  Ban,
  Search,
  LayoutGrid,
  List,
  X,
  Wallet,
  ShieldCheck,
} from 'lucide-react'
import {
  fetchPersonalFinanceItems,
  createPersonalFinanceItem,
  updatePersonalFinanceItem,
  cancelPersonalFinanceItem,
} from '../lib/api'
import { toJalaliStringPretty, formatCurrency, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import type { PersonalFinanceItem, PersonalFinanceItemInput } from '../types'
import { Wizard, Card, Button, Input, Select, Textarea, Badge, EmptyState, Tabs, showToast } from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { CurrencyInput } from '../components/CurrencyInput'
import { downloadICSReminder } from '../lib/icsReminder'

const typeTabs: { key: PersonalFinanceItem['item_type']; label: string; icon: JSX.Element }[] = [
  { key: 'loan', label: 'وام', icon: <Landmark size={16} /> },
  { key: 'rent', label: 'اجاره', icon: <Home size={16} /> },
  { key: 'cheque', label: 'چک', icon: <Banknote size={16} /> },
  { key: 'debt', label: 'بدهی', icon: <HandCoins size={16} /> },
]

const statusMeta: Record<string, { label: string; color: string }> = {
  active: { label: 'فعال', color: 'primary' },
  completed: { label: 'تسویه شده', color: 'success' },
  overdue: { label: 'سررسید گذشته', color: 'error' },
  cancelled: { label: 'لغو شده', color: 'slate' },
}

export default function PersonalFinance() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const [items, setItems] = useState<PersonalFinanceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<PersonalFinanceItem['item_type']>('loan')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'overdue' | 'completed' | 'cancelled'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(() => {
    return (localStorage.getItem('minadent-personal-finance-view') as 'grid' | 'table') || 'grid'
  })

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.select()
    setViewMode(mode)
    localStorage.setItem('minadent-personal-finance-view', mode)
  }
  const [modalOpen, setModalOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState(0)
  const [editing, setEditing] = useState<PersonalFinanceItem | null>(null)
  const [saving, setSaving] = useState(false)

  const emptyForm = {
    title: '',
    counterparty: '',
    total_amount: '',
    paid_amount: '',
    due_date: '',
    monthly_amount: '',
    interest_rate: '',
    cheque_number: '',
    bank_name: '',
    status: 'active' as PersonalFinanceItem['status'],
    notes: '',
  }
  const [form, setForm] = useState(emptyForm)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await fetchPersonalFinanceItems())
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    loadData()
  }, [loadData])
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  const itemsForTab = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10)
    return items.filter((i) => {
      if (i.item_type !== tab) return false
      if (statusFilter === 'active' && i.status !== 'active') return false
      if (statusFilter === 'completed' && i.status !== 'completed') return false
      if (statusFilter === 'cancelled' && i.status !== 'cancelled') return false
      if (statusFilter === 'overdue') {
        const isOverdue = i.status === 'overdue' || (i.due_date && i.due_date < todayStr && i.status === 'active')
        if (!isOverdue) return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const matchesTitle = i.title.toLowerCase().includes(q)
        const matchesParty = (i.counterparty || '').toLowerCase().includes(q)
        const matchesCheque = (i.cheque_number || '').includes(q)
        const matchesBank = (i.bank_name || '').toLowerCase().includes(q)
        if (!matchesTitle && !matchesParty && !matchesCheque && !matchesBank) return false
      }
      return true
    })
  }, [items, tab, statusFilter, searchQuery])

  const tabStatusCounts = useMemo(() => {
    const tabItems = items.filter((i) => i.item_type === tab)
    const todayStr = new Date().toISOString().slice(0, 10)
    return {
      all: tabItems.length,
      active: tabItems.filter((i) => i.status === 'active').length,
      overdue: tabItems.filter(
        (i) => i.status === 'overdue' || (i.due_date && i.due_date < todayStr && i.status === 'active')
      ).length,
      completed: tabItems.filter((i) => i.status === 'completed').length,
      cancelled: tabItems.filter((i) => i.status === 'cancelled').length,
    }
  }, [items, tab])

  const stats = useMemo(() => {
    const totalOwed = items
      .filter((i) => i.status === 'active')
      .reduce((s, i) => s + (i.total_amount - i.paid_amount), 0)
    const totalPaid = items.reduce((s, i) => s + i.paid_amount, 0)
    const todayStr = new Date().toISOString().slice(0, 10)
    const overdueCount = items.filter(
      (i) => i.status === 'overdue' || (i.due_date && i.due_date < todayStr && i.status === 'active')
    ).length
    const activeCount = items.filter((i) => i.status === 'active').length
    const completedCount = items.filter((i) => i.status === 'completed').length
    return { totalOwed, totalPaid, overdueCount, activeCount, completedCount }
  }, [items])

  const openCreate = () => {
    h.tap()
    setEditing(null)
    // Smart default: loan/rent installments are almost always monthly,
    // so pre-suggest next month's date instead of leaving the (now
    // required) due-date field blank — still freely editable. Cheque
    // and informal debt due dates are real fixed dates on paper with no
    // sensible pattern to guess, so those stay blank.
    const suggestedDue =
      tab === 'loan' || tab === 'rent'
        ? (() => {
            const d = new Date()
            d.setMonth(d.getMonth() + 1)
            return d.toISOString().slice(0, 10)
          })()
        : ''
    setForm({ ...emptyForm, due_date: suggestedDue })
    setWizardStep(0)
    setModalOpen(true)
  }

  const openEdit = (item: PersonalFinanceItem) => {
    setEditing(item)
    setForm({
      title: item.title,
      counterparty: item.counterparty || '',
      total_amount: String(item.total_amount),
      paid_amount: String(item.paid_amount),
      due_date: item.due_date || '',
      monthly_amount: item.monthly_amount != null ? String(item.monthly_amount) : '',
      interest_rate: item.interest_rate != null ? String(item.interest_rate) : '',
      cheque_number: item.cheque_number || '',
      bank_name: item.bank_name || '',
      status: item.status,
      notes: item.notes || '',
    })
    setWizardStep(0)
    setModalOpen(true)
  }

  const handleSave = () => {
    if (!form.title.trim()) {
      showToast('error', 'عنوان الزامی است')
      return
    }
    if (!form.total_amount) {
      showToast('error', 'مبلغ کل الزامی است')
      return
    }
    const payload: PersonalFinanceItemInput = {
      item_type: tab,
      title: form.title,
      counterparty: form.counterparty || null,
      total_amount: Number(form.total_amount),
      paid_amount: form.paid_amount ? Number(form.paid_amount) : 0,
      due_date: form.due_date || null,
      monthly_amount: form.monthly_amount ? Number(form.monthly_amount) : null,
      interest_rate: form.interest_rate ? Number(form.interest_rate) : null,
      cheque_number: form.cheque_number || null,
      bank_name: form.bank_name || null,
      status: form.status,
      notes: form.notes || null,
    }
    confirmAction({
      type: editing ? 'edit' : 'create',
      title: editing ? 'ویرایش مورد مالی' : 'افزودن مورد مالی جدید',
      fields: [
        { label: 'عنوان', value: form.title, highlight: true },
        { label: 'مبلغ کل', value: `${formatCurrency(Number(form.total_amount))} ت` },
        { label: 'پرداخت‌شده', value: form.paid_amount ? `${formatCurrency(Number(form.paid_amount))} ت` : '۰ ت' },
      ],
      confirmLabel: editing ? 'ذخیره' : 'افزودن',
      onConfirm: async () => {
        setSaving(true)
        try {
          if (editing) await updatePersonalFinanceItem(editing.id, payload)
          else await createPersonalFinanceItem(payload)
          chimes.playSuccess()
          showToast('success', editing ? 'ویرایش شد' : 'اضافه شد')
          setModalOpen(false)
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const handleDelete = (item: PersonalFinanceItem) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'لغو مورد مالی',
      warning: 'این عملیات قابل بازگشت نیست',
      fields: [{ label: 'عنوان', value: item.title, highlight: true }],
      confirmLabel: 'تایید حذف',
      onConfirm: async () => {
        await cancelPersonalFinanceItem(item.id)
        chimes.playPop()
        showToast('success', 'لغو شد — در سوابق باقی ماند')
        await loadData()
      },
    })
  }

  const quickMarkPaid = (item: PersonalFinanceItem) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'تسویه کامل',
      fields: [{ label: 'عنوان', value: item.title, highlight: true }],
      confirmLabel: 'تایید تسویه',
      onConfirm: async () => {
        await updatePersonalFinanceItem(item.id, { paid_amount: item.total_amount, status: 'completed' })
        chimes.playSuccess()
        showToast('success', 'تسویه شد')
        await loadData()
      },
    })
  }

  // For recurring items (loan installments, rent — anything with a
  // monthly_amount): recording this period's payment should roll the
  // due date forward a month automatically, the way any real recurring-
  // bill tracker works — instead of staff having to manually retype next
  // month's date by hand every single time.
  const quickMarkMonthPaid = (item: PersonalFinanceItem) => {
    h.tap()
    const nextDue = item.due_date ? new Date(item.due_date) : new Date()
    nextDue.setMonth(nextDue.getMonth() + 1)
    const nextDueStr = nextDue.toISOString().slice(0, 10)
    const newPaid = item.paid_amount + (item.monthly_amount || 0)
    const isNowComplete = newPaid >= item.total_amount
    confirmAction({
      type: 'status',
      title: 'ثبت پرداخت این ماه',
      fields: [
        { label: 'عنوان', value: item.title, highlight: true },
        { label: 'مبلغ این ماه', value: `${formatCurrency(item.monthly_amount || 0)} ت` },
        ...(isNowComplete ? [] : [{ label: 'موعد بعدی', value: toJalaliStringPretty(nextDueStr) }]),
      ],
      confirmLabel: 'تایید پرداخت',
      onConfirm: async () => {
        await updatePersonalFinanceItem(item.id, {
          paid_amount: Math.min(newPaid, item.total_amount),
          due_date: isNowComplete ? item.due_date : nextDueStr,
          status: isNowComplete ? 'completed' : 'active',
        })
        chimes.playSuccess()
        showToast(
          'success',
          isNowComplete ? 'تسویه کامل شد' : `ثبت شد — موعد بعدی: ${toJalaliStringPretty(nextDueStr)}`
        )
        await loadData()
      },
    })
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className="space-y-4"
      {...ptr.handlers}
    >
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-purple-300 dark:border-purple-600 border-t-purple-600 dark:border-t-purple-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-3xs text-purple-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* ── Obsidian & Ivory Pro Personal Finance Command Center ── */}
      <div
        data-testid="floot-personal-finance-hero"
        className="clinical-bento-card rounded-2xl p-3.5 sm:p-4 text-slate-900 dark:text-slate-100"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600/10 dark:bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-700 dark:text-purple-300 shadow-xs shrink-0">
              <Wallet size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  مدیریت مالی شخصی پزشکان و مدیران
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-3xs font-extrabold bg-purple-600/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>تراز دفاتر مالی مستقل (طبق سند CLINIC-RULES.md)</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                وام، اجاره، چک و تعهدات شخصی — کاملاً تفکیک‌شده از دفاتر صندوق و درآمدهای کلینیک
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={openCreate}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-xs press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
            >
              <Plus size={16} strokeWidth={2.8} />
              <span>+ ثبت تعهد مالی جدید</span>
            </button>
          </div>
        </div>

        {/* 4 Live Personal Finance Capsules */}
        <div data-testid="personal-finance-quick-stats" className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 text-right">
          <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/60 flex flex-col justify-between">
            <span className="text-3xs sm:text-2xs font-extrabold text-rose-800 dark:text-rose-300 block truncate">مانده بدهی فعال</span>
            <span className="text-xs sm:text-sm font-black text-rose-950 dark:text-rose-200 font-mono mt-0.5 block truncate">
              {formatCurrency(stats.totalOwed)} تومان
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col justify-between">
            <span className="text-3xs sm:text-2xs font-extrabold text-emerald-800 dark:text-emerald-300 block truncate">کل پرداخت‌شده</span>
            <span className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-200 font-mono mt-0.5 block truncate">
              {formatCurrency(stats.totalPaid)} تومان
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 flex flex-col justify-between">
            <span className="text-3xs sm:text-2xs font-extrabold text-amber-800 dark:text-amber-300 block truncate">تعهدات فعال</span>
            <span className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-200 font-mono mt-0.5 block truncate">
              {toPersianDigits(stats.activeCount)} مورد
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/60 flex flex-col justify-between">
            <span className="text-3xs sm:text-2xs font-extrabold text-purple-800 dark:text-purple-300 block truncate">تسویه کامل</span>
            <span className="text-xs sm:text-sm font-black text-purple-950 dark:text-purple-200 font-mono mt-0.5 block truncate">
              {toPersianDigits(stats.completedCount)} مورد
            </span>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="hidden sm:block">
        <ReorderableStatGrid
          storageKey="personal-finance"
          items={[
            {
              key: 'owed',
              node: (
                <ModuleStatCard
                  moduleKey="personalFinance"
                  icon={<HandCoins size={20} />}
                  label="مانده‌ی بدهی فعال"
                  value={`${formatCurrency(stats.totalOwed)} ت`}
                />
              ),
            },
            {
              key: 'paid',
              node: (
                <ModuleStatCard
                  moduleKey="personalFinance"
                  icon={<PiggyBank size={20} />}
                  label="کل پرداخت‌شده"
                  value={`${formatCurrency(stats.totalPaid)} ت`}
                />
              ),
            },
            {
              key: 'active',
              node: (
                <ModuleStatCard
                  moduleKey="personalFinance"
                  icon={<Landmark size={20} />}
                  label="موارد فعال"
                  value={toPersianDigits(stats.activeCount)}
                />
              ),
            },
            {
              key: 'overdue',
              node: (
                <ModuleStatCard
                  moduleKey="personalFinance"
                  icon={<Banknote size={20} />}
                  label="سررسید گذشته"
                  value={toPersianDigits(stats.overdueCount)}
                />
              ),
            },
          ]}
        />
      </div>

      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Tabs
            tabs={typeTabs}
            active={tab}
            onChange={(k) => {
              h.tap()
              setTab(k as PersonalFinanceItem['item_type'])
            }}
          />
        </div>
        <Button variant="primary" size="sm" onClick={openCreate} className="hidden sm:inline-flex shrink-0">
          <Plus size={14} className="inline ml-1" /> افزودن
        </Button>
      </div>

      {/* Quick Filter Status Rail */}
      <div
        data-testid="floot-personal-finance-pills"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1"
      >
        {(
          [
            { key: 'all', label: 'همه موارد', count: tabStatusCounts.all },
            { key: 'active', label: 'فعال', count: tabStatusCounts.active },
            { key: 'overdue', label: 'سررسید گذشته', count: tabStatusCounts.overdue },
            { key: 'completed', label: 'تسویه شده', count: tabStatusCounts.completed },
            { key: 'cancelled', label: 'لغو شده', count: tabStatusCounts.cancelled },
          ] as const
        ).map((f) => {
          const isActive = statusFilter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                h.tap()
                setStatusFilter(f.key)
              }}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all-smooth flex items-center gap-1.5 shrink-0 press-scale cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-xs font-black'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-700'
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-3xs font-mono font-bold ${
                  isActive
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {toPersianDigits(f.count)}
              </span>
            </button>
          )
        })}
      </div>

      {/* Section Subheader */}
      <div
        data-testid="floot-personal-finance-section-header"
        className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/60 dark:border-slate-800"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">فهرست اقلام مالی و تعهدات</h2>
          <span className="px-2 py-0.5 rounded-full text-3xs font-black bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
            {toPersianDigits(itemsForTab.length)} مورد
          </span>
        </div>
        <button
          type="button"
          onClick={openCreate}
          data-testid="personal-finance-quick-add"
          className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1 cursor-pointer press-scale"
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>افزودن مورد جدید</span>
        </button>
      </div>

      {/* Search and View Switcher */}
      <Card className="p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی مالی شخصی"
              placeholder="جستجو در عنوان، طرف حساب، شماره چک یا بانک..."
              className="w-full pr-8 pl-8 py-2 min-h-[44px] text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="پاک کردن"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shrink-0">
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              className={`min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              title="نمایش کارتی"
              aria-label="نمایش کارتی"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              className={`min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              title="نمایش جدولی"
              aria-label="نمایش جدولی"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </Card>

      {itemsForTab.length === 0 ? (
        <EmptyState
          icon={<PiggyBank size={56} />}
          title="موردی یافت نشد"
          description="با فیلترهای دیگر جستجو کنید یا مورد جدیدی ثبت نمایید"
        />
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-bold">
                <th className="py-3 px-3">عنوان و طرف حساب</th>
                <th className="py-3 px-3">مبلغ کل / پرداختی</th>
                <th className="py-3 px-3">مانده و پیشرفت</th>
                <th className="py-3 px-3">موعد سررسید</th>
                <th className="py-3 px-3">اطلاعات قسط / چک</th>
                <th className="py-3 px-3">وضعیت</th>
                <th className="py-3 px-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {itemsForTab.map((item) => {
                const remaining = item.total_amount - item.paid_amount
                const progress = item.total_amount > 0 ? Math.min(100, (item.paid_amount / item.total_amount) * 100) : 0
                const meta = statusMeta[item.status] || statusMeta.active
                const todayStr = new Date().toISOString().slice(0, 10)
                const isOverdue = item.due_date && item.due_date < todayStr && item.status === 'active'

                return (
                  <tr key={item.id} className="hover:bg-teal-50/30 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{item.title}</div>
                      {item.counterparty && (
                        <div className="text-3xs text-slate-400 mt-0.5">طرف حساب: {item.counterparty}</div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        {formatCurrency(item.total_amount)} ت
                      </div>
                      <div className="text-3xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                        پرداختی: {formatCurrency(item.paid_amount)} ت
                      </div>
                    </td>
                    <td className="py-3 px-3 min-w-[130px]">
                      <div className="flex items-center justify-between text-3xs font-mono text-slate-500 mb-1">
                        <span>مانده: {formatCurrency(remaining)} ت</span>
                        <span>{toPersianDigits(Math.round(progress))}٪</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all-smooth"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {item.due_date ? (
                        <div
                          className={`font-mono text-2xs ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-600 dark:text-slate-300'}`}
                        >
                          {toJalaliStringPretty(item.due_date)}
                          {isOverdue && <span className="text-3xs block text-rose-500">(گذشته)</span>}
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {item.monthly_amount != null && item.monthly_amount > 0 ? (
                        <div className="text-3xs text-slate-600 dark:text-slate-300">
                          قسط: {formatCurrency(item.monthly_amount)} ت
                        </div>
                      ) : item.cheque_number ? (
                        <div className="text-3xs text-slate-600 dark:text-slate-300 font-mono">
                          چک #{toPersianDigits(item.cheque_number)} {item.bank_name && `(${item.bank_name})`}
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Badge color={isOverdue ? 'error' : meta.color}>{isOverdue ? 'سررسید گذشته' : meta.label}</Badge>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {remaining > 0 &&
                          item.status === 'active' &&
                          item.monthly_amount != null &&
                          item.monthly_amount > 0 && (
                            <button
                              type="button"
                              onClick={() => quickMarkMonthPaid(item)}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-3xs font-bold hover:bg-teal-100 transition-colors press-scale cursor-pointer border border-teal-200/60 dark:border-teal-800/60 touch-manipulation"
                              title="ثبت پرداخت این ماه"
                            >
                              پرداخت قسط
                            </button>
                          )}
                        {remaining > 0 && item.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => quickMarkPaid(item)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-3xs font-bold hover:bg-emerald-100 transition-colors press-scale cursor-pointer border border-emerald-200/60 dark:border-emerald-800/60 touch-manipulation"
                            title="تسویه کامل"
                          >
                            تسویه
                          </button>
                        )}
                        {item.due_date && item.status === 'active' && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadICSReminder({
                                title: `سررسید ${typeTabs.find((t) => t.key === item.item_type)?.label} — ${item.title}`,
                                description: `مبلغ باقی‌مانده: ${formatCurrency(remaining)} تومان`,
                                dueDate: item.due_date!,
                                filename: `finance-reminder-${item.id}.ics`,
                              })
                            }
                            className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 border border-slate-200/60 dark:border-slate-700/60 transition-colors press-scale cursor-pointer touch-manipulation"
                            title="دانلود یادآوری تقویم ICS"
                            aria-label="یادآوری"
                          >
                            <CalendarClock size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 border border-slate-200/60 dark:border-slate-700/60 transition-colors press-scale cursor-pointer touch-manipulation"
                          title="ویرایش"
                          aria-label="ویرایش"
                        >
                          <Edit2 size={13} />
                        </button>
                        {item.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200/60 dark:border-slate-700/60 transition-colors press-scale cursor-pointer touch-manipulation"
                            title="لغو"
                            aria-label="لغو"
                          >
                            <Ban size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {itemsForTab.map((item) => {
            const remaining = item.total_amount - item.paid_amount
            const progress = item.total_amount > 0 ? Math.min(100, (item.paid_amount / item.total_amount) * 100) : 0
            const meta = statusMeta[item.status] || statusMeta.active
            return (
              <Card
                key={item.id}
                className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
                    {item.counterparty && <p className="text-2xs text-slate-400">{item.counterparty}</p>}
                  </div>
                  <Badge color={meta.color}>{meta.label}</Badge>
                </div>
                <div className="mt-2">
                  <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-slate-400 mb-1">
                    <span>
                      {formatCurrency(item.paid_amount)} از {formatCurrency(item.total_amount)} ت
                    </span>
                    {item.due_date && <span>سررسید: {toJalaliStringPretty(item.due_date)}</span>}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-success-500 transition-all-smooth"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
                {item.monthly_amount != null && (
                  <p className="text-2xs text-slate-400 mt-1.5">قسط ماهانه: {formatCurrency(item.monthly_amount)} ت</p>
                )}
                {item.cheque_number && (
                  <p className="text-2xs text-slate-400 mt-0.5">
                    شماره چک: {toPersianDigits(item.cheque_number)} {item.bank_name && `— ${item.bank_name}`}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  {remaining > 0 && item.status === 'active' && (
                    <button
                      onClick={() => quickMarkPaid(item)}
                      className="px-2.5 py-1 rounded-lg bg-success-50 dark:bg-success-950/40 text-success-700 dark:text-success-300 text-xs font-medium hover:bg-success-100 transition-colors"
                    >
                      تسویه کامل
                    </button>
                  )}
                  {remaining > 0 &&
                    item.status === 'active' &&
                    item.monthly_amount != null &&
                    item.monthly_amount > 0 && (
                      <button
                        onClick={() => quickMarkMonthPaid(item)}
                        className="px-2.5 py-1 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-medium hover:bg-primary-100 transition-colors"
                      >
                        ثبت پرداخت این ماه
                      </button>
                    )}
                  {item.due_date && item.status === 'active' && (
                    <button
                      onClick={() =>
                        downloadICSReminder({
                          title: `سررسید ${typeTabs.find((t) => t.key === item.item_type)?.label} — ${item.title}`,
                          description: `مبلغ باقی‌مانده: ${formatCurrency(remaining)} تومان`,
                          dueDate: item.due_date!,
                          filename: `finance-reminder-${item.id}.ics`,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-200 transition-colors"
                    >
                      <CalendarClock size={12} className="inline ml-1" /> یادآوری
                    </button>
                  )}
                  <button
                    onClick={() => openEdit(item)}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 transition-colors mr-auto"
                  >
                    <Edit2 size={12} className="inline ml-1" /> ویرایش
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="px-2.5 py-1 rounded-lg bg-error-50 dark:bg-error-950/40 text-error-600 dark:text-error-400 text-xs font-medium hover:bg-error-100 transition-colors"
                  >
                    <Ban size={12} className="inline ml-1" /> لغو
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Wizard
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش مورد مالی' : `${typeTabs.find((t) => t.key === tab)?.label} جدید`}
        step={wizardStep}
        onStepChange={setWizardStep}
        onFinish={handleSave}
        saving={saving}
        steps={[
          {
            label: 'اطلاعات پایه',
            validate: () => (!form.title.trim() ? 'عنوان الزامی است' : null),
            content: (
              <>
                <Input
                  label="عنوان *"
                  value={form.title}
                  onChange={(v) => setForm({ ...form, title: v })}
                  placeholder={
                    tab === 'loan'
                      ? 'مثلاً: وام بانک ملت'
                      : tab === 'rent'
                        ? 'اجاره مطب'
                        : tab === 'cheque'
                          ? 'چک شماره ۱۲۳'
                          : 'بدهی به فلانی'
                  }
                />
                <Input
                  label="طرف حساب (بانک/موجر/طلبکار)"
                  value={form.counterparty}
                  onChange={(v) => setForm({ ...form, counterparty: v })}
                  placeholder="نام بانک، موجر یا طرف حساب"
                />
                {tab === 'cheque' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="شماره چک"
                      value={form.cheque_number}
                      onChange={(v) => setForm({ ...form, cheque_number: v })}
                      dir="ltr"
                    />
                    <Input
                      label="نام بانک"
                      value={form.bank_name}
                      onChange={(v) => setForm({ ...form, bank_name: v })}
                    />
                  </div>
                )}
              </>
            ),
          },
          {
            label: 'مبلغ',
            validate: () => (!form.total_amount || Number(form.total_amount) <= 0 ? 'مبلغ کل الزامی است' : null),
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <CurrencyInput
                    label="مبلغ کل (ت) *"
                    value={form.total_amount}
                    onChange={(v) => setForm({ ...form, total_amount: v })}
                  />
                  <CurrencyInput
                    label="پرداخت‌شده تا الان (ت)"
                    value={form.paid_amount}
                    onChange={(v) => setForm({ ...form, paid_amount: v })}
                  />
                </div>
                {tab === 'loan' && (
                  <div className="grid grid-cols-2 gap-3">
                    <CurrencyInput
                      label="قسط ماهانه (ت)"
                      value={form.monthly_amount}
                      onChange={(v) => setForm({ ...form, monthly_amount: v })}
                    />
                    <Input
                      label="نرخ سود (٪)"
                      type="number"
                      value={form.interest_rate}
                      onChange={(v) => setForm({ ...form, interest_rate: v })}
                      placeholder="0"
                    />
                  </div>
                )}
                {tab === 'rent' && (
                  <CurrencyInput
                    label="اجاره‌ی ماهانه (ت)"
                    value={form.monthly_amount}
                    onChange={(v) => setForm({ ...form, monthly_amount: v })}
                  />
                )}
              </>
            ),
          },
          {
            label: 'سررسید و وضعیت',
            validate: () => (!form.due_date ? 'تاریخ سررسید الزامی است' : null),
            content: (
              <>
                <PersianDateInput
                  label="تاریخ سررسید *"
                  value={form.due_date}
                  onChange={(v) => setForm({ ...form, due_date: v })}
                />
                <Select
                  label="وضعیت"
                  value={form.status}
                  onChange={(v) => setForm({ ...form, status: v as PersonalFinanceItem['status'] })}
                  options={Object.entries(statusMeta).map(([k, v]) => ({ value: k, label: v.label }))}
                />
                <Textarea
                  label="یادداشت"
                  value={form.notes}
                  onChange={(v) => setForm({ ...form, notes: v })}
                  rows={2}
                />
              </>
            ),
          },
        ]}
      />

      {ConfirmActionModal}
    </div>
  )
}
