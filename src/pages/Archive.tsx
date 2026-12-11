import { useViewMode } from '../hooks/useViewMode'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'

// Archive.tsx - Persian RTL Dental Clinic Archive Management
import { useState, useEffect, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { toothLabel } from '../lib/toothLabel'
import { useNavigate } from 'react-router-dom'
import {
  Archive as ArchiveIcon,
  Search,
  Users,
  IdCard,
  RotateCcw,
  User,
  Building2,
  Syringe,
  FlaskConical,
  Settings2,
  Download,
  Calendar,
  LayoutGrid,
  List,
  Eye,
  Phone,
  X,
  ShieldCheck,
} from 'lucide-react'
import {
  fetchPatients,
  fetchStaff,
  updatePatient,
  updateStaff,
  fetchInsuranceCompanies,
  updateInsuranceCompany,
  fetchImplantCases,
  updateImplantCase,
  fetchLabs,
  updateLab,
  fetchDoctors,
  updateDoctor,
  fetchUnits,
  updateUnit,
  fetchProcedures,
  updateProcedure,
  fetchInventoryItems,
  updateInventoryItem,
  fetchTreatmentPackages,
  updateTreatmentPackage,
  fetchSmsTemplates,
  updateSmsTemplate,
} from '../lib/api'
import { toJalaliStringPretty, toJalaliString, toPersianDigits, formatCurrency } from '../lib/persianDate'
import type { Patient, Staff as StaffType, InsuranceCompany, ImplantCaseWithRelations, Laboratory } from '../types'
import { Card, Button, Tabs, showToast, HighlightText, Badge, EmptyState } from '../components/ui'
import { ModuleHeader } from '../components/ModuleHeader'
import { useConfirmAction } from '../components/ConfirmAction'
import { scoreFields } from '../lib/fuzzySearch'
import { useAuth } from '../lib/auth'
import { canAccess, canArchiveRecord } from '../lib/permissions'
import { recordAuditLog } from '../lib/auditLogger'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'

function sanitizeCsvCell(val: string | null | undefined): string {
  const s = String(val ?? '').replace(/"/g, '""')
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
}

const AVATAR_BG_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
]

function getAvatarColor(idOrName: string) {
  let hash = 0
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash << 5) - hash + idOrName.charCodeAt(i)
    hash |= 0
  }
  return AVATAR_BG_COLORS[Math.abs(hash) % AVATAR_BG_COLORS.length]
}

