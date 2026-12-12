// src/pages/WaitingRoomDisplay.tsx — Public Waiting Room Lounge TV & Patient Call Display Mode
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Volume2,
  Maximize2,
  Minimize2,
  Clock,
  Calendar,
  CheckCircle2,
  User,
  Armchair,
  Sparkles,
  Shield,
  BellRing,
  VolumeX,
} from 'lucide-react'
import { fetchWaitingRoomData, type WaitingRoomAppointment } from '../lib/waitingRoomData'
import { useClinicDate } from '../lib/clinicDate'
import { useDataRefresh } from '../lib/realtimeSync'
import { Doctor, Unit } from '../types'
import { toJalaliStringPretty, toPersianDigits, formatTime } from '../lib/persianDate'
import { formatDoctorTitle } from '../lib/doctorName'

function formatWaitingClock(raw?: string | null): string {
  if (!raw) return '—'
  if (/^\d{1,2}:\d{2}/.test(raw.trim())) return toPersianDigits(formatTime(raw.trim()))
  const d = new Date(raw)
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Tehran',
    })
  }
  return toPersianDigits(formatTime(raw))
}
import {
  computeWaitingTimeMinutes,
  formatWaitingTime,
  getTriageWaitingStatus,
  maskPatientNameForPublicDisplay,
  subscribeWaitingRoomEvents,
  announcePatientCall,
  OperatoryAnnouncementOptions,
} from '../lib/operatoryWorkflow'
import { chimes } from '../lib/chimes'
import { MinadentLogo } from '../components/MinadentLogo'
import { usePrivacyMode } from '../lib/privacyMask'

