// Reports.tsx - Persian RTL Dental Clinic Reports & Analytics
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import { useViewMode } from '../hooks/useViewMode'
import { clinicLocalDate } from '../lib/clinicDate'
import {
  TrendingUp,
  Users,
  Activity,
  Calendar,
  DollarSign,
  BarChart3,
  PieChart as PieIcon,
  Smile,
  ArrowUp,
  ArrowDown,
  Download,
  AlertTriangle,
  Printer,
  LayoutGrid,
  List,
  Search,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import {
  fetchPayments,
  fetchPatients,
  fetchEncounters,
  fetchTreatments,
  fetchProcedures,
  fetchAppointments,
  fetchExpenses,
  fetchImplantCases,
  fetchDoctors,
  fetchLabOrders,
} from '../lib/api'
import { colorTokens, CHART_AXIS_COLOR_STRONG } from '../lib/colorTokens'
import { calcAllPatientBalances } from '../lib/finance'
import {
  calculateDoctorShare,
  buildDoctorShareConfigFromRecord,
  type ShareTreatment,
  type ShareLabOrder,
} from '../lib/doctorShare'
import { buildDoctorSettlementSummary, type DoctorSettlementEntry } from '../lib/doctorSettlementLedger'
import { separateCashAndEndorsementFlows } from '../lib/chequeValidation'
import { currentDoctorWorkMonth } from '../lib/doctorWorkPeriod'
import { toothCode } from '../lib/toothLabel'
import {
  toJalaliString,
  toJalaliStringPretty,
  jalaliToGregorian,
  jalaliMonthLength,
  getJalaliMonthYear,
  formatCurrency,
  formatNumber,
  toPersianDigits,
  persianMonths,
  jsDateToPersianWeekday,
  toJalaliDisplay,
  formatTime,
} from '../lib/persianDate'
import { buildPrintDocument, escapeHtml } from '../lib/printDocument'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { Payment, Patient, Encounter, Treatment, Procedure, Appointment, Expense, Doctor } from '../types'
import { Card, Badge, EmptyState, Tabs, showToast } from '../components/ui'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { PatientDebtBar } from '../components/PatientDebtBar'
import { tileThemes, getHashColor } from '../lib/colors'
import { CashFlowChart } from '../components/CashFlowChart'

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
  '#06b6d4',
  '#a855f7',
]

const appointmentStatusLabels: Record<string, string> = {
  scheduled: 'زمان‌بندی شده',
  confirmed: 'تایید شده',
  in_chair: 'روی صندلی',
  completed: 'تکمیل شده',
  cancelled: 'لغو شده',
  no_show: 'حضور نداشت',
}

const appointmentTypeLabels: Record<string, string> = {
  consultation: 'مشاوره',
  treatment: 'درمان',
  surgery: 'جراحی',
  orthodontics: 'ارتودنسی',
  implant: 'ایمپلنت',
  follow_up: 'ویزیت مجدد',
  checkup: 'معاینه',
  emergency: 'اورژانس',
  cleaning: 'جرم‌گیری',
  extraction: 'کشیدن',
  root_canal: 'عصب‌کشی',
  other: 'سایر',
}

const procedureCategoryLabels: Record<string, string> = {
  restorative: 'ترمیمی',
  endodontics: 'عصب‌کشی',
  surgery: 'جراحی',
  prosthetics: 'پروتز',
  orthodontics: 'ارتودنسی',
  pediatric: 'اطفال',
  preventive: 'پیشگیری',
  diagnostic: 'تشخیصی',
  cosmetic: 'زیبایی',
  implant: 'ایمپلنت',
  periodontics: 'لثه',
  other: 'سایر',
}

type PeriodFilter = 'all' | 'this_month' | 'last_month' | 'this_quarter' | 'this_year'

// ============================================================================
// Main Component
// ============================================================================

