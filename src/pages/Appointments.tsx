import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { clinicLocalDate } from '../lib/clinicDate'
import {
  Calendar,
  Clock,
  CheckCircle2,
  User,
  ChevronRight,
  ChevronLeft,
  Plus,
  Search,
  Stethoscope,
  DollarSign,
  FileText,
  Activity,
  X,
  UserPlus,
  Globe,
  Ban,
  Printer,
  MessageSquare,
  Armchair,
  Sparkles,
  FlaskConical,
  Phone,
  Shield,
  CalendarCheck,
  Edit2,
  Bone,
  AlertTriangle,
} from 'lucide-react'
import { useOptionalAuth } from '../lib/auth'
import {
  fetchTreatments,
  fetchPayments,
  fetchImplantCases,
  fetchAppointments,
  createAppointment,
  updateAppointment,
  checkConflict,
  fetchPatients,
  updatePatient,
  fetchDoctors,
  fetchUnits,
  peekNextFileNumber,
  createPatient,
  createEncounter,
  createPayment,
  fetchDoctorSchedules,
  fetchOnlineBookingRequests,
  rejectBookingRequest,
  updateLabOrder,
  fetchLabOrders,
  updateImplantCase,
  fetchWaitingList,
  updateWaitingEntry,
} from '../lib/api'
import { useDataRefresh } from '../lib/realtimeSync'
import { supabase } from '../lib/supabase'
import {
  toJalaliString,
  toJalaliStringPretty,
  formatTime,
  formatCurrency,
  toPersianDigits,
  persianWeekdays,
  persianWeekdaysShort,
  getHoliday,
  jsDateToPersianWeekday,
} from '../lib/persianDate'
import { generateSlots, slotAvailability, defaultEndTime, addMinutes, firstBookableSlot } from '../lib/timeSlots'
import { doctorsForDay, unitAvailability, patientPickerHint } from '../lib/selectionHints'
import { calcAllPatientBalances } from '../lib/finance'
import {
  buildOpenWorkByPatientMap,
  computeFinancialStanding,
  EMPTY_OPEN_WORK,
  findPatientFutureAppointments,
} from '../lib/appointmentPatientContext'
import { buildPatientAlerts, alertChips } from '../lib/patientAlerts'
import { PatientAlerts } from '../components/PatientAlerts'
import {
  AppointmentInput,
  AppointmentWithRelations,
  Patient,
  Doctor,
  Unit,
  DoctorSchedule,
  LabOrder,
  Treatment,
  Payment,
  ImplantCase,
} from '../types'
import {
  Modal,
  Button,
  Input,
  Select,
  Textarea,
  showToast,
  Badge,
  Spinner,
} from '../components/ui'
import { useInLayout } from '../components/Layout'
import { useConfirmAction, ConfirmActionConfig } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { PersianCalendar } from '../components/PersianCalendar'
import { AppointmentNestedDetailDrawer } from '../components/AppointmentNestedDetailDrawer'
import { DentifyProSelfBookingModal } from '../components/DentifyProSelfBookingModal'
import { CurrencyInput } from '../components/CurrencyInput'
import { MultiChairGrid } from '../components/MultiChairGrid'
import { buildPrintDocument, escapeHtml, openPrintHtml } from '../lib/printDocument'
import { CANCELLATION_REASONS } from '../lib/appointmentColorMap'
import {
  announcePatientCall,
  broadcastPatientCall,
} from '../lib/operatoryWorkflow'
import { matchWaitingListForCancelledSlot, MatchCandidate, SlotInfo } from '../lib/waitingListMatcher'
import { evaluateAppointmentTimeState } from '../lib/appointmentTimeState'
import { recordAuditLog } from '../lib/auditLogger'

const typeMeta: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  consultation: { label: 'مشاوره', color: 'text-primary-700', bg: 'bg-primary-50', dot: 'bg-primary-500' },
  treatment: { label: 'درمان', color: 'text-accent-700', bg: 'bg-accent-50', dot: 'bg-accent-500' },
  surgery: { label: 'جراحی', color: 'text-error-700', bg: 'bg-error-50', dot: 'bg-error-500' },
  orthodontics: { label: 'ارتودنسی', color: 'text-secondary-700', bg: 'bg-secondary-50', dot: 'bg-secondary-500' },
  implant: { label: 'ایمپلنت', color: 'text-warning-700', bg: 'bg-warning-50', dot: 'bg-warning-500' },
  follow_up: { label: 'ویزیت مجدد', color: 'text-primary-700', bg: 'bg-primary-50', dot: 'bg-primary-500' },
  checkup: { label: 'معاینه', color: 'text-success-700', bg: 'bg-success-50', dot: 'bg-success-500' },
  emergency: { label: 'اورژانس', color: 'text-error-700', bg: 'bg-error-50', dot: 'bg-error-500' },
  cleaning: { label: 'جرم‌گیری', color: 'text-success-700', bg: 'bg-success-50', dot: 'bg-success-500' },
  extraction: { label: 'کشیدن دندان', color: 'text-error-700', bg: 'bg-error-50', dot: 'bg-error-500' },
  root_canal: { label: 'عصب‌کشی', color: 'text-warning-700', bg: 'bg-warning-50', dot: 'bg-warning-500' },
  other: { label: 'سایر', color: 'text-slate-600', bg: 'bg-slate-50', dot: 'bg-slate-400' },
}

const statusMeta: Record<string, { label: string; bg: string; color: string }> = {
  scheduled: { label: 'در انتظار', bg: 'bg-slate-100', color: 'text-slate-600' },
  confirmed: { label: 'تایید شده', bg: 'bg-primary-100', color: 'text-primary-700' },
  arrived: {
    label: 'در سالن انتظار',
    bg: 'bg-teal-100 dark:bg-teal-950/40',
    color: 'text-teal-800 dark:text-teal-300',
  },
  in_chair: { label: 'روی صندلی', bg: 'bg-warning-100', color: 'text-warning-700' },
  completed: { label: 'تکمیل شد', bg: 'bg-success-100', color: 'text-success-700' },
  cancelled: { label: 'لغو شد', bg: 'bg-error-100', color: 'text-error-700' },
  no_show: { label: 'غیبت', bg: 'bg-error-100', color: 'text-error-700' },
}

/** Minutes since midnight, 0 when unparseable — used only to work out
 * how long the appointment currently is. */
function toMinutesSafe(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '')
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0
}

const typeOptions = Object.entries(typeMeta).map(([v, m]) => ({ value: v, label: m.label }))
const statusOptions = Object.entries(statusMeta).map(([v, m]) => ({ value: v, label: m.label }))

function getType(v: string | null) {
  return typeMeta[v || 'other'] || typeMeta.other
}
function getStatus(v: string) {
  return statusMeta[v] || statusMeta.scheduled
}

