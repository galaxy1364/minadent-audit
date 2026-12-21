import React, { useMemo, useState } from 'react'
import {
  Anchor,
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarPlus,
  ChevronLeft,
  CreditCard,
  FileCheck2,
  FlaskConical,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Stethoscope,
  UserCircle,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react'
import { h } from '../../lib/haptics'
import { calcPatientBalance } from '../../lib/finance'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type {
  AppointmentWithRelations,
  Cheque,
  Doctor,
  ImplantCase,
  LabOrder,
  Patient,
  Payment,
  PaymentPlanWithRelations,
  Treatment,
} from '../../types'
import { V2PalmerTooth } from './V2PalmerTooth'
import {
  V2ActionMenu,
  V2SegmentedTabs,
  V2Sheet,
  type V2ActionMenuItem,
} from './V2Primitives'
import {
  V2AuthSheet,
  loadV2Session,
  type V2ActiveSession,
} from './V2AuthSheet'

export type DashboardRole = 'manager' | 'doctor' | 'secretary'

const DASHBOARD_ROLE_KEY = 'minadent_v2_dashboard_role_v1'

export type DashboardQuickAction =
  | 'appointments'
  | 'patients'
  | 'treatments'
  | 'billing'
  | 'implants'
  | 'lab'
  | 'reminders'

type DashCardTab = 'today' | 'debtors' | 'recent'

const STATUS_BADGE: Record<string, { text: string; cls: string; bar: string }> = {
  scheduled: { text: 'ثبت', cls: 'bg-sky-600 text-white', bar: 'border-r-[5px] border-r-sky-500' },
  confirmed: { text: 'تایید', cls: 'bg-emerald-600 text-white', bar: 'border-r-[5px] border-r-emerald-500' },
  in_progress: { text: 'در حال انجام', cls: 'bg-amber-500 text-white', bar: 'border-r-[5px] border-r-amber-500' },
  completed: { text: 'انجام‌شده', cls: 'bg-emerald-600 text-white', bar: 'border-r-[5px] border-r-emerald-500' },
  cancelled: { text: 'لغو', cls: 'bg-rose-600 text-white', bar: 'border-r-[5px] border-r-rose-500' },
  no_show: { text: 'غیبت', cls: 'bg-amber-600 text-white', bar: 'border-r-[5px] border-r-amber-500' },
}

interface DashboardPatientCardData {
  key: string
  patient: Patient
  patientName: string
  fileNumber: string
  apptId?: string
  apptStatus?: string
  tooth: string | null
  procedure: string
  doctorName: string
  dateLabel: string
  timeLabel?: string
  statusText: string
  statusCls: string
  accentBar: string
  totalAmount: number
  paidAmount: number
  balance: number
  hasImplant: boolean
  hasLab: boolean
  hasCheque: boolean
  hasInstallments: boolean
}

function resolveDoctorName(doctorId: string | null | undefined, doctors: Doctor[]): string {
  if (!doctorId) return '—'
  const match = doctors.find((d) => d.id === doctorId)
  if (!match) return '—'
  return (match.name || '').trim() || '—'
}

function getTreatmentDate(t: Treatment | undefined): string {
  if (!t) return ''
  const raw = (t as { treatment_date?: string; date?: string; performed_at?: string }).treatment_date
    || (t as { date?: string }).date
    || (t as { performed_at?: string }).performed_at
    || t.created_at
    || ''
  return raw.slice(0, 10)
}

export function V2DashboardView({
  todayLabel,
  loading,
  patients,
  todayAppointments,
  treatments,
  payments,
  implantCases,
  labOrders = [],
  cheques = [],
  paymentPlans = [],
  doctors,
  todayRevenue,
  outstanding,
  pendingCheques,
  activeLabs,
  menuItems,
  onRefresh,
  onQuickAction,
  onOpenPatient,
}: {
  todayLabel: string
  loading: boolean
  patients: Patient[]
  todayAppointments: AppointmentWithRelations[]
  treatments: Treatment[]
  payments: Payment[]
  implantCases: ImplantCase[]
  labOrders?: LabOrder[]
  cheques?: Cheque[]
  paymentPlans?: PaymentPlanWithRelations[]
  doctors: Doctor[]
  todayRevenue: number
  outstanding: number
  pendingCheques: number
  activeLabs: number
  menuItems: V2ActionMenuItem[]
  onRefresh: () => void
  onQuickAction: (action: DashboardQuickAction) => void
  onOpenPatient: (patient: Patient) => void
  onQuickPay?: (patient: Patient) => void
  onUpdateApptStatus?: (apptId: string, status: 'in_progress' | 'completed') => void
}) {
  const [session, setSession] = useState<V2ActiveSession | null>(() =>
    typeof window !== 'undefined' ? loadV2Session() : null,
  )
  const [authOpen, setAuthOpen] = useState(false)
  const [role, setRole] = useState<DashboardRole>(() => {
    try {
      const active = typeof window !== 'undefined' ? loadV2Session() : null
      if (active?.role) return active.role
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(DASHBOARD_ROLE_KEY) : null
      if (saved === 'manager' || saved === 'doctor' || saved === 'secretary') return saved
    } catch {
      // ignore storage errors
    }
    return 'manager'
  })
  const effectiveRole: DashboardRole =
    session && session.role !== 'manager' ? session.role : role
  const [cardTab, setCardTab] = useState<DashCardTab>('today')
  const [showAll, setShowAll] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const handleSessionChange = (next: V2ActiveSession | null) => {
    setSession(next)
    if (next) {
      setRole(next.role)
      try {
        window.localStorage.setItem(DASHBOARD_ROLE_KEY, next.role)
      } catch {
        // ignore
      }
    }
  }

  const handleRoleChange = (next: DashboardRole) => {
    h.select()
    setRole(next)
    try {
      window.localStorage.setItem(DASHBOARD_ROLE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }

  const alertCount = pendingCheques + activeLabs

  // Precompute patient financials + latest treatment once
  const patientSummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        totalAmount: number
        paidAmount: number
        balance: number
        latestTooth: string | null
        latestProcedure: string
        latestDoctor: string
        latestDate: string
        hasImplant: boolean
        hasLab: boolean
        hasCheque: boolean
        hasInstallments: boolean
      }
    >()

    for (const pt of patients) {
      const ptPays = payments.filter((p) => p.patient_id === pt.id)
      const ptTrts = treatments
        .filter((t) => t.patient_id === pt.id)
        .sort((a, b) => getTreatmentDate(b).localeCompare(getTreatmentDate(a)))
      const ptImpls = implantCases
        .filter((i) => i.patient_id === pt.id)
        .sort((a, b) => (b.surgery_date || '').localeCompare(a.surgery_date || ''))
      const hasLab = labOrders.some(
        (l) => l.patient_id === pt.id && l.status !== 'delivered' && l.status !== 'received' && l.status !== 'cancelled',
      )
      const hasCheque = cheques.some(
        (c) => c.patient_id === pt.id && (c.status === 'pending' || c.status === 'bounced' || c.purpose === 'guarantee'),
      )
      const hasInstallments = paymentPlans.some(
        (pl) => pl.patient_id === pt.id && pl.status !== 'completed' && pl.status !== 'cancelled',
      )

      const fin = calcPatientBalance(ptPays, ptTrts, ptImpls)
      const lastTrt = ptTrts[0]
      const lastImpl = ptImpls[0]

      const trtDate = getTreatmentDate(lastTrt)
      const implDate = (lastImpl?.surgery_date || '').slice(0, 10)
      const useImpl = !!lastImpl && (!lastTrt || implDate > trtDate)

      const tooth = useImpl
        ? (lastImpl.tooth_number ? String(lastImpl.tooth_number) : null)
        : (lastTrt?.tooth_number ? String(lastTrt.tooth_number) : null)

      const procedure = useImpl
        ? `ایمپلنت ${lastImpl.brand || ''}`.trim()
        : (lastTrt?.procedure_name || lastTrt?.description || '—')

      const doctorId = useImpl ? lastImpl.doctor_id : lastTrt?.doctor_id
      const rawDate = useImpl ? implDate : trtDate

      map.set(pt.id, {
        totalAmount: fin.totalCost,
        paidAmount: fin.paid,
        balance: fin.balance,
        latestTooth: tooth,
        latestProcedure: procedure,
        latestDoctor: resolveDoctorName(doctorId, doctors),
        latestDate: rawDate,
        hasImplant: ptImpls.some((i) => i.is_active !== false && i.stage !== 'cancelled'),
        hasLab,
        hasCheque,
        hasInstallments,
      })
    }
    return map
  }, [patients, payments, treatments, implantCases, labOrders, cheques, paymentPlans, doctors])

  const todayCards: DashboardPatientCardData[] = useMemo(() => {
    const list: DashboardPatientCardData[] = []
    for (const appt of todayAppointments) {
      const pt =
        patients.find((p) => p.id === appt.patient_id) ||
        (appt.patient as Patient | undefined)
      if (!pt) continue
      const summary = patientSummaryMap.get(pt.id)
      const st = STATUS_BADGE[appt.status] || { text: 'ثبت', cls: 'bg-sky-600 text-white', bar: 'border-r-[5px] border-r-sky-500' }
      const rawDate = (appt as { appointment_date?: string }).appointment_date || appt.date || summary?.latestDate || ''
      const bal = summary?.balance || 0
      const accentBar =
        appt.status === 'in_progress'
          ? 'border-r-[5px] border-r-amber-500'
          : bal > 0
            ? 'border-r-[5px] border-r-rose-500'
            : bal < 0
              ? 'border-r-[5px] border-r-sky-500'
              : st.bar
      list.push({
        key: `appt-${appt.id}`,
        patient: pt,
        patientName: `${pt.first_name || ''} ${pt.last_name || ''}`.trim() || 'بیمار',
        fileNumber: (pt.file_number || '').trim() || '—',
        apptId: appt.id,
        apptStatus: appt.status,
        tooth: summary?.latestTooth || null,
        procedure: appt.type || summary?.latestProcedure || '—',
        doctorName: summary?.latestDoctor && summary.latestDoctor !== '—'
          ? summary.latestDoctor
          : resolveDoctorName(appt.doctor_id, doctors),
        dateLabel: rawDate ? toJalaliStringPretty(rawDate) : todayLabel,
        timeLabel: (appt.start_time || '').slice(0, 5) || undefined,
        statusText: st.text,
        statusCls: st.cls,
        accentBar,
        totalAmount: summary?.totalAmount || 0,
        paidAmount: summary?.paidAmount || 0,
        balance: bal,
        hasImplant: summary?.hasImplant || false,
        hasLab: summary?.hasLab || false,
        hasCheque: summary?.hasCheque || false,
        hasInstallments: summary?.hasInstallments || false,
      })
    }
    return list
  }, [todayAppointments, patients, patientSummaryMap, doctors, todayLabel])

  const debtorCards: DashboardPatientCardData[] = useMemo(() => {
    return patients
      .map((pt) => {
        const summary = patientSummaryMap.get(pt.id)
        if (!summary || summary.balance <= 0) return null
        return {
          key: `debt-${pt.id}`,
          patient: pt,
          patientName: `${pt.first_name || ''} ${pt.last_name || ''}`.trim() || 'بیمار',
          fileNumber: (pt.file_number || '').trim() || '—',
          tooth: summary.latestTooth,
          procedure: summary.latestProcedure,
          doctorName: summary.latestDoctor,
          dateLabel: summary.latestDate ? toJalaliStringPretty(summary.latestDate) : '—',
          statusText: 'بدهکار',
          statusCls: 'bg-rose-600 text-white',
          accentBar: 'border-r-[5px] border-r-rose-500',
          totalAmount: summary.totalAmount,
          paidAmount: summary.paidAmount,
          balance: summary.balance,
          hasImplant: summary.hasImplant,
          hasLab: summary.hasLab,
          hasCheque: summary.hasCheque,
          hasInstallments: summary.hasInstallments,
        }
      })
      .filter((x): x is DashboardPatientCardData => x !== null)
      .sort((a, b) => b.balance - a.balance)
  }, [patients, patientSummaryMap])

  const recentCards: DashboardPatientCardData[] = useMemo(() => {
    return patients
      .map((pt) => {
        const summary = patientSummaryMap.get(pt.id)
        const bal = summary?.balance || 0
        const statusText = bal > 0 ? 'بدهکار' : bal < 0 ? 'بستانکار' : 'تسویه'
        const statusCls =
          bal > 0
            ? 'bg-rose-600 text-white'
            : bal < 0
              ? 'bg-sky-600 text-white'
              : 'bg-emerald-600 text-white'
        const accentBar =
          bal > 0
            ? 'border-r-[5px] border-r-rose-500'
            : bal < 0
              ? 'border-r-[5px] border-r-sky-500'
              : 'border-r-[5px] border-r-emerald-500'
        return {
          key: `rec-${pt.id}`,
          patient: pt,
          patientName: `${pt.first_name || ''} ${pt.last_name || ''}`.trim() || 'بیمار',
          fileNumber: (pt.file_number || '').trim() || '—',
          tooth: summary?.latestTooth || null,
          procedure: summary?.latestProcedure || '—',
          doctorName: summary?.latestDoctor || '—',
          dateLabel: summary?.latestDate ? toJalaliStringPretty(summary.latestDate) : '—',
          statusText,
          statusCls,
          accentBar,
          totalAmount: summary?.totalAmount || 0,
          paidAmount: summary?.paidAmount || 0,
          balance: bal,
          hasImplant: summary?.hasImplant || false,
          hasLab: summary?.hasLab || false,
          hasCheque: summary?.hasCheque || false,
          hasInstallments: summary?.hasInstallments || false,
          _sortDate: summary?.latestDate || '',
        }
      })
      .sort((a, b) => b._sortDate.localeCompare(a._sortDate))
  }, [patients, patientSummaryMap])

  const activeList = useMemo(() => {
    if (cardTab === 'debtors') return debtorCards
    if (cardTab === 'recent') return recentCards
    return todayCards.length > 0 ? todayCards : recentCards
  }, [cardTab, todayCards, debtorCards, recentCards])

  const visibleCards = showAll ? activeList : activeList.slice(0, 4)

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return patients.slice(0, 8)
    return patients
      .filter((p) => {
        const full = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase()
        return (
          full.includes(q) ||
          (p.phone || '').includes(q) ||
          (p.file_number || '').toLowerCase().includes(q) ||
          (p.national_id || '').includes(q)
        )
      })
      .slice(0, 15)
  }, [patients, searchQuery])

  const allUrgentActions: Array<{
    id: DashboardQuickAction
    label: string
    icon: React.ReactNode
    tileCls: string
    iconBg: string
  }> = [
    {
      id: 'appointments',
      label: 'نوبت جدید',
      icon: <CalendarPlus size={22} className="text-sky-600" />,
      tileCls: 'bg-sky-50/70 border-sky-200/90 hover:border-sky-400',
      iconBg: 'bg-white shadow-sm',
    },
    {
      id: 'patients',
      label: 'ثبت پرونده',
      icon: <UserPlus size={22} className="text-teal-700" />,
      tileCls: 'bg-teal-50/70 border-teal-200/90 hover:border-teal-400',
      iconBg: 'bg-white shadow-sm',
    },
    {
      id: 'treatments',
      label: 'ثبت درمان',
      icon: <Stethoscope size={22} className="text-violet-600" />,
      tileCls: 'bg-violet-50/70 border-violet-200/90 hover:border-violet-400',
      iconBg: 'bg-white shadow-sm',
    },
    {
      id: 'billing',
      label: 'ثبت مالی',
      icon: <Wallet size={22} className="text-emerald-600" />,
      tileCls: 'bg-emerald-50/70 border-emerald-200/90 hover:border-emerald-400',
      iconBg: 'bg-white shadow-sm',
    },
    {
      id: 'implants',
      label: 'مراحل ایمپلنت',
      icon: <Anchor size={22} className="text-cyan-700" />,
      tileCls: 'bg-cyan-50/70 border-cyan-200/90 hover:border-cyan-400',
      iconBg: 'bg-white shadow-sm',
    },
    {
      id: 'lab',
      label: 'ثبت آزمایشگاه',
      icon: <FlaskConical size={22} className="text-pink-600" />,
      tileCls: 'bg-pink-50/70 border-pink-200/90 hover:border-pink-400',
      iconBg: 'bg-white shadow-sm',
    },
  ]

  const urgentOrder: Record<DashboardRole, DashboardQuickAction[]> = {
    manager: ['appointments', 'patients', 'treatments', 'billing', 'implants', 'lab'],
    doctor: ['treatments', 'implants', 'lab', 'appointments', 'patients', 'billing'],
    secretary: ['appointments', 'patients', 'billing', 'lab', 'treatments', 'implants'],
  }

  const urgentActions = urgentOrder[effectiveRole]
    .map((id) => allUrgentActions.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))

  const waitingTodayCount = useMemo(
    () => todayAppointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress').length,
    [todayAppointments],
  )

  return (
    <div data-testid="v2-dashboard-view">
      {/* iOS 26 Liquid Glass Floating Header */}
      <header className="sticky top-0 z-30 bg-[#F4F7F6]/85 backdrop-blur-xl border-b border-white/70 shadow-[0_1px_0_rgba(15,23,42,0.06)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-4xl mx-auto px-2 sm:px-3 h-15 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[19px] font-black text-slate-900 tracking-tight leading-tight truncate">
              مینادنت
            </h1>
            <p className="text-xs font-semibold text-slate-500 truncate mt-0.5 tabular-nums">
              {todayLabel}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="حساب کاربری و ورود"
              onClick={() => {
                h.tap()
                setAuthOpen(true)
              }}
              className="relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/80 border border-slate-200/80 text-slate-700 hover:bg-white flex items-center justify-center transition-all active:scale-95 cursor-pointer touch-manipulation"
            >
              <UserCircle size={21} />
              <span
                className={`absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full border border-white ${
                  effectiveRole === 'manager'
                    ? 'bg-violet-600'
                    : effectiveRole === 'doctor'
                      ? 'bg-sky-600'
                      : 'bg-emerald-600'
                }`}
              />
            </button>
            <button
              type="button"
              aria-label="جستجوی سریع"
              onClick={() => {
                h.tap()
                setSearchOpen(true)
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/80 border border-slate-200/80 text-slate-700 hover:bg-white flex items-center justify-center transition-all active:scale-95 cursor-pointer touch-manipulation"
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              aria-label="یادآوری‌ها"
              onClick={() => {
                h.tap()
                onQuickAction('reminders')
              }}
              className="relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/80 border border-slate-200/80 text-slate-700 hover:bg-white flex items-center justify-center transition-all active:scale-95 cursor-pointer touch-manipulation"
            >
              <Bell size={19} />
              {alertCount > 0 && (
                <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-xs font-black flex items-center justify-center leading-none tabular-nums">
                  {toPersianDigits(alertCount)}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label="به‌روزرسانی"
              onClick={() => {
                h.tap()
                onRefresh()
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-slate-600 hover:bg-white/70 flex items-center justify-center transition-all active:scale-95 cursor-pointer touch-manipulation"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <V2ActionMenu items={menuItems} ariaLabel="بخش‌های بیشتر" />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-1.5 sm:px-3 pt-2.5 space-y-2.5">
        {/* Compact Role Switcher (only Manager can preview other roles) */}
        {(!session || session.role === 'manager') && (
          <V2SegmentedTabs<DashboardRole>
            ariaLabel="نقش فعال داشبورد"
            value={effectiveRole}
            onChange={handleRoleChange}
            options={[
              { id: 'manager', label: 'مدیر' },
              { id: 'doctor', label: 'پزشک' },
              { id: 'secretary', label: 'منشی' },
            ]}
          />
        )}

        {/* 6 Urgent 1-Tap Actions (Full-width vivid 3×2 grid, bold labels, zero prose) */}
        <section
          aria-label="دسترسی‌های فوری"
          data-testid="v2-dashboard-urgent-grid"
          className="grid grid-cols-3 gap-1.5"
        >
          {urgentActions.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                h.transition()
                onQuickAction(act.id)
              }}
              className={`${act.tileCls} border rounded-2xl py-3 px-1.5 min-h-[82px] flex flex-col items-center justify-center gap-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] active:scale-[0.96] transition-all cursor-pointer touch-manipulation`}
            >
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${act.iconBg}`}>
                {act.icon}
              </span>
              <span className="text-xs font-black text-slate-900 leading-tight whitespace-nowrap">
                {act.label}
              </span>
            </button>
          ))}
        </section>

        {/* Compact Full-Width 2×2 Vivid KPI Cards (Role-Aware) */}
        <section aria-label="آمار روز" className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              h.select()
              onQuickAction('appointments')
            }}
            className="bg-white border border-slate-200/90 border-r-4 border-r-sky-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
          >
            <span className="text-xs font-bold text-slate-600 block">نوبت امروز</span>
            <span className="text-xl font-black text-sky-700 tabular-nums mt-0.5 block">
              {toPersianDigits(todayAppointments.length)}
            </span>
          </button>

          {effectiveRole === 'doctor' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  h.select()
                  setCardTab('today')
                }}
                className="bg-white border border-slate-200/90 border-r-4 border-r-amber-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span className="text-xs font-bold text-slate-600 block">در انتظار ویزیت</span>
                <span className="text-xl font-black text-amber-600 tabular-nums mt-0.5 block">
                  {toPersianDigits(waitingTodayCount)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  onQuickAction('treatments')
                }}
                className="bg-white border border-slate-200/90 border-r-4 border-r-violet-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span className="text-xs font-bold text-slate-600 block">درمان‌های ثبت‌شده</span>
                <span className="text-xl font-black text-violet-700 tabular-nums mt-0.5 block">
                  {toPersianDigits(treatments.length)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  onQuickAction('lab')
                }}
                className="bg-white border border-slate-200/90 border-r-4 border-r-pink-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span className="text-xs font-bold text-slate-600 block">لابراتوار فعال</span>
                <span className="text-xl font-black text-pink-700 tabular-nums mt-0.5 block">
                  {toPersianDigits(activeLabs)}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  h.select()
                  onQuickAction('billing')
                }}
                className="bg-white border border-slate-200/90 border-r-4 border-r-emerald-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span className="text-xs font-bold text-slate-600 block">دریافتی امروز (تومان)</span>
                <span className="text-xl font-black text-emerald-700 tabular-nums mt-0.5 block truncate">
                  {formatCurrency(todayRevenue)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  setCardTab('debtors')
                }}
                className={`bg-white border border-slate-200/90 border-r-4 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation ${
                  outstanding > 0 ? 'border-r-rose-500' : 'border-r-emerald-500'
                }`}
              >
                <span className="text-xs font-bold text-slate-600 block">مطالبات باز (تومان)</span>
                <span
                  className={`text-xl font-black tabular-nums mt-0.5 block truncate ${
                    outstanding > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(outstanding)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  h.select()
                  onQuickAction('lab')
                }}
                className="bg-white border border-slate-200/90 border-r-4 border-r-amber-500 rounded-2xl px-3 py-2.5 text-right active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span className="text-xs font-bold text-slate-600 block">چک و لابراتوار</span>
                <span className="text-xl font-black text-amber-600 tabular-nums mt-0.5 block">
                  {toPersianDigits(alertCount)}
                </span>
              </button>
            </>
          )}
        </section>

        {/* Tabs + Full-Width Colored-Strip Cards with Stacked Financials */}
        <section aria-label="کارت‌های کلینیکی" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1">
              <V2SegmentedTabs<DashCardTab>
                ariaLabel="فیلتر کارت‌های داشبورد"
                value={cardTab}
                onChange={(next) => {
                  h.select()
                  setShowAll(false)
                  setCardTab(next)
                }}
                options={[
                  { id: 'today', label: 'امروز', count: todayCards.length },
                  { id: 'debtors', label: 'بدهکاران', count: debtorCards.length },
                  { id: 'recent', label: 'آخرین‌ها', count: recentCards.length },
                ]}
              />
            </div>
          </div>

          {loading && visibleCards.length === 0 ? (
            <div className="space-y-2" aria-label="در حال بارگذاری" data-testid="v2-dashboard-skeleton">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200/90 border-r-[5px] border-r-slate-200 rounded-2xl p-3 animate-pulse"
                >
                  <div className="flex items-stretch justify-between gap-3">
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-32 bg-slate-200 rounded" />
                      <div className="h-3 w-40 bg-slate-100 rounded" />
                      <div className="h-3 w-28 bg-slate-100 rounded" />
                    </div>
                    <div className="w-[120px] space-y-2 pr-2.5 border-r border-slate-100">
                      <div className="h-5 w-16 bg-slate-200 rounded-full mr-auto" />
                      <div className="h-3 w-full bg-slate-100 rounded" />
                      <div className="h-3 w-full bg-slate-100 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : visibleCards.length === 0 ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl py-8 px-4 text-center">
              <p className="text-sm font-black text-slate-500">موردی ثبت نشده است</p>
            </div>
          ) : (
            <div className="space-y-1.5" data-testid="v2-dashboard-cards">
              {visibleCards.map((card) => {
                const phone = (card.patient.phone || '').replace(/\s+/g, '')
                const smsBody =
                  card.balance > 0
                    ? `سلام ${card.patientName} عزیز، یادآوری مانده حساب شما به مبلغ ${formatCurrency(card.balance)} تومان در مطب دندانپزشکی مینادنت.`
                    : `سلام ${card.patientName} عزیز، یادآوری ویزیت شما در مطب دندانپزشکی مینادنت.`
                const hasAnyFlag =
                  card.hasImplant || card.hasLab || card.hasCheque || card.hasInstallments
                return (
                  <div
                    key={card.key}
                    className={`w-full bg-white border border-slate-200/90 ${card.accentBar} hover:shadow-sm rounded-2xl px-3 py-2 text-right shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        h.transition()
                        onOpenPatient(card.patient)
                      }}
                      className="w-full text-right cursor-pointer touch-manipulation"
                    >
                      <div className="flex items-stretch justify-between gap-2.5">
                        {/* Right Side: Fixed File Number + Truncating Name + Tooth + Procedure + Doctor + Date */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              dir="ltr"
                              data-testid="v2-card-file-number"
                              className="shrink-0 w-[68px] text-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-black tabular-nums truncate"
                            >
                              {toPersianDigits(card.fileNumber)}
                            </span>
                            <span className="text-[14.5px] font-black text-slate-950 truncate flex-1 min-w-0">
                              {card.patientName}
                            </span>
                            {card.tooth && <V2PalmerTooth tooth={card.tooth} className="shrink-0" />}
                          </div>

                          <div className="text-xs font-bold text-slate-700 truncate">
                            {card.procedure} • {card.doctorName}
                          </div>

                          <div className="text-xs font-semibold text-slate-500 tabular-nums truncate">
                            {card.timeLabel ? `${toPersianDigits(card.timeLabel)} • ` : ''}
                            {card.dateLabel}
                          </div>
                        </div>

                        {/* Left Side: Math-Style Vertically Aligned Accounting (+ مبلغ / − پرداخت / = مانده) */}
                        <div className="shrink-0 w-[142px] pr-2.5 border-r border-slate-100 flex flex-col justify-center gap-0.5 text-xs tabular-nums">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-slate-500 whitespace-nowrap">+ مبلغ</span>
                            <span className="font-black text-slate-900 text-left">
                              {formatCurrency(card.totalAmount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-emerald-700 whitespace-nowrap">− پرداخت</span>
                            <span className="font-black text-emerald-700 text-left">
                              {formatCurrency(card.paidAmount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 pt-1 mt-0.5 border-t border-slate-200">
                            {card.balance > 0 ? (
                              <>
                                <span className="inline-flex items-center gap-0.5 font-black text-rose-600 whitespace-nowrap">
                                  <span>=</span>
                                  <ArrowDown size={12} />
                                  <span>بدهکار</span>
                                </span>
                                <span className="font-black text-rose-600 text-left">
                                  {formatCurrency(card.balance)}
                                </span>
                              </>
                            ) : card.balance < 0 ? (
                              <>
                                <span className="inline-flex items-center gap-0.5 font-black text-sky-700 whitespace-nowrap">
                                  <span>=</span>
                                  <ArrowUp size={12} />
                                  <span>بستانکار</span>
                                </span>
                                <span className="font-black text-sky-700 text-left">
                                  {formatCurrency(Math.abs(card.balance))}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="font-black text-emerald-700 whitespace-nowrap">= تسویه</span>
                                <span className="font-black text-emerald-700 text-left">۰</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* Compact Bottom Row: Borderless Pulsing Status Icons + Borderless Call & SMS */}
                    {(hasAnyFlag || phone) && (
                      <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-slate-100">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {card.hasImplant && (
                            <span title="ایمپلنت فعال" aria-label="ایمپلنت فعال" className="text-cyan-600 animate-pulse shrink-0">
                              <Anchor size={15} />
                            </span>
                          )}
                          {card.hasLab && (
                            <span title="سفارش لابراتوار" aria-label="سفارش لابراتوار" className="text-pink-600 animate-pulse shrink-0">
                              <FlaskConical size={15} />
                            </span>
                          )}
                          {card.hasCheque && (
                            <span title="چک ضمانت / در جریان" aria-label="چک ضمانت" className="text-amber-600 animate-pulse shrink-0">
                              <FileCheck2 size={15} />
                            </span>
                          )}
                          {card.hasInstallments && (
                            <span title="اقساط فعال" aria-label="اقساط فعال" className="text-violet-600 animate-pulse shrink-0">
                              <CreditCard size={15} />
                            </span>
                          )}
                        </div>

                        {phone && (
                          <div className="flex items-center gap-3 shrink-0">
                            <a
                              href={`tel:${phone}`}
                              aria-label="تماس"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                              }}
                              className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 text-xs font-extrabold touch-manipulation"
                            >
                              <Phone size={16} />
                              <span>تماس</span>
                            </a>
                            <a
                              href={`sms:${phone}?body=${encodeURIComponent(smsBody)}`}
                              aria-label="پیامک"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                              }}
                              className={`inline-flex items-center gap-1 text-xs font-extrabold touch-manipulation ${
                                card.balance > 0
                                  ? 'text-rose-600 hover:text-rose-700'
                                  : 'text-sky-700 hover:text-sky-800'
                              }`}
                            >
                              <MessageSquare size={16} />
                              <span>پیامک</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {activeList.length > 4 && (
            <button
              type="button"
              onClick={() => {
                h.tap()
                setShowAll((v) => !v)
              }}
              className="w-full min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 text-xs font-extrabold flex items-center justify-center gap-1 active:scale-[0.99] transition-all cursor-pointer touch-manipulation"
            >
              <span>
                {showAll
                  ? 'بستن'
                  : `مشاهده همه (${toPersianDigits(activeList.length)})`}
              </span>
              <ChevronLeft size={16} className={showAll ? 'rotate-90 transition-transform' : ''} />
            </button>
          )}
        </section>
      </main>

      {/* Fullscreen Instant Patient Search Sheet */}
      <V2Sheet
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false)
          setSearchQuery('')
        }}
        title="جستجوی سریع بیمار"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search
              size={18}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="نام، موبایل، کدملی یا شماره پرونده"
              className="w-full min-h-[48px] pr-10 pl-10 rounded-xl bg-slate-100 border border-slate-200 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="پاک کردن"
                onClick={() => setSearchQuery('')}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {searchResults.length === 0 ? (
              <p className="py-8 text-center text-sm font-bold text-slate-500">
                بیماری پیدا نشد
              </p>
            ) : (
              searchResults.map((pt) => {
                const fin = patientSummaryMap.get(pt.id)
                const bal = fin?.balance || 0
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => {
                      h.transition()
                      setSearchOpen(false)
                      setSearchQuery('')
                      onOpenPatient(pt)
                    }}
                    className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 text-right cursor-pointer touch-manipulation"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {`${pt.first_name || ''} ${pt.last_name || ''}`.trim() || 'بیمار'}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {toPersianDigits(pt.phone || pt.file_number || '—')}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-extrabold tabular-nums shrink-0 ${
                        bal > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {bal > 0 ? formatCurrency(bal) : 'تسویه'}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </V2Sheet>

      <V2AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        session={session}
        onSessionChange={handleSessionChange}
      />
    </div>
  )
}
