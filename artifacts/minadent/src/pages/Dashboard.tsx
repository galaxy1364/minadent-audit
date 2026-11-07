// Dashboard.tsx — Pure Zero-Scroll World-Class Enterprise Floot Dashboard
// 100% Faithful to Photos: No Redundant Clutter • Zero Scroll • Instant First-Glance Access
// Floot Top Identity • Account Bar • Dismissible Safety Banner • Luminous Command Dock
// 8 Pastel Shortcuts (4x2 Grid) • 2-Slide Main Clinic Sections • High-Efficiency Tactile Design
import React, { useState, useEffect, useCallback, useMemo, isValidElement, cloneElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Calendar,
  CalendarClock,
  Plus,
  Activity,
  ChevronLeft,
  ChevronDown,
  Settings2,
  ArrowUpRight,
  Sparkles,
  RefreshCw,
  Bell,
  Shield,
  X,
  Layers,
  FlaskConical,
  UserPlus,
  Receipt,
  Wallet,
  Banknote,
  Stethoscope,
  CheckCircle2,
  AlertCircle,
  Clock,
  TrendingUp,
} from 'lucide-react'
import {
  GlyphPatients,
  GlyphAppointments,
  GlyphBilling,
  GlyphLaboratory,
  GlyphImplants,
  GlyphTreatments,
} from '../components/ModuleGlyphs'
import {
  fetchDashboardStats,
  fetchAppointments,
  fetchPatients,
  fetchPayments,
  fetchDoctors,
  fetchLabOrders,
  fetchTreatments,
  fetchImplantCases,
  fetchCheques,
} from '../lib/api'
import {
  toJalaliStringPretty,
  toPersianDigits,
  formatCurrency,
} from '../lib/persianDate'
import type {
  AppointmentWithRelations,
  Patient,
  Payment,
  DashboardStats,
  Doctor,
  LabOrder,
  TreatmentWithRelations,
  ImplantCase,
  Cheque,
} from '../types'
import { Modal } from '../components/ui'
import { useAuth } from '../lib/auth'
import DoctorDashboard from './DoctorDashboard'
import { h } from '../lib/haptics'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { type TileColor } from '../lib/colors'
import { DentifyProModulesHub } from '../components/DentifyProModulesHub'
import { DentifyProPalmerChartModal } from '../components/DentifyProPalmerChartModal'
import { DentifyProCampaignsModal } from '../components/DentifyProCampaignsModal'
import { DentifyProSmsSettingsModal } from '../components/DentifyProSmsSettingsModal'
import { DentifyProPaymentModal } from '../components/DentifyProPaymentModal'
import { DentifyProPrescriptionModal } from '../components/DentifyProPrescriptionModal'
import { DentifyProImplantProtocolModal } from '../components/DentifyProImplantProtocolModal'
import { DentifyProLabWorkOrderModal } from '../components/DentifyProLabWorkOrderModal'
import { APP_VERSION } from '../lib/appVersion'
import { useInLayout } from '../components/Layout'

// ============================================================================
// Quick Action Component (Exact Photo 6 Match)
// ============================================================================
function QuickAction({
  icon,
  label,
  ariaLabel,
  color,
  onClick,
  delay,
}: {
  icon: React.ReactNode
  label: string
  ariaLabel?: string
  color: TileColor
  onClick: () => void
  delay: number
}) {
  const pastelColorMap: Record<TileColor, string> = {
    violet: 'bg-[#F3EEFF] dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/50 text-[#553896] dark:text-purple-300',
    lime: 'bg-[#EAF8F1] dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-[#1E7755] dark:text-emerald-300',
    sky: 'bg-[#EBF5FF] dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/50 text-[#20639B] dark:text-sky-300',
    amber: 'bg-[#FFF3E8] dark:bg-orange-950/40 border border-orange-200/70 dark:border-orange-800/50 text-[#C45E16] dark:text-orange-300',
    pink: 'bg-[#FCE7F3] dark:bg-pink-950/40 border border-pink-200/70 dark:border-pink-800/50 text-pink-700 dark:text-pink-300',
    teal: 'bg-[#EAF8F2] dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/50 text-[#1D7453] dark:text-teal-300',
    rose: 'bg-[#FFE4E6] dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700 dark:text-rose-300',
    indigo: 'bg-[#E0E7FF] dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/50 text-indigo-700 dark:text-indigo-300',
    emerald: 'bg-[#D1FAE5] dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300',
  }
  const pastelClass = pastelColorMap[color] || pastelColorMap.violet

  return (
    <button
      onClick={() => {
        h.select()
        onClick()
      }}
      aria-label={ariaLabel || label}
      style={{ animationDelay: `${delay}ms` }}
      className={`tile-in ${pastelClass} relative overflow-hidden flex flex-col items-center justify-center gap-1.5 p-2 sm:p-2.5 rounded-2xl shadow-xs hover:shadow-md min-h-[82px] flex-1 press-scale hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer`}
    >
      <div className="w-10 h-10 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-xs flex items-center justify-center shrink-0">
        <div className="shrink-0">
          {isValidElement(icon) ? cloneElement(icon as React.ReactElement<any>, { size: 20, strokeWidth: 2.2 }) : icon}
        </div>
      </div>
      <span className="relative text-2xs sm:text-xs font-black text-slate-800 dark:text-slate-100 truncate max-w-full">
        {label}
      </span>
    </button>
  )
}

