// Dashboard.tsx — 2026 Bento-Grid Clinical Command Center
// Tracking: MD-REDESIGN-05 / TRK-20261115-T05
// Strictly adheres to docs/CLINIC-RULES.md (Dual Ledger Isolation) & WCAG 2.2 AA
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDoctorTitle } from '../lib/doctorName'
import { clinicLocalDate } from '../lib/clinicDate'
import {
  Plus,
  RefreshCw,
  ArrowUpLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
  Shield,
  CalendarPlus,
  UserPlus,
  Wallet,
  Activity,
  Sparkles,
  FileText,
} from 'lucide-react'
import {
  GlyphPatients,
  GlyphAppointments,
  GlyphBilling,
  GlyphLaboratory,
  GlyphImplants,
  GlyphTreatments,
  GlyphRadiology,
  GlyphReminders,
} from '../components/ModuleGlyphs'
import {
  fetchDashboardStats,
  fetchAppointments,
  fetchPatients,
  fetchPayments,
  fetchTreatments,
  fetchLabOrders,
  fetchImplantCases,
  fetchCheques,
  createPayment,
} from '../lib/api'
import { calcAllPatientBalances, isPaymentCounted } from '../lib/finance'
import { subscribeSync } from '../lib/sync'
import { toJalaliStringPretty, toPersianDigits, formatCurrency } from '../lib/persianDate'
import type {
  AppointmentWithRelations,
  Patient,
  Payment,
  Treatment,
  DashboardStats,
  LabOrder,
  ImplantCase,
  Cheque,
} from '../types'
import { Modal } from '../components/ui'
import { useAuth } from '../lib/auth'
import DoctorDashboard from './DoctorDashboard'
import { h } from '../lib/haptics'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { DentifyProPalmerChartModal } from '../components/DentifyProPalmerChartModal'
import { DentifyProCampaignsModal } from '../components/DentifyProCampaignsModal'
import { DentifyProSmsSettingsModal } from '../components/DentifyProSmsSettingsModal'
import { DentifyProPaymentModal } from '../components/DentifyProPaymentModal'
import { DentifyProPrescriptionModal } from '../components/DentifyProPrescriptionModal'
import { DentifyProImplantProtocolModal } from '../components/DentifyProImplantProtocolModal'
import { DentifyProLabWorkOrderModal } from '../components/DentifyProLabWorkOrderModal'
import { APP_VERSION } from '../lib/appVersion'
import { usePrivacyMode } from '../lib/privacyMask'