export default function Appointments() {
  const navigate = useNavigate()
  const auth = useOptionalAuth()
  const profile = auth?.profile || null
  const signOut = auth?.signOut || (async () => {})
  const [showTestBanner, setShowTestBanner] = useState(true)

  const handleLogout = async () => {
    h.tap()
    await signOut()
    navigate('/login')
  }

  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const { inLayout } = useInLayout()
  const [selectedDrawerAppt, setSelectedDrawerAppt] = useState<AppointmentWithRelations | null>(null)
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [bookingRequests, setBookingRequests] = useState<any[]>([])
  const [, setReqModalOpen] = useState<any>(null)

  const [activeFilter, setActiveFilter] = useState('today')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [filterDoctorId, setFilterDoctorId] = useState('')
  const [filterUnitId, setFilterUnitId] = useState('')
  const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'operatory'>('list')
  const [selectedCalDate, setSelectedCalDate] = useState(clinicLocalDate())
  const [cancelModalAppt, setCancelModalAppt] = useState<AppointmentWithRelations | null>(null)
  const [cancelReason, setCancelReason] = useState<string>(CANCELLATION_REASONS[0].label)
  const [cancelNote, setCancelNote] = useState<string>('')
  const [waitingCandidates, setWaitingCandidates] = useState<MatchCandidate[]>([])
  const [backfillModalOpen, setBackfillModalOpen] = useState(false)
  const [freedSlotInfo, setFreedSlotInfo] = useState<SlotInfo | null>(null)
  const [assigningBackfill, setAssigningBackfill] = useState(false)
  const [selfBookingModalOpen, setSelfBookingModalOpen] = useState(false)

  // Quick Checkout Modal state for finished appointments
  const [checkoutModalAppt, setCheckoutModalAppt] = useState<AppointmentWithRelations | null>(null)
  const [checkoutAmount, setCheckoutAmount] = useState<string>('0')
  const [checkoutMethod, setCheckoutMethod] = useState<'pos' | 'cash' | 'card_to_card' | 'cheque'>('pos')
  const [checkoutRrn, setCheckoutRrn] = useState<string>('')
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false)

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false)
  const [returnToPatientId, setReturnToPatientId] = useState<string | null>(null)
  const [activeBookingRequestId, setActiveBookingRequestId] = useState<string | null>(null)
  const [wizardStep, setWizardStep] = useState(0)
  const [patientSearch, setPatientSearch] = useState('')
  const [debouncedPatientSearch, setDebouncedPatientSearch] = useState('')
  const [showPatientResults, setShowPatientResults] = useState(false)

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedPatientSearch(patientSearch)
    }, 300)
    return () => clearTimeout(handler)
  }, [patientSearch])
  const [quickPatient, setQuickPatient] = useState({ first_name: '', last_name: '', phone: '' })
  const [editingAppt, setEditingAppt] = useState<AppointmentWithRelations | null>(null)
  const routerLocation = useLocation()

  /**
   * MOD-FEAT-035 | ورود از سفارش لابراتوار
   *
   * Laboratory's «نوبت تحویل بگذار» routes here with the patient, the
   * doctor and the order. Until now that state was sent and nothing read
   * it — the sender existed without a receiver, so the loop never closed.
   */
  useEffect(() => {
    const st = routerLocation.state as {
      quickStartPatientId?: string
      patientId?: string
      quickStartDoctorId?: string | null
      quickStartDate?: string
      openWizard?: boolean
      labOrderId?: string
      implantCaseId?: string
      implantStep?: string
    } | null
    if (!st) return
    const incomingPatientId = st.quickStartPatientId || st.patientId
    // Capture the origin before replaceState consumes the one-shot navigation payload.
    setReturnToPatientId(incomingPatientId ?? null)

    if (st.quickStartDate) {
      setSelectedCalDate(st.quickStartDate)
    }

    if (incomingPatientId || st.openWizard || st.quickStartDoctorId) {
      const implantStep = st.implantStep
      const typeAndNote =
        implantStep === 'surgery_booked'
          ? { type: 'surgery', notes: 'جراحی ایمپلنت' }
          : implantStep === 'impression'
            ? { type: 'impression', notes: 'قالب‌گیری ایمپلنت' }
            : implantStep
              ? { type: 'delivery', notes: 'تحویل کار لابراتوار' }
              : {}

      setWizardData((w) => ({
        ...w,
        patient_id: incomingPatientId || w.patient_id,
        doctor_id: st.quickStartDoctorId || w.doctor_id,
        date: st.quickStartDate || w.date,
        ...typeAndNote,
      }))
      setPendingLabOrderId(st.labOrderId ?? null)
      setPendingImplant(st.implantCaseId && implantStep ? { caseId: st.implantCaseId, step: implantStep } : null)
      setEditingAppt(null)
      setWizardStep(st.quickStartDoctorId ? 2 : incomingPatientId ? 1 : 0)
      setWizardOpen(true)
    }
    // Clearing history state stops the wizard reopening on back-navigation.
    window.history.replaceState({}, '')
  }, [routerLocation.state])

  const [wizardData, setWizardData] = useState({
    patient_id: '',
    doctor_id: '',
    unit_id: '',
    date: clinicLocalDate(),
    start_time: '09:00',
    end_time: '09:30',
    type: 'consultation',
    custom_type: '',
    status: 'scheduled',
    notes: '',
    estimated_fee: '',
    recurrence: 'none' as 'none' | 'weekly' | 'biweekly' | 'monthly',
    recurrenceCount: '4',
  })
  /**
   * MOD-FEAT-035: the lab order this appointment is being booked to hand
   * over. Lab sends the patient here and this sends the appointment's id
   * back, so `delivery_appointment_id` is filled by whoever books rather
   * than by a second manual step nobody remembers.
   */
  const [pendingLabOrderId, setPendingLabOrderId] = useState<string | null>(null)
  const [pendingImplant, setPendingImplant] = useState<{ caseId: string; step: string } | null>(null)

  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [schedules, setSchedules] = useState<DoctorSchedule[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  // Read for the patient picker's debt flag. These are local IndexedDB
  // reads, so the cost is small; the alternative was booking a patient
  // with no sign that they owe the clinic money.
  const [balanceInputs, setBalanceInputs] = useState<{
    treatments: Treatment[]
    payments: Payment[]
    implants: ImplantCase[]
  }>({ treatments: [], payments: [], implants: [] })

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [a, p, d, u, br, sch, tr, pay, imp, labs] = await Promise.all([
        fetchAppointments(),
        fetchPatients(),
        fetchDoctors(),
        fetchUnits(),
        fetchOnlineBookingRequests().catch(() => []),
        fetchDoctorSchedules().catch(() => []),
        fetchTreatments().catch(() => []),
        fetchPayments().catch(() => []),
        fetchImplantCases().catch(() => []),
        fetchLabOrders().catch(() => []),
      ])
      setAppointments(a)
      setPatients(p)
      setDoctors(d)
      setUnits(u)
      setSchedules(sch)
      setLabOrders(labs)
      setBalanceInputs({ treatments: tr, payments: pay, implants: imp })
      setBookingRequests(br.filter((r: { status: string }) => r.status === 'pending'))
    } catch {
      showToast('error', 'خطا در بارگذاری نوبت‌ها')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Real-time automatic refresh across devices, tabs, and operatory rooms
  useDataRefresh(
    ['appointments', 'patients', 'treatments', 'payments', 'encounters', 'doctor_schedules', 'lab_orders', 'implant_cases'],
    () => loadData(true)
  )

  const todayStr = clinicLocalDate()
  const tomorrowStr = clinicLocalDate(new Date(Date.now() + 86400000))

  /** One pass for every patient, shared with cards and booking reminders */
  const patientBalances = useMemo(
    () => calcAllPatientBalances(balanceInputs.payments, balanceInputs.treatments, balanceInputs.implants).byPatient,
    [balanceInputs]
  )

  /** Open/unfinished clinical work per patient (treatments, lab orders, implants) */
  const openWorkByPatient = useMemo(
    () =>
      buildOpenWorkByPatientMap({
        treatments: balanceInputs.treatments,
        labOrders,
        implants: balanceInputs.implants,
      }),
    [balanceInputs.treatments, balanceInputs.implants, labOrders]
  )

  const todaySummary = useMemo(() => {
    const activeAppts = appointments.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
    const todayList = activeAppts.filter((a) => a.date === todayStr)
    const debtorsCount = activeAppts.filter(
      (a) => Boolean(a.patient_id) && (patientBalances.get(a.patient_id)?.balance ?? 0) > 0
    ).length
    const openWorkCount = activeAppts.filter(
      (a) => Boolean(a.patient_id) && Boolean(openWorkByPatient.get(a.patient_id)?.hasOpenWork)
    ).length
    const futureCount = activeAppts.filter((a) => a.date > todayStr).length
    return {
      total: todayList.length,
      debtorsCount,
      openWorkCount,
      futureCount,
    }
  }, [appointments, todayStr, patientBalances, openWorkByPatient])

  const filtered = useMemo(() => {
    let list = appointments
    if (activeFilter === 'today') list = list.filter((a) => a.date === todayStr)
    else if (activeFilter === 'tomorrow') list = list.filter((a) => a.date === tomorrowStr)
    else if (activeFilter === 'week') {
      const now = new Date()
      const ws = new Date(now)
      ws.setDate(now.getDate() - ((now.getDay() + 1) % 7))
      const we = new Date(ws)
      we.setDate(ws.getDate() + 6)
      list = list.filter((a) => a.date >= clinicLocalDate(ws) && a.date <= clinicLocalDate(we))
    } else if (activeFilter === 'debtors') {
      list = list.filter(
        (a) =>
          a.status !== 'cancelled' &&
          a.status !== 'no_show' &&
          Boolean(a.patient_id) &&
          (patientBalances.get(a.patient_id)?.balance ?? 0) > 0
      )
    } else if (activeFilter === 'open_work') {
      list = list.filter(
        (a) =>
          a.status !== 'cancelled' &&
          a.status !== 'no_show' &&
          Boolean(a.patient_id) &&
          Boolean(openWorkByPatient.get(a.patient_id)?.hasOpenWork)
      )
    } else if (activeFilter === 'future') {
      list = list.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show' && a.date > todayStr)
    } else if (activeFilter === 'day') {
      list = list.filter((a) => a.date === selectedCalDate)
    }
    if (filterDoctorId) {
      list = list.filter((a) => a.doctor_id === filterDoctorId)
    }
    if (filterUnitId) {
      list = list.filter((a) => a.unit_id === filterUnitId)
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter((a) => {
        const name = a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : ''
        const phone = a.patient?.phone || ''
        const natId = a.patient?.national_id || ''
        const doc = a.doctor?.name || ''
        const notes = a.notes || ''
        const typeLabel = getType(a.type).label
        return (
          name.toLowerCase().includes(q) ||
          phone.includes(q) ||
          natId.includes(q) ||
          doc.toLowerCase().includes(q) ||
          notes.toLowerCase().includes(q) ||
          typeLabel.toLowerCase().includes(q)
        )
      })
    }

    return list.sort((a, b) => {
      // Iranian clinic active queue order:
      // 1) In Chair  2) Arrived (Waiting Room)  3) Confirmed  4) Scheduled
      // 5) Completed needing checkout (balance > 0)  6) Completed settled  7) Cancelled / No-show
      if (activeFilter === 'today') {
        const rank = (ap: AppointmentWithRelations): number => {
          if (ap.status === 'in_chair') return 0
          if (ap.status === 'arrived') return 1
          if (ap.status === 'confirmed') return 2
          if (ap.status === 'scheduled') return 3
          if (ap.status === 'completed') {
            const bal = ap.patient_id ? patientBalances.get(ap.patient_id)?.balance || 0 : 0
            return bal > 0 ? 4 : 5
          }
          return 6
        }
        const diff = rank(a) - rank(b)
        if (diff !== 0) return diff
      }
      return a.start_time.localeCompare(b.start_time)
    })
  }, [
    appointments,
    activeFilter,
    searchQuery,
    filterDoctorId,
    filterUnitId,
    todayStr,
    tomorrowStr,
    selectedCalDate,
    patientBalances,
    openWorkByPatient,
  ])

  /**
   * Lab Due-Date Collision Guard:
   * Cross-reference active lab orders for this patient to prevent scheduling
   * crown/prosthesis delivery before the lab order has arrived or been delivered.
   */
  const activeLabOrderForPatient = useMemo(() => {
    if (!wizardData.patient_id) return null
    return (
      labOrders.find(
        (lo) => lo.patient_id === wizardData.patient_id && lo.status !== 'delivered' && lo.status !== 'cancelled'
      ) || null
    )
  }, [wizardData.patient_id, labOrders])

  const hasLabConflict = useMemo(() => {
    if (!activeLabOrderForPatient) return false
    if (activeLabOrderForPatient.deadline && wizardData.date && wizardData.date < activeLabOrderForPatient.deadline) {
      return true
    }
    const noteStr = `${wizardData.notes || ''} ${wizardData.custom_type || ''} ${wizardData.type || ''}`.toLowerCase()
    const isDeliveryRelated = ['تحویل', 'روکش', 'پروتز', 'امتحان', 'crown', 'bridge', 'فریم'].some((kw) =>
      noteStr.includes(kw)
    )
    return isDeliveryRelated
  }, [activeLabOrderForPatient, wizardData.date, wizardData.notes, wizardData.custom_type, wizardData.type])

  const patientSearchResults = useMemo(() => {
    // Archived patients are now findable here too (with a badge marking
    // them as such) — selecting one auto-reactivates them as part of
    // booking, so a returning patient's old file doesn't require a
    // detour through Archive first. The one already on an appointment
    // being EDITED still always shows.
    const pool = patients
    if (!debouncedPatientSearch.trim()) return pool.filter((p) => p.is_active).slice(0, 8)
    const q = debouncedPatientSearch.toLowerCase().trim()
    return pool
      .filter((p) => {
        const name = `${p.first_name} ${p.last_name}`.toLowerCase()
        return (
          name.includes(q) ||
          (p.phone || '').includes(q) ||
          (p.file_number || '').toLowerCase().includes(q) ||
          (p.national_id || '').includes(q)
        )
      })
      .slice(0, 10)
  }, [patients, debouncedPatientSearch])

  const patientName = (a: AppointmentWithRelations) =>
    a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'نامشخص'
  const doctorName = (a: AppointmentWithRelations) =>
    a.doctor?.name
      ? `دکتر ${a.doctor.name.replace(/^(دکتر\s+)+/g, '')}`
      : a.doctor?.specialty
        ? `دکتر ${a.doctor.specialty.replace(/^(دکتر\s+)+/g, '')}`
        : '—'
  const unitName = (a: AppointmentWithRelations) => a.unit?.name || ''

  // ── Wizard ─────────────────────────────────────────────
  const openWizard = (appt?: AppointmentWithRelations | null, prefill?: any) => {
    setReturnToPatientId(null)
    setActiveBookingRequestId(null)
    if (appt) {
      setEditingAppt(appt)
      // If the stored type isn't one of the predefined values, it was
      // entered as free text via 'سایر' — re-select 'other' and restore
      // the actual text into custom_type so editing shows it correctly.
      const isKnownType = appt.type ? appt.type in typeMeta && appt.type !== 'other' : false
      setWizardData({
        patient_id: appt.patient_id,
        doctor_id: appt.doctor_id || '',
        unit_id: appt.unit_id || '',
        date: appt.date,
        start_time: appt.start_time,
        end_time: appt.end_time,
        type: isKnownType ? appt.type || 'consultation' : appt.type ? 'other' : 'consultation',
        custom_type: isKnownType ? '' : appt.type || '',
        status: appt.status,
        notes: appt.notes || '',
        estimated_fee: appt.estimated_fee ? String(appt.estimated_fee) : '',
        recurrence: 'none',
        recurrenceCount: '4',
      })
    } else {
      setEditingAppt(null)
      const activeUnits = units.filter((u) => u.is_active)
      setWizardData({
        patient_id: prefill?.patient_id || '',
        doctor_id: prefill?.doctor_id || '',
        unit_id: prefill?.unit_id || (activeUnits.length === 1 ? activeUnits[0].id : ''),
        date: prefill?.date || (activeFilter === 'tomorrow' ? tomorrowStr : todayStr),
        start_time: prefill?.start_time || '09:00',
        end_time: prefill?.end_time || '09:30',
        type: prefill?.type || 'consultation',
        custom_type: '',
        status: 'scheduled',
        notes: prefill?.notes || '',
        estimated_fee: '',
        recurrence: 'none',
        recurrenceCount: '4',
      })
    }
    setWizardStep(0)
    setPatientSearch('')
    setShowPatientResults(false)
    setQuickPatient({ first_name: '', last_name: '', phone: '' })
    setWizardOpen(true)
    h.pop()
  }

  // Pre-fills the same wizard from an approved online booking request —
  // staff pick/create the matching patient (patientSearch pre-filled
  // with the phone the visitor gave) and confirm the doctor/date/time,
  // reusing the exact same booking flow rather than a separate one.
  const openWizardFromRequest = (req: any) => {
    setReturnToPatientId(null)
    setActiveBookingRequestId(req.id || null)
    setReqModalOpen(null)
    setEditingAppt(null)
    setWizardData({
      patient_id: '',
      doctor_id: '',
      unit_id: '',
      date: req.preferred_date || todayStr,
      start_time: '09:00',
      end_time: '09:30',
      type: 'consultation',
      custom_type: '',
      status: 'scheduled',
      notes: req.reason ? `از نوبت‌دهی آنلاین: ${req.reason}` : 'از نوبت‌دهی آنلاین',
      estimated_fee: '',
      recurrence: 'none',
      recurrenceCount: '4',
    })
    setWizardStep(0)
    setPatientSearch(req.phone)
    setShowPatientResults(true)
    setQuickPatient({
      first_name: req.full_name.split(' ')[0] || '',
      last_name: req.full_name.split(' ').slice(1).join(' ') || '',
      phone: req.phone,
    })
    setWizardOpen(true)
    h.pop()
  }

  const wizardNext = () => {
    if (wizardStep === 0 && !wizardData.patient_id) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (wizardStep === 1 && !wizardData.doctor_id) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب پزشک الزامی است')
      return
    }
    // Unit wasn't required even after a doctor was chosen — a real
    // scheduling gap, since which physical unit/chair the patient sees
    // matters just as much as which doctor once one is selected.
    if (wizardStep === 1 && units.filter((u) => u.is_active).length > 0 && !wizardData.unit_id) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب یونیت الزامی است')
      return
    }
    if (wizardStep === 2 && !wizardData.date) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب تاریخ الزامی است')
      return
    }
    if (wizardStep === 2 && (!wizardData.start_time || !wizardData.end_time)) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب ساعت شروع و پایان الزامی است')
      return
    }
    if (wizardStep === 2 && wizardData.start_time >= wizardData.end_time) {
      chimes.playWarning()
      h.error()
      showToast('error', 'ساعت پایان باید بعد از شروع باشد')
      return
    }
    if (wizardStep === 3 && !wizardData.type) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب نوع نوبت الزامی است')
      return
    }
    h.confirm()
    setWizardStep((s) => Math.min(s + 1, 3))
  }
  const wizardPrev = () => {
    h.cancel()
    setWizardStep((s) => Math.max(s - 1, 0))
  }

  // For weekly/biweekly/monthly recurring appointments — generates the
  // series of dates starting from wizardData.date.
  const generateRecurrenceDates = (startDate: string, recurrence: string, count: number): string[] => {
    const dates: string[] = []
    const d = new Date(`${startDate}T12:00:00Z`)
    for (let i = 0; i < count; i++) {
      dates.push(clinicLocalDate(d))
      if (recurrence === 'weekly') d.setUTCDate(d.getUTCDate() + 7)
      else if (recurrence === 'biweekly') d.setUTCDate(d.getUTCDate() + 14)
      else if (recurrence === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1)
    }
    return dates
  }

  // ── Preview + Confirm for create/edit ──
  const wizardSave = async () => {
    const conflict = await checkConflict(
      wizardData.doctor_id,
      wizardData.date,
      wizardData.start_time,
      wizardData.end_time,
      editingAppt?.id,
      wizardData.unit_id || null
    )
    if (conflict === 'doctor') {
      chimes.playWarning()
      h.error()
      showToast('error', 'تداخل زمانی با نوبت دیگر این پزشک')
      return
    }
    if (conflict === 'unit') {
      chimes.playWarning()
      h.error()
      showToast('error', 'این یونیت/صندلی در این بازه‌ی زمانی رزرو شده است')
      return
    }

    const patient = patients.find((p) => p.id === wizardData.patient_id)
    const doctor = doctors.find((d) => d.id === wizardData.doctor_id)
    const unit = units.find((u) => u.id === wizardData.unit_id)
    const tm = getType(wizardData.type)
    const sm = getStatus(wizardData.status)

    const fields: ConfirmActionConfig['fields'] = [
      {
        label: 'بیمار',
        value: patient ? `${patient.first_name} ${patient.last_name}` : '—',
        icon: <User size={16} />,
        highlight: true,
      },
      {
        label: 'پزشک',
        value: doctor ? `دکتر ${(doctor.name || doctor.specialty || 'پزشک').replace(/^(دکتر\s+)+/g, '')}` : '—',
        icon: <Stethoscope size={16} />,
      },
      { label: 'تاریخ', value: toJalaliStringPretty(wizardData.date), icon: <Calendar size={16} /> },
      {
        label: 'ساعت',
        value: `${toPersianDigits(wizardData.start_time)} تا ${toPersianDigits(wizardData.end_time)}`,
        icon: <Clock size={16} />,
      },
      { label: 'نوع نوبت', value: tm.label, icon: <Activity size={16} /> },
      { label: 'وضعیت', value: sm.label, icon: <CheckCircle2 size={16} /> },
    ]
    if (unit) fields.push({ label: 'یونیت', value: unit.name, icon: <FileText size={16} /> })
    if (wizardData.estimated_fee)
      fields.push({
        label: 'هزینه برآوردی',
        value: `${formatCurrency(Number(wizardData.estimated_fee))} تومان`,
        icon: <DollarSign size={16} />,
      })
    if (wizardData.notes) fields.push({ label: 'یادداشت', value: wizardData.notes })

    // Soft warning (never a hard block — real clinics do make
    // exceptions) if the selected time falls outside this doctor's
    // declared working hours for that weekday, or the day is marked off
    // entirely. Schedules are managed in Settings → پزشکان و یونیت‌ها.
    let scheduleWarning: string | null = null
    if (wizardData.doctor_id) {
      const allSchedules = await fetchDoctorSchedules()
      const docSchedules = allSchedules.filter((s) => s.doctor_id === wizardData.doctor_id)
      if (docSchedules.length > 0) {
        const weekday = jsDateToPersianWeekday(new Date(wizardData.date))
        const daySched = docSchedules.find((s) => s.day_of_week === weekday)
        if (!daySched) {
          scheduleWarning = 'طبق برنامه‌ی کاری ثبت‌شده، این پزشک در این روز از هفته حضور ندارد'
        } else if (wizardData.start_time < daySched.start_time || wizardData.end_time > daySched.end_time) {
          scheduleWarning = `خارج از ساعت کاری این پزشک (${toPersianDigits(daySched.start_time)} تا ${toPersianDigits(daySched.end_time)})`
        }
      }
    }
    if (scheduleWarning) fields.push({ label: '⚠ هشدار برنامه‌ی کاری', value: scheduleWarning })

    const isRecurring = !editingAppt && wizardData.recurrence !== 'none' && Number(wizardData.recurrenceCount) > 1
    const recurDates = isRecurring
      ? generateRecurrenceDates(wizardData.date, wizardData.recurrence, Number(wizardData.recurrenceCount))
      : [wizardData.date]
    if (isRecurring) {
      fields.push({
        label: 'تکرار',
        value: `${toPersianDigits(recurDates.length)} جلسه — تا ${toJalaliStringPretty(recurDates[recurDates.length - 1])}`,
        highlight: true,
      })
    }

    confirmAction({
      type: editingAppt ? 'edit' : 'create',
      title: editingAppt ? 'ویرایش نوبت' : isRecurring ? 'ثبت سری نوبت‌ها' : 'ثبت نوبت جدید',
      fields,
      confirmLabel: editingAppt ? 'تایید ویرایش' : 'تایید و ثبت',
      onConfirm: async () => {
        const basePayload: Omit<AppointmentInput, 'date'> = {
          patient_id: wizardData.patient_id,
          doctor_id: wizardData.doctor_id || null,
          unit_id: wizardData.unit_id || null,
          start_time: wizardData.start_time,
          end_time: wizardData.end_time,
          type: wizardData.type === 'other' ? wizardData.custom_type.trim() || 'سایر' : wizardData.type,
          status: wizardData.status,
          notes: wizardData.notes || null,
          estimated_fee: wizardData.estimated_fee ? Number(wizardData.estimated_fee) : null,
          duration_minutes: null,
          reminder_sent: false,
          created_by: null,
          last_reminder_sent: null,
          reminder_count: 0,
          reminder_enabled: true,
          booking_source: null,
          confirmed_at: null,
          confirmed_by: null,
        }

        if (editingAppt) {
          await updateAppointment(editingAppt.id, {
            patient_id: wizardData.patient_id,
            doctor_id: wizardData.doctor_id || null,
            unit_id: wizardData.unit_id || null,
            date: wizardData.date,
            start_time: wizardData.start_time,
            end_time: wizardData.end_time,
            type: wizardData.type === 'other' ? wizardData.custom_type.trim() || 'سایر' : wizardData.type,
            status: wizardData.status,
            notes: wizardData.notes || null,
            estimated_fee: wizardData.estimated_fee ? Number(wizardData.estimated_fee) : null,
          })
        } else if (isRecurring) {
          // Each occurrence gets its own conflict check — a series
          // shouldn't silently double-book a date that's already taken;
          // conflicting dates are skipped and reported, not overwritten.
          let created = 0,
            skipped = 0
          for (const date of recurDates) {
            const c = await checkConflict(
              wizardData.doctor_id,
              date,
              wizardData.start_time,
              wizardData.end_time,
              undefined,
              wizardData.unit_id || null
            )
            if (c) {
              skipped++
              continue
            }
            await createAppointment({ ...basePayload, date })
            created++
          }
          showToast(
            skipped > 0 ? 'error' : 'success',
            skipped > 0
              ? `${toPersianDigits(created)} نوبت ثبت شد، ${toPersianDigits(skipped)} مورد به‌خاطر تداخل رد شد`
              : `${toPersianDigits(created)} نوبت با موفقیت ثبت شد`
          )
        } else {
          const created = await createAppointment({ ...basePayload, date: wizardData.date })
          // MOD-FEAT-035: close the loop. Only for a single booking — a
          // recurring series has no one appointment that is "the
          // delivery", and guessing which would be worse than leaving it
          // for the person to set.
          // MOD-FIX-022: an implant step booked here writes its date to the
          // case, so the chain advances from the appointment rather than
          // from a second manual entry.
          if (pendingImplant && created?.id) {
            try {
              const patch =
                pendingImplant.step === 'surgery_booked'
                  ? { surgery_date: wizardData.date, surgery_appointment_id: created.id }
                  : { impression_date: wizardData.date }
              await updateImplantCase(pendingImplant.caseId, patch as never)
            } catch {
              showToast('error', 'نوبت ثبت شد ولی به مورد ایمپلنت وصل نشد')
            }
            setPendingImplant(null)
          }
          if (pendingLabOrderId && created?.id) {
            try {
              await updateLabOrder(pendingLabOrderId, { delivery_appointment_id: created.id } as never)
              showToast('success', 'نوبت تحویل ثبت و به سفارش لابراتوار وصل شد')
            } catch {
              // The appointment is saved either way; failing to link is
              // recoverable and must not look like the booking failed.
              showToast('error', 'نوبت ثبت شد ولی به سفارش لابراتوار وصل نشد')
            }
          }
          // ── MOD-FEAT-NEW-001: SMS تأیید خودکار هنگام ثبت نوبت ──────────
          // A booking confirmation SMS is the single most-requested feature
          // in real clinic software. The patient learns their appointment
          // details the moment staff clicks confirm — no follow-up call needed.
          // Fire-and-forget: SMS failure never blocks the booking itself.
          try {
            const patient = patients.find((p) => p.id === wizardData.patient_id)
            if (patient?.phone) {
              const dateLabel = toJalaliStringPretty(wizardData.date)
              const timeLabel = formatTime(wizardData.start_time)
              await supabase.functions.invoke('send-sms', {
                body: {
                  type: 'booking_confirmation',
                  to: patient.phone,
                  patientName: `${patient.first_name} ${patient.last_name}`,
                  date: dateLabel,
                  time: timeLabel,
                },
              })
            }
          } catch {
            // SMS failure is silent — the booking is already saved.
          }
          // ── Update Online Booking Request if converted ──────────────
          if (activeBookingRequestId && created?.id) {
            try {
              await supabase
                .from('online_booking_requests')
                .update({
                  status: 'converted',
                  converted_appointment_id: created.id,
                  reviewed_at: new Date().toISOString(),
                })
                .eq('id', activeBookingRequestId)
            } catch {
              // Request status update error is non-fatal
            }
          }
        }
        chimes.playSuccess()
        setPendingLabOrderId(null)
        setActiveBookingRequestId(null)
        setWizardOpen(false)
        // The list defaults to "امروز" (today) — a newly-booked appointment
        // for any other date would silently vanish from view even though
        // it saved correctly, looking exactly like "ثبت می‌شه ولی نمایش
        // داده نمی‌شه". Switch to "همه" so it's guaranteed visible right
        // after creating it, regardless of which date was picked.
        if (!editingAppt && wizardData.date !== todayStr) setActiveFilter('all')
        await loadData()
        if (!editingAppt && !isRecurring && returnToPatientId && wizardData.patient_id === returnToPatientId) {
          setReturnToPatientId(null)
          navigate(`/patients/${returnToPatientId}`, { state: { initialTab: 'appointments' } })
        }
      },
    })
  }

  // ── Preview + Confirm for status change ──
  const quickStatus = (appt: AppointmentWithRelations, newStatus: string) => {
    const sm = getStatus(newStatus)
    // Completing an appointment is the natural moment to start the real
    // clinical record — without this link, staff had to separately
    // re-open Treatments, re-pick the same patient, and build an
    // encounter completely from scratch with no connection back to the
    // appointment that was just finished. That's real friction in a busy
    // clinic and a place data entry could just get skipped.
    const offerEncounter = newStatus === 'completed'
    confirmAction({
      type: 'status',
      title: 'تغییر وضعیت نوبت',
      fields: [
        { label: 'بیمار', value: patientName(appt), icon: <User size={16} />, highlight: true },
        {
          label: 'زمان',
          value: `${toJalaliStringPretty(appt.date)} ${toPersianDigits(appt.start_time)}`,
          icon: <Clock size={16} />,
        },
        { label: 'وضعیت فعلی', value: getStatus(appt.status).label },
        { label: 'وضعیت جدید', value: sm.label, highlight: true },
        ...(offerEncounter ? [{ label: 'ثبت ویزیت', value: 'همزمان یک ویزیت جدید برای ثبت درمان باز می‌شود' }] : []),
      ],
      onConfirm: async () => {
        const patch: Partial<AppointmentInput> = { status: newStatus }
        const nowIso = new Date().toISOString()
        if (newStatus === 'arrived' && !appt.check_in_time) {
          patch.check_in_time = nowIso
        } else if (newStatus === 'in_chair') {
          if (!appt.chair_entry_time) patch.chair_entry_time = nowIso
          if (!appt.check_in_time) patch.check_in_time = nowIso
        } else if (newStatus === 'completed') {
          if (!appt.chair_exit_time) patch.chair_exit_time = nowIso
        }
        await updateAppointment(appt.id, patch)
        chimes.playSuccess()
        if (offerEncounter) {
          const enc = await createEncounter({
            clinic_id: '',
            patient_id: appt.patient_id,
            doctor_id: appt.doctor_id || null,
            appointment_id: appt.id,
            encounter_date: appt.date,
            chief_complaint: appt.notes || null,
            diagnosis: null,
            treatment_plan: null,
            status: 'in_progress',
            total_amount: null,
            paid_amount: null,
            discount_amount: null,
            created_by: null,
            notes: null,
          })
          showToast('success', 'نوبت تکمیل شد — ویزیت جدید باز شد')
          navigate('/treatments', { state: { openEncounterId: enc.id } })
          return
        }
        await loadData()
      },
    })
  }

  const handleCallPatient = async (appt: AppointmentWithRelations) => {
    h.tap()
    const pName = patientName(appt)
    const uName = unitName(appt)
    const dName = doctorName(appt)

    // Calculate today's turn sequence
    const todayAppts = appointments
      .filter((a) => a.date === appt.date)
      .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''))
    const turnIndex = todayAppts.findIndex((a) => a.id === appt.id)
    const turnNumber = turnIndex >= 0 ? turnIndex + 1 : undefined

    const options = {
      patientName: pName,
      unitName: uName,
      doctorName: dName,
      turnNumber,
      fileNumber: appt.patient?.file_number,
    }

    broadcastPatientCall(options)
    await announcePatientCall(options)
    showToast(
      'info',
      `فراخوان ${turnNumber ? `نوبت ${toPersianDigits(turnNumber)}` : 'بیمار'}: ${pName} (مانیتور سالن انتظار)`
    )
  }

  // ── Quick Checkout for Finished Patient Care (تسویه سریع پایان درمان) ──
  const handleQuickCheckout = async () => {
    const parsedAmt = parseInt(checkoutAmount, 10) || 0
    if (!checkoutModalAppt || parsedAmt <= 0) {
      showToast('error', 'مبلغ پرداختی نامعتبر است')
      return
    }
    setCheckoutSubmitting(true)
    try {
      await createPayment({
        clinic_id: '',
        patient_id: checkoutModalAppt.patient_id,
        amount: parsedAmt,
        payment_method: checkoutMethod,
        payment_date: todayStr,
        status: 'completed',
        notes: `تسویه نهایی پس از اتمام کار پزشک${checkoutRrn ? ` — شماره پیگیری POS: ${checkoutRrn}` : ''}`,
        pos_rrn: checkoutRrn || null,
      })
      chimes.playSuccess()
      showToast('success', 'پرداخت با موفقیت ثبت شد و حساب بیمار تسویه گردید')
      setCheckoutModalAppt(null)
      await loadData()
    } catch (err) {
      chimes.playWarning()
      showToast('error', 'خطا در ثبت پرداخت')
    } finally {
      setCheckoutSubmitting(false)
    }
  }

  // ── Smart Clinical Cancellation with Reason ──
  const handleDelete = (appt: AppointmentWithRelations) => {
    setCancelReason(CANCELLATION_REASONS[0].label)
    setCancelNote('')
    setCancelModalAppt(appt)
  }

  const confirmCancelWithReason = async () => {
    if (!cancelModalAppt) return
    const noteSuffix = ` [علت لغو: ${cancelReason}${cancelNote.trim() ? ` - ${cancelNote.trim()}` : ''}]`
    const updatedNotes = ((cancelModalAppt.notes || '') + noteSuffix).trim()

    const freedSlot: SlotInfo = {
      date: cancelModalAppt.date,
      start_time: cancelModalAppt.start_time,
      doctor_id: cancelModalAppt.doctor_id,
      unit_id: cancelModalAppt.unit_id,
    }

    await updateAppointment(cancelModalAppt.id, {
      status: 'cancelled',
      notes: updatedNotes,
    })
    await recordAuditLog({
      table_name: 'appointments',
      operation: 'delete',
      record_id: cancelModalAppt.id,
      summary: `لغو نوبت ${cancelModalAppt.patient ? `${cancelModalAppt.patient.first_name} ${cancelModalAppt.patient.last_name}` : ''} به علت: «${cancelReason}»`,
    })
    chimes.playPop()
    setCancelModalAppt(null)
    showToast('info', 'نوبت لغو و علت در تاریخچه ثبت شد')
    await loadData()

    // Smart Waiting List Backfill Detection
    try {
      const wl = await fetchWaitingList()
      const candidates = matchWaitingListForCancelledSlot(freedSlot, wl)
      if (candidates.length > 0) {
        setFreedSlotInfo(freedSlot)
        setWaitingCandidates(candidates.slice(0, 5))
        setBackfillModalOpen(true)
      }
    } catch (err) {
      console.error('Error matching waiting list:', err)
    }
  }

  const handleAssignBackfill = async (candidate: MatchCandidate) => {
    if (!freedSlotInfo) return
    setAssigningBackfill(true)
    try {
      const pat = candidate.entry.patient
      await createAppointment({
        patient_id: candidate.entry.patient_id,
        doctor_id: freedSlotInfo.doctor_id || null,
        unit_id: freedSlotInfo.unit_id || null,
        date: freedSlotInfo.date,
        start_time: freedSlotInfo.start_time,
        end_time: addMinutes(freedSlotInfo.start_time, 30),
        type: 'treatment',
        status: 'scheduled',
        notes: `تخصیص‌یافته از صف انتظار (علت: ${candidate.entry.reason || '—'})`,
      })

      await updateWaitingEntry(candidate.entry.id, {
        status: 'scheduled',
      })

      chimes.playSuccess()
      showToast(
        'success',
        `نوبت جدید با موفقیت به ${pat ? `${pat.first_name} ${pat.last_name}` : 'بیمار لیست انتظار'} اختصاص داده شد`
      )
      setBackfillModalOpen(false)
      setWaitingCandidates([])
      setFreedSlotInfo(null)
      await loadData()
    } catch (err) {
      console.error('Error assigning backfill appointment:', err)
      chimes.playWarning()
      showToast('error', 'خطا در تخصیص نوبت از لیست انتظار')
    } finally {
      setAssigningBackfill(false)
    }
  }

  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  if (loading) {
    return (
      <div className="space-y-4 w-full" aria-busy="true" aria-live="polite">
        <div className="skeleton h-10 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className="w-full flex flex-col justify-start gap-2 pt-0 pb-0 select-text"
      {...ptr.handlers}
    >
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-primary-300 dark:border-primary-600 border-t-primary-600 dark:border-t-primary-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-primary-500 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* ═══ MinaDental Floot Account & Navigation Bar (rendered only if NOT inLayout to eliminate duplication) ═══ */}
      {!inLayout && (
        <div className="flex items-center justify-between gap-1.5 px-3 py-1 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/50 dark:border-slate-800/50 text-2xs sm:text-xs shadow-2xs backdrop-blur-xs" data-testid="floot-account-bar">
          <div className="text-right flex items-center gap-1.5">
            <span className="text-slate-400 font-medium">حساب: </span>
            <span className="font-extrabold text-slate-800 dark:text-slate-100">
              {profile?.full_name || 'کاربر کلینیک'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-2xs">
            <button
              type="button"
              onClick={() => navigate('/staff')}
              className="text-slate-600 dark:text-slate-400 hover:text-purple-600 font-bold transition-colors cursor-pointer"
            >
              مدیریت کارکنان
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <button
              type="button"
              onClick={() => navigate('/staff')}
              className="text-slate-600 dark:text-slate-400 hover:text-purple-600 font-bold transition-colors cursor-pointer"
            >
              حساب پزشکان
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-rose-500 hover:text-rose-600 font-bold transition-colors cursor-pointer"
            >
              خروج
            </button>
          </div>
        </div>
      )}

      {/* ═══ Safety Testing Advisory Banner ══════════════ */}
      {!inLayout && showTestBanner && (
        <div className="px-3 py-1.5 rounded-xl bg-purple-50/60 dark:bg-slate-900/80 border border-purple-200/50 dark:border-purple-900/40 flex items-center justify-between gap-2 text-2xs text-slate-700 dark:text-slate-300 shadow-2xs" data-testid="floot-safety-banner">
          <button
            type="button"
            onClick={() => setShowTestBanner(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            aria-label="بستن اعلان آزمایشی"
          >
            <X size={12} />
          </button>
          <p className="flex-1 text-center font-medium leading-tight truncate">
            نسخه در حال آزمون • تا تأیید امنیت و گردش کار، اطلاعات حساس بیماران را وارد نکنید.
          </p>
          <Shield size={13} className="text-purple-600 dark:text-purple-400 shrink-0" />
        </div>
      )}

      {/* Bolt Dental Care Appointments Header Card (Screenshot 000654) */}
      <div
        className="glass-card relative overflow-hidden p-4 flex flex-col gap-3"
        data-testid="floot-appointments-hero"
      >
        <div data-testid="dentalcare-appointments-hero" className="flex items-center justify-between gap-2 w-full">
          {/* Right (Start in RTL): Solid Amber Squircle Calendar + Title & Live Counts */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(245,158,11,0.34)]">
              <Calendar size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 flex-1 text-right">
              <h1 className="text-[19px] font-black text-slate-800 dark:text-white tracking-tight truncate">نوبت‌دهی</h1>
              <span className="sr-only">نوبت‌دهی و تقویم</span>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {toPersianDigits(
                  appointments.filter((a) => a.date === selectedCalDate && a.status !== 'cancelled').length
                )}{' '}
                نوبت این روز · {toPersianDigits(todaySummary.total + todaySummary.futureCount)} نوبت فعال
              </p>
            </div>
          </div>

          {/* Left (End in RTL): Signature Amber + Squircle Button */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openWizard()}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-amber-500 hover:bg-amber-600 text-white shadow-[0_6px_16px_rgba(245,158,11,0.34)] press-scale cursor-pointer flex items-center justify-center shrink-0 touch-manipulation"
              aria-label="ثبت نوبت جدید"
              title="ثبت نوبت جدید"
            >
              <Plus size={22} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* Interactive 7-Day Jalali Week Strip with Prev/Next Arrows (Screenshot 000654) */}
        {(() => {
          const base = new Date(`${selectedCalDate}T12:00:00`)
          const shiftDate = (days: number) => {
            h.tap()
            const d = new Date(base)
            d.setDate(d.getDate() + days)
            const iso = clinicLocalDate(d)
            setSelectedCalDate(iso)
            setViewMode('list')
            setActiveFilter(iso === todayStr ? 'today' : 'day')
          }
          const weekDays = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(base)
            d.setDate(base.getDate() - 3 + i)
            const iso = clinicLocalDate(d)
            const jalaliShort = toJalaliString(iso).split('/')[2] || ''
            const wd = persianWeekdaysShort[jsDateToPersianWeekday(d)] || ''
            const count = appointments.filter((a) => a.date === iso && a.status !== 'cancelled').length
            return { iso, jalaliDay: jalaliShort, wd, count, isToday: iso === todayStr }
          })
          const selectedWeekday = persianWeekdays[jsDateToPersianWeekday(base)] || ''
          const selectedJalali = toJalaliString(selectedCalDate)

          return (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1 w-full">
                <button
                  type="button"
                  onClick={() => shiftDate(-7)}
                  aria-label="هفته قبل"
                  className="w-8 h-12 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700/70 text-slate-500 hover:text-amber-600 flex items-center justify-center shrink-0 cursor-pointer press-scale"
                >
                  <ChevronRight size={16} />
                </button>
                <div className="grid grid-cols-7 gap-1 flex-1 min-w-0">
                  {weekDays.map((day) => {
                    const isSelected =
                      (activeFilter === 'day' && selectedCalDate === day.iso) ||
                      (activeFilter === 'today' && day.isToday)
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => {
                          h.select()
                          setSelectedCalDate(day.iso)
                          setViewMode('list')
                          setActiveFilter(day.isToday ? 'today' : 'day')
                        }}
                        className={`min-h-[54px] py-1.5 px-0.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer press-scale touch-manipulation ${
                          isSelected
                            ? 'bg-amber-500 text-white shadow-[0_6px_14px_rgba(245,158,11,0.34)] font-black'
                            : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-white/80 dark:border-slate-700/60 font-bold'
                        }`}
                      >
                        <span className={`text-[10px] leading-none ${isSelected ? 'text-amber-50' : 'text-slate-400'}`}>
                          {day.wd}
                        </span>
                        <span className={`text-sm font-black font-mono leading-tight ${isSelected ? 'text-white' : 'text-slate-800 dark:text-white'}`}>
                          {toPersianDigits(day.jalaliDay)}
                        </span>
                        {day.count > 0 && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-amber-500'}`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => shiftDate(7)}
                  aria-label="هفته بعد"
                  className="w-8 h-12 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700/70 text-slate-500 hover:text-amber-600 flex items-center justify-center shrink-0 cursor-pointer press-scale"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>

              {/* Centered Jalali Day Navigation Row (Screenshot 000654) */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  aria-label="روز قبل"
                  className="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-800/80 text-slate-500 hover:text-amber-600 flex items-center justify-center cursor-pointer press-scale"
                >
                  <ChevronRight size={16} />
                </button>
                <div className="text-center">
                  <p className="text-xs font-black text-slate-800 dark:text-white">
                    {selectedWeekday} · {toPersianDigits(selectedJalali)}
                  </p>
                  {selectedCalDate === todayStr && (
                    <p className="text-[10px] font-bold text-amber-500 mt-0.5">• امروز</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  aria-label="روز بعد"
                  className="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-800/80 text-slate-500 hover:text-amber-600 flex items-center justify-center cursor-pointer press-scale"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            </div>
          )
        })()}
      </div>

      {/* 3 Equal Frosted Stat Cards Below Header (Exact Screenshot 000654) */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <button
          type="button"
          onClick={() => {
            h.tap()
            setSelectedCalDate(todayStr)
            setViewMode('list')
            setActiveFilter('today')
          }}
          className="glass-card p-3.5 text-center cursor-pointer press-scale touch-manipulation"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-amber-500 mb-1" aria-hidden="true" />
          <span className="block text-xl font-black text-slate-800 dark:text-white tabular-nums leading-tight">
            {toPersianDigits(todaySummary.total)}
          </span>
          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">امروز</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setViewMode('list')
            setActiveFilter('all')
          }}
          className="glass-card p-3.5 text-center cursor-pointer press-scale touch-manipulation"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mb-1" aria-hidden="true" />
          <span className="block text-xl font-black text-slate-800 dark:text-white tabular-nums leading-tight">
            {toPersianDigits(appointments.filter((a) => a.status === 'completed').length)}
          </span>
          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">تکمیل‌شده</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setViewMode('list')
            setActiveFilter('future')
          }}
          className="glass-card p-3.5 text-center cursor-pointer press-scale touch-manipulation"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-blue-500 mb-1" aria-hidden="true" />
          <span className="block text-xl font-black text-slate-800 dark:text-white tabular-nums leading-tight">
            {toPersianDigits(todaySummary.futureCount)}
          </span>
          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">در انتظار</span>
        </button>
      </div>

      {/* Hidden backward-compatible container for legacy test hooks */}
      <div data-testid="appointments-self-booking-banner" className="hidden" aria-hidden="true" />

      {/* ── Online booking requests (نوبت‌دهی آنلاین) ── */}
      {bookingRequests.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-l from-primary-50 to-white dark:from-primary-900/20 dark:to-transparent border border-primary-100 dark:border-primary-800">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-xs font-bold text-primary-700 dark:text-primary-400 flex items-center gap-1.5">
              <Globe size={14} /> درخواست‌های نوبت آنلاین
            </p>
            <Badge color="error">{toPersianDigits(bookingRequests.length)}</Badge>
          </div>
          <div className="space-y-2">
            {bookingRequests.map((req) => (
              <div key={req.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-800">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 break-words leading-tight">
                    {req.full_name}
                  </p>
                  <p className="text-2xs text-slate-400">
                    {toPersianDigits(req.phone)}
                    {req.preferred_date && ` — ${toJalaliStringPretty(req.preferred_date)}`}
                    {req.preferred_time && ` ساعت ${toPersianDigits(req.preferred_time)}`}
                  </p>
                </div>
                <button
                  onClick={() => openWizardFromRequest(req)}
                  className="px-2.5 py-1.5 rounded-lg bg-primary-700 text-white text-2xs font-bold shrink-0"
                >
                  تبدیل به نوبت
                </button>
                <button
                  onClick={async () => {
                    h.warning()
                    await rejectBookingRequest(req.id)
                    await loadData()
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 text-2xs font-bold shrink-0"
                >
                  رد
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Single-Line Compact Segmented Navigation & Tools Rail ── */}
      <div className="flex items-center justify-between gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800 shadow-sm" data-testid="floot-appointments-pills">
        {/* Sub-tabs Capsule Pills in RTL Order (امروز -> تقویم -> همه -> یونیت‌ها) */}
        <div className="grid grid-cols-4 sm:flex items-center gap-1 flex-1 min-w-0" data-testid="dentalcare-appointments-nav">
          <button
            type="button"
            aria-label="امروز"
            onClick={() => {
              h.select()
              setViewMode('list')
              setActiveFilter('today')
            }}
            className={`min-h-[44px] px-1.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-black text-center whitespace-nowrap truncate transition-all cursor-pointer touch-manipulation ${
              viewMode === 'list' && activeFilter === 'today'
                ? 'bg-indigo-600 text-white shadow-xs font-black'
                : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200/90 dark:border-slate-700 font-bold'
            }`}
          >
            امروز
          </button>
          <button
            type="button"
            aria-label="تقویم شمسی"
            onClick={() => {
              h.select()
              setViewMode('calendar')
            }}
            className={`min-h-[44px] px-1.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-black text-center whitespace-nowrap truncate transition-all cursor-pointer touch-manipulation ${
              viewMode === 'calendar'
                ? 'bg-indigo-600 text-white shadow-xs font-black'
                : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200/90 dark:border-slate-700 font-bold'
            }`}
          >
            <span className="sm:hidden">تقویم</span>
            <span className="hidden sm:inline">تقویم شمسی</span>
          </button>
          <button
            type="button"
            aria-label="همه نوبت‌ها"
            onClick={() => {
              h.select()
              setViewMode('list')
              setActiveFilter('all')
            }}
            className={`min-h-[44px] px-1.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-black text-center whitespace-nowrap truncate transition-all cursor-pointer touch-manipulation ${
              viewMode === 'list' && activeFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-xs font-black'
                : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200/90 dark:border-slate-700 font-bold'
            }`}
          >
            <span className="sm:hidden">همه</span>
            <span className="hidden sm:inline">همه نوبت‌ها</span>
          </button>
          <button
            type="button"
            aria-label="پزشکان و یونیت‌ها"
            onClick={() => {
              h.select()
              setViewMode('operatory')
            }}
            className={`min-h-[44px] px-1.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-black text-center whitespace-nowrap truncate transition-all cursor-pointer touch-manipulation ${
              viewMode === 'operatory'
                ? 'bg-indigo-700 text-white shadow-xs font-black'
                : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200/90 dark:border-slate-700 font-bold'
            }`}
          >
            <span className="sm:hidden">یونیت‌ها</span>
            <span className="hidden sm:inline">پزشکان و یونیت‌ها</span>
          </button>
        </div>

        {/* Action icons on left (Online Booking, Unified Search/Filter Drawer & Print) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              h.tap()
              setSelfBookingModalOpen(true)
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer border bg-white dark:bg-slate-800/80 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-700 border-slate-200/90 dark:border-slate-700 shadow-xs touch-manipulation"
            aria-label="نوبت‌دهی آنلاین"
            title="لینک و پورتال نوبت‌دهی آنلاین"
          >
            <Sparkles size={15} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() => {
              h.tap()
              setShowSearch(!showSearch)
            }}
            className={`relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer border touch-manipulation ${
              showSearch || Boolean(searchQuery) || Boolean(filterDoctorId) || Boolean(filterUnitId)
                ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border-slate-200/90 dark:border-slate-700 shadow-xs'
            }`}
            aria-label="جستجو و فیلتر نوبت‌ها"
            title="جستجو و فیلتر پزشک/یونیت"
          >
            <Search size={15} strokeWidth={2.4} />
            {(searchQuery ? 1 : 0) + (filterDoctorId ? 1 : 0) + (filterUnitId ? 1 : 0) > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] font-black flex items-center justify-center border border-white dark:border-slate-900">
                {toPersianDigits((searchQuery ? 1 : 0) + (filterDoctorId ? 1 : 0) + (filterUnitId ? 1 : 0))}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              h.confirm()
              const targetDate = selectedCalDate || todayStr
              const dayAppts = appointments
                .filter((a) => a.date === targetDate)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
              const rows = dayAppts
                .map((a) => {
                  const p = escapeHtml(a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'نامشخص')
                  const d = escapeHtml(a.doctor?.name ? `دکتر ${a.doctor.name.replace(/^(دکتر\s+)+/g, '')}` : '—')
                  const t = escapeHtml(getType(a.type).label)
                  const s = escapeHtml(getStatus(a.status).label)
                  const u = escapeHtml(a.unit?.name || '—')
                  return `<tr><td>${toPersianDigits(a.start_time)}</td><td>${p}</td><td>${d}</td><td>${t}</td><td>${s}</td><td>${u}</td></tr>`
                })
                .join('')
              const doc = buildPrintDocument({
                title: `نوبت‌نامه ${toJalaliStringPretty(targetDate)}`,
                styles: `
                  body { padding: 28px; direction: rtl; font-family: Tahoma, Arial, sans-serif; color: #1e293b; }
                  h1 { font-size: 16px; margin-bottom: 12px; border-bottom: 2px solid #0d9488; padding-bottom: 6px; color: #0d9488; }
                  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
                  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
                  th { background: #f1f5f9; font-weight: bold; color: #334155; }
                  tr:nth-child(even) { background: #f8fafc; }
                `,
                bodyHtml: `
                  <h1>کلینیک دندانپزشکی مینادنتال — نوبت‌نامه ${toJalaliStringPretty(targetDate)} (${toPersianDigits(dayAppts.length)} نوبت)</h1>
                  <table>
                    <thead>
                      <tr><th>ساعت</th><th>بیمار</th><th>پزشک</th><th>نوع</th><th>وضعیت</th><th>یونیت</th></tr>
                    </thead>
                    <tbody>${rows}</tbody>
                  </table>
                `,
                shareText: `نوبت‌نامه روزانه کلینیک دندانپزشکی مینادنتال — ${toJalaliStringPretty(targetDate)}\nتعداد نوبت‌ها: ${toPersianDigits(dayAppts.length)}`,
              })
              const opened = openPrintHtml(doc)
              if (!opened) {
                showToast('error', 'پاپ‌آپ مرورگر مسدود شده است — لطفاً مجوز پنجره چاپ را فعال کنید')
              }
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border border-slate-200/90 dark:border-slate-700 flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-xs touch-manipulation"
            title="پرینت نوبت‌نامه امروز"
            aria-label="پرینت نوبت‌نامه امروز"
          >
            <Printer size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-lg space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative">
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نوبت بر اساس نام بیمار، کد ملی، شماره موبایل یا پزشک..."
              aria-label="جستجوی نوبت بر اساس نام بیمار"
              className="w-full min-h-[44px] pr-10 pl-9 py-2.5 rounded-xl border border-purple-200/80 dark:border-purple-800/60 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center absolute left-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="پاک کردن متن جستجو"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="فیلتر بر اساس پزشک"
              value={filterDoctorId}
              onChange={(e) => setFilterDoctorId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <option value="">همه پزشکان</option>
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
            <select
              aria-label="فیلتر بر اساس یونیت"
              value={filterUnitId}
              onChange={(e) => setFilterUnitId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <option value="">همه یونیت‌ها</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          {(searchQuery || filterDoctorId || filterUnitId) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setFilterDoctorId('')
                setFilterUnitId('')
              }}
              className="w-full min-h-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>
      )}

      {/* ── Section Header (True RTL: Title on Right, Count + Quick Add on Left) ── */}
      {viewMode === 'list' && (
        <div className="flex items-center justify-between px-1 pt-1 pb-1" data-testid="appointments-section-header">
          <div className="text-right">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
              {activeFilter === 'today' ? 'نوبت‌های امروز' : activeFilter === 'tomorrow' ? 'نوبت‌های فردا' : activeFilter === 'week' ? 'نوبت‌های این هفته' : 'فهرست نوبت‌ها'}
            </h2>
            <p className="text-xs text-purple-600 dark:text-purple-400 font-bold mt-0.5">
              {toPersianDigits(filtered.length)} رکورد ثبت‌شده
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span data-testid="appointments-quick-add" className="sr-only">+ افزودن نوبت</span>
            <span className="px-3 py-1 rounded-xl bg-purple-100 text-purple-800 text-xs font-black">
              {toPersianDigits(filtered.length)} نوبت
            </span>
          </div>
        </div>
      )}

      {/* ── Calendar view ── */}
      {viewMode === 'calendar' && (
        <div className="space-y-4" data-testid="appointments-calendar-view">
          <PersianCalendar
            selectedDate={selectedCalDate}
            onDateSelect={(d) => {
              h.select()
              setSelectedCalDate(d)
            }}
            appointments={appointments.map((a) => ({ date: a.date, status: a.status }))}
          />

          {/* Quick Date Navigation Toolbar */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  const d = new Date(`${selectedCalDate}T12:00:00Z`)
                  d.setUTCDate(d.getUTCDate() - 1)
                  setSelectedCalDate(clinicLocalDate(d))
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                title="روز قبل"
              >
                روز قبل
              </button>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSelectedCalDate(todayStr)
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-purple-100 dark:bg-purple-950/60 hover:bg-purple-200 text-xs font-black text-purple-700 dark:text-purple-300 transition-colors cursor-pointer"
                title="رفتن به امروز"
              >
                امروز
              </button>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  const d = new Date(`${selectedCalDate}T12:00:00Z`)
                  d.setUTCDate(d.getUTCDate() + 1)
                  setSelectedCalDate(clinicLocalDate(d))
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                title="روز بعد"
              >
                روز بعد
              </button>
            </div>

            <div className="text-right">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5 justify-end">
                <span>{toJalaliStringPretty(selectedCalDate)}</span>
                {getHoliday(toJalaliString(selectedCalDate)) && (
                  <span className="status-pill bg-error-50 text-error-600 text-2xs">
                    {getHoliday(toJalaliString(selectedCalDate))}
                  </span>
                )}
              </h3>
              <p className="text-2xs text-slate-400 dark:text-slate-500 mt-0.5">
                {toPersianDigits(appointments.filter((a) => a.date === selectedCalDate).length)} نوبت ثبت‌شده در این روز
              </p>
            </div>
          </div>

          {/* Daily Schedule Timeline Slots */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-2xs font-bold text-slate-500 dark:text-slate-400">
                زمان‌بندی اسلات‌های کلینیک (۰۹:۰۰ الی ۲۰:۰۰)
              </span>
              <button
                type="button"
                onClick={() => openWizard(null, { date: selectedCalDate })}
                className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> رزرو سفارشی
              </button>
            </div>

            {(() => {
              const dayAppts = appointments.filter((a) => a.date === selectedCalDate)
              const baseSlots = [
                '08:00', '08:30',
                '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
                '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
                '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
                '19:00', '19:30', '20:00', '20:30', '21:00',
              ]
              const extraSlots = dayAppts
                .map((a) => (a.start_time || '').slice(0, 5))
                .filter((t) => /^\d{2}:\d{2}$/.test(t) && !baseSlots.includes(t))
              const timeSlots = Array.from(new Set([...baseSlots, ...extraSlots])).sort()

              return timeSlots.map((slot) => {
                const appt = dayAppts.find((a) => {
                  const s = a.start_time.slice(0, 5)
                  const startMin = toMinutesSafe(a.start_time)
                  const endMin = toMinutesSafe(a.end_time || addMinutes(a.start_time, 30))
                  const slotMin = toMinutesSafe(slot)
                  return s === slot || (startMin <= slotMin && endMin > slotMin)
                })

                if (appt) {
                  const tm = getType(appt.type)
                  const sm = getStatus(appt.status)
                  return (
                    <div
                      key={`slot-${slot}-${appt.id}`}
                      className="p-3 rounded-2xl bg-white dark:bg-slate-900 border-r-4 border-r-purple-600 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5 cursor-pointer hover:shadow-md transition-all group"
                      onClick={() => openWizard(appt)}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openWizard(appt)
                          }}
                          className="px-2.5 py-1 rounded-xl bg-purple-600 text-white font-mono font-bold text-xs shadow-xs"
                        >
                          {toPersianDigits(appt.start_time)}
                        </button>
                        <span className={`status-pill ${sm.bg} ${sm.color} text-2xs`}>{sm.label}</span>
                      </div>

                      <div className="flex-1 min-w-0 text-right">
                        <p className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 truncate group-hover:text-purple-600 transition-colors">
                          {patientName(appt)} • {tm.label}
                        </p>
                        <p className="text-2xs text-slate-400 mt-0.5 truncate">
                          پزشک: {doctorName(appt)} {unitName(appt) ? `• ${unitName(appt)}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {appt.patient?.phone && (
                          <a
                            href={`tel:${appt.patient.phone}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 flex items-center justify-center hover:bg-primary-100 touch-manipulation"
                            title="تماس با بیمار"
                          >
                            <Phone size={15} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            setSelectedDrawerAppt(appt)
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 flex items-center justify-center hover:bg-purple-100 hover:text-purple-600"
                          title="جزئیات پرونده و نوبت"
                        >
                          <ChevronLeft size={16} />
                        </button>
                      </div>
                    </div>
                  )
                }

                // Empty Slot Row
                return (
                  <div
                    key={`empty-${slot}`}
                    className="p-2.5 rounded-2xl bg-white/60 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 hover:bg-purple-50/40 dark:hover:bg-purple-950/20 hover:border-purple-300 transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => openWizard(null, { date: selectedCalDate, start_time: slot, end_time: addMinutes(slot, 30) })}
                      className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono font-bold text-xs hover:bg-purple-600 hover:text-white transition-colors"
                      title="رزرو این ساعت"
                    >
                      {toPersianDigits(slot)}
                    </button>

                    <div className="flex-1 text-right">
                      <span className="text-2xs text-slate-400 dark:text-slate-500 font-medium">
                        اسلات خالی — آماده پذیرش و رزرو نوبت
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openWizard(null, { date: selectedCalDate, start_time: slot, end_time: addMinutes(slot, 30) })}
                      className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 hover:bg-purple-600 hover:text-white text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-2xs font-black shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} strokeWidth={2.4} /> رزرو این ساعت
                    </button>
                  </div>
                )
              })
            })()}
          </div>
        </div>
      )}

      {/* ── Multi-Chair Operatory Grid view (نمای ستونی یونیت‌ها و صندلی‌ها) ── */}
      {viewMode === 'operatory' && (
        <MultiChairGrid
          selectedDate={selectedCalDate}
          onDateChange={(d) => setSelectedCalDate(d)}
          units={units}
          doctors={doctors}
          appointments={appointments}
          onSelectAppointment={(appt) => openWizard(appt)}
          onCallPatient={handleCallPatient}
          onQuickStatus={quickStatus}
          onNewAppointmentAtSlot={(date, startTime, unitId, doctorId) => {
            openWizard(null, {
              date,
              start_time: startTime,
              end_time: addMinutes(startTime, 30),
              unit_id: unitId || '',
              doctor_id: doctorId || '',
            })
          }}
        />
      )}

      {/* ── Appointment list ── */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="p-8 sm:p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-300 flex items-center justify-center shadow-inner">
                <Calendar size={28} strokeWidth={2.2} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100">نوبتی برای این بازه یافت نشد</h3>
                <p className="text-2xs text-slate-400 mt-1">با تغییر فیلترها یا فشردن «نوبت جدید» اولین نوبت را ثبت کنید</p>
              </div>
              <button
                type="button"
                onClick={() => openWizard()}
                className="mt-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-black shadow-xs press-scale flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={15} strokeWidth={2.8} />
                <span>+ ثبت نوبت جدید</span>
              </button>
            </div>
          ) : (
          <div className="space-y-2.5">
            {(() => {
              const expiredList = filtered.filter(
                (a) =>
                  evaluateAppointmentTimeState({
                    appointment_date: a.date,
                    start_time: a.start_time,
                    end_time: a.end_time,
                    status: a.status,
                  }).isExpired
              )
              if (expiredList.length === 0) return null
              return (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/90 dark:border-rose-800/60 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-extrabold text-rose-800 dark:text-rose-200">
                    ⏰ {toPersianDigits(expiredList.length)} نوبت زمان‌گذشته بدون حضور ثبت‌شده است
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      h.warning()
                      confirmAction({
                        type: 'status',
                        title: 'بستن نوبت‌های زمان‌گذشته (عدم حضور)',
                        warning: `وضعیت ${toPersianDigits(expiredList.length)} نوبت زمان‌گذشته به «غیبت» تغییر می‌کند تا اسلات‌ها آزاد و در آمار غیبت ثبت شوند.`,
                        fields: [{ label: 'تعداد نوبت‌ها', value: `${toPersianDigits(expiredList.length)} مورد`, highlight: true }],
                        confirmLabel: 'ثبت غیبت دسته‌جمعی',
                        onConfirm: async () => {
                          for (const exp of expiredList) {
                            await updateAppointment(exp.id, { status: 'no_show' })
                          }
                          chimes.playPop()
                          showToast('success', `${toPersianDigits(expiredList.length)} نوبت زمان‌گذشته به «غیبت» تغییر یافت`)
                          await loadData()
                        },
                      })
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-2xs font-black transition-colors cursor-pointer touch-manipulation"
                  >
                    ثبت عدم حضور ({toPersianDigits(expiredList.length)})
                  </button>
                </div>
              )
            })()}
            {filtered.map((appt, idx) => {
              const timeEval = evaluateAppointmentTimeState({
                appointment_date: appt.date,
                start_time: appt.start_time,
                end_time: appt.end_time,
                status: appt.status,
              })
              const cardRawPhone = appt.patient?.phone || ''
              const cardCleanPhone = cardRawPhone ? cardRawPhone.replace(/\D/g, '').replace(/^0/, '98') : null
              const rawBalance = appt.patient_id ? patientBalances.get(appt.patient_id)?.balance ?? 0 : 0
              const financial = computeFinancialStanding(rawBalance)
              const openWork = (appt.patient_id ? openWorkByPatient.get(appt.patient_id) : null) ?? EMPTY_OPEN_WORK
              const futureAppts = appt.patient_id
                ? findPatientFutureAppointments({
                    patientId: appt.patient_id,
                    appointments,
                    todayStr,
                    currentAppt: { id: appt.id, date: appt.date, start_time: appt.start_time },
                  })
                : []
              const nextFuture = futureAppts[0] ?? null
              const sm = getStatus(appt.status)
              const unitLabel = unitName(appt)
              const fileNoRaw = appt.patient?.file_number
                ? appt.patient.file_number.startsWith('#')
                  ? appt.patient.file_number
                  : `#${appt.patient.file_number}`
                : null

              return (
                <div
                  key={appt.id}
                  data-testid="floot-appointment-card"
                  className="clinical-bento-card w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-3 sm:p-4 transition-all duration-200 flex flex-col gap-2.5 cursor-pointer group select-none shadow-2xs hover:shadow-md hover:border-purple-300/80 dark:hover:border-purple-700/80"
                  style={{ animationDelay: `${Math.min(idx, 15) * 25}ms` }}
                  onClick={() => {
                    h.tap()
                    if (appt.patient_id) navigate(`/patients/${appt.patient_id}`)
                    else openWizard(appt)
                  }}
                >
                  {/* Row 1: Patient Name + File Number + Time + Doctor + Unit (Right) | Single Non-Duplicated Contact & Edit Icons (Left) */}
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] dark:bg-purple-950/80 text-[#7C3AED] dark:text-purple-300 flex items-center justify-center shrink-0 shadow-2xs border border-purple-200/50 dark:border-purple-800/40 mt-0.5">
                        <CalendarCheck size={18} strokeWidth={2.4} />
                      </div>

                      <div className="flex-1 min-w-0 text-right space-y-1">
                        {/* Patient Name + Isolated LTR File Number Badge */}
                        <div className="flex items-center justify-start gap-1.5 flex-wrap">
                          <span className="font-black text-sm text-slate-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors leading-snug">
                            {patientName(appt)}
                          </span>
                          {fileNoRaw && (
                            <span
                              dir="ltr"
                              className="inline-block [unicode-bidi:isolate] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-amber-200 border border-slate-200/80 dark:border-slate-700 text-2xs font-mono font-bold tracking-tight"
                              title="شماره پرونده"
                            >
                              {`\u2066${fileNoRaw}\u2069`}
                            </span>
                          )}
                          <span className={`status-pill ${sm.bg} ${sm.color} text-2xs font-black`}>
                            {sm.label}
                          </span>
                          {timeEval.label && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-2xs font-black ${
                                timeEval.phase === 'expired_no_show'
                                  ? 'bg-rose-600 text-white'
                                  : timeEval.phase === 'grace_delay'
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : timeEval.phase === 'live_now'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {timeEval.label}
                            </span>
                          )}
                        </div>

                        {/* Screen-reader friendly patient identity */}
                        <p className="sr-only">
                          نام مراجعه‌کننده: {appt.patient?.first_name || '—'} • نام خانوادگی مراجعه‌کننده: {appt.patient?.last_name || '—'}
                        </p>

                        {/* Appointment Time + Doctor + Unit */}
                        <div className="flex items-center justify-start gap-1.5 flex-wrap text-xs">
                          <span className="inline-flex items-center gap-1 flex-wrap px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200/70 dark:border-indigo-800/60 font-mono font-black text-2xs">
                            <Clock size={11} className="shrink-0" />
                            {appt.date !== todayStr && (
                              <span className="whitespace-nowrap">{toJalaliStringPretty(appt.date)} •</span>
                            )}
                            <span className="whitespace-nowrap">
                              {toPersianDigits(appt.start_time)}
                              {appt.end_time ? ` تا ${toPersianDigits(appt.end_time)}` : ''}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-2xs font-bold text-slate-700 dark:text-slate-300">
                            <Stethoscope size={11} className="text-purple-600 dark:text-purple-400 shrink-0" />
                            <span>{doctorName(appt)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-2xs font-bold text-teal-700 dark:text-teal-300">
                            <Armchair size={11} className="shrink-0" />
                            <span>{unitLabel || 'یونیت تعیین‌نشده'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Top-Left Compact Actions (Single instance — never duplicated at bottom) */}
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {cardCleanPhone && (
                        <a
                          href={`tel:${cardCleanPhone}`}
                          onClick={() => h.tap()}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 border border-teal-200/60 dark:border-teal-800/50 transition-colors flex items-center justify-center touch-manipulation"
                          title="تماس با بیمار"
                          aria-label="تماس با بیمار"
                        >
                          <Phone size={15} />
                        </a>
                      )}
                      {cardCleanPhone && (
                        <a
                          href={`sms:+${cardCleanPhone}?body=${encodeURIComponent(`سلام ${patientName(appt)} عزیز، نوبت دندانپزشکی شما برای تاریخ ${toJalaliStringPretty(appt.date)} ساعت ${toPersianDigits(appt.start_time)} ثبت شده است.`)}`}
                          onClick={() => h.tap()}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200/60 dark:border-emerald-800/50 transition-colors flex items-center justify-center touch-manipulation"
                          title="پیامک به بیمار"
                          aria-label="پیامک به بیمار"
                        >
                          <MessageSquare size={15} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          openWizard(appt)
                        }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100/75 dark:bg-slate-800/80 border-0 text-slate-700 dark:text-slate-200 hover:bg-purple-100 hover:text-purple-700 transition-colors flex items-center justify-center cursor-pointer touch-manipulation"
                        title="ویرایش نوبت"
                        aria-label="ویرایش نوبت"
                      >
                        <Edit2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Financial Standing (Debtor/Credit/Settled) + Open Work Status + Future Appointment */}
                  <div
                    className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Financial Standing Pill */}
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (appt.patient_id) navigate(`/patients/${appt.patient_id}`, { state: { initialTab: 'payments' } })
                        else navigate('/billing')
                      }}
                      data-testid="appointment-financial-badge"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-2xs font-black border transition-colors cursor-pointer ${
                        financial.status === 'debtor'
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                          : financial.status === 'credit'
                            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      <DollarSign size={12} className="shrink-0" />
                      {financial.status === 'debtor'
                        ? `بدهکار: ${toPersianDigits(formatCurrency(financial.absAmount))} ت`
                        : financial.status === 'credit'
                          ? `بستانکار: ${toPersianDigits(formatCurrency(financial.absAmount))} ت`
                          : 'تسویه کامل'}
                    </button>

                    {/* Open / Unfinished Work Badge */}
                    <span
                      data-testid="appointment-open-work-badge"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-2xs font-black border ${
                        openWork.hasOpenWork
                          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-slate-700'
                      }`}
                    >
                      {openWork.hasOpenWork ? (
                        <>
                          <AlertTriangle size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>کار نیمه‌کاره باز: {openWork.labels.join(' · ')}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={12} className="shrink-0 text-slate-400" />
                          <span>بدون کار نیمه‌کاره باز</span>
                        </>
                      )}
                    </span>

                    {/* Future Appointment Badge (if patient has another upcoming appointment) */}
                    {nextFuture && (
                      <span
                        data-testid="appointment-future-visit-badge"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-2xs font-black bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                      >
                        <Calendar size={12} className="shrink-0" />
                        <span>
                          نوبت آینده: {toJalaliStringPretty(nextFuture.date)} • {toPersianDigits(nextFuture.start_time)}
                          {futureAppts.length > 1 ? ` (+${toPersianDigits(futureAppts.length - 1)})` : ''}
                        </span>
                      </span>
                    )}

                    {/* Quick Reception & Checkout Workflow Action */}
                    {(appt.status === 'scheduled' || appt.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => quickStatus(appt, 'arrived')}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl text-2xs font-black bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1 shadow-2xs cursor-pointer touch-manipulation"
                      >
                        <CheckCircle2 size={12} />
                        <span>ثبت حضور</span>
                      </button>
                    )}
                    {appt.status === 'arrived' && (
                      <button
                        type="button"
                        onClick={() => quickStatus(appt, 'in_chair')}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl text-2xs font-black bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-1 shadow-2xs cursor-pointer touch-manipulation"
                      >
                        <Armchair size={12} />
                        <span>روی یونیت</span>
                      </button>
                    )}
                    {appt.status === 'in_chair' && (
                      <button
                        type="button"
                        onClick={() => quickStatus(appt, 'completed')}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl text-2xs font-black bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-2xs cursor-pointer touch-manipulation"
                      >
                        <CheckCircle2 size={12} />
                        <span>تکمیل نوبت</span>
                      </button>
                    )}
                    {appt.status === 'completed' && financial.status === 'debtor' && (
                      <button
                        type="button"
                        onClick={() => {
                          h.confirm()
                          setCheckoutAmount(String(Math.round(financial.absAmount)))
                          setCheckoutMethod('pos')
                          setCheckoutRrn('')
                          setCheckoutModalAppt(appt)
                        }}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl text-2xs font-black bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-2xs cursor-pointer touch-manipulation"
                      >
                        <DollarSign size={12} />
                        <span>تسویه سریع</span>
                      </button>
                    )}
                  </div>

                  {/* Row 3: Unified 4-Module Quick Links (درمان · مالی · ایمپلنت · لابراتوار) */}
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-slate-100/80 dark:border-slate-800/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (appt.patient_id) navigate(`/patients/${appt.patient_id}`, { state: { initialTab: 'treatments' } })
                        else navigate('/treatments')
                      }}
                      className="min-h-[44px] px-2 py-1.5 rounded-xl bg-purple-50/90 dark:bg-purple-950/40 hover:bg-purple-100 text-purple-800 dark:text-purple-200 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 border border-purple-200/70 dark:border-purple-800/50 transition-colors cursor-pointer touch-manipulation"
                    >
                      <Stethoscope size={13} className="shrink-0" />
                      <span>درمان</span>
                      {openWork.unfinishedTreatmentsCount > 0 && (
                        <span className="px-1 py-0.2 rounded-md bg-purple-600 text-white text-[10px] font-mono">
                          {toPersianDigits(openWork.unfinishedTreatmentsCount)}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (appt.patient_id) navigate(`/patients/${appt.patient_id}`, { state: { initialTab: 'payments' } })
                        else navigate('/billing')
                      }}
                      className="min-h-[44px] px-2 py-1.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 border border-emerald-200/70 dark:border-emerald-800/50 transition-colors cursor-pointer touch-manipulation"
                    >
                      <DollarSign size={13} className="shrink-0" />
                      <span>مالی</span>
                      {financial.status === 'debtor' && (
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-label="بدهکار" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (appt.patient_id) navigate(`/patients/${appt.patient_id}`, { state: { initialTab: 'implants' } })
                        else navigate('/implants')
                      }}
                      className="min-h-[44px] px-2 py-1.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-800 dark:text-indigo-200 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 border border-indigo-200/70 dark:border-indigo-800/50 transition-colors cursor-pointer touch-manipulation"
                    >
                      <Bone size={13} className="shrink-0" />
                      <span>ایمپلنت</span>
                      {openWork.openImplantsCount > 0 && (
                        <span className="px-1 py-0.2 rounded-md bg-indigo-600 text-white text-[10px] font-mono">
                          {toPersianDigits(openWork.openImplantsCount)}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (appt.patient_id) navigate(`/patients/${appt.patient_id}`, { state: { initialTab: 'labOrders' } })
                        else navigate('/laboratory')
                      }}
                      className="min-h-[44px] px-2 py-1.5 rounded-xl bg-cyan-50/90 dark:bg-cyan-950/40 hover:bg-cyan-100 text-cyan-800 dark:text-cyan-200 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 border border-cyan-200/70 dark:border-cyan-800/50 transition-colors cursor-pointer touch-manipulation"
                    >
                      <FlaskConical size={13} className="shrink-0" />
                      <span>لابراتوار</span>
                      {openWork.openLabOrdersCount > 0 && (
                        <span className="px-1 py-0.2 rounded-md bg-cyan-600 text-white text-[10px] font-mono">
                          {toPersianDigits(openWork.openLabOrdersCount)}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        </div>
      )}

      {/* ── 4-Step Wizard ── */}
      {wizardOpen && (
        <Modal
          open={wizardOpen}
          onClose={() => {
            setWizardOpen(false)
            setReturnToPatientId(null)
          }}
          title={editingAppt ? 'ویرایش نوبت' : 'نوبت جدید'}
          accentColor="#f59e0b"
          icon={<Calendar size={20} />}
          size="full"
        >
          <div className="space-y-5">
            {/* Progress bar with free 1-tap navigation */}
            <div className="flex items-center gap-2">
              {['بیمار', 'پزشک و یونیت', 'زمان‌بندی', 'جزئیات'].map((label, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    h.tap()
                    setWizardStep(i)
                  }}
                  className="flex-1 flex flex-col items-center gap-1.5 cursor-pointer"
                >
                  <div
                    className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-sm font-bold transition-all-smooth ${
                      i < wizardStep
                        ? 'bg-purple-600 text-white'
                        : i === wizardStep
                          ? 'bg-purple-700 text-white ring-4 ring-purple-100 dark:ring-purple-900/60 pulse-glow shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    {i < wizardStep ? <CheckCircle2 size={18} /> : toPersianDigits(i + 1)}
                  </div>
                  <span className={`text-2xs font-semibold ${i <= wizardStep ? 'text-purple-900 dark:text-purple-300 font-bold' : 'text-slate-400'}`}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-purple-500 to-indigo-600 rounded-full transition-all-smooth"
                style={{ width: `${((wizardStep + 1) / 4) * 100}%` }}
              />
            </div>

            {/* Persistent Booking Reminder Banner across steps 1-3 */}
            {wizardStep > 0 &&
              wizardData.patient_id &&
              (() => {
                const p = patients.find((x) => x.id === wizardData.patient_id)
                if (!p) return null
                const fin = computeFinancialStanding(patientBalances.get(p.id)?.balance ?? 0)
                const ow = openWorkByPatient.get(p.id) ?? EMPTY_OPEN_WORK
                const futs = findPatientFutureAppointments({
                  patientId: p.id,
                  appointments,
                  todayStr,
                  currentAppt: editingAppt
                    ? { id: editingAppt.id, date: editingAppt.date, start_time: editingAppt.start_time }
                    : null,
                })
                if (fin.status === 'settled' && !ow.hasOpenWork && futs.length === 0) return null
                return (
                  <div
                    data-testid="booking-wizard-reminder-strip"
                    className="p-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center gap-1.5 text-2xs font-black"
                  >
                    <span className="text-amber-900 dark:text-amber-200 flex items-center gap-1">
                      <AlertTriangle size={13} className="text-amber-600 shrink-0" />
                      یادآوری {p.first_name} {p.last_name}:
                    </span>
                    {fin.status === 'debtor' && (
                      <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        بدهکار: {toPersianDigits(formatCurrency(fin.absAmount))} ت
                      </span>
                    )}
                    {fin.status === 'credit' && (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                        بستانکار: {toPersianDigits(formatCurrency(fin.absAmount))} ت
                      </span>
                    )}
                    {ow.hasOpenWork && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                        کار نیمه‌کاره باز: {ow.labels.join(' · ')}
                      </span>
                    )}
                    {futs.length > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                        نوبت آینده ثبت‌شده: {toJalaliStringPretty(futs[0].date)} • {toPersianDigits(futs[0].start_time)}
                        {futs.length > 1 ? ` (+${toPersianDigits(futs.length - 1)})` : ''}
                      </span>
                    )}
                  </div>
                )
              })()}

            {/* Step 0: Patient — search autocomplete + quick-create */}
            {wizardStep === 0 && (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-600 mb-1.5">جستجوی بیمار</label>
                <div className="relative">
                  <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    autoFocus
                    value={patientSearch}
                    onChange={(e) => {
                      h.tap()
                      setPatientSearch(e.target.value)
                      setShowPatientResults(true)
                    }}
                    onFocus={() => setShowPatientResults(true)}
                    placeholder="نام یا شماره بیمار را جستجو کنید..."
                    className="w-full min-h-[44px] pr-10 pl-9 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                  />
                  {wizardData.patient_id && (
                    <button
                      type="button"
                      onClick={() => {
                        h.cancel()
                        setWizardData((p) => ({ ...p, patient_id: '' }))
                        setPatientSearch('')
                      }}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-error-500"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {/* Selected patient card + Booking Reminder Box (Debt/Credit + Open Work + Future Visits) */}
                {wizardData.patient_id &&
                  !showPatientResults &&
                  (() => {
                    const p = patients.find((x) => x.id === wizardData.patient_id)
                    if (!p) return null
                    const fin = computeFinancialStanding(patientBalances.get(p.id)?.balance ?? 0)
                    const ow = openWorkByPatient.get(p.id) ?? EMPTY_OPEN_WORK
                    const futs = findPatientFutureAppointments({
                      patientId: p.id,
                      appointments,
                      todayStr,
                      currentAppt: editingAppt
                        ? { id: editingAppt.id, date: editingAppt.date, start_time: editingAppt.start_time }
                        : null,
                    })
                    const fileNo = p.file_number
                      ? p.file_number.startsWith('#')
                        ? p.file_number
                        : `#${p.file_number}`
                      : null

                    return (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-primary-50 dark:bg-primary-950/30 border border-primary-100 dark:border-primary-800/50">
                          <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/60 flex items-center justify-center text-primary-700 dark:text-primary-200 font-bold text-sm">
                            {p.first_name[0]}
                            {p.last_name[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-black text-sm text-slate-800 dark:text-slate-100">
                                {p.first_name} {p.last_name}
                              </p>
                              {fileNo && (
                                <span
                                  dir="ltr"
                                  className="inline-block [unicode-bidi:isolate] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-amber-200 border border-slate-200/80 dark:border-slate-700 text-2xs font-mono font-bold"
                                >
                                  {`\u2066${fileNo}\u2069`}
                                </span>
                              )}
                            </div>
                            {p.phone && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {toPersianDigits(p.phone)}
                              </p>
                            )}
                          </div>
                          <CheckCircle2 size={20} className="text-primary-600 shrink-0" />
                        </div>

                        {/* Reception Booking Reminder Panel */}
                        <div
                          data-testid="booking-patient-reminder-card"
                          className={`p-3 rounded-2xl border space-y-2 text-xs ${
                            fin.status === 'debtor' || ow.hasOpenWork || futs.length > 0
                              ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                              : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                          }`}
                        >
                          <p className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                            <AlertTriangle
                              size={14}
                              className={
                                fin.status === 'debtor'
                                  ? 'text-rose-600 shrink-0'
                                  : ow.hasOpenWork || futs.length > 0
                                    ? 'text-amber-600 shrink-0'
                                    : 'text-emerald-600 shrink-0'
                              }
                            />
                            <span>یادآوری وضعیت بیمار هنگام نوبت‌دهی</span>
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-2xs font-black border ${
                                fin.status === 'debtor'
                                  ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700'
                                  : fin.status === 'credit'
                                    ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700'
                                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
                              }`}
                            >
                              <DollarSign size={12} />
                              {fin.status === 'debtor'
                                ? `این بیمار بدهکار است: ${toPersianDigits(formatCurrency(fin.absAmount))} تومان`
                                : fin.status === 'credit'
                                  ? `بستانکار: ${toPersianDigits(formatCurrency(fin.absAmount))} تومان`
                                  : 'وضعیت مالی: تسویه کامل'}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-2xs font-black border ${
                                ow.hasOpenWork
                                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {ow.hasOpenWork
                                ? `کار نیمه‌کاره باز: ${ow.labels.join(' · ')}`
                                : 'بدون کار نیمه‌کاره باز'}
                            </span>
                          </div>

                          {futs.length > 0 && (
                            <div className="pt-1.5 border-t border-amber-200/70 dark:border-amber-800/50 space-y-1">
                              <p className="text-2xs font-black text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                                <Calendar size={12} />
                                <span>این بیمار از قبل نوبت آینده دارد:</span>
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {futs.slice(0, 3).map((fa) => (
                                  <span
                                    key={fa.id}
                                    className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-2xs font-bold"
                                  >
                                    {toJalaliStringPretty(fa.date)} • {toPersianDigits(fa.start_time)}
                                    {fa.doctorName ? ` (${fa.doctorName})` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <PatientAlerts patient={p} balance={patientBalances.get(p.id) ?? null} />
                      </div>
                    )
                  })()}

                {/* Search results dropdown */}
                {showPatientResults && (
                  <div className="space-y-1 max-h-[280px] overflow-y-auto dock-scroll rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-50 dark:divide-slate-800">
                    {patientSearchResults.length > 0 ? (
                      patientSearchResults.map((p) => {
                        const rowFin = computeFinancialStanding(patientBalances.get(p.id)?.balance ?? 0)
                        const rowOw = openWorkByPatient.get(p.id) ?? EMPTY_OPEN_WORK
                        const rowFuts = findPatientFutureAppointments({
                          patientId: p.id,
                          appointments,
                          todayStr,
                        })
                        const hint = patientPickerHint(
                          patientBalances.get(p.id)?.balance ?? 0,
                          alertChips(buildPatientAlerts(p, null), 2)
                        )
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={async () => {
                              h.select()
                              if (!p.is_active) {
                                try {
                                  await updatePatient(p.id, { is_active: true })
                                  setPatients((prev) =>
                                    prev.map((pp) => (pp.id === p.id ? { ...pp, is_active: true } : pp))
                                  )
                                  showToast('success', `${p.first_name} از بایگانی خارج و فعال شد`)
                                } catch {
                                  showToast('error', 'خطا در فعال‌سازی بیمار')
                                }
                              }
                              setWizardData((d) => ({ ...d, patient_id: p.id }))
                              setPatientSearch(`${p.first_name} ${p.last_name}`)
                              setShowPatientResults(false)
                            }}
                            className="w-full flex items-center gap-3 p-3 hover:bg-primary-50 dark:hover:bg-slate-800/70 transition-all-smooth text-right"
                          >
                            <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-xs flex-shrink-0">
                              {p.first_name[0]}
                              {p.last_name[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                {p.first_name} {p.last_name}
                                {!p.is_active && (
                                  <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-slate-100 text-slate-500 font-bold shrink-0">
                                    بایگانی
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {p.file_number || 'بدون پرونده'}
                                {p.phone ? ` • ${toPersianDigits(p.phone)}` : ''}
                              </p>
                              {(rowFin.status !== 'settled' || rowOw.hasOpenWork || rowFuts.length > 0 || hint.clinical.length > 0) && (
                                <div className="flex items-center gap-1 flex-wrap mt-1">
                                  {rowFin.status === 'debtor' && (
                                    <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-bold">
                                      بدهکار {toPersianDigits(formatCurrency(rowFin.absAmount))} ت
                                    </span>
                                  )}
                                  {rowFin.status === 'credit' && (
                                    <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-sky-100 text-sky-800 font-bold">
                                      بستانکار {toPersianDigits(formatCurrency(rowFin.absAmount))} ت
                                    </span>
                                  )}
                                  {rowOw.hasOpenWork && (
                                    <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-bold">
                                      کار باز: {rowOw.labels.join(' · ')}
                                    </span>
                                  )}
                                  {rowFuts.length > 0 && (
                                    <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold">
                                      نوبت آینده: {toJalaliStringPretty(rowFuts[0].date)}
                                    </span>
                                  )}
                                  {hint.clinical.map((c) => (
                                    <span
                                      key={c}
                                      className="text-2xs px-1.5 py-0.5 rounded-lg bg-error-100 text-error-700 font-bold"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </button>
                        )
                      })
                    ) : (
                      <div className="p-3">
                        <p className="text-xs text-slate-400 mb-2">بیماری یافت نشد — ثبت سریع:</p>
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={quickPatient.first_name}
                              onChange={(e) => setQuickPatient((p) => ({ ...p, first_name: e.target.value }))}
                              placeholder="نام"
                              className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                            />
                            <input
                              value={quickPatient.last_name}
                              onChange={(e) => setQuickPatient((p) => ({ ...p, last_name: e.target.value }))}
                              placeholder="نام خانوادگی"
                              className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                            />
                          </div>
                          <input
                            value={quickPatient.phone}
                            onChange={(e) => setQuickPatient((p) => ({ ...p, phone: e.target.value }))}
                            placeholder="شماره تماس"
                            dir="ltr"
                            className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                          />
                          <button
                            onClick={async () => {
                              if (!quickPatient.first_name.trim() || !quickPatient.last_name.trim()) {
                                h.error()
                                showToast('error', 'نام و نام خانوادگی الزامی است')
                                return
                              }
                              if (!quickPatient.phone.trim()) {
                                h.error()
                                showToast('error', 'شماره تماس الزامی است')
                                return
                              }
                              try {
                                const fn = await peekNextFileNumber()
                                const newP = await createPatient({
                                  first_name: quickPatient.first_name.trim(),
                                  last_name: quickPatient.last_name.trim(),
                                  phone: quickPatient.phone.trim(),
                                  file_number: fn,
                                  file_number_manual: false,
                                })
                                h.success()
                                showToast('success', 'بیمار بدون پرونده ثبت شد — بعداً تکمیل کنید')
                                await loadData()
                                setWizardData((d) => ({ ...d, patient_id: newP.id }))
                                setPatientSearch(`${newP.first_name} ${newP.last_name}`)
                                setShowPatientResults(false)
                                setQuickPatient({ first_name: '', last_name: '', phone: '' })
                              } catch {
                                h.error()
                                showToast('error', 'خطا در ثبت بیمار')
                              }
                            }}
                            className="w-full py-2.5 rounded-xl bg-accent-600 text-white text-sm font-bold hover:bg-accent-700 transition-all-smooth press-scale flex items-center justify-center gap-1.5"
                          >
                            <UserPlus size={16} /> ثبت بیمار بدون پرونده
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Quick-create toggle when search is empty */}
                {!showPatientResults && !wizardData.patient_id && (
                  <button
                    onClick={() => {
                      h.tap()
                      setShowPatientResults(true)
                      setPatientSearch('')
                    }}
                    className="w-full py-2.5 rounded-xl border-2 border-dashed border-accent-300 text-accent-600 text-sm font-medium hover:bg-accent-50 transition-all-smooth flex items-center justify-center gap-1.5"
                  >
                    <UserPlus size={16} /> ثبت بیمار جدید بدون پرونده
                  </button>
                )}
              </div>
            )}

            {/* Step 1: Doctor + Unit */}
            {wizardStep === 1 && (
              <div className="space-y-3">
                {doctors.filter((d) => d.is_active).length === 0 ? (
                  <div className="p-4 rounded-2xl bg-warning-50 border border-warning-200 text-center">
                    <p className="text-sm font-bold text-warning-700 mb-1">هنوز پزشکی ثبت نشده است</p>
                    <p className="text-xs text-warning-600 mb-3">برای رزرو نوبت، اول باید حداقل یک پزشک اضافه کنید.</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setWizardOpen(false)
                        navigate('/staff')
                      }}
                    >
                      رفتن به پرسنل
                    </Button>
                  </div>
                ) : (
                  <Select
                    label="پزشک *"
                    value={wizardData.doctor_id}
                    onChange={(v) => {
                      h.select()
                      // Changing the doctor resets unit + previously
                      // picked time — a different doctor may not use the
                      // same unit or have that slot free at all, so
                      // silently keeping a stale selection risked booking
                      // a conflict the wizard's own conflict-check
                      // wouldn't catch until much later.
                      const activeUnits = units.filter((u) => u.is_active)
                      const defaultUnitId = activeUnits.length === 1 ? activeUnits[0].id : ''
                      setWizardData((p) => ({
                        ...p,
                        doctor_id: v,
                        unit_id: defaultUnitId,
                        start_time: '09:00',
                        end_time: '09:30',
                      }))
                    }}
                    options={(() => {
                      // Marked, not filtered: clinics do book outside
                      // declared hours, and hiding the doctor you are
                      // looking for is worse than warning about them.
                      const weekday = jsDateToPersianWeekday(new Date(wizardData.date))
                      const avail = doctorsForDay(doctors, schedules, weekday)
                      return doctors
                        .filter((d) => d.is_active || d.id === wizardData.doctor_id)
                        .map((d) => {
                          const a = avail.find((x) => x.id === d.id)
                          const name = `دکتر ${(d.name || d.specialty || 'پزشک').replace(/^(دکتر\s+)+/g, '')}`
                          const inactive = !d.is_active ? ' (غیرفعال)' : ''
                          if (a && !a.worksToday)
                            return { value: d.id, label: `${name}${inactive} — این روز کار نمی‌کند` }
                          if (a?.hours)
                            return { value: d.id, label: `${name}${inactive} — ${toPersianDigits(a.hours)}` }
                          return { value: d.id, label: `${name}${inactive}` }
                        })
                    })()}
                    placeholder="انتخاب پزشک..."
                  />
                )}
                {units.filter((u) => u.is_active).length === 0 ? (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <p className="text-xs text-slate-500 mb-2">
                      یونیتی ثبت نشده — این فیلد اختیاری است، می‌توانید بعداً از تنظیمات اضافه کنید.
                    </p>
                  </div>
                ) : (
                  <Select
                    label="یونیت *"
                    value={wizardData.unit_id}
                    onChange={(v) => {
                      h.select()
                      setWizardData((p) => ({ ...p, unit_id: v }))
                    }}
                    options={(() => {
                      // A unit is a physical chair. The free-times strip
                      // only checks the chosen doctor, so without this two
                      // doctors could each be offered the same slot while
                      // sharing the only chair.
                      const busy = unitAvailability(
                        units,
                        appointments,
                        wizardData.date,
                        wizardData.start_time,
                        wizardData.end_time,
                        editingAppt?.id
                      )
                      return units
                        .filter((u) => u.is_active || u.id === wizardData.unit_id)
                        .map((u) => {
                          const b = busy.find((x) => x.id === u.id)
                          const inactive = !u.is_active ? ' (غیرفعال)' : ''
                          return {
                            value: u.id,
                            label: b?.busy
                              ? `${u.name}${inactive} — اشغال ${toPersianDigits(b.busyAt || '')}`
                              : `${u.name}${inactive}`,
                          }
                        })
                    })()}
                    placeholder="انتخاب یونیت..."
                  />
                )}
              </div>
            )}

            {/* Step 2: Date & Time */}
            {wizardStep === 2 && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-2">
                  <PersianCalendar
                    selectedDate={wizardData.date}
                    onDateSelect={(date) => {
                      h.select()
                      setWizardData((p) => ({ ...p, date }))
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="ساعت شروع *"
                    type="time"
                    value={wizardData.start_time}
                    onChange={(v) =>
                      setWizardData((p) => {
                        // Keep the appointment the same length when the
                        // start moves, and never let the end roll past
                        // midnight — the old code built it as hour + 1, so
                        // 23:30 produced "24:00".
                        const len = Math.max(15, toMinutesSafe(p.end_time) - toMinutesSafe(p.start_time) || 30)
                        return { ...p, start_time: v, end_time: addMinutes(v, len) }
                      })
                    }
                  />
                  <Input
                    label="ساعت پایان *"
                    type="time"
                    value={wizardData.end_time}
                    onChange={(v) => setWizardData((p) => ({ ...p, end_time: v }))}
                  />
                </div>
                {/* Real free times — see lib/timeSlots.
                    This strip used to be 26 hard-coded times under the
                    heading "free times". It was the same list for every
                    doctor and every day, ignoring the working hours and
                    ignoring what was already booked, so the most-tapped
                    control in the app was telling the user something
                    untrue and the way you found out was a conflict
                    warning after you had already chosen. */}
                {(() => {
                  const weekday = jsDateToPersianWeekday(new Date(wizardData.date))
                  const dayShifts = schedules.filter(
                    (sc) =>
                      sc.day_of_week === weekday && (!wizardData.doctor_id || sc.doctor_id === wizardData.doctor_id)
                  )
                  const duration = Math.max(
                    15,
                    toMinutesSafe(wizardData.end_time) - toMinutesSafe(wizardData.start_time) || 30
                  )
                  const slots = generateSlots(dayShifts, duration)
                  const dayAppointments = appointments.filter(
                    (a) =>
                      a.date === wizardData.date &&
                      a.id !== editingAppt?.id &&
                      (!wizardData.doctor_id || a.doctor_id === wizardData.doctor_id)
                  )
                  const now = new Date()
                  const states = slotAvailability(slots, dayAppointments, duration, {
                    isToday: wizardData.date === todayStr,
                    nowMinutes: now.getHours() * 60 + now.getMinutes(),
                  })
                  const free = states.filter((st) => !st.taken && !st.past)

                  if (dayShifts.length === 0) {
                    // An explicit reason beats a fake list: the times are
                    // missing because no shift is defined, not because
                    // the day is full.
                    return (
                      <p className="text-xs text-slate-500">
                        برنامه‌ی کاری این پزشک برای این روز ثبت نشده — ساعت را دستی وارد کنید.
                      </p>
                    )
                  }

                  return (
                    <div>
                      {free.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            h.select()
                            const firstFree = free[0]
                            setWizardData((p) => ({
                              ...p,
                              start_time: firstFree.time,
                              end_time: defaultEndTime(firstFree.time, dayShifts, duration),
                            }))
                            showToast('success', `اولین وقت خالی (${toPersianDigits(firstFree.time)}) انتخاب شد`)
                          }}
                          className="mb-2.5 w-full py-2 px-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-bold hover:bg-purple-100 flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <Sparkles size={14} className="text-purple-600 dark:text-purple-400" />
                          <span>⚡ پیشنهاد هوشمند: انتخاب اولین وقت خالی ({toPersianDigits(free[0].time)})</span>
                        </button>
                      )}
                      <p className="text-xs font-semibold text-slate-500 mb-2">
                        ساعت‌های خالی
                        <span className="font-normal text-slate-400">
                          {' '}
                          ({toPersianDigits(free.length)} از {toPersianDigits(states.length)})
                        </span>
                      </p>
                      {free.length === 0 ? (
                        <p className="text-xs text-amber-700">این روز برای این پزشک پر است.</p>
                      ) : (
                        <>
                          {/* The currently typed start is not bookable, so
                            offer the nearest one that is instead of
                            letting the user find out at the conflict
                            check two steps later. */}
                          {!free.some((st) => st.time === wizardData.start_time) &&
                            (() => {
                              const suggestion = firstBookableSlot(states, wizardData.start_time)
                              if (!suggestion) return null
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    h.select()
                                    setWizardData((p) => ({
                                      ...p,
                                      start_time: suggestion,
                                      end_time: defaultEndTime(suggestion, dayShifts, duration),
                                    }))
                                  }}
                                  className="mb-2 text-xs text-primary-700 underline"
                                >
                                  نزدیک‌ترین ساعت خالی: {toPersianDigits(suggestion)} — انتخاب کن
                                </button>
                              )
                            })()}
                          <div className="slot-rail" role="listbox" aria-label="ساعت‌های خالی">
                            {states.map((st) => (
                              <button
                                key={st.time}
                                type="button"
                                role="option"
                                aria-selected={wizardData.start_time === st.time}
                                disabled={st.taken || st.past}
                                title={st.taken ? 'رزرو شده' : st.past ? 'گذشته' : undefined}
                                onClick={() => {
                                  h.select()
                                  setWizardData((p) => ({
                                    ...p,
                                    start_time: st.time,
                                    end_time: defaultEndTime(st.time, dayShifts, duration),
                                  }))
                                }}
                                className={`filter-tab ${wizardData.start_time === st.time ? 'active' : ''} ${st.taken || st.past ? 'opacity-40 line-through cursor-not-allowed' : ''}`}
                              >
                                {toPersianDigits(st.time)}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )
                })()}
                {/* Selected date summary */}
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-primary-50 border border-primary-100">
                  <Calendar size={20} className="text-primary-600 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-slate-800">{toJalaliStringPretty(wizardData.date)}</p>
                    <p className="text-xs text-slate-500">
                      {persianWeekdaysShort[jsDateToPersianWeekday(new Date(wizardData.date))]}
                      {wizardData.start_time ? ` - ساعت ${toPersianDigits(wizardData.start_time)}` : ''}
                    </p>
                  </div>
                </div>
                {/* Recurring appointment (for multi-session treatments) */}
                {!editingAppt && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-500 mb-2">تکرار نوبت (برای درمان‌های چندجلسه‌ای)</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          ['none', 'بدون تکرار'],
                          ['weekly', 'هفتگی'],
                          ['biweekly', 'دوهفته‌ای'],
                          ['monthly', 'ماهانه'],
                        ] as const
                      ).map(([v, label]) => (
                        <button
                          key={v}
                          onClick={() => {
                            h.select()
                            setWizardData((p) => ({ ...p, recurrence: v }))
                          }}
                          className={`filter-tab !text-2xs ${wizardData.recurrence === v ? 'active' : ''}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {wizardData.recurrence !== 'none' && (
                      <div className="mt-2.5">
                        <Input
                          label="تعداد جلسات"
                          type="text"
                          inputMode="numeric"
                          value={wizardData.recurrenceCount}
                          onChange={(v) => setWizardData((p) => ({ ...p, recurrenceCount: v }))}
                          placeholder="4"
                        />
                        <p className="text-2xs text-slate-400 mt-1">
                          مجموعاً {toPersianDigits(wizardData.recurrenceCount || '0')} نوبت با همین ساعت و پزشک ساخته
                          می‌شود — هرکدام جدا برای تداخل زمانی بررسی می‌شوند.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Details + Summary */}
            {wizardStep === 3 && (
              <div className="space-y-4">
                {/* Summary card */}
                <div className="clinical-bento-card p-4 space-y-2.5">
                  <p className="text-xs font-bold text-teal-700 dark:text-teal-300 mb-1">پیش‌نمایش نوبت</p>
                  <div className="flex items-center gap-2.5 text-sm">
                    <User size={16} className="text-slate-400" />
                    <span className="text-slate-800 dark:text-slate-200">
                      {wizardData.patient_id
                        ? (() => {
                            const p = patients.find((p) => p.id === wizardData.patient_id)
                            return p ? `${p.first_name} ${p.last_name}` : '—'
                          })()
                        : 'انتخاب نشده'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm">
                    <Stethoscope size={16} className="text-slate-400" />
                    <span className="text-slate-800 dark:text-slate-200">
                      {wizardData.doctor_id
                        ? (() => {
                            const d = doctors.find((d) => d.id === wizardData.doctor_id)
                            return d ? `دکتر ${(d.name || '').replace(/^(دکتر\s+)+/g, '')}` : '—'
                          })()
                        : 'انتخاب نشده'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm">
                    <Calendar size={16} className="text-slate-400" />
                    <span className="text-slate-700">
                      {toJalaliStringPretty(wizardData.date)}
                      {wizardData.start_time ? ` - ساعت ${toPersianDigits(wizardData.start_time)}` : ''}
                    </span>
                  </div>
                  {wizardData.estimated_fee && (
                    <div className="flex items-center gap-2.5 text-sm">
                      <DollarSign size={16} className="text-slate-400" />
                      <span className="text-slate-700">{formatCurrency(Number(wizardData.estimated_fee))} تومان</span>
                    </div>
                  )}
                </div>

                {/* Lab Due-Date Collision Guard Alert */}
                {activeLabOrderForPatient && (
                  <div
                    className={`p-3.5 rounded-2xl border transition-all-smooth flex items-start gap-3 ${
                      hasLabConflict
                        ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 shadow-sm'
                        : 'bg-cyan-50/80 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200'
                    }`}
                  >
                    <FlaskConical
                      size={18}
                      className={
                        hasLabConflict
                          ? 'text-amber-600 mt-0.5 shrink-0 animate-bounce'
                          : 'text-cyan-600 mt-0.5 shrink-0'
                      }
                    />
                    <div className="flex-1 min-w-0 text-xs leading-relaxed">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold flex items-center gap-1.5">
                          {hasLabConflict ? '⚠️ هشدار هوشمند تداخل لابراتوار' : 'اطلاعیه سفارش لابراتوار این بیمار'}
                        </p>
                        <Badge color={hasLabConflict ? 'warning' : 'primary'}>
                          {activeLabOrderForPatient.status === 'in_progress'
                            ? 'در حال ساخت'
                            : activeLabOrderForPatient.status === 'sent'
                              ? 'ارسال‌شده به لابراتوار'
                              : activeLabOrderForPatient.status}
                        </Badge>
                      </div>
                      <p className="mt-1">
                        سفارش باز پروتز ({activeLabOrderForPatient.work_type || 'پروتز/روکش'}) با کد{' '}
                        {toPersianDigits(activeLabOrderForPatient.id.slice(0, 8))} در جریان است.
                        {activeLabOrderForPatient.deadline && (
                          <span className="font-bold block mt-0.5 text-amber-800 dark:text-amber-300">
                            موعد پیش‌بینی‌شده تحویل از لابراتوار:{' '}
                            {toJalaliStringPretty(activeLabOrderForPatient.deadline)}
                          </span>
                        )}
                      </p>
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            navigate('/laboratory')
                          }}
                          className="inline-flex items-center gap-1 text-2xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline"
                        >
                          <span>مشاهده کارتابل لابراتوار</span>
                          <ChevronLeft size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {/* Editable details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Select
                    label="نوع نوبت *"
                    value={wizardData.type}
                    onChange={(v) => {
                      h.select()
                      setWizardData((p) => ({ ...p, type: v }))
                    }}
                    options={typeOptions}
                  />
                  {wizardData.type === 'other' && (
                    <Input
                      label="نوع نوبت (دستی)"
                      value={wizardData.custom_type}
                      onChange={(v) => setWizardData((p) => ({ ...p, custom_type: v }))}
                      placeholder="مثلاً: ادامه‌ی کار قبلی، مشاوره‌ی خاص..."
                    />
                  )}
                  <Select
                    label="وضعیت"
                    value={wizardData.status}
                    onChange={(v) => {
                      h.select()
                      setWizardData((p) => ({ ...p, status: v }))
                    }}
                    options={statusOptions}
                  />
                </div>
                <CurrencyInput
                  label="هزینه برآوردی (تومان)"
                  value={wizardData.estimated_fee}
                  onChange={(v) => setWizardData((p) => ({ ...p, estimated_fee: v }))}
                />
                <Textarea
                  label="یادداشت"
                  value={wizardData.notes}
                  onChange={(v) => setWizardData((p) => ({ ...p, notes: v }))}
                  placeholder="یادداشت..."
                  rows={2}
                />
                {editingAppt && editingAppt.status !== 'cancelled' && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const target = editingAppt
                        setWizardOpen(false)
                        handleDelete(target)
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation"
                    >
                      <Ban size={14} />
                      <span>لغو این نوبت</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Navigation — sticky bottom bar with spacious single-line buttons */}
            <div className="sticky bottom-0 -mx-3.5 sm:-mx-6 mt-5 px-3.5 sm:px-6 py-3 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3 pb-safe">
              <Button
                variant="secondary"
                onClick={wizardPrev}
                disabled={wizardStep === 0}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap min-h-[44px] px-4 rounded-xl font-bold"
              >
                <ChevronRight size={16} /> قبلی
              </Button>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all-smooth ${i === wizardStep ? 'w-6 bg-primary-600' : i < wizardStep ? 'w-1.5 bg-primary-400' : 'w-1.5 bg-slate-200'}`}
                  />
                ))}
              </div>
              {wizardStep < 3 ? (
                <Button
                  variant="primary"
                  onClick={wizardNext}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap min-h-[44px] px-5 rounded-xl font-black"
                >
                  بعدی <ChevronLeft size={16} />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={wizardSave}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap min-h-[44px] px-5 rounded-xl font-black"
                >
                  <CheckCircle2 size={16} /> ثبت نوبت
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* ── مدال ثبت استاندارد دلیل لغو نوبت ── */}
      {cancelModalAppt && (
        <Modal
          open={!!cancelModalAppt}
          onClose={() => setCancelModalAppt(null)}
          title="لغو نوبت و ثبت علت در پرونده"
          size="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200/60 dark:border-slate-700 text-sm space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100">{patientName(cancelModalAppt)}</p>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>{toJalaliStringPretty(cancelModalAppt.date)}</span>
                <span>ساعت {toPersianDigits(cancelModalAppt.start_time)}</span>
                <span>{doctorName(cancelModalAppt)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">علت لغو نوبت *</label>
              <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto dock-scroll p-1">
                {CANCELLATION_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setCancelReason(r.label)}
                    className={`flex items-center justify-between p-2.5 rounded-xl text-xs font-medium transition-all ${
                      cancelReason === r.label
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 font-bold'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    <span>{r.label}</span>
                    {cancelReason === r.label && <CheckCircle2 size={14} className="text-rose-600" />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Input
                label="توضیحات تکمیلی (اختیاری)"
                value={cancelNote}
                onChange={setCancelNote}
                placeholder="توضیح بیشتر یا پیگیری منشی..."
              />
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 dark:border-slate-700">
              <Button variant="secondary" onClick={() => setCancelModalAppt(null)}>
                انصراف
              </Button>
              <Button variant="danger" onClick={confirmCancelWithReason}>
                <Ban size={14} /> تایید لغو نوبت
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── مدال پیشنهاد جایگزینی هوشمند از لیست انتظار ── */}
      {backfillModalOpen && freedSlotInfo && (
        <Modal
          open={backfillModalOpen}
          onClose={() => setBackfillModalOpen(false)}
          title="⚡ پیشنهاد جایگزینی هوشمند از لیست انتظار"
          size="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                <Sparkles size={16} className="text-amber-600 shrink-0" />
                وقت نوبت زیر با لغو آزاد شد:
              </p>
              <div className="flex items-center gap-3 font-medium text-2xs pt-1 text-slate-600 dark:text-slate-300 flex-wrap">
                <span>📅 {toJalaliStringPretty(freedSlotInfo.date)}</span>
                <span>⏰ ساعت {toPersianDigits(freedSlotInfo.start_time)}</span>
                {freedSlotInfo.doctor_id && (
                  <span>👨‍⚕️ {doctors.find((d) => d.id === freedSlotInfo.doctor_id)?.name || 'پزشک'}</span>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              بیماران زیر در لیست انتظار ثبت شده‌اند و بر اساس اولویت و تطابق، بهترین کاندیداها هستند:
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto dock-scroll p-1">
              {waitingCandidates.map((cand) => {
                const pat = cand.entry.patient
                return (
                  <div
                    key={cand.entry.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2.5 hover:border-primary-400 transition-all-smooth"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {pat ? `${pat.first_name} ${pat.last_name}` : 'بیمار'}
                        </span>
                        <Badge
                          color={
                            cand.entry.priority === 4 ? 'error' : cand.entry.priority === 3 ? 'warning' : 'primary'
                          }
                        >
                          {cand.entry.priority === 4 ? 'فوری' : cand.entry.priority === 3 ? 'بالا' : 'عادی'}
                        </Badge>
                      </div>
                      <p className="text-2xs text-teal-600 dark:text-teal-400 mt-1 font-medium truncate">
                        {cand.matchReason}
                      </p>
                      {cand.entry.reason && (
                        <p className="text-2xs text-slate-400 truncate mt-0.5">علت: {cand.entry.reason}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleAssignBackfill(cand)}
                      disabled={assigningBackfill}
                      className="shrink-0 text-xs flex items-center gap-1 bg-gradient-to-r from-teal-600 to-emerald-600 text-white"
                    >
                      {assigningBackfill ? (
                        <Spinner size={14} />
                      ) : (
                        <>
                          <CheckCircle2 size={14} /> تخصیص وقت
                        </>
                      )}
                    </Button>
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-700">
              <Button variant="secondary" onClick={() => setBackfillModalOpen(false)}>
                صرف‌نظر (خالی ماندن وقت)
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── مدال تسویه سریع و ثبت پرداخت پایان کار پزشک (ردیف اول) ── */}
      {checkoutModalAppt && (
        <Modal
          open={!!checkoutModalAppt}
          onClose={() => setCheckoutModalAppt(null)}
          title={`تسویه حساب و پرداخت — ${patientName(checkoutModalAppt)}`}
          size="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-1.5">
              <div className="flex items-center justify-between font-bold text-sm">
                <span>بیمار: {patientName(checkoutModalAppt)}</span>
                <span className="text-emerald-700 dark:text-emerald-300">{doctorName(checkoutModalAppt)}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                درمان به اتمام رسیده است و بیمار آماده تسویه حساب در پذیرش می‌باشد.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                مبلغ پرداختی (تومان) *
              </label>
              <CurrencyInput
                value={checkoutAmount}
                onChange={setCheckoutAmount}
                placeholder="مبلغ پرداختی را وارد کنید..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">روش پرداخت</label>
              <select
                value={checkoutMethod}
                onChange={(e) => setCheckoutMethod(e.target.value as 'pos' | 'cash' | 'card_to_card' | 'cheque')}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-sm focus:ring-2 focus:ring-primary-500 font-medium"
              >
                <option value="pos">کارت‌خوان مطب (POS)</option>
                <option value="cash">نقدی</option>
                <option value="card_to_card">کارت به کارت</option>
                <option value="cheque">چک</option>
              </select>
            </div>

            <div>
              <Input
                label="شماره پیگیری / ارجاع POS (اختیاری)"
                value={checkoutRrn}
                onChange={setCheckoutRrn}
                placeholder="مثال: ۱۲۳۴۵۶۷۸"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 dark:border-slate-700">
              <Button variant="secondary" onClick={() => setCheckoutModalAppt(null)} disabled={checkoutSubmitting}>
                انصراف
              </Button>
              <Button
                variant="primary"
                onClick={handleQuickCheckout}
                disabled={checkoutSubmitting || (parseInt(checkoutAmount, 10) || 0) <= 0}
              >
                {checkoutSubmitting ? <Spinner size={14} /> : <CheckCircle2 size={14} />}
                {checkoutSubmitting ? 'در حال ثبت...' : 'ثبت پرداخت و تسویه نهایی'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {ConfirmActionModal}

      {/* Floot Nested Opening Detail Drawer for Appointments */}
      <AppointmentNestedDetailDrawer
        open={!!selectedDrawerAppt}
        onClose={() => setSelectedDrawerAppt(null)}
        appointment={selectedDrawerAppt}
        patientName={selectedDrawerAppt ? patientName(selectedDrawerAppt) : undefined}
        doctorName={selectedDrawerAppt?.doctor?.name ? `دکتر ${selectedDrawerAppt.doctor.name.replace(/^(دکتر\s+)+/g, '')}` : undefined}
        unitName={selectedDrawerAppt?.unit?.name}
        onStatusChange={(status) => {
          if (selectedDrawerAppt) {
            quickStatus(selectedDrawerAppt, status)
          }
        }}
        onReschedule={() => {
          if (selectedDrawerAppt) {
            openWizard(selectedDrawerAppt)
          }
        }}
        onStartEncounter={() => {
          if (selectedDrawerAppt?.patient_id) {
            navigate('/treatments', {
              state: {
                quickStartPatientId: selectedDrawerAppt.patient_id,
                quickStartDoctorId: selectedDrawerAppt.doctor_id || undefined,
                quickStartDate: selectedDrawerAppt.date || undefined,
              },
            })
          }
        }}
        onOpenBilling={() => {
          if (selectedDrawerAppt?.patient_id) {
            navigate(`/patients/${selectedDrawerAppt.patient_id}`, {
              state: {
                initialTab: 'payments',
                openPaymentModal: true,
                doctorId: selectedDrawerAppt.doctor_id || undefined,
                paymentDate: selectedDrawerAppt.date || undefined,
              },
            })
          } else {
            navigate('/billing')
          }
        }}
      />

      {/* World-Class Online Self-Booking Modal (Matching Image 4) */}
      <DentifyProSelfBookingModal
        open={selfBookingModalOpen}
        onClose={() => setSelfBookingModalOpen(false)}
        onSuccess={() => {
          loadData()
        }}
      />
    </div>
  )
}
