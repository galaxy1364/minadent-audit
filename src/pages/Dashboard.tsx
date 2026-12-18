// Dashboard.tsx — 2026 Bento-Grid Clinical Command Center
// Tracking: MD-REDESIGN-05 / TRK-20261115-T05
// Strictly adheres to docs/CLINIC-RULES.md (Dual Ledger Isolation) & WCAG 2.2 AA
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDoctorTitle } from '../lib/doctorName'
import { clinicLocalDate } from '../lib/clinicDate'
import {
  RefreshCw,
  ArrowUpLeft,
  Clock,
  AlertCircle,
  Shield,
  Wallet,
  Sparkles,
  Box,
  BellRing,
  UserCog,
  Users,
  Calendar,
  Stethoscope,
  FlaskConical,
  Anchor,
} from 'lucide-react'
import {
  fetchDashboardStats,
  fetchAppointments,
  fetchPatients,
  fetchPayments,
  fetchTreatments,
  fetchLabOrders,
  fetchImplantCases,
  fetchCheques,
  fetchInventoryItems,
} from '../lib/api'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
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
  InventoryItemWithRelations,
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
import { canAccess } from '../lib/permissions'

export default function Dashboard() {
  const { profile } = useAuth()
  const role = profile?.role || 'other'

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
  const [totalOutstanding, setTotalOutstanding] = useState(0)
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [inventoryCount, setInventoryCount] = useState(0)
  const [lowStockCount, setLowStockCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async (isRefresh = false, silent = false) => {
    if (isRefresh && !silent) setRefreshing(true)
    try {
      const [statsData, apptsData, patientsData, pays, trts, implCases, labsData, chequesData, invData] =
        await Promise.all([
          fetchDashboardStats(),
          fetchAppointments(),
          fetchPatients(),
          fetchPayments(),
          fetchTreatments(),
          fetchImplantCases(),
          fetchLabOrders(),
          fetchCheques(),
          fetchInventoryItems().catch((): InventoryItemWithRelations[] => []),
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
      setInventoryCount(invData.length)
      setLowStockCount(
        invData.filter(
          (item) => item.min_quantity != null && (Number(item.quantity) || 0) <= Number(item.min_quantity)
        ).length
      )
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

  const canBilling = canAccess(role, '/billing')
  const canAppointments = canAccess(role, '/appointments')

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

  if (loading && !stats && todayAppointments.length === 0) {
    return (
      <div className="space-y-2.5 pb-2" aria-busy="true" aria-live="polite" aria-label="در حال بارگذاری داشبورد...">
        <div className="skeleton h-36 rounded-[20px]" />
        <div className="bento">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="skeleton h-28 rounded-[20px]" />
          ))}
        </div>
        <div className="skeleton h-40 rounded-[20px]" />
      </div>
    )
  }

  return (
    <div
      ref={ptr.containerRef}
      className="space-y-2.5 pb-2 animate-fade-in-up"
      onTouchStart={ptr.handlers.onTouchStart}
      onTouchMove={ptr.handlers.onTouchMove}
      onTouchEnd={ptr.handlers.onTouchEnd}
    >
      {/* ── 1. Exact Bolt Emerald Income Hero Card (New folder 4 Match) + 3 Quick Actions ── */}
      <section className="bento-tile dt-emerald-hero-card shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[11px] font-bold text-cyan-50/95">
                {canBilling ? `درآمد امروز • ${toJalaliStringPretty(todayStr)}` : `وضعیت روز • ${toJalaliStringPretty(todayStr)}`}
              </span>
              {profile?.full_name && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white">
                  {profile.full_name} ({roleTitle})
                </span>
              )}
            </div>
            {canBilling ? (
              <div className="flex items-baseline gap-1.5 min-h-[2.25rem]">
                <p className="text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums leading-none">
                  {loading ? (
                    <span className="inline-block h-7 w-32 rounded-lg bg-white/25 animate-pulse" aria-label="در حال بارگذاری" />
                  ) : privacyMode ? (
                    '••••••'
                  ) : (
                    toPersianDigits(formatCurrency(todayRevenue))
                  )}
                </p>
                <span className="text-xs font-bold text-cyan-50/90">تومان</span>
              </div>
            ) : (
              <p className="text-base sm:text-lg font-black text-white mt-1">
                {roleTitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setSecurityModalOpen(true)
              }}
              aria-label="وضعیت امنیت و دو دفتر مالی"
              title="امنیت و دو دفتر مالی"
              className="px-2.5 h-11 min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation"
            >
              <span>امنیت</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleRefresh()
              }}
              aria-label="بروزرسانی داشبورد"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer touch-manipulation"
            >
              <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* 3 Reference Quick Action Cards inside Hero */}
        <div className="mt-3 grid grid-cols-3 gap-2 sm:max-w-[540px]">
          {canBilling && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                h.tap()
                setPaymentModalOpen(true)
              }}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 min-h-[56px] rounded-2xl bg-amber-50/95 hover:bg-white text-amber-900 shadow-xs transition-all press-scale cursor-pointer touch-manipulation"
            >
              <Wallet size={18} className="text-amber-600" />
              <span className="text-[11px] font-black whitespace-nowrap">ثبت پرداخت</span>
            </button>
          )}
          {canAccess(role, '/patients') && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                h.tap()
                navigate('/patients')
              }}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 min-h-[56px] rounded-2xl bg-emerald-50/95 hover:bg-white text-emerald-900 shadow-xs transition-all press-scale cursor-pointer touch-manipulation"
            >
              <Users size={18} className="text-emerald-600" />
              <span className="text-[11px] font-black whitespace-nowrap">بیمار جدید</span>
            </button>
          )}
          {canAppointments && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                h.tap()
                navigate('/appointments')
              }}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 min-h-[56px] rounded-2xl bg-sky-50/95 hover:bg-white text-sky-900 shadow-xs transition-all press-scale cursor-pointer touch-manipulation"
            >
              <Calendar size={18} className="text-sky-600" />
              <span className="text-[11px] font-black whitespace-nowrap">نوبت جدید</span>
            </button>
          )}
        </div>

        {/* Bottom Summary */}
        <div className="mt-3 pt-2.5 border-t border-white/20 flex flex-wrap items-center gap-4 sm:gap-5">
          <div>
            <p className="text-[11px] text-cyan-50/90 font-semibold">نوبت‌های امروز</p>
            <p className="text-xs font-black text-white tabular-nums">
              {toPersianDigits(todayAppointments.length)} ({toPersianDigits(completionPct)}٪ تکمیل)
            </p>
          </div>
          <div>
            <p className="text-[11px] text-cyan-50/90 font-semibold">کل بیماران</p>
            <p className="text-xs font-black text-white tabular-nums">
              {toPersianDigits(patients.length || (stats as any)?.totalPatients || 0)} پرونده
            </p>
          </div>
        </div>
      </section>

      {/* ── 2. Qbank-Style Compact Zero-Scroll App-Icon Launcher ──────────────── */}
      <section className="glass-card p-3 sm:p-4 shrink-0" aria-label="دسترسی سریع ماژول‌ها">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <h2 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
            دسترسی سریع کلینیک
          </h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            همه بخش‌ها در یک نگاه
          </span>
        </div>
        <div
          data-testid="qbank-dashboard-icon-grid"
          className="grid grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-3"
        >
          {([
            canAccess(role, '/patients') && {
              key: 'patients',
              path: '/patients',
              label: 'بیماران',
              count: patients.length || (stats as any)?.totalPatients || 0,
              icon: Users,
              gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              shadow: 'rgba(5, 150, 105, 0.30)',
              badgeBg: 'bg-emerald-700',
            },
            canAppointments && {
              key: 'appointments',
              path: '/appointments',
              label: 'نوبت‌ها',
              count: todayAppointments.length,
              icon: Calendar,
              gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              shadow: 'rgba(217, 119, 6, 0.30)',
              badgeBg: 'bg-amber-700',
            },
            canAccess(role, '/treatments') && {
              key: 'treatments',
              path: '/treatments',
              label: 'درمان',
              count: treatments.filter((t) => t.status === 'in_progress' || t.status === 'planned').length,
              icon: Stethoscope,
              gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
              shadow: 'rgba(109, 40, 217, 0.30)',
              badgeBg: 'bg-violet-700',
            },
            canAccess(role, '/laboratory') && {
              key: 'laboratory',
              path: '/laboratory',
              label: 'لابراتوار',
              count: pendingLabsCount,
              icon: FlaskConical,
              gradient: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
              shadow: 'rgba(190, 24, 93, 0.28)',
              badgeBg: 'bg-pink-700',
            },
            canAccess(role, '/implants') && {
              key: 'implants',
              path: '/implants',
              label: 'ایمپلنت',
              count: activeImplantsCount,
              icon: Anchor,
              gradient: 'linear-gradient(135deg, #06b6d4 0%, #0284c7 100%)',
              shadow: 'rgba(2, 132, 199, 0.28)',
              badgeBg: 'bg-sky-700',
            },
            canAccess(role, '/inventory') && {
              key: 'inventory',
              path: '/inventory',
              label: 'انبار',
              count: lowStockCount > 0 ? lowStockCount : inventoryCount,
              icon: Box,
              gradient: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
              shadow: 'rgba(234, 88, 12, 0.28)',
              badgeBg: lowStockCount > 0 ? 'bg-rose-600' : 'bg-orange-700',
            },
            canAccess(role, '/reminders') && {
              key: 'reminders',
              path: '/reminders',
              label: 'یادآوری',
              count: unscheduledPlannedCount + (canBilling ? dueChequesCount : 0),
              icon: BellRing,
              gradient: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
              shadow: 'rgba(190, 18, 60, 0.28)',
              badgeBg: 'bg-rose-700',
            },
            canAccess(role, '/doctor-shares') && {
              key: 'doctor-shares',
              path: '/doctor-shares',
              label: 'کارکرد',
              count: treatments.filter((t) => t.status !== 'cancelled').length,
              icon: UserCog,
              gradient: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
              shadow: 'rgba(67, 56, 202, 0.28)',
              badgeBg: 'bg-indigo-700',
            },
          ].filter(Boolean) as Array<{
            key: string
            path: string
            label: string
            count: number
            icon: React.ComponentType<{ size?: number | string; strokeWidth?: number | string; className?: string }>
            gradient: string
            shadow: string
            badgeBg: string
          }>).map((tile) => {
            const Icon = tile.icon
            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => {
                  h.select()
                  navigate(tile.path)
                }}
                className="group flex flex-col items-center justify-start gap-1.5 py-2 px-1 min-h-[76px] rounded-2xl hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-all press-scale cursor-pointer touch-manipulation"
              >
                <div className="relative">
                  <div
                    className="w-12 h-12 rounded-[16px] flex items-center justify-center text-white border border-white/25 transition-transform group-hover:-translate-y-0.5"
                    style={{
                      background: tile.gradient,
                      boxShadow: `0 6px 16px ${tile.shadow}, inset 0 1px 0 rgba(255,255,255,0.32)`,
                    }}
                  >
                    <Icon size={21} strokeWidth={2.2} />
                  </div>
                  {!loading && tile.count > 0 && (
                    <span
                      className={`absolute -top-1.5 -left-1.5 min-w-[20px] h-[20px] px-1 rounded-full ${tile.badgeBg} text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900 tabular-nums`}
                    >
                      {tile.count > 99 ? '۹۹+' : toPersianDigits(tile.count)}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap leading-tight">
                  {tile.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Compact Financial Snapshot Strip */}
        {canBilling && (
          <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                h.tap()
                navigate('/billing')
              }}
              className="p-2.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/35 border border-rose-200/70 dark:border-rose-800/50 text-right cursor-pointer hover:bg-rose-100/70 transition-colors"
            >
              <p className="text-[10.5px] font-bold text-rose-700 dark:text-rose-300">مطالبات باز بیماران</p>
              <p className="text-xs sm:text-sm font-black text-rose-900 dark:text-rose-100 tabular-nums mt-0.5">
                {privacyMode ? '••••••' : `${toPersianDigits(formatCurrency(totalOutstanding))} ت`}
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                h.tap()
                navigate('/billing')
              }}
              className="p-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/50 text-right cursor-pointer hover:bg-amber-100/70 transition-colors"
            >
              <p className="text-[10.5px] font-bold text-amber-800 dark:text-amber-300">چک‌های در جریان / معوق</p>
              <p className="text-xs sm:text-sm font-black text-amber-900 dark:text-amber-100 tabular-nums mt-0.5">
                {toPersianDigits(dueChequesCount)} فقره چک
              </p>
            </button>
          </div>
        )}
      </section>

      {/* Dual-Ledger Doctor Share Banner */}
      {canAccess(role, '/doctor-shares') && (
        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/doctor-shares')
          }}
          className="w-full p-3.5 sm:p-4 rounded-[22px] text-right flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 cursor-pointer press-scale transition-all"
          style={{
            background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 65%, #4c1d95 100%)',
            boxShadow: '0 8px 24px rgba(109, 40, 217, 0.28), inset 0 1px 0 rgba(255,255,255,0.22)',
          }}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles size={17} className="text-purple-200 shrink-0" />
              <span className="text-xs sm:text-sm font-black text-white">سهم پزشکان و تفکیک دو دفتر مالی</span>
            </div>
            <p className="text-[11px] sm:text-xs text-purple-100/95 leading-relaxed">
              محاسبه دقیق کارکرد و دستمزد پزشکان مستقل از وضعیت وصول چک‌ها و اقساط بیمار
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-black text-white shrink-0 self-start sm:self-center">
            <span>مشاهده سهم‌بندی</span>
            <ArrowUpLeft size={14} />
          </div>
        </button>
      )}

      {/* ── 3. Bolt Today's Appointments (.glass-card p-4) ──────────────── */}
      {canAppointments && (
      <section className="glass-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center">
              <Clock size={16} className="text-amber-700 dark:text-amber-300" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-white">نوبت‌های امروز</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-white/10">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'pending', label: 'در انتظار' },
                  { id: 'done', label: 'تکمیل' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setQueueFilter(tab.id)
                  }}
                  className={`px-2.5 py-1 min-h-[36px] rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation ${
                    queueFilter === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="text-xs text-blue-700 dark:text-sky-400 font-bold px-2.5 py-1.5 min-h-[44px] rounded-xl hover:bg-blue-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
            >
              همه ←
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : filteredTodayAppointments.length === 0 ? (
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 text-center py-4">
            {queueFilter === 'all' ? 'نوبتی برای امروز ثبت نشده است' : 'نوبتی در این وضعیت یافت نشد'}
          </p>
        ) : (
          <div className="space-y-2">
            {filteredTodayAppointments.slice(0, 4).map((appt) => {
              const st = STATUS_BADGE[appt.status] || STATUS_BADGE.scheduled
              const pat = appt.patient as { first_name?: string; last_name?: string; full_name?: string; name?: string } | undefined
              const patientName =
                pat?.first_name || pat?.last_name
                  ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim()
                  : pat?.full_name || pat?.name || 'بیمار'
              const rawDoc = (appt.doctor as any)?.full_name || (appt.doctor as any)?.name || ''
              const doctorName = formatDoctorTitle(rawDoc, 'پزشک کلینیک')
              return (
                <button
                  key={appt.id}
                  type="button"
                  onClick={() => {
                    h.tap()
                    if (appt.patient_id) navigate(`/patients/${appt.patient_id}`)
                    else navigate('/appointments')
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[52px] rounded-2xl bg-slate-50/90 hover:bg-slate-100/90 dark:bg-white/5 dark:hover:bg-white/10 transition-all text-right cursor-pointer touch-manipulation"
                >
                  <div className="w-1 h-9 rounded-full shrink-0 bg-amber-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {privacyMode ? '•••• ••••' : patientName}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
                      {toPersianDigits(appt.start_time || '--:--')} · {doctorName}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${st.cls}`}>
                    {st.label}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
      )}

      {/* ── 4. Alerts Card (.glass-card p-4) ─────── */}
      {(tomorrowLabConflictCount > 0 || unscheduledPlannedCount > 0 || dueChequesCount > 0 || pendingLabsCount > 0) && (
        <section className="glass-card p-4 border border-amber-400/40 dark:border-amber-500/30">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-amber-600 dark:text-amber-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">هشدارها</span>
            </div>
            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer min-w-[44px] min-h-[44px] px-2.5 inline-flex items-center justify-center touch-manipulation"
            >
              امنیت
            </button>
          </div>
          <div className="space-y-2">
            {tomorrowLabConflictCount > 0 && canAccess(role, '/laboratory') && (
              <button
                type="button"
                onClick={() => navigate('/laboratory')}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-rose-50/80 dark:bg-rose-950/30 text-right cursor-pointer touch-manipulation"
              >
                <span className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  {toPersianDigits(tomorrowLabConflictCount)} نوبت فردا با کار لابراتوار نرسیده
                </span>
              </button>
            )}
            {unscheduledPlannedCount > 0 && canAccess(role, '/treatments') && (
              <button
                type="button"
                onClick={() => navigate('/treatments')}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 text-right cursor-pointer touch-manipulation"
              >
                <span className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  {toPersianDigits(unscheduledPlannedCount)} طرح درمان بدون نوبت بعدی
                </span>
              </button>
            )}
            {dueChequesCount > 0 && canBilling && (
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-amber-50/80 dark:bg-amber-950/30 text-right cursor-pointer touch-manipulation"
              >
                <span className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  {toPersianDigits(dueChequesCount)} چک در جریان
                </span>
              </button>
            )}
            {pendingLabsCount > 0 && canAccess(role, '/laboratory') && (
              <button
                type="button"
                onClick={() => navigate('/laboratory')}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-cyan-50/80 dark:bg-cyan-950/30 text-right cursor-pointer touch-manipulation"
              >
                <span className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 shrink-0" />
                  {toPersianDigits(pendingLabsCount)} سفارش لابراتوار در انتظار
                </span>
              </button>
            )}
          </div>
        </section>
      )}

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
        payments={payments}
        treatments={treatments}
        implantCases={implantCases}
        labOrders={labOrders}
        patientDebtMap={Object.fromEntries(
          Array.from(calcAllPatientBalances(payments, treatments, implantCases).byPatient.entries()).map(
            ([pid, bal]) => [pid, bal.balance]
          )
        )}
        sourceLabel="داشبورد"
        onSuccess={async (payload) => {
          if (!payload.patientId) return
          await executeCanonicalPaymentSubmission({
            payload,
            patientId: payload.patientId,
            sourceLabel: 'داشبورد',
            clinicId: profile?.clinic_id || '',
            createdBy: profile?.id || null,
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
