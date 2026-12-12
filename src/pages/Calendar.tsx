// Calendar.tsx — Unified Persian calendar command center: aggregates
// appointments, lab order deadlines, treatment-phase timelines, and
// implant surgery dates into one place, per the user's explicit request
// for this to be "مغز برنامه" (the brain of the app).
import { useState, useEffect, useCallback, useMemo } from 'react'
import { toothLabel } from '../lib/toothLabel'
import { useNavigate } from 'react-router-dom'
import {
  Calendar as CalIcon,
  Clock,
  FlaskConical,
  Layers,
  Bone,
  Users,
  CalendarPlus,
  DollarSign,
  BellRing,
  Stethoscope,
  RefreshCw,
  ShieldCheck,
  Plus,
} from 'lucide-react'
import {
  fetchAppointments,
  fetchLabOrders,
  fetchTreatmentPhases,
  fetchImplantCases,
  fetchPatients,
  fetchDoctors,
  fetchDoctorSchedules,
} from '../lib/api'
import { toJalaliStringPretty, toPersianDigits, toJalaliString, getHoliday, todayLocalISO } from '../lib/persianDate'
import { formatDoctorTitle } from '../lib/doctorName'
import { PersianCalendar } from '../components/PersianCalendar'
import { Card, EmptyState, Badge, Button } from '../components/ui'
import { ModuleHeader } from '../components/ModuleHeader'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { detectSpecialty } from '../lib/appointmentColorMap'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import type {
  AppointmentWithRelations,
  LabOrder,
  TreatmentPhase,
  ImplantCaseWithRelations,
  Patient,
  Doctor,
  DoctorSchedule,
} from '../types'

type CalEvent = {
  id: string
  date: string
  type: 'appointment' | 'lab_deadline' | 'phase' | 'implant_surgery'
  title: string
  subtitle: string
  status?: string
  patientId?: string
  doctorColorHex?: string
}