export default function Dashboard() {
  const { profile } = useAuth()
  const role = profile?.role || 'owner'

  if (role === 'doctor' && profile?.doctor_id) {
    return <DoctorDashboard doctorId={profile.doctor_id} doctorName={profile.full_name || 'پزشک'} />
  }

  return <AdminDashboard role={role} />
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  scheduled: { label: 'زمان‌بندی‌شده', cls: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25' },
  confirmed: { label: 'تأییدشده', cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  in_progress: { label: 'در حال ویزیت', cls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' },
  completed: { label: 'تکمیل‌شده', cls: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25' },
  cancelled: { label: 'لغوشده', cls: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25' },
  no_show: { label: 'عدم حضور', cls: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
}

function AdminDashboard({ role }: { role: string }) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { privacyMode } = usePrivacyMode()

  const [securityModalOpen, setSecurityModalOpen] = useState(false)
  const [palmerChartOpen, setPalmerChartOpen] = useState(false)
  const [campaignsOpen, setCampaignsOpen] = useState(false)
  const [smsSettingsOpen, setSmsSettingsOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false)
  const [implantProtocolOpen, setImplantProtocolOpen] = useState(false)
  const [labWorkOrderOpen, setLabWorkOrderOpen] = useState(false)

  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [_totalOutstanding, setTotalOutstanding] = useState(0)
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async (isRefresh = false, silent = false) => {
    if (isRefresh && !silent) setRefreshing(true)
    try {
      const [statsData, apptsData, patientsData, pays, trts, implCases, labsData, chequesData] =
        await Promise.all([
          fetchDashboardStats(),
          fetchAppointments(),
          fetchPatients(),
          fetchPayments(),
          fetchTreatments(),
          fetchImplantCases(),
          fetchLabOrders(),
          fetchCheques(),
        ])
      const { totalOutstanding } = calcAllPatientBalances(pays, trts, implCases)
      setTotalOutstanding(totalOutstanding)
      setStats(statsData)
      setAppointments(apptsData)
      setPatients(patientsData)
      setPayments(pays)
      setTreatments(trts)
      setImplantCases(implCases)
      setLabOrders(labsData)
      setCheques(chequesData)
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Auto-refresh Dashboard silently after background cloud sync finishes (MOD-FIX-021)
  useEffect(() => {
    let last = ''
    return subscribeSync((status) => {
      if (last === 'syncing' && status !== 'syncing') {
        loadData(true, true)
      }
      last = status
    })
  }, [loadData])

  const handleRefresh = useCallback(async () => {
    h.tap()
    await loadData(true)
  }, [loadData])

  const ptr = usePullToRefresh(handleRefresh)
  const todayStr = useMemo(() => clinicLocalDate(), [])

  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => ((a as any).appointment_date || a.date) === todayStr)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    [appointments, todayStr]
  )

  const todayRevenue = useMemo(() => {
    return payments
      .filter((p) => (p.payment_date || '').slice(0, 10) === todayStr && isPaymentCounted(p))
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  }, [payments, todayStr])

  const pendingLabsCount = useMemo(
    () => labOrders.filter((l) => l.status !== 'delivered' && l.status !== 'received' && l.status !== 'cancelled').length,
    [labOrders]
  )

  const openLabPatientIds = useMemo(() => {
    const ids = new Set<string>()
    for (const l of labOrders) {
      if (l.patient_id && l.status !== 'delivered' && l.status !== 'received' && l.status !== 'cancelled') {
        ids.add(l.patient_id)
      }
    }
    return ids
  }, [labOrders])

  const tomorrowStr = useMemo(
    () => clinicLocalDate(new Date(Date.now() + 86400000)),
    []
  )

  const tomorrowLabConflictCount = useMemo(
    () =>
      appointments.filter(
        (a) =>
          ((a as any).appointment_date || a.date) === tomorrowStr &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show' &&
          a.patient_id &&
          openLabPatientIds.has(a.patient_id)
      ).length,
    [appointments, tomorrowStr, openLabPatientIds]
  )

  const unscheduledPlannedCount = useMemo(() => {
    const upcomingPatientIds = new Set(
      appointments
        .filter((a) => ((a as any).appointment_date || a.date || '') >= todayStr && a.status !== 'cancelled')
        .map((a) => a.patient_id)
        .filter(Boolean)
    )
    return treatments.filter(
      (t) => t.status === 'planned' && t.patient_id && !upcomingPatientIds.has(t.patient_id)
    ).length
  }, [treatments, appointments, todayStr])

  const activeImplantsCount = useMemo(
    () => implantCases.filter((c) => c.stage !== 'completed' && c.success_status !== 'failed').length,
    [implantCases]
  )

  const dueChequesCount = useMemo(
    () =>
      cheques.filter(
        (c) => (c.purpose || 'payment') !== 'guarantee' && (c.status === 'pending' || c.status === 'bounced'),
      ).length,
    [cheques]
  )

  const roleTitle = useMemo(() => {
    if (role === 'receptionist') return 'میز پذیرش کلینیک'
    if (role === 'accountant') return 'میز مالی و حسابداری'
    if (role === 'assistant') return 'میز دستیار بالینی'
    return 'مرکز فرماندهی کلینیک'
  }, [role])

  const moduleShortcuts = useMemo(
    () => [
      { key: 'appts', label: 'نوبت‌دهی', sub: 'تقویم و یونیت‌ها', path: '/appointments', color: '#d97706', icon: GlyphAppointments },
      { key: 'patients', label: 'پرونده بیماران', sub: 'پذیرش و سوابق', path: '/patients', color: '#4f46e5', icon: GlyphPatients },
      { key: 'treatments', label: 'درمان و چارت', sub: 'FDI و طرح درمان', path: '/treatments', color: '#e11d48', icon: GlyphTreatments },
      { key: 'billing', label: 'صندوق و اقساط', sub: 'دفتر مطب و چک‌ها', path: '/billing', color: '#059669', icon: GlyphBilling },
      { key: 'lab', label: 'لابراتوار', sub: 'پروتز و سفارشات', path: '/laboratory', color: '#0891b2', icon: GlyphLaboratory },
      { key: 'implants', label: 'ایمپلنت', sub: 'فیکسچر و پروتز', path: '/implants', color: '#2563eb', icon: GlyphImplants },
      { key: 'radiology', label: 'رادیولوژی', sub: 'OPG و تصویربرداری', path: '/radiology', color: '#0284c7', icon: GlyphRadiology },
      { key: 'reminders', label: 'یادآوری‌ها', sub: 'فراخوان و پیگیری', path: '/reminders', color: '#0d9488', icon: GlyphReminders },
    ],
    []
  )

  const [queueFilter, setQueueFilter] = useState<'all' | 'pending' | 'done'>('all')

  const filteredTodayAppointments = useMemo(() => {
    if (queueFilter === 'pending') {
      return todayAppointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress')
    }
    if (queueFilter === 'done') {
      return todayAppointments.filter((a) => a.status === 'completed')
    }
    return todayAppointments
  }, [todayAppointments, queueFilter])

  const completedTodayCount = useMemo(
    () => todayAppointments.filter((a) => a.status === 'completed').length,
    [todayAppointments]
  )
  const completionPct = todayAppointments.length > 0
    ? Math.round((completedTodayCount / todayAppointments.length) * 100)
    : 0

  return (
    <div
      ref={ptr.containerRef}
      className="lg:flex-1 lg:min-h-0 lg:overflow-hidden px-1 sm:px-1.5 py-1.5 lg:py-2 flex flex-col gap-2.5 lg:gap-3"
      onTouchStart={ptr.handlers.onTouchStart}
      onTouchMove={ptr.handlers.onTouchMove}
      onTouchEnd={ptr.handlers.onTouchEnd}
    >
      {/* ── 1. Luminous Liquid Flagship Command Center ──────────────────── */}
      <section className="obsidian-hero-banner relative overflow-hidden px-4 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="pointer-events-none absolute -left-16 -top-16 w-52 h-52 rounded-full bg-amber-400/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-12 -bottom-16 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400/20 to-emerald-500/20 text-amber-200 border border-amber-300/30 items-center justify-center shrink-0 shadow-inner">
            <Activity size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                سیستم آنلاین · آماده خدمت
              </span>
              <span className="text-2xs font-semibold text-stone-300/85">
                {toJalaliStringPretty(todayStr)}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-black text-white tracking-tight truncate mt-1">
              {profile?.full_name ? `سلام، ${profile.full_name} — ${roleTitle}` : roleTitle}
            </h1>
          </div>
        </div>

        <div className="relative flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0 max-w-full">
          <button
            type="button"
            onClick={() => {
              h.select()
              navigate('/appointments')
            }}
            className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-2 rounded-xl bg-white text-teal-800 hover:bg-teal-50 text-2xs sm:text-xs font-black shadow-sm transition-all active:scale-95 cursor-pointer min-h-[44px] touch-manipulation shrink-0 whitespace-nowrap"
          >
            <CalendarPlus size={13} />
            <span>نوبت جدید</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              navigate('/patients')
            }}
            className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-2 rounded-xl bg-emerald-300 hover:bg-emerald-200 text-slate-950 text-2xs sm:text-xs font-black shadow-sm transition-all active:scale-95 cursor-pointer min-h-[44px] touch-manipulation shrink-0 whitespace-nowrap"
          >
            <UserPlus size={13} />
            <span>پذیرش بیمار</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.tap()
              setPalmerChartOpen(true)
            }}
            aria-label="چارت پالمر"
            className="inline-flex items-center justify-center gap-1.5 w-11 sm:w-auto sm:px-3 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition-all active:scale-95 cursor-pointer touch-manipulation shrink-0"
          >
            <Activity size={15} className="text-amber-200" />
            <span className="hidden sm:inline">چارت پالمر</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.tap()
              setPaymentModalOpen(true)
            }}
            aria-label="پرداخت سریع"
            className="inline-flex items-center justify-center gap-1.5 w-11 md:w-auto md:px-3 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition-all active:scale-95 cursor-pointer touch-manipulation shrink-0"
          >
            <Wallet size={15} className="text-emerald-200" />
            <span className="hidden md:inline">پرداخت سریع</span>
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="بروزرسانی داشبورد"
            className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-all active:scale-95 cursor-pointer touch-manipulation shrink-0"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </section>

      {/* ── 2. Precision Bento KPI Strip (Compact 4-Col) ──────────── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/appointments')
          }}
          className="clinical-bento-card p-3 text-right cursor-pointer group flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <GlyphAppointments size={17} />
              </div>
              <p className="text-2xs font-bold text-slate-500 dark:text-slate-400 truncate">نوبت‌های امروز</p>
            </div>
            <ArrowUpLeft size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {loading ? '...' : toPersianDigits(todayAppointments.length)}
            </p>
            <span className="text-2xs font-bold text-amber-700 dark:text-amber-300">
              {toPersianDigits(completionPct)}٪ تکمیل
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/patients')
          }}
          className="clinical-bento-card p-3 text-right cursor-pointer group flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <GlyphPatients size={17} />
              </div>
              <p className="text-2xs font-bold text-slate-500 dark:text-slate-400 truncate">بیماران ثبت‌شده</p>
            </div>
            <ArrowUpLeft size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {loading ? '...' : toPersianDigits(patients.length || (stats as any)?.totalPatients || 0)}
            </p>
            <span className="text-2xs font-semibold text-slate-400 dark:text-slate-500">پرونده فعال</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-indigo-500 w-3/4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/billing')
          }}
          className="clinical-bento-card p-3 text-right cursor-pointer group flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Wallet size={17} />
              </div>
              <p className="text-2xs font-bold text-slate-500 dark:text-slate-400 truncate">دریافتی امروز صندوق</p>
            </div>
            <ArrowUpLeft size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
              {loading ? '...' : privacyMode ? '••••••' : `${toPersianDigits(formatCurrency(todayRevenue))} ت`}
            </p>
          </div>
          <p className="text-2xs text-slate-400 dark:text-slate-500 truncate">دفتر مستقل مطالبات مطب</p>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/laboratory')
          }}
          className="clinical-bento-card p-3 text-right cursor-pointer group flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <GlyphLaboratory size={17} />
              </div>
              <p className="text-2xs font-bold text-slate-500 dark:text-slate-400 truncate">لابراتوار و ایمپلنت</p>
            </div>
            <ArrowUpLeft size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {loading ? '...' : toPersianDigits(pendingLabsCount + activeImplantsCount)}
            </p>
            <span className="text-2xs text-slate-500 dark:text-slate-400 truncate">
              {toPersianDigits(pendingLabsCount)} لاب · {toPersianDigits(activeImplantsCount)} ایمپلنت
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-cyan-600 transition-all duration-300"
              style={{
                width: `${
                  pendingLabsCount + activeImplantsCount > 0
                    ? Math.min(100, Math.max(15, Math.round((pendingLabsCount / (pendingLabsCount + activeImplantsCount)) * 100)))
                    : 0
                }%`,
              }}
            />
          </div>
        </button>
      </section>

      {/* ── 3. Zero-Scroll 12-Column Bento Workspace ──────────────── */}
      <section className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3">
        {/* Col 1 (5 Cols): Live Operatory & Today's Queue (Internal Scroll) */}
        <div className="lg:col-span-5 clinical-bento-card p-3.5 flex flex-col min-h-0">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Clock size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                <span className="sm:hidden">نوبت‌های امروز</span>
                <span className="hidden sm:inline">صف ویزیت و نوبت‌های امروز</span>
              </h2>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {(['all', 'pending', 'done'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setQueueFilter(tab)
                  }}
                  className={`px-3 py-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-2xs font-bold cursor-pointer transition-colors touch-manipulation ${
                    queueFilter === tab
                      ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-xs'
                      : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-slate-300 hover:bg-stone-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  {tab === 'all' ? 'همه' : tab === 'pending' ? 'در انتظار' : 'تکمیل'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2.5 space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 rounded-xl bg-slate-100 dark:bg-white/5 animate-pulse"
                />
              ))
            ) : filteredTodayAppointments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-6 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-slate-400">
                  <GlyphAppointments size={22} />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  نوبتی در این فیلتر ثبت نشده است
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/appointments')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition-colors touch-manipulation"
                >
                  <Plus size={13} />
                  مدیریت نوبت‌ها
                </button>
              </div>
            ) : (
              filteredTodayAppointments.map((appt) => {
                const st = STATUS_BADGE[appt.status] || STATUS_BADGE.scheduled
                const pat = appt.patient as { first_name?: string; last_name?: string; full_name?: string; name?: string } | undefined
                const patientName =
                  pat?.first_name || pat?.last_name
                    ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim()
                    : pat?.full_name || pat?.name || 'بیمار'
                const rawDoc = (appt.doctor as any)?.full_name || (appt.doctor as any)?.name || ''
                const doctorName = formatDoctorTitle(rawDoc, 'پزشک کلینیک')
                    const noteText = (appt as any).chief_complaint || appt.notes || ''
                    const hasPendingLab = Boolean(appt.patient_id && openLabPatientIds.has(appt.patient_id))
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (appt.patient_id) navigate(`/patients/${appt.patient_id}`)
                          else navigate('/appointments')
                        }}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] hover:bg-emerald-50/60 dark:hover:bg-emerald-500/10 border border-slate-200/60 dark:border-white/[0.06] transition-colors text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 text-2xs font-black text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                            {toPersianDigits(appt.start_time || '--:--')}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {privacyMode ? '•••• ••••' : patientName}
                              </p>
                              {hasPendingLab && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300/60 dark:border-amber-800 text-[11px] font-bold shrink-0">
                                  لاب باز
                                </span>
                              )}
                            </div>
                            <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">
                              {doctorName} {noteText ? `· ${noteText}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-2xs font-bold border shrink-0 ${st.cls}`}>
                          {st.label}
                        </span>
                      </button>
                    )
              })
            )}
          </div>

          <div className="pt-2 mt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-2xs shrink-0">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              کل نوبت‌های امروز: {toPersianDigits(todayAppointments.length)}
            </span>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer min-h-[44px] px-2 inline-flex items-center touch-manipulation"
            >
              مشاهده تقویم کامل ←
            </button>
          </div>
        </div>

        {/* Col 2 (4 Cols): Precision Module Matrix + Chairside Tools */}
        <div className="lg:col-span-4 flex flex-col min-h-0 gap-2.5">
          <div className="clinical-bento-card p-3.5 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10 shrink-0">
              <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                دسترسی مستقیم ماژول‌ها
              </h2>
              <span className="text-2xs font-semibold text-slate-400">۸ ماژول کلیدی</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2.5 flex-1 min-h-0 overflow-y-auto content-start">
              {moduleShortcuts.map((m) => {
                const Icon = m.icon
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      h.select()
                      navigate(m.path)
                    }}
                    className="flex items-center gap-2 p-2.5 min-h-[54px] rounded-xl bg-slate-50/80 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] hover:border-emerald-500/30 transition-all active:scale-[0.98] text-right cursor-pointer group touch-manipulation"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-white/10 bg-white dark:bg-slate-900 group-hover:scale-105 transition-transform"
                      style={{ color: m.color }}
                    >
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-2xs font-bold text-slate-900 dark:text-slate-100 truncate">{m.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.sub}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="clinical-bento-card p-3 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xs font-black text-slate-900 dark:text-white">ابزارهای سریع کنار یونیت</span>
              <span className="text-2xs text-slate-400">Chairside</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setPrescriptionModalOpen(true)}
                className="px-2 py-2 min-h-[44px] flex items-center justify-center rounded-xl bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 text-2xs font-bold cursor-pointer truncate active:scale-95 transition-all touch-manipulation"
              >
                نسخه‌نویس
              </button>
              <button
                type="button"
                onClick={() => setLabWorkOrderOpen(true)}
                className="px-2 py-2 min-h-[44px] flex items-center justify-center rounded-xl bg-cyan-500/10 hover:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 text-2xs font-bold cursor-pointer truncate active:scale-95 transition-all touch-manipulation"
              >
                سفارش لاب
              </button>
              <button
                type="button"
                onClick={() => setImplantProtocolOpen(true)}
                className="px-2 py-2 min-h-[44px] flex items-center justify-center rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-2xs font-bold cursor-pointer truncate active:scale-95 transition-all touch-manipulation"
              >
                پروتکل ایمپلنت
              </button>
            </div>
          </div>
        </div>

        {/* Col 3 (3 Cols): Dual-Ledger Integrity & Live Clinic Alerts */}
        <div className="lg:col-span-3 clinical-bento-card p-3.5 flex flex-col min-h-0">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-1.5">
              <Sparkles size={15} className="text-indigo-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                پایش و هشدارها
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-lg text-2xs font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer hover:bg-emerald-500/10 touch-manipulation transition-colors"
            >
              <Shield size={12} />
              امنیت
            </button>
          </div>

          <div className="mt-2.5 space-y-2 flex-1 min-h-0 overflow-y-auto">
            {tomorrowLabConflictCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/laboratory')}
                className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-right cursor-pointer hover:bg-rose-500/15 active:scale-[0.99] touch-manipulation transition-all"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle size={15} className="text-rose-600 shrink-0" />
                  <span className="text-2xs font-bold text-rose-900 dark:text-rose-200 truncate">
                    نوبت فردا با کار لابراتوار نرسیده
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-2xs font-black tabular-nums shrink-0">
                  {toPersianDigits(tomorrowLabConflictCount)}
                </span>
              </button>
            )}

            {unscheduledPlannedCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/treatments')}
                className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-indigo-500/8 border border-indigo-500/20 text-right cursor-pointer hover:bg-indigo-500/12 active:scale-[0.99] touch-manipulation transition-all"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CalendarPlus size={15} className="text-indigo-600 shrink-0" />
                  <span className="text-2xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    طرح درمان بدون نوبت بعدی
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 text-2xs font-black tabular-nums shrink-0">
                  {toPersianDigits(unscheduledPlannedCount)}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/billing')}
              className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-amber-500/8 border border-amber-500/20 text-right cursor-pointer hover:bg-amber-500/12 active:scale-[0.99] touch-manipulation transition-all"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle size={15} className="text-amber-600 shrink-0" />
                <span className="text-2xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  چک‌های در جریان
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-2xs font-black tabular-nums shrink-0">
                {toPersianDigits(dueChequesCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-right cursor-pointer hover:bg-emerald-500/12 active:scale-[0.99] touch-manipulation transition-all"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                <span className="text-2xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  تفکیک دو-دفتره مالی
                </span>
              </div>
              <span className="text-2xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">فعال</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/laboratory')}
              className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-cyan-500/8 border border-cyan-500/20 text-right cursor-pointer hover:bg-cyan-500/12 active:scale-[0.99] touch-manipulation transition-all"
            >
              <div className="flex items-center gap-2 min-w-0">
                <GlyphLaboratory size={15} />
                <span className="text-2xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  سفارشات لابراتوار باز
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 text-2xs font-black tabular-nums shrink-0">
                {toPersianDigits(pendingLabsCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSmsSettingsOpen(true)}
              className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-right cursor-pointer hover:bg-slate-200/60 dark:hover:bg-white/10 active:scale-[0.99] touch-manipulation transition-all"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={15} className="text-indigo-500 shrink-0" />
                <span className="text-2xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  تنظیمات پیامک و فراخوان
                </span>
              </div>
              <ArrowUpLeft size={13} className="text-slate-400 shrink-0" />
            </button>
          </div>

          <div className="pt-2 mt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
            <span>نسخه هسته: {APP_VERSION}</span>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="min-h-[44px] px-2.5 rounded-lg text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer touch-manipulation"
            >
              رودمپ ممیزی
            </button>
          </div>
        </div>
      </section>

      {/* ── Modals ──────────────────────────────────────────────── */}
      <Modal
        open={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        size="md"
        title="وضعیت امنیت و تاب‌آوری سیستم"
      >
        <div className="space-y-3 p-1 text-right">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Shield size={20} />
            </div>
            <div>
              <h5 className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                حفاظت دوگانه مالی (Dual Ledger)
              </h5>
              <p className="text-2xs text-slate-600 dark:text-slate-300 mt-0.5">
                حساب تسویه پزشک و مطالبات کلینیک کاملاً تفکیک‌شده و مصون از خطاست.
              </p>
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">نسخه هسته:</span>
              <span className="font-mono text-emerald-600">{APP_VERSION}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">وضعیت پایگاه:</span>
              <span className="text-emerald-600 font-bold">همگام‌سازی ابری و محلی فعال</span>
            </div>
          </div>
        </div>
      </Modal>

      <DentifyProPalmerChartModal open={palmerChartOpen} onClose={() => setPalmerChartOpen(false)} />
      <DentifyProCampaignsModal open={campaignsOpen} onClose={() => setCampaignsOpen(false)} />
      <DentifyProSmsSettingsModal open={smsSettingsOpen} onClose={() => setSmsSettingsOpen(false)} />
      <DentifyProPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        patients={patients}
        patientDebtMap={Object.fromEntries(
          Array.from(calcAllPatientBalances(payments, treatments, implantCases).byPatient.entries()).map(
            ([pid, bal]) => [pid, bal.balance]
          )
        )}
        onSuccess={async ({ patientId, method, amount, referenceNumber, description }) => {
          if (!patientId) return
          await createPayment({
            clinic_id: profile?.clinic_id || '',
            patient_id: patientId,
            amount,
            payment_method: method,
            payment_date: clinicLocalDate(),
            reference: referenceNumber || null,
            notes: description || null,
            status: 'completed',
            created_by: profile?.id || null,
            treatment_id: null,
            doctor_id: null,
            encounter_id: null,
            implant_case_id: null,
          })
          await loadData(false, true)
        }}
      />
      <DentifyProPrescriptionModal open={prescriptionModalOpen} onClose={() => setPrescriptionModalOpen(false)} />
      <DentifyProImplantProtocolModal open={implantProtocolOpen} onClose={() => setImplantProtocolOpen(false)} />
      <DentifyProLabWorkOrderModal open={labWorkOrderOpen} onClose={() => setLabWorkOrderOpen(false)} />
    </div>
  )
}
