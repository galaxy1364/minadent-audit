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
  LayoutGrid,
  Square,
} from 'lucide-react'
import {
  GlyphPatients,
  GlyphAppointments,
  GlyphBilling,
  GlyphLaboratory,
  GlyphImplants,
  GlyphTreatments,
} from '../components/ModuleGlyphs'
import { MinadentLogo } from '../components/MinadentLogo'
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
// Quick Action Component (Exact Photo 6 Match with Uniform Sizing & Pastel Finish)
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
    violet: 'bg-gradient-to-b from-[#F3EEFF] to-[#E9DEFF] dark:from-purple-950/50 dark:to-indigo-950/40 border border-purple-200/80 dark:border-purple-800/60 text-[#553896] dark:text-purple-300 shadow-[0_2px_8px_rgba(124,58,237,0.06)]',
    lime: 'bg-gradient-to-b from-[#EBF9F1] to-[#DCF5E7] dark:from-emerald-950/50 dark:to-teal-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[#1E7755] dark:text-emerald-300 shadow-[0_2px_8px_rgba(16,185,129,0.06)]',
    sky: 'bg-gradient-to-b from-[#EBF5FF] to-[#DBECFE] dark:from-sky-950/50 dark:to-blue-950/40 border border-sky-200/80 dark:border-sky-800/60 text-[#20639B] dark:text-sky-300 shadow-[0_2px_8px_rgba(14,165,233,0.06)]',
    amber: 'bg-gradient-to-b from-[#FFF4E8] to-[#FEE7D0] dark:from-orange-950/50 dark:to-amber-950/40 border border-orange-200/80 dark:border-orange-800/60 text-[#C45E16] dark:text-orange-300 shadow-[0_2px_8px_rgba(249,115,22,0.06)]',
    pink: 'bg-gradient-to-b from-[#FDF2F8] to-[#FCE7F3] dark:from-pink-950/50 dark:to-rose-950/40 border border-pink-200/80 dark:border-pink-800/60 text-pink-800 dark:text-pink-300 shadow-[0_2px_8px_rgba(236,72,153,0.06)]',
    teal: 'bg-gradient-to-b from-[#E6FFFA] to-[#CCFBF1] dark:from-teal-950/50 dark:to-emerald-950/40 border border-teal-200/80 dark:border-teal-800/60 text-[#1D7453] dark:text-teal-300 shadow-[0_2px_8px_rgba(20,184,166,0.06)]',
    rose: 'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] dark:from-rose-950/50 dark:to-pink-950/40 border border-rose-200/80 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 shadow-[0_2px_8px_rgba(244,63,94,0.06)]',
    indigo: 'bg-gradient-to-b from-[#EEF2FF] to-[#E0E7FF] dark:from-indigo-950/50 dark:to-blue-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-800 dark:text-indigo-300 shadow-[0_2px_8px_rgba(99,102,241,0.06)]',
    emerald: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] dark:from-emerald-950/50 dark:to-green-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 shadow-[0_2px_8px_rgba(16,185,129,0.06)]',
  }
  const pastelClass = pastelColorMap[color] || pastelColorMap.violet

  return (
    <button
      type="button"
      onClick={() => {
        h.select()
        onClick()
      }}
      aria-label={ariaLabel || label}
      style={{ animationDelay: `${delay}ms` }}
      className={`tile-in ${pastelClass} relative flex flex-col items-center justify-center gap-1 p-1 sm:p-1.5 rounded-2xl min-h-[58px] sm:min-h-[64px] w-full press-scale active:scale-95 hover:shadow-xs transition-all cursor-pointer group`}
    >
      <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-xl bg-white/95 dark:bg-slate-900/95 shadow-2xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
        <div className="shrink-0 scale-90 sm:scale-100">
          {isValidElement(icon) ? cloneElement(icon as React.ReactElement<any>, { size: 16, strokeWidth: 2.3 }) : icon}
        </div>
      </div>
      <span className="relative text-3xs sm:text-2xs font-black text-slate-800 dark:text-slate-100 max-w-full leading-snug text-center overflow-visible">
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

  // ── Touch Swipe Gestures for Main Sections ────────────────────
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  const [touchEndX, setTouchEndX] = useState<number | null>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation()
    const touch = e.touches?.[0] || (e as any).targetTouches?.[0]
    if (touch) {
      setTouchEndX(null)
      setTouchStartX(touch.clientX)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation()
    const touch = e.touches?.[0] || (e as any).targetTouches?.[0]
    if (touch) {
      setTouchEndX(touch.clientX)
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation()
    if (touchStartX === null || touchEndX === null) return
    const diff = touchStartX - touchEndX
    // 40px swipe threshold
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        // Swiped left (in RTL: moves forward to Slide 1)
        setSectionSlide(1)
        h.tap()
      } else {
        // Swiped right (in RTL: moves back to Slide 0)
        setSectionSlide(0)
        h.tap()
      }
    }
    setTouchStartX(null)
    setTouchEndX(null)
  }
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
  const [modulesHubOpen, setModulesHubOpen] = useState(true)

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

  const [dashboardLayout, setDashboardLayout] = useState<'two_column' | 'full_width'>(() => {
    try {
      const stored = localStorage.getItem('minadent-dashboard-layout') || localStorage.getItem('minadent-modules-hub-layout')
      return stored === 'full_width' || stored === 'two_column' ? stored : 'two_column'
    } catch {
      return 'two_column'
    }
  })

  const handleSetDashboardLayout = (mode: 'two_column' | 'full_width') => {
    h.select()
    setDashboardLayout(mode)
    try {
      localStorage.setItem('minadent-dashboard-layout', mode)
      localStorage.setItem('minadent-modules-hub-layout', mode)
    } catch {}
  }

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
      className="w-full flex flex-col justify-start gap-1.5 sm:gap-2 max-w-4xl mx-auto p-0.5 sm:p-1.5 overflow-hidden select-text"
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

      {/* ═══ MinaDental Top App Header (Fallback if NOT inLayout) ═════════ */}
      <div className={inLayout ? "sr-only" : "flex items-center justify-between px-1 py-1"} data-testid="floot-top-bar">
        <div className="flex items-center gap-2">
          <MinadentLogo
            size={34}
            className="shrink-0 drop-shadow-[0_2px_6px_rgba(124,58,237,0.25)] text-[#7C3AED] dark:text-[#A78BFA]"
          />
          <div className="text-right">
            <span className="text-base sm:text-lg font-black text-purple-900 dark:text-purple-200 tracking-tight">
              مینادنتال
            </span>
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
              <span>{role === 'owner' || role === 'manager' ? 'مدیر' : role === 'doctor' ? 'پزشک' : role === 'receptionist' ? 'منشی' : 'کاربر'}</span>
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
                    {r === 'owner' || r === 'manager' ? 'مدیر' : r === 'doctor' ? 'دندانپزشک' : r === 'receptionist' ? 'منشی پذیرش' : r === 'assistant' ? 'دستیار بالینی' : 'حسابدار'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notification Bell */}
          <button
            onClick={() => setNotifCenterOpen(true)}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-slate-600 dark:text-slate-300 flex items-center justify-center relative transition cursor-pointer"
            aria-label="اعلان‌ها"
          >
            <Bell size={16} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          </button>

          {/* Security Shield */}
          <button
            onClick={() => setSecurityModalOpen(true)}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
            aria-label="امنیت مطب"
          >
            <Shield size={16} />
          </button>
        </div>
      </div>

      {/* ═══ MinaDental Account Bar (rendered only if NOT inLayout to eliminate duplication) ═══ */}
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

      {/* ═══ Luminous Command Bar Dock (True RTL: Title on Right, Action on Left) ═══ */}
      <div
        className="mt-0.5 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs bg-gradient-to-r from-violet-50/90 via-indigo-50/85 to-sky-50/90 dark:from-slate-900 dark:via-indigo-950/60 dark:to-slate-900 text-slate-900 dark:text-white border border-violet-200/80 dark:border-slate-800"
        data-testid="floot-command-bar"
      >
        <div className="flex items-center gap-2.5 text-right min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981] shrink-0" />
          <div className="text-right min-w-0">
            <div className="flex items-center gap-1.5 justify-start">
              <Sparkles size={15} className="text-violet-600 dark:text-violet-400 animate-pulse shrink-0" />
              <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">مرکز فرمان امروز</span>
            </div>
            <p className="text-3xs text-slate-600 dark:text-slate-300 font-bold truncate">
              مرکز آماده است · {toPersianDigits(currentApptCount)} داده‌های ثبت‌شده
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            h.confirm()
            navigate('/appointments')
          }}
          aria-label="نوبت جدید"
          className="min-h-[38px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white font-black text-2xs sm:text-xs px-3.5 py-1.5 rounded-xl flex items-center gap-1 shadow-sm transition-all press-scale shrink-0 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.8} />
          <span>+ نوبت جدید</span>
        </button>
      </div>

      {/* ═══ Live Dental Clinic Pulse (4 Interactive Micro-KPI Cards) ══════════════ */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2" data-testid="floot-kpi-pulse">
        {/* نوبت‌های امروز */}
        <button
          type="button"
          data-testid="kpi-card-appointments"
          onClick={() => {
            h.select()
            navigate('/appointments')
          }}
          aria-label="نوبت‌ها"
          className="p-1.5 sm:p-2 rounded-xl bg-purple-50/90 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/50 flex items-center justify-between text-right shadow-2xs hover:shadow-xs hover:border-purple-300 dark:hover:border-purple-700 active:scale-95 transition-all cursor-pointer touch-manipulation group"
        >
          <div className="min-w-0">
            <span className="text-4xs sm:text-3xs text-purple-700 dark:text-purple-300 font-bold block truncate">نوبت‌ها</span>
            <span className="text-xs sm:text-sm font-black text-purple-950 dark:text-purple-100">
              {toPersianDigits(currentApptCount)}
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-purple-600 group-hover:scale-105 transition-transform shrink-0">
            <CalendarClock size={14} />
          </div>
        </button>

        {/* در انتظار */}
        <button
          type="button"
          data-testid="kpi-card-waiting"
          onClick={() => {
            h.select()
            navigate('/waiting-list')
          }}
          aria-label="در انتظار"
          className="p-1.5 sm:p-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between text-right shadow-2xs hover:shadow-xs hover:border-amber-300 dark:hover:border-amber-700 active:scale-95 transition-all cursor-pointer touch-manipulation group"
        >
          <div className="min-w-0">
            <span className="text-4xs sm:text-3xs text-amber-700 dark:text-amber-300 font-bold block truncate">در انتظار</span>
            <span className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-100">
              {toPersianDigits(appointments.filter((a) => a.status === 'scheduled' || (a as any).status === 'waiting').length)}
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-amber-600 group-hover:scale-105 transition-transform shrink-0">
            <Clock size={14} />
          </div>
        </button>

        {/* درمان فعال */}
        <button
          type="button"
          data-testid="kpi-card-treatments"
          onClick={() => {
            h.select()
            navigate('/treatments')
          }}
          aria-label="طرح درمان"
          className="p-1.5 sm:p-2 rounded-xl bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/50 flex items-center justify-between text-right shadow-2xs hover:shadow-xs hover:border-sky-300 dark:hover:border-sky-700 active:scale-95 transition-all cursor-pointer touch-manipulation group"
        >
          <div className="min-w-0">
            <span className="text-4xs sm:text-3xs text-sky-700 dark:text-sky-300 font-bold block truncate">طرح درمان</span>
            <span className="text-xs sm:text-sm font-black text-sky-950 dark:text-sky-100">
              {toPersianDigits(treatments.length || stats?.encounterCount || 0)}
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-sky-600 group-hover:scale-105 transition-transform shrink-0">
            <Layers size={14} />
          </div>
        </button>

        {/* صندوق / دریافتی */}
        <button
          type="button"
          data-testid="kpi-card-billing"
          onClick={() => {
            h.select()
            navigate('/billing')
          }}
          aria-label="دریافتی کلینیک"
          className="p-1.5 sm:p-2 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between text-right shadow-2xs hover:shadow-xs hover:border-emerald-300 dark:hover:border-emerald-700 active:scale-95 transition-all cursor-pointer touch-manipulation group"
        >
          <div className="min-w-0">
            <span className="text-4xs sm:text-3xs text-emerald-700 dark:text-emerald-300 font-bold block truncate">صندوق</span>
            <span className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-100">
              {toPersianDigits(Math.round((stats?.totalRevenue || 0) / 1000000))} م
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform shrink-0">
            <Banknote size={14} />
          </div>
        </button>
      </div>

      {/* ═══ Quick Shortcuts (8 Cards in 4x2 Bento Grid) (True RTL: Title on Right, Action on Left) ═══ */}
      <div className="space-y-1 sm:space-y-1.5" data-testid="floot-quick-shortcuts">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-2xs sm:text-xs font-black text-slate-800 dark:text-slate-200">شروع سریع و میانبرهای ضروری</span>
          <button
            onClick={() => {
              h.tap()
              setEditingLayout(!editingLayout)
            }}
            className={`flex items-center gap-1 text-3xs font-bold px-2 py-0.5 rounded-lg transition cursor-pointer ${editingLayout ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300' : 'text-slate-500 dark:text-slate-400 hover:text-primary-600'}`}
          >
            <Settings2 size={11} />
            <span>{editingLayout ? 'پایان' : 'چیدمان'}</span>
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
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
                    className="pointer-events-auto w-5 h-5 rounded-full bg-white dark:bg-slate-900 shadow-md flex items-center justify-center text-slate-500 disabled:opacity-30"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      moveQuickAction(action.key, -1)
                    }}
                    disabled={i === 0}
                    aria-label="جابجایی به راست"
                    className="pointer-events-auto w-5 h-5 rounded-full bg-white dark:bg-slate-900 shadow-md flex items-center justify-center text-slate-500 disabled:opacity-30"
                  >
                    <ChevronLeft size={12} className="rotate-180" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ═══ Main Clinic Sections (8 High-Utility Modules across 2 Touch-Swipeable Slides) ═══════ */}
      <div
        data-testid="floot-main-sections"
        className="space-y-1 sm:space-y-1.5 pt-0.5 touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          {/* Right cluster (True RTL Start): Section Title + View All Link */}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-2xs sm:text-xs font-black text-slate-800 dark:text-slate-200 whitespace-nowrap">بخش‌های اصلی مطب</span>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="text-3xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-0.5 hover:underline cursor-pointer whitespace-nowrap px-1.5 py-0.5 rounded-lg bg-violet-50/80 dark:bg-violet-950/40"
            >
              <span>همه بخش‌ها</span>
              <ChevronLeft size={11} />
            </button>
          </div>

          {/* Left cluster (True RTL End): Layout Switcher + Slide Pagination */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-3xs font-bold shadow-2xs"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                data-testid="toggle-two-column"
                onClick={(e) => {
                  e.stopPropagation()
                  handleSetDashboardLayout('two_column')
                }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer min-h-[36px] whitespace-nowrap ${
                  dashboardLayout === 'two_column'
                    ? 'bg-purple-600 text-white dark:bg-purple-500 shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                title="نمایش دو ستونه"
                aria-label="نمایش دو ستونه"
              >
                <LayoutGrid size={13} strokeWidth={2.4} />
                <span className="text-3xs font-extrabold">۲ ستون</span>
              </button>
              <button
                type="button"
                data-testid="toggle-full-width"
                onClick={(e) => {
                  e.stopPropagation()
                  handleSetDashboardLayout('full_width')
                }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer min-h-[36px] whitespace-nowrap ${
                  dashboardLayout === 'full_width'
                    ? 'bg-purple-600 text-white dark:bg-purple-500 shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                title="نمایش تمام‌عرض"
                aria-label="نمایش تمام‌عرض"
              >
                <Square size={12} strokeWidth={2.4} />
                <span className="text-3xs font-extrabold">تمام‌عرض</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSectionSlide(0)
                }}
                className={`h-2 rounded-full transition-all cursor-pointer ${sectionSlide === 0 ? 'w-4 bg-purple-600 dark:bg-purple-400' : 'w-2 bg-slate-300 dark:bg-slate-700'}`}
                aria-label="اسلاید ۱"
              />
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSectionSlide(1)
                }}
                className={`h-2 rounded-full transition-all cursor-pointer ${sectionSlide === 1 ? 'w-4 bg-purple-600 dark:bg-purple-400' : 'w-2 bg-slate-300 dark:bg-slate-700'}`}
                aria-label="اسلاید ۲"
              />
              <span className="text-4xs text-slate-400 dark:text-slate-500 font-bold whitespace-nowrap" data-testid="section-slide-counter">
                {sectionSlide === 0 ? '۱ / ۲' : '۲ / ۲'}
              </span>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSectionSlide(sectionSlide === 0 ? 1 : 0)
                }}
                aria-label="ورق زدن بخش‌ها"
                className="w-8 h-8 sm:w-9 sm:h-9 min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer active:scale-95 touch-manipulation"
              >
                <ChevronLeft size={16} className={sectionSlide === 1 ? 'rotate-180' : ''} />
              </button>
            </div>
          </div>
        </div>

        {sectionSlide === 0 ? (
          <div className={dashboardLayout === 'two_column' ? 'grid grid-cols-2 gap-2 sm:gap-2.5' : 'grid grid-cols-1 gap-2 sm:gap-2.5'}>
            {/* ۱. نوبت‌دهی و تقویم */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/appointments')
              }}
              className={`bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] dark:from-purple-950/40 dark:to-violet-950/40 border border-purple-200/70 dark:border-purple-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-violet-600 group-hover:scale-105 transition-transform shrink-0">
                  <GlyphAppointments size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-violet-700 dark:text-violet-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">نوبت‌دهی و تقویم</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">زمان‌بندی و مدیریت نوبت</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">نوبت‌دهی و تقویم</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">زمان‌بندی و مدیریت نوبت</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-violet-700 dark:text-violet-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۲. پذیرش و پرونده */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/patients')
              }}
              className={`bg-gradient-to-br from-[#E6FFFA] to-[#CCFBF1] dark:from-teal-950/40 dark:to-emerald-950/40 border border-teal-200/70 dark:border-teal-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-teal-600 group-hover:scale-105 transition-transform shrink-0">
                  <GlyphPatients size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-teal-700 dark:text-teal-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">پذیرش و پرونده</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">ثبت بیمار و پرونده هوشمند</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">پذیرش و پرونده</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">ثبت بیمار و پرونده هوشمند</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۳. درمان و چارت بالینی */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/treatments')
              }}
              className={`bg-gradient-to-br from-[#EBF5FF] to-[#DBECFE] dark:from-sky-950/40 dark:to-blue-950/40 border border-sky-200/70 dark:border-sky-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-sky-600 group-hover:scale-105 transition-transform shrink-0">
                  <GlyphTreatments size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-sky-700 dark:text-sky-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">درمان و چارت بالینی</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">طرح درمان، چارت FDI، تعرفه</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">درمان و چارت بالینی</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">طرح درمان، چارت FDI، تعرفه</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۴. صندوق و صورتحساب */}
            <button
              type="button"
              aria-label="امور مالی مطب"
              onClick={() => {
                h.select()
                navigate('/billing')
              }}
              className={`bg-gradient-to-br from-[#FEFCE8] to-[#FEF08A]/40 dark:from-amber-950/40 dark:to-yellow-950/40 border border-amber-200/70 dark:border-amber-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-amber-600 group-hover:scale-105 transition-transform shrink-0">
                  <GlyphBilling size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-amber-700 dark:text-amber-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">صندوق و صورتحساب</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">دریافت، اقساط، کارتخوان و چک</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">صندوق و صورتحساب</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">دریافت، اقساط، کارتخوان و چک</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>
          </div>
        ) : (
          <div className={dashboardLayout === 'two_column' ? 'grid grid-cols-2 gap-2 sm:gap-2.5' : 'grid grid-cols-1 gap-2 sm:gap-2.5'}>
            {/* ۵. لابراتوار پروتز */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/laboratory')
              }}
              className={`bg-gradient-to-br from-[#EBF5FF] to-[#D8ECFF] dark:from-sky-950/40 dark:to-blue-950/40 border border-sky-200/70 dark:border-sky-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-sky-600 group-hover:scale-105 transition-transform shrink-0">
                  <FlaskConical size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-sky-700 dark:text-sky-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">لابراتوار پروتز</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">سفارشات، تحویل، تست فریم</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">لابراتوار پروتز</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">سفارشات، تحویل، تست فریم</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۶. اقساط درمانی */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/billing')
              }}
              className={`bg-gradient-to-br from-[#FFF3E8] to-[#FFE6CC] dark:from-orange-950/40 dark:to-amber-950/40 border border-orange-200/70 dark:border-orange-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-orange-600 group-hover:scale-105 transition-transform shrink-0">
                  <Wallet size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-orange-700 dark:text-orange-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">اقساط درمانی</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">جدول اقساط، کارتخوان و چک</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">اقساط درمانی</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">جدول اقساط، کارتخوان و چک</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-orange-700 dark:text-orange-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۷. ایمپلنت و جراحی */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/implants')
              }}
              className={`bg-gradient-to-br from-[#FAF5FF] to-[#F3E8FF] dark:from-fuchsia-950/40 dark:to-purple-950/40 border border-fuchsia-200/70 dark:border-fuchsia-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-fuchsia-600 group-hover:scale-105 transition-transform shrink-0">
                  <GlyphImplants size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-fuchsia-700 dark:text-fuchsia-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">ایمپلنت و جراحی</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">کیت جراحی، فیکسچر و روکش</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">ایمپلنت و جراحی</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">کیت جراحی، فیکسچر و روکش</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>

            {/* ۸. پیامک و یادآوری */}
            <button
              type="button"
              onClick={() => {
                h.select()
                navigate('/reminders')
              }}
              className={`bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200/70 dark:border-emerald-800/60 rounded-2xl transition-all press-scale text-right shadow-2xs hover:shadow-xs group cursor-pointer ${
                dashboardLayout === 'two_column'
                  ? 'p-2 sm:p-2.5 flex flex-col justify-between gap-1 min-h-[64px] sm:min-h-[70px]'
                  : 'p-2.5 sm:p-3 flex items-center justify-between gap-3 min-h-[58px] w-full'
              }`}
            >
              <div className={dashboardLayout === 'two_column' ? 'flex items-center justify-between w-full' : 'flex items-center gap-2.5 min-w-0'}>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform shrink-0">
                  <Bell size={18} strokeWidth={2.3} />
                </div>
                {dashboardLayout === 'two_column' ? (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                    <ArrowUpRight size={13} strokeWidth={2.6} />
                  </div>
                ) : (
                  <div className="min-w-0 text-right">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">پیامک و یادآوری</h4>
                    <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">کاوه‌نگار، یادآوری نوبت و آلارم</p>
                  </div>
                )}
              </div>
              {dashboardLayout === 'two_column' ? (
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">پیامک و یادآوری</h4>
                  <p className="text-4xs sm:text-3xs text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">کاوه‌نگار، یادآوری نوبت و آلارم</p>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-2xs flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </div>
              )}
            </button>
          </div>
        )}
      </div>

      {/* ═══ Dentify Pro Modules Hub Accordion / Trigger ═══════ */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => {
            h.tap()
            setModulesHubOpen(!modulesHubOpen)
          }}
          className="w-full py-1.5 px-3 rounded-xl bg-violet-50/80 hover:bg-violet-100/90 dark:bg-slate-850 dark:hover:bg-slate-800 border border-violet-200/60 dark:border-slate-800 text-violet-700 dark:text-violet-300 text-3xs font-extrabold flex items-center justify-between transition cursor-pointer"
        >
          <div className="flex items-center gap-1.5">
            <Sparkles size={13} className="text-violet-500 animate-pulse" />
            <span>ابزارهای هوشمند بالینی (چارت پالمر، کمپین‌ها، پیامک، نسخه‌نویسی)</span>
          </div>
          <ChevronDown size={13} className={`transform transition-transform ${modulesHubOpen ? 'rotate-180' : ''}`} />
        </button>

        {modulesHubOpen ? (
          <div className="pt-1.5">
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
        ) : (
          <div className="sr-only">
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
        )}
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