export default function Reports() {
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState('revenue')
  const [payments, setPayments] = useState<Payment[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [implantCases, setImplantCases] = useState<any[]>([])
  const [encounters, setEncounters] = useState<Encounter[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [labOrders, setLabOrders] = useState<ShareLabOrder[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Mode ('charts' vs 'table') persisted in localStorage
  const [viewMode, setViewMode] = useViewMode<'charts' | 'table'>('minadent-reports-view', 'charts')

  const handleViewModeChange = (mode: 'charts' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Quick filter reporting period rail
  const [quickPeriod, setQuickPeriod] = useState<PeriodFilter>('all')

  // Table search query
  const [tableSearch, setTableSearch] = useState('')

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [pays, pats, encs, trets, procs, appts, exps, implCases, docs, labs] = await Promise.all([
        fetchPayments(),
        fetchPatients(),
        fetchEncounters(),
        fetchTreatments(),
        fetchProcedures(),
        fetchAppointments(),
        fetchExpenses(),
        fetchImplantCases(),
        fetchDoctors().catch(() => [] as Doctor[]),
        fetchLabOrders().catch(() => []),
      ])
      setPayments(pays)
      setPatients(pats)
      setEncounters(encs)
      setTreatments(trets)
      setProcedures(procs)
      setAppointments(appts)
      setExpenses(exps)
      setImplantCases(implCases)
      setDoctors(docs || [])
      setLabOrders((labs || []) as unknown as ShareLabOrder[])
    } catch (err) {
      console.error('Error loading reports:', err)
      showToast('error', 'خطا در بارگذاری گزارش‌ها')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(
    ['payments', 'patients', 'encounters', 'treatments', 'appointments', 'expenses', 'implant_cases', 'doctors'],
    () => loadData(true)
  )

  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Date filtering helper for quick periods
  const isDateInPeriod = useCallback(
    (dateStr?: string | null, period: PeriodFilter = quickPeriod): boolean => {
      if (period === 'all' || !dateStr) return true
      const isoDay = dateStr.slice(0, 10)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) return true
      const todayIso = clinicLocalDate()
      const curJ = getJalaliMonthYear(todayIso)
      const rowJ = getJalaliMonthYear(isoDay)
      if (period === 'this_month') {
        return rowJ.year === curJ.year && rowJ.month === curJ.month
      }
      if (period === 'last_month') {
        const py = curJ.month === 1 ? curJ.year - 1 : curJ.year
        const pm = curJ.month === 1 ? 12 : curJ.month - 1
        return rowJ.year === py && rowJ.month === pm
      }
      if (period === 'this_quarter') {
        const now = new Date(`${todayIso}T12:00:00`)
        const d = new Date(`${isoDay}T12:00:00`)
        const qStart = new Date(now.getTime() - 90 * 24 * 3600 * 1000)
        return d >= qStart && d <= now
      }
      if (period === 'this_year') {
        return rowJ.year === curJ.year
      }
      return true
    },
    [quickPeriod]
  )

  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])
  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d.name || 'نامشخص'])), [doctors])

  // ===========================================================================
  // Revenue Tab Data
  // ===========================================================================

  const revenue12MonthData = useMemo(() => {
    const curJ = getJalaliMonthYear(clinicLocalDate())
    const months: { label: string; revenue: number; expenses: number }[] = []
    for (let i = 11; i >= 0; i--) {
      let jm = curJ.month - i
      let jy = curJ.year
      while (jm <= 0) {
        jm += 12
        jy -= 1
      }
      const startIso = jalaliToGregorian(jy, jm, 1)
      const endIso = jalaliToGregorian(jy, jm, jalaliMonthLength(jy, jm))
      const rev = payments
        .filter((p) => {
          const pd = (p.payment_date || '').slice(0, 10)
          return pd >= startIso && pd <= endIso && p.status === 'completed'
        })
        .reduce((sum, p) => sum + (p.amount || 0), 0)
      const exp = expenses
        .filter((e) => {
          if (e.is_active === false) return false
          const ed = (e.date || '').slice(0, 10)
          return ed >= startIso && ed <= endIso
        })
        .reduce((sum, e) => sum + (e.amount || 0), 0)
      months.push({ label: `${persianMonths[jm - 1]} ${toPersianDigits(jy)}`, revenue: rev, expenses: exp })
    }
    return months
  }, [payments, expenses])

  const profitBarData = useMemo(() => {
    return revenue12MonthData.map((d) => ({
      label: d.label,
      profit: d.revenue - d.expenses,
    }))
  }, [revenue12MonthData])

  const revenueStats = useMemo(() => {
    const totalRevenue = payments.filter((p) => p.status === 'completed').reduce((sum, p) => sum + (p.amount || 0), 0)
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0)
    const profit = totalRevenue - totalExpenses
    const avgMonthlyRevenue = totalRevenue / 12
    return { totalRevenue, totalExpenses, profit, avgMonthlyRevenue }
  }, [payments, expenses])

  const dualLedgerExecutiveSummary = useMemo(() => {
    const { cashAndBankTotal, nonCashEndorsementTotal } = separateCashAndEndorsementFlows(payments)
    const clinicOperatingExpenses = expenses
      .filter((e) => e.category !== 'سهم پزشک')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)

    const period = currentDoctorWorkMonth()
    let totalEarnedDoctorShare = 0
    let totalSettledToDoctors = 0
    let totalUnpaidDoctorBalance = 0

    const staffToDoc = new Map<string, string>()
    for (const d of doctors) {
      const sid = (d as Doctor & { staff_id?: string | null }).staff_id
      if (sid) staffToDoc.set(sid, d.id)
    }
    const encDocMap = new Map<string, string | null>()
    for (const enc of encounters) encDocMap.set(enc.id, enc.doctor_id ?? null)
    const normalizedTreatments = treatments.map((t) => {
      const rawDoc = t.doctor_id || (t.encounter_id ? encDocMap.get(t.encounter_id) ?? null : null)
      const docId = rawDoc && staffToDoc.has(rawDoc) ? staffToDoc.get(rawDoc)! : rawDoc
      return docId !== t.doctor_id ? { ...t, doctor_id: docId } : t
    })
    const normalizedLabs = labOrders.map((l) => {
      const docId = l.doctor_id && staffToDoc.has(l.doctor_id) ? staffToDoc.get(l.doctor_id)! : l.doctor_id
      return docId !== l.doctor_id ? { ...l, doctor_id: docId } : l
    })

    for (const doc of doctors) {
      const docTreatments = normalizedTreatments.filter((t) => t.doctor_id === doc.id && t.status === 'completed')
      const config = buildDoctorShareConfigFromRecord(doc)
      const shareResult = calculateDoctorShare(
        config,
        docTreatments as unknown as ShareTreatment[],
        normalizedLabs,
        period
      )
      const entries: DoctorSettlementEntry[] = expenses
        .filter(
          (e) =>
            e.category === 'سهم پزشک' &&
            ((e as any).doctor_id === doc.id ||
              (e.description && (e.description.includes(doc.id) || (doc.name && e.description.includes(doc.name)))))
        )
        .map((e) => ({
          id: e.id,
          clinic_id: (e as any).clinic_id || '',
          doctor_id: doc.id,
          period_start: period.start,
          period_end: period.end,
          entry_type: 'payout' as const,
          amount: Number(e.amount) || 0,
          payment_date: e.date,
          status: 'completed' as const,
        }))

      const settlement = buildDoctorSettlementSummary({
        doctorId: doc.id,
        period,
        earnedShare: shareResult.finalDoctorShare,
        entries,
      })
      totalEarnedDoctorShare += settlement.earnedShare
      totalSettledToDoctors += settlement.paidAmount
      totalUnpaidDoctorBalance += settlement.unpaidBalance
    }

    return {
      cashAndBankTotal,
      nonCashEndorsementTotal,
      clinicOperatingExpenses,
      totalEarnedDoctorShare,
      totalSettledToDoctors,
      totalUnpaidDoctorBalance,
      period,
    }
  }, [payments, expenses, doctors, treatments, encounters, labOrders])

  // ===========================================================================
  // Patients Tab Data
  // ===========================================================================

  const patientGrowthData = useMemo(() => {
    const now = new Date()
    const months: { label: string; total: number }[] = []
    let cumulative = 0
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
      const newThisMonth = patients.filter((p) => {
        const pd = new Date(p.created_at)
        return pd < next
      }).length
      cumulative = newThisMonth
      const { month, year } = getJalaliMonthYear(d.toISOString())
      months.push({ label: `${persianMonths[month - 1]} ${toPersianDigits(year)}`, total: cumulative })
    }
    return months
  }, [patients])

  const newPatientsBarData = useMemo(() => {
    const now = new Date()
    const months: { label: string; count: number }[] = []
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
      const count = patients.filter((p) => {
        const pd = new Date(p.created_at)
        return pd >= d && pd < next
      }).length
      const { month, year } = getJalaliMonthYear(d.toISOString())
      months.push({ label: `${persianMonths[month - 1]} ${toPersianDigits(year)}`, count })
    }
    return months
  }, [patients])

  const patientStats = useMemo(() => {
    const total = patients.length
    const now = new Date()
    const thisMonth = patients.filter((p) => {
      const pd = new Date(p.created_at)
      return pd.getMonth() === now.getMonth() && pd.getFullYear() === now.getFullYear()
    }).length
    const lastMonth = patients.filter((p) => {
      const pd = new Date(p.created_at)
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      return pd.getMonth() === lm.getMonth() && pd.getFullYear() === lm.getFullYear()
    }).length
    const growth = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : 0
    return { total, thisMonth, lastMonth, growth }
  }, [patients])

  // ===========================================================================
  // Treatments Tab Data
  // ===========================================================================

  const treatmentDistributionData = useMemo(() => {
    const counts: Record<string, number> = {}
    treatments.forEach((t) => {
      const cat = t.procedure_category ? procedureCategoryLabels[t.procedure_category] || t.procedure_category : 'سایر'
      counts[cat] = (counts[cat] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [treatments])

  const treatmentCategoryBarData = useMemo(() => {
    const counts: Record<string, number> = {}
    procedures.forEach((p) => {
      const cat = p.category ? procedureCategoryLabels[p.category] || p.category : 'سایر'
      counts[cat] = (counts[cat] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [procedures])

  const treatmentStats = useMemo(() => {
    const total = treatments.length
    const completed = treatments.filter((t) => t.status === 'completed').length
    const inProgress = treatments.filter((t) => t.status === 'in_progress' || t.status === 'planned').length
    const totalValue = treatments
      .filter((t) => t.status !== 'cancelled')
      .reduce((sum, t) => sum + (t.total_price || 0), 0)
    return { total, completed, inProgress, totalValue }
  }, [treatments])

  // ===========================================================================
  // Appointments Tab Data
  // ===========================================================================

  const weeklyAppointmentData = useMemo(() => {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - jsDateToPersianWeekday(now))
    const days: { day: string; count: number }[] = []
    const weekdayShort = ['شن', 'یک', 'دو', 'سه', 'چه', 'پن', 'جم']
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(weekStart.getDate() + i)
      const dateStr = clinicLocalDate(d)
      const count = appointments.filter((a) => a.date === dateStr).length
      days.push({ day: weekdayShort[i], count })
    }
    return days
  }, [appointments])

  const appointmentStatusPieData = useMemo(() => {
    const counts: Record<string, number> = {}
    appointments.forEach((a) => {
      const label = appointmentStatusLabels[a.status] || a.status
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [appointments])

  const appointmentTypeBarData = useMemo(() => {
    const counts: Record<string, number> = {}
    appointments.forEach((a) => {
      const label = appointmentTypeLabels[a.type || 'other'] || 'سایر'
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [appointments])

  const appointmentStats = useMemo(() => {
    const total = appointments.length
    const completed = appointments.filter((a) => a.status === 'completed').length
    const cancelled = appointments.filter((a) => a.status === 'cancelled').length
    const noShow = appointments.filter((a) => a.status === 'no_show').length
    const completionRate = total > 0 ? (completed / total) * 100 : 0
    return { total, completed, cancelled, noShow, completionRate }
  }, [appointments])

  // ===========================================================================
  // Aging Report (سن بدهی) - CRITICAL: Kept ABOVE loading early return
  // ===========================================================================

  const agingData = useMemo(() => {
    const { byPatient } = calcAllPatientBalances(payments, treatments, implantCases)
    const encMap = new Map(encounters.map((e) => [e.id, e]))
    const todayStr = clinicLocalDate()
    const daysSince = (dateStr: string) =>
      Math.floor((new Date(todayStr).getTime() - new Date(dateStr).getTime()) / 86400000)

    const rows: {
      patientId: string
      name: string
      balance: number
      days: number
      bucket: '0-30' | '31-60' | '61-90' | '90+'
    }[] = []
    for (const [patientId, fin] of byPatient.entries()) {
      if (fin.balance <= 0) continue
      const patient = patients.find((p) => p.id === patientId)
      if (!patient) continue
      const patientTreatments = treatments.filter((t) => t.patient_id === patientId)
      const dates = patientTreatments.map((t) => encMap.get(t.encounter_id)?.encounter_date).filter(Boolean) as string[]
      const mostRecent = dates.length > 0 ? dates.sort().reverse()[0] : todayStr
      const days = Math.max(0, daysSince(mostRecent))
      const bucket = days <= 30 ? '0-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '90+'
      rows.push({ patientId, name: `${patient.first_name} ${patient.last_name}`, balance: fin.balance, days, bucket })
    }
    rows.sort((a, b) => b.days - a.days)
    const totals = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 } as Record<string, number>
    for (const r of rows) totals[r.bucket] += r.balance
    return { rows, totals, grandTotal: rows.reduce((s, r) => s + r.balance, 0) }
  }, [payments, treatments, implantCases, patients, encounters])

  // Live badge counts for the quick filter rail
  const periodCounts = useMemo(() => {
    const periods: PeriodFilter[] = ['all', 'this_month', 'last_month', 'this_quarter', 'this_year']
    const res: Record<PeriodFilter, number> = { all: 0, this_month: 0, last_month: 0, this_quarter: 0, this_year: 0 }
    for (const p of periods) {
      if (activeTab === 'revenue') {
        res[p] = payments.filter((pay) => isDateInPeriod(pay.payment_date, p)).length
      } else if (activeTab === 'patients') {
        res[p] = patients.filter((pat) => isDateInPeriod(pat.created_at, p)).length
      } else if (activeTab === 'treatments') {
        res[p] = treatments.filter((trt) => isDateInPeriod(trt.created_at, p)).length
      } else if (activeTab === 'appointments') {
        res[p] = appointments.filter((apt) => isDateInPeriod(apt.date, p)).length
      } else if (activeTab === 'cashflow') {
        res[p] =
          payments.filter((pay) => isDateInPeriod(pay.payment_date, p)).length +
          expenses.filter((e) => isDateInPeriod(e.date, p)).length
      } else if (activeTab === 'aging') {
        res[p] = agingData.rows.length
      }
    }
    return res
  }, [activeTab, payments, patients, treatments, appointments, expenses, agingData, isDateInPeriod])

  // Filtered lists for table view
  const filteredPayments = useMemo(() => {
    return payments
      .filter((p) => isDateInPeriod(p.payment_date))
      .filter((p) => {
        if (!tableSearch.trim()) return true
        const pat = patientMap.get(p.patient_id)
        const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}` : ''
        const fileNo = pat?.file_number || ''
        const query = tableSearch.toLowerCase()
        return (
          patName.toLowerCase().includes(query) ||
          fileNo.toLowerCase().includes(query) ||
          (p.reference || '').toLowerCase().includes(query) ||
          (p.pos_rrn || '').toLowerCase().includes(query) ||
          (p.notes || '').toLowerCase().includes(query) ||
          String(p.amount).includes(query)
        )
      })
      .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())
  }, [payments, isDateInPeriod, tableSearch, patientMap])

  const filteredPatients = useMemo(() => {
    return patients
      .filter((p) => isDateInPeriod(p.created_at))
      .filter((p) => {
        if (!tableSearch.trim()) return true
        const name = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase()
        const fileNo = (p.file_number || '').toLowerCase()
        const phone = p.phone || ''
        const q = tableSearch.toLowerCase()
        return name.includes(q) || fileNo.includes(q) || phone.includes(q)
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [patients, isDateInPeriod, tableSearch])

  const filteredTreatments = useMemo(() => {
    return treatments
      .filter((t) => isDateInPeriod(t.created_at))
      .filter((t) => {
        if (!tableSearch.trim()) return true
        const pat = patientMap.get(t.patient_id)
        const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}` : ''
        const proc = t.procedure_name || ''
        const docName = t.doctor_id ? doctorMap.get(t.doctor_id) || '' : ''
        const q = tableSearch.toLowerCase()
        return (
          patName.toLowerCase().includes(q) ||
          proc.toLowerCase().includes(q) ||
          (t.tooth_number || '').includes(q) ||
          docName.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [treatments, isDateInPeriod, tableSearch, patientMap, doctorMap])

  const filteredAppointments = useMemo(() => {
    return appointments
      .filter((a) => isDateInPeriod(a.date))
      .filter((a) => {
        if (!tableSearch.trim()) return true
        const pat = patientMap.get(a.patient_id)
        const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}` : ''
        const docName = a.doctor_id ? doctorMap.get(a.doctor_id) || '' : ''
        const q = tableSearch.toLowerCase()
        return (
          patName.toLowerCase().includes(q) ||
          (a.date || '').includes(q) ||
          (a.start_time || '').includes(q) ||
          docName.toLowerCase().includes(q)
        )
      })
      .sort(
        (a, b) =>
          new Date(b.date + 'T' + (b.start_time || '00:00')).getTime() -
          new Date(a.date + 'T' + (a.start_time || '00:00')).getTime()
      )
  }, [appointments, isDateInPeriod, tableSearch, patientMap, doctorMap])

  const filteredAging = useMemo(() => {
    if (!tableSearch.trim()) return agingData.rows
    const q = tableSearch.toLowerCase()
    return agingData.rows.filter((r) => {
      const pat = patientMap.get(r.patientId)
      const fileNo = pat?.file_number || ''
      const phone = pat?.phone || ''
      return r.name.toLowerCase().includes(q) || fileNo.toLowerCase().includes(q) || phone.includes(q)
    })
  }, [agingData.rows, tableSearch, patientMap])

  // Quick payment receipt printing
  const handlePrintPaymentReceipt = useCallback(
    (p: Payment) => {
      h.tap()
      chimes.playPop()
      const win = window.open('', '_blank', 'width=450,height=600')
      if (!win) return
      const pat = patientMap.get(p.patient_id)
      const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : 'بیمار آزاد'
      const methodLabels: Record<string, string> = {
        pos: 'کارتخوان (POS)',
        cash: 'نقدی',
        card: 'کارت‌به‌کارت',
        card_to_card: 'کارت‌به‌کارت',
        transfer: 'حواله بانکی',
        cheque: 'چک صیادی',
        cheque_endorsement: 'خرج چک',
        installment: 'اقساط',
        insurance: 'سهم بیمه',
        other: 'سایر',
      }
      const receiptBody = `
      <div style="font-family: Tahoma, 'IRANSans', sans-serif; direction: rtl; padding: 24px; font-size: 13px; line-height: 1.6;">
        <div style="text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="margin: 0; font-size: 16px; color: #0f172a; font-weight: bold;">کلینیک دندانپزشکی مینادنت</h2>
          <p style="margin: 4px 0 0; font-size: 11px; color: #64748b;">رسید دریافت وجه و تسویه‌حساب امور مالی</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px;">
          <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">نام و نشان بیمار:</td><td style="font-weight: bold; text-align: left;">${escapeHtml(patName)}</td></tr>
          ${pat?.file_number ? `<tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">شماره پرونده:</td><td style="text-align: left; font-family: monospace;">#${escapeHtml(pat.file_number)}</td></tr>` : ''}
          <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">مبلغ پرداختی:</td><td style="font-weight: bold; text-align: left; color: #059669; font-size: 14px;">${formatCurrency(p.amount)} تومان</td></tr>
          <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">شیوه تسویه:</td><td style="text-align: left;">${escapeHtml(methodLabels[p.payment_method] || p.payment_method)}</td></tr>
          ${p.pos_rrn ? `<tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">شماره مرجع شاپرک (RRN):</td><td style="text-align: left; font-family: monospace;" dir="ltr">${escapeHtml(p.pos_rrn)}</td></tr>` : ''}
          ${p.reference ? `<tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 6px 0; color: #64748b;">کد ارجاع / شناسه:</td><td style="text-align: left; font-family: monospace;" dir="ltr">${escapeHtml(p.reference)}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #64748b;">تاریخ ثبت تراکنش:</td><td style="text-align: left;">${escapeHtml(toJalaliStringPretty(p.payment_date))}</td></tr>
        </table>
        <div style="text-align: center; border-top: 2px dashed #cbd5e1; padding-top: 12px; font-size: 11px; color: #94a3b8;">
          تاییدیه واحد حسابداری و پذیرش — کلینیک مینادنت
        </div>
      </div>
    `
      win.document.write(
        buildPrintDocument({
          title: `رسید پرداخت — ${patName}`,
          styles: 'body { margin: 0; background: #fff; } @media print { @page { size: 80mm auto; margin: 0; } }',
          bodyHtml: receiptBody,
        })
      )
      win.document.close()
      chimes.playSuccess()
    },
    [patientMap]
  )

  // ===========================================================================
  // CSV Export
  // ===========================================================================

  const exportToCSV = useCallback(
    (data: Record<string, any>[], filename: string, headers: { key: string; label: string }[]) => {
      h.confirm()
      try {
        const csvRows: string[] = []
        csvRows.push(headers.map((h) => h.label).join(','))
        for (const row of data) {
          const values = headers.map((h) => {
            const val = row[h.key] ?? ''
            const str = String(val).replace(/"/g, '""')
            return `"${str}"`
          })
          csvRows.push(values.join(','))
        }
        const csv = '\uFEFF' + csvRows.join('\n') // BOM for Excel UTF-8
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${filename}-${clinicLocalDate()}.csv`
        a.click()
        URL.revokeObjectURL(url)
        chimes.playSuccess()
        showToast('success', 'فایل CSV دانلود شد')
      } catch {
        chimes.playWarning()
        showToast('error', 'خطا در ایجاد فایل')
      }
    },
    []
  )

  const handleExportRevenue = () => {
    exportToCSV(revenue12MonthData, 'گزارش-درآمد', [
      { key: 'label', label: 'ماه' },
      { key: 'revenue', label: 'درآمد' },
      { key: 'expenses', label: 'هزینه' },
    ])
  }

  const handleExportPatients = () => {
    const data = patients.map((p) => ({
      name: `${p.first_name || ''} ${p.last_name || ''}`.trim(),
      phone: p.phone || '',
      status: p.is_active ? 'فعال' : 'غیرفعال',
      created: toJalaliString(p.created_at),
    }))
    exportToCSV(data, 'لیست-بیماران', [
      { key: 'name', label: 'نام' },
      { key: 'phone', label: 'تلفن' },
      { key: 'status', label: 'وضعیت' },
      { key: 'created', label: 'تاریخ ثبت' },
    ])
  }

  const handleExportAppointments = () => {
    const data = appointments.map((a) => ({
      date: a.date,
      time: a.start_time || '',
      status: appointmentStatusLabels[a.status] || a.status,
      type: appointmentTypeLabels[a.type || 'other'] || a.type,
    }))
    exportToCSV(data, 'گزارش-نوبت‌ها', [
      { key: 'date', label: 'تاریخ' },
      { key: 'time', label: 'ساعت' },
      { key: 'status', label: 'وضعیت' },
      { key: 'type', label: 'نوع' },
    ])
  }

  // ── Official Executive Print Report ─────────────────────────────
  const handlePrintOfficialReport = useCallback(() => {
    h.tap()
    chimes.playPop()
    const win = window.open('', '_blank', 'width=900,height=1000')
    if (!win) return

    const todayStr = clinicLocalDate()
    const nowTime = new Date().toTimeString().slice(0, 5)

    const reportStyles = `
      * { box-sizing: border-box; }
      body {
        font-family: Tahoma, 'IRANSans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        direction: rtl;
        margin: 0;
        padding: 24px;
        background: #fff;
        color: #1e293b;
        font-size: 13px;
        line-height: 1.6;
      }
      .report-header {
        border-bottom: 2px solid #0284c7;
        padding-bottom: 16px;
        margin-bottom: 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .clinic-brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .clinic-logo {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: linear-gradient(135deg, #0284c7, #0369a1);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        font-weight: bold;
      }
      .clinic-title {
        font-size: 17px;
        font-weight: 800;
        color: #0f172a;
        margin: 0 0 4px 0;
      }
      .clinic-sub {
        font-size: 11px;
        color: #64748b;
        margin: 0;
      }
      .meta-box {
        text-align: left;
        font-size: 11px;
        color: #475569;
        background: #f8fafc;
        padding: 8px 14px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        line-height: 1.8;
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
        margin-bottom: 20px;
      }
      .kpi-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 10px 12px;
      }
      .kpi-title {
        font-size: 11px;
        color: #64748b;
        margin-bottom: 4px;
        font-weight: 600;
      }
      .kpi-val {
        font-size: 14px;
        font-weight: 800;
        color: #0f172a;
      }
      .kpi-card.green { border-top: 3px solid #10b981; }
      .kpi-card.blue { border-top: 3px solid #0284c7; }
      .kpi-card.purple { border-top: 3px solid #8b5cf6; }
      .kpi-card.rose { border-top: 3px solid #f43f5e; }

      .section-box {
        margin-bottom: 18px;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        overflow: hidden;
      }
      .section-header {
        background: #f1f5f9;
        padding: 8px 14px;
        font-size: 12px;
        font-weight: 700;
        color: #334155;
        border-bottom: 1px solid #e2e8f0;
        display: flex;
        justify-content: space-between;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
      }
      th {
        background: #f8fafc;
        color: #475569;
        padding: 8px 10px;
        text-align: right;
        font-weight: 600;
        border-bottom: 1px solid #e2e8f0;
      }
      td {
        padding: 7px 10px;
        border-bottom: 1px solid #f1f5f9;
        color: #1e293b;
      }
      tr:last-child td { border-bottom: none; }
      .sign-section {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 30px;
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px dashed #cbd5e1;
      }
      .sign-box {
        text-align: center;
        padding: 12px;
        background: #f8fafc;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
      }
      .sign-title { font-weight: bold; margin-bottom: 35px; color: #334155; font-size: 11px; }
      .sign-line { border-top: 1px dotted #94a3b8; width: 65%; margin: 0 auto 4px; }
      @media print {
        body { padding: 0; }
        @page { size: A4 portrait; margin: 12mm; }
      }
    `

    const reportHtml = `
      <div class="report-header">
        <div class="clinic-brand">
          <div class="clinic-logo">M</div>
          <div>
            <h1 class="clinic-title">کلینیک تخصصی دندانپزشکی مینادنت</h1>
            <p class="clinic-sub">کارنامه رسمی عملکرد و تحلیل مدیریتی کلینیک (Executive Management Report)</p>
          </div>
        </div>
        <div class="meta-box">
          <div><strong>تاریخ صدور:</strong> ${toJalaliStringPretty(todayStr)}</div>
          <div><strong>زمان صدور:</strong> ${toPersianDigits(formatTime(nowTime))}</div>
          <div><strong>نوع گزارش:</strong> کارنامه جامع مالی و بالینی</div>
        </div>
      </div>

      <!-- Financial KPIs -->
      <div class="kpi-grid">
        <div class="kpi-card green">
          <div class="kpi-title">درآمد وصول‌شده کل</div>
          <div class="kpi-val">${toPersianDigits(formatCurrency(revenueStats.totalRevenue))} ت</div>
        </div>
        <div class="kpi-card rose">
          <div class="kpi-title">مجموع هزینه‌های کلینیک</div>
          <div class="kpi-val">${toPersianDigits(formatCurrency(revenueStats.totalExpenses))} ت</div>
        </div>
        <div class="kpi-card blue">
          <div class="kpi-title">سود خالص عملیاتی</div>
          <div class="kpi-val">${toPersianDigits(formatCurrency(revenueStats.profit))} ت</div>
        </div>
        <div class="kpi-card purple">
          <div class="kpi-title">مانده مطالبات معوق بیماران</div>
          <div class="kpi-val">${toPersianDigits(formatCurrency(agingData.grandTotal))} ت</div>
        </div>
      </div>

      <!-- Operational KPIs -->
      <div class="kpi-grid">
        <div class="kpi-card blue">
          <div class="kpi-title">کل نوبت‌های ثبت‌شده</div>
          <div class="kpi-val">${toPersianDigits(appointmentStats.total)} نوبت</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-title">نوبت‌های موفق انجام‌شده</div>
          <div class="kpi-val">${toPersianDigits(appointmentStats.completed)} نوبت</div>
        </div>
        <div class="kpi-card rose">
          <div class="kpi-title">کنسلی و عدم حضور</div>
          <div class="kpi-val">${toPersianDigits(appointmentStats.cancelled + appointmentStats.noShow)} نوبت</div>
        </div>
        <div class="kpi-card purple">
          <div class="kpi-title">نرخ حضور و بهره‌وری</div>
          <div class="kpi-val">${toPersianDigits(appointmentStats.completionRate.toFixed(1))}٪</div>
        </div>
      </div>

      <!-- Treatment Distribution Table -->
      <div class="section-box">
        <div class="section-header">
          <span>توزیع خدمات بالینی و درمان‌های انجام‌شده</span>
          <span>مجموع رویه‌ها: ${toPersianDigits(treatmentStats.total)} مورد</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>دسته خدمت دندانپزشکی</th>
              <th>تعداد پرونده / انجام‌شده</th>
              <th>سهم درصدی از کل</th>
            </tr>
          </thead>
          <tbody>
            ${treatmentDistributionData
              .map((td) => {
                const pct = treatmentStats.total > 0 ? ((td.value / treatmentStats.total) * 100).toFixed(1) : '0'
                return `
                <tr>
                  <td><strong>${td.name}</strong></td>
                  <td>${toPersianDigits(td.value)} مورد</td>
                  <td>${toPersianDigits(pct)}٪</td>
                </tr>
              `
              })
              .join('')}
          </tbody>
        </table>
      </div>

      <!-- Outstanding Debt Aging -->
      <div class="section-box">
        <div class="section-header">
          <span>تحلیل سن مطالبات معوق (Aging Debt Analysis)</span>
          <span>مجموع بدهی: ${toPersianDigits(formatCurrency(agingData.grandTotal))} تومان</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>بازه سن بدهی</th>
              <th>تعداد بیماران</th>
              <th>مبلغ مطالبات معوق (تومان)</th>
              <th>وضعیت ریسک</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>۰ تا ۳۰ روز (جاری)</td>
              <td>${toPersianDigits(agingData.rows.filter((r) => r.bucket === '0-30').length)} بیمار</td>
              <td>${toPersianDigits(formatCurrency(agingData.totals['0-30']))}</td>
              <td style="color: #10b981;">طبیعی / در جریان</td>
            </tr>
            <tr>
              <td>۳۱ تا ۶۰ روز</td>
              <td>${toPersianDigits(agingData.rows.filter((r) => r.bucket === '31-60').length)} بیمار</td>
              <td>${toPersianDigits(formatCurrency(agingData.totals['31-60']))}</td>
              <td style="color: #f59e0b;">پیگیری ملایم</td>
            </tr>
            <tr>
              <td>۶۱ تا ۹۰ روز</td>
              <td>${toPersianDigits(agingData.rows.filter((r) => r.bucket === '61-90').length)} بیمار</td>
              <td>${toPersianDigits(formatCurrency(agingData.totals['61-90']))}</td>
              <td style="color: #f97316;">هشدار و اخطار مالی</td>
            </tr>
            <tr>
              <td>بیش از ۹۰ روز (معوقه سوخت‌شده)</td>
              <td>${toPersianDigits(agingData.rows.filter((r) => r.bucket === '90+').length)} بیمار</td>
              <td>${toPersianDigits(formatCurrency(agingData.totals['90+']))}</td>
              <td style="color: #ef4444; font-weight: bold;">ریسک بالا / انسداد نوبت</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Signatures -->
      <div class="sign-section">
        <div class="sign-box">
          <div class="sign-title">مسئول فنی و امور بالینی کلینیک</div>
          <div class="sign-line"></div>
          <div style="font-size: 11px; color: #64748b;">مهر، تاریخ و امضا</div>
        </div>
        <div class="sign-box">
          <div class="sign-title">مدیریت اداری و امور مالی کلینیک</div>
          <div class="sign-line"></div>
          <div style="font-size: 11px; color: #64748b;">مهر، تاریخ و امضا</div>
        </div>
      </div>
    `

    win.document.write(
      buildPrintDocument({
        title: `کارنامه عملکرد کلینیک مینادنت - ${toJalaliString(todayStr)}`,
        styles: reportStyles,
        bodyHtml: reportHtml,
      })
    )
    win.document.close()
    chimes.playSuccess()
  }, [revenueStats, agingData, appointmentStats, treatmentDistributionData, treatmentStats])

  // ===========================================================================
  // Table View Renderers
  // ===========================================================================

  const renderRevenueTable = () => {
    const totalFiltered = filteredPayments.reduce((s, p) => s + (p.amount || 0), 0)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            مجموع دریافتی دوره انتخابی:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">
              {formatCurrency(totalFiltered)} تومان
            </strong>
          </span>
          <span>
            تعداد تراکنش‌ها:{' '}
            <strong className="text-slate-700 dark:text-slate-200">{toPersianDigits(filteredPayments.length)}</strong>
          </span>
        </div>
        {filteredPayments.length === 0 ? (
          <EmptyState
            icon={<DollarSign size={56} />}
            title="تراکنشی یافت نشد"
            description="هیچ پرداختی مطابق با فیلترها و جستجوی جاری پیدا نشد."
          />
        ) : (
          <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-3">بیمار و پرونده</th>
                  <th className="py-3 px-3">مبلغ پرداختی</th>
                  <th className="py-3 px-3">شیوه پرداخت</th>
                  <th className="py-3 px-3">مرجع / پیگیری شاپرک</th>
                  <th className="py-3 px-3">تاریخ و ساعت</th>
                  <th className="py-3 px-3">وضعیت</th>
                  <th className="py-3 px-3 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPayments.map((p) => {
                  const pat = patientMap.get(p.patient_id)
                  const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : 'بیمار آزاد'
                  const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ب' : 'م'
                  const theme = tileThemes[getHashColor(p.patient_id || p.id)]
                  const methodLabels: Record<string, { label: string; color: string }> = {
                    pos: { label: 'کارتخوان', color: 'primary' },
                    cash: { label: 'نقدی', color: 'success' },
                    card: { label: 'کارت‌به‌کارت', color: 'accent' },
                    cheque: { label: 'چک صیادی', color: 'warning' },
                    installment: { label: 'اقساط', color: 'secondary' },
                    insurance: { label: 'سهم بیمه', color: 'primary' },
                    other: { label: 'سایر', color: 'slate' },
                  }
                  const method = methodLabels[p.payment_method] || { label: p.payment_method || 'سایر', color: 'slate' }
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              if (p.patient_id) navigate(`/patients/${p.patient_id}`)
                            }}
                            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br ${theme.bg} ${theme.border} text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform press-scale`}
                            title="مشاهده پرونده بیمار"
                          >
                            {initials}
                          </button>
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                if (p.patient_id) navigate(`/patients/${p.patient_id}`)
                              }}
                              className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block text-right"
                            >
                              {patName}
                            </button>
                            {pat?.file_number && (
                              <span
                                className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mt-0.5"
                                dir="ltr"
                              >
                                #{toPersianDigits(pat.file_number)}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(p.amount)} <span className="text-2xs font-normal text-slate-400">ت</span>
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <Badge color={method.color}>{method.label}</Badge>
                      </td>
                      <td className="py-3 px-3">
                        {p.pos_rrn ? (
                          <div
                            className="text-2xs font-mono font-bold text-emerald-700 dark:text-emerald-300"
                            dir="ltr"
                          >
                            RRN: {toPersianDigits(p.pos_rrn)}
                          </div>
                        ) : p.reference ? (
                          <div className="text-2xs font-mono text-slate-500" dir="ltr">
                            {p.reference}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-2xs">---</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {toJalaliStringPretty(p.payment_date)}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          color={p.status === 'completed' ? 'success' : p.status === 'refunded' ? 'error' : 'warning'}
                        >
                          {p.status === 'completed' ? 'پرداخت شده' : p.status === 'refunded' ? 'مسترد شده' : 'معلق'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handlePrintPaymentReceipt(p)}
                          className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors press-scale touch-manipulation"
                          title="چاپ رسید رسمی پرداخت"
                        >
                          <Printer size={15} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  const renderCashflowTable = () => (
    <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
            <th className="py-3 px-3">دوره / ماه شمسی</th>
            <th className="py-3 px-3">ورودی نقدینگی (درآمد)</th>
            <th className="py-3 px-3">خروجی نقدینگی (هزینه‌ها)</th>
            <th className="py-3 px-3">تراز خالص نقدینگی</th>
            <th className="py-3 px-3">وضعیت تراز</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {revenue12MonthData.map((d, i) => {
            const net = d.revenue - d.expenses
            const isPositive = net >= 0
            return (
              <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">{d.label}</td>
                <td className="py-3 px-3 font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(d.revenue)} تومان
                </td>
                <td className="py-3 px-3 font-semibold text-rose-600 dark:text-rose-400">
                  {formatCurrency(d.expenses)} تومان
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`text-sm font-extrabold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}
                  >
                    {isPositive ? '+' : ''}
                    {formatCurrency(net)} تومان
                  </span>
                </td>
                <td className="py-3 px-3">
                  <Badge color={isPositive ? 'success' : 'error'}>{isPositive ? 'مازاد مثبت' : 'کسری / منفی'}</Badge>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const renderAgingTable = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          مجموع کل بدهی‌های معوق:{' '}
          <strong className="text-rose-600 dark:text-rose-400 font-extrabold text-sm">
            {formatCurrency(agingData.grandTotal)} تومان
          </strong>
        </span>
        <span>
          تعداد بیماران بدهکار:{' '}
          <strong className="text-slate-700 dark:text-slate-200">{toPersianDigits(filteredAging.length)}</strong>
        </span>
      </div>
      {filteredAging.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle size={56} />}
          title="بدهی معوقی نیست"
          description="همه‌ی بیماران تسویه‌حساب دارند یا موردی یافت نشد."
        />
      ) : (
        <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                <th className="py-3 px-3">بیمار و پرونده</th>
                <th className="py-3 px-3">شماره تماس</th>
                <th className="py-3 px-3">تعداد روز معوق</th>
                <th className="py-3 px-3">رده سنی بدهی</th>
                <th className="py-3 px-3">مبلغ بدهی معوق</th>
                <th className="py-3 px-3">نوار بدهی</th>
                <th className="py-3 px-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAging.map((r) => {
                const pat = patientMap.get(r.patientId)
                const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ب' : 'م'
                const theme = tileThemes[getHashColor(r.patientId)]
                return (
                  <tr key={r.patientId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            navigate(`/patients/${r.patientId}`)
                          }}
                          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br ${theme.bg} ${theme.border} text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform press-scale`}
                          title="مشاهده پرونده بیمار"
                        >
                          {initials}
                        </button>
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${r.patientId}`)
                            }}
                            className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block text-right"
                          >
                            {r.name}
                          </button>
                          {pat?.file_number && (
                            <span
                              className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mt-0.5"
                              dir="ltr"
                            >
                              #{toPersianDigits(pat.file_number)}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {pat?.phone ? (
                        <a
                          href={`tel:${pat.phone}`}
                          onClick={() => h.tap()}
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-teal-600 font-mono text-2xs"
                          dir="ltr"
                        >
                          <Phone size={12} className="text-teal-600" />
                          {toPersianDigits(pat.phone)}
                        </a>
                      ) : (
                        <span className="text-slate-400 text-2xs">---</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300">
                      {toPersianDigits(r.days)} روز
                    </td>
                    <td className="py-3 px-3">
                      <Badge color={r.bucket === '90+' ? 'error' : r.bucket === '61-90' ? 'warning' : 'slate'}>
                        {r.bucket === '0-30'
                          ? '۰ تا ۳۰ روز'
                          : r.bucket === '31-60'
                            ? '۳۱ تا ۶۰ روز'
                            : r.bucket === '61-90'
                              ? '۶۱ تا ۹۰ روز'
                              : 'بیش از ۹۰ روز (بحرانی)'}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                        {formatCurrency(r.balance)} <span className="text-2xs font-normal text-slate-400">ت</span>
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <PatientDebtBar
                        patientId={r.patientId}
                        balance={{ balance: r.balance, paid: 0, totalCost: 0 }}
                        variant="compact"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${r.patientId}`, { state: { initialTab: 'payments' } })
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 dark:text-teal-300 text-2xs font-bold transition-colors press-scale"
                      >
                        پرونده مالی
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )

  const renderPatientsTable = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          تعداد بیماران دوره:{' '}
          <strong className="text-teal-600 dark:text-teal-400 font-extrabold text-sm">
            {toPersianDigits(filteredPatients.length)} نفر
          </strong>
        </span>
        <span>
          بیماران جدید این ماه:{' '}
          <strong className="text-slate-700 dark:text-slate-200">{toPersianDigits(patientStats.thisMonth)}</strong>
        </span>
      </div>
      {filteredPatients.length === 0 ? (
        <EmptyState
          icon={<Users size={56} />}
          title="بیماری یافت نشد"
          description="هیچ پرونده‌ای منطبق با فیلتر جاری یافت نشد."
        />
      ) : (
        <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                <th className="py-3 px-3">شماره پرونده و بیمار</th>
                <th className="py-3 px-3">شماره تماس</th>
                <th className="py-3 px-3">تاریخ ثبت پرونده</th>
                <th className="py-3 px-3">بیمه</th>
                <th className="py-3 px-3">وضعیت پرونده</th>
                <th className="py-3 px-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPatients.map((p) => {
                const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'بدون نام'
                const initials = ((p.first_name?.[0] || '') + (p.last_name?.[0] || '')).trim() || 'ب'
                const theme = tileThemes[getHashColor(p.id)]
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            navigate(`/patients/${p.id}`)
                          }}
                          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br ${theme.bg} ${theme.border} text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform press-scale`}
                          title="مشاهده پرونده بیمار"
                        >
                          {initials}
                        </button>
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${p.id}`)
                            }}
                            className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block text-right"
                          >
                            {fullName}
                          </button>
                          {p.file_number && (
                            <span
                              className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mt-0.5"
                              dir="ltr"
                            >
                              #{toPersianDigits(p.file_number)}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {p.phone ? (
                        <a
                          href={`tel:${p.phone}`}
                          onClick={() => h.tap()}
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-teal-600 font-mono text-2xs"
                          dir="ltr"
                        >
                          <Phone size={12} className="text-teal-600" />
                          {toPersianDigits(p.phone)}
                        </a>
                      ) : (
                        <span className="text-slate-400 text-2xs">---</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{toJalaliString(p.created_at)}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{p.insurance_info || 'آزاد'}</td>
                    <td className="py-3 px-3">
                      <Badge color={p.is_active ? 'success' : 'slate'}>{p.is_active ? 'فعال' : 'راکد'}</Badge>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${p.id}`)
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 dark:text-teal-300 text-2xs font-bold transition-colors press-scale"
                      >
                        ورود به پرونده
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )

  const renderTreatmentsTable = () => {
    const totalVal = filteredTreatments
      .filter((t) => t.status !== 'cancelled')
      .reduce((s, t) => s + (t.total_price || 0), 0)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            ارزش کل درمان‌های دوره:{' '}
            <strong className="text-teal-600 dark:text-teal-400 font-extrabold text-sm">
              {formatCurrency(totalVal)} تومان
            </strong>
          </span>
          <span>
            تعداد اقدامات:{' '}
            <strong className="text-slate-700 dark:text-slate-200">{toPersianDigits(filteredTreatments.length)}</strong>
          </span>
        </div>
        {filteredTreatments.length === 0 ? (
          <EmptyState
            icon={<Activity size={56} />}
            title="درمانی یافت نشد"
            description="هیچ رویه درمانی با فیلتر جاری ثبت نشده است."
          />
        ) : (
          <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-3">دندان</th>
                  <th className="py-3 px-3">رویه و درمان</th>
                  <th className="py-3 px-3">بیمار</th>
                  <th className="py-3 px-3">دسته تخصصی</th>
                  <th className="py-3 px-3">پزشک معالج</th>
                  <th className="py-3 px-3">مبلغ درمان</th>
                  <th className="py-3 px-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTreatments.map((t) => {
                  const pat = patientMap.get(t.patient_id)
                  const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : 'بیمار نامشخص'
                  const cat = t.procedure_category
                    ? procedureCategoryLabels[t.procedure_category] || t.procedure_category
                    : 'سایر'
                  const docName = t.doctor_id ? doctorMap.get(t.doctor_id) || '---' : '---'
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        {t.tooth_number ? (
                          <span className="font-mono font-bold text-2xs px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/80">
                            {toothCode(t.tooth_number)}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-2xs">کلی</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">
                        {t.procedure_name || 'درمان دندانپزشکی'}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            if (t.patient_id) navigate(`/patients/${t.patient_id}`)
                          }}
                          className="font-medium text-slate-700 dark:text-slate-300 hover:text-teal-600 transition-colors text-right"
                        >
                          {patName}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <Badge color="slate">{cat}</Badge>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{docName}</td>
                      <td className="py-3 px-3">
                        <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                          {formatCurrency(t.total_price || 0)}{' '}
                          <span className="text-2xs font-normal text-slate-400">ت</span>
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          color={t.status === 'completed' ? 'success' : t.status === 'cancelled' ? 'error' : 'primary'}
                        >
                          {t.status === 'completed'
                            ? 'تکمیل شده'
                            : t.status === 'cancelled'
                              ? 'لغو شده'
                              : 'در حال انجام'}
                        </Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  const renderAppointmentsTable = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          تعداد نوبت‌های دوره:{' '}
          <strong className="text-teal-600 dark:text-teal-400 font-extrabold text-sm">
            {toPersianDigits(filteredAppointments.length)}
          </strong>
        </span>
        <span>
          نرخ تکمیل:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {toPersianDigits(Math.round(appointmentStats.completionRate))}٪
          </strong>
        </span>
      </div>
      {filteredAppointments.length === 0 ? (
        <EmptyState
          icon={<Calendar size={56} />}
          title="نوبتی یافت نشد"
          description="هیچ نوبتی در این بازه ثبت نشده است."
        />
      ) : (
        <div className="overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                <th className="py-3 px-3">تاریخ و ساعت نوبت</th>
                <th className="py-3 px-3">بیمار و پرونده</th>
                <th className="py-3 px-3">پزشک معالج</th>
                <th className="py-3 px-3">نوع نوبت</th>
                <th className="py-3 px-3">وضعیت نوبت</th>
                <th className="py-3 px-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAppointments.map((a) => {
                const pat = patientMap.get(a.patient_id)
                const patName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : 'بیمار نامشخص'
                const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ب' : 'م'
                const theme = tileThemes[getHashColor(a.patient_id || a.id)]
                const docName = a.doctor_id ? doctorMap.get(a.doctor_id) || '---' : '---'
                const typeLabel = appointmentTypeLabels[a.type || 'other'] || a.type || 'ویزیت'
                const statusLabel = appointmentStatusLabels[a.status] || a.status
                return (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{toJalaliDisplay(a.date)}</div>
                      <div className="text-2xs text-slate-400 font-mono">{a.start_time || '---'}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            if (a.patient_id) navigate(`/patients/${a.patient_id}`)
                          }}
                          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br ${theme.bg} ${theme.border} text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform press-scale`}
                          title="مشاهده پرونده بیمار"
                        >
                          {initials}
                        </button>
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              if (a.patient_id) navigate(`/patients/${a.patient_id}`)
                            }}
                            className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block text-right"
                          >
                            {patName}
                          </button>
                          {pat?.file_number && (
                            <span
                              className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mt-0.5"
                              dir="ltr"
                            >
                              #{toPersianDigits(pat.file_number)}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{docName}</td>
                    <td className="py-3 px-3">
                      <Badge color="primary">{typeLabel}</Badge>
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        color={
                          a.status === 'completed'
                            ? 'success'
                            : a.status === 'cancelled'
                              ? 'error'
                              : a.status === 'confirmed'
                                ? 'primary'
                                : 'warning'
                        }
                      >
                        {statusLabel}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate('/appointments')
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 dark:text-teal-300 text-2xs font-bold transition-colors press-scale"
                      >
                        مدیریت نوبت
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="skeleton h-12 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="skeleton h-64 rounded-2xl lg:col-span-2" />
          <div className="skeleton h-64 rounded-2xl" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  const tooltipStyle = {
    direction: 'rtl' as const,
    fontSize: 12,
    borderRadius: 12,
    border: 'none',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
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

      {/* Obsidian & Ivory Pro Reports Hero */}
      <div
        data-testid="floot-reports-hero"
        className="glass-card relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg flex items-center justify-center text-white shrink-0">
              <TrendingUp size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold text-slate-800 dark:text-white tracking-tight">
                  گزارشات و آنالیز جامع عملکرد کلینیک
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>تراز دفاتر دوگانه</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                تحلیل یکپارچه مالی، بالینی، بیماران و گردش نقدینگی بر اساس دفاتر مستقل مطب
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
            {/* Dual View Modes Toggler: Charts vs Table */}
            <div className="flex items-center p-1 rounded-2xl bg-white/10 border border-amber-300/25 shrink-0 shadow-xs">
              <button
                type="button"
                onClick={() => handleViewModeChange('charts')}
                aria-label="نمای نمودارها و آمار"
                title="نمای نمودارها و آمار"
                className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'charts'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange('table')}
                aria-label="نمای جدول و جزئیات"
                title="نمای جدول و جزئیات"
                className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              >
                <List size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintOfficialReport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-sm hover:bg-indigo-700 transition-all-smooth press-scale min-h-[44px] cursor-pointer"
              title="چاپ کارنامه رسمی و مدیریت کلینیک در فرمت استاندارد A4"
            >
              <Printer size={15} /> <span>چاپ کارنامه رسمی</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'revenue') handleExportRevenue()
                else if (activeTab === 'patients') handleExportPatients()
                else if (activeTab === 'appointments') handleExportAppointments()
                else if (activeTab === 'cashflow') {
                  const data = revenue12MonthData.map((d) => ({
                    label: d.label,
                    revenue: d.revenue,
                    expenses: d.expenses,
                    profit: d.revenue - d.expenses,
                  }))
                  exportToCSV(data, 'گزارش-جریان-نقدینگی', [
                    { key: 'label', label: 'ماه' },
                    { key: 'revenue', label: 'درآمد (ورودی)' },
                    { key: 'expenses', label: 'هزینه‌ها (خروجی)' },
                    { key: 'profit', label: 'تراز خالص' },
                  ])
                } else if (activeTab === 'aging') {
                  const data = agingData.rows.map((r) => ({
                    name: r.name,
                    balance: r.balance,
                    days: r.days,
                    bucket: r.bucket,
                  }))
                  exportToCSV(data, 'گزارش-سن-بدهی', [
                    { key: 'name', label: 'نام بیمار' },
                    { key: 'balance', label: 'مبلغ بدهی (تومان)' },
                    { key: 'days', label: 'روزهای معوق' },
                    { key: 'bucket', label: 'رده سنی' },
                  ])
                } else if (activeTab === 'treatments') {
                  const data = treatments.map((t) => ({
                    procedure: t.procedure_name || '',
                    category: t.procedure_category
                      ? procedureCategoryLabels[t.procedure_category] || t.procedure_category
                      : 'سایر',
                    status: t.status || '',
                    price: t.total_price || 0,
                    tooth: t.tooth_number ? toothCode(t.tooth_number) : '',
                  }))
                  exportToCSV(data, 'گزارش-درمان‌ها', [
                    { key: 'procedure', label: 'رویه' },
                    { key: 'category', label: 'دسته' },
                    { key: 'status', label: 'وضعیت' },
                    { key: 'price', label: 'قیمت' },
                    { key: 'tooth', label: 'دندان' },
                  ])
                }
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 text-slate-800 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 text-xs font-bold transition-all-smooth press-scale min-h-[44px] border border-slate-200 dark:border-slate-700 cursor-pointer shadow-xs touch-manipulation"
            >
              <Download size={15} /> <span>خروجی CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dentify Pro Tinted Pastel Metric Capsules */}
      <div
        data-testid="reports-quick-stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        <div className="p-3 rounded-2xl bg-indigo-100/90 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-200 border border-indigo-200/60 dark:border-indigo-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
            <span className="sm:hidden">وصولی</span>
            <span className="hidden sm:inline">درآمد وصول‌شده کل</span>
          </span>
          <span className="text-base font-black font-mono">
            {formatCurrency(revenueStats.totalRevenue)} ت
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-rose-100/90 text-rose-950 dark:bg-rose-950/60 dark:text-rose-200 border border-rose-200/60 dark:border-rose-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-rose-900 dark:text-rose-300">
            <span className="sm:hidden">هزینه‌ها</span>
            <span className="hidden sm:inline">هزینه‌های کلینیک</span>
          </span>
          <span className="text-base font-black font-mono">
            {formatCurrency(revenueStats.totalExpenses)} ت
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-100/90 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200 border border-emerald-200/60 dark:border-emerald-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
            <span className="sm:hidden">سود خالص</span>
            <span className="hidden sm:inline">سود خالص عملیاتی</span>
          </span>
          <span className="text-base font-black font-mono">
            {formatCurrency(revenueStats.profit)} ت
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-sky-100/90 text-sky-950 dark:bg-sky-950/60 dark:text-sky-200 border border-sky-200/60 dark:border-sky-800/50 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-sky-900 dark:text-sky-300">
            <span className="sm:hidden">بیماران</span>
            <span className="hidden sm:inline">کل بیماران پذیرش‌شده</span>
          </span>
          <span className="text-base font-black font-mono">
            {toPersianDigits(patientStats.total)} بیمار
          </span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          { key: 'revenue', label: 'درآمد و دریافتی', icon: <DollarSign size={16} /> },
          { key: 'cashflow', label: 'جریان نقدینگی', icon: <TrendingUp size={16} /> },
          { key: 'aging', label: 'سن مطالبات معوق', icon: <AlertTriangle size={16} /> },
          { key: 'patients', label: 'رشد و مراجعین', icon: <Users size={16} /> },
          { key: 'treatments', label: 'اقدامات درمانی', icon: <Activity size={16} /> },
          { key: 'appointments', label: 'تحلیل نوبت‌ها', icon: <Calendar size={16} /> },
        ]}
        active={activeTab}
        onChange={(t) => {
          h.select()
          setActiveTab(t)
        }}
      />

      {/* Quick Filter Periods Rail (Single-line compact 5-col grid on mobile, zero orphaned 2nd row) */}
      <div
        data-testid="floot-reports-pills"
        className="grid grid-cols-5 sm:flex sm:flex-nowrap items-center gap-1 sm:gap-1.5 sm:overflow-x-auto pb-0.5 no-scrollbar touch-pan-x [overscroll-behavior-x:contain] text-xs font-medium"
      >
        {[
          { key: 'all' as const, label: 'همه دوره‌ها', shortLabel: 'همه' },
          { key: 'this_month' as const, label: 'این ماه', shortLabel: 'این ماه' },
          { key: 'last_month' as const, label: 'ماه قبل', shortLabel: 'ماه قبل' },
          { key: 'this_quarter' as const, label: '۳ ماه اخیر', shortLabel: '۳ماهه' },
          { key: 'this_year' as const, label: 'امسال', shortLabel: 'امسال' },
        ].map((period) => {
          const isActive = quickPeriod === period.key
          const count = periodCounts[period.key] || 0
          return (
            <button
              key={period.key}
              type="button"
              aria-label={period.label}
              onClick={() => {
                h.select()
                setQuickPeriod(period.key)
              }}
              className={`min-w-0 sm:shrink-0 px-1 sm:px-3 py-1.5 min-h-[44px] rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs whitespace-nowrap transition-all-smooth press-scale cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm font-black'
                  : 'bg-[#FFFDF9] dark:bg-slate-800 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-700/60'
              }`}
            >
              <span className="sm:hidden truncate">{period.shortLabel}</span>
              <span className="hidden sm:inline">{period.label}</span>
              <span
                className={`hidden sm:inline-block text-2xs px-1.5 py-0.5 rounded-full font-bold ${
                  isActive
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                {toPersianDigits(count)}
              </span>
            </button>
          )
        })}
      </div>

      {/* Section Subheader */}
      <div
        data-testid="floot-reports-section-header"
        className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/60 dark:border-slate-800"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            {activeTab === 'revenue' && 'تحلیل درآمد و دریافتی مطب'}
            {activeTab === 'cashflow' && 'تحلیل جریان نقدینگی ماهانه'}
            {activeTab === 'aging' && 'تحلیل سن مطالبات و بدهی معوق'}
            {activeTab === 'patients' && 'تحلیل مراجعین و رشد بیماران'}
            {activeTab === 'treatments' && 'تحلیل فراوانی و توزیع خدمات درمانی'}
            {activeTab === 'appointments' && 'تحلیل نوبت‌ها و نرخ کنسلی'}
          </h2>
          <span className="px-2 py-0.5 rounded-full text-2xs font-black bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
            {quickPeriod === 'all' && 'تمامی سوابق'}
            {quickPeriod === 'this_month' && 'ماه جاری'}
            {quickPeriod === 'last_month' && 'ماه گذشته'}
            {quickPeriod === 'this_quarter' && '۳ ماه اخیر'}
            {quickPeriod === 'this_year' && 'سال جاری'}
          </span>
        </div>
        <button
          type="button"
          onClick={handlePrintOfficialReport}
          data-testid="reports-quick-print"
          className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1 cursor-pointer press-scale"
        >
          <Printer size={13} strokeWidth={2.5} />
          <span>چاپ کارنامه</span>
        </button>
      </div>

      {/* Table Mode Search Bar */}
      {viewMode === 'table' && (
        <Card className="p-3">
          <div className="relative">
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="جستجو در سوابق، نام بیمار، شماره پرونده، مبالغ، کد پیگیری..."
              className="w-full pr-10 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </Card>
      )}

      {/* Cash Flow Tab */}
      {activeTab === 'cashflow' && (
        <div className="space-y-6">
          {viewMode === 'table' ? (
            renderCashflowTable()
          ) : (
            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
                <TrendingUp size={18} className="text-primary-600" />
                روند نقدینگی ماهانه
              </h2>
              <CashFlowChart payments={payments} expenses={expenses} />
            </Card>
          )}
        </div>
      )}

      {/* Revenue Tab */}
      {activeTab === 'revenue' && (
        <div className="space-y-6">
          <div
            data-testid="reports-dual-ledger-summary"
            className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/70 bg-gradient-to-l from-indigo-50/80 via-white to-teal-50/70 dark:from-indigo-950/30 dark:via-slate-900 dark:to-teal-950/30"
          >
            <div
              data-testid="reports-clinic-ledger-box"
              className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-teal-200/70 dark:border-teal-800/60 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                  ۱. دفتر صندوق، بانک و هزینه‌های عملیاتی مطب
                </span>
                <span className="text-2xs font-bold px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200 whitespace-nowrap shrink-0">
                  دفتر کلینیک
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">ورودی نقد و بانک</div>
                  <div
                    data-testid="reports-cash-bank-total"
                    className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.cashAndBankTotal)} ت
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">واگذاری چک به غیر (غیرنقد)</div>
                  <div
                    data-testid="reports-noncash-endorsement-total"
                    className="text-xs font-extrabold text-amber-700 dark:text-amber-300 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.nonCashEndorsementTotal)} ت
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">هزینه عملیاتی مطب</div>
                  <div
                    data-testid="reports-clinic-operating-expenses"
                    className="text-xs font-extrabold text-rose-700 dark:text-rose-300 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.clinicOperatingExpenses)} ت
                  </div>
                </div>
              </div>
            </div>

            <div
              data-testid="reports-doctor-ledger-box"
              className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-indigo-200/70 dark:border-indigo-800/60 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-indigo-800 dark:text-indigo-300">
                  ۲. دفتر مستقل کارکرد و تسویه پزشکان با مدیر (بدون ارتباط با پرداخت بیمار)
                </span>
                <span className="text-2xs font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 whitespace-nowrap shrink-0">
                  دفتر پزشکان
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">کارکرد قطعی پزشکان</div>
                  <div
                    data-testid="reports-doctor-earned-total"
                    className="text-xs font-extrabold text-slate-800 dark:text-slate-100 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.totalEarnedDoctorShare)} ت
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">تسویه‌شده توسط مدیر</div>
                  <div
                    data-testid="reports-doctor-settled-total"
                    className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.totalSettledToDoctors)} ت
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div className="text-2xs text-slate-500">مانده طلب پزشکان</div>
                  <div
                    data-testid="reports-doctor-unpaid-total"
                    className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 mt-0.5"
                  >
                    {formatCurrency(dualLedgerExecutiveSummary.totalUnpaidDoctorBalance)} ت
                  </div>
                </div>
              </div>
            </div>
          </div>

          {viewMode === 'table' ? (
            renderRevenueTable()
          ) : (
            <>
              <ReorderableStatGrid
                storageKey="reports-revenue"
                items={[
                  {
                    key: 'total',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<TrendingUp size={20} />}
                        label="درآمد کل"
                        value={`${formatCurrency(revenueStats.totalRevenue)} ت`}
                      />
                    ),
                  },
                  {
                    key: 'expenses',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<ArrowDown size={20} />}
                        label="هزینه‌های کل"
                        value={`${formatCurrency(revenueStats.totalExpenses)} ت`}
                      />
                    ),
                  },
                  {
                    key: 'profit',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<DollarSign size={20} />}
                        label="سود خالص"
                        value={`${formatCurrency(revenueStats.profit)} ت`}
                      />
                    ),
                  },
                  {
                    key: 'avg',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<BarChart3 size={20} />}
                        label="میانگین ماهانه"
                        value={`${formatCurrency(Math.round(revenueStats.avgMonthlyRevenue))} ت`}
                      />
                    ),
                  },
                ]}
              />

              <Card className="p-5">
                <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <TrendingUp size={18} className="text-success-600" />
                  درآمد و هزینه‌های ۱۲ ماه اخیر
                </h2>
                {revenue12MonthData.every((d) => d.revenue === 0 && d.expenses === 0) ? (
                  <EmptyState icon={<TrendingUp size={56} />} title="داده‌ای موجود نیست" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={revenue12MonthData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={colorTokens.success[500]} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={colorTokens.success[500]} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={colorTokens.error[500]} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={colorTokens.error[500]} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS_COLOR_STRONG }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                        tickFormatter={(v) => formatNumber(Math.round(v / 1000000))}
                        width={50}
                      />
                      <RTooltip formatter={(v: number) => `${formatCurrency(v)} ت`} contentStyle={tooltipStyle} />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="درآمد"
                        stroke={colorTokens.success[500]}
                        strokeWidth={2}
                        fill="url(#revGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="expenses"
                        name="هزینه"
                        stroke={colorTokens.error[500]}
                        strokeWidth={2}
                        fill="url(#expGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <BarChart3 size={18} className="text-primary-600" />
                  سود ماهانه
                </h2>
                {profitBarData.every((d) => d.profit === 0) ? (
                  <EmptyState icon={<BarChart3 size={56} />} title="داده‌ای موجود نیست" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={profitBarData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS_COLOR_STRONG }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                        tickFormatter={(v) => formatNumber(Math.round(v / 1000000))}
                        width={50}
                      />
                      <RTooltip formatter={(v: number) => `${formatCurrency(v)} ت`} contentStyle={tooltipStyle} />
                      <Bar dataKey="profit" name="سود" radius={[6, 6, 0, 0]}>
                        {profitBarData.map((d, i) => (
                          <Cell key={i} fill={d.profit >= 0 ? colorTokens.success[500] : colorTokens.error[500]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Aging Tab */}
      {activeTab === 'aging' && (
        <div className="space-y-4">
          {viewMode === 'table' ? (
            renderAgingTable()
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {(['0-30', '31-60', '61-90', '90+'] as const).map((bucket) => (
                  <Card key={bucket} className={`p-3.5 ${bucket === '90+' ? 'border-2 border-error-200' : ''}`}>
                    <p className="text-2xs text-slate-400">
                      {bucket === '0-30'
                        ? '۰ تا ۳۰ روز'
                        : bucket === '31-60'
                          ? '۳۱ تا ۶۰ روز'
                          : bucket === '61-90'
                            ? '۶۱ تا ۹۰ روز'
                            : 'بیش از ۹۰ روز'}
                    </p>
                    <p className={`text-base font-extrabold ${bucket === '90+' ? 'text-error-600' : 'text-slate-700'}`}>
                      {formatCurrency(agingData.totals[bucket])} ت
                    </p>
                  </Card>
                ))}
              </div>
              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-slate-700">مجموع بدهی معوق</p>
                  <p className="text-lg font-extrabold text-error-600">{formatCurrency(agingData.grandTotal)} تومان</p>
                </div>
              </Card>
              {agingData.rows.length === 0 ? (
                <EmptyState
                  icon={<AlertTriangle size={56} />}
                  title="بدهی معوقی نیست"
                  description="همه‌ی بیماران تسویه‌حساب دارند"
                />
              ) : (
                <div className="space-y-2">
                  {agingData.rows.map((r, idx) => {
                    const theme = tileThemes[getHashColor(r.patientId)]
                    const staggerDelay = Math.min(idx, 15) * 0.05
                    return (
                      <Card
                        key={r.patientId}
                        className={`p-3.5 relative overflow-hidden transition-all duration-300 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                        style={{ animationDelay: `${staggerDelay}s` }}
                      >
                        <div
                          className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow pointer-events-none ${theme.text}`}
                        />
                        <div
                          className="relative z-10 flex items-center justify-between gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-400 rounded-lg"
                          role="button"
                          tabIndex={0}
                          aria-label={`مشاهده پرونده ${r.name}`}
                          onClick={() => navigate(`/patients/${r.patientId}`)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              navigate(`/patients/${r.patientId}`)
                            }
                          }}
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-800">{r.name}</p>
                            <p className="text-2xs text-slate-400">{toPersianDigits(r.days)} روز از آخرین فعالیت</p>
                          </div>
                          <div className="text-left flex flex-col items-end gap-1">
                            <PatientDebtBar
                              patientId={r.patientId}
                              balance={{ balance: r.balance, paid: 0, totalCost: 0 }}
                              variant="compact"
                            />
                            <Badge color={r.bucket === '90+' ? 'error' : r.bucket === '61-90' ? 'warning' : 'slate'}>
                              {r.bucket === '0-30' ? 'جدید' : r.bucket === '90+' ? 'بحرانی' : 'پیگیری'}
                            </Badge>
                          </div>
                        </div>
                      </Card>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Patients Tab */}
      {activeTab === 'patients' && (
        <div className="space-y-6">
          {viewMode === 'table' ? (
            renderPatientsTable()
          ) : (
            <>
              <ReorderableStatGrid
                storageKey="reports-patients"
                items={[
                  {
                    key: 'total',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<Users size={20} />}
                        label="کل بیماران"
                        value={formatNumber(patientStats.total)}
                      />
                    ),
                  },
                  {
                    key: 'month',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<ArrowUp size={20} />}
                        label="بیماران این ماه"
                        value={formatNumber(patientStats.thisMonth)}
                      />
                    ),
                  },
                  {
                    key: 'lastmonth',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<ArrowDown size={20} />}
                        label="بیماران ماه قبل"
                        value={formatNumber(patientStats.lastMonth)}
                      />
                    ),
                  },
                  {
                    key: 'growth',
                    node: (
                      <ModuleStatCard
                        moduleKey="reports"
                        icon={<TrendingUp size={20} />}
                        label="نرخ رشد"
                        value={`${toPersianDigits(Math.round(patientStats.growth))}٪`}
                      />
                    ),
                  },
                ]}
              />

              <Card className="p-5">
                <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <TrendingUp size={18} className="text-primary-600" />
                  رشد بیماران (۱۲ ماه)
                </h2>
                {patientGrowthData.every((d) => d.total === 0) ? (
                  <EmptyState icon={<Users size={56} />} title="داده‌ای موجود نیست" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={patientGrowthData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS_COLOR_STRONG }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                        tickFormatter={(v) => formatNumber(v)}
                        width={50}
                      />
                      <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="total"
                        name="کل بیماران"
                        stroke="#0ea5e9"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <BarChart3 size={18} className="text-accent-600" />
                  بیماران جدید ماهانه
                </h2>
                {newPatientsBarData.every((d) => d.count === 0) ? (
                  <EmptyState icon={<BarChart3 size={56} />} title="داده‌ای موجود نیست" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={newPatientsBarData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS_COLOR_STRONG }} />
                      <YAxis tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} allowDecimals={false} width={40} />
                      <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                      <Bar dataKey="count" name="بیماران جدید" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Treatments Tab */}
      {activeTab === 'treatments' && (
        <div className="space-y-6">
          {viewMode === 'table' ? (
            renderTreatmentsTable()
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<Activity size={20} />}
                  label="کل درمان‌ها"
                  value={formatNumber(treatmentStats.total)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<Smile size={20} />}
                  label="تکمیل شده"
                  value={formatNumber(treatmentStats.completed)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<BarChart3 size={20} />}
                  label="در حال انجام"
                  value={formatNumber(treatmentStats.inProgress)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<DollarSign size={20} />}
                  label="ارزش کل"
                  value={`${formatCurrency(treatmentStats.totalValue)} ت`}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <PieIcon size={18} className="text-primary-600" />
                    توزیع درمان‌ها
                  </h2>
                  {treatmentDistributionData.length === 0 ? (
                    <EmptyState icon={<PieIcon size={56} />} title="داده‌ای موجود نیست" />
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={treatmentDistributionData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          label={(e: any) => `${e.name}: ${toPersianDigits(e.value)}`}
                        >
                          {treatmentDistributionData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </Card>

                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <BarChart3 size={18} className="text-accent-600" />
                    رویه‌ها بر اساس دسته
                  </h2>
                  {treatmentCategoryBarData.length === 0 ? (
                    <EmptyState icon={<BarChart3 size={56} />} title="داده‌ای موجود نیست" />
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={treatmentCategoryBarData}
                        layout="vertical"
                        margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                      >
                        <XAxis type="number" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                          width={80}
                        />
                        <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                        <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                          {treatmentCategoryBarData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <div className="space-y-6">
          {viewMode === 'table' ? (
            renderAppointmentsTable()
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<Calendar size={20} />}
                  label="کل نوبت‌ها"
                  value={formatNumber(appointmentStats.total)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<Smile size={20} />}
                  label="تکمیل شده"
                  value={formatNumber(appointmentStats.completed)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<ArrowDown size={20} />}
                  label="لغو شده"
                  value={formatNumber(appointmentStats.cancelled)}
                />
                <ModuleStatCard
                  moduleKey="reports"
                  icon={<TrendingUp size={20} />}
                  label="نرخ تکمیل"
                  value={`${toPersianDigits(Math.round(appointmentStats.completionRate))}٪`}
                />
              </div>

              <Card className="p-5">
                <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <BarChart3 size={18} className="text-primary-600" />
                  نوبت‌های هفته جاری
                </h2>
                {weeklyAppointmentData.every((d) => d.count === 0) ? (
                  <EmptyState icon={<Calendar size={56} />} title="داده‌ای موجود نیست" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={weeklyAppointmentData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} />
                      <YAxis tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} allowDecimals={false} width={40} />
                      <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                      <Bar dataKey="count" name="نوبت" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <PieIcon size={18} className="text-accent-600" />
                    نوبت‌ها بر اساس وضعیت
                  </h2>
                  {appointmentStatusPieData.length === 0 ? (
                    <EmptyState icon={<PieIcon size={56} />} title="داده‌ای موجود نیست" />
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={appointmentStatusPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          label={(e: any) => `${e.name}: ${toPersianDigits(e.value)}`}
                        >
                          {appointmentStatusPieData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </Card>

                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <BarChart3 size={18} className="text-warning-600" />
                    نوبت‌ها بر اساس نوع
                  </h2>
                  {appointmentTypeBarData.length === 0 ? (
                    <EmptyState icon={<BarChart3 size={56} />} title="داده‌ای موجود نیست" />
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={appointmentTypeBarData}
                        layout="vertical"
                        margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                      >
                        <XAxis type="number" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                          width={80}
                        />
                        <RTooltip formatter={(v: number) => formatNumber(v)} contentStyle={tooltipStyle} />
                        <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                          {appointmentTypeBarData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