export default function WaitingRoomDisplay() {
  const [appointments, setAppointments] = useState<WaitingRoomAppointment[]>([])
  const [doctors, setDoctors] = useState<Array<Pick<Doctor, 'id' | 'name' | 'specialty'>>>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [, setLoading] = useState(true)

  // Live time ticker
  const [currentTime, setCurrentTime] = useState(new Date())

  // Public Privacy Masking — synced to global reception privacy mode via CustomEvent bus
  const { privacyMode, togglePrivacyMode } = usePrivacyMode()

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Audio enabled state (browsers block sound until first interaction)
  const [audioEnabled, setAudioEnabled] = useState(true)

  // Active call popup
  const [activeCall, setActiveCall] = useState<{
    patientName: string
    unitName?: string | null
    doctorName?: string | null
    turnNumber?: number | string | null
    fileNumber?: number | string | null
    timestamp: number
  } | null>(null)

  const activeCallTimeoutRef = useRef<any>(null)

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Load today's clinical data
  const todayStr = useClinicDate()

  const loadData = useCallback(async () => {
    try {
      const data = await fetchWaitingRoomData(todayStr)
      setAppointments(data.appointments)
      setDoctors(data.doctors)
      setUnits(data.units)
    } catch (err) {
      console.error('Failed to load waiting room data:', err)
    } finally {
      setLoading(false)
    }
  }, [todayStr])

  useEffect(() => {
    loadData()
    // Poll updates every 15 seconds as a secondary fallback
    const interval = setInterval(loadData, 15000)
    return () => clearInterval(interval)
  }, [loadData])
  useDataRefresh(['appointments', 'patients', 'doctors', 'units'], loadData)

  const handleTriggerCall = useCallback(
    (callData: OperatoryAnnouncementOptions) => {
      if (activeCallTimeoutRef.current) {
        clearTimeout(activeCallTimeoutRef.current)
      }

      const displayedName = privacyMode
        ? maskPatientNameForPublicDisplay(callData.patientName)
        : callData.patientName

      setActiveCall({
        ...callData,
        patientName: callData.patientName,
        timestamp: Date.now(),
      })

      if (audioEnabled) {
        announcePatientCall({ ...callData, patientName: displayedName })
      }

      // Auto-dismiss after 14 seconds
      activeCallTimeoutRef.current = setTimeout(() => {
        setActiveCall(null)
      }, 14000)
    },
    [audioEnabled, privacyMode]
  )

  // Subscribe to real-time patient call announcements
  useEffect(() => {
    const unsubscribe = subscribeWaitingRoomEvents((event) => {
      if (event.type === 'CALL') {
        handleTriggerCall(event.data)
      }
    })
    return () => unsubscribe()
  }, [handleTriggerCall])

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {})
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => {})
    }
  }

  // Waiting patients (status === 'arrived' for today)
  const waitingPatients = useMemo(() => {
    return appointments
      .filter((a) => a.date === todayStr && a.status === 'arrived')
      .sort((a, b) => {
        const timeA = a.check_in_time || a.start_time || ''
        const timeB = b.check_in_time || b.start_time || ''
        return timeA.localeCompare(timeB)
      })
  }, [appointments, todayStr])

  // In-chair patients (status === 'in_chair' for today)
  const inChairPatients = useMemo(() => {
    return appointments.filter((a) => a.date === todayStr && a.status === 'in_chair')
  }, [appointments, todayStr])

  // Active units list
  const activeUnits = useMemo(() => {
    if (units.length > 0) return units.filter((u) => u.is_active)
    // Fallback standard dental units
    return [
      { id: 'u1', name: 'یونیت ۱', number: 1, is_active: true },
      { id: 'u2', name: 'یونیت ۲', number: 2, is_active: true },
      { id: 'u3', name: 'یونیت ۳ (جراحی)', number: 3, is_active: true },
    ] as Unit[]
  }, [units])

  const getPatientDisplay = (appt: WaitingRoomAppointment) => {
    const raw = appt.patient ? `${appt.patient.first_name} ${appt.patient.last_name}` : 'بیمار'
    return privacyMode ? maskPatientNameForPublicDisplay(raw) : raw
  }

  const getDoctorName = (doctorId?: string | null) => {
    if (!doctorId) return 'پزشک شیفت'
    const doc = doctors.find((d) => d.id === doctorId)
    return doc ? formatDoctorTitle(doc.name || doc.specialty, 'پزشک شیفت') : 'پزشک شیفت'
  }

  const getUnitName = (unitId?: string | null) => {
    if (!unitId) return 'اتاق معاینه'
    const unit = units.find((u) => u.id === unitId)
    return unit ? unit.name : 'اتاق معاینه'
  }

  const formattedTime = currentTime.toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Tehran',
  })

  return (
    <section
      aria-label="نمایشگر سالن انتظار"
      data-testid="waiting-room-display"
      className="h-[100dvh] overflow-y-auto pt-safe pb-safe bg-slate-950 text-slate-100 flex flex-col justify-between select-none overflow-x-hidden font-sans"
      dir="rtl"
    >
      {/* ── Top Header Bar ── */}
      <header
        data-testid="waiting-room-header"
        className="px-4 py-3 sm:px-6 sm:py-4 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 shadow-xl z-20"
      >
        <div className="flex min-w-0 items-center gap-3">
          <MinadentLogo size={42} />
          <div>
            <h1 className="text-base sm:text-xl font-black tracking-tight text-white flex flex-wrap items-center gap-2">
              <span>کلینیک تخصصی دندانپزشکی مینا</span>
              <span className="text-2xs sm:text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-bold">
                سالن انتظار
              </span>
            </h1>
            <p className="text-2xs sm:text-xs text-slate-300 mt-0.5">سامانه هوشمند فراخوان مراجعین و تریاژ نوبت‌ها</p>
          </div>
        </div>

        {/* Live Clock & Date */}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 sm:gap-6">
          <div className="text-left" data-testid="waiting-room-clock-container">
            <time
              aria-label="ساعت کلینیک"
              data-testid="waiting-room-clock"
              dateTime={currentTime.toISOString()}
              aria-live="off"
              className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-teal-400 drop-shadow-sm"
            >
              {toPersianDigits(formattedTime)}
            </time>
            <div className="text-xs text-slate-300 font-medium flex items-center gap-1.5 justify-end mt-0.5">
              <Calendar size={14} className="text-teal-400" />
              <span>{toJalaliStringPretty(todayStr)}</span>
            </div>
          </div>

          {/* Controls toolbar */}
          <div data-testid="waiting-room-controls" className="flex flex-wrap items-center gap-2 sm:pr-4 sm:border-r border-slate-800">
            <button
              onClick={() => {
                handleTriggerCall({
                  patientName: 'علی رضایی',
                  unitName: 'یونیت ۱',
                  doctorName: 'احمدی',
                  turnNumber: 1,
                  fileNumber: 101,
                })
              }}
              data-testid="waiting-room-test-call-btn"
              className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-teal-300 text-xs font-bold transition-all flex items-center gap-1.5 press-scale cursor-pointer"
              title="تست صدای فراخوان بیمار جهت بررسی بلندگوها"
            >
              <Sparkles size={14} className="text-teal-400" />
              <span className="hidden sm:inline">تست فراخوان</span>
            </button>

            <button
              onClick={togglePrivacyMode}
              data-testid="waiting-room-privacy-btn"
              aria-label={privacyMode ? 'غیرفعال‌سازی حالت حریم خصوصی' : 'فعال‌سازی حالت حریم خصوصی'}
              aria-pressed={privacyMode}
              className={`min-h-[44px] min-w-[44px] p-2.5 rounded-xl border transition-all press-scale cursor-pointer ${
                privacyMode
                  ? 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title={privacyMode ? 'حالت حریم خصوصی فعال (نمایش نام مخفف)' : 'نمایش نام کامل'}
            >
              <Shield size={18} />
            </button>

            <button
              onClick={() => {
                const next = !audioEnabled
                setAudioEnabled(next)
                if (next) chimes.playSuccess()
              }}
              data-testid="waiting-room-audio-btn"
              aria-label={audioEnabled ? 'غیرفعال‌سازی اعلان صوتی' : 'فعال‌سازی اعلان صوتی'}
              aria-pressed={audioEnabled}
              className={`min-h-[44px] min-w-[44px] p-2.5 rounded-xl border transition-all press-scale cursor-pointer ${
                audioEnabled
                  ? 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                  : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
              }`}
              title={audioEnabled ? 'اعلان صوتی فعال' : 'اعلان صوتی غیرفعال'}
            >
              {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>

            <button
              onClick={toggleFullscreen}
              data-testid="waiting-room-fullscreen-btn"
              aria-label={isFullscreen ? 'خروج از حالت تمام‌صفحه' : 'ورود به حالت تمام‌صفحه'}
              aria-pressed={isFullscreen}
              className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-all press-scale cursor-pointer"
              title="حالت تمام‌صفحه"
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Dentify Pro Quick Stats Capsules ── */}
      <div
        data-testid="waiting-room-quick-stats"
        data-keep-2col="true"
        className="px-4 sm:px-8 py-3 bg-slate-900/60 border-b border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 z-10"
      >
        <div className="p-3 rounded-2xl bg-teal-500/15 border border-teal-500/30 text-teal-200 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-teal-300">کل مراجعین امروز</span>
          <span className="text-base sm:text-lg font-black font-mono text-teal-100">{toPersianDigits(appointments.length)}</span>
        </div>
        <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-200 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-amber-300">در صف انتظار</span>
          <span className="text-base sm:text-lg font-black font-mono text-amber-100">{toPersianDigits(waitingPatients.length)}</span>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-emerald-300">روی یونیت درمان</span>
          <span className="text-base sm:text-lg font-black font-mono text-emerald-100">{toPersianDigits(inChairPatients.length)}</span>
        </div>
        <div className="p-3 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-200 flex items-center justify-between shadow-xs">
          <span className="text-xs font-bold text-sky-300">یونیت‌های فعال</span>
          <span className="text-base sm:text-lg font-black font-mono text-sky-100">{toPersianDigits(activeUnits.length)}</span>
        </div>
      </div>

      {/* ── Active Patient Call Hero Banner (When Announcement Triggers) ── */}
      {activeCall && (
        <div
          data-testid="waiting-room-active-call"
          className="mx-4 sm:mx-8 mt-4 sm:mt-6 p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-teal-600 via-cyan-600 to-teal-700 text-white shadow-2xl shadow-teal-500/30 border-2 border-teal-300/40 animate-in fade-in zoom-in duration-300 relative overflow-hidden z-30"
        >
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 relative z-10">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 animate-bounce shadow-inner">
                <BellRing size={36} className="text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1 sm:mb-2">
                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-white/20 text-teal-100 inline-block">
                    🔔 فراخوان بیمار به یونیت درمان
                  </span>
                  {activeCall.turnNumber && (
                    <span className="text-xs sm:text-sm font-black px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-mono shadow-sm">
                      نوبت شماره {toPersianDigits(activeCall.turnNumber)}
                    </span>
                  )}
                  {activeCall.fileNumber && (
                    <span className="text-2xs sm:text-xs font-bold px-3 py-1 rounded-full bg-slate-900/60 text-teal-200 border border-teal-300/40 font-mono">
                      پرونده: {toPersianDigits(activeCall.fileNumber)}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-4xl xl:text-5xl 2xl:text-6xl font-black tracking-tight text-white mt-1" aria-live="assertive">
                  بیمار محترم:{' '}
                  <span className="text-amber-300 underline decoration-amber-300/40 underline-offset-8">
                    {privacyMode ? maskPatientNameForPublicDisplay(activeCall.patientName) : activeCall.patientName}
                  </span>
                </h2>
                <p className="text-sm sm:text-lg text-teal-100 font-medium mt-1.5 sm:mt-2 flex flex-wrap items-center gap-2">
                  <span>لطفاً به</span>
                  <b className="text-white text-base sm:text-xl bg-black/20 px-3 py-1 rounded-xl">
                    {activeCall.unitName || 'اتاق معاینه'}
                  </b>
                  {activeCall.doctorName && <span>({formatDoctorTitle(activeCall.doctorName)})</span>}
                  <span>مراجعه فرمایید.</span>
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveCall(null)}
              data-testid="waiting-room-dismiss-call-btn"
              className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-black/20 hover:bg-black/40 text-xs sm:text-sm font-bold text-white transition-all self-end sm:self-start press-scale cursor-pointer"
            >
              بستن اعلان
            </button>
          </div>
        </div>
      )}

      {/* ── Main Content Grid ── */}
      <div className="flex-1 px-4 sm:px-8 py-5 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Right Section: Waiting Room Queue (7 Cols) */}
        <section data-testid="waiting-room-queue-section" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
              <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
                <Clock size={20} />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white">صف حاضرین در سالن انتظار</h2>
                <p className="text-xs text-slate-300">مراجعینی که ورود خود را به پذیرش اعلام کرده‌اند</p>
              </div>
            </div>
            <div className="text-base font-black px-3.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-teal-400">
              {toPersianDigits(waitingPatients.length)} نفر در انتظار
            </div>
          </div>

          {waitingPatients.length === 0 ? (
            <div
              data-testid="waiting-room-empty-queue"
              className="p-8 sm:p-12 rounded-2xl bg-slate-900/60 border border-slate-800/80 text-center flex flex-col items-center justify-center"
            >
              <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 mb-3">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-lg font-bold text-slate-300">سالن انتظار در حال حاضر خالی است</h3>
              <p className="text-xs text-slate-300 mt-1 max-w-sm">
                به محض اعلام حضور مراجعین در باجه پذیرش کلینیک، نام و نوبت در این بخش نمایش داده خواهد شد.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {waitingPatients.map((appt, idx) => {
                const waitMinutes = computeWaitingTimeMinutes(appt.check_in_time)
                const triage = getTriageWaitingStatus(waitMinutes)
                const patientName = getPatientDisplay(appt)
                const docName = getDoctorName(appt.doctor_id)
                const unitName = getUnitName(appt.unit_id)

                return (
                  <div
                    key={appt.id}
                    data-testid="waiting-room-patient-card"
                    className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-teal-500/40 transition-all flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-md"
                  >
                    <div className="flex items-center gap-4">
                      {/* Queue Number */}
                      <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center text-teal-400 font-black">
                        <span className="text-2xs text-slate-300">نوبت</span>
                        <span className="text-base leading-none">{toPersianDigits(idx + 1)}</span>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold text-white flex flex-wrap items-center gap-2">
                          <span>{patientName}</span>
                          <span className="text-xs px-2 py-0.5 rounded-lg bg-teal-500/10 text-teal-300 border border-teal-500/20 font-medium">
                            پذیرش‌شده
                          </span>
                        </h3>
                        <p className="text-xs text-slate-300 mt-1 flex min-w-0 items-center gap-3">
                          <span className="flex items-center gap-1">
                            <User size={12} className="text-slate-300" />
                            {docName}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Armchair size={12} className="text-slate-300" />
                            {unitName}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Waiting Duration and Actions */}
                    <div className="flex min-w-0 items-center gap-3 shrink-0">
                      <button
                        onClick={() => {
                          handleTriggerCall({
                            patientName: appt.patient
                              ? `${appt.patient.first_name} ${appt.patient.last_name}`
                              : 'بیمار',
                            unitName,
                            doctorName: docName.replace(/^دکتر\s*/, ''),
                            turnNumber: idx + 1,
                          })
                        }}
                        className="px-3 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 transition-all flex items-center gap-1.5 text-xs font-bold press-scale cursor-pointer"
                        title="فراخوان مجدد این بیمار با صدای بلندگو"
                      >
                        <Volume2 size={14} />
                        <span>فراخوان</span>
                      </button>

                      <div className="text-left">
                        <span className={`text-xs px-2.5 py-1 rounded-lg border font-bold ${triage.badgeClass}`}>
                          ⏳ {formatWaitingTime(waitMinutes)}
                        </span>
                        <p className="text-2xs text-slate-300 mt-1">
                          زمان ورود:{' '}
                          {appt.check_in_time
                            ? formatWaitingClock(appt.check_in_time)
                            : formatWaitingClock(appt.start_time)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Left Section: Active Dental Operatories / Chairs (5 Cols) */}
        <section data-testid="waiting-room-units-section" className="lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Armchair size={20} />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white">وضعیت یونیت‌های کلینیک</h2>
                <p className="text-xs text-slate-300">اتاق‌های درمان و بیماران روی صندلی</p>
              </div>
            </div>
            <div className="text-base font-black px-3.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-cyan-400">
              {toPersianDigits(activeUnits.length)} یونیت
            </div>
          </div>

          <div className="space-y-3">
            {activeUnits.map((unit) => {
              // Check if any patient is currently in_chair in this unit
              const currentAppt = inChairPatients.find((a) => a.unit_id === unit.id)

              if (currentAppt) {
                const patientName = getPatientDisplay(currentAppt)
                const docName = getDoctorName(currentAppt.doctor_id)

                return (
                  <div
                    key={unit.id}
                    data-testid="waiting-room-unit-card"
                    className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 shadow-lg relative overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                          <span className="text-base font-bold text-amber-300">{unit.name}</span>
                        </div>
                        <h3 className="text-lg font-black text-white mt-1.5">{patientName}</h3>
                        <p className="text-xs text-amber-200/70 mt-0.5">پزشک معالج: {docName}</p>
                      </div>

                      <div className="text-left shrink-0">
                        <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                          در حال درمان
                        </span>
                        <p className="text-2xs text-slate-300 mt-1">
                          شروع:{' '}
                          {currentAppt.chair_entry_time
                            ? formatWaitingClock(currentAppt.chair_entry_time)
                            : formatWaitingClock(currentAppt.start_time)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={unit.id}
                  data-testid="waiting-room-unit-card"
                  className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-emerald-500/60" />
                    <div>
                      <h3 className="text-base font-bold text-slate-200">{unit.name}</h3>
                      <p className="text-xs text-slate-300">آماده پذیرش بیمار بعدی</p>
                    </div>
                  </div>

                  <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                    آزاد
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* ── Bottom Marquee / Clinical Health Ticker ── */}
      <footer
        data-testid="waiting-room-ticker"
        className="px-4 sm:px-8 py-3.5 bg-slate-900/90 border-t border-slate-800 text-slate-300 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-xs font-medium z-10"
      >
        <div className="flex items-center gap-1.5 text-teal-400 font-bold shrink-0 bg-teal-500/10 px-3 py-1 rounded-lg border border-teal-500/20">
          <Sparkles size={14} />
          <span>پیام سلامت</span>
        </div>
        <div className="min-w-0 w-full">
          <p className="text-slate-300 leading-relaxed">
            مراجعین گرامی، به کلینیک دندانپزشکی مینا خوش آمدید • لطفاً به محض ورود جهت نوبت‌گیری به باجه پذیرش مراجعه
            فرمایید • چکاپ دوره‌ای هر ۶ ماه یک‌بار مانع از بروز مشکلات پیشرفته لثه و دندان می‌شود • مسواک زدن حداقل ۲
            بار در روز و استفاده از نخ دندان ضامن حفظ لبخند زیبای شماست.
          </p>
        </div>
      </footer>
    </section>
  )
}
