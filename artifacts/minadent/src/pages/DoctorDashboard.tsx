// DoctorDashboard.tsx — "داشبورد اختصاصی پزشک": A focused, world-class operational view
// for the dentist in the operatory / mobile clinic app. Standardized to ISO/IEC 25010 & WCAG 2.2 AA.
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar, Users, Wallet, Stethoscope, ChevronLeft, Clock, Phone,
  AlertCircle, CheckCircle2, FlaskConical, Pill, ScanLine, FileText,
  ArrowUpRight, Sparkles, Armchair, Bell, User, RefreshCw, Activity,
} from 'lucide-react'
import {
  fetchAppointments, fetchTreatments, fetchWaitingList, fetchLabOrders,
  fetchPatients, updateAppointment, updateWaitingEntry,
} from '../lib/api'
import {
  toJalaliStringPretty, toPersianDigits, formatCurrency, timeParts,
} from '../lib/persianDate'
import { Card, Badge, Button, EmptyState, showToast } from '../components/ui'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { toothLabel } from '../lib/toothLabel'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import {
  computeWaitingTimeMinutes, formatWaitingTime, announcePatientCall,
} from '../lib/operatoryWorkflow'
import { tileThemes, getHashColor } from '../lib/colors'
import type {
  AppointmentWithRelations, Treatment, WaitingListEntry, LabOrder, Patient,
} from '../types'

interface DoctorDashboardProps {
  doctorId: string
  doctorName: string
}

type QuickFilter = 'all' | 'in_chair' | 'waiting' | 'confirmed' | 'completed' | 'lab'

