// Staff.tsx - Persian RTL Dental Clinic Staff Management with Doctor Revenue Sharing
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Calendar,
  DollarSign,
  Briefcase,
  Edit2,
  Stethoscope,
  Calculator,
  Award,
  TrendingUp,
  Percent,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Shield,
  Lock,
  Unlock,
  RotateCcw,
  Archive,
  Download,
  LayoutGrid,
  List,
  MessageSquare,
  X,
  ShieldCheck,
} from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip as RTooltip, ResponsiveContainer } from 'recharts'
import { staffSaveMessage, LoginOutcome } from '../lib/staffSaveOutcome'
import {
  fetchStaff,
  createStaff,
  updateStaff,
  fetchEncounters,
  fetchLabOrders,
  fetchTreatments,
  createExpense,
  fetchDoctors,
  fetchStaffLoginStatuses,
  setStaffLoginActive,
} from '../lib/api'
import {
  fetchAuditLogs,
  exportAuditLogsAsJson,
  AuditLogEntry,
  OPERATION_LABELS,
  TABLE_PERSIAN_LABELS,
} from '../lib/auditLogger'
import { CLINIC_ID, supabase } from '../lib/supabase'
import {
  toJalaliDisplay,
  toJalaliStringPretty,
  formatCurrency,
  formatNumber,
  toPersianDigits,
} from '../lib/persianDate'
import type {
  Staff as StaffType,
  StaffInput,
  EncounterWithRelations,
  LabOrderWithRelations,
  Treatment,
  Doctor,
} from '../types'
import { Wizard, Card, Button, Input, Select, Badge, Spinner, EmptyState, showToast } from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { ROLES } from '../lib/permissions'
import { scoreFields } from '../lib/fuzzySearch'
import { useViewMode } from '../hooks/useViewMode'
import { useConfirmAction } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { CurrencyInput } from '../components/CurrencyInput'
import { tileThemes, getHashColor } from '../lib/colors'
import { calculateDoctorShare } from '../lib/doctorShare'
import {
  buildDoctorSettlementSummary,
  validateDoctorPayout,
  validatePeriodClose,
  type DoctorSettlementEntry,
  type DoctorPeriodCloseRecord,
  type DoctorSettlementSummary,
} from '../lib/doctorSettlementLedger'

/**
 * MOD-FIX-017: برچسب‌ها از `permissions.ts` می‌آیند، نه از یک فهرست دوم.
 *
 * This list used to be defined here in full, ten roles deep, while
 * permissions.ts held its own six. Anyone given a role that existed only
 * here — مدیر, تکنسین لابراتوار, بهداشتکار — reached `canAccess`, matched
 * nothing, and was left with the dashboard alone.
 *
 * Colours stay local: they are a presentation choice for this page and
 * nothing else reads them.
 */
const ROLE_COLORS: Record<string, string> = {
  owner: 'error',
  manager: 'error',
  doctor: 'primary',
  receptionist: 'accent',
  assistant: 'success',
  hygienist: 'warning',
  lab_technician: 'accent',
  accountant: 'secondary',
  cleaner: 'slate',
  security: 'slate',
  other: 'slate',
}

const staffRoles: { value: string; label: string; color: string }[] = Object.entries(ROLES).map(([value, label]) => ({
  value,
  label,
  color: ROLE_COLORS[value] || 'slate',
}))

const shareTypes: { value: string; label: string; desc: string }[] = [
  { value: 'net_split', label: 'سود خالص منهای لابراتوار', desc: '(کل کارکرد - کل لابراتوار) × درصد سهم' },
  { value: 'percentage', label: 'درصد از کل کارکرد', desc: 'کل کارکرد × درصد سهم' },
  { value: 'fixed', label: 'مبلغ ثابت', desc: 'مبلغ ثابت ماهانه' },
]

const specialties = [
  'عمومی',
  'ارتودنسی',
  'ایمپلنت',
  'اورتوسرجری',
  'پریودانتیکس',
  'پروستتودونتیکس',
  'اندودانتیکس',
  'کودکان',
]

const CHART_COLORS = ['#0d9488', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#6366f1', '#ec4899', '#94a3b8']

function getRoleMeta(role: string | null) {
  return staffRoles.find((r) => r.value === role) || staffRoles[staffRoles.length - 1]
}

/**
 * Normalizes an email address:
 * - Trims whitespace and hidden Unicode marks (ZWNJ, LRM, RLM, etc.).
 * - Converts Persian and Arabic digits to English digits.
 * - Converts to lowercase.
 */
export function normalizeEmail(raw: string): string {
  if (!raw) return ''
  let cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\s]/g, '')
    .trim()
    .toLowerCase()
  cleaned = cleaned
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
  return cleaned
}

/**
 * Normalizes an Iranian mobile number:
 * - Converts Persian/Arabic digits.
 * - Formats to E.164 (+989...) if valid.
 */
export function normalizeIranPhone(raw: string): string | null {
  if (!raw) return null
  let digits = raw.replace(/[\u200B-\u200D\uFEFF\u200E\u200F\s]/g, '').trim()
  digits = digits
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
    .replace(/[^\d+]/g, '')
  if (/^09\d{9}$/.test(digits)) return `+98${digits.slice(1)}`
  if (/^989\d{9}$/.test(digits)) return `+${digits}`
  if (/^\+989\d{9}$/.test(digits)) return digits
  return digits
}

interface ShareResult {
  unpricedTreatmentCount: number
  doctorId: string
  doctorName: string
  totalProduction: number
  totalLabCost: number
  netProduction: number
  shareAmount: number
  shareType: string
  sharePercentage: number
  settlementSummary: DoctorSettlementSummary
}

