// Dashboard.tsx — 2026 Bento-Grid Clinical Command Center
// Tracking: MD-REDESIGN-05 / TRK-20261115-T05
// Strictly adheres to docs/CLINIC-RULES.md (Dual Ledger Isolation) & WCAG 2.2 AA
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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
  fetchLabOrders,
  fetchImplantCases,
  fetchCheques,
} from '../lib/api'
import { toJalaliStringPretty, toPersianDigits, formatCurrency } from '../lib/persianDate'
import type {
  AppointmentWithRelations,
  Patient,
  Payment,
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
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [statsData, apptsData, patientsData, paymentsData, implantsData, labsData, chequesData] =
        await Promise.all([
          fetchDashboardStats(),
          fetchAppointments(),
          fetchPatients(),
          fetchPayments(),
          fetchImplantCases(),
          fetchLabOrders(),
          fetchCheques(),
        ])
      setStats(statsData)
      setAppointments(apptsData)
      setPatients(patientsData)
      setPayments(paymentsData)
      setImplantCases(implantsData)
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

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    h.tap()
    await loadData()
  }, [loadData])

  const ptr = usePullToRefresh(handleRefresh)
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => ((a as any).appointment_date || a.date) === todayStr)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    [appointments, todayStr]
  )

  const todayRevenue = useMemo(() => {
    return payments
      .filter((p) => (p.payment_date || '').slice(0, 10) === todayStr && (p as any).type !== 'refund')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  }, [payments, todayStr])

  const pendingLabsCount = useMemo(
    () => labOrders.filter((l) => l.status !== 'delivered' && l.status !== 'received').length,
    [labOrders]
  )

  const activeImplantsCount = useMemo(
    () => implantCases.filter((c) => (c as any).status !== 'completed').length,
    [implantCases]
  )

  const dueChequesCount = useMemo(
    () => cheques.filter((c) => c.status === 'pending' || c.status === 'bounced').length,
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

  return (
    <div
      ref={ptr.containerRef}
      className="flex-1 min-h-0 overflow-y-auto px-1 sm:px-2 py-2 sm:py-3 space-y-4"
      onTouchStart={ptr.handlers.onTouchStart}
      onTouchMove={ptr.handlers.onTouchMove}
      onTouchEnd={ptr.handlers.onTouchEnd}
    >
      {/* ── 1. Hero Command Strip ─────────────────────────────────── */}
      <section className="clinical-bento-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-3xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              سیستم آنلاین و آماده
            </span>
            <span className="text-3xs font-semibold text-slate-500 dark:text-slate-400">
              {toJalaliStringPretty(todayStr)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {profile?.full_name ? `سلام، ${profile.full_name}` : roleTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            نمای یکپارچه پذیرش، نوبت‌های امروز، صندوق مطب و جریان‌های بالینی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              h.select()
              navigate('/appointments')
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer min-h-[40px]"
          >
            <CalendarPlus size={15} />
            <span>نوبت جدید</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.select()
              navigate('/patients')
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer min-h-[40px]"
          >
            <UserPlus size={15} />
            <span>پذیرش بیمار</span>
          </button>
          <button
            type="button"
            onClick={() => {
              h.tap()
              setPalmerChartOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 text-xs font-bold transition-all active:scale-95 cursor-pointer min-h-[40px]"
          >
            <Activity size={15} className="text-rose-500" />
            <span className="hidden sm:inline">چارت پالمر</span>
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="بروزرسانی داشبورد"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 transition-all cursor-pointer"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </section>

      {/* ── 2. Asymmetric Bento KPI Strip ─────────────────────────── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/appointments')
          }}
          className="clinical-bento-card p-4 text-right cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <GlyphAppointments size={20} />
            </div>
            <ArrowUpLeft size={15} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>
          <p className="text-2xs font-semibold text-slate-500 dark:text-slate-400">نوبت‌های امروز</p>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {loading ? '...' : toPersianDigits(todayAppointments.length)}
          </p>
          <p className="text-3xs text-slate-400 dark:text-slate-500 mt-1">
            کل پرونده‌های زمان‌بندی: {toPersianDigits(appointments.length)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/patients')
          }}
          className="clinical-bento-card p-4 text-right cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <GlyphPatients size={20} />
            </div>
            <ArrowUpLeft size={15} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>
          <p className="text-2xs font-semibold text-slate-500 dark:text-slate-400">بیماران ثبت‌شده</p>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {loading ? '...' : toPersianDigits(patients.length || (stats as any)?.totalPatients || 0)}
          </p>
          <p className="text-3xs text-slate-400 dark:text-slate-500 mt-1">پرونده فعال در سیستم</p>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/billing')
          }}
          className="clinical-bento-card p-4 text-right cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet size={20} />
            </div>
            <ArrowUpLeft size={15} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>
          <p className="text-2xs font-semibold text-slate-500 dark:text-slate-400">دریافتی امروز صندوق مطب</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums truncate">
            {loading ? '...' : privacyMode ? '••••••' : formatCurrency(todayRevenue)}
          </p>
          <p className="text-3xs text-slate-400 dark:text-slate-500 mt-1">دفتر مستقل مطالبات مطب</p>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            navigate('/laboratory')
          }}
          className="clinical-bento-card p-4 text-right cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <GlyphLaboratory size={20} />
            </div>
            <ArrowUpLeft size={15} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>
          <p className="text-2xs font-semibold text-slate-500 dark:text-slate-400">لابراتوار و ایمپلنت باز</p>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {loading ? '...' : toPersianDigits(pendingLabsCount + activeImplantsCount)}
          </p>
          <p className="text-3xs text-slate-400 dark:text-slate-500 mt-1">
            {toPersianDigits(pendingLabsCount)} سفارش لابراتوار · {toPersianDigits(activeImplantsCount)} ایمپلنت
          </p>
        </button>
      </section>

      {/* ── 3. Main Bento Workspace (12-Col Grid) ─────────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Right 7 Cols: Today's Clinical Timeline */}
        <div className="lg:col-span-7 clinical-bento-card p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Clock size={17} className="text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                برنامه ویزیت و نوبت‌های امروز
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="text-2xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              مشاهده تقویم کامل ←
            </button>
          </div>

          <div className="mt-3 space-y-2 flex-1">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 rounded-xl bg-slate-100 dark:bg-white/5 animate-pulse"
                />
              ))
            ) : todayAppointments.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-slate-400">
                  <GlyphAppointments size={24} />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  برای امروز نوبتی ثبت نشده است
                </p>
                <p className="text-3xs text-slate-500 dark:text-slate-400">
                  می‌توانید از دکمه زیر یا نوار بالا نوبت جدید ثبت کنید.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/appointments')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-2xs font-bold cursor-pointer"
                >
                  <Plus size={14} />
                  ثبت اولین نوبت امروز
                </button>
              </div>
            ) : (
              todayAppointments.slice(0, 7).map((appt) => {
                const st = STATUS_BADGE[appt.status] || STATUS_BADGE.scheduled
                const patientName = (appt.patient as any)?.full_name || (appt.patient as any)?.name || 'بیمار'
                const doctorName = (appt.doctor as any)?.full_name || (appt.doctor as any)?.name || 'پزشک کلینیک'
                const noteText = (appt as any).chief_complaint || appt.notes || ''
                return (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => {
                      h.tap()
                      if (appt.patient_id) navigate(`/patients/${appt.patient_id}`)
                      else navigate('/appointments')
                    }}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] hover:bg-emerald-50/60 dark:hover:bg-emerald-500/10 border border-slate-200/60 dark:border-white/[0.06] transition-colors text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 text-xs font-black text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                        {toPersianDigits(appt.start_time || '--:--')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {privacyMode ? '•••• ••••' : patientName}
                        </p>
                        <p className="text-3xs text-slate-500 dark:text-slate-400 truncate">
                          {doctorName} {noteText ? `· ${noteText}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-3xs font-bold border shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Left 5 Cols: Precision Module Matrix + Clinic Pulse */}
        <div className="lg:col-span-5 space-y-4">
          {/* Quick Module Matrix */}
          <div className="clinical-bento-card p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                دسترسی مستقیم ماژول‌ها
              </h2>
              <span className="text-3xs font-semibold text-slate-400">۸ ماژول کلیدی</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 mt-3">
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
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] hover:border-emerald-500/30 transition-all text-right cursor-pointer group"
                  >
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-white/10 bg-white dark:bg-slate-900 group-hover:scale-105 transition-transform"
                      style={{ color: m.color }}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{m.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{m.sub}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Clinic Pulse & Dual-Ledger Integrity */}
          <div className="clinical-bento-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-indigo-500" />
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  پایش وضعیت و هشدارهای مطب
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                className="inline-flex items-center gap-1 text-3xs font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer"
              >
                <Shield size={12} />
                وضعیت امنیت
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-amber-500/8 border border-amber-500/20 text-right cursor-pointer hover:bg-amber-500/12 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    چک‌های در جریان / نیازمند پیگیری
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-2xs font-black tabular-nums">
                  {toPersianDigits(dueChequesCount)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-right cursor-pointer hover:bg-emerald-500/12 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    تفکیک کامل دفتر پزشک و مطالبات مطب
                  </span>
                </div>
                <span className="text-3xs font-bold text-emerald-700 dark:text-emerald-400">فعال</span>
              </button>

              <button
                type="button"
                onClick={() => setPrescriptionModalOpen(true)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-right cursor-pointer hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-indigo-500 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    نسخه‌نویس سریع و ایمنی دارویی
                  </span>
                </div>
                <ArrowUpLeft size={14} className="text-slate-400" />
              </button>
            </div>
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
              <p className="text-3xs text-slate-600 dark:text-slate-300 mt-0.5">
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
      <DentifyProPaymentModal open={paymentModalOpen} onClose={() => setPaymentModalOpen(false)} />
      <DentifyProPrescriptionModal open={prescriptionModalOpen} onClose={() => setPrescriptionModalOpen(false)} />
      <DentifyProImplantProtocolModal open={implantProtocolOpen} onClose={() => setImplantProtocolOpen(false)} />
      <DentifyProLabWorkOrderModal open={labWorkOrderOpen} onClose={() => setLabWorkOrderOpen(false)} />
    </div>
  )
}