export default function DoctorDashboard({ doctorId, doctorName }: DoctorDashboardProps) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Core Data
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [waitingList, setWaitingList] = useState<WaitingListEntry[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [patients, setPatients] = useState<Patient[]>([])

  // Quick Filter Rail
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all')

  // Patient Lookup Map
  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    patients.forEach((p) => {
      if (p.id) map.set(p.id, p)
    })
    return map
  }, [patients])

  // Data Loading
  const loadData = useCallback(async () => {
    try {
      const [appts, trts, wait, labs, pats] = await Promise.all([
        fetchAppointments(),
        fetchTreatments(),
        fetchWaitingList(),
        fetchLabOrders(),
        fetchPatients(),
      ])

      setAppointments(appts.filter((a) => a.doctor_id === doctorId))
      setTreatments(trts.filter((t) => t.doctor_id === doctorId))
      setWaitingList(
        wait.filter(
          (w) => w.doctor_id === doctorId && (w.status === 'waiting' || w.status === 'in_chair'),
        ),
      )
      setLabOrders(
        (labs as unknown as LabOrder[]).filter(
          (l) => l.doctor_id === doctorId && l.status !== 'delivered' && l.status !== 'cancelled',
        ),
      )
      setPatients(pats)
    } catch (err) {
      console.error('Error loading doctor dashboard data:', err)
      showToast('error', 'خطا در بارگذاری اطلاعات پزشک')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [doctorId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Real-time synchronization
  useDataRefresh(['appointments', 'treatments', 'waiting_list', 'lab_orders', 'patients'], loadData)

  // Pull to refresh support
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Date Markers
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const monthStart = useMemo(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
    [],
  )

  // Metrics
  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === todayStr && a.status !== 'cancelled')
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    [appointments, todayStr],
  )

  const waitingPatients = useMemo(
    () => waitingList.filter((w) => w.status === 'waiting'),
    [waitingList],
  )

  const inChairAppointments = useMemo(
    () => todayAppointments.filter((a) => a.status === 'in_chair'),
    [todayAppointments],
  )

  const completedToday = useMemo(
    () => todayAppointments.filter((a) => a.status === 'completed'),
    [todayAppointments],
  )

  const monthProduction = useMemo(
    () =>
      treatments
        .filter((t) => (t.created_at || '').slice(0, 10) >= monthStart && t.status !== 'cancelled')
        .reduce((sum, t) => sum + (t.total_price || 0), 0),
    [treatments, monthStart],
  )

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    switch (quickFilter) {
      case 'in_chair':
        return todayAppointments.filter((a) => a.status === 'in_chair')
      case 'waiting':
        return todayAppointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed')
      case 'confirmed':
        return todayAppointments.filter((a) => a.status === 'confirmed')
      case 'completed':
        return todayAppointments.filter((a) => a.status === 'completed')
      case 'all':
      default:
        return todayAppointments
    }
  }, [todayAppointments, quickFilter])

  // Call patient to operatory chair
  const handleCallPatient = async (entry: WaitingListEntry) => {
    h.success()
    chimes.playSuccess()

    const p = entry.patient_id ? patientMap.get(entry.patient_id) : null
    const patientName = p ? `${p.first_name} ${p.last_name}` : 'بیمار محترم'

    // Announce via lounge TV speakers
    announcePatientCall({
      patientName,
      doctorName: `دکتر ${doctorName}`,
      turnNumber: entry.priority,
      fileNumber: p?.file_number,
    })

    try {
      await updateWaitingEntry(entry.id, { status: 'in_chair' })
      showToast('success', `${patientName} به یونیت فراخوانده شد`)
      await loadData()
    } catch {
      showToast('error', 'خطا در ثبت تغییر وضعیت به یونیت')
    }
  }

  // Complete current appointment
  const handleCompleteAppointment = async (apptId: string) => {
    h.success()
    chimes.playSuccess()
    try {
      await updateAppointment(apptId, { status: 'completed' })
      showToast('success', 'ویزیت و نوبت بیمار تکمیل شد')
      await loadData()
    } catch {
      showToast('error', 'خطا در ثبت تکمیل نوبت')
    }
  }

  // Helper for patient avatar
  const getInitials = (firstName?: string | null, lastName?: string | null) => {
    const f = (firstName || '').trim()[0] || ''
    const l = (lastName || '').trim()[0] || ''
    return (f + (l ? ' ' + l : '')).trim() || 'ب'
  }

  const statusLabels: Record<string, { label: string; color: string }> = {
    scheduled: { label: 'در انتظار', color: 'slate' },
    confirmed: { label: 'تایید شده', color: 'primary' },
    in_chair: { label: 'روی صندلی', color: 'warning' },
    completed: { label: 'تکمیل شد', color: 'success' },
    cancelled: { label: 'لغو شد', color: 'error' },
    no_show: { label: 'عدم حضور', color: 'error' },
  }

  if (loading) {
    return (
      <div className="space-y-4 p-2" aria-busy="true">
        <div className="skeleton h-24 rounded-3xl" />
        <div className="grid grid-cols-2 gap-3">
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-28 rounded-2xl" />
        </div>
        <div className="skeleton h-48 rounded-2xl" />
      </div>
    )
  }

  return (
    <div
      ref={ptr.containerRef}
      className="space-y-5 transition-all-smooth"
      style={{ paddingBottom: 'calc(7rem + env(safe-area-inset-bottom, 0px))' }}
    >
      {/* Pull To Refresh Animation Banner */}
      <div
        className="overflow-hidden transition-all duration-200 flex items-center justify-center text-xs text-primary-600 dark:text-primary-400 font-bold"
        style={{
          height: `${ptr.pullDistance}px`,
          opacity: Math.min(ptr.pullDistance / 50, 1),
        }}
      >
        <span className="flex items-center gap-2">
          <RefreshCw
            size={14}
            className={`transition-transform duration-200 ${
              ptr.isRefreshing ? 'animate-spin' : ptr.pullDistance > 60 ? 'rotate-180' : ''
            }`}
          />
          {ptr.isRefreshing
            ? 'در حال به‌روزرسانی نوبت‌ها...'
            : ptr.pullDistance > 60
              ? 'رها کنید برای تازه‌سازی'
              : 'به پایین بکشید...'}
        </span>
      </div>

      {/* Hero Doctor Header */}
      <div className="flex items-center justify-between gap-3 bg-gradient-to-l from-primary-500/10 via-slate-50 to-white dark:from-primary-950/20 dark:via-slate-900 dark:to-slate-900/60 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-700 text-white flex items-center justify-center font-black text-lg shadow-md shrink-0">
            {doctorName.trim().slice(0, 2) || 'دک'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-2xs font-extrabold text-primary-600 dark:text-primary-400 bg-primary-100/70 dark:bg-primary-900/40 px-2 py-0.5 rounded-full">
                میز کار پزشک
              </span>
              <span className="text-3xs text-slate-400 font-mono">
                {toPersianDigits(todayAppointments.length)} ویزیت امروز
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 truncate mt-0.5">
              دکتر {doctorName}
            </h1>
            <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Clock size={12} className="text-slate-400" />
              <span>{toJalaliStringPretty(todayStr)}</span>
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            h.tap()
            setRefreshing(true)
            loadData()
          }}
          disabled={refreshing}
          className="p-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-primary-600 transition-all-smooth press-scale shadow-sm shrink-0"
          title="تازه‌سازی نوبت‌ها"
          aria-label="تازه‌سازی"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin text-primary-500' : ''} />
        </button>
      </div>

      {/* 4 Top KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: نوبت‌های امروز */}
        <Card
          className="p-3.5 cursor-pointer hover:card-shadow-sm transition-all-smooth press-scale relative overflow-hidden"
          onClick={() => {
            h.tap()
            setQuickFilter('all')
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center">
              <Calendar size={16} />
            </div>
            <span className="text-3xs font-bold text-slate-400">
              {toPersianDigits(completedToday.length)} تکمیل
            </span>
          </div>
          <p className="text-2xs font-bold text-slate-500 dark:text-slate-400">نوبت‌های امروز</p>
          <p className="text-xl font-black text-slate-800 dark:text-slate-100 mt-0.5">
            {toPersianDigits(todayAppointments.length)}
          </p>
        </Card>

        {/* Metric 2: بیماران در صف انتظار */}
        <Card
          className={`p-3.5 cursor-pointer hover:card-shadow-sm transition-all-smooth press-scale relative overflow-hidden ${
            waitingPatients.length > 0
              ? 'border-amber-300 dark:border-amber-700 bg-amber-50/20 dark:bg-amber-950/10'
              : ''
          }`}
          onClick={() => {
            h.tap()
            setQuickFilter('waiting')
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Armchair size={16} />
            </div>
            {waitingPatients.length > 0 && (
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
              </span>
            )}
          </div>
          <p className="text-2xs font-bold text-slate-500 dark:text-slate-400">در اتاق انتظار</p>
          <p className="text-xl font-black text-slate-800 dark:text-slate-100 mt-0.5">
            {toPersianDigits(waitingPatients.length)}
          </p>
        </Card>

        {/* Metric 3: کارکرد ماه جاری */}
        <Card
          className="p-3.5 cursor-pointer hover:card-shadow-sm transition-all-smooth press-scale relative overflow-hidden"
          onClick={() => {
            h.tap()
            navigate('/billing')
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet size={16} />
            </div>
            <span className="text-3xs text-emerald-600 font-bold">تومان</span>
          </div>
          <p className="text-2xs font-bold text-slate-500 dark:text-slate-400">کارکرد این ماه</p>
          <p className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 mt-0.5 truncate">
            {formatCurrency(monthProduction)}
          </p>
        </Card>

        {/* Metric 4: پروتز و لابراتوار */}
        <Card
          className="p-3.5 cursor-pointer hover:card-shadow-sm transition-all-smooth press-scale relative overflow-hidden"
          onClick={() => {
            h.tap()
            setQuickFilter('lab')
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <FlaskConical size={16} />
            </div>
            <span className="text-3xs font-bold text-slate-400">در گردش</span>
          </div>
          <p className="text-2xs font-bold text-slate-500 dark:text-slate-400">کارهای لابراتوار</p>
          <p className="text-xl font-black text-slate-800 dark:text-slate-100 mt-0.5">
            {toPersianDigits(labOrders.length)}
          </p>
        </Card>
      </div>

      {/* Quick Status Filter Rail (Horizontal Scroll with Dock-Scroll) */}
      <div className="flex items-center gap-1.5 overflow-x-auto dock-scroll pb-1 -mx-1 px-1">
        {[
          { key: 'all' as QuickFilter, label: 'همه نوبت‌ها', count: todayAppointments.length },
          { key: 'in_chair' as QuickFilter, label: 'روی صندلی', count: inChairAppointments.length },
          { key: 'waiting' as QuickFilter, label: 'در انتظار', count: waitingPatients.length },
          {
            key: 'confirmed' as QuickFilter,
            label: 'تایید شده',
            count: todayAppointments.filter((a) => a.status === 'confirmed').length,
          },
          { key: 'completed' as QuickFilter, label: 'تکمیل شده', count: completedToday.length },
          { key: 'lab' as QuickFilter, label: 'کارهای لابراتوار', count: labOrders.length },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => {
              h.select()
              setQuickFilter(item.key)
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all-smooth flex items-center gap-1.5 press-scale ${
              quickFilter === item.key
                ? 'bg-primary-600 text-white shadow-sm ring-2 ring-primary-400/30'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
            }`}
          >
            <span>{item.label}</span>
            <span
              className={`text-3xs px-1.5 py-0.2 rounded-full font-mono ${
                quickFilter === item.key
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-500'
              }`}
            >
              {toPersianDigits(item.count)}
            </span>
          </button>
        ))}
      </div>

      {/* Active In-Clinic Waiting Queue (Shown if patients waiting and not in lab view) */}
      {waitingPatients.length > 0 && quickFilter !== 'lab' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Armchair size={15} className="text-amber-500" />
              بیماران حاضر در سالن انتظار مطب
            </h2>
            <span className="text-2xs text-amber-600 dark:text-amber-400 font-bold">
              {toPersianDigits(waitingPatients.length)} بیمار منتظر فراخوان
            </span>
          </div>

          <div className="space-y-2">
            {waitingPatients.map((entry) => {
              const p = entry.patient_id ? patientMap.get(entry.patient_id) : null
              const waitMins = computeWaitingTimeMinutes(entry.created_at)
              return (
                <Card
                  key={entry.id}
                  className="p-3 bg-gradient-to-r from-amber-50/50 to-white dark:from-amber-950/15 dark:to-slate-800 border-amber-200/80 dark:border-amber-800/60 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                      {getInitials(p?.first_name, p?.last_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
                          {p ? `${p.first_name} ${p.last_name}` : 'بیمار بدون نام'}
                        </p>
                        {p?.file_number && (
                          <span className="text-3xs font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded-md">
                            #{toPersianDigits(p.file_number)}
                          </span>
                        )}
                      </div>
                      <p className="text-2xs text-amber-700 dark:text-amber-400 font-medium mt-0.5 flex items-center gap-2">
                        <span>زمان انتظار: {formatWaitingTime(waitMins)}</span>
                        {entry.notes && (
                          <span className="text-slate-400 truncate max-w-[200px]">
                            • {entry.notes}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    {p?.id && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${p.id}`)
                        }}
                        className="text-2xs py-1.5 px-3 min-h-[36px] touch-manipulation cursor-pointer"
                      >
                        پرونده بیمار
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => handleCallPatient(entry)}
                      className="text-2xs py-1.5 px-3.5 min-h-[36px] bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center gap-1.5 shadow-sm touch-manipulation cursor-pointer"
                    >
                      <Bell size={14} />
                      فراخوان به یونیت
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Main Content: Lab Orders View OR Appointments View */}
      {quickFilter === 'lab' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <FlaskConical size={16} className="text-primary-500" />
              کارهای در انتظار لابراتوار ({toPersianDigits(labOrders.length)})
            </h2>
            <button
              onClick={() => {
                h.tap()
                navigate('/laboratory')
              }}
              className="text-xs text-primary-600 hover:underline flex items-center gap-0.5 font-bold"
            >
              مدیریت لابراتوار <ChevronLeft size={14} />
            </button>
          </div>

          {labOrders.length === 0 ? (
            <Card className="p-8 text-center">
              <EmptyState
                icon={<FlaskConical size={48} />}
                title="سفارش لابراتوار بازی وجود ندارد"
                description="تمام کارهای ارسالی به لابراتوار تحویل شده یا لغو شده‌اند."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {labOrders.map((l) => {
                const p = l.patient_id ? patientMap.get(l.patient_id) : null
                return (
                  <Card
                    key={l.id}
                    className="p-3.5 hover:card-shadow-sm transition-all-smooth cursor-pointer press-scale border-slate-200/80 dark:border-slate-800"
                    onClick={() => {
                      h.tap()
                      navigate('/laboratory')
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {getInitials(p?.first_name, p?.last_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                            {p ? `${p.first_name} ${p.last_name}` : 'بیمار'}
                          </p>
                          <p className="text-2xs text-slate-500 truncate mt-0.5">
                            {l.work_type || 'پروتز'}
                            {l.tooth_number ? ` (دندان ${toothLabel(l.tooth_number)})` : ''}
                          </p>
                        </div>
                      </div>
                      <Badge color="warning">{l.status === 'in_progress' ? 'در حال ساخت' : 'سفارش داده شده'}</Badge>
                    </div>

                    {l.deadline && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-2xs text-slate-500">
                        <span>موعد تحویل:</span>
                        <span className="font-bold text-primary-600 dark:text-primary-400">
                          {toJalaliStringPretty(l.deadline)}
                        </span>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Calendar size={16} className="text-primary-500" />
              نوبت‌های امروز ({toPersianDigits(filteredAppointments.length)})
            </h2>
            <button
              onClick={() => {
                h.tap()
                navigate('/appointments')
              }}
              className="text-xs text-primary-600 hover:underline flex items-center gap-0.5 font-bold"
            >
              مشاهده تقویم کامل <ChevronLeft size={14} />
            </button>
          </div>

          {filteredAppointments.length === 0 ? (
            <Card className="p-8 text-center">
              <EmptyState
                icon={<Calendar size={48} />}
                title="نوبتی در این فیلتر ثبت نشده است"
                description="می‌توانید فیلتر را تغییر دهید یا نوبت جدیدی در تقویم ثبت نمایید."
              />
            </Card>
          ) : (
            <div className="space-y-2.5">
              {filteredAppointments.map((a) => {
                const p = a.patient_id ? patientMap.get(a.patient_id) || a.patient : a.patient
                const meta = statusLabels[a.status] || { label: a.status, color: 'slate' }
                return (
                  <Card
                    key={a.id}
                    className="p-3.5 hover:card-shadow-sm transition-all-smooth cursor-pointer press-scale border-slate-200/80 dark:border-slate-800"
                    onClick={() => {
                      h.select()
                      chimes.playPop()
                      if (a.patient_id) navigate(`/patients/${a.patient_id}`)
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Time Badge */}
                        <div className="w-11 h-11 rounded-2xl bg-primary-50 dark:bg-primary-950/40 border border-primary-200/60 dark:border-primary-800/40 flex flex-col items-center justify-center shrink-0">
                          <Clock size={12} className="text-primary-500" />
                          <span className="text-3xs font-extrabold text-primary-700 dark:text-primary-300 font-mono mt-0.5">
                            {timeParts(a.start_time).clock || a.start_time || '--:--'}
                          </span>
                        </div>

                        {/* Patient Initials Avatar & Info */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                            {getInitials(p?.first_name, p?.last_name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                                {p ? `${p.first_name} ${p.last_name}` : 'بیمار'}
                              </p>
                              {p?.file_number && (
                                <span className="text-3xs font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded-md">
                                  #{toPersianDigits(p.file_number)}
                                </span>
                              )}
                            </div>
                            <p className="text-2xs text-slate-500 truncate mt-0.5 flex items-center gap-2">
                              <span>{a.type || 'ویزیت عمومی'}</span>
                              {a.unit?.name && (
                                <span className="text-slate-400">• یونیت {a.unit.name}</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Status & Quick Action Buttons */}
                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {p?.phone && (
                          <a
                            href={`tel:${p.phone}`}
                            onClick={() => h.tap()}
                            className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-primary-50 dark:hover:bg-primary-950/40 hover:text-primary-600 transition-all-smooth press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation cursor-pointer"
                            title="تماس تلفنی با بیمار"
                            aria-label="تماس تلفنی"
                          >
                            <Phone size={15} />
                          </a>
                        )}

                        <Badge color={meta.color}>{meta.label}</Badge>

                        {a.status === 'in_chair' && (
                          <Button
                            size="sm"
                            onClick={() => handleCompleteAppointment(a.id)}
                            className="text-2xs py-1.5 px-3 min-h-[36px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shadow-sm touch-manipulation cursor-pointer"
                          >
                            <CheckCircle2 size={14} />
                            اتمام درمان
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Sterile Glove-Friendly Touch Grid (Fast Operatory Tool Launchpad) */}
      <div className="space-y-2 pt-2">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
          دسترسی سریع بخش‌های درمانی
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => {
              h.tap()
              chimes.playPop()
              navigate('/treatments')
            }}
            className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-right hover:border-primary-300 dark:hover:border-primary-700 transition-all-smooth press-scale shadow-sm flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 flex items-center justify-center shrink-0">
              <Stethoscope size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                ثبت درمان
              </p>
              <p className="text-3xs text-slate-400 truncate">اقدامات بالینی</p>
            </div>
          </button>

          <button
            onClick={() => {
              h.tap()
              chimes.playPop()
              navigate('/prescriptions')
            }}
            className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-right hover:border-fuchsia-300 dark:hover:border-fuchsia-700 transition-all-smooth press-scale shadow-sm flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-600 flex items-center justify-center shrink-0">
              <Pill size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                صدور نسخه
              </p>
              <p className="text-3xs text-slate-400 truncate">دارو و پروتکل</p>
            </div>
          </button>

          <button
            onClick={() => {
              h.tap()
              chimes.playPop()
              navigate('/radiology')
            }}
            className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-right hover:border-pink-300 dark:hover:border-pink-700 transition-all-smooth press-scale shadow-sm flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-600 flex items-center justify-center shrink-0">
              <ScanLine size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                رادیولوژی
              </p>
              <p className="text-3xs text-slate-400 truncate">گرافی و عکس‌ها</p>
            </div>
          </button>

          <button
            onClick={() => {
              h.tap()
              chimes.playPop()
              navigate('/patients')
            }}
            className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-right hover:border-emerald-300 dark:hover:border-emerald-700 transition-all-smooth press-scale shadow-sm flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <Users size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                پرونده‌ها
              </p>
              <p className="text-3xs text-slate-400 truncate">سوابق بالینی</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  )
}