// ============================================================================
// Main Dashboard Export
// ============================================================================
export default function Dashboard() {
  const { profile } = useAuth()
  const role = profile?.role || 'owner'

  if (role === 'doctor' && profile?.doctor_id) {
    return <DoctorDashboard doctorId={profile.doctor_id} doctorName={profile.full_name || 'پزشک'} />
  }

  return <AdminDashboard role={role} />
}

// ============================================================================
// Admin Dashboard (Zero-Scroll Pure Command Center)
// ============================================================================
function AdminDashboard({ role }: { role: string }) {
  const navigate = useNavigate()
  const { profile, signOut } = useAuth()
  const { inLayout } = useInLayout()
  const [showTestBanner, setShowTestBanner] = useState(true)
  const [sectionSlide, setSectionSlide] = useState<0 | 1>(0)
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const [notifCenterOpen, setNotifCenterOpen] = useState(false)
  const [securityModalOpen, setSecurityModalOpen] = useState(false)
  const [aiModalOpen, setAiModalOpen] = useState(false)
  const [editingLayout, setEditingLayout] = useState(false)
  const [palmerChartOpen, setPalmerChartOpen] = useState(false)
  const [campaignsOpen, setCampaignsOpen] = useState(false)
  const [smsSettingsOpen, setSmsSettingsOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false)
  const [implantProtocolOpen, setImplantProtocolOpen] = useState(false)
  const [labWorkOrderOpen, setLabWorkOrderOpen] = useState(false)

  const handleLogout = async () => {
    h.tap()
    await signOut()
    navigate('/login')
  }

  // ── State & Data Fetching ──────────────────────────────────────
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<TreatmentWithRelations[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [
        statsData,
        apptsData,
        patientsData,
        paymentsData,
        treatmentsData,
        implantsData,
        labsData,
        chequesData,
        docsData,
      ] = await Promise.all([
        fetchDashboardStats(),
        fetchAppointments(),
        fetchPatients(),
        fetchPayments(),
        fetchTreatments(),
        fetchImplantCases(),
        fetchLabOrders(),
        fetchCheques(),
        fetchDoctors(),
      ])
      setStats(statsData)
      setAppointments(apptsData)
      setPatients(patientsData)
      setPayments(paymentsData)
      setTreatments(treatmentsData)
      setImplantCases(implantsData)
      setLabOrders(labsData)
      setCheques(chequesData)
      setDoctors(docsData)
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
  const currentApptCount = useMemo(() => {
    return appointments.filter((a) => (a as any).appointment_date === todayStr || a.date === todayStr).length
  }, [appointments, todayStr])

  // ── Quick Actions (8 Pastel Buttons in 4x2 Grid) ────────────────
  const allQuickActions: {
    key: string
    label: string
    ariaLabel?: string
    icon: React.ReactNode
    color: TileColor
    path: string
  }[] = [
    { key: 'appt', label: 'نوبت سریع', ariaLabel: 'نوبت جدید', icon: <CalendarClock size={20} />, color: 'violet', path: '/appointments' },
    { key: 'reminders', label: 'یادآوری‌ها', ariaLabel: 'یادآوری‌ها', icon: <Bell size={20} />, color: 'lime', path: '/reminders' },
    { key: 'treatment', label: 'درمان', ariaLabel: 'درمان', icon: <Layers size={20} />, color: 'sky', path: '/treatments' },
    { key: 'lab', label: 'لابراتوار', ariaLabel: 'لابراتوار', icon: <FlaskConical size={20} />, color: 'amber', path: '/laboratory' },
    { key: 'implant', label: 'ایمپلنت', ariaLabel: 'ایمپلنت', icon: <Activity size={20} />, color: 'violet', path: '/implants' },
    { key: 'cash', label: 'مالی', ariaLabel: 'صندوق', icon: <Banknote size={20} />, color: 'teal', path: '/billing' },
    { key: 'patient', label: 'بیمار جدید', ariaLabel: 'بیمار جدید', icon: <UserPlus size={20} />, color: 'sky', path: '/patients' },
    { key: 'cheque', label: 'چک‌ها', ariaLabel: 'چک‌ها', icon: <Receipt size={20} />, color: 'amber', path: '/cheques' },
  ]

  const roleActionPriority: Record<string, string[]> = {
    doctor: ['appt', 'treatment', 'patient', 'lab', 'implant', 'reminders', 'cash', 'cheque'],
    receptionist: ['patient', 'appt', 'reminders', 'cash', 'treatment', 'cheque', 'lab', 'implant'],
    assistant: ['appt', 'treatment', 'patient', 'lab', 'reminders', 'implant', 'cash', 'cheque'],
    lab: ['lab', 'implant', 'treatment', 'appt', 'patient', 'reminders', 'cash', 'cheque'],
    accountant: ['cash', 'cheque', 'appt', 'patient', 'reminders', 'treatment', 'lab', 'implant'],
    owner: ['appt', 'reminders', 'treatment', 'lab', 'implant', 'cash', 'patient', 'cheque'],
  }
  const priority = roleActionPriority[role] || roleActionPriority.owner
  const [customOrder, setCustomOrder] = useState<string[] | null>(() => {
    const stored = localStorage.getItem('minadent-quickaction-order')
    return stored ? JSON.parse(stored) : null
  })
  const effectiveOrder = customOrder || priority
  const quickActions = [...allQuickActions].sort(
    (a, b) => effectiveOrder.indexOf(a.key) - effectiveOrder.indexOf(b.key)
  )

  const moveQuickAction = (key: string, dir: -1 | 1) => {
    const order = [...effectiveOrder]
    const idx = order.indexOf(key)
    const swapWith = idx + dir
    if (swapWith < 0 || swapWith >= order.length) return
    ;[order[idx], order[swapWith]] = [order[swapWith], order[idx]]
    setCustomOrder(order)
    localStorage.setItem('minadent-quickaction-order', JSON.stringify(order))
    h.tap()
  }

  // ── Loading Skeleton ───────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-4 p-4 max-w-4xl mx-auto" aria-busy="true" aria-live="polite">
        <div className="skeleton h-12 w-full rounded-2xl" />
        <div className="skeleton h-10 w-full rounded-2xl" />
        <div className="skeleton h-14 w-full rounded-2xl" />
        <div className="skeleton h-44 w-full rounded-3xl" />
        <div className="skeleton h-32 w-full rounded-3xl" />
      </div>
    )
  }

  return (
    <div
      ref={ptr.containerRef}
      className="h-full min-h-[calc(100vh-6rem)] flex flex-col justify-start max-w-4xl mx-auto p-3 sm:p-4 pb-24 space-y-3 select-none"
      aria-live="polite"
      {...ptr.handlers}
    >
      {/* ═══ Pull-to-refresh Indicator ══════════════════════════════ */}
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-purple-400 border-t-purple-700 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-3xs text-purple-600 font-bold">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}

      {/* ═══ Floot MinaDental Top App Header (Photo 6 Match) ═════════ */}
      <div className={inLayout ? "sr-only" : "flex items-center justify-between px-1 py-1"} data-testid="floot-top-bar">
        <div className="flex items-center gap-2.5">
          {/* Purple Squircle with Tooth Icon */}
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] shadow-md flex items-center justify-center text-white shrink-0 group hover:scale-105 transition-transform">
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M7 2C4 2 2 4.5 2 7.5c0 3 1.5 5.5 2.5 8.5C5.5 19 6.5 22 8 22c1.2 0 1.8-1.5 2.2-3.5.3-1.6.8-3.5 1.8-3.5s1.5 1.9 1.8 3.5c.4 2 1 3.5 2.2 3.5 1.5 0 2.5-3 3.5-6 1-3 2.5-5.5 2.5-8.5C22 4.5 20 2 17 2c-2.5 0-4 1.5-5 2-1-.5-2.5-2-5-2z" />
            </svg>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-black text-purple-900 dark:text-purple-200 tracking-tight">
                مینادنتال
              </span>
              <span className="text-3xs font-black bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full">
                فلوپ
              </span>
            </div>
            <p className="text-3xs text-slate-500 dark:text-slate-400 font-medium">مدیریت یکپارچه مطب</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Role Dropdown Pill */}
          <div className="relative">
            <button
              onClick={() => setRoleMenuOpen(!roleMenuOpen)}
              className="px-3 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/50 border border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 font-black text-xs flex items-center gap-1 shadow-2xs hover:bg-purple-100 dark:hover:bg-purple-900/40 transition cursor-pointer"
              aria-label="تغییر نقش"
            >
              <span>{role === 'owner' ? 'مدیر' : role === 'doctor' ? 'پزشک' : role === 'receptionist' ? 'منشی' : 'کاربر'}</span>
              <ChevronDown size={14} />
            </button>
            {roleMenuOpen && (
              <div className="absolute left-0 mt-1.5 w-36 rounded-2xl bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 text-right">
                {['owner', 'doctor', 'receptionist', 'assistant', 'accountant'].map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setRoleMenuOpen(false)
                    }}
                    className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-right block font-bold"
                  >
                    {r === 'owner' ? 'مدیر مطب' : r === 'doctor' ? 'دندانپزشک' : r === 'receptionist' ? 'منشی پذیرش' : r === 'assistant' ? 'دستیار بالینی' : 'حسابدار'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notification Bell */}
          <button
            onClick={() => setNotifCenterOpen(true)}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-slate-600 dark:text-slate-300 flex items-center justify-center relative transition cursor-pointer"
            aria-label="اعلان‌ها"
          >
            <Bell size={17} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          </button>

          {/* Security Shield */}
          <button
            onClick={() => setSecurityModalOpen(true)}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
            aria-label="امنیت مطب"
          >
            <Shield size={17} />
          </button>
        </div>
      </div>

      {/* ═══ MinaDental Floot Account Bar (rendered only if NOT inLayout to eliminate duplication) ═══ */}
      {!inLayout && (
        <div
          className="flex items-center justify-between gap-1.5 px-3 py-1 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800/60 text-3xs sm:text-xs shadow-2xs"
          data-testid="floot-account-bar"
        >
          <div className="text-right flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">حساب: </span>
            <span className="font-black text-slate-800 dark:text-slate-100">
              {profile?.full_name || 'Mostafa Hasanvand'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-3xs">
            <button
              onClick={() => navigate('/staff')}
              className="text-slate-600 dark:text-slate-400 hover:text-purple-600 font-bold transition-colors cursor-pointer"
            >
              مدیریت کارکنان
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <button
              onClick={() => navigate('/staff')}
              className="text-slate-600 dark:text-slate-400 hover:text-purple-600 font-bold transition-colors cursor-pointer"
            >
              حساب پزشکان
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <button
              onClick={handleLogout}
              className="text-rose-500 hover:text-rose-600 font-bold transition-colors cursor-pointer"
            >
              خروج
            </button>
          </div>
        </div>
      )}

      {/* ═══ Safety Testing Advisory Banner ════════════════ */}
      {!inLayout && showTestBanner && (
        <div
          className="px-3 py-1.5 rounded-xl bg-violet-50/70 dark:bg-slate-900/90 border border-violet-200/60 dark:border-slate-800/80 flex items-center justify-between gap-2 text-3xs text-slate-700 dark:text-slate-300 shadow-2xs"
          data-testid="floot-safety-banner"
        >
          <button
            onClick={() => setShowTestBanner(false)}
            className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="بستن پیام"
          >
            <X size={12} />
          </button>
          <div className="flex items-center gap-1.5 text-right flex-1 truncate">
            <span>نسخه در حال آزمون · تا تأیید امنیت و گردش کار، اطلاعات حساس بیماران را وارد نکنید.</span>
            <Shield size={13} className="text-violet-600 shrink-0" />
          </div>
        </div>
      )}

      {/* ═══ Command Header Row (Photo 6) ════════════════════════════ */}
      <div className="flex items-center justify-between px-1 pt-0.5">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
          {toJalaliStringPretty(todayStr)}
        </span>
        <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span>مرکز فرمان امروز</span>
          <Sparkles size={18} className="text-violet-500 animate-pulse" />
        </h1>
      </div>

      {/* ═══ Floot Command Bar Dock (Photo 6 Match) ══════════════════ */}
      <div
        className="rounded-2xl p-2.5 sm:p-3 flex items-center justify-between shadow-xs bg-gradient-to-r from-violet-50/90 via-fuchsia-50/80 to-pink-50/90 dark:bg-slate-900/90 border border-violet-200/80 dark:border-violet-800/60"
        data-testid="floot-command-bar"
      >
        <button
          onClick={() => {
            h.confirm()
            navigate('/appointments')
          }}
          aria-label="نوبت جدید"
          className="bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all press-scale shrink-0 cursor-pointer"
        >
          <Plus size={16} strokeWidth={2.6} />
          <span>نوبت جدید</span>
        </button>

        <div className="flex items-center gap-2 text-right">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            مرکز آماده است · {toPersianDigits(currentApptCount)} داده‌های ثبت‌شده
          </span>
          <Activity size={18} className="text-emerald-500 animate-pulse" />
        </div>
      </div>

      {/* ═══ Quick Shortcuts (8 Cards in 4x2 Bento Grid) (Photo 6) ═══ */}
      <div className="space-y-2" data-testid="floot-quick-shortcuts">
        <div className="flex items-center justify-between px-0.5">
          <button
            onClick={() => {
              h.tap()
              setEditingLayout(!editingLayout)
            }}
            className={`flex items-center gap-1 text-2xs font-bold px-2 py-1 rounded-lg transition-all-smooth ${editingLayout ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300' : 'text-slate-400 dark:text-slate-500 hover:text-primary-500'}`}
          >
            <Settings2 size={12} />
            {editingLayout ? 'پایان چیدمان' : 'تنظیم چیدمان'}
          </button>
          <span className="text-xs font-black text-slate-800 dark:text-slate-200">شروع سریع و میانبرهای ضروری</span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
          {quickActions.map((action, i) => (
            <div key={action.key} className="relative">
              <QuickAction
                icon={action.icon}
                label={action.label}
                ariaLabel={action.ariaLabel}
                color={action.color}
                onClick={() => {
                  if (!editingLayout) navigate(action.path)
                }}
                delay={200 + i * 30}
              />
              {editingLayout && (
                <div className="absolute inset-0 flex items-center justify-between px-1 pointer-events-none">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      moveQuickAction(action.key, 1)
                    }}
                    disabled={i === quickActions.length - 1}
                    aria-label="جابجایی به چپ"
                    className="pointer-events-auto w-6 h-6 rounded-full bg-white dark:bg-slate-900 shadow-md flex items-center justify-center text-slate-500 disabled:opacity-30"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      moveQuickAction(action.key, -1)
                    }}
                    disabled={i === 0}
                    aria-label="جابجایی به راست"
                    className="pointer-events-auto w-6 h-6 rounded-full bg-white dark:bg-slate-900 shadow-md flex items-center justify-center text-slate-500 disabled:opacity-30"
                  >
                    <ChevronLeft size={14} className="rotate-180" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ═══ Main Clinic Sections (Photo 6 Match with 2 Slides) ═══════ */}
      <div data-testid="floot-main-sections" className="space-y-2 pt-0.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                h.tap()
                setSectionSlide(0)
              }}
              className={`h-2 rounded-full transition-all cursor-pointer ${sectionSlide === 0 ? 'w-5 bg-purple-600' : 'w-2 bg-slate-300 dark:bg-slate-700'}`}
              aria-label="اسلاید ۱"
            />
            <button
              onClick={() => {
                h.tap()
                setSectionSlide(1)
              }}
              className={`h-2 rounded-full transition-all cursor-pointer ${sectionSlide === 1 ? 'w-5 bg-purple-600' : 'w-2 bg-slate-300 dark:bg-slate-700'}`}
              aria-label="اسلاید ۲"
            />
            <span className="text-3xs text-slate-400 font-bold mr-1">
              {sectionSlide === 0 ? '۱ / ۲' : '۲ / ۲'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/appointments')}
              className="text-2xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-0.5 hover:underline"
            >
              <ChevronLeft size={14} />
              <span>همه بخش‌ها</span>
            </button>
            <span className="text-xs font-black text-slate-800 dark:text-slate-200">بخش‌های اصلی مطب</span>
          </div>
        </div>

        {sectionSlide === 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {/* پذیرش و پرونده */}
            <button
              onClick={() => {
                h.select()
                navigate('/patients')
              }}
              className="bg-gradient-to-br from-[#E6FFFA] to-[#CCFBF1] dark:from-teal-950/40 dark:to-emerald-950/40 border border-teal-200/70 dark:border-teal-800/60 relative p-3.5 sm:p-4 rounded-3xl transition-all press-scale text-right flex flex-col justify-between gap-3 shadow-xs hover:shadow-md min-h-[105px] group cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-sm flex items-center justify-center text-teal-600 group-hover:scale-110 transition-transform shrink-0">
                  <GlyphPatients size={26} strokeWidth={2.3} />
                </div>
                <div className="w-7 h-7 rounded-xl bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-teal-700 dark:text-teal-300 group-hover:scale-110 transition-transform">
                  <ArrowUpRight size={15} strokeWidth={2.6} />
                </div>
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">پذیرش و پرونده</h4>
                <p className="text-3xs text-slate-600 dark:text-slate-400 mt-0.5">ثبت بیمار و پرونده هوشمند</p>
              </div>
            </button>

            {/* نوبت‌دهی و تقویم */}
            <button
              onClick={() => {
                h.select()
                navigate('/appointments')
              }}
              className="bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] dark:from-purple-950/40 dark:to-violet-950/40 border border-purple-200/70 dark:border-purple-800/60 relative p-3.5 sm:p-4 rounded-3xl transition-all press-scale text-right flex flex-col justify-between gap-3 shadow-xs hover:shadow-md min-h-[105px] group cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-sm flex items-center justify-center text-violet-600 group-hover:scale-110 transition-transform shrink-0">
                  <GlyphAppointments size={26} strokeWidth={2.3} />
                </div>
                <div className="w-7 h-7 rounded-xl bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-violet-700 dark:text-violet-300 group-hover:scale-110 transition-transform">
                  <ArrowUpRight size={15} strokeWidth={2.6} />
                </div>
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">نوبت‌دهی و تقویم</h4>
                <p className="text-3xs text-slate-600 dark:text-slate-400 mt-0.5">زمان‌بندی و مدیریت نوبت</p>
              </div>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {/* لابراتوار پروتز */}
            <button
              onClick={() => {
                h.select()
                navigate('/laboratory')
              }}
              className="bg-gradient-to-br from-[#EBF5FF] to-[#D8ECFF] dark:from-sky-950/40 dark:to-blue-950/40 border border-sky-200/70 dark:border-sky-800/60 relative p-3.5 sm:p-4 rounded-3xl transition-all press-scale text-right flex flex-col justify-between gap-3 shadow-xs hover:shadow-md min-h-[105px] group cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-sm flex items-center justify-center text-sky-600 group-hover:scale-110 transition-transform shrink-0">
                  <FlaskConical size={24} strokeWidth={2.3} />
                </div>
                <div className="w-7 h-7 rounded-xl bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-sky-700 dark:text-sky-300 group-hover:scale-110 transition-transform">
                  <ArrowUpRight size={15} strokeWidth={2.6} />
                </div>
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">لابراتوار پروتز</h4>
                <p className="text-3xs text-slate-600 dark:text-slate-400 mt-0.5">سفارشات، تحویل، تست فریم</p>
              </div>
            </button>

            {/* اقساط درمانی */}
            <button
              onClick={() => {
                h.select()
                navigate('/billing')
              }}
              className="bg-gradient-to-br from-[#FFF3E8] to-[#FFE6CC] dark:from-orange-950/40 dark:to-amber-950/40 border border-orange-200/70 dark:border-orange-800/60 relative p-3.5 sm:p-4 rounded-3xl transition-all press-scale text-right flex flex-col justify-between gap-3 shadow-xs hover:shadow-md min-h-[105px] group cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-sm flex items-center justify-center text-orange-600 group-hover:scale-110 transition-transform shrink-0">
                  <Wallet size={24} strokeWidth={2.3} />
                </div>
                <div className="w-7 h-7 rounded-xl bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-orange-700 dark:text-orange-300 group-hover:scale-110 transition-transform">
                  <ArrowUpRight size={15} strokeWidth={2.6} />
                </div>
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">اقساط درمانی</h4>
                <p className="text-3xs text-slate-600 dark:text-slate-400 mt-0.5">جدول اقساط، کارتخوان</p>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* ═══ Dentify Pro Modules Hub (Photo 1 Bento Grid Match) ═══════ */}
      <div className="pt-2">
        <DentifyProModulesHub
          onOpenPalmerChart={() => setPalmerChartOpen(true)}
          onOpenCampaigns={() => setCampaignsOpen(true)}
          onOpenSmsSettings={() => setSmsSettingsOpen(true)}
          onOpenPaymentModal={() => setPaymentModalOpen(true)}
          onOpenPrescriptionModal={() => setPrescriptionModalOpen(true)}
          onOpenImplantProtocolModal={() => setImplantProtocolOpen(true)}
          onOpenLabWorkOrderModal={() => setLabWorkOrderOpen(true)}
        />
      </div>

      {/* ═══ Modals ══════════════════════════════════════════════════ */}
      {/* 1. Notification Center Modal */}
      <Modal
        open={notifCenterOpen}
        onClose={() => setNotifCenterOpen(false)}
        size="md"
        title="مرکز اعلان‌ها و یادآوری‌ها"
      >
        <div className="space-y-3 p-1 text-right">
          <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/60 text-xs">
            <div className="flex items-center justify-between mb-1 font-black text-purple-900 dark:text-purple-200">
              <span className="text-3xs font-bold text-purple-600">هم‌اکنون</span>
              <span>سیستم نوبت‌دهی آنلاین و اعلان‌های پیامکی</span>
            </div>
            <p className="text-2xs text-slate-600 dark:text-slate-300">
              تمام اعلان‌های سامانه فعال و سرویس پیامک با سرشماره متصل در حال ارسال است.
            </p>
          </div>
          <div className="text-center py-2">
            <button
              onClick={() => {
                setNotifCenterOpen(false)
                navigate('/reminders')
              }}
              className="text-xs font-bold text-purple-600 hover:underline"
            >
              مشاهده صفحه کامل یادآوری‌ها و فراخوان‌ها ←
            </button>
          </div>
        </div>
      </Modal>

      {/* 2. Security & Verification Modal */}
      <Modal
        open={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        size="md"
        title="وضعیت امنیت و تاب‌آوری سیستم"
      >
        <div className="space-y-3 p-1 text-right">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Shield size={20} />
            </div>
            <div>
              <h5 className="text-xs font-black text-emerald-900 dark:text-emerald-200">حفاظت دوگانه مالی (Dual Ledger)</h5>
              <p className="text-3xs text-slate-600 dark:text-slate-300 mt-0.5">
                حساب تسویه پزشک و مطالبات کلینیک کاملاً تفکیک‌شده و مصون از خطاست.
              </p>
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">نسخه هسته:</span>
              <span className="font-mono text-purple-600">{APP_VERSION}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">وضعیت پایگاه:</span>
              <span className="text-emerald-600 font-bold">همگام‌سازی ابری و محلی فعال</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* 3. Dentify Pro Palmer Dental Chart Modal */}
      <DentifyProPalmerChartModal
        open={palmerChartOpen}
        onClose={() => setPalmerChartOpen(false)}
      />

      {/* 4. Dentify Pro Campaigns & Marketing Modal */}
      <DentifyProCampaignsModal
        open={campaignsOpen}
        onClose={() => setCampaignsOpen(false)}
      />

      {/* 5. Dentify Pro Kavenegar SMS Settings Modal */}
      <DentifyProSmsSettingsModal
        open={smsSettingsOpen}
        onClose={() => setSmsSettingsOpen(false)}
      />

      {/* 6. Dentify Pro POS & Cash Payment Modal */}
      <DentifyProPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
      />

      {/* 7. Dentify Pro Clinical Prescription Modal */}
      <DentifyProPrescriptionModal
        open={prescriptionModalOpen}
        onClose={() => setPrescriptionModalOpen(false)}
      />

      {/* 8. Dentify Pro Implant Biomechanics & Osseointegration Modal */}
      <DentifyProImplantProtocolModal
        open={implantProtocolOpen}
        onClose={() => setImplantProtocolOpen(false)}
      />

      {/* 9. Dentify Pro Laboratory Prosthetics Work Order Modal */}
      <DentifyProLabWorkOrderModal
        open={labWorkOrderOpen}
        onClose={() => setLabWorkOrderOpen(false)}
      />
    </div>
  )
}