function getInitials(name?: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]} ${parts[1][0]}`
  return name.slice(0, 2)
}

export default function Archive() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const canRestoreArchive = canArchiveRecord(profile?.role)
  const canRestoreStaff = canRestoreArchive && canAccess(profile?.role, '/staff')
  const canRestoreConfig = canRestoreArchive && canAccess(profile?.role, '/settings')
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const [tab, setTab] = useState<'patients' | 'staff' | 'insurance' | 'implants' | 'labs' | 'config'>('patients')
  const [patients, setPatients] = useState<Patient[]>([])
  const [staff, setStaff] = useState<StaffType[]>([])
  const [companies, setCompanies] = useState<InsuranceCompany[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCaseWithRelations[]>([])
  const [labs, setLabs] = useState<Laboratory[]>([])
  const [selectedYear, setSelectedYear] = useState<string>('all')

  // Dual View Mode (Persisted in localStorage)
  const [viewMode, setViewModeState] = useViewMode<'grid' | 'table'>('minadent-archive-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewModeState(mode)
  }

  const [configRows, setConfigRows] = useState<
    { kind: string; label: string; id: string; name: string; restore: (id: string) => Promise<unknown> }[]
  >([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const [pats, st, comps, cases, labList] = await Promise.all([
        fetchPatients(),
        fetchStaff(),
        fetchInsuranceCompanies(),
        fetchImplantCases(),
        fetchLabs(),
      ])
      setPatients(pats.filter((p) => !p.is_active))
      setStaff(st.filter((s) => !s.is_active))
      setCompanies(comps.filter((c) => !c.is_active))
      setImplantCases(cases.filter((c) => c.is_active === false))
      setLabs(labList.filter((l) => !l.is_active))

      const [docs, units, procs, inv, packs, tmpl] = await Promise.all([
        fetchDoctors().catch(() => []),
        fetchUnits().catch(() => []),
        fetchProcedures().catch(() => []),
        fetchInventoryItems().catch(() => []),
        fetchTreatmentPackages().catch(() => []),
        fetchSmsTemplates().catch(() => []),
      ])
      const inactive = <T extends { id: string; is_active?: boolean | null }>(
        rows: T[],
        kind: string,
        label: string,
        name: (r: T) => string,
        restore: (id: string) => Promise<unknown>
      ) => rows.filter((r) => r.is_active === false).map((r) => ({ kind, label, id: r.id, name: name(r), restore }))

      setConfigRows([
        ...inactive(
          docs,
          'doctor',
          'پزشک',
          (d) => `دکتر ${d.name || ''}`,
          (id) => updateDoctor(id, { is_active: true })
        ),
        ...inactive(
          units,
          'unit',
          'یونیت',
          (u) => u.name || '',
          (id) => updateUnit(id, { is_active: true })
        ),
        ...inactive(
          procs,
          'procedure',
          'رویه',
          (p) => `${p.name || ''} (${p.code || ''})`,
          (id) => updateProcedure(id, { is_active: true })
        ),
        ...inactive(
          inv,
          'inventory',
          'کالا',
          (i) => i.name || '',
          (id) => updateInventoryItem(id, { is_active: true })
        ),
        ...inactive(
          packs,
          'package',
          'پکیج',
          (p) => p.name || '',
          (id) => updateTreatmentPackage(id, { is_active: true })
        ),
        ...inactive(
          tmpl,
          'template',
          'قالب پیامک',
          (t) => t.name || '',
          (id) => updateSmsTemplate(id, { is_active: true })
        ),
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  const availableYears = useMemo(() => {
    const years = new Set<string>()
    patients.forEach((p) => {
      const dt = p.created_at || p.updated_at
      if (dt) {
        const jYear = toJalaliString(dt).slice(0, 4)
        if (jYear && jYear.length === 4) years.add(jYear)
      }
    })
    return Array.from(years).sort().reverse()
  }, [patients])

  const filteredPatients = useMemo(() => {
    let list = patients
    if (selectedYear !== 'all') {
      list = list.filter((p) => {
        const dt = p.created_at || p.updated_at
        return dt && toJalaliString(dt).slice(0, 4) === selectedYear
      })
    }
    if (!search.trim()) return list
    return list
      .map((p) => ({
        p,
        score: scoreFields(search, [
          { value: `${p.first_name} ${p.last_name}`, weight: 1.2 },
          { value: p.phone || '' },
          { value: p.file_number ? String(p.file_number) : '' },
        ]),
      }))
      .filter((r) => r.score !== null)
      .sort((a, b) => (b.score as number) - (a.score as number))
      .map((r) => r.p)
  }, [patients, search, selectedYear])

  const handleExportCsv = () => {
    if (!canRestoreArchive) {
      showToast('error', 'فقط مدیر کلینیک مجاز به خروجی گرفتن اطلاعات بیماران است')
      return
    }
    if (filteredPatients.length === 0) {
      showToast('info', 'موردی برای خروجی در این فیلتر وجود ندارد')
      return
    }
    h.confirm()
    chimes.playSuccess()
    const header = 'نام,نام خانوادگی,شماره پرونده,شماره تماس,کد ملی,تاریخ پذیرش / ثبت\n'
    const rows = filteredPatients
      .map((p) => {
        const dateStr = p.created_at ? toJalaliString(p.created_at) : '-'
        return `"${sanitizeCsvCell(p.first_name)}","${sanitizeCsvCell(p.last_name)}","${sanitizeCsvCell(p.file_number)}","${sanitizeCsvCell(p.phone)}","${sanitizeCsvCell(p.national_id)}","${sanitizeCsvCell(dateStr)}"`
      })
      .join('\n')

    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `minadent-archive-patients-${selectedYear === 'all' ? 'all' : selectedYear}.csv`
    link.click()
    URL.revokeObjectURL(url)
    void recordAuditLog({
      table_name: 'patients',
      operation: 'export',
      record_id: `archive-${selectedYear}`,
      summary: `خروجی CSV بیماران بایگانی (${filteredPatients.length} پرونده)`,
    })
    showToast('success', 'فایل اکسل/CSV بیماران بایگانی با موفقیت دانلود شد')
  }

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staff
    return staff
      .map((s) => ({ s, score: scoreFields(search, [{ value: s.full_name, weight: 1.2 }, { value: s.phone || '' }]) }))
      .filter((r) => r.score !== null)
      .sort((a, b) => (b.score as number) - (a.score as number))
      .map((r) => r.s)
  }, [staff, search])

  const filteredCompanies = useMemo(() => {
    if (!search.trim()) return companies
    return companies
      .map((c) => ({ c, score: scoreFields(search, [{ value: c.name, weight: 1.2 }]) }))
      .filter((r) => r.score !== null)
      .sort((a, b) => (b.score as number) - (a.score as number))
      .map((r) => r.c)
  }, [companies, search])

  const filteredImplantCases = useMemo(() => {
    if (!search.trim()) return implantCases
    return implantCases
      .map((c) => ({
        c,
        score: scoreFields(search, [
          { value: c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : '', weight: 1.2 },
          { value: c.brand || '' },
        ]),
      }))
      .filter((r) => r.score !== null)
      .sort((a, b) => (b.score as number) - (a.score as number))
      .map((r) => r.c)
  }, [implantCases, search])

  const filteredLabs = useMemo(() => {
    if (!search.trim()) return labs
    return labs
      .map((l) => ({ l, score: scoreFields(search, [{ value: l.name, weight: 1.2 }]) }))
      .filter((r) => r.score !== null)
      .sort((a, b) => (b.score as number) - (a.score as number))
      .map((r) => r.l)
  }, [labs, search])

  const handleRestorePatient = (p: Patient) => {
    if (!canRestoreArchive) {
      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی از بایگانی است')
      return
    }
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازگردانی پرونده بیمار',
      fields: [
        { label: 'نام بیمار', value: `${p.first_name} ${p.last_name}`, icon: <User size={16} />, highlight: true },
      ],
      confirmLabel: 'بازگردانی به لیست بیماران فعال',
      onConfirm: async () => {
        await updatePatient(p.id, { is_active: true })
        chimes.playSuccess()
        showToast('success', 'بیمار با موفقیت به لیست فعال بازگردانی شد')
        loadData()
      },
    })
  }

  const handleRestoreStaff = (s: StaffType) => {
    if (!canRestoreStaff) {
      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی پرسنل است')
      return
    }
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازگردانی پرسنل',
      fields: [{ label: 'نام پرسنل', value: s.full_name, icon: <User size={16} />, highlight: true }],
      confirmLabel: 'بازگردانی به لیست پرسنل فعال',
      onConfirm: async () => {
        await updateStaff(s.id, { is_active: true })
        chimes.playSuccess()
        showToast('success', 'پرسنل با موفقیت بازگردانی شد')
        loadData()
      },
    })
  }

  const handleRestoreCompany = (c: InsuranceCompany) => {
    if (!canRestoreArchive) {
      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی از بایگانی است')
      return
    }
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازگردانی شرکت بیمه',
      fields: [{ label: 'نام شرکت', value: c.name, icon: <Building2 size={16} />, highlight: true }],
      confirmLabel: 'بازگردانی به لیست شرکت‌های فعال',
      onConfirm: async () => {
        await updateInsuranceCompany(c.id, { is_active: true })
        chimes.playSuccess()
        showToast('success', 'شرکت بیمه با موفقیت فعال شد')
        loadData()
      },
    })
  }

  const handleRestoreImplantCase = (c: ImplantCaseWithRelations) => {
    if (!canRestoreArchive) {
      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی از بایگانی است')
      return
    }
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازگردانی پرونده ایمپلنت',
      fields: [
        {
          label: 'بیمار',
          value: c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : '-',
          icon: <User size={16} />,
          highlight: true,
        },
      ],
      confirmLabel: 'بازگردانی به لیست موارد فعال',
      onConfirm: async () => {
        await updateImplantCase(c.id, { is_active: true })
        chimes.playSuccess()
        showToast('success', 'مورد ایمپلنت با موفقیت بازگردانی شد')
        loadData()
      },
    })
  }

  const handleRestoreLab = (l: Laboratory) => {
    if (!canRestoreArchive) {
      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی از بایگانی است')
      return
    }
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازگردانی لابراتوار',
      fields: [{ label: 'نام لابراتوار', value: l.name, icon: <Building2 size={16} />, highlight: true }],
      confirmLabel: 'بازگردانی به لیست همکاران فعال',
      onConfirm: async () => {
        await updateLab(l.id, { is_active: true })
        chimes.playSuccess()
        showToast('success', 'لابراتوار با موفقیت بازگردانی شد')
        loadData()
      },
    })
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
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
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}

      {/* Bolt Dental Care Archive Header Card (.glass-card) */}
      <div
        data-testid="floot-archive-hero"
        className="glass-card relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-lg flex items-center justify-center text-white shrink-0">
              <ArchiveIcon size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold text-slate-800 dark:text-white tracking-tight">
                  بایگانی و بازیابی سوابق غیرفعال کلینیک
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>بازیابی بدون حذف فیزیکی</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {`${toPersianDigits(patients.length + staff.length + companies.length + implantCases.length + labs.length + configRows.length)} رکورد غیرفعال در ۶ حوزه عملیاتی با قابلیت بازیابی آنی`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredPatients.length === 0}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/15 text-stone-100 border border-amber-300/25 font-black text-xs shadow-xs press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
            >
              <Download size={14} />
              <span>خروجی پرونده‌ها</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dentify Pro Tinted Pastel Metric Capsules */}
      <div
        data-testid="archive-quick-stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        <div className="p-3 rounded-2xl bg-amber-100/90 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
            <span className="sm:hidden">کل بایگانی</span>
            <span className="hidden sm:inline">کل رکوردهای بایگانی</span>
          </span>
          <span className="text-base font-black font-mono">
            {toPersianDigits(patients.length + staff.length + companies.length + implantCases.length + labs.length + configRows.length)}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-teal-100/90 text-teal-950 dark:bg-teal-950/60 dark:text-teal-200 border border-teal-200/60 dark:border-teal-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-teal-900 dark:text-teal-300">پرونده‌های بیمار</span>
          <span className="text-base font-black font-mono">{toPersianDigits(patients.length)}</span>
        </div>
        <div className="p-3 rounded-2xl bg-sky-100/90 text-sky-950 dark:bg-sky-950/60 dark:text-sky-200 border border-sky-200/60 dark:border-sky-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-sky-900 dark:text-sky-300">پرسنل و لابراتوار</span>
          <span className="text-base font-black font-mono">{toPersianDigits(staff.length + labs.length)}</span>
        </div>
        <div className="p-3 rounded-2xl bg-purple-100/90 text-purple-950 dark:bg-purple-950/60 dark:text-purple-200 border border-purple-200/60 dark:border-purple-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-purple-900 dark:text-purple-300">
            <span className="sm:hidden">سایر موارد</span>
            <span className="hidden sm:inline">ایمپلنت، بیمه و تنظیمات</span>
          </span>
          <span className="text-base font-black font-mono">
            {toPersianDigits(implantCases.length + companies.length + configRows.length)}
          </span>
        </div>
      </div>

      {/* Unified Colorful EnterpriseChipToolbar: Search + ViewMode + Non-Repeating Archive Category Chips */}
      <div data-testid="floot-archive-pills">
        <EnterpriseChipToolbar
          paletteOffset={3}
          chips={[
            { key: 'patients', label: 'بیماران', count: toPersianDigits(patients.length), icon: <Users size={15} /> },
            { key: 'staff', label: 'پرسنل', count: toPersianDigits(staff.length), icon: <IdCard size={15} /> },
            { key: 'insurance', label: 'بیمه', count: toPersianDigits(companies.length), icon: <Building2 size={15} /> },
            { key: 'implants', label: 'ایمپلنت', count: toPersianDigits(implantCases.length), icon: <Syringe size={15} /> },
            { key: 'labs', label: 'لابراتوار', count: toPersianDigits(labs.length), icon: <FlaskConical size={15} /> },
            { key: 'config', label: 'تنظیمات', count: toPersianDigits(configRows.length), icon: <Settings2 size={15} /> },
          ]}
          activeKey={tab}
          onSelect={(k) => {
            h.select()
            setTab(k as typeof tab)
          }}
          searchQuery={search}
          onSearchChange={setSearch}
          searchPlaceholder="جستجو در بایگانی..."
          searchAriaLabel="جستجو در بایگانی"
          showSearch={showMobileSearch}
          onToggleSearch={() => {
            h.tap()
            setShowMobileSearch((v) => !v)
          }}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
        />
      </div>

      {/* Section Subheader */}
      <div
        data-testid="floot-archive-section-header"
        className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/60 dark:border-slate-800"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            {tab === 'patients' && 'سوابق بیماران غیرفعال'}
            {tab === 'staff' && 'سوابق پرسنل بایگانی‌شده'}
            {tab === 'insurance' && 'شرکت‌های بیمه غیرفعال'}
            {tab === 'implants' && 'پرونده‌های ایمپلنت بایگانی‌شده'}
            {tab === 'labs' && 'سوابق لابراتوارهای غیرفعال'}
            {tab === 'config' && 'تنظیمات و تعاریف پایه غیرفعال'}
          </h2>
          <span className="px-2 py-0.5 rounded-full text-2xs font-black bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800">
            {tab === 'patients' && `${toPersianDigits(filteredPatients.length)} بیمار`}
            {tab === 'staff' && `${toPersianDigits(filteredStaff.length)} پرسنل`}
            {tab === 'insurance' && `${toPersianDigits(filteredCompanies.length)} شرکت`}
            {tab === 'implants' && `${toPersianDigits(filteredImplantCases.length)} مورد`}
            {tab === 'labs' && `${toPersianDigits(filteredLabs.length)} لابراتوار`}
            {tab === 'config' && `${toPersianDigits(configRows.length)} آیتم`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            h.tap()
            loadData()
          }}
          data-testid="archive-quick-refresh"
          className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 flex items-center gap-1 cursor-pointer press-scale"
        >
          <RotateCcw size={13} strokeWidth={2.5} />
          <span>تازه‌سازی سوابق</span>
        </button>
      </div>

      {/* Tab: Config */}
      {tab === 'config' &&
        (configRows.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<Settings2 size={56} />}
              title="مورد غیرفعالی در تنظیمات نیست"
              description="پزشک، یونیت، رویه، کالا، پکیج و قالب پیامک غیرفعال‌شده اینجا نمایش داده می‌شوند"
              action={
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <Button size="sm" variant="primary" onClick={() => navigate('/patients')}>
                    رفتن به لیست بیماران
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => navigate('/staff')}>
                    رفتن به پرسنل و پزشکان
                  </Button>
                </div>
              }
            />
          </Card>
        ) : (
          <div className="space-y-2">
            {configRows.map((r) => (
              <Card
                key={`${r.kind}:${r.id}`}
                className="p-3.5 flex items-center justify-between gap-3 border border-slate-200/80 dark:border-slate-800"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{r.name}</p>
                  <p className="text-2xs text-slate-400">{r.label}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (!canRestoreConfig) {
                      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی تنظیمات سیستم است')
                      return
                    }
                    h.tap()
                    confirmAction({
                      type: 'status',
                      title: 'فعال‌سازی دوباره',
                      fields: [{ label: r.label, value: r.name, highlight: true }],
                      confirmLabel: 'فعال‌سازی مجدد',
                      onConfirm: async () => {
                        await r.restore(r.id)
                        chimes.playSuccess()
                        showToast('success', 'با موفقیت فعال شد')
                        await loadData()
                      },
                    })
                  }}
                  className="flex items-center gap-1.5 shrink-0 press-scale"
                >
                  <RotateCcw size={14} /> فعال‌سازی
                </Button>
              </Card>
            ))}
          </div>
        ))}

      {/* Tab: Patients */}
      {tab === 'patients' && (
        <div className="space-y-4">
          {/* Year Filter & Export Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 pl-1">
                <Calendar size={14} className="text-teal-600" />
                سال پذیرش / ثبت:
              </span>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSelectedYear('all')
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedYear === 'all'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700'
                }`}
              >
                همه سال‌ها
              </button>
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    if (!canRestoreConfig) {
                      showToast('error', 'فقط مدیر کلینیک مجاز به بازیابی تنظیمات سیستم است')
                      return
                    }
                    h.tap()
                    setSelectedYear(yr)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedYear === yr
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  سال {toPersianDigits(yr)}
                </button>
              ))}
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={handleExportCsv}
              disabled={filteredPatients.length === 0}
              className="text-xs press-scale"
            >
              <Download size={14} className="inline ml-1 text-teal-600" />
              خروجی اکسل / CSV ({toPersianDigits(filteredPatients.length)})
            </Button>
          </div>

          {filteredPatients.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<ArchiveIcon size={56} />}
                title="بیماری در این فیلتر بایگانی یافت نشد"
                description="فیلتر سال یا عبارت جستجو را تغییر دهید"
              />
            </Card>
          ) : viewMode === 'table' ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
                    <th className="py-3 px-3 text-right">بیمار و پرونده</th>
                    <th className="py-3 px-3 text-right">شماره تماس</th>
                    <th className="py-3 px-3 text-center">کد ملی</th>
                    <th className="py-3 px-3 text-center">تاریخ بایگانی</th>
                    <th className="py-3 px-3 text-center min-w-[120px]">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                  {filteredPatients.map((p) => {
                    const fullName = `${p.first_name} ${p.last_name}`
                    const initials = getInitials(fullName)
                    const colorClass = getAvatarColor(p.id || fullName)

                    return (
                      <tr
                        key={p.id}
                        data-testid="floot-archive-row"
                        className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/patients/${p.id}`)}
                              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center font-bold text-2xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                              title="مشاهده پرونده"
                            >
                              {initials}
                            </button>
                            <div className="flex flex-col min-w-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/patients/${p.id}`)}
                                className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors text-right truncate cursor-pointer"
                              >
                                <HighlightText text={fullName} query={search} />
                              </button>
                              {p.file_number && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/patients/${p.id}`)}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-2xs font-bold w-fit mt-0.5 hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                                >
                                  #{toPersianDigits(p.file_number)}
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-mono">
                          {p.phone ? toPersianDigits(p.phone) : '-'}
                        </td>
                        <td className="py-3 px-3 text-center text-slate-500 font-mono">
                          {p.national_id ? toPersianDigits(p.national_id) : '-'}
                        </td>
                        <td className="py-3 px-3 text-center text-2xs text-slate-400">
                          {p.updated_at ? toJalaliString(p.updated_at) : '-'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRestorePatient(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors text-2xs font-bold press-scale cursor-pointer"
                              title="بازگردانی بیمار"
                            >
                              <RotateCcw size={13} />
                              <span>بازگردانی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/patients/${p.id}`)}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors press-scale cursor-pointer touch-manipulation"
                              title="مشاهده پرونده"
                            >
                              <Eye size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPatients.map((p) => {
                const fullName = `${p.first_name} ${p.last_name}`
                const initials = getInitials(fullName)
                const colorClass = getAvatarColor(p.id || fullName)

                return (
                  <Card
                    key={p.id}
                    data-testid="floot-archive-card"
                    className="p-4 border border-slate-200/80 dark:border-slate-800 hover:card-shadow-lg transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/patients/${p.id}`)}
                            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center font-bold text-xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                          >
                            {initials}
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/patients/${p.id}`)}
                              className="font-bold text-sm text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors truncate block text-right cursor-pointer"
                            >
                              <HighlightText text={fullName} query={search} />
                            </button>
                            {p.file_number && (
                              <button
                                type="button"
                                onClick={() => navigate(`/patients/${p.id}`)}
                                className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-2xs font-bold mt-0.5 hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                              >
                                #{toPersianDigits(p.file_number)}
                              </button>
                            )}
                          </div>
                        </div>
                        <Badge color="slate">بایگانی‌شده</Badge>
                      </div>

                      <div className="text-2xs text-slate-400 space-y-1 mt-2">
                        {p.phone && (
                          <p className="flex items-center gap-1 font-mono">
                            <Phone size={11} /> {toPersianDigits(p.phone)}
                          </p>
                        )}
                        <p>تاریخ بایگانی: {p.updated_at ? toJalaliStringPretty(p.updated_at) : '-'}</p>
                      </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleRestorePatient(p)}
                        className="flex items-center gap-1 text-xs press-scale"
                      >
                        <RotateCcw size={13} /> بازگردانی
                      </Button>
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${p.id}`)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="مشاهده پرونده"
                      >
                        <Eye size={15} />
                      </button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: Staff */}
      {tab === 'staff' &&
        (filteredStaff.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<ArchiveIcon size={56} />}
              title="بایگانی پرسنل خالی است"
              description="پرسنل غیرفعال‌شده اینجا نمایش داده می‌شوند"
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredStaff.map((s) => (
              <Card
                key={s.id}
                className="p-4 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-sm shrink-0">
                    {s.full_name[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      <HighlightText text={s.full_name} query={search} />
                    </p>
                    <p className="text-2xs text-slate-400">غیرفعال از {toJalaliStringPretty(s.updated_at)}</p>
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleRestoreStaff(s)} className="press-scale">
                  <RotateCcw size={13} className="inline ml-1" /> بازگردانی
                </Button>
              </Card>
            ))}
          </div>
        ))}

      {/* Tab: Insurance */}
      {tab === 'insurance' &&
        (filteredCompanies.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<ArchiveIcon size={56} />}
              title="بایگانی بیمه خالی است"
              description="شرکت‌های بیمه‌ی غیرفعال‌شده در اینجا نگهداری می‌شوند"
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredCompanies.map((c) => (
              <Card
                key={c.id}
                className="p-4 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950/60 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
                    <Building2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      <HighlightText text={c.name} query={search} />
                    </p>
                    <p className="text-2xs text-slate-400">غیرفعال از {toJalaliStringPretty(c.updated_at)}</p>
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleRestoreCompany(c)} className="press-scale">
                  <RotateCcw size={13} className="inline ml-1" /> بازگردانی
                </Button>
              </Card>
            ))}
          </div>
        ))}

      {/* Tab: Implants */}
      {tab === 'implants' &&
        (filteredImplantCases.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<ArchiveIcon size={56} />}
              title="بایگانی ایمپلنت خالی است"
              description="موارد ایمپلنت آرشیوشده اینجا نمایش داده می‌شوند"
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredImplantCases.map((c) => (
              <Card
                key={c.id}
                className="p-4 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-purple-700 dark:text-purple-300 shrink-0">
                    <Syringe size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      <HighlightText
                        text={c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : 'بیمار حذف‌شده'}
                        query={search}
                      />
                    </p>
                    <p className="text-2xs text-slate-400">
                      {c.brand || 'بدون برند'} — دندان {toothLabel(c.tooth_number) || '-'} —{' '}
                      {formatCurrency(c.total_cost || 0)} ت
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleRestoreImplantCase(c)}
                  className="press-scale"
                >
                  <RotateCcw size={13} className="inline ml-1" /> بازگردانی
                </Button>
              </Card>
            ))}
          </div>
        ))}

      {/* Tab: Labs */}
      {tab === 'labs' &&
        (filteredLabs.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<ArchiveIcon size={56} />}
              title="بایگانی لابراتوار خالی است"
              description="لابراتوارهای غیرفعال‌شده اینجا نمایش داده می‌شوند"
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLabs.map((l) => (
              <Card
                key={l.id}
                className="p-4 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                    <FlaskConical size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      <HighlightText text={l.name} query={search} />
                    </p>
                    <p className="text-2xs text-slate-400">غیرفعال از {toJalaliStringPretty(l.updated_at)}</p>
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleRestoreLab(l)} className="press-scale">
                  <RotateCcw size={13} className="inline ml-1" /> بازگردانی
                </Button>
              </Card>
            ))}
          </div>
        ))}

      {ConfirmActionModal}
    </div>
  )
}
