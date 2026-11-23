// Inventory.tsx - Persian RTL Dental Clinic Inventory Management
import { useState, useEffect, useCallback, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'
import { PageCardSkeletonList } from '../components/PageSkeletonShell'
import {
  Package,
  Boxes,
  Search,
  Plus,
  Minus,
  Edit2,
  AlertTriangle,
  TrendingDown,
  PackageCheck,
  ScanLine,
  Archive,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { CHART_AXIS_COLOR_STRONG } from '../lib/colorTokens'
import { BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, Cell } from 'recharts'
import {
  fetchInventoryItems,
  fetchInventoryCategories,
  createInventoryItem,
  updateInventoryItem,
  deactivateInventoryItem,
} from '../lib/api'
import { formatCurrency, formatNumber, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { useConfirmAction } from '../components/ConfirmAction'
import { InventoryItemInput, InventoryItemWithRelations, InventoryCategory } from '../types'
import { Wizard, Card, Button, Input, Select, Textarea, Badge, EmptyState, Tabs, showToast } from '../components/ui'
import { scoreFields } from '../lib/fuzzySearch'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { CurrencyInput } from '../components/CurrencyInput'
import { chimes } from '../lib/chimes'

// ============================================================================
// Constants
// ============================================================================

const CHART_COLORS = [
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#84cc16',
]

const itemUnits = [
  { value: 'piece', label: 'عدد' },
  { value: 'box', label: 'جعبه' },
  { value: 'pack', label: 'بسته' },
  { value: 'bottle', label: 'بطری' },
  { value: 'tube', label: 'تیوب' },
  { value: 'set', label: 'ست' },
  { value: 'gram', label: 'گرم' },
  { value: 'milliliter', label: 'میلی‌لیتر' },
]

function getStockStatus(item: InventoryItemWithRelations): { label: string; color: string } {
  const qty = item.quantity ?? 0
  const min = item.min_quantity ?? 0
  if (qty <= 0) return { label: 'ناموجود', color: 'error' }
  if (min > 0 && qty <= min) return { label: 'رو به اتمام', color: 'warning' }
  return { label: 'موجود', color: 'success' }
}

function getUnitLabel(unit: string | null) {
  if (!unit) return 'عدد'
  return itemUnits.find((u) => u.value === unit)?.label || unit
}

// ============================================================================
// Main Component
// ============================================================================

export default function Inventory() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [activeTab, setActiveTab] = useState('items')
  const [items, setItems] = useState<InventoryItemWithRelations[]>([])
  const [categories, setCategories] = useState<InventoryCategory[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [quickFilter, setQuickFilter] = useState<'all' | 'low' | 'out' | 'sufficient'>('all')
  const [filterCategory, setFilterCategory] = useState('')

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [invWizardStep, setInvWizardStep] = useState(0)
  const [editingItem, setEditingItem] = useState<InventoryItemWithRelations | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    category_id: '',
    unit: 'piece',
    quantity: '',
    min_quantity: '',
    unit_cost: '',
    supplier: '',
    location: '',
    notes: '',
    barcode: '',
  })
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanMode, setScanMode] = useState<'quick' | 'form'>('quick')

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [its, cats] = await Promise.all([fetchInventoryItems(), fetchInventoryCategories()])
      setItems(its)
      setCategories(cats)
    } catch (err) {
      console.error('Error loading inventory:', err)
      showToast('error', 'خطا در بارگذاری انبار')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(['inventory_items', 'inventory_categories'], () => loadData(true))
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  const filteredItems = useMemo(() => {
    let result = items.filter((i) => {
      if (lowStockOnly || quickFilter === 'low') {
        const qty = i.quantity ?? 0
        const min = i.min_quantity ?? 0
        if (!(min > 0 && qty <= min && qty > 0)) return false
      } else if (quickFilter === 'out') {
        if ((i.quantity ?? 0) > 0) return false
      } else if (quickFilter === 'sufficient') {
        const qty = i.quantity ?? 0
        const min = i.min_quantity ?? 0
        if (qty <= 0 || (min > 0 && qty <= min)) return false
      }
      if (filterCategory && i.category_id !== filterCategory) return false
      return true
    })
    if (searchQuery.trim()) {
      const scored = result
        .map((i) => ({
          item: i,
          score: scoreFields(searchQuery, [
            { value: i.name, weight: 1.2 },
            { value: i.brand || '', weight: 0.9 },
          ]),
        }))
        .filter((r) => r.score !== null) as { item: (typeof result)[number]; score: number }[]
      scored.sort((a, b) => b.score - a.score)
      result = scored.map((r) => r.item)
    }
    return result
  }, [items, searchQuery, lowStockOnly, quickFilter, filterCategory])

  const stats = useMemo(() => {
    const totalItems = items.length
    const lowStock = items.filter((i) => {
      const qty = i.quantity ?? 0
      const min = i.min_quantity ?? 0
      return min > 0 && qty <= min && qty > 0
    }).length
    const outOfStock = items.filter((i) => (i.quantity ?? 0) <= 0).length
    const totalValue = items.reduce((sum, i) => sum + (i.quantity ?? 0) * (i.unit_cost ?? 0), 0)
    return { totalItems, lowStock, outOfStock, totalValue }
  }, [items])

  const categoryChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    items.forEach((i) => {
      const name = i.category?.name || 'بدون دسته'
      counts[name] = (counts[name] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [items])

  const categoryOptions = useMemo(() => {
    return categories.map((c) => ({ value: c.id, label: c.name }))
  }, [categories])

  // ===========================================================================
  // Modal Handlers
  // ===========================================================================

  const openCreateModal = () => {
    h.tap()
    setEditingItem(null)
    setInvWizardStep(0)
    setFormData({
      name: '',
      brand: '',
      category_id: '',
      unit: 'piece',
      quantity: '',
      min_quantity: '',
      unit_cost: '',
      supplier: '',
      location: '',
      notes: '',
      barcode: '',
    })
    setModalOpen(true)
  }

  const openEditModal = (item: InventoryItemWithRelations) => {
    h.tap()
    setEditingItem(item)
    setFormData({
      name: item.name,
      brand: item.brand || '',
      category_id: item.category_id || '',
      unit: item.unit || 'piece',
      quantity: item.quantity != null ? String(item.quantity) : '',
      min_quantity: item.min_quantity != null ? String(item.min_quantity) : '',
      unit_cost: item.unit_cost != null ? String(item.unit_cost) : '',
      supplier: item.supplier || '',
      location: item.location || '',
      notes: item.notes || '',
      barcode: item.barcode || '',
    })
    setInvWizardStep(0)
    setModalOpen(true)
  }

  const handleSave = () => {
    if (!formData.name.trim()) {
      showToast('error', 'نام اقلام الزامی است')
      chimes.playWarning()
      return
    }
    if (formData.quantity && Number(formData.quantity) < 0) {
      showToast('error', 'موجودی نمی‌تواند منفی باشد')
      chimes.playWarning()
      return
    }
    if (formData.min_quantity && Number(formData.min_quantity) < 0) {
      showToast('error', 'حداقل موجودی نمی‌تواند منفی باشد')
      chimes.playWarning()
      return
    }
    const payload: InventoryItemInput = {
      name: formData.name.trim(),
      brand: formData.brand || null,
      category_id: formData.category_id || null,
      unit: formData.unit,
      quantity: formData.quantity ? Number(formData.quantity) : 0,
      min_quantity: formData.min_quantity ? Number(formData.min_quantity) : 0,
      unit_cost: formData.unit_cost ? Number(formData.unit_cost) : null,
      supplier: formData.supplier || null,
      location: formData.location || null,
      notes: formData.notes || null,
      is_active: true,
      barcode: formData.barcode || null,
    }
    confirmAction({
      type: editingItem ? 'edit' : 'create',
      title: editingItem ? 'ویرایش اقلام' : 'افزودن اقلام جدید',
      fields: [
        { label: 'نام', value: payload.name, highlight: true },
        { label: 'برند', value: payload.brand || '-' },
        { label: 'تعداد', value: toPersianDigits(payload.quantity ?? 0) },
        { label: 'قیمت واحد', value: payload.unit_cost ? `${formatCurrency(payload.unit_cost)} ت` : '-' },
      ],
      confirmLabel: editingItem ? 'ذخیره' : 'ایجاد',
      onConfirm: async () => {
        setSaving(true)
        try {
          if (editingItem) {
            await updateInventoryItem(editingItem.id, payload)
            showToast('success', 'ویرایش شد')
          } else {
            await createInventoryItem(payload)
            showToast('success', 'ایجاد شد')
          }
          chimes.playSuccess()
          setModalOpen(false)
          await loadData()
        } catch {
          showToast('error', 'خطا در ذخیره')
          chimes.playWarning()
        } finally {
          setSaving(false)
        }
      },
    })
  }

  // Scan-to-find-or-create: if a matching barcode already exists, offer
  // a one-tap quantity increment (the real workflow when receiving a
  // fresh delivery of something already stocked); otherwise open the
  // create form with the scanned code pre-filled so nothing needs
  // retyping.
  const handleBarcodeScanned = (code: string) => {
    setScannerOpen(false)
    if (scanMode === 'form') {
      setFormData((p) => ({ ...p, barcode: code }))
      showToast('success', 'بارکد ثبت شد')
      chimes.playSuccess()
      return
    }
    const existing = items.find((i) => i.barcode === code)
    if (existing) {
      chimes.playPop()
      confirmAction({
        type: 'status',
        title: 'اقلام موجود پیدا شد',
        fields: [
          { label: 'نام', value: existing.name, highlight: true },
          { label: 'موجودی فعلی', value: toPersianDigits(existing.quantity || 0) },
        ],
        confirmLabel: 'افزودن ۱ عدد به موجودی',
        onConfirm: async () => {
          try {
            await updateInventoryItem(existing.id, { quantity: (existing.quantity || 0) + 1 })
            showToast('success', 'موجودی افزایش یافت')
            chimes.playSuccess()
            await loadData()
          } catch {
            showToast('error', 'خطا در به‌روزرسانی')
            chimes.playWarning()
          }
        },
      })
    } else {
      chimes.playPop()
      setEditingItem(null)
      setFormData({
        name: '',
        brand: '',
        category_id: '',
        unit: 'piece',
        quantity: '1',
        min_quantity: '',
        unit_cost: '',
        supplier: '',
        location: '',
        notes: '',
        barcode: code,
      })
      showToast('success', 'بارکد جدید — اطلاعات اقلام را کامل کنید')
      setModalOpen(true)
    }
  }

  const handleQuickIncrement = async (item: InventoryItemWithRelations) => {
    h.tap()
    chimes.playPop()
    try {
      await updateInventoryItem(item.id, { quantity: (item.quantity || 0) + 1 })
      showToast('success', `موجودی ${item.name} به ${toPersianDigits((item.quantity || 0) + 1)} افزایش یافت`)
      chimes.playSuccess()
      await loadData()
    } catch {
      showToast('error', 'خطا در افزایش موجودی')
      chimes.playWarning()
    }
  }

  const handleQuickDecrement = async (item: InventoryItemWithRelations) => {
    if ((item.quantity || 0) <= 0) {
      showToast('info', 'موجودی این کالا در حال حاضر صفر است')
      chimes.playWarning()
      return
    }
    h.tap()
    chimes.playPop()
    try {
      const nextQty = Math.max(0, (item.quantity || 0) - 1)
      await updateInventoryItem(item.id, { quantity: nextQty })
      showToast('info', `مصرف ۱ عدد — موجودی ${item.name}: ${toPersianDigits(nextQty)}`)
      chimes.playPop()
      await loadData()
    } catch {
      showToast('error', 'خطا در کاهش موجودی')
      chimes.playWarning()
    }
  }

  const handleDelete = (item: InventoryItemWithRelations) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن کالا',
      warning: 'این عملیات قابل بازگشت نیست',
      fields: [
        { label: 'نام', value: item.name, highlight: true },
        { label: 'تعداد فعلی', value: toPersianDigits(item.quantity ?? 0) },
      ],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        try {
          await deactivateInventoryItem(item.id)
          showToast('success', 'غیرفعال شد')
          chimes.playWarning()
          await loadData()
        } catch {
          showToast('error', 'خطا در غیرفعال‌سازی')
          chimes.playWarning()
        }
      },
    })
  }

  // ===========================================================================
  // Render
  // ===========================================================================

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-12 rounded-xl" />
        <PageCardSkeletonList count={4} label="در حال بارگذاری اقلام انبار..." />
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
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* Obsidian & Ivory Pro Inventory Hero Header */}
      <section
        data-testid="floot-inventory-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 shadow-inner flex items-center justify-center text-amber-200 shrink-0">
              <Boxes size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-white tracking-tight">
                  مدیریت انبار و اقلام مصرفی
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>سامانه ردیابی بارکد و مواد مصرفی</span>
                </span>
              </div>
              <p className="text-xs text-stone-300/85 font-medium line-clamp-1 mt-0.5">
                کنترل هوشمند موجودی، هشدار کسری، ارزش ریالی و ردیابی بارکد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              onClick={() => {
                h.tap()
                setScanMode('quick')
                setScannerOpen(true)
              }}
              variant="secondary"
              className="flex-1 sm:flex-initial min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/15 text-stone-100 border-amber-300/25 touch-manipulation"
            >
              <ScanLine size={16} className="inline ml-1" /> اسکن بارکد
            </Button>
            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
              aria-label="افزودن اقلام جدید"
            >
              <span>+ اقلام جدید</span>
            </button>
          </div>
        </div>
      </section>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (Visible on Mobile & Desktop) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="inventory-quick-stats">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-teal-100/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-teal-800 dark:text-teal-300 mb-0.5">کل اقلام</span>
          <span className="text-base sm:text-xl font-black text-teal-950 dark:text-teal-100 font-mono">
            {formatNumber(stats.totalItems)} <span className="text-2xs font-medium">قلم</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-100/90 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-amber-800 dark:text-amber-300 mb-0.5">رو به اتمام</span>
          <span className="text-base sm:text-xl font-black text-amber-950 dark:text-amber-100 font-mono">
            {formatNumber(stats.lowStock)} <span className="text-2xs font-medium">قلم</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-rose-100/90 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-rose-800 dark:text-rose-300 mb-0.5">ناموجود</span>
          <span className="text-base sm:text-xl font-black text-rose-950 dark:text-rose-100 font-mono">
            {formatNumber(stats.outOfStock)} <span className="text-2xs font-medium">قلم</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">
            <span className="sm:hidden">ارزش انبار</span>
            <span className="hidden sm:inline">ارزش ریالی موجودی</span>
          </span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {formatCurrency(stats.totalValue)} <span className="text-2xs font-medium">ت</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          { key: 'items', label: 'اقلام', icon: <Package size={16} /> },
          { key: 'categories', label: 'دسته‌بندی‌ها', icon: <Boxes size={16} /> },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* Unified Colorful EnterpriseChipToolbar: Search + Filter + Non-Repeating Stock Chips */}
      {activeTab === 'items' && (
        <div data-testid="floot-inventory-pills">
          <EnterpriseChipToolbar
            paletteOffset={8}
            chips={[
              { key: 'all', label: 'همه اقلام', count: toPersianDigits(stats.totalItems) },
              { key: 'low', label: 'رو به اتمام', count: toPersianDigits(stats.lowStock), icon: <TrendingDown size={14} /> },
              { key: 'out', label: 'ناموجود', count: toPersianDigits(stats.outOfStock), icon: <AlertTriangle size={14} /> },
              {
                key: 'sufficient',
                label: 'موجودی کافی',
                count: toPersianDigits(Math.max(0, stats.totalItems - stats.lowStock - stats.outOfStock)),
                icon: <PackageCheck size={14} />,
              },
            ]}
            activeKey={quickFilter}
            onSelect={(key) => {
              h.select()
              setQuickFilter(key as any)
              setLowStockOnly(false)
            }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="جستجوی نام یا برند..."
            searchAriaLabel="جستجوی انبار"
            showSearch={showMobileSearch}
            onToggleSearch={() => {
              h.tap()
              setShowMobileSearch((v) => !v)
            }}
            showFilters={showMobileFilters || Boolean(filterCategory || lowStockOnly)}
            onToggleFilters={() => {
              h.tap()
              setShowMobileFilters((v) => !v)
            }}
          />
        </div>
      )}

      {/* Collapsible Advanced Category & Low-Stock Filter */}
      <Card className={`p-3 ${showMobileFilters || filterCategory || lowStockOnly ? 'block' : 'hidden sm:block'}`}>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="فیلتر دسته‌بندی کالا"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
          >
            <option value="">همه دسته‌ها</option>
            {categoryOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded text-primary-600 focus:ring-primary-400"
            />
            فقط رو به اتمام
          </label>
          {(searchQuery || filterCategory || lowStockOnly || quickFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('')
                setFilterCategory('')
                setLowStockOnly(false)
                setQuickFilter('all')
              }}
            >
              پاک کردن
            </Button>
          )}
        </div>
      </Card>

      {/* Floot Section Subheader */}
      <div
        data-testid="floot-inventory-section-header"
        className="flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>فهرست اقلام انبار و داروها</span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
              {toPersianDigits(filteredItems.length)} قلم کالا
            </span>
          </h2>
          <button
            type="button"
            data-testid="inventory-quick-add"
            onClick={openCreateModal}
            className="px-2.5 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-black flex items-center gap-1 cursor-pointer press-scale"
          >
            <span>+ افزودن</span>
          </button>
        </div>
      </div>

      {/* Items Tab */}
      {activeTab === 'items' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-0 overflow-hidden lg:col-span-2">
            {filteredItems.length === 0 ? (
              <EmptyState
                icon={<Package size={56} />}
                title="اقلامی یافت نشد"
                description="با افزودن اقلام جدید شروع کنید"
                action={
                  <Button onClick={openCreateModal} variant="primary" size="sm">
                    <Plus size={14} className="inline ml-1" />
                    افزودن اقلام
                  </Button>
                }
              />
            ) : (
              <>
                {/* Compact Mobile Cards (zero clipped columns / zero horizontal table scroll) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredItems.map((i) => {
                    const stock = getStockStatus(i)
                    return (
                      <div
                        key={i.id}
                        data-testid="floot-inventory-mobile-card"
                        onClick={() => openEditModal(i)}
                        className="p-3 flex items-start justify-between gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100 leading-snug">
                              {i.name}
                            </span>
                            {i.brand && (
                              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-2xs font-semibold text-slate-600 dark:text-slate-300">
                                {i.brand}
                              </span>
                            )}
                          </div>
                          {i.supplier && (
                            <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">
                              تأمین‌کننده: {i.supplier}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-2xs font-mono text-slate-600 dark:text-slate-300">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {formatNumber(i.quantity ?? 0)} {getUnitLabel(i.unit)}
                            </span>
                            {i.unit_cost ? (
                              <>
                                <span className="text-slate-300 dark:text-slate-600">•</span>
                                <span>{formatCurrency(i.unit_cost)} ت</span>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <Badge color={stock.color}>{stock.label}</Badge>
                          <span className="text-2xs text-slate-400">حداقل: {formatNumber(i.min_quantity ?? 0)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="hidden md:block overflow-x-auto no-scrollbar">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50">
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">نام</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">برند</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">تعداد</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">حداقل</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">قیمت واحد</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">وضعیت</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((i) => {
                      const stock = getStockStatus(i)
                      return (
                        <tr
                          key={i.id}
                          data-testid="floot-inventory-row"
                          className="border-b border-slate-50 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-all-smooth"
                        >
                          <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">
                            <button
                              type="button"
                              onClick={() => openEditModal(i)}
                              className="text-right font-bold text-slate-800 dark:text-slate-100 hover:text-primary-600 dark:hover:text-primary-400 transition-colors flex items-center gap-1.5 group"
                              title="کلیک جهت مشاهده و ویرایش جزئیات کالا"
                            >
                              <span>{i.name}</span>
                              <Edit2
                                size={12}
                                className="opacity-0 group-hover:opacity-100 text-primary-500 transition-opacity"
                              />
                            </button>
                            {i.supplier && (
                              <div className="flex items-center gap-1 text-2xs text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                <span>تأمین‌کننده:</span>
                                {(() => {
                                  const phoneMatch = i.supplier.match(/(?:0|\+?98)?9\d{9}|0\d{2,3}\d{7,8}/)
                                  if (phoneMatch) {
                                    return (
                                      <a
                                        href={`tel:${phoneMatch[0]}`}
                                        className="text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-0.5 font-bold"
                                        title={`تماس با تأمین‌کننده: ${phoneMatch[0]}`}
                                      >
                                        <Phone size={10} />
                                        <span>{i.supplier}</span>
                                      </a>
                                    )
                                  }
                                  return <span>{i.supplier}</span>
                                })()}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{i.brand || '-'}</td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                            <span className="font-extrabold">{formatNumber(i.quantity ?? 0)}</span>{' '}
                            <span className="text-xs text-slate-400">{getUnitLabel(i.unit)}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                            {formatNumber(i.min_quantity ?? 0)}
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-200 font-medium">
                            {i.unit_cost ? `${formatCurrency(i.unit_cost)} ت` : '-'}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => {
                                if (stock.color !== 'success') {
                                  setLowStockOnly(true)
                                }
                              }}
                              title={stock.color !== 'success' ? 'کلیک جهت فیلتر اقلام نیازمند شارژ' : 'موجودی کافی'}
                              className="inline-flex"
                            >
                              <Badge color={stock.color}>{stock.label}</Badge>
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 justify-end">
                              <button
                                onClick={() => handleQuickIncrement(i)}
                                aria-label="افزایش یک عدد موجودی"
                                title="افزایش سریع موجودی (+۱)"
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center justify-center transition-all-smooth press-scale border border-emerald-200/60 dark:border-emerald-800/40 touch-manipulation"
                              >
                                <Plus size={16} />
                              </button>
                              <button
                                onClick={() => handleQuickDecrement(i)}
                                aria-label="مصرف یا کاهش یک عدد موجودی"
                                title="ثبت مصرف و کاهش موجودی (-۱)"
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 flex items-center justify-center transition-all-smooth press-scale border border-amber-200/60 dark:border-amber-800/40 touch-manipulation"
                              >
                                <Minus size={16} />
                              </button>
                              <button
                                onClick={() => openEditModal(i)}
                                aria-label="ویرایش کالا"
                                title="ویرایش کالا"
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-all-smooth press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDelete(i)}
                                aria-label="غیرفعال کردن کالا"
                                title="غیرفعال‌سازی"
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center justify-center transition-all-smooth press-scale border border-rose-200/60 dark:border-rose-800/40 touch-manipulation"
                              >
                                <Archive size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </Card>

          {/* Category Chart */}
          <Card className="p-5">
            <h2 className="text-sm font-bold text-slate-800 mb-4">توزیع اقلام بر اساس دسته</h2>
            {categoryChartData.length === 0 ? (
              <EmptyState icon={<Boxes size={56} />} title="داده‌ای موجود نیست" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                >
                  <XAxis type="number" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                    width={90}
                  />
                  <RTooltip
                    formatter={(v: number) => [formatNumber(v), 'تعداد']}
                    contentStyle={{
                      direction: 'rtl',
                      fontSize: 12,
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {categoryChartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.length === 0 ? (
            <Card className="p-5 md:col-span-2 lg:col-span-3">
              <EmptyState
                icon={<Boxes size={56} />}
                title="دسته‌بندی ثبت نشده است"
                description="دسته‌بندی‌های انبار در اینجا نمایش داده می‌شوند"
              />
            </Card>
          ) : (
            categories.map((c) => {
              const count = items.filter((i) => i.category_id === c.id).length
              return (
                <Card key={c.id} className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-lg transition-all">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shadow-xs">
                      <Boxes size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800">{c.name}</h3>
                      <p className="text-xs text-slate-500">{formatNumber(count)} اقلام</p>
                    </div>
                  </div>
                  {c.description && <p className="text-sm text-slate-600">{c.description}</p>}
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Create/Edit Wizard */}
      <Wizard
        open={modalOpen}
        onClose={() => {
          h.cancel()
          setModalOpen(false)
        }}
        title={editingItem ? 'ویرایش اقلام' : 'افزودن اقلام جدید'}
        step={invWizardStep}
        onStepChange={setInvWizardStep}
        onFinish={handleSave}
        finishLabel={editingItem ? 'ذخیره تغییرات' : 'ایجاد اقلام'}
        saving={saving}
        steps={[
          {
            label: 'نام و دسته',
            validate: () => (!formData.name.trim() ? 'نام اقلام الزامی است' : null),
            content: (
              <>
                <Input
                  label="نام اقلام *"
                  value={formData.name}
                  onChange={(v) => setFormData({ ...formData, name: v })}
                  placeholder="مثلا: دستکش نایلکس"
                />
                <Input
                  label="برند"
                  value={formData.brand}
                  onChange={(v) => setFormData({ ...formData, brand: v })}
                  placeholder="برند سازنده"
                />
                <div className="flex items-end gap-2">
                  <Input
                    label="بارکد"
                    value={formData.barcode}
                    onChange={(v) => setFormData({ ...formData, barcode: v })}
                    placeholder="اسکن یا دستی وارد کنید"
                    dir="ltr"
                    className="flex-1"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => {
                      h.tap()
                      setScanMode('form')
                      setScannerOpen(true)
                    }}
                    className="shrink-0"
                  >
                    <ScanLine size={16} />
                  </Button>
                </div>
                <Select
                  label="دسته‌بندی"
                  value={formData.category_id}
                  onChange={(v) => setFormData({ ...formData, category_id: v })}
                  options={categoryOptions}
                  placeholder="بدون دسته"
                />
              </>
            ),
          },
          {
            label: 'موجودی و قیمت',
            content: (
              <>
                <Select
                  label="واحد"
                  value={formData.unit}
                  onChange={(v) => setFormData({ ...formData, unit: v })}
                  options={itemUnits}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="تعداد فعلی"
                    type="number"
                    value={formData.quantity}
                    onChange={(v) => setFormData({ ...formData, quantity: v })}
                    placeholder="0"
                  />
                  <Input
                    label="حداقل موجودی"
                    type="number"
                    value={formData.min_quantity}
                    onChange={(v) => setFormData({ ...formData, min_quantity: v })}
                    placeholder="0"
                  />
                </div>
                <CurrencyInput
                  label="قیمت واحد (تومان)"
                  value={formData.unit_cost}
                  onChange={(v) => setFormData({ ...formData, unit_cost: v })}
                />
              </>
            ),
          },
          {
            label: 'تأمین‌کننده',
            content: (
              <>
                <Input
                  label="تأمین‌کننده"
                  value={formData.supplier}
                  onChange={(v) => setFormData({ ...formData, supplier: v })}
                  placeholder="نام تأمین‌کننده"
                />
                <Input
                  label="موقعیت انبار"
                  value={formData.location}
                  onChange={(v) => setFormData({ ...formData, location: v })}
                  placeholder="قفسه یا بخش"
                />
                <Textarea
                  label="توضیحات"
                  value={formData.notes}
                  onChange={(v) => setFormData({ ...formData, notes: v })}
                  placeholder="توضیحات اختیاری"
                />
              </>
            ),
          },
        ]}
      />

      {ConfirmActionModal}
      {scannerOpen && <BarcodeScanner onScan={handleBarcodeScanned} onClose={() => setScannerOpen(false)} />}
    </div>
  )
}
