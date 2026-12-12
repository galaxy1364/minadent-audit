// Staff.tsx - Persian RTL Dental Clinic Staff Management with Doctor Revenue Sharing
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'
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
  UserCog,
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
  fetchPayments,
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
  Payment,
} from '../types'
import { Wizard, Card, Button, Input, Select, Badge, Spinner, EmptyState, showToast } from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { ROLES } from '../lib/permissions'
import { scoreFields } from '../lib/fuzzySearch'
import { useViewMode } from '../hooks/useViewMode'
import { clinicLocalDate } from '../lib/clinicDate'
import { useConfirmAction } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { CurrencyInput } from '../components/CurrencyInput'
import { tileThemes, getHashColor } from '../lib/colors'
import { calculateDoctorShare } from '../lib/doctorShare'
import { currentDoctorWorkMonth, doctorWorkDate } from '../lib/doctorWorkPeriod'
import { normalizeDoctorIdentityName } from '../lib/doctorName'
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
  pendingTreatmentCount: number
  pendingTreatmentTotal: number
  attributedPaymentCount: number
  attributedPaymentTotal: number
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
  const [encounters, setEncounters] = useState<EncounterWithRelations[]>([])
  const [labOrders, setLabOrders] = useState<LabOrderWithRelations[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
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
  const initialWorkMonth = useMemo(() => currentDoctorWorkMonth(), [])
  const [sharePeriodAllTime, setSharePeriodAllTime] = useState(false)
  const [sharePeriodStart, setSharePeriodStart] = useState(initialWorkMonth.start)
  const [sharePeriodEnd, setSharePeriodEnd] = useState(initialWorkMonth.end)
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

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [s, enc, labs, trts, pays, loginStatuses, clinical] = await Promise.all([
        fetchStaff(),
        fetchEncounters().catch(() => []),
        fetchLabOrders().catch(() => []),
        fetchTreatments().catch(() => []),
        fetchPayments().catch(() => []),
        fetchStaffLoginStatuses().catch(() => new Map()),
        fetchDoctors(),
      ])
      setStaff(s)
      setClinicalDoctors(clinical)
      setEncounters(enc)
      setLabOrders(labs)
      setTreatments(trts)
      setPayments(pays)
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
  useDataRefresh(['staff', 'doctors', 'treatments', 'lab_orders', 'encounters', 'payments'], () => loadData(true))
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
      const effectivePeriod = sharePeriodAllTime ? undefined : period
      const encounterDoctorMap = new Map<string, string | null>()
      for (const enc of encounters) {
        encounterDoctorMap.set(enc.id, enc.doctor_id ?? null)
      }
      const inSelectedRange = (rawDate?: string | null) => {
        if (sharePeriodAllTime) return true
        const d = doctorWorkDate(rawDate)
        return d !== null && d >= period.start && d <= period.end
      }

      for (const doc of doctors) {
        const docCleanName = normalizeDoctorIdentityName(doc.full_name)
        const clinicalIds = new Set([
          doc.id,
          ...clinicalDoctors
            .filter((record) => {
              if (record.staff_id === doc.id) return true
              if (record.staff_id && record.staff_id !== doc.id) return false
              const recClean = normalizeDoctorIdentityName(record.name)
              return Boolean(docCleanName && recClean && recClean === docCleanName)
            })
            .map((record) => record.id),
        ])
        const resolvedDoctorTreatments = treatments
          .map((t) => {
            const directId = t.doctor_id
            const fallbackId = directId || (t.encounter_id ? encounterDoctorMap.get(t.encounter_id) ?? null : null)
            return { ...t, doctor_id: fallbackId }
          })
          .filter((t) => t.doctor_id != null && clinicalIds.has(t.doctor_id))

        const normalizedTreatments = resolvedDoctorTreatments.map((t) => ({
          ...t,
          doctor_id: doc.id,
          is_implant_part: /فیکسچر|اباتمنت|قطعه|fixture|abutment/i.test(t.procedure_name || ''),
        }))

        const pendingDoctorTreatments = resolvedDoctorTreatments.filter(
          (t) => (t.status === 'planned' || t.status === 'in_progress') && inSelectedRange(t.created_at)
        )
        const pendingTreatmentCount = pendingDoctorTreatments.length
        const pendingTreatmentTotal = pendingDoctorTreatments.reduce(
          (sum, t) => sum + (Number(t.total_price) || 0),
          0
        )

        const attributedDoctorPayments = payments.filter((p) => {
          if (p.status !== 'completed') return false
          const pDocId = (p as Payment & { doctor_id?: string | null }).doctor_id
          if (!pDocId || !clinicalIds.has(pDocId)) return false
          return inSelectedRange(p.payment_date || p.created_at)
        })
        const attributedPaymentCount = attributedDoctorPayments.length
        const attributedPaymentTotal = attributedDoctorPayments.reduce(
          (sum, p) => sum + (Number(p.amount) || 0),
          0
        )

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
        const normalizedFullName = (doc.full_name || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
        const roleType = doc.is_clinic_owner
          ? 'mehdi'
          : /مینا/i.test(normalizedFullName)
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
          effectivePeriod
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
          pendingTreatmentCount,
          pendingTreatmentTotal,
          attributedPaymentCount,
          attributedPaymentTotal,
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
    encounters,
    treatments,
    payments,
    labOrders,
    sharePeriodAllTime,
    sharePeriodStart,
    sharePeriodEnd,
    settlementEntries,
    closedPeriods,
  ])

  useEffect(() => {
    if ((staffActiveTab === 'shares' || showSharePanel) && doctors.length > 0) {
      void calculateShares()
    }
  }, [staffActiveTab, showSharePanel, doctors, calculateShares])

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
          const todayIso = clinicLocalDate()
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

  const openEditModal = (s: StaffType, initialStep = 0) => {
    const isDoc = Boolean(s.is_doctor || s.role === 'doctor')
    setEditingId(s.id)
    setFormData({
      full_name: s.full_name,
      role: s.role || (isDoc ? 'doctor' : 'receptionist'),
      phone: s.phone || '',
      email: s.email || '',
      hire_date: s.hire_date || '',
      salary: s.salary != null ? String(s.salary) : '',
      is_doctor: isDoc,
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
    setStaffWizardStep(isDoc ? initialStep : 0)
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

  const formatDoctorShareLabel = (doc: StaffType) => {
    const shareType = doc.share_type || 'net_split'
    if (shareType === 'fixed') {
      return `سهم ثابت: ${formatCurrency(doc.fixed_share_amount ?? 0)} ت`
    }
    const pct = doc.share_percentage ?? 50
    return shareType === 'percentage'
      ? `${toPersianDigits(pct)}٪ از کل کارکرد`
      : `${toPersianDigits(pct)}٪ از سود خالص`
  }

  const revenueShareCard = (
    <div className="space-y-3">
      {/* Configured Doctor Share Rules (Exact Bolt Screenshot 001603 Match — Always visible immediately) */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Percent size={17} className="text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">سهم‌بندی درآمد پزشکان</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            h.tap()
            setEditingId(null)
            setStaffWizardStep(0)
            setFormData({
              full_name: '',
              role: 'doctor',
              phone: '',
              email: '',
              hire_date: '',
              salary: '',
              is_doctor: true,
              share_percentage: '50',
              share_type: 'net_split',
              fixed_share_amount: '0',
              specialty: 'عمومی',
              license_number: '',
              is_clinic_owner: false,
              create_login: false,
              access_role: 'doctor',
              login_password: '',
            })
            setModalOpen(true)
          }}
          className="w-10 h-10 rounded-2xl bg-[#6366f1] hover:bg-indigo-600 text-white shadow-[0_6px_14px_rgba(99,102,241,0.34)] flex items-center justify-center press-scale cursor-pointer touch-manipulation"
          title="افزودن پزشک و تعریف سهم"
          aria-label="افزودن پزشک و تعریف سهم"
        >
          <Plus size={19} strokeWidth={2.5} />
        </button>
      </div>

      {doctors.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={<Stethoscope size={56} />}
            title="پزشکی ثبت نشده است"
            description="برای سهم‌بندی، ابتدا یک پزشک با نقش «پزشک» اضافه کنید"
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {doctors.map((doc) => {
            const shareType = doc.share_type || 'net_split'
            const pct = doc.share_percentage ?? 50
            const fixedAmt = doc.fixed_share_amount ?? 0
            return (
              <div
                key={doc.id}
                className="glass-card p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 text-right space-y-1">
                  <h3 className="text-[15px] font-black text-slate-900 dark:text-white truncate">
                    {doc.full_name}
                  </h3>
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {shareType === 'fixed'
                        ? `${formatCurrency(fixedAmt)} ت`
                        : `${toPersianDigits(pct)}٪`}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {shareType === 'fixed'
                        ? 'مبلغ ثابت ماهانه'
                        : shareType === 'percentage'
                          ? 'از کل کارکرد درمان‌ها'
                          : 'از سود خالص (کارکرد − لابراتوار)'}
                    </span>
                  </div>
                  {doc.specialty && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      تخصص: {doc.specialty}
                      {doc.is_clinic_owner ? ' • مالک کلینیک' : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                      doc.is_active
                        ? 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {doc.is_active ? 'فعال' : 'غیرفعال'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      openEditModal(doc, 1)
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 border border-white/80 dark:border-slate-700 shadow-xs text-xs font-extrabold flex items-center gap-1 press-scale cursor-pointer touch-manipulation"
                    title="ویرایش درصد و فرمول سهم"
                  >
                    <Edit2 size={13} />
                    <span>ویرایش</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Live Period Revenue Share Calculator & Settlement Table */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Calculator size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-black text-slate-800 dark:text-white">محاسبه و تسویه کارانه بازه</h2>
          </div>
          <div className="flex gap-1.5">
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
              بروزرسانی محاسبه
            </Button>
          </div>
        </div>

        {(showSharePanel || staffActiveTab === 'shares') && (
          <div className="space-y-2.5 mb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    h.select()
                    const current = currentDoctorWorkMonth()
                    setSharePeriodAllTime(false)
                    setSharePeriodStart(current.start)
                    setSharePeriodEnd(current.end)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    !sharePeriodAllTime
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ماه جاری شمسی
                </button>
                <button
                  type="button"
                  onClick={() => {
                    h.select()
                    setSharePeriodAllTime(true)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    sharePeriodAllTime
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  کل سوابق
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  navigate('/doctor-shares')
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer press-scale"
              >
                ریز کامل بیمار و دندان ↗
              </button>
            </div>
            {!sharePeriodAllTime && (
              <div className="flex items-center gap-2">
                <label className="text-2xs font-medium text-slate-500 shrink-0">بازه:</label>
                <PersianDateInput value={sharePeriodStart} onChange={setSharePeriodStart} className="flex-1" />
                <span className="text-slate-400 text-xs">تا</span>
                <PersianDateInput value={sharePeriodEnd} onChange={setSharePeriodEnd} className="flex-1" />
              </div>
            )}
          </div>
        )}

        {(showSharePanel || staffActiveTab === 'shares') && (
          <div className="bg-indigo-50/70 dark:bg-indigo-950/30 rounded-xl p-3 mb-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong className="text-indigo-700 dark:text-indigo-300">فرمول محاسبه:</strong> سود خالص = کل کارکرد درمان‌های تکمیل‌شده پزشک − کل هزینه لابراتوار آن پزشک
            <br />
            سهم پزشک = سود خالص × (درصد سهم ÷ ۱۰۰) — مستقل از دریافت نقدی/قسطی بیمار (تفکیک دفتر کارکرد از وصولی)
          </div>
        )}

        {doctors.length === 0 ? null : (showSharePanel || staffActiveTab === 'shares') && shareResults.length > 0 ? (
        <div className="space-y-3">
          {shareResults
            .filter((result) => result.unpricedTreatmentCount > 0)
            .map((result) => (
              <p key={`unpriced-${result.doctorId}`} role="alert" className="text-xs text-error-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-2.5">
                {result.doctorName}: {formatNumber(result.unpricedTreatmentCount)} درمان انجام‌شده قیمت معتبر ندارد و در
                کارکرد محاسبه نشده است. مبلغ نهایی این درمان‌ها را تکمیل کنید.
              </p>
            ))}
          {shareResults
            .filter((result) => result.pendingTreatmentCount > 0)
            .map((result) => (
              <div
                key={`pending-${result.doctorId}`}
                className="flex items-center justify-between gap-2 flex-wrap text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-2.5"
              >
                <span>
                  <strong>{result.doctorName}:</strong> {formatNumber(result.pendingTreatmentCount)} درمان در حال انجام/برنامه‌ریزی به ارزش{' '}
                  <strong>{formatCurrency(result.pendingTreatmentTotal)} ت</strong> هنوز تکمیل نشده و پس از تکمیل به سهم اضافه می‌شود.
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/treatments', { state: { doctorFilter: result.doctorName } })}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] cursor-pointer"
                >
                  مشاهده درمان‌ها
                </button>
              </div>
            ))}
          {shareResults
            .filter((result) => result.totalProduction === 0 && result.attributedPaymentTotal > 0)
            .map((result) => (
              <div
                key={`payments-${result.doctorId}`}
                className="flex items-center justify-between gap-2 flex-wrap text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 rounded-xl p-3 leading-relaxed"
              >
                <span>
                  <strong>{result.doctorName}:</strong> در این بازه{' '}
                  <strong>{formatCurrency(result.attributedPaymentTotal)} ت</strong> پرداخت ({formatNumber(result.attributedPaymentCount)} فقره) به نام این پزشک در بخش مالی ثبت شده، اما هیچ <strong>درمان تکمیل‌شده‌ای</strong> در این بازه ثبت نشده است. طبق استاندارد حسابداری کلینیک، سهم پزشک فقط از درمان‌های تکمیل‌شده محاسبه می‌شود.
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/treatments', { state: { doctorFilter: result.doctorName } })}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold text-[11px] cursor-pointer shrink-0"
                >
                  ثبت یا تکمیل درمان
                </button>
              </div>
            ))}
          {/* Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">کل کارکرد</div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {formatCurrency(shareSummary.totalProduction)} ت
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">کل لابراتوار</div>
              <div className="text-sm font-bold text-error-600 dark:text-rose-400">
                {formatCurrency(shareSummary.totalLabCost)} ت
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">سود خالص</div>
              <div className="text-sm font-bold text-success-600 dark:text-emerald-400">
                {formatCurrency(shareSummary.totalNet)} ت
              </div>
            </div>
            <div className="bg-primary-50 dark:bg-primary-950/40 rounded-xl p-3">
              <div className="text-xs text-primary-600 dark:text-primary-400 mb-1">سهم {shareSummary.ownerName}</div>
              <div className="text-sm font-bold text-primary-700 dark:text-primary-300">
                {formatCurrency(shareSummary.clinicShare)} ت
              </div>
            </div>
          </div>

          {/* Per-doctor breakdown */}
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-[11.5px] sm:text-xs">
              <thead>
                <tr className="text-[11px] text-slate-500 border-b border-slate-200/80">
                  <th className="text-right py-2 px-2 whitespace-nowrap">پزشک</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">کارکرد</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">لابراتوار</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">سود خالص</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">فرمول</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">سهم پزشک</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">مانده تسویه</th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {shareResults.map((r) => (
                  <tr key={r.doctorId} className="border-b border-slate-100/80 hover:bg-white/50">
                    <td className="py-2 px-2 font-medium text-slate-800 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate('/treatments', { state: { doctorFilter: r.doctorName } })
                        }}
                        className="hover:text-primary-600 dark:hover:text-primary-400 font-bold transition-colors text-right whitespace-nowrap"
                        title="مشاهده درمان‌های ثبت‌شده این پزشک"
                      >
                        {r.doctorName}
                      </button>
                    </td>
                    <td className="py-2 px-2 text-slate-600 whitespace-nowrap tabular-nums">{formatCurrency(r.totalProduction)} ت</td>
                    <td className="py-2 px-2 text-error-600 whitespace-nowrap tabular-nums">{formatCurrency(r.totalLabCost)} ت</td>
                    <td className="py-2 px-2 text-success-600 font-medium whitespace-nowrap tabular-nums">{formatCurrency(r.netProduction)} ت</td>
                    <td className="py-2 px-2 text-[11px] text-slate-500 whitespace-nowrap">
                      {r.shareType === 'net_split'
                        ? `خالص × ${toPersianDigits(r.sharePercentage)}٪`
                        : r.shareType === 'percentage'
                          ? `کارکرد × ${toPersianDigits(r.sharePercentage)}٪`
                          : 'مبلغ ثابت'}
                    </td>
                    <td className="py-2 px-2 font-bold text-primary-700 whitespace-nowrap tabular-nums">{formatCurrency(r.shareAmount)} ت</td>
                    <td className="py-2 px-2 text-[11px] whitespace-nowrap">
                      {r.settlementSummary.isPeriodClosed ? (
                        <Badge color="slate">دوره بسته شده</Badge>
                      ) : r.settlementSummary.isFullySettled ? (
                        <Badge color="success">تسویه کامل</Badge>
                      ) : (
                        <span className="font-bold text-amber-700 tabular-nums">
                          {formatCurrency(r.settlementSummary.unpaidBalance)} ت
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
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
      ) : showSharePanel || staffActiveTab === 'shares' ? (
        <EmptyState
          icon={<Calculator size={56} />}
          title="در حال محاسبه سهم‌بندی..."
          description="روی دکمه «بروزرسانی محاسبه» کلیک کنید"
        />
      ) : (
        <p className="text-sm text-slate-500">
          {formatNumber(doctors.length)} پزشک ثبت شده است. برای مشاهده محاسبه کارانه بازه، پنل را باز کنید.
        </p>
      )}
      </Card>
    </div>
  )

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
      {/* Bolt Dental Care Staff Header Card (.glass-card — matches 001556 & 001603) */}
      <section
        data-testid="floot-staff-hero"
        className="glass-card relative overflow-hidden p-4 space-y-3.5"
      >
        <div data-testid="dentalcare-staff-hero" className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#6366f1] shadow-[0_6px_16px_rgba(99,102,241,0.34)] flex items-center justify-center text-white shrink-0">
              <UserCog size={23} strokeWidth={2.1} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] sm:text-xl font-black text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                پرسنل و پزشکان
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                {toPersianDigits(filterCounts.active || stats.total)} نفر فعال
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-[#6366f1] hover:bg-indigo-600 text-white shadow-[0_6px_14px_rgba(99,102,241,0.34)] press-scale cursor-pointer flex items-center justify-center shrink-0 touch-manipulation"
            aria-label="پرسنل جدید"
            title="ثبت پرسنل جدید"
          >
            <Plus size={22} strokeWidth={2.5} />
          </button>
        </div>

        {/* Bolt Segmented Bar inside header card (پرسنل | حقوق | ٪ سهم‌بندی) */}
        <div className="dt-segmented-bar grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => {
              h.select()
              setStaffActiveTab('staff')
            }}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
              staffActiveTab === 'staff'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Users size={14} />
            <span>پرسنل</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              setStaffActiveTab('salary')
            }}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
              staffActiveTab === 'salary'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <DollarSign size={14} />
            <span>حقوق</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              setStaffActiveTab('shares')
              setShowSharePanel(true)
            }}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
              staffActiveTab === 'shares'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Percent size={14} />
            <span>سهم‌بندی</span>
          </button>
        </div>

        {/* Frosted Search Pill inside header card (when on staff tab) */}
        {staffActiveTab === 'staff' && (
          <div className="dt-search-pill flex items-center gap-2.5 px-3.5 min-h-[46px]">
            <Search size={17} className="text-slate-400 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی پرسنل..."
              aria-label="جستجوی پرسنل"
              className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="پاک کردن جستجو"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Compact Metric Strip (desktop / salary overview) */}
      <div
        data-testid="staff-quick-stats"
        className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        <div className="glass-card p-3 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">کل همکاران</span>
          <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">{toPersianDigits(stats.total)} نفر</span>
        </div>
        <div className="glass-card p-3 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">پزشکان کلینیک</span>
          <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">{toPersianDigits(stats.doctorCount)} پزشک</span>
        </div>
        <div className="glass-card p-3 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">نقش‌های فعال</span>
          <span className="text-sm font-black font-mono text-sky-600 dark:text-sky-400">{toPersianDigits(stats.roles)} ردیف</span>
        </div>
        <div className="glass-card p-3 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">حقوق ماهانه</span>
          <span className="text-sm font-black font-mono text-violet-600 dark:text-violet-400">{formatCurrency(stats.totalSalary)} ت</span>
        </div>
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

      {/* Revenue Share Panel shown immediately when '٪ سهم‌بندی' tab is active */}
      {staffActiveTab === 'shares' && revenueShareCard}

      {staffActiveTab !== 'shares' && (
      <>
      <div data-testid="floot-staff-pills">
        <EnterpriseChipToolbar
          paletteOffset={4}
          chips={[
            { key: 'all', label: 'همه پرسنل', count: toPersianDigits(filterCounts.all) },
            { key: 'doctors', label: 'پزشکان', count: toPersianDigits(filterCounts.doctors) },
            { key: 'active', label: 'فعال', count: toPersianDigits(filterCounts.active) },
            { key: 'receptionist', label: 'پذیرش', count: toPersianDigits(filterCounts.receptionist) },
            { key: 'assistant', label: 'دستیار', count: toPersianDigits(filterCounts.assistant) },
            { key: 'hygienist', label: 'بهداشتکار', count: toPersianDigits(filterCounts.hygienist) },
            { key: 'accountant', label: 'حسابداری', count: toPersianDigits(filterCounts.accountant) },
            { key: 'manager', label: 'مدیریت', count: toPersianDigits(filterCounts.manager) },
            { key: 'lab_technician', label: 'لابراتوار', count: toPersianDigits(filterCounts.lab_technician) },
            { key: 'inactive', label: 'غیرفعال / بایگانی', count: toPersianDigits(filterCounts.inactive) },
          ]}
          activeKey={quickFilter}
          onSelect={(key) => {
            h.tap()
            setQuickFilter(key)
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="جستجوی نام، تلفن، ایمیل، تخصص یا شماره پروانه..."
          searchAriaLabel="جستجوی پرسنل"
          showSearch={showMobileSearch}
          onToggleSearch={() => {
            h.tap()
            setShowMobileSearch((v) => !v)
          }}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
        />
      </div>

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
            <div className="overflow-x-auto no-scrollbar border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs">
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
                                    href={`sms:+${waClean}`}
                                    className="w-5 h-5 rounded-md flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                                    title="ارسال پیام پیامک"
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
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer border-0 touch-manipulation"
                              title="ویرایش پرسنل"
                              aria-label="ویرایش"
                            >
                              <Edit2 size={15} />
                            </button>
                            {s.is_active ? (
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale cursor-pointer border-0 touch-manipulation"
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
                      className="glass-card p-4 transition-all flex items-center justify-between gap-3"
                    >
                      {/* Right side: Squircle avatar + Details */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black shrink-0 shadow-xs ${avatarBg}`}
                        >
                          {initialLetter}
                        </div>
                        <div className="min-w-0 space-y-1 text-right">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-[15px] text-slate-900 dark:text-white truncate">
                              {s.full_name}
                            </span>
                            {isDoctor && (
                              <span className="text-indigo-500">
                                <Stethoscope size={15} />
                              </span>
                            )}
                            {s.is_active && (
                              <span className="text-emerald-500">
                                <UserCheck size={15} />
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                              {meta.label}
                            </span>
                            {isDoctor && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  openEditModal(s, 1)
                                }}
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200/80 transition-colors cursor-pointer"
                                title="ویرایش سهم پزشک"
                              >
                                {formatDoctorShareLabel(s)}
                              </button>
                            )}
                            {s.is_clinic_owner && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                مالک
                              </span>
                            )}
                            {Number(s.salary || 0) > 0 && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100/90 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 tabular-nums">
                                حقوق: {formatCurrency(Number(s.salary))} ت
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5" dir="ltr">
                            <Phone size={12} className="text-slate-400" />
                            <span>{s.phone ? toPersianDigits(s.phone) : '—'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Left side: Stacked Action buttons matching Bolt screenshot 001556 */}
                      <div className="flex flex-col items-stretch gap-1.5 shrink-0 min-w-[72px]">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            openEditModal(s)
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-white/80 dark:border-slate-700 shadow-xs font-extrabold text-xs press-scale cursor-pointer hover:bg-white transition-colors touch-manipulation"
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
                            className="min-h-[36px] px-3 py-1.5 rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50/95 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 font-extrabold text-xs press-scale cursor-pointer transition-colors touch-manipulation"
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
                            className="min-h-[36px] px-3 py-1.5 rounded-xl text-emerald-700 bg-emerald-50/95 border border-emerald-200 font-extrabold text-xs press-scale cursor-pointer transition-colors touch-manipulation"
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
              <div className="w-full min-h-[280px]" dir="ltr">
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={roleDistributionChart}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={86}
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
              </div>
            )}
          </Card>
        </div>
      )}
      </>
      )}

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
                    a.download = `audit-logs-${clinicLocalDate()}.json`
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
              <div className="overflow-x-auto no-scrollbar border border-slate-100 dark:border-slate-700/60 rounded-xl">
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
                    checked={formData.is_doctor}
                    onChange={(e) => setFormData({ ...formData, is_doctor: e.target.checked })}
                    className="w-4 h-4 rounded accent-indigo-600"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Stethoscope size={14} className="text-indigo-500" /> این همکار پزشک است (فعال‌سازی سهم‌بندی و کارانه)
                  </span>
                </label>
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