export default function CalendarPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [phases, setPhases] = useState<TreatmentPhase[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCaseWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [doctorSchedules, setDoctorSchedules] = useState<DoctorSchedule[]>([])
  const [selectedDate, setSelectedDate] = useState(todayLocalISO())

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [appts, labs, ph, impl, pats, docs, scs] = await Promise.all([
        fetchAppointments(),
        fetchLabOrders(),
        fetchTreatmentPhases(),
        fetchImplantCases(),
        fetchPatients(),
        fetchDoctors().catch(() => []),
        fetchDoctorSchedules().catch(() => []),
      ])
      setAppointments(appts)
      setLabOrders(labs as unknown as LabOrder[])
      setPhases(ph)
      setImplantCases(impl)
      setPatients(pats)
      setDoctors(docs)
      setDoctorSchedules(scs)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useDataRefresh(['appointments', 'lab_orders', 'treatments', 'patients'], () => loadData(true))
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  const patientName = useCallback(
    (id: string) => {
      const p = patients.find((pp) => pp.id === id)
      return p ? `${p.first_name} ${p.last_name}` : 'بیمار'
    },
    [patients]
  )

  // ── Build the unified event feed ────────────────────────────────
  const allEvents = useMemo(() => {
    const events: CalEvent[] = []
    for (const a of appointments) {
      if (a.status === 'cancelled') continue
      const specialty = a.type ? detectSpecialty(a.type).label : ''
      const unitText = a.unit?.name ? `یونیت ${a.unit.name}` : ''
      const doctorText = a.doctor?.name ? formatDoctorTitle(a.doctor.name) : ''
      const subtitleParts = [`ساعت ${toPersianDigits(a.start_time)}`]
      if (doctorText) subtitleParts.push(doctorText)
      if (unitText) subtitleParts.push(unitText)
      if (specialty) subtitleParts.push(specialty)

      events.push({
        id: `appt-${a.id}`,
        date: a.date,
        type: 'appointment',
        title: a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'نوبت',
        subtitle: subtitleParts.join(' — '),
        status: a.status,
        patientId: a.patient_id,
        doctorColorHex: a.doctor?.color || undefined,
      })
    }
    for (const l of labOrders) {
      if (!l.deadline || l.status === 'delivered' || l.status === 'cancelled') continue
      events.push({
        id: `lab-${l.id}`,
        date: l.deadline,
        type: 'lab_deadline',
        title: `مهلت لابراتوار — ${patientName(l.patient_id)}`,
        subtitle: l.work_type || 'کار لابراتوار',
        status: l.status,
        patientId: l.patient_id,
      })
    }
    for (const p of phases) {
      if (!p.end_date || p.status === 'completed') continue
      events.push({
        id: `phase-${p.id}`,
        date: p.end_date,
        type: 'phase',
        title: `پایان فاز ${toPersianDigits(p.phase_number)} — ${patientName(p.patient_id)}`,
        subtitle: p.title || 'فاز درمان',
        status: p.status,
        patientId: p.patient_id,
      })
    }
    for (const c of implantCases) {
      if (!c.surgery_date) continue
      events.push({
        id: `implant-${c.id}`,
        date: c.surgery_date,
        type: 'implant_surgery',
        title: `جراحی ایمپلنت — ${patientName(c.patient_id)}`,
        subtitle: `دندان ${c.tooth_number ? toothLabel(c.tooth_number) : '-'}`,
        status: c.stage || undefined,
        patientId: c.patient_id,
      })
    }
    return events
  }, [appointments, labOrders, patientName, phases, implantCases])

  const eventsOnSelectedDate = useMemo(
    () => allEvents.filter((e) => e.date === selectedDate).sort((a, b) => a.type.localeCompare(b.type)),
    [allEvents, selectedDate]
  )

  const highlightDates = useMemo(
    () => Array.from(new Set(allEvents.filter((e) => e.type !== 'appointment').map((e) => e.date))),
    [allEvents]
  )

  const selectedDayOfWeek = useMemo(() => {
    if (!selectedDate) return 0
    const [y, m, d] = selectedDate.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    return (dt.getDay() + 1) % 7
  }, [selectedDate])

  const weekdayNames = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']

  const onDutyDoctors = useMemo(() => {
    const activeDocs = doctors.filter((d) => d.is_active)
    return activeDocs.map((doc) => {
      const schedule = doctorSchedules.find(
        (s) => s.doctor_id === doc.id && s.day_of_week === selectedDayOfWeek && s.is_active
      )
      const apptCount = appointments.filter(
        (a) => a.date === selectedDate && a.doctor_id === doc.id && a.status !== 'cancelled'
      ).length
      return {
        doctor: doc,
        schedule,
        isOnDuty: !!schedule,
        apptCount,
      }
    })
  }, [doctors, doctorSchedules, selectedDayOfWeek, appointments, selectedDate])

  const eventTypeMeta: Record<CalEvent['type'], { icon: JSX.Element; color: string; label: string }> = {
    appointment: { icon: <CalIcon size={14} />, color: 'bg-amber-100 text-amber-700', label: 'نوبت' },
    lab_deadline: { icon: <FlaskConical size={14} />, color: 'bg-cyan-100 text-cyan-700', label: 'مهلت لابراتوار' },
    phase: { icon: <Layers size={14} />, color: 'bg-violet-100 text-violet-700', label: 'فاز درمان' },
    implant_surgery: { icon: <Bone size={14} />, color: 'bg-blue-100 text-blue-700', label: 'جراحی ایمپلنت' },
  }

  // Every event carries patientId — routing to that specific patient's
  // file (where their appointments/lab work/implant cases are all
  // visible in context) is a real destination, unlike dumping someone on
  // the generic module list and making them search for the one record
  // they tapped. True per-record deep-linking (e.g. straight into one
  // specific lab order's edit view) would need each destination page to
  // support opening a record by id from the URL, which none of them do
  // yet — this is the meaningful improvement achievable without that.
  const eventTarget = (e: CalEvent): string => (e.patientId ? `/patients/${e.patientId}` : '/patients')

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-80 rounded-2xl" />
      </div>
    )
  }

  return (
    <div
      ref={ptr.containerRef}
      className="w-full flex flex-col justify-start gap-2.5 sm:gap-3 select-text"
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
            ? 'در حال به‌روزرسانی تقویم...'
            : ptr.pullDistance > 60
              ? 'رها کنید برای تازه‌سازی'
              : 'به پایین بکشید...'}
        </span>
      </div>

      {/* Bolt Dental Care Calendar Header Card (.glass-card) — compact on mobile so calendar sits above the fold */}
      <div
        data-testid="floot-calendar-hero"
        className="glass-card relative overflow-hidden p-3 sm:p-4"
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-lg flex items-center justify-center text-white shrink-0">
              <CalIcon size={18} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-black text-slate-800 dark:text-white tracking-tight truncate">
                  تقویم جامع کلینیک
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>هماهنگ با شیفت‌های کاری</span>
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                همه‌ی نوبت‌ها، مهلت‌های لابراتوار، جراحی‌های ایمپلنت و رویدادهای درمانی در تقویم خورشیدی
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                h.tap()
                navigate('/appointments', { state: { quickStartDate: selectedDate, openWizard: true } })
              }}
              className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black text-xs shadow-md shadow-purple-950/30 press-scale cursor-pointer flex items-center justify-center gap-1 shrink-0 touch-manipulation whitespace-nowrap"
            >
              <span>+ نوبت جدید</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dentify Pro Tinted Pastel Metric Capsules — stack cleanly on 360px phones so numbers never collide with labels */}
      <div
        data-testid="calendar-quick-stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3"
      >
        <div className="p-2.5 sm:p-3 rounded-2xl bg-purple-100/90 text-purple-950 dark:bg-purple-950/60 dark:text-purple-200 border border-purple-200/60 dark:border-purple-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 shadow-xs min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-purple-900 dark:text-purple-300 truncate">
            <span className="sm:hidden">رویدادها</span>
            <span className="hidden sm:inline">کل رویدادهای تقویم</span>
          </span>
          <span className="text-sm sm:text-base font-black font-mono tabular-nums whitespace-nowrap">{toPersianDigits(allEvents.length)} رویداد</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-2xl bg-teal-100/90 text-teal-950 dark:bg-teal-950/60 dark:text-teal-200 border border-teal-200/60 dark:border-teal-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 shadow-xs min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-teal-900 dark:text-teal-300 truncate">
            <span className="sm:hidden">نوبت‌ها</span>
            <span className="hidden sm:inline">نوبت‌های بیماران</span>
          </span>
          <span className="text-sm sm:text-base font-black font-mono tabular-nums whitespace-nowrap">{toPersianDigits(appointments.length)} نوبت</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-2xl bg-amber-100/90 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 shadow-xs min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-amber-900 dark:text-amber-300 truncate">
            <span className="sm:hidden">لابراتوار</span>
            <span className="hidden sm:inline">کارهای لابراتوار</span>
          </span>
          <span className="text-sm sm:text-base font-black font-mono tabular-nums whitespace-nowrap">{toPersianDigits(labOrders.length)} سفارش</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-2xl bg-rose-100/90 text-rose-950 dark:bg-rose-950/60 dark:text-rose-200 border border-rose-200/60 dark:border-rose-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 shadow-xs min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-rose-900 dark:text-rose-300 truncate">
            <span className="sm:hidden">ایمپلنت‌ها</span>
            <span className="hidden sm:inline">جراحی‌های ایمپلنت</span>
          </span>
          <span className="text-sm sm:text-base font-black font-mono tabular-nums whitespace-nowrap">{toPersianDigits(implantCases.length)} کیس</span>
        </div>
      </div>

      {/* Quick access pills rail — hidden on mobile (<640px) since bottom dock already provides navigation, bringing calendar above the fold */}
      <div
        data-testid="floot-calendar-pills"
        className="hidden sm:flex items-center gap-2 overflow-x-auto dock-scroll scroll-fade-x pb-1 -mx-1 px-1"
      >
        {[
          { path: '/appointments', label: 'نوبت‌دهی', icon: <CalendarPlus size={14} className="text-purple-600 dark:text-purple-400" /> },
          { path: '/patients', label: 'بیماران', icon: <Users size={14} className="text-sky-600 dark:text-sky-400" /> },
          { path: '/billing', label: 'مالی', icon: <DollarSign size={14} className="text-emerald-600 dark:text-emerald-400" /> },
          { path: '/laboratory', label: 'لابراتوار', icon: <FlaskConical size={14} className="text-amber-600 dark:text-amber-400" /> },
          { path: '/implants', label: 'ایمپلنت', icon: <Bone size={14} className="text-rose-600 dark:text-rose-400" /> },
          { path: '/reminders', label: 'یادآوری‌ها', icon: <BellRing size={14} className="text-lime-600 dark:text-lime-400" /> },
        ].map((m) => (
          <button
            key={m.path}
            onClick={() => {
              h.tap()
              navigate(m.path)
            }}
            className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-purple-300 dark:hover:border-purple-700 shrink-0 active:scale-95 transition-all-smooth cursor-pointer shadow-2xs touch-manipulation"
          >
            {m.icon} <span>{m.label}</span>
          </button>
        ))}
      </div>

      {/* Section Subheader */}
      <div
        data-testid="floot-calendar-section-header"
        className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-slate-800"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">نمای تقویم خورشیدی و رخدادها</h2>
          <span className="px-2.5 py-0.5 rounded-full text-2xs font-black bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800">
            {toJalaliStringPretty(selectedDate)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            h.tap()
            navigate('/appointments', { state: { quickStartDate: selectedDate, openWizard: true } })
          }}
          data-testid="calendar-quick-add"
          className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-700 flex items-center gap-1 cursor-pointer press-scale"
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>ثبت نوبت</span>
        </button>
      </div>

      <PersianCalendar
        selectedDate={selectedDate}
        onDateSelect={(d) => {
          h.select()
          chimes.playPop()
          setSelectedDate(d)
        }}
        appointments={allEvents
          .filter((e) => e.type === 'appointment')
          .map((e) => ({ date: e.date, status: e.status || 'scheduled' }))}
        highlightDates={highlightDates}
      />

      {/* کشیک و وضعیت حضور پزشکان */}
      {onDutyDoctors.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Stethoscope size={14} className="text-primary-600" />
              کشیک و شیفت پزشکان در {weekdayNames[selectedDayOfWeek]} ({toJalaliStringPretty(selectedDate)})
            </h2>
            <span className="text-xs text-slate-400">
              {toPersianDigits(onDutyDoctors.filter((d) => d.isOnDuty).length)} پزشک حاضر
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {onDutyDoctors.map(({ doctor, schedule, isOnDuty, apptCount }) => (
              <Card
                key={doctor.id}
                className={`p-3 border transition-all-smooth ${
                  isOnDuty
                    ? 'border-emerald-200/70 bg-gradient-to-br from-white to-emerald-50/20 dark:from-slate-800 dark:to-emerald-950/10'
                    : 'border-slate-200/50 bg-white dark:bg-slate-800 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                      style={{ backgroundColor: doctor.color || '#0ea5e9' }}
                    >
                      {doctor.name?.slice(0, 1) || 'د'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                        دکتر {(doctor.name || '').replace(/^(دکتر\s+)+/g, '')}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{doctor.specialty || 'دندانپزشک'}</p>
                    </div>
                  </div>
                  {isOnDuty ? <Badge color="emerald">حاضر در شیفت</Badge> : <Badge color="slate">عدم حضور</Badge>}
                </div>

                {isOnDuty && schedule && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1 font-medium">
                      <Clock size={12} className="text-slate-400" />
                      {toPersianDigits(schedule.start_time)} تا {toPersianDigits(schedule.end_time)}
                    </span>
                    <span className="text-slate-500">{toPersianDigits(apptCount)} نوبت رزرو شده</span>
                  </div>
                )}

                {isOnDuty && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      h.tap()
                      navigate('/appointments', {
                        state: {
                          quickStartDate: selectedDate,
                          quickStartDoctorId: doctor.id,
                          openWizard: true,
                        },
                      })
                    }}
                    className="w-full mt-2 text-xs flex items-center justify-center gap-1 bg-primary-50 text-primary-700 hover:bg-primary-100 border-primary-200"
                  >
                    <CalendarPlus size={14} /> ثبت نوبت با دکتر {(doctor.name || '').replace(/^(دکتر\s+)+/g, '')}
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
          رویدادهای {toJalaliStringPretty(selectedDate)}
          {getHoliday(toJalaliString(selectedDate)) && (
            <span className="status-pill bg-error-50 text-error-600">{getHoliday(toJalaliString(selectedDate))}</span>
          )}
        </h2>

        {eventsOnSelectedDate.length === 0 ? (
          <Card className="p-4">
            <EmptyState icon={<CalIcon size={56} />} title="رویدادی در این روز نیست" />
          </Card>
        ) : (
          <div className="space-y-2">
            {eventsOnSelectedDate.map((e) => {
              const meta = eventTypeMeta[e.type]
              return (
                <Card key={e.id} className="p-3 cursor-pointer hover:shadow-md transition-all-smooth">
                  <div
                    className="flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-primary-400 rounded-xl"
                    role="button"
                    tabIndex={0}
                    aria-label={e.title || meta.label}
                    onClick={() => navigate(eventTarget(e))}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault()
                        navigate(eventTarget(e))
                      }
                    }}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${e.doctorColorHex ? '' : meta.color}`}
                      style={
                        e.doctorColorHex ? { background: `${e.doctorColorHex}22`, color: e.doctorColorHex } : undefined
                      }
                    >
                      {meta.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{e.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{e.subtitle}</p>
                    </div>
                    <Badge color="slate">{meta.label}</Badge>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