export default function Staff() {
  const navigate = useNavigate()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const [staff, setStaff] = useState<StaffType[]>([])
  const [clinicalDoctors, setClinicalDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(true)
  const [staffLoginMap, setStaffLoginMap] = useState<Map<string, { userId: string; isActive: boolean }>>(new Map())
  const [, setEncounters] = useState<EncounterWithRelations[]>([])
  const [labOrders, setLabOrders] = useState<LabOrderWithRelations[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [filterRole, setFilterRole] = useState('')
  const [quickFilter, setQuickFilter] = useState<string>('all')
  const [staffActiveTab, setStaffActiveTab] = useState<'staff' | 'salary' | 'shares'>('staff')
  const [viewMode, setViewModeState] = useViewMode<'grid' | 'table'>('minadent-staff-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.select()
    setViewModeState(mode)
  }
  const [modalOpen, setModalOpen] = useState(false)
  const [staffWizardStep, setStaffWizardStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showSharePanel, setShowSharePanel] = useState(false)
  const [shareResults, setShareResults] = useState<ShareResult[]>([])
  const [calculating, setCalculating] = useState(false)
  const monthStart = () => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10)
  }
  const todayStr = () => new Date().toISOString().slice(0, 10)
  const [sharePeriodStart, setSharePeriodStart] = useState(monthStart())
  const [sharePeriodEnd, setSharePeriodEnd] = useState(todayStr())
  // MD-DOC-SETTLE-TENANT-013: ledger rows are device-local; only the active clinic's rows may be used.
  const [settlementEntries, setSettlementEntries] = useState<DoctorSettlementEntry[]>(() => {
    try {
      const raw = localStorage.getItem('minadent-doctor-settlement-entries')
      const parsed: DoctorSettlementEntry[] = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed.filter((e) => e && e.clinic_id === CLINIC_ID) : []
    } catch {
      return []
    }
  })
  const [closedPeriods, setClosedPeriods] = useState<DoctorPeriodCloseRecord[]>(() => {
    try {
      const raw = localStorage.getItem('minadent-doctor-closed-periods')
      const parsed: DoctorPeriodCloseRecord[] = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed.filter((c) => c && c.clinic_id === CLINIC_ID) : []
    } catch {
      return []
    }
  })
  // MD-DOC-SETTLE-DBLCONFIRM-011: latest ledger + in-flight lock so a double tap on the
  // confirm button (or two confirms opened before state refresh) cannot record two payouts.
  const settlementEntriesRef = useRef(settlementEntries)
  settlementEntriesRef.current = settlementEntries
  const closedPeriodsRef = useRef(closedPeriods)
  closedPeriodsRef.current = closedPeriods
  const settlementInFlightRef = useRef<Set<string>>(new Set())

  const persistLedgerRows = <T extends { clinic_id: string }>(key: string, rows: T[]) => {
    try {
      const raw = localStorage.getItem(key)
      const all: T[] = raw ? JSON.parse(raw) : []
      const others = Array.isArray(all) ? all.filter((r) => r && r.clinic_id !== CLINIC_ID) : []
      localStorage.setItem(key, JSON.stringify([...others, ...rows]))
    } catch {
      /* ignore storage quota */
    }
  }

  // ── Clinical Audit Trail State ──────────────────────────────────
  const [showAuditPanel, setShowAuditPanel] = useState(false)
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [auditSearchQuery, setAuditSearchQuery] = useState('')

  const loadAuditLogs = useCallback(async () => {
    setLoadingAudit(true)
    try {
      const logs = await fetchAuditLogs(100)
      setAuditLogs(logs)
    } finally {
      setLoadingAudit(false)
    }
  }, [])

  useEffect(() => {
    if (showAuditPanel) {
      loadAuditLogs()
    }
  }, [showAuditPanel, loadAuditLogs])

  const [formData, setFormData] = useState({
    full_name: '',
    role: 'receptionist',
    phone: '',
    email: '',
    hire_date: '',
    salary: '',
    is_doctor: false,
    share_percentage: '50',
    share_type: 'net_split',
    fixed_share_amount: '0',
    specialty: 'عمومی',
    license_number: '',
    is_clinic_owner: false,
    create_login: false,
    access_role: 'receptionist',
    login_password: '',
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [s, enc, labs, trts, loginStatuses, clinical] = await Promise.all([
        fetchStaff(),
        fetchEncounters().catch(() => []),
        fetchLabOrders().catch(() => []),
        fetchTreatments().catch(() => []),
        fetchStaffLoginStatuses().catch(() => new Map()),
        fetchDoctors(),
      ])
      setStaff(s)
      setClinicalDoctors(clinical)
      setEncounters(enc)
      setLabOrders(labs)
      setTreatments(trts)
      setStaffLoginMap(loginStatuses)
    } catch (err) {
      console.error('Error loading staff:', err)
      showToast('error', 'خطا در بارگذاری پرسنل')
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

  const filteredStaff = useMemo(() => {
    let result = staff.filter((s) => {
      if (filterRole && s.role !== filterRole) return false
      if (quickFilter === 'doctors') return s.is_doctor || s.role === 'doctor'
      if (quickFilter === 'active') return s.is_active
      if (quickFilter === 'inactive') return !s.is_active
      if (quickFilter !== 'all' && quickFilter) return s.role === quickFilter
      return true
    })
    if (searchQuery.trim()) {
      const scored = result
        .map((s) => ({
          item: s,
          score: scoreFields(searchQuery, [
            { value: s.full_name, weight: 1.2 },
            { value: s.phone || '', weight: 1 },
            { value: s.email || '', weight: 1 },
            { value: s.specialty || '', weight: 1 },
            { value: s.license_number || '', weight: 1 },
          ]),
        }))
        .filter((r) => r.score !== null) as { item: StaffType; score: number }[]
      scored.sort((a, b) => b.score - a.score)
      result = scored.map((r) => r.item)
    }
    return result
  }, [staff, searchQuery, filterRole, quickFilter])

  const filterCounts = useMemo(() => {
    return {
      all: staff.length,
      doctors: staff.filter((s) => s.is_doctor || s.role === 'doctor').length,
      active: staff.filter((s) => s.is_active).length,
      inactive: staff.filter((s) => !s.is_active).length,
      receptionist: staff.filter((s) => s.role === 'receptionist').length,
      assistant: staff.filter((s) => s.role === 'assistant').length,
      hygienist: staff.filter((s) => s.role === 'hygienist').length,
      accountant: staff.filter((s) => s.role === 'accountant').length,
      manager: staff.filter((s) => s.role === 'manager' || s.role === 'owner').length,
      lab_technician: staff.filter((s) => s.role === 'lab_technician').length,
    }
  }, [staff])

  const doctors = useMemo(() => staff.filter((s) => s.is_doctor || s.role === 'doctor'), [staff])

  const stats = useMemo(() => {
    const total = staff.length
    const active = staff.filter((s) => s.is_active).length
    const totalSalary = staff.reduce((sum, s) => sum + (s.salary || 0), 0)
    const roles = new Set(staff.map((s) => s.role).filter(Boolean)).size
    const doctorCount = doctors.length
    return { total, active, totalSalary, roles, doctorCount }
  }, [staff, doctors])

  const roleDistributionChart = useMemo(() => {
    const counts: Record<string, number> = {}
    staff.forEach((s) => {
      const label = getRoleMeta(s.role).label
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [staff])

  // ── Revenue Share Calculation ──────────────────────────────────
  const calculateShares = useCallback(async () => {
    setCalculating(true)
    try {
      const results: ShareResult[] = []
      const period = { start: sharePeriodStart, end: sharePeriodEnd }

      for (const doc of doctors) {
        const clinicalIds = new Set([
          doc.id,
          ...clinicalDoctors.filter((record) => record.staff_id === doc.id).map((record) => record.id),
        ])
        const normalizedTreatments = treatments
          .filter((t) => t.doctor_id != null && clinicalIds.has(t.doctor_id))
          .map((t) => ({
            ...t,
            doctor_id: doc.id,
            is_implant_part: /فیکسچر|اباتمنت|قطعه|fixture|abutment/i.test(t.procedure_name || ''),
          }))
        const normalizedLabs = labOrders
          .filter(
            (l) =>
              (l.doctor_id != null && clinicalIds.has(l.doctor_id)) ||
              (l.doctor?.id != null && clinicalIds.has(l.doctor.id))
          )
          .map((l) => ({
            ...l,
            doctor_id: doc.id,
          }))

        const shareType = (doc.share_type as 'net_split' | 'percentage' | 'fixed') || 'net_split'
        const sharePct = doc.share_percentage ?? 50
        const fixedAmount = doc.fixed_share_amount ?? 0
        const roleType = doc.is_clinic_owner
          ? 'mehdi'
          : /مینا/i.test(doc.full_name || '') && sharePct === 50 && shareType === 'net_split'
            ? 'mina'
            : 'doctor'

        const breakdown = calculateDoctorShare(
          {
            doctorId: doc.id,
            doctorName: doc.full_name,
            role: roleType,
            shareType,
            commissionPercent: sharePct,
            fixedAmount,
          },
          normalizedTreatments,
          normalizedLabs,
          period
        )

        const settlementSummary = buildDoctorSettlementSummary({
          doctorId: doc.id,
          period,
          earnedShare: breakdown.finalDoctorShare,
          entries: settlementEntries,
          closedPeriods,
        })

        results.push({
          unpricedTreatmentCount: breakdown.unpricedTreatmentCount,
          doctorId: doc.id,
          doctorName: doc.full_name,
          totalProduction: breakdown.totalGrossWork,
          totalLabCost: breakdown.totalLabCost,
          netProduction: breakdown.netBase,
          shareAmount: breakdown.finalDoctorShare,
          shareType,
          sharePercentage: breakdown.commissionPercent,
          settlementSummary,
        })
      }

      results.sort((a, b) => b.shareAmount - a.shareAmount)
      setShareResults(results)
    } catch (err) {
      console.error('Error calculating shares:', err)
      showToast('error', 'خطا در محاسبه سهم‌بندی')
    } finally {
      setCalculating(false)
    }
  }, [
    doctors,
    clinicalDoctors,
    treatments,
    labOrders,
    sharePeriodStart,
    sharePeriodEnd,
    settlementEntries,
    closedPeriods,
  ])

  const handleSettleShare = (r: ShareResult) => {
    h.tap()
    const payoutAmount = r.settlementSummary.unpaidBalance > 0 ? r.settlementSummary.unpaidBalance : r.shareAmount
    const idempotencyKey = `${r.doctorId}:${sharePeriodStart}:${sharePeriodEnd}:${payoutAmount}`
    const check = validateDoctorPayout({
      summary: r.settlementSummary,
      amount: payoutAmount,
      idempotencyKey,
      existingEntries: settlementEntries,
      closedPeriods,
    })
    if (!check.valid) {
      showToast('error', check.error || 'امکان ثبت تسویه وجود ندارد')
      chimes.playWarning()
      return
    }
    confirmAction({
      type: 'create',
      title: 'ثبت تسویه سهم پزشک',
      fields: [
        { label: 'پزشک', value: r.doctorName, highlight: true },
        {
          label: 'بازه',
          value: `${toJalaliStringPretty(sharePeriodStart)} تا ${toJalaliStringPretty(sharePeriodEnd)}`,
        },
        { label: 'کارکرد دوره', value: `${formatCurrency(r.shareAmount)} ت` },
        { label: 'مانده پرداخت‌نشده', value: `${formatCurrency(payoutAmount)} ت`, highlight: true },
      ],
      confirmLabel: 'ثبت پرداخت',
      onConfirm: async () => {
        if (settlementInFlightRef.current.has(idempotencyKey)) return
        const latest = settlementEntriesRef.current
        const recheck = validateDoctorPayout({
          summary: r.settlementSummary,
          amount: payoutAmount,
          idempotencyKey,
          existingEntries: latest,
          closedPeriods: closedPeriodsRef.current,
        })
        if (!recheck.valid) {
          showToast('error', recheck.error || 'این پرداخت قبلاً ثبت شده است')
          chimes.playWarning()
          return
        }
        settlementInFlightRef.current.add(idempotencyKey)
        try {
          const todayIso = new Date().toISOString().slice(0, 10)
          await createExpense({
            clinic_id: CLINIC_ID,
            category: 'سهم پزشک',
            amount: payoutAmount,
            date: todayIso,
            payment_method: 'cash',
            description: `تسویه سهم ${r.doctorName} — بازه ${toJalaliStringPretty(sharePeriodStart)} تا ${toJalaliStringPretty(sharePeriodEnd)} [${idempotencyKey}]`,
          })
          const newEntry: DoctorSettlementEntry = {
            id: `settle-${Date.now()}`,
            clinic_id: CLINIC_ID,
            doctor_id: r.doctorId,
            period_start: sharePeriodStart,
            period_end: sharePeriodEnd,
            entry_type: 'payout',
            amount: payoutAmount,
            payment_date: todayIso,
            status: 'completed',
            idempotency_key: idempotencyKey,
            description: `تسویه دوره ${sharePeriodStart} تا ${sharePeriodEnd}`,
          }
          const nextEntries = [...settlementEntriesRef.current, newEntry]
          settlementEntriesRef.current = nextEntries
          setSettlementEntries(nextEntries)
          persistLedgerRows('minadent-doctor-settlement-entries', nextEntries)
          showToast('success', 'تسویه در دفتر مستقل پزشک و هزینه‌های کلینیک ثبت شد')
          chimes.playSuccess()
        } catch {
          showToast('error', 'خطا در ثبت تسویه')
          chimes.playWarning()
        } finally {
          settlementInFlightRef.current.delete(idempotencyKey)
        }
      },
    })
  }

  const handleCloseDoctorPeriod = (r: ShareResult) => {
    h.tap()
    const check = validatePeriodClose({
      summary: r.settlementSummary,
      closedBy: 'manager',
      existingEntries: settlementEntries,
      closedPeriods,
    })
    if (!check.valid) {
      showToast('error', check.error || 'امکان بستن دوره وجود ندارد')
      chimes.playWarning()
      return
    }
    confirmAction({
      type: 'status',
      title: 'بستن قطعی دوره مالی پزشک',
      warning:
        'پس از بستن دوره، پرداخت عادی روی این بازه قفل می‌شود و هرگونه تغییر بعدی نیازمند ثبت سند اصلاحی (Adjustment) خواهد بود.',
      fields: [
        { label: 'پزشک', value: r.doctorName, highlight: true },
        {
          label: 'بازه',
          value: `${toJalaliStringPretty(sharePeriodStart)} تا ${toJalaliStringPretty(sharePeriodEnd)}`,
        },
        { label: 'سهم قطعی دوره', value: `${formatCurrency(r.settlementSummary.earnedShare)} ت` },
        { label: 'مجموع پرداختی دوره', value: `${formatCurrency(r.settlementSummary.paidAmount)} ت` },
      ],
      confirmLabel: 'بستن دوره',
      onConfirm: async () => {
        const record: DoctorPeriodCloseRecord = {
          id: `close-${Date.now()}`,
          clinic_id: CLINIC_ID,
          doctor_id: r.doctorId,
          period_start: sharePeriodStart,
          period_end: sharePeriodEnd,
          closed_at: new Date().toISOString(),
          closed_by: 'manager',
          locked_earned_share: r.settlementSummary.earnedShare,
          locked_paid_amount: r.settlementSummary.paidAmount,
        }
        const nextClosed = [...closedPeriodsRef.current, record]
        closedPeriodsRef.current = nextClosed
        setClosedPeriods(nextClosed)
        persistLedgerRows('minadent-doctor-closed-periods', nextClosed)
        showToast('success', 'دوره مالی پزشک با موفقیت بسته و قفل شد')
        chimes.playSuccess()
      },
    })
  }

  // ── Modal Handlers ─────────────────────────────────────────────
  const openCreateModal = () => {
    setEditingId(null)
    setStaffWizardStep(0)
    setFormData({
      full_name: '',
      role: 'receptionist',
      phone: '',
      email: '',
      hire_date: '',
      salary: '',
      is_doctor: false,
      share_percentage: '50',
      share_type: 'net_split',
      fixed_share_amount: '0',
      specialty: 'عمومی',
      license_number: '',
      is_clinic_owner: false,
      create_login: false,
      access_role: 'receptionist',
      login_password: '',
    })
    setModalOpen(true)
  }

  const openEditModal = (s: StaffType) => {
    setEditingId(s.id)
    setFormData({
      full_name: s.full_name,
      role: s.role || 'receptionist',
      phone: s.phone || '',
      email: s.email || '',
      hire_date: s.hire_date || '',
      salary: s.salary != null ? String(s.salary) : '',
      is_doctor: s.is_doctor ?? false,
      share_percentage: s.share_percentage != null ? String(s.share_percentage) : '50',
      share_type: s.share_type || 'net_split',
      fixed_share_amount: s.fixed_share_amount != null ? String(s.fixed_share_amount) : '0',
      specialty: s.specialty || 'عمومی',
      license_number: s.license_number || '',
      is_clinic_owner: s.is_clinic_owner ?? false,
      create_login: false,
      access_role: 'receptionist',
      login_password: '',
    })
    setStaffWizardStep(0)
    setModalOpen(true)
  }

  const handleRoleChange = (role: string) => {
    const isDoctor = role === 'doctor'
    setFormData((prev) => ({
      ...prev,
      role,
      is_doctor: isDoctor,
      share_type: isDoctor ? prev.share_type : 'net_split',
      share_percentage: isDoctor ? prev.share_percentage : '50',
    }))
  }

  const handleSave = () => {
    if (!formData.full_name.trim()) {
      showToast('error', 'نام و نام خانوادگی الزامی است')
      chimes.playWarning()
      return
    }

    const emailClean = formData.email ? normalizeEmail(formData.email) : ''
    const phoneClean = formData.phone ? normalizeIranPhone(formData.phone) : ''

    if (formData.create_login) {
      if (emailClean) {
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
        if (!emailRegex.test(emailClean)) {
          showToast('error', 'قالب ایمیل نامعتبر است (مثال: user@gmail.com)')
          chimes.playWarning()
          return
        }
      } else if (!phoneClean) {
        showToast('error', 'برای ساخت حساب ورود، وارد کردن ایمیل یا شماره موبایل الزامی است')
        chimes.playWarning()
        return
      }

      if (!formData.login_password || formData.login_password.length < 6) {
        showToast('error', 'رمز عبور موقت باید حداقل ۶ کاراکتر باشد')
        chimes.playWarning()
        return
      }
    }

    const payload: StaffInput = {
      clinic_id: CLINIC_ID,
      full_name: formData.full_name.trim(),
      role: formData.role,
      phone: formData.phone.trim() || null,
      email: emailClean || null,
      hire_date: formData.hire_date || null,
      salary: formData.salary ? Number(formData.salary) : null,
      is_active: true,
      is_doctor: formData.is_doctor,
      share_percentage: formData.is_doctor ? Number(formData.share_percentage) : null,
      share_type: formData.is_doctor ? formData.share_type : null,
      fixed_share_amount:
        formData.is_doctor && formData.share_type === 'fixed' ? Number(formData.fixed_share_amount) : null,
      specialty: formData.is_doctor ? formData.specialty : null,
      license_number: formData.is_doctor ? formData.license_number : null,
      is_clinic_owner: formData.is_clinic_owner,
    }

    const roleLabel = staffRoles.find((r) => r.value === formData.role)?.label || formData.role
    const previewFields = [
      { label: 'نام و نام خانوادگی', value: formData.full_name.trim(), highlight: true },
      { label: 'نقش', value: roleLabel },
      { label: 'تلفن', value: formData.phone || '-' },
      { label: 'ایمیل', value: emailClean || '-' },
      ...(formData.is_doctor
        ? [
            {
              label: 'سهم',
              value:
                formData.share_type === 'fixed'
                  ? `${formatCurrency(Number(formData.fixed_share_amount))} ت (ثابت)`
                  : `${toPersianDigits(formData.share_percentage)}٪`,
            },
          ]
        : []),
      ...(formData.create_login
        ? [
            {
              label: 'حساب ورود',
              value: `${emailClean || formData.phone} — نقش: ${ROLES[formData.access_role as keyof typeof ROLES] || formData.access_role}`,
            },
          ]
        : []),
    ]

    confirmAction({
      type: editingId ? 'edit' : 'create',
      title: editingId ? 'ویرایش پرسنل' : 'افزودن پرسنل جدید',
      fields: previewFields,
      confirmLabel: editingId ? 'ذخیره تغییرات' : 'افزودن پرسنل',
      onConfirm: async () => {
        setSaving(true)
        try {
          let savedStaff
          // MOD-FIX-009: the outcome toast is deliberately NOT fired here.
          // Saving staff and creating their login are two writes, and
          // announcing the first one succeeded — before the second is
          // even attempted — is what made a failed account look fine.
          const saveMode: 'created' | 'updated' = editingId ? 'updated' : 'created'
          let loginOutcome: LoginOutcome = 'not_requested'
          let loginFailureReason = ''

          if (editingId) {
            savedStaff = await updateStaff(editingId, payload)
          } else {
            savedStaff = await createStaff(payload)
          }

          if (formData.create_login) {
            if (!emailClean && !phoneClean) {
              loginOutcome = 'failed'
              loginFailureReason = 'ایمیل یا موبایل وارد نشده بود'
            } else if (!formData.login_password || formData.login_password.length < 6) {
              loginOutcome = 'failed'
              loginFailureReason = 'رمز عبور موقت باید حداقل ۶ کاراکتر باشد'
            } else {
              try {
                // If this staff member is a doctor, syncDoctorRecordForStaff
                // (in createStaff/updateStaff) already created/updated their
                // linked doctors row — look it up so the login account can
                // be tied to it too, closing the loop that let a logged-in
                // doctor be identified as a specific doctors row at all.
                let linkedDoctorId: string | null = null
                if (payload.is_doctor) {
                  const allDoctors = await fetchDoctors()
                  linkedDoctorId = allDoctors.find((d) => d.staff_id === savedStaff.id)?.id || null
                }

                // CRITICAL FIX: If an email is provided, that is the primary Auth login identifier.
                // We pass phone as null to auth so GoTrue does NOT attempt international SMS
                // validation on Iranian local phone numbers, which was causing GoTrue to throw
                // "Invalid phone number format" and the app to falsely report "قالب ایمیل معتبر نیست".
                const authEmail = emailClean || null
                const authPhone = authEmail ? null : phoneClean || null

                const { data: inviteData, error: inviteError } = await supabase.functions.invoke('invite-staff', {
                  body: {
                    email: authEmail,
                    phone: authPhone,
                    password: formData.login_password,
                    full_name: formData.full_name.trim(),
                    access_role: formData.access_role,
                    clinic_id: CLINIC_ID,
                    doctor_id: linkedDoctorId,
                    staff_id: savedStaff.id,
                  },
                })
                if (inviteError) {
                  // FunctionsHttpError carries the actual server response
                  // body (with the real reason) on .context — surfacing
                  // it instead of a generic message is the difference
                  // between "خطا در ساخت حساب" (useless) and knowing
                  // exactly what failed.
                  let serverMessage = inviteError.message
                  try {
                    const body = await inviteError.context?.json?.()
                    if (body?.error) serverMessage = body.error
                  } catch {
                    /* response wasn't JSON — keep the generic message */
                  }
                  throw new Error(serverMessage)
                }
                if (inviteData?.error) throw new Error(inviteData.error)
                loginOutcome = 'created'
              } catch (inviteErr) {
                console.error('Error creating login:', inviteErr)
                loginOutcome = 'failed'
                loginFailureReason = inviteErr instanceof Error ? inviteErr.message : ''
              }
            }
          }

          const outcome = staffSaveMessage(saveMode, loginOutcome, loginFailureReason)
          showToast(outcome.type, outcome.text)
          if (outcome.type === 'success') {
            chimes.playSuccess()
          } else {
            chimes.playWarning()
          }

          setModalOpen(false)
          loadData()
        } catch (err) {
          console.error('Error saving staff:', err)
          showToast('error', 'خطا در ذخیره پرسنل')
          chimes.playWarning()
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const handleToggleLoginAccess = (s: StaffType) => {
    const login = staffLoginMap.get(s.id)
    if (!login) return
    const suspending = login.isActive
    h.tap()
    confirmAction({
      type: 'status',
      title: suspending ? 'تعلیق حساب ورود' : 'فعال‌سازی حساب ورود',
      warning: suspending
        ? `${s.full_name} دیگر نمی‌تواند وارد اپلیکیشن شود، اما سوابق و اطلاعاتش دست‌نخورده می‌ماند.`
        : undefined,
      fields: [{ label: 'پرسنل', value: s.full_name || '-', highlight: true }],
      confirmLabel: suspending ? 'تعلیق حساب' : 'فعال‌سازی حساب',
      onConfirm: async () => {
        await setStaffLoginActive(login.userId, !suspending)
        showToast('success', suspending ? 'حساب ورود تعلیق شد' : 'حساب ورود فعال شد')
        if (suspending) {
          chimes.playWarning()
        } else {
          chimes.playSuccess()
        }
        await loadData()
      },
    })
  }

  const handleDelete = (s: StaffType) => {
    h.tap()
    // Per clinic policy: staff are never permanently deleted, regardless
    // of history — even someone with zero encounters/lab orders yet
    // could still be mid-onboarding, and a hard delete of a doctor_id
    // referenced anywhere (even indirectly, later) risks corrupting
    // records or getting stuck in the sync queue against a foreign-key
    // constraint. Deactivate is the only path, same as patients/labs.
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن پرسنل',
      warning: 'این شخص از لیست فعال مخفی می‌شود، ولی هیچ داده‌ای پاک نمی‌شود — از بخش «بایگانی» قابل بازگردانی است.',
      fields: [
        { label: 'نام', value: s.full_name, highlight: true },
        { label: 'نقش', value: staffRoles.find((r) => r.value === s.role)?.label || s.role || '-' },
      ],
      confirmLabel: 'غیرفعال کردن',
      onConfirm: async () => {
        await updateStaff(s.id, { is_active: false })
        showToast('success', 'پرسنل غیرفعال شد — سوابق حفظ شد')
        chimes.playWarning()
        loadData()
      },
    })
  }

  // ── Share Summary ──────────────────────────────────────────────
  const shareSummary = useMemo(() => {
    const totalProduction = shareResults.reduce((s, r) => s + r.totalProduction, 0)
    const totalLabCost = shareResults.reduce((s, r) => s + r.totalLabCost, 0)
    const totalNet = totalProduction - totalLabCost
    const totalShares = shareResults.reduce((s, r) => s + r.shareAmount, 0)
    const clinicShare = totalNet - totalShares
    const owner = staff.find((s) => s.is_clinic_owner)
    return {
      totalProduction,
      totalLabCost,
      totalNet,
      totalShares,
      clinicShare,
      ownerName: owner?.full_name || 'مدیر کلینیک',
    }
  }, [shareResults, staff])

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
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
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* Obsidian & Ivory Pro Staff Hero Header */}
      <section
        data-testid="floot-staff-hero"
        className="obsidian-hero-banner relative overflow-hidden rounded-2xl p-3.5 sm:p-4"
      >
        <div data-testid="dentalcare-staff-hero" className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 shadow-inner flex items-center justify-center text-amber-200 shrink-0">
              <Users size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-black text-white tracking-tight">
                  پرسنل، پزشکان و تسویه کارانه
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>{toPersianDigits(filterCounts.active || stats.total)} همکار فعال</span>
                </span>
              </div>
              <p className="text-2xs sm:text-xs text-stone-300/85 font-medium line-clamp-1 mt-0.5">
                مدیریت همکاران، قراردادها، حقوق، و تسویه مستقل کارانه پزشکان
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
            <button
              type="button"
              onClick={openCreateModal}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
              aria-label="پرسنل جدید"
            >
              <Plus size={15} strokeWidth={2.6} />
              <span>+ ثبت پرسنل جدید</span>
            </button>
          </div>
        </div>
      </section>

      {/* Dentify Pro Tinted Pastel Metric Capsules */}
      <div
        data-testid="staff-quick-stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        <div className="p-3 rounded-2xl bg-indigo-100/90 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-200 border border-indigo-200/60 dark:border-indigo-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300">کل همکاران</span>
          <span className="text-base font-black font-mono">{toPersianDigits(stats.total)} نفر</span>
        </div>
        <div className="p-3 rounded-2xl bg-teal-100/90 text-teal-950 dark:bg-teal-950/60 dark:text-teal-200 border border-teal-200/60 dark:border-teal-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-teal-900 dark:text-teal-300">پزشکان کلینیک</span>
          <span className="text-base font-black font-mono">{toPersianDigits(stats.doctorCount)} پزشک</span>
        </div>
        <div className="p-3 rounded-2xl bg-sky-100/90 text-sky-950 dark:bg-sky-950/60 dark:text-sky-200 border border-sky-200/60 dark:border-sky-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-sky-900 dark:text-sky-300">نقش‌های فعال مطب</span>
          <span className="text-base font-black font-mono">{toPersianDigits(stats.roles)} ردیف</span>
        </div>
        <div className="p-3 rounded-2xl bg-purple-100/90 text-purple-950 dark:bg-purple-950/60 dark:text-purple-200 border border-purple-200/60 dark:border-purple-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-purple-900 dark:text-purple-300">مجموع حقوق ماهانه</span>
          <span className="text-base font-black font-mono">{formatCurrency(stats.totalSalary)} ت</span>
        </div>
      </div>

      {/* DentalCare Photo 8 Segmented Toggle */}
      <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700">
        <button
          type="button"
          onClick={() => {
            h.select()
            setStaffActiveTab('staff')
          }}
          className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all press-scale flex items-center justify-center gap-1.5 ${
            staffActiveTab === 'staff'
              ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Users size={15} />
          <span>پرسنل</span>
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            setStaffActiveTab('salary')
          }}
          className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all press-scale flex items-center justify-center gap-1.5 ${
            staffActiveTab === 'salary'
              ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <DollarSign size={15} />
          <span>حقوق</span>
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            setStaffActiveTab('shares')
            setShowSharePanel(true)
          }}
          className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all press-scale flex items-center justify-center gap-1.5 ${
            staffActiveTab === 'shares'
              ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Percent size={15} />
          <span>٪ سهم‌بندی</span>
        </button>
      </div>

      {/* Search Input matching Photo 8 */}
      <div className="relative">
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="جستجوی پرسنل..."
          aria-label="جستجوی پرسنل"
          className="w-full pr-10 pl-4 py-2.5 min-h-[44px] rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>

      {/* Stats Cards (shown in salary mode or when expanded) */}
      {staffActiveTab === 'salary' && (
        <ReorderableStatGrid
          storageKey="staff"
          items={[
            {
              key: 'total',
              node: (
                <ModuleStatCard
                  moduleKey="staff"
                  icon={<Users size={20} />}
                  label="کل پرسنل"
                  value={formatNumber(stats.total)}
                />
              ),
            },
            {
              key: 'doctors',
              node: (
                <ModuleStatCard
                  moduleKey="staff"
                  icon={<Stethoscope size={20} />}
                  label="پزشکان"
                  value={formatNumber(stats.doctorCount)}
                />
              ),
            },
            {
              key: 'roles',
              node: (
                <ModuleStatCard
                  moduleKey="staff"
                  icon={<Briefcase size={20} />}
                  label="نقش‌ها"
                  value={formatNumber(stats.roles)}
                />
              ),
            },
            {
              key: 'salary',
              node: (
                <ModuleStatCard
                  moduleKey="staff"
                  icon={<DollarSign size={20} />}
                  label="کل حقوق"
                  value={`${formatCurrency(stats.totalSalary)} ت`}
                />
              ),
            },
          ]}
        />
      )}

      {/* Revenue Share Panel */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calculator size={20} className="text-primary-600" />
            <h2 className="text-sm font-bold text-slate-800">سهم‌بندی پزشکان</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowSharePanel(!showSharePanel)}>
              {showSharePanel ? (
                <ChevronUp size={14} className="inline ml-1" />
              ) : (
                <ChevronDown size={14} className="inline ml-1" />
              )}
              {showSharePanel ? 'بستن' : 'باز کردن'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={calculateShares}
              disabled={calculating || doctors.length === 0}
            >
              {calculating ? <Spinner size={14} /> : <Calculator size={14} className="inline ml-1" />}
              محاسبه سهم
            </Button>
          </div>
        </div>

        {showSharePanel && (
          <div className="flex items-center gap-2 mb-3">
            <label className="text-2xs font-medium text-slate-500 shrink-0">بازه:</label>
            <PersianDateInput value={sharePeriodStart} onChange={setSharePeriodStart} className="flex-1" />
            <span className="text-slate-400 text-xs">تا</span>
            <PersianDateInput value={sharePeriodEnd} onChange={setSharePeriodEnd} className="flex-1" />
          </div>
        )}

        {showSharePanel && (
          <div className="bg-primary-50/50 rounded-xl p-3 mb-3 text-xs text-slate-600 leading-relaxed">
            <strong className="text-primary-700">فرمول محاسبه:</strong> سود خالص = کل کارکرد پزشک - کل هزینه لابراتوار آن
            پزشک
            <br />
            سهم پزشک = سود خالص × (درصد سهم ÷ ۱۰۰) — سهم مدیر/مالک = سود خالص کل - مجموع سهم پزشکان
          </div>
        )}

        {doctors.length === 0 ? (
          <EmptyState
            icon={<Stethoscope size={56} />}
            title="پزشکی ثبت نشده است"
            description="برای سهم‌بندی، ابتدا یک پزشک با نقش «پزشک» اضافه کنید"
          />
        ) : showSharePanel && shareResults.length > 0 ? (
          <div className="space-y-3">
            {shareResults
              .filter((result) => result.unpricedTreatmentCount > 0)
              .map((result) => (
                <p key={result.doctorId} role="alert" className="text-xs text-error-600">
                  {result.doctorName}: {formatNumber(result.unpricedTreatmentCount)} درمان انجام‌شده قیمت معتبر ندارد و
                  در کارکرد محاسبه نشده است. مبلغ نهایی این درمان‌ها را تکمیل کنید.
                </p>
              ))}
            {/* Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">کل کارکرد</div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{formatCurrency(shareSummary.totalProduction)} ت</div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">کل لابراتوار</div>
                <div className="text-sm font-bold text-error-600 dark:text-rose-400">{formatCurrency(shareSummary.totalLabCost)} ت</div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">سود خالص</div>
                <div className="text-sm font-bold text-success-600 dark:text-emerald-400">{formatCurrency(shareSummary.totalNet)} ت</div>
              </div>
              <div className="bg-primary-50 dark:bg-primary-950/40 rounded-xl p-3">
                <div className="text-xs text-primary-600 dark:text-primary-400 mb-1">سهم {shareSummary.ownerName}</div>
                <div className="text-sm font-bold text-primary-700 dark:text-primary-300">{formatCurrency(shareSummary.clinicShare)} ت</div>
              </div>
            </div>

            {/* Per-doctor breakdown */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-500 border-b border-slate-200">
                    <th className="text-right py-2 px-2">پزشک</th>
                    <th className="text-right py-2 px-2">کارکرد</th>
                    <th className="text-right py-2 px-2">لابراتوار</th>
                    <th className="text-right py-2 px-2">سود خالص</th>
                    <th className="text-right py-2 px-2">فرمول</th>
                    <th className="text-right py-2 px-2">سهم پزشک</th>
                    <th className="text-right py-2 px-2">مانده تسویه</th>
                    <th className="text-right py-2 px-2">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {shareResults.map((r) => (
                    <tr key={r.doctorId} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-2 px-2 font-medium text-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            navigate('/treatments', { state: { doctorFilter: r.doctorName } })
                          }}
                          className="hover:text-primary-600 dark:hover:text-primary-400 font-bold transition-colors text-right"
                          title="مشاهده درمان‌های ثبت‌شده این پزشک"
                        >
                          {r.doctorName}
                        </button>
                      </td>
                      <td className="py-2 px-2 text-slate-600">{formatCurrency(r.totalProduction)} ت</td>
                      <td className="py-2 px-2 text-error-600">{formatCurrency(r.totalLabCost)} ت</td>
                      <td className="py-2 px-2 text-success-600 font-medium">{formatCurrency(r.netProduction)} ت</td>
                      <td className="py-2 px-2 text-xs text-slate-500">
                        {r.shareType === 'net_split'
                          ? `خالص × ${toPersianDigits(r.sharePercentage)}٪`
                          : r.shareType === 'percentage'
                            ? `کارکرد × ${toPersianDigits(r.sharePercentage)}٪`
                            : 'مبلغ ثابت'}
                      </td>
                      <td className="py-2 px-2 font-bold text-primary-700">{formatCurrency(r.shareAmount)} ت</td>
                      <td className="py-2 px-2 text-xs">
                        {r.settlementSummary.isPeriodClosed ? (
                          <Badge color="slate">دوره بسته شده</Badge>
                        ) : r.settlementSummary.isFullySettled ? (
                          <Badge color="success">تسویه کامل</Badge>
                        ) : (
                          <span className="font-bold text-amber-700">
                            {formatCurrency(r.settlementSummary.unpaidBalance)} ت
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleSettleShare(r)}
                            disabled={
                              r.shareAmount <= 0 ||
                              r.settlementSummary.isFullySettled ||
                              r.settlementSummary.isPeriodClosed
                            }
                          >
                            ثبت تسویه
                          </Button>
                          {r.settlementSummary.isFullySettled && !r.settlementSummary.isPeriodClosed && (
                            <Button size="sm" variant="ghost" onClick={() => handleCloseDoctorPeriod(r)}>
                              <Lock size={12} className="inline ml-1" /> بستن ماه
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : showSharePanel ? (
          <EmptyState
            icon={<Calculator size={56} />}
            title="هنوز محاسبه نشده است"
            description="روی دکمه «محاسبه سهم» کلیک کنید"
          />
        ) : (
          <p className="text-sm text-slate-500">
            {formatNumber(doctors.length)} پزشک ثبت شده است. برای مشاهده سهم‌بندی، پنل را باز کنید.
          </p>
        )}
      </Card>

      {/* Audit Trail & Security Panel (HIPAA & Clinical Audit) */}
      <Card className="p-5 border-slate-200/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={20} className="text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                ردپای امنیتی و ممیزی رویدادها (Audit Trail)
                <Badge color="slate">{toPersianDigits(auditLogs.length)} رخداد اخیر</Badge>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                ثبت غیرقابل دستکاری کلیه تراکنش‌ها، تغییرات پرونده‌ها و دسترسی‌های پرسنل
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {showAuditPanel && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadAuditLogs}
                  disabled={loadingAudit}
                  title="تازه‌سازی لاگ‌ها"
                >
                  <RotateCcw size={14} className={loadingAudit ? 'animate-spin' : ''} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    h.tap()
                    chimes.playPop()
                    const json = await exportAuditLogsAsJson()
                    const blob = new Blob([json], { type: 'application/json' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.json`
                    document.body.appendChild(a)
                    a.click()
                    document.body.removeChild(a)
                    URL.revokeObjectURL(url)
                  }}
                  title="دانلود لاگ‌های ممیزی"
                >
                  <Download size={14} />
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                h.tap()
                chimes.playPop()
                setShowAuditPanel(!showAuditPanel)
              }}
            >
              {showAuditPanel ? (
                <ChevronUp size={14} className="inline ml-1" />
              ) : (
                <ChevronDown size={14} className="inline ml-1" />
              )}
              {showAuditPanel ? 'بستن ردپا' : 'مشاهده لاگ‌های ممیزی'}
            </Button>
          </div>
        </div>

        {showAuditPanel && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700/60 space-y-3 animate-fade-in">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={auditSearchQuery}
                  onChange={(e) => setAuditSearchQuery(e.target.value)}
                  placeholder="جستجو در شرح رویدادها، نام کاربر، یا شناسه رکورد..."
                  className="w-full pr-8 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>
            </div>

            {loadingAudit ? (
              <div className="space-y-2" aria-busy="true" aria-live="polite">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-14 rounded-xl" />
                ))}
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                هنوز هیچ رویدادی در لاگ ممیزی امنیتی ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 dark:border-slate-700/60 rounded-xl">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 border-b border-slate-200 dark:border-slate-700">
                      <th className="text-right py-2 px-3">زمان و تاریخ</th>
                      <th className="text-right py-2 px-3">عملیات</th>
                      <th className="text-right py-2 px-3">بخش / جدول</th>
                      <th className="text-right py-2 px-3">شرح رویداد</th>
                      <th className="text-right py-2 px-3">کاربر / نقش</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditLogs
                      .filter((l) => {
                        if (!auditSearchQuery.trim()) return true
                        const q = auditSearchQuery.toLowerCase()
                        return (
                          l.summary?.toLowerCase().includes(q) ||
                          l.actor_name?.toLowerCase().includes(q) ||
                          l.table_name?.toLowerCase().includes(q) ||
                          l.record_id?.toLowerCase().includes(q)
                        )
                      })
                      .slice(0, 50)
                      .map((log, idx) => {
                        const opMeta = OPERATION_LABELS[log.operation] || { label: log.operation, color: 'slate' }
                        const tblName = TABLE_PERSIAN_LABELS[log.table_name] || log.table_name
                        return (
                          <tr
                            key={log.id || idx}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                              {toJalaliStringPretty(log.created_at.slice(0, 10))} — {log.created_at.slice(11, 16)}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <Badge color={opMeta.color}>{opMeta.label}</Badge>
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {tblName}
                            </td>
                            <td className="py-2 px-3 text-slate-800 dark:text-slate-200">{log.summary}</td>
                            <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                              <span className="font-bold text-slate-700 dark:text-slate-300">{log.actor_name}</span>
                              {log.actor_role && (
                                <span className="text-2xs text-slate-400 mr-1">({log.actor_role})</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Floot Quick Filter Rail */}
      <div
        data-testid="floot-staff-pills"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1"
      >
        {[
          { key: 'all', label: 'همه پرسنل', count: filterCounts.all },
          { key: 'doctors', label: 'پزشکان', count: filterCounts.doctors },
          { key: 'active', label: 'فعال', count: filterCounts.active },
          { key: 'receptionist', label: 'پذیرش', count: filterCounts.receptionist },
          { key: 'assistant', label: 'دستیار', count: filterCounts.assistant },
          { key: 'hygienist', label: 'بهداشتکار', count: filterCounts.hygienist },
          { key: 'accountant', label: 'حسابداری', count: filterCounts.accountant },
          { key: 'manager', label: 'مدیریت', count: filterCounts.manager },
          { key: 'lab_technician', label: 'لابراتوار', count: filterCounts.lab_technician },
          { key: 'inactive', label: 'غیرفعال / بایگانی', count: filterCounts.inactive },
        ].map((f) => {
          const isActive = quickFilter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                h.tap()
                setQuickFilter(f.key)
              }}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold whitespace-nowrap transition-all-smooth flex items-center gap-1.5 shrink-0 press-scale cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-[#0D111A] text-amber-200 border border-amber-400/35 shadow-sm font-black'
                  : 'bg-[#FFFDF9] dark:bg-slate-800 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-700/60 border border-stone-200/80 dark:border-slate-700'
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-2xs font-mono font-bold ${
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

      {/* Filters Bar & View Mode Toggle */}
      <Card className="p-2.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className={`relative flex-1 min-w-[200px] ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی پرسنل"
              placeholder="جستجوی نام، تلفن، ایمیل، تخصص یا شماره پروانه..."
              className="w-full pr-9 pl-8 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="پاک کردن جستجو"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setShowMobileSearch((v) => !v)
            }}
            aria-label="جستجو"
            aria-expanded={showMobileSearch}
            className={`sm:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale touch-manipulation ${
              showMobileSearch || searchQuery
                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search size={17} />
          </button>

          <div className="flex items-center gap-2">
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              aria-label="فیلتر نقش کارمند"
              className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100"
            >
              <option value="">همه نقش‌ها</option>
              {staffRoles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>

            {(searchQuery || filterRole || quickFilter !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  h.tap()
                  setSearchQuery('')
                  setFilterRole('')
                  setQuickFilter('all')
                }}
              >
                پاک کردن
              </Button>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shrink-0">
              <button
                type="button"
                onClick={() => handleViewModeChange('grid')}
                className={`w-11 h-11 flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="نمایش کارتی"
                aria-label="نمایش کارتی"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange('table')}
                className={`w-11 h-11 flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="نمایش جدولی"
                aria-label="نمایش جدولی"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Floot Section Subheader */}
      <div
        data-testid="floot-staff-section-header"
        className="flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>فهرست پرسنل و کادر درمان</span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
              {toPersianDigits(filteredStaff.length)} نفر
            </span>
          </h2>
          <button
            type="button"
            data-testid="staff-quick-add"
            onClick={openCreateModal}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-black flex items-center gap-1 cursor-pointer press-scale"
          >
            <Plus size={13} strokeWidth={2.6} />
            <span>+ افزودن</span>
          </button>
        </div>
      </div>

      {/* Main Staff Content: Table or Grid */}
      {viewMode === 'table' ? (
        <div className="space-y-6">
          {filteredStaff.length === 0 ? (
            <Card className="p-5">
              <EmptyState
                icon={<Users size={56} />}
                title="پرسنلی یافت نشد"
                description="با فیلترهای دیگر جستجو کنید یا پرسنل جدید اضافه نمایید"
                action={
                  <Button onClick={openCreateModal} variant="primary" size="sm">
                    <Plus size={14} className="inline ml-1" />
                    افزودن پرسنل
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-bold">
                    <th className="py-3 px-3">نام و مشخصات پرسنل</th>
                    <th className="py-3 px-3">نقش و تخصص</th>
                    <th className="py-3 px-3">شماره پروانه / کدملی</th>
                    <th className="py-3 px-3">اطلاعات تماس</th>
                    <th className="py-3 px-3">حقوق / کارانه</th>
                    <th className="py-3 px-3">دسترسی و ورود</th>
                    <th className="py-3 px-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredStaff.map((s) => {
                    const meta = getRoleMeta(s.role)
                    const isDoctor = s.is_doctor || s.role === 'doctor'
                    const login = staffLoginMap.get(s.id)
                    const waClean = s.phone
                      ? s.phone
                          .replace(/[^\d+]/g, '')
                          .replace(/^0/, '98')
                          .replace(/^\+/, '')
                      : null

                    return (
                      <tr
                        key={s.id}
                        className={`hover:bg-teal-50/30 dark:hover:bg-slate-800/50 transition-colors ${!s.is_active ? 'opacity-60 bg-slate-50/50 dark:bg-slate-900/30' : ''}`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-xs font-bold shrink-0 border ${
                                isDoctor
                                  ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {isDoctor ? <Stethoscope size={16} /> : toPersianDigits(s.full_name?.charAt(0) || '؟')}
                            </div>
                            <div>
                              <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                <span>{s.full_name}</span>
                                {s.is_clinic_owner && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-2xs font-bold border border-amber-200 dark:border-amber-800">
                                    <Award size={9} /> مالک
                                  </span>
                                )}
                              </div>
                              {s.hire_date && (
                                <span className="text-2xs text-slate-400 block mt-0.5">
                                  استخدام: {toJalaliDisplay(s.hire_date)}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <Badge color={meta.color}>{meta.label}</Badge>
                            {isDoctor && s.specialty && (
                              <span className="text-2xs text-slate-500 dark:text-slate-400 block font-medium">
                                تخصص: {s.specialty}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          {isDoctor && s.license_number ? (
                            <span
                              className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-2xs font-bold border border-slate-200 dark:border-slate-700"
                              dir="ltr"
                            >
                              {toPersianDigits(s.license_number)}
                            </span>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            {s.phone ? (
                              <div className="flex items-center gap-2">
                                <a
                                  href={`tel:${s.phone}`}
                                  dir="ltr"
                                  className="font-mono text-2xs text-teal-600 dark:text-teal-400 hover:underline font-bold"
                                  title="تماس تلفنی"
                                >
                                  {toPersianDigits(s.phone)}
                                </a>
                                {waClean && (
                                  <a
                                    href={`https://wa.me/${waClean}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-5 h-5 rounded-md flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                                    title="ارسال پیام واتس‌اپ"
                                  >
                                    <MessageSquare size={11} />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-2xs">بدون شماره</span>
                            )}
                            {s.email && (
                              <a
                                href={`mailto:${s.email}`}
                                dir="ltr"
                                className="text-2xs text-slate-400 hover:text-teal-600 truncate block max-w-[130px]"
                                title={s.email}
                              >
                                {s.email}
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="space-y-0.5">
                            {s.salary != null && s.salary > 0 && (
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                                {formatCurrency(s.salary)} ت
                              </span>
                            )}
                            {isDoctor && (
                              <span className="text-2xs text-teal-600 dark:text-teal-400 font-bold block">
                                {s.share_type === 'net_split'
                                  ? `کارانه: ${toPersianDigits(s.share_percentage ?? 50)}٪ خالص`
                                  : s.share_type === 'percentage'
                                    ? `کارانه: ${toPersianDigits(s.share_percentage ?? 50)}٪ کل`
                                    : `سهم ثابت: ${formatCurrency(s.fixed_share_amount ?? 0)} ت`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {login ? (
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-bold ${
                                  login.isActive
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                                }`}
                              >
                                {login.isActive ? 'فعال' : 'معلق'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleLoginAccess(s)}
                                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors press-scale cursor-pointer border ${
                                  login.isActive
                                    ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 border-slate-200 dark:border-slate-700'
                                    : 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
                                }`}
                                title={login.isActive ? 'تعلیق حساب کاربری' : 'فعال‌سازی حساب کاربری'}
                                aria-label="تغییر دسترسی ورود"
                              >
                                {login.isActive ? <Lock size={12} /> : <Unlock size={12} />}
                              </button>
                            </div>
                          ) : (
                            <span className="text-2xs text-slate-400">بدون حساب</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            {isDoctor && (
                              <button
                                type="button"
                                onClick={() => {
                                  h.tap()
                                  navigate('/treatments', { state: { doctorFilter: s.full_name } })
                                }}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                                title="پرونده‌های درمانی پزشک"
                                aria-label="پرونده‌ها"
                              >
                                <Stethoscope size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                              title="ویرایش پرسنل"
                              aria-label="ویرایش"
                            >
                              <Edit2 size={15} />
                            </button>
                            {s.is_active ? (
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                                title="غیرفعال کردن"
                                aria-label="غیرفعال کردن"
                              >
                                <Archive size={15} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateStaff(s.id, { is_active: true })
                                  showToast('success', 'پرسنل مجدداً فعال شد')
                                  loadData()
                                }}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                                title="فعال‌سازی مجدد"
                                aria-label="فعال‌سازی"
                              >
                                <RotateCcw size={15} />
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
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Staff Cards */}
          <div className="lg:col-span-2">
            {filteredStaff.length === 0 ? (
              <Card className="p-5">
                <EmptyState
                  icon={<Users size={56} />}
                  title="پرسنلی یافت نشد"
                  description="با فیلترهای دیگر جستجو کنید یا پرسنل جدید اضافه نمایید"
                  action={
                    <Button onClick={openCreateModal} variant="primary" size="sm">
                      <Plus size={14} className="inline ml-1" />
                      افزودن پرسنل
                    </Button>
                  }
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredStaff.map((s, idx) => {
                  const meta = getRoleMeta(s.role)
                  const isDoctor = s.is_doctor || s.role === 'doctor'
                  const initialLetter = isDoctor ? 'د' : toPersianDigits(s.full_name?.charAt(0) || 'پ')
                  let avatarBg = 'bg-blue-600 text-white'
                  if (isDoctor && idx % 2 === 1) avatarBg = 'bg-emerald-500 text-white'
                  else if (!isDoctor) {
                    if (idx % 3 === 0) avatarBg = 'bg-amber-500 text-white'
                    else if (idx % 3 === 1) avatarBg = 'bg-rose-500 text-white'
                    else avatarBg = 'bg-purple-500 text-white'
                  }

                  return (
                    <div
                      key={s.id}
                      data-testid="floot-staff-card"
                      className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3"
                    >
                      {/* Right side: Squircle avatar + Details */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black shrink-0 shadow-xs ${avatarBg}`}
                        >
                          {initialLetter}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-sm text-slate-800 dark:text-slate-100 truncate">
                              {s.full_name}
                            </span>
                            <span className="text-emerald-500">
                              <UserCheck size={15} />
                            </span>
                            {isDoctor ? (
                              <span className="text-purple-500">
                                <Stethoscope size={15} />
                              </span>
                            ) : (
                              <span className="text-slate-400">
                                <Users size={15} />
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-2xs font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                              {meta.label}
                            </span>
                            {isDoctor && (
                              <span className="px-2.5 py-0.5 rounded-full text-2xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                ٪ سهم
                              </span>
                            )}
                            {s.is_clinic_owner && (
                              <span className="px-2.5 py-0.5 rounded-full text-2xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                مالک
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 font-mono flex items-center gap-1" dir="ltr">
                            <span>{s.phone ? toPersianDigits(s.phone) : '—'}</span>
                            <span>📞</span>
                          </div>
                        </div>
                      </div>

                      {/* Left side: Action buttons matching Photo 8 */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            openEditModal(s)
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 font-bold text-xs press-scale cursor-pointer hover:bg-slate-50 transition-colors"
                        >
                          ویرایش
                        </button>
                        {s.is_active ? (
                          <button
                            type="button"
                            onClick={() => {
                              h.warning()
                              handleDelete(s)
                            }}
                            className="min-h-[44px] px-3.5 py-2 rounded-2xl text-rose-500 hover:text-rose-600 bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/60 font-bold text-xs press-scale cursor-pointer transition-colors"
                          >
                            حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateStaff(s.id, { is_active: true })
                              showToast('success', 'پرسنل فعال شد')
                              loadData()
                            }}
                            className="min-h-[44px] px-3.5 py-2 rounded-2xl text-emerald-600 hover:bg-emerald-50 border border-emerald-200 font-bold text-xs press-scale cursor-pointer transition-colors"
                          >
                            فعال‌سازی
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Role Distribution Pie */}
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-4">توزیع پرسنل بر اساس نقش</h3>
            {roleDistributionChart.length === 0 ? (
              <EmptyState icon={<Briefcase size={56} />} title="داده‌ای موجود نیست" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={roleDistributionChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={(entry: any) => `${entry.name}: ${toPersianDigits(entry.value)}`}
                  >
                    {roleDistributionChart.map((entry, i) => (
                      <Cell
                        key={entry.name}
                        fill={CHART_COLORS[i % CHART_COLORS.length]}
                        aria-label={`${entry.name}: ${toPersianDigits(entry.value)} نفر`}
                      />
                    ))}
                  </Pie>
                  <RTooltip
                    formatter={(v: number) => formatNumber(v)}
                    contentStyle={{
                      direction: 'rtl',
                      fontSize: 12,
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      {/* Create/Edit Modal */}
      <Wizard
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'ویرایش پرسنل' : 'افزودن پرسنل جدید'}
        step={staffWizardStep}
        onStepChange={setStaffWizardStep}
        onFinish={handleSave}
        finishLabel={editingId ? 'ذخیره تغییرات' : 'افزودن پرسنل'}
        saving={saving}
        steps={[
          {
            label: 'نام و نقش',
            validate: () => (!formData.full_name.trim() ? 'نام و نام خانوادگی الزامی است' : null),
            content: (
              <>
                <Input
                  label="نام و نام خانوادگی *"
                  value={formData.full_name}
                  onChange={(v) => setFormData({ ...formData, full_name: v })}
                  placeholder="مثلا: دکتر مریم احمدی"
                />
                <Select label="نقش" value={formData.role} onChange={handleRoleChange} options={staffRoles} />
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_clinic_owner}
                    onChange={(e) => setFormData({ ...formData, is_clinic_owner: e.target.checked })}
                    className="w-4 h-4 rounded accent-primary-600"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Award size={14} className="text-warning-500" /> این شخص مالک/مدیر کلینیک است (سهم کلینیک به او تعلق
                    می‌گیرد)
                  </span>
                </label>
              </>
            ),
          },
          ...(formData.is_doctor
            ? [
                {
                  label: 'پزشک و سهم‌بندی',
                  content: (
                    <div className="space-y-4 p-4 bg-primary-50/50 dark:bg-primary-900/10 rounded-xl border border-primary-100 dark:border-primary-800">
                      <h4 className="text-sm font-bold text-primary-700 dark:text-primary-400 flex items-center gap-1.5">
                        <Stethoscope size={16} /> اطلاعات پزشک و سهم‌بندی
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Select
                          label="تخصص"
                          value={formData.specialty}
                          onChange={(v) => setFormData({ ...formData, specialty: v })}
                          options={specialties.map((s) => ({ value: s, label: s }))}
                        />
                        <Input
                          label="شماره پروانه"
                          value={formData.license_number}
                          onChange={(v) => setFormData({ ...formData, license_number: v })}
                          placeholder="مثلا: ۱۲۳۴۵"
                          dir="ltr"
                        />
                      </div>
                      <Select
                        label="فرمول محاسبه سهم"
                        value={formData.share_type}
                        onChange={(v) => setFormData({ ...formData, share_type: v })}
                        options={shareTypes.map((t) => ({ value: t.value, label: t.label }))}
                      />
                      <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">
                        {shareTypes.find((t) => t.value === formData.share_type)?.desc}
                      </p>
                      {formData.share_type === 'fixed' ? (
                        <CurrencyInput
                          label="مبلغ ثابت سهم (تومان)"
                          value={formData.fixed_share_amount}
                          onChange={(v) => setFormData({ ...formData, fixed_share_amount: v })}
                        />
                      ) : (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                            درصد سهم: {toPersianDigits(Number(formData.share_percentage))}٪
                          </label>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={formData.share_percentage}
                            onChange={(e) => setFormData({ ...formData, share_percentage: e.target.value })}
                            className="w-full accent-primary-600"
                          />
                          <div className="flex justify-between text-xs text-slate-400 mt-1">
                            <span>۰٪</span>
                            <span>۵۰٪</span>
                            <span>۱۰۰٪</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ),
                },
              ]
            : []),
          {
            label: 'تماس',
            validate: () => (!formData.phone.trim() ? 'شماره تلفن الزامی است' : null),
            content: (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="تلفن *"
                  value={formData.phone}
                  onChange={(v) => setFormData({ ...formData, phone: v })}
                  placeholder="شماره تماس"
                  dir="ltr"
                />
                <Input
                  label="ایمیل"
                  value={formData.email}
                  onChange={(v) => setFormData({ ...formData, email: v })}
                  placeholder="email@example.com"
                  dir="ltr"
                />
              </div>
            ),
          },
          {
            label: 'استخدام',
            content: (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <PersianDateInput
                  label="تاریخ استخدام"
                  value={formData.hire_date}
                  onChange={(v) => setFormData({ ...formData, hire_date: v })}
                />
                <Input
                  label={formData.is_doctor ? 'حقوق ثابت پزشک (تومان، در صورت وجود)' : 'دستمزد ماهانه (تومان)'}
                  type="number"
                  value={formData.salary}
                  onChange={(v) => setFormData({ ...formData, salary: v })}
                  placeholder="0"
                />
              </div>
            ),
          },
          {
            label: 'دسترسی به سیستم',
            content: (
              <div className="space-y-4">
                <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800">
                  <input
                    type="checkbox"
                    checked={formData.create_login}
                    onChange={(e) => setFormData({ ...formData, create_login: e.target.checked })}
                    className="w-4 h-4 rounded accent-violet-600"
                  />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    برای این شخص حساب ورود به سیستم بساز (با ایمیل یا موبایل بالا)
                  </span>
                </label>
                {formData.create_login && (
                  <div className="space-y-3 p-4 rounded-2xl border-2 border-dashed border-violet-200 dark:border-violet-800">
                    <Select
                      label="سطح دسترسی"
                      value={formData.access_role}
                      onChange={(v) => setFormData({ ...formData, access_role: v })}
                      options={Object.entries(ROLES).map(([value, label]) => ({ value, label }))}
                    />
                    <Input
                      label="رمز عبور موقت (حداقل ۶ کاراکتر)"
                      type="text"
                      value={formData.login_password}
                      onChange={(v) => setFormData({ ...formData, login_password: v })}
                      placeholder="رمز موقت را اینجا بنویس و به او بگو"
                      dir="ltr"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      این شخص با {formData.email ? 'ایمیل' : formData.phone ? 'شماره موبایل' : 'ایمیل یا موبایل بالا'} و
                      همین رمز موقت وارد می‌شود.
                    </p>
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />

      {ConfirmActionModal}
    </div>
  )
}
