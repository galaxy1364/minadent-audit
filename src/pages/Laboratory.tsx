import { clinicLocalDate } from '../lib/clinicDate'
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useViewMode } from '../hooks/useViewMode'
import { ListPagination, useListPagination } from '../components/ListPagination'
import { GlyphLaboratory } from '../components/ModuleGlyphs'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'

// Laboratory.tsx - Persian RTL Dental Clinic Laboratory Management
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import { SurfaceSelect } from '../components/SurfaceSelect'
import { VitaShadePicker } from '../components/VitaShadePicker'
import { formatSurfaces } from '../lib/toothSurfaces'
import { clinicMilestones, nextClinicAction, deadlineState, MILESTONE_COLORS } from '../lib/labClinicMilestones'
import { LEVEL_COLORS } from '../lib/openWork'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { toothLabel } from '../lib/toothLabel'
import { PalmerToothBadge } from '../components/ui/PalmerToothBadge'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice } from '../lib/permissions'
import {
  FlaskConical,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Phone,
  Filter,
  TrendingUp,
  Package,
  CalendarClock,
  ChevronLeft,
  RotateCcw,
  Ban,
  Archive,
  MessageSquare,
  Truck,
  LayoutGrid,
  List,
  Layers,
  CreditCard,
  User,
} from 'lucide-react'
import {
  DISPATCH_TYPE_OPTIONS,
  LabDispatchType,
  getDispatchTypeLabel,
  formatCourierBadge,
  validateDispatchInfo,
  isTransitOverdue,
  generateLabDispatchSlip,
} from '../lib/labCourierTracking'
import { downloadICSReminder } from '../lib/icsReminder'
import { LabOrderNestedDetailDrawer } from '../components/LabOrderNestedDetailDrawer'
import { DentifyProLabWorkOrderModal } from '../components/DentifyProLabWorkOrderModal'
import { DentifyProPaymentModal } from '../components/DentifyProPaymentModal'
import { buildCanonicalPaymentNotes, formatToothForPaymentDisplay } from '../lib/unifiedPayment'
import {
  fetchLabOrders,
  createLabOrder,
  updateLabOrder,
  fetchLabs,
  createLab,
  updateLab,
  fetchPatients,
  fetchDoctors,
  fetchTreatments,
  updateTreatment,
  updateImplantCase,
  fetchPayments,
  createPayment,
  fetchImplantCases,
  fetchCheques,
} from '../lib/api'
import {
  formatShelfLocation,
  validateShelf,
  alarmInfo,
  suggestAlarmDate,
  isReadyForDelivery,
  readyForDelivery,
  sortByUrgency,
  summariseLab,
  deliveryPatch,
} from '../lib/labShelf'
import { toJalaliDisplay, toJalaliStringPretty, formatCurrency, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import type {
  LabOrder,
  LabOrderInput,
  Laboratory,
  Patient,
  Doctor,
  Treatment,
  Payment,
  ImplantCase,
  Cheque,
} from '../types'
import {
  Wizard,
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  EmptyState,
  showToast,
  FilterChip,
} from '../components/ui'
import { recordAuditLog } from '../lib/auditLogger'
import { PersianDateInput } from '../components/PersianDateInput'
import { PatientDebtBar } from '../components/PatientDebtBar'
import { calcAllPatientBalances } from '../lib/finance'
// MOD-FEAT-024: the same arch the chart draws, instead of a separate row of numbers.
import { ToothArchSelect } from '../components/ToothArchSelect'
import { readChartHandoff } from '../lib/chartHandoff'
import { useLocation, useNavigate } from 'react-router-dom'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { CurrencyInput } from '../components/CurrencyInput'
import { tileThemes, getHashColor } from '../lib/colors'

// MOD-FEAT-034: the laboratory's internal pipeline — impression, courier,
// CAD/CAM, firing, QC, ready — used to live here and drive the clinic's
// progress bar. Every one of those steps happens inside the lab's
// building, where a clinic can neither observe nor act. The vocabulary
// belongs to a lab-side account and was removed rather than left unused.
//
// The `stage` column is untouched in the database, so nothing recorded is
// lost and the lab account can pick it up as-is.

const labOrderStatuses: { value: string; label: string; color: string }[] = [
  { value: 'ordered', label: 'سفارش داده شده', color: 'slate' },
  { value: 'in_progress', label: 'در حال انجام', color: 'warning' },
  { value: 'delivered', label: 'تحویل شده', color: 'success' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

// Typical real-world turnaround time per work type (business-ish days) —
// used to auto-suggest a sensible deadline the moment staff picks a work
// type, instead of leaving the now-required field as a blank obstacle
// they have to think about from scratch. Always freely editable after.
const typicalTurnaroundDays: Record<string, number> = {
  crown: 6,
  bridge: 7,
  veneer: 6,
  inlay: 5,
  onlay: 5,
  post: 4,
  post_and_core: 4,
  implant_crown: 6,
  implant_abutment: 6,
  denture: 12,
  partial_denture: 10,
  half_denture: 8,
  overdenture: 12,
  night_guard: 4,
  retainer: 4,
  orthodontic_appliance: 5,
  flipper: 4,
  other: 7,
}

const workTypes: { value: string; label: string; category: 'fixed' | 'removable' }[] = [
  { value: 'crown', label: 'روکش تک‌واحدی', category: 'fixed' },
  { value: 'bridge', label: 'بریج چند دندانی', category: 'fixed' },
  { value: 'post', label: 'پست و روکش', category: 'fixed' },
  { value: 'post_and_core', label: 'پست و کور ریخته‌گری', category: 'fixed' },
  { value: 'denture', label: 'دست‌دندان کامل دو فک', category: 'removable' },
  { value: 'half_denture', label: 'دست‌دندان نیم‌فک (تک‌فک)', category: 'removable' },
  { value: 'partial_denture', label: 'پارسیل کروم‌کبالت / اکریل', category: 'removable' },
  { value: 'overdenture', label: 'اوردنچر متکی بر ایمپلنت', category: 'removable' },
  { value: 'implant_crown', label: 'روکش ایمپلنت', category: 'fixed' },
  { value: 'implant_abutment', label: 'آباتمنت ایمپلنت', category: 'fixed' },
  { value: 'veneer', label: 'ونیر / لمینت', category: 'fixed' },
  { value: 'inlay', label: 'اینله', category: 'fixed' },
  { value: 'onlay', label: 'اونله', category: 'fixed' },
  { value: 'night_guard', label: 'محافظ شب (نایت‌گارد)', category: 'removable' },
  { value: 'orthodontic_appliance', label: 'اپلایانس ارتودنسی', category: 'removable' },
  { value: 'flipper', label: 'فلیپر موقت', category: 'removable' },
  { value: 'retainer', label: 'ریتینر', category: 'removable' },
  { value: 'other', label: 'سایر', category: 'fixed' },
]

const materials: { value: string; label: string }[] = [
  { value: 'zirconia', label: 'زیرکونیا (Zirconia Multi-Layer)' },
  { value: 'emax', label: 'ایمکس (IPS e.max Press/CAD)' },
  { value: 'metal_ceramic', label: 'متال سرامیک (PFM)' },
  { value: 'pmma', label: 'PMMA موقت' },
  { value: 'porcelain', label: 'پرسلن فلدسپاتیک' },
  { value: 'composite', label: 'کامپوزیت غیرمستقیم' },
  { value: 'acrylic', label: 'آکریل / والپلاست' },
  { value: 'cobalt_chrome', label: 'کروم‌کبالت ریخته‌گری' },
  { value: 'titanium', label: 'تیتانیوم گرید ۵' },
  { value: 'gold', label: 'آلیاژ طلایی' },
  { value: 'other', label: 'سایر' },
]

// ============================================================================
// Main Component
// ============================================================================

export default function Laboratory() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  // Data
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [labs, setLabs] = useState<Laboratory[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [loading, setLoading] = useState(true)

  // View toggle: 'orders' or 'labs'
  const [view, setView] = useState<'orders' | 'labs'>('orders')
  const [selectedLabOrder, setSelectedLabOrder] = useState<LabOrder | null>(null)

  // Dual View Modes ('grid' vs 'table') standardized with Patients.tsx
  const [viewMode, setViewModeState] = useViewMode<'grid' | 'table'>('minadent-lab-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewModeState(mode)
  }

  // Quick filter status pills rail
  const [quickFilter, setQuickFilter] = useState<'all' | 'in_progress' | 'ready' | 'overdue' | 'transit' | 'delivered'>(
    'all'
  )

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [filterStatus, setFilterStatus] = useState('')
  const [filterLab, setFilterLab] = useState('')
  const [filterOverdue, setFilterOverdue] = useState(false)
  const [filterInTransit, setFilterInTransit] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  // Order modal
  const [orderModalOpen, setOrderModalOpen] = useState(false)
  const [dentifyLabModalOpen, setDentifyLabModalOpen] = useState(false)
  const [labPaymentTarget, setLabPaymentTarget] = useState<LabOrder | null>(null)
  const location = useLocation()
  const returnPatientRef = useRef<string | null>(null)
  /** MOD-FEAT-041: the implant case waiting for this order's id. */
  const [pendingImplantCaseId, setPendingImplantCaseId] = useState<string | null>(null)
  const appointmentNav = useNavigate()
  const [orderWizardStep, setOrderWizardStep] = useState(0)
  const [editingOrder, setEditingOrder] = useState<LabOrder | null>(null)
  const [savingOrder, setSavingOrder] = useState(false)

  // Lab modal
  const [labModalOpen, setLabModalOpen] = useState(false)
  const [labWizardStep, setLabWizardStep] = useState(0)
  const [editingLab, setEditingLab] = useState<Laboratory | null>(null)
  const [savingLab, setSavingLab] = useState(false)
  const [labForm, setLabForm] = useState({
    name: '',
    type: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    // Which category of lab work this lab handles — used to auto-suggest
    // the right lab when staff picks a work type on a new order, so
    // (for clinics running separate fixed vs removable-prosthetics labs)
    // a denture never accidentally gets routed to the crown/bridge lab.
    default_for: '',
  })

  // Order form state
  const [orderForm, setOrderForm] = useState({
    lab_id: '',
    patient_id: '',
    doctor_id: '',
    work_type: 'crown',
    custom_work_type: '',
    tooth_number: '',
    tooth_surface: '',
    shade: '',
    material: 'zirconia',
    deadline: '',
    cost: '',
    notes: '',
    status: 'ordered',
    shelf: '',
    shelf_number: '',
    shelf_space: '',
    alarm_date: '',
    work_done: false,
    delivered: false,
    material_returned: false,
    // Courier & Dispatch Tracking (MOD-FEAT-028)
    dispatch_type: 'clinic_courier' as 'clinic_courier' | 'lab_courier' | 'postal' | 'in_person',
    courier_name: '',
    courier_phone: '',
    tracking_code: '',
    dispatched_at: '',
    expected_return_date: '',
  })

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const { profile } = useAuth()
  const canManagerEdit = canEditFinancialPrice(profile?.role)

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [orders, l, pats, docs, trts, pays, impl, chqs] = await Promise.all([
        fetchLabOrders(),
        fetchLabs(),
        fetchPatients(),
        fetchDoctors(),
        fetchTreatments(),
        fetchPayments(),
        fetchImplantCases(),
        fetchCheques(),
      ])
      setLabOrders(orders as unknown as LabOrder[])
      setLabs(l)
      setPatients(pats)
      setDoctors(docs)
      setTreatments(trts)
      setPayments(pays)
      setImplantCases(impl)
      setCheques(chqs)
    } catch (err) {
      console.error('Error loading lab data:', err)
      showToast('error', 'خطا در بارگذاری اطلاعات لابراتوار')
    } finally {
      setLoading(false)
    }
  }, [])

  const patientBalancesMap = useMemo(() => {
    const balances = calcAllPatientBalances(payments, treatments, implantCases).byPatient
    return new Map(
      patients.map((patient) => [patient.id, balances.get(patient.id) || { totalCost: 0, paid: 0, balance: 0 }])
    )
  }, [patients, payments, treatments, implantCases])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(['lab_orders', 'patients', 'doctors'], () => loadData(true))
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Auto-fill & auto-launch order wizard from clinical treatments or dental chart handoff
  useEffect(() => {
    const s = location.state as Record<string, unknown> | null
    if (!s) return
    const handoff = readChartHandoff(s)
    const patientId = handoff?.patientId || (typeof s.quickStartPatientId === 'string' ? s.quickStartPatientId : '')
    if (typeof s.quickStartPatientId === 'string') returnPatientRef.current = s.quickStartPatientId
    const toothNumber =
      handoff?.toothNumber || (typeof s.quickStartToothNumber === 'string' ? s.quickStartToothNumber : '')
    const doctorId = handoff?.doctorId || (typeof s.quickStartDoctorId === 'string' ? s.quickStartDoctorId : '')
    const surface = handoff?.surface || (typeof s.quickStartToothSurface === 'string' ? s.quickStartToothSurface : '')
    const workType = typeof s.quickStartWorkType === 'string' ? s.quickStartWorkType : 'crown'
    const material = typeof s.quickStartMaterial === 'string' ? s.quickStartMaterial : 'zirconia'
    const notes = typeof s.quickStartNotes === 'string' ? s.quickStartNotes : ''

    if (patientId || toothNumber || s.openOrderWizard) {
      setOrderForm((prev) => ({
        ...prev,
        patient_id: patientId || prev.patient_id,
        tooth_number: toothNumber || prev.tooth_number,
        tooth_surface: surface || prev.tooth_surface,
        doctor_id: doctorId || prev.doctor_id,
        work_type: workType || prev.work_type,
        material: material || prev.material,
        notes: notes || prev.notes,
      }))
      setOrderWizardStep(0)
      setOrderModalOpen(true)
      h.success()
      showToast('info', `سفارش لابراتوار برای دندان ${toothNumber ? toothLabel(toothNumber) : 'بیمار'} آماده تکمیل است`)
    }
  }, [location.state])

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    patients.forEach((p) => map.set(p.id, p))
    return map
  }, [patients])

  const labMap = useMemo(() => {
    const map = new Map<string, Laboratory>()
    labs.forEach((l) => map.set(l.id, l))
    return map
  }, [labs])

  const doctorMap = useMemo(() => {
    const map = new Map<string, Doctor>()
    doctors.forEach((d) => map.set(d.id, d))
    return map
  }, [doctors])

  const getPatientName = useCallback(
    (patientId: string) => {
      const p = patientMap.get(patientId)
      return p ? `${p.first_name} ${p.last_name}` : 'نامشخص'
    },
    [patientMap]
  )

  const getLabName = useCallback(
    (labId: string) => {
      const l = labMap.get(labId)
      return l ? l.name : 'نامشخص'
    },
    [labMap]
  )

  const getDoctorName = (doctorId: string | null) => {
    if (!doctorId) return 'نامشخص'
    const d = doctorMap.get(doctorId)
    return d ? `دکتر ${d.name || d.specialty || 'پزشک'}` : 'نامشخص'
  }

  /** یک بار در هر رندر — تا دو مقایسه در یک صفحه به دو «امروز» نرسند. */
  const todayISO = () => clinicLocalDate()

  /**
   * MOD-FIX-018: a deadline is a day, not an instant. The old comparison
   * read the date as midnight and put it against the current clock, so
   * every order counted as late from one minute past midnight on the day
   * it was actually due — and the card then said «۰ روز تاخیر», which is
   * the arithmetic quietly reporting that nothing was late at all.
   */
  const isOverdue = useCallback((order: LabOrder) => {
    if (order.status === 'delivered' || order.status === 'cancelled') return false
    return deadlineState(order as never, todayISO()).kind === 'late'
  }, [])

  const getDaysLeft = (deadline: string | null): number | null => {
    if (!deadline) return null
    const d = new Date(deadline)
    const now = new Date()
    return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  }

  const getDeadlineColor = (order: LabOrder): string => {
    if (order.status === 'delivered' || order.status === 'cancelled') return 'slate'
    const daysLeft = getDaysLeft(order.deadline)
    if (daysLeft === null) return 'slate'
    if (daysLeft < 0) return 'error'
    if (daysLeft <= 3) return 'warning'
    return 'success'
  }

  const filteredOrders = useMemo(() => {
    const filtered = labOrders.filter((o) => {
      // Quick filter
      if (quickFilter === 'in_progress') {
        if (o.status !== 'ordered' && o.status !== 'in_progress') return false
      } else if (quickFilter === 'ready') {
        if (!isReadyForDelivery(o)) return false
      } else if (quickFilter === 'overdue') {
        if (!isOverdue(o)) return false
      } else if (quickFilter === 'transit') {
        const inTransit = Boolean(
          (o.dispatched_at && !o.work_done && !o.delivered) ||
          (o.sent_at && !o.received_at && o.status !== 'delivered' && o.status !== 'cancelled')
        )
        if (!inTransit && !isTransitOverdue(o)) return false
      } else if (quickFilter === 'delivered') {
        if (o.status !== 'delivered') return false
      }

      // Search
      if (searchQuery) {
        const patientName = getPatientName(o.patient_id).toLowerCase()
        const labName = getLabName(o.lab_id).toLowerCase()
        const q = searchQuery.toLowerCase()
        if (!patientName.includes(q) && !labName.includes(q)) return false
      }
      // Status filter
      if (filterStatus && o.status !== filterStatus) return false
      // Lab filter
      if (filterLab && o.lab_id !== filterLab) return false
      // Overdue filter
      if (filterOverdue && !isOverdue(o)) return false
      // In transit courier filter (MOD-FEAT-028)
      if (filterInTransit) {
        const inTransit = Boolean(o.dispatched_at && !o.work_done && !o.delivered)
        if (!inTransit && !isTransitOverdue(o)) return false
      }
      return true
    })
    // Priority order, not just newest-first: an order due tomorrow
    // shouldn't be buried under one just created but due next month.
    // 1) already overdue (most overdue first) 2) has a deadline, soonest
    // first 3) no deadline at all 4) delivered/cancelled sink to the
    // bottom regardless — that work is done, it's not what needs eyes.
    const priority = (o: LabOrder) => {
      if (o.status === 'delivered' || o.status === 'cancelled') return 3
      if (isOverdue(o)) return 0
      if (o.deadline) return 1
      return 2
    }
    return [...filtered].sort((a, b) => {
      const pa = priority(a),
        pb = priority(b)
      if (pa !== pb) return pa - pb
      if (pa === 0 || pa === 1) return (a.deadline || '').localeCompare(b.deadline || '')
      return (b.created_at || '').localeCompare(a.created_at || '')
    })
  }, [
    labOrders,
    quickFilter,
    searchQuery,
    filterStatus,
    filterLab,
    filterOverdue,
    isOverdue,
    filterInTransit,
    getPatientName,
    getLabName,
  ])

  const orderPagination = useListPagination(filteredOrders)

  const stats = useMemo(() => {
    const total = labOrders.length
    const inProgress = labOrders.filter((o) => o.status === 'ordered' || o.status === 'in_progress').length
    const readyCount = readyForDelivery(labOrders).length
    const overdue = labOrders.filter((o) => isOverdue(o)).length
    const transitCount = labOrders.filter((o) =>
      Boolean(
        (o.dispatched_at && !o.work_done && !o.delivered) ||
        (o.sent_at && !o.received_at && o.status !== 'delivered' && o.status !== 'cancelled')
      )
    ).length
    const deliveredCount = labOrders.filter((o) => o.status === 'delivered').length
    const totalCost = labOrders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + (o.cost ?? 0), 0)
    return { total, inProgress, readyCount, overdue, transitCount, deliveredCount, totalCost }
  }, [isOverdue, labOrders])

  // ===========================================================================
  // Handlers
  // ===========================================================================

  /**
   * MOD-FEAT-022: opens the order form already knowing the tooth, the
   * patient and the doctor when the dentist came here from the chart.
   * Before this, lab work could only be started from a blank form where
   * the same tooth had to be found again in a separate Palmer picker.
   */
  // MOD-FEAT-022: arriving from the dental chart opens the order form with
  // the tooth already chosen. Guarded on labs being loaded so the lab
  // dropdown isn't empty when the form appears.
  /**
   * MOD-FEAT-041 | ورود از مورد ایمپلنت
   *
   * Implants derives the whole order — patient, prosthodontist, tooth,
   * work type, material, units — from the case and its priced lines, and
   * sends it here. The lab is the one thing the case cannot know, so the
   * form opens with everything else filled and the lab left to choose.
   * On save, the order's id goes back to the case (`lab_order_id`) and
   * the lab chain takes over the tracking.
   */
  useEffect(() => {
    const st = location.state as {
      fromImplantCaseId?: string
      order?: {
        patient_id: string
        doctor_id: string | null
        tooth_number: string | null
        work_type: string
        material: string | null
        notes: string
      }
    } | null
    if (!st?.fromImplantCaseId || !st.order || labs.length === 0) return
    openCreateOrderModal({
      toothNumber: st.order.tooth_number || '',
      patientId: st.order.patient_id,
      doctorId: st.order.doctor_id,
      workType: st.order.work_type,
      material: st.order.material,
      notes: st.order.notes,
      fromImplantCaseId: st.fromImplantCaseId,
    })
    setOrderModalOpen(true)
    window.history.replaceState({}, '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, labs.length])

  useEffect(() => {
    const handoff = readChartHandoff(location.state)
    if (!handoff || labs.length === 0) return
    openCreateOrderModal({ toothNumber: handoff.toothNumber, patientId: handoff.patientId, doctorId: handoff.doctorId })
    setOrderModalOpen(true)
    // Clearing history state stops the form reopening on every back-navigation.
    window.history.replaceState({}, '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, labs.length])

  const openCreateOrderModal = (seed?: {
    toothNumber: string
    surface?: string | null
    patientId: string
    doctorId: string | null
    workType?: string
    material?: string | null
    notes?: string
    fromImplantCaseId?: string
  }) => {
    h.tap()
    setEditingOrder(null)
    setPendingImplantCaseId(seed?.fromImplantCaseId ?? null)
    setOrderWizardStep(0)
    setOrderForm({
      lab_id: labs.length > 0 ? labs[0].id : '',
      patient_id: seed?.patientId || '',
      doctor_id: seed?.doctorId || '',
      work_type: seed?.workType || 'crown',
      custom_work_type: '',
      tooth_number: seed?.toothNumber || '',
      tooth_surface: seed?.surface || '',
      shade: '',
      material: seed?.material || 'zirconia',
      deadline: '',
      cost: '',
      notes: '',
      status: 'ordered',
      shelf: '',
      shelf_number: '',
      shelf_space: '',
      alarm_date: '',
      work_done: false,
      delivered: false,
      material_returned: false,
      dispatch_type: 'clinic_courier',
      courier_name: '',
      courier_phone: '',
      tracking_code: '',
      dispatched_at: '',
      expected_return_date: '',
    })
    setOrderModalOpen(true)
  }

  const openEditOrderModal = (order: LabOrder) => {
    h.tap()
    setEditingOrder(order)
    setOrderWizardStep(0)
    const isKnownWorkType = workTypes.some((w) => w.value === order.work_type)
    setOrderForm({
      lab_id: order.lab_id,
      patient_id: order.patient_id,
      doctor_id: order.doctor_id || '',
      work_type: isKnownWorkType ? order.work_type || 'crown' : 'other',
      // MOD-FEAT-026: editing an existing order must show the surfaces it
      // already has, or saving would silently clear them.
      tooth_surface: (order as { tooth_surface?: string | null }).tooth_surface || '',
      custom_work_type: isKnownWorkType ? '' : order.work_type || '',
      tooth_number: order.tooth_number || '',
      shade: order.shade || '',
      material: order.material || 'zirconia',
      deadline: order.deadline || '',
      cost: order.cost ? String(order.cost) : '',
      notes: order.notes || '',
      status: order.status,
      shelf: order.shelf || '',
      shelf_number: order.shelf_number || '',
      shelf_space: order.shelf_space || '',
      alarm_date: order.alarm_date || '',
      work_done: Boolean(order.work_done),
      delivered: Boolean(order.delivered),
      material_returned: Boolean(order.material_returned),
      dispatch_type: order.dispatch_type || 'clinic_courier',
      courier_name: order.courier_name || '',
      courier_phone: order.courier_phone || '',
      tracking_code: order.tracking_code || '',
      dispatched_at: order.dispatched_at || '',
      expected_return_date: order.expected_return_date || '',
    })
    setOrderModalOpen(true)
  }

  const today = clinicLocalDate()

  /** Cases the lab has finished that have not reached the patient yet.
   * This is where work quietly rots: the lab is done, so it drops off
   * the lab's radar, but nobody has called the patient in. */
  const readyOrders = useMemo(() => sortByUrgency(readyForDelivery(labOrders), today), [labOrders, today])
  const labSummary = useMemo(() => summariseLab(labOrders, today), [labOrders, today])

  const handleSaveOrder = () => {
    if (!orderForm.lab_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب لابراتوار الزامی است')
      return
    }
    if (!orderForm.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    // A required field must block, never merely warn.
    const shelfErrors = validateShelf({
      shelf: orderForm.shelf,
      shelf_number: orderForm.shelf_number,
      shelf_space: orderForm.shelf_space,
    })
    if (shelfErrors.length) {
      chimes.playWarning()
      showToast('error', shelfErrors[0])
      return
    }

    // Validate courier dispatch details (MOD-FEAT-028)
    const dispatchValidation = validateDispatchInfo({
      dispatch_type: orderForm.dispatch_type,
      courier_phone: orderForm.courier_phone,
      tracking_code: orderForm.tracking_code,
    })
    if (!dispatchValidation.isValid) {
      chimes.playWarning()
      showToast('error', dispatchValidation.errors[0])
      return
    }

    // The status dropdown and the work_done/delivered flags are two views
    // of the same fact and must agree — otherwise a case can end up
    // "delivered" by one field and "ready for pickup" by the other, which
    // is exactly the kind of contradictory state this form must not allow.
    const deliveredNow = orderForm.delivered || orderForm.status === 'delivered'
    const workDoneNow = orderForm.work_done || deliveredNow
    const statusNow = deliveredNow ? 'delivered' : orderForm.status

    const lockLabFinancials = Boolean(editingOrder && !canManagerEdit)
    const payload: LabOrderInput = {
      lab_id: orderForm.lab_id,
      patient_id: orderForm.patient_id,
      doctor_id: lockLabFinancials ? editingOrder?.doctor_id ?? null : orderForm.doctor_id || null,
      work_type: orderForm.work_type === 'other' ? orderForm.custom_work_type.trim() || 'سایر' : orderForm.work_type,
      tooth_number: orderForm.tooth_number || null,
      tooth_surface: formatSurfaces(orderForm.tooth_surface) || null,
      shade: orderForm.shade || null,
      material: orderForm.material || null,
      deadline: orderForm.deadline || null,
      cost: lockLabFinancials ? editingOrder?.cost ?? null : orderForm.cost ? Number(orderForm.cost) : null,
      notes: orderForm.notes || null,
      status: statusNow,
      encounter_id: null,
      sent_at: editingOrder ? editingOrder.sent_at : null,
      received_at: editingOrder ? editingOrder.received_at : null,
      shelf: orderForm.shelf.trim() || null,
      shelf_number: orderForm.shelf_number.trim() || null,
      shelf_space: orderForm.shelf_space.trim() || null,
      alarm_date: orderForm.alarm_date || null,
      work_done: workDoneNow,
      delivered: deliveredNow,
      material_returned: orderForm.material_returned,
      dispatch_type: orderForm.dispatch_type || null,
      courier_name: orderForm.courier_name.trim() || null,
      courier_phone: orderForm.courier_phone.trim() || null,
      tracking_code: orderForm.tracking_code.trim() || null,
      dispatched_at: orderForm.dispatched_at || null,
      expected_return_date: orderForm.expected_return_date || null,
    }
    const patient = patientMap.get(orderForm.patient_id)
    const lab = labMap.get(orderForm.lab_id)
    confirmAction({
      type: editingOrder ? 'edit' : 'create',
      title: editingOrder ? 'ویرایش سفارش' : 'سفارش لابراتوار جدید',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'لابراتوار', value: lab?.name || '-' },
        {
          label: 'نوع کار',
          value: workTypes.find((w) => w.value === orderForm.work_type)?.label || orderForm.work_type,
        },
        {
          label: 'روش ارسال و پیک',
          value:
            getDispatchTypeLabel(orderForm.dispatch_type) +
            (orderForm.courier_name ? ` (${orderForm.courier_name})` : ''),
        },
        { label: 'موعد', value: orderForm.deadline ? toJalaliDisplay(orderForm.deadline) : '-' },
        { label: 'هزینه', value: orderForm.cost ? `${formatCurrency(Number(orderForm.cost))} ت` : '-' },
        {
          label: 'مکان قفسه',
          value:
            formatShelfLocation({
              shelf: orderForm.shelf,
              shelf_number: orderForm.shelf_number,
              shelf_space: orderForm.shelf_space,
            }) || '-',
        },
        { label: 'یادآور', value: orderForm.alarm_date ? toJalaliDisplay(orderForm.alarm_date) : '-' },
      ],
      confirmLabel: editingOrder ? 'ذخیره' : 'ثبت سفارش',
      onConfirm: async () => {
        setSavingOrder(true)
        try {
          if (editingOrder) {
            await updateLabOrder(editingOrder.id, payload)
            await recordAuditLog({
              table_name: 'lab_orders',
              operation: 'update',
              record_id: editingOrder.id,
              summary: `ویرایش سفارش لابراتوار`,
            })
            chimes.playSuccess()
            showToast('success', 'سفارش ویرایش شد')
          } else {
            const created = await createLabOrder(payload)
            await recordAuditLog({
              table_name: 'lab_orders',
              operation: 'insert',
              record_id: created.id,
              summary: `ایجاد سفارش لابراتوار جدید`,
            })
            // MOD-FEAT-041: close the loop with the implant case, so its
            // chain moves to «ارسال به لابراتوار» and the lab chain owns
            // the rest. Failing to link must not read as a failed order.
            if (pendingImplantCaseId && created?.id) {
              try {
                await updateImplantCase(pendingImplantCaseId, { lab_order_id: created.id } as never)
                await recordAuditLog({
                  table_name: 'implant_cases',
                  operation: 'update',
                  record_id: pendingImplantCaseId,
                  summary: `اتصال سفارش لابراتوار به مورد ایمپلنت`,
                })
                chimes.playSuccess()
                showToast('success', 'سفارش ثبت و به مورد ایمپلنت وصل شد')
              } catch {
                chimes.playWarning()
                showToast('error', 'سفارش ثبت شد ولی به مورد ایمپلنت وصل نشد')
              }
              setPendingImplantCaseId(null)
            } else {
              chimes.playSuccess()
              showToast('success', 'سفارش ثبت شد')
            }
          }
          setOrderModalOpen(false)
          await loadData()
          if (
            !editingOrder &&
            returnPatientRef.current &&
            orderForm.patient_id === returnPatientRef.current &&
            !pendingImplantCaseId
          ) {
            const originId = returnPatientRef.current
            returnPatientRef.current = null
            appointmentNav(`/patients/${originId}`, { state: { initialTab: 'labOrders' } })
          }
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSavingOrder(false)
        }
      },
    })
  }

  const handleDeleteOrder = (order: LabOrder) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'لغو سفارش',
      warning: 'این عملیات قابل بازگشت نیست',
      fields: [
        { label: 'بیمار', value: getPatientName(order.patient_id), highlight: true },
        { label: 'لابراتوار', value: getLabName(order.lab_id) },
        { label: 'نوع کار', value: workTypes.find((w) => w.value === order.work_type)?.label || '-' },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await updateLabOrder(order.id, { status: 'cancelled' })
          await recordAuditLog({
            table_name: 'lab_orders',
            operation: 'update',
            record_id: order.id,
            summary: `لغو سفارش لابراتوار`,
          })
          chimes.playPop()
          showToast('success', 'سفارش لغو شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  const quickStatusChange = (order: LabOrder, newStatus: string) => {
    h.select()
    const meta = labOrderStatuses.find((s) => s.value === newStatus) || labOrderStatuses[0]
    // When a lab order is delivered, find any treatment in the same
    // encounter referencing this same lab that's still open — a
    // delivered crown/bridge with the parent treatment still stuck on
    // 'planned' is exactly how a case looks unfinished forever, and
    // would even wrongly trigger the 'unfinished treatment' reminder.
    // Matching is scoped to (encounter_id + lab_id) — a real link, not a
    // guess — and stays a one-tap confirm rather than silently
    // auto-completing something that might not actually be done yet.
    const linkedTreatment =
      newStatus === 'delivered' && order.encounter_id
        ? treatments.find(
            (t) => t.encounter_id === order.encounter_id && t.lab_id === order.lab_id && t.status !== 'completed'
          )
        : null

    confirmAction({
      type: 'status',
      title: 'تغییر وضعیت سفارش',
      fields: [
        { label: 'بیمار', value: getPatientName(order.patient_id), highlight: true },
        { label: 'وضعیت فعلی', value: labOrderStatuses.find((s) => s.value === order.status)?.label || order.status },
        { label: 'وضعیت جدید', value: meta.label, highlight: true },
        ...(linkedTreatment
          ? [{ label: 'درمان مرتبط', value: `${linkedTreatment.procedure_name || 'درمان'} — همزمان تکمیل می‌شود` }]
          : []),
      ],
      confirmLabel: 'تایید',
      onConfirm: async () => {
        // Marking an order 'delivered' must also flip work_done/delivered
        // together (deliveryPatch), or the record ends up with
        // status === 'delivered' while delivered/work_done stay false —
        // readyForDelivery() then still counts it as "ready for pickup"
        // even though it shows as delivered, i.e. two contradictory states
        // at once.
        const updates: any =
          newStatus === 'delivered'
            ? { ...deliveryPatch(), received_at: new Date().toISOString() }
            : { status: newStatus }
        try {
          await updateLabOrder(order.id, updates)
          if (linkedTreatment) await updateTreatment(linkedTreatment.id, { status: 'completed' })
          chimes.playSuccess()
          showToast('success', linkedTreatment ? 'وضعیت تغییر کرد و درمان مرتبط تکمیل شد' : 'وضعیت تغییر کرد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا')
        }
      },
    })
  }

  /**
   * MOD-FEAT-034 | یک گام از زنجیره‌ی مطب
   *
   * Each step writes the one fact it represents, rather than nudging an
   * opaque `stage` string forward. That keeps the record answerable —
   * «کِی رسید؟» has a date, not a position in a list.
   *
   * Booking is deliberately not automated here: choosing a slot is the
   * appointment module's job and involves the doctor's schedule. This
   * hands over to it instead of inventing a time.
   */
  const advanceClinicStep = async (order: LabOrder, step: string) => {
    h.tap()
    const today = clinicLocalDate()
    try {
      if (step === 'sent') {
        await updateLabOrder(order.id, { sent_at: today, status: 'ordered' } as never)
        chimes.playSuccess()
        showToast('success', 'ارسال به لابراتوار ثبت شد')
      } else if (step === 'arrived') {
        // The receipt date can never be earlier than the send date — a case
        // cannot come back from the lab before it was sent out.
        if (order.sent_at && today < order.sent_at.slice(0, 10)) {
          chimes.playWarning()
          showToast('error', 'تاریخ دریافت نمی‌تواند قبل از تاریخ ارسال باشد')
          return
        }
        await updateLabOrder(order.id, { received_at: today, work_done: true } as never)
        chimes.playSuccess()
        showToast('success', 'رسیدن کار به مطب ثبت شد')
      } else if (step === 'booked') {
        // The clinic still has to pick a slot, so this opens the module
        // that owns that decision rather than guessing one.
        appointmentNav('/appointments', {
          state: { quickStartPatientId: order.patient_id, quickStartDoctorId: order.doctor_id, labOrderId: order.id },
        })
        return
      } else if (step === 'delivered') {
        await updateLabOrder(order.id, deliveryPatch() as never)
        chimes.playSuccess()
        showToast('success', 'تحویل به بیمار ثبت شد')
      }
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ثبت این گام')
    }
  }

  const openEditLab = (lab: Laboratory) => {
    h.tap()
    setEditingLab(lab)
    setLabWizardStep(0)
    setLabForm({
      name: lab.name,
      type: lab.type || '',
      contact_person: lab.contact_person || '',
      phone: lab.phone || '',
      email: lab.email || '',
      address: lab.address || '',
      notes: lab.notes || '',
      default_for: lab.default_for || '',
    })
    setLabModalOpen(true)
  }

  const openCreateLab = () => {
    h.tap()
    setEditingLab(null)
    setLabWizardStep(0)
    setLabForm({
      name: '',
      type: '',
      contact_person: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      default_for: '',
    })
    setLabModalOpen(true)
  }

  const handleSaveLab = () => {
    if (!labForm.name.trim()) {
      chimes.playWarning()
      showToast('error', 'نام لابراتوار الزامی است')
      return
    }
    confirmAction({
      type: editingLab ? 'edit' : 'create',
      title: editingLab ? 'ویرایش لابراتوار' : 'لابراتوار جدید',
      fields: [
        { label: 'نام', value: labForm.name.trim(), highlight: true },
        { label: 'نوع', value: labForm.type || '-' },
        { label: 'تلفن', value: labForm.phone || '-' },
      ],
      confirmLabel: 'ثبت',
      onConfirm: async () => {
        setSavingLab(true)
        try {
          if (editingLab) {
            await updateLab(editingLab.id, {
              name: labForm.name.trim(),
              type: labForm.type || null,
              contact_person: labForm.contact_person || null,
              phone: labForm.phone || null,
              email: labForm.email || null,
              address: labForm.address || null,
              notes: labForm.notes || null,
              default_for: labForm.default_for || null,
            })
            chimes.playSuccess()
            showToast('success', 'لابراتوار ویرایش شد')
          } else {
            await createLab({
              name: labForm.name.trim(),
              type: labForm.type || null,
              contact_person: labForm.contact_person || null,
              phone: labForm.phone || null,
              email: labForm.email || null,
              address: labForm.address || null,
              notes: labForm.notes || null,
              is_active: true,
              default_for: labForm.default_for || null,
            })
            chimes.playSuccess()
            showToast('success', 'لابراتوار ثبت شد')
          }
          setLabModalOpen(false)
          setLabForm({
            name: '',
            type: '',
            contact_person: '',
            phone: '',
            email: '',
            address: '',
            notes: '',
            default_for: '',
          })
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ثبت')
        } finally {
          setSavingLab(false)
        }
      },
    })
  }

  // ===========================================================================
  // Render: Stats
  // ===========================================================================

  const renderStats = () => (
    <ReorderableStatGrid
      storageKey="laboratory"
      items={[
        {
          key: 'total',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<Package size={20} />}
              label="کل سفارش‌ها"
              value={toPersianDigits(stats.total)}
            />
          ),
        },
        {
          key: 'inprogress',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<Clock size={20} />}
              label="در حال انجام"
              value={toPersianDigits(stats.inProgress)}
            />
          ),
        },
        {
          key: 'overdue',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<AlertCircle size={20} />}
              label="از موعد گذشته"
              value={toPersianDigits(stats.overdue)}
            />
          ),
        },
        {
          key: 'cost',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<TrendingUp size={20} />}
              label="کل هزینه"
              value={`${formatCurrency(stats.totalCost)} ت`}
            />
          ),
        },
        {
          key: 'ready',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<Package size={20} />}
              label="آماده تحویل"
              value={toPersianDigits(labSummary.readyForDelivery)}
            />
          ),
        },
        {
          key: 'alarms',
          node: (
            <ModuleStatCard
              moduleKey="laboratory"
              icon={<AlertCircle size={20} />}
              label="یادآور گذشته"
              value={toPersianDigits(labSummary.overdueAlarms)}
            />
          ),
        },
      ]}
    />
  )

  /** Ready-for-delivery worklist. Shows the shelf address so staff can
   * physically fetch the case, and flags the ones with no address yet —
   * those are exactly the cases that get lost in a box. */
  const renderReadyForDelivery = () => {
    if (readyOrders.length === 0) return null
    return (
      <Card className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Package size={18} className="text-emerald-600" />
            <h3 className="font-bold text-slate-800">آماده تحویل به بیمار</h3>
            <Badge color="success">{toPersianDigits(readyOrders.length)}</Badge>
          </div>
          {labSummary.missingShelf > 0 && (
            <Badge color="warning">{toPersianDigits(labSummary.missingShelf)} بدون مکان قفسه</Badge>
          )}
        </div>

        <ul className="mt-3 divide-y divide-slate-100">
          {readyOrders.map((o) => {
            const patient = patientMap.get(o.patient_id)
            const location = formatShelfLocation(o)
            const alarm = alarmInfo(o, today)
            return (
              <li key={o.id} className="py-2.5 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <button
                    type="button"
                    className="font-medium text-slate-800 hover:text-primary-700 text-right"
                    onClick={() => openEditOrderModal(o)}
                  >
                    {patient ? `${patient.first_name} ${patient.last_name}` : 'بیمار نامشخص'}
                  </button>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {o.work_type || 'کار لابراتوار'}
                    {o.tooth_number && <span> — دندان {toothLabel(o.tooth_number)}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {alarm.state === 'overdue' && <Badge color="error">{alarm.label}</Badge>}
                  {location ? (
                    <Badge color="primary">قفسه {toPersianDigits(location)}</Badge>
                  ) : (
                    <Badge color="warning">مکان ثبت نشده</Badge>
                  )}
                  {(() => {
                    const pPhone = patient?.phone
                    const cleanPhone = pPhone ? pPhone.replace(/\D/g, '').replace(/^0/, '98') : null
                    if (!cleanPhone && !pPhone) return null
                    const waText = `سلام ${patient ? `${patient.first_name} ${patient.last_name}` : 'بیمار'} عزیز، کار لابراتواری شما (${o.work_type || 'پروتز دندانی'}) به کلینیک تحویل داده شده و آماده تحویل است. لطفاً جهت تعیین نوبت مراجعه با کلینیک تماس حاصل فرمایید.`
                    return (
                      <div className="flex items-center gap-1.5">
                        {pPhone && (
                          <a
                            href={`tel:${pPhone}`}
                            aria-label={`تماس با بیمار ${patient ? `${patient.first_name} ${patient.last_name}` : ''}`}
                            title={`تماس مستقیم با بیمار (${pPhone})`}
                            className="press-scale min-w-[44px] min-h-[44px] p-2 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center cursor-pointer"
                            onClick={() => chimes.playPop()}
                          >
                            <Phone size={14} />
                          </a>
                        )}
                        {cleanPhone && (
                          <a
                            href={`sms:+${cleanPhone}?body=${encodeURIComponent(waText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="press-scale inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                            title="اطلاع‌رسانی به بیمار در پیامک"
                            onClick={() => chimes.playPop()}
                          >
                            <MessageSquare size={14} />
                            اطلاع به بیمار
                          </a>
                        )}
                      </div>
                    )
                  })()}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await updateLabOrder(o.id, deliveryPatch())
                        chimes.playSuccess()
                        showToast('success', 'تحویل ثبت شد')
                        await loadData()
                      } catch {
                        chimes.playWarning()
                        showToast('error', 'خطا در ثبت تحویل')
                      }
                    }}
                  >
                    ثبت تحویل
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </Card>
    )
  }

  // ===========================================================================
  // Render: Order Card
  // ===========================================================================

  const renderOrderCard = (order: LabOrder, idx: number = 0) => {
    const statusMeta = labOrderStatuses.find((s) => s.value === order.status) || labOrderStatuses[0]
    const workTypeMeta = workTypes.find((w) => w.value === order.work_type)
    const rawDate = order.sent_at || order.created_at || new Date().toISOString()
    const sentDateStr = toJalaliStringPretty(rawDate.slice(0, 10))
    const deadlineStr = order.deadline ? toJalaliStringPretty(order.deadline) : null
    const costFormatted = order.cost != null ? `${formatCurrency(order.cost)} ت` : '—'

    // Status pill matching Photo 5
    let statusPillCls = 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
    let statusLabel = 'ارسال‌شده'
    if (order.status === 'in_progress') {
      statusPillCls = 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
      statusLabel = 'در حال ساخت'
    } else if (order.status === 'ready') {
      statusPillCls = 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
      statusLabel = 'دریافت‌شده'
    } else if (order.status === 'delivered') {
      statusPillCls = 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
      statusLabel = 'تحویل بیمار'
    } else if (order.status === 'cancelled') {
      statusPillCls = 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
      statusLabel = 'لغوشده'
    }

    return (
      <div
        key={order.id}
        data-testid="floot-lab-card"
        onClick={() => {
          h.tap()
          setSelectedLabOrder(order)
        }}
        className="clinical-bento-card p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-2 cursor-pointer"
      >
        {/* Top line: Pink squircle icon + Patient & Lab Name + Status Pill */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-pink-100/90 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300 border border-pink-200/60 flex items-center justify-center shrink-0 shadow-xs">
              <FlaskConical size={17} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                  {getPatientName(order.patient_id)}
                </span>
                <span className="text-2xs text-slate-500 font-medium truncate">• {getLabName(order.lab_id)}</span>
              </div>
              <div className="text-2xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1.5 flex-wrap mt-0.5">
                <span>{workTypeMeta?.label || order.work_type || 'روکش'}</span>
                {order.tooth_number && (
                  <>
                    <span>•</span>
                    <PalmerToothBadge value={order.tooth_number} prefix="دندان:" />
                  </>
                )}
                {order.shade && (
                  <>
                    <span>•</span>
                    <span>رنگ: {order.shade}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <span className={`px-2.5 py-0.5 rounded-full text-2xs font-bold shrink-0 ${statusPillCls}`}>{statusLabel}</span>
            <span className="text-xs font-black text-rose-600 dark:text-rose-400 font-mono">
              {costFormatted}
            </span>
          </div>
        </div>

        {/* Single-Line Dates Metadata Row */}
        <div className="flex items-center gap-3 text-2xs text-slate-500 font-medium whitespace-nowrap overflow-x-auto no-scrollbar">
          <span>✈️ {sentDateStr}</span>
          {deadlineStr && (
            <span className="text-amber-700 dark:text-amber-400 font-bold">⏰ {deadlineStr}</span>
          )}
        </div>

        {/* Single-Row Non-Wrapping Horizontal Action Rail */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5 border-t border-slate-100 dark:border-slate-800/80"
        >
          {order.patient_id && (
            <button
              type="button"
              onClick={() => {
                h.tap()
                appointmentNav(`/patients/${order.patient_id}`, { state: { initialTab: 'labOrders' } })
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 flex items-center justify-center transition-colors press-scale cursor-pointer touch-manipulation"
              title="مشاهده پرونده بیمار"
              aria-label={`پرونده ${getPatientName(order.patient_id)}`}
            >
              <User size={15} />
            </button>
          )}
          {order.status !== 'in_progress' && order.status !== 'delivered' && (
            <button
              type="button"
              onClick={() => {
                h.tap()
                quickStatusChange(order, 'in_progress')
              }}
              className="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 font-bold text-2xs press-scale cursor-pointer hover:bg-amber-100 transition-colors touch-manipulation"
            >
              در حال ساخت
            </button>
          )}
          {order.status !== 'delivered' && order.status !== 'cancelled' && (
            <button
              type="button"
              onClick={() => {
                h.tap()
                quickStatusChange(order, 'delivered')
              }}
              className="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 font-bold text-2xs press-scale cursor-pointer flex items-center gap-1 hover:bg-emerald-100 transition-colors touch-manipulation"
            >
              <span>دریافت</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              h.tap()
              setLabPaymentTarget(order)
            }}
            className="shrink-0 whitespace-nowrap min-h-[44px] px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/70 font-bold text-2xs press-scale cursor-pointer flex items-center gap-1 hover:bg-teal-100 transition-colors touch-manipulation"
            title="ثبت پرداخت با پرشدن خودکار پزشک و دندان"
            aria-label="ثبت پرداخت سفارش لابراتوار"
          >
            <CreditCard size={13} />
            <span>پرداخت</span>
          </button>
          <button
            type="button"
            onClick={() => openEditOrderModal(order)}
            className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors touch-manipulation cursor-pointer"
            title="ویرایش سفارش"
            aria-label="ویرایش سفارش"
          >
            <Edit2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              h.warning()
              handleDeleteOrder(order)
            }}
            className="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 hover:bg-rose-100 font-bold text-2xs press-scale cursor-pointer transition-colors touch-manipulation"
          >
            حذف
          </button>
        </div>
      </div>
    )
  }

  // ===========================================================================
  // Render: Orders View
  // ===========================================================================

  const renderOrdersTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
            <th className="py-3 px-3">بیمار و پرونده</th>
            <th className="py-3 px-3">نوع کار و دندان</th>
            <th className="py-3 px-3">لابراتوار</th>
            <th className="py-3 px-3">وضعیت و مکان</th>
            <th className="py-3 px-3">موعد و لجستیک</th>
            <th className="py-3 px-3">هزینه</th>
            <th className="py-3 px-3 text-center">عملیات سریع</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {orderPagination.items.map((o) => {
            const p = patientMap.get(o.patient_id)
            const initials = p ? ((p.first_name?.[0] || '') + (p.last_name?.[0] || '')).trim() || 'ب' : 'ل'
            const statusMeta = labOrderStatuses.find((s) => s.value === o.status) || labOrderStatuses[0]
            const workTypeMeta = workTypes.find((w) => w.value === o.work_type)
            const dl = deadlineState(o as never, todayISO())
            const next = nextClinicAction(o)
            const cleanPhone = p?.phone ? p.phone.replace(/\D/g, '').replace(/^0/, '98') : null

            return (
              <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (o.patient_id)
                          appointmentNav(`/patients/${o.patient_id}`, { state: { initialTab: 'labOrders' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 font-black text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform touch-manipulation"
                      title="مشاهده پرونده بیمار"
                    >
                      {initials}
                    </button>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (o.patient_id)
                            appointmentNav(`/patients/${o.patient_id}`, { state: { initialTab: 'labOrders' } })
                        }}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block"
                      >
                        {getPatientName(o.patient_id)}
                      </button>
                      {p?.file_number && (
                        <span
                          className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded mt-0.5"
                          dir="ltr"
                        >
                          #{toPersianDigits(p.file_number)}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                    <span>{workTypeMeta?.label || o.work_type || 'سفارش'}</span>
                    {o.tooth_number && (
                      <span className="text-2xs px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 font-bold">
                        <PalmerToothBadge value={o.tooth_number} />
                      </span>
                    )}
                  </div>
                  {o.shade && <p className="text-2xs text-slate-400 mt-0.5">رنگ: {o.shade}</p>}
                </td>
                <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                  <span className="font-medium">{getLabName(o.lab_id)}</span>
                  <p className="text-2xs text-slate-400 mt-0.5">{getDoctorName(o.doctor_id)}</p>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-1 items-start">
                    <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                    {formatShelfLocation(o) ? (
                      <span className="text-2xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-1.5 py-0.5 rounded border border-teal-200/80">
                        قفسه {toPersianDigits(formatShelfLocation(o)!)}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="py-3 px-3">
                  {dl.kind === 'late' ? (
                    <span className="text-2xs font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 border border-rose-200">
                      تاخیر {toPersianDigits(dl.days)} روز
                    </span>
                  ) : dl.kind === 'due_today' ? (
                    <span className="text-2xs font-bold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 border border-amber-200">
                      امروز
                    </span>
                  ) : o.deadline ? (
                    <span className="text-2xs text-slate-600 dark:text-slate-300">
                      {toJalaliStringPretty(o.deadline)} ({toPersianDigits(dl.days)} روز)
                    </span>
                  ) : (
                    <span className="text-2xs text-slate-400">—</span>
                  )}
                </td>
                <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-200">
                  {o.cost != null ? `${formatCurrency(o.cost)} ت` : '—'}
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    {next && (
                      <button
                        onClick={() => advanceClinicStep(o, next.key)}
                        className="press-scale min-h-[44px] px-2.5 rounded-xl text-white text-2xs font-bold shadow-xs flex items-center gap-1"
                        style={{ backgroundColor: MILESTONE_COLORS[next.key] }}
                        title={next.label}
                      >
                        <span>{next.label}</span>
                      </button>
                    )}
                    {p?.phone && (
                      <a
                        href={`tel:${p.phone}`}
                        aria-label={`تماس تلفنی با بیمار ${p.first_name || ''} ${p.last_name || ''}`}
                        title={`تماس مستقیم با بیمار (${p.phone})`}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                        onClick={() => chimes.playPop()}
                      >
                        <Phone size={14} />
                      </a>
                    )}
                    {cleanPhone && (
                      <a
                        href={`sms:+${cleanPhone}?body=${encodeURIComponent(`سلام ${p ? `${p.first_name} ${p.last_name}` : 'بیمار'} عزیز، وضعیت سفارش کار دندانپزشکی شما: «${statusMeta.label}».`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                        title="پیام در پیامک"
                      >
                        <MessageSquare size={14} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setLabPaymentTarget(o)
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors cursor-pointer"
                      title="ثبت پرداخت در مالی (پرشدن خودکار پزشک و دندان)"
                      aria-label="ثبت پرداخت سفارش لابراتوار"
                    >
                      <CreditCard size={14} />
                    </button>
                    <button
                      onClick={() => openEditOrderModal(o)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="ویرایش سفارش"
                    >
                      <Edit2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const renderOrdersView = () => (
    <div className="space-y-3.5">
      {/* Search Input (Collapsible on mobile via top chip rail) */}
      <div className={`relative ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="جستجو بیمار یا لابراتوار..."
          aria-label="جستجو بیمار یا لابراتوار"
          className="w-full pr-10 pl-4 py-2 min-h-[44px] rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>

      {/* Advanced Filters Card */}
      {showFilters && (
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Select
              label="وضعیت"
              value={filterStatus}
              onChange={setFilterStatus}
              options={labOrderStatuses.map((s) => ({ value: s.value, label: s.label }))}
              placeholder="همه وضعیت‌ها"
            />
            <Select
              label="لابراتوار"
              value={filterLab}
              onChange={setFilterLab}
              options={labs.map((l) => ({ value: l.id, label: l.name }))}
              placeholder="همه لابراتوارها"
            />
            <div className="flex flex-col gap-2 pb-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOverdue}
                  onChange={(e) => setFilterOverdue(e.target.checked)}
                  className="w-4 h-4 rounded text-primary-600"
                />
                فقط سفارش‌های از موعد گذشته
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterInTransit}
                  onChange={(e) => setFilterInTransit(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-600"
                />
                فقط مرسولات در مسیر پیک (In Transit)
              </label>
            </div>
          </div>
          {(filterStatus || filterLab || filterOverdue || filterInTransit) && (
            <div className="mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilterStatus('')
                  setFilterLab('')
                  setFilterOverdue(false)
                  setFilterInTransit(false)
                }}
              >
                پاک کردن فیلترها
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Orders Content: Grid vs Table */}
      {filteredOrders.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={<FlaskConical size={56} />}
            title="سفارشی یافت نشد"
            description={
              searchQuery || filterStatus || filterLab || filterOverdue || quickFilter !== 'all'
                ? 'فیلترها را تغییر دهید'
                : 'برای ثبت سفارش جدید کلیک کنید'
            }
            action={
              !searchQuery && !filterStatus && !filterLab && !filterOverdue && quickFilter === 'all' ? (
                <Button size="sm" onClick={openCreateOrderModal} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Plus size={16} className="shrink-0" />
                  <span>سفارش جدید</span>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : viewMode === 'table' ? (
        renderOrdersTable()
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {orderPagination.items.map((o, idx) => renderOrderCard(o, idx))}
        </div>
      )}
      <ListPagination pagination={orderPagination} label="سفارش‌های لابراتوار" />
    </div>
  )

  // ===========================================================================
  // Render: Labs View
  // ===========================================================================

  const renderLabsView = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-700">لابراتوارها</h3>
        <Button onClick={openCreateLab}>
          <Plus size={16} /> لابراتوار جدید
        </Button>
      </div>

      {labs.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<FlaskConical size={56} />}
            title="لابراتواری ثبت نشده"
            description="برای افزودن لابراتوار جدید کلیک کنید"
            action={
              <Button size="sm" onClick={openCreateLab}>
                <Plus size={16} /> لابراتوار جدید
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {labs.map((lab, idx) => {
            const labOrdersCount = labOrders.filter((o) => o.lab_id === lab.id).length
            const activeOrders = labOrders.filter(
              (o) => o.lab_id === lab.id && (o.status === 'ordered' || o.status === 'in_progress')
            ).length
            const theme = tileThemes[getHashColor(lab.id)]
            const staggerDelay = Math.min(idx, 15) * 0.05
            return (
              <Card
                key={lab.id}
                className={`p-4 relative overflow-hidden transition-all duration-300 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                style={{ animationDelay: `${staggerDelay}s` }}
              >
                <div
                  className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow pointer-events-none ${theme.text}`}
                />
                <div className="relative z-10">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white flex-shrink-0">
                      <FlaskConical size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-sm font-bold text-slate-800 truncate">{lab.name}</h2>
                      {lab.type && <p className="text-xs text-slate-500">{lab.type}</p>}
                    </div>
                    {!lab.is_active && <Badge color="error">غیرفعال</Badge>}
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-1.5 mb-3">
                    {lab.contact_person && (
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="text-slate-400">مسئول:</span>
                        <span>{lab.contact_person}</span>
                      </div>
                    )}
                    {lab.phone && (
                      <a
                        href={`tel:${lab.phone}`}
                        aria-label={`تماس با لابراتوار ${lab.name}`}
                        title={`تماس مستقیم با لابراتوار (${lab.phone})`}
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-xs text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer"
                      >
                        <Phone size={13} className="text-teal-600 shrink-0" />
                        <span dir="ltr" className="font-bold">
                          {toPersianDigits(lab.phone)}
                        </span>
                        <span className="text-2xs text-teal-600 mr-auto font-medium">تماس مستقیم</span>
                      </a>
                    )}
                    {lab.email && (
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="text-slate-400">ایمیل:</span>
                        <span dir="ltr" className="truncate">
                          {lab.email}
                        </span>
                      </div>
                    )}
                    {lab.address && (
                      <div className="flex items-start gap-2 text-xs text-slate-600">
                        <span className="text-slate-400">آدرس:</span>
                        <span className="line-clamp-2">{lab.address}</span>
                      </div>
                    )}
                  </div>

                  {/* Stats */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex-1 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-center">
                      <p className="text-lg font-bold text-slate-700 dark:text-slate-200">{toPersianDigits(labOrdersCount)}</p>
                      <p className="text-2xs text-slate-400">کل سفارش‌ها</p>
                    </div>
                    <div className="flex-1 p-2 rounded-lg bg-warning-50 dark:bg-amber-950/30 text-center">
                      <p className="text-lg font-bold text-warning-700 dark:text-amber-300">{toPersianDigits(activeOrders)}</p>
                      <p className="text-2xs text-slate-400">در حال انجام</p>
                    </div>
                  </div>

                  {lab.notes && <p className="text-xs text-slate-400 mt-2">{lab.notes}</p>}

                  {/* Actions — one toggle handles both directions (activate/
                    deactivate); a separate 'حذف' button here would just be
                    a second path to the exact same action, the same
                    duplication pattern found earlier in Treatments/Billing. */}
                  <div className="flex gap-1 mt-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => openEditLab(lab)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs text-slate-500 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                    >
                      <Edit2 size={12} /> ویرایش
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await updateLab(lab.id, { is_active: !lab.is_active })
                          showToast('success', lab.is_active ? 'لابراتوار غیرفعال شد' : 'لابراتوار فعال شد')
                          await loadData()
                        } catch {
                          showToast('error', 'خطا در تغییر وضعیت')
                        }
                      }}
                      className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs transition-colors ${lab.is_active ? 'text-warning-600 hover:bg-warning-50' : 'text-success-600 hover:bg-success-50'}`}
                    >
                      {lab.is_active ? (
                        <>
                          <Archive size={12} /> غیرفعال
                        </>
                      ) : (
                        <>
                          <RotateCcw size={12} /> فعال‌سازی
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )

  // ===========================================================================
  // Render: Order Modal
  // ===========================================================================

  const renderOrderModal = () => {
    // Only active labs are offered for a NEW order — an inactive lab
    // shouldn't receive new work, though its past orders stay visible.
    const labOptions = labs
      .filter((l) => l.is_active)
      .map((l) => ({
        value: l.id,
        label:
          l.default_for === 'fixed' ? `${l.name} — ثابت` : l.default_for === 'removable' ? `${l.name} — متحرک` : l.name,
      }))
    const doctorOptions = doctors.map((d) => ({ value: d.id, label: `دکتر ${d.name || d.specialty || 'پزشک'}` }))
    const selectedPatient = patientMap.get(orderForm.patient_id)
    const selectedLab = labMap.get(orderForm.lab_id)

    return (
      <Wizard
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title={editingOrder ? 'ویرایش سفارش' : 'سفارش لابراتوار جدید'}
        step={orderWizardStep}
        onStepChange={setOrderWizardStep}
        onFinish={handleSaveOrder}
        finishLabel={editingOrder ? 'ذخیره تغییرات' : 'ثبت سفارش'}
        saving={savingOrder}
        steps={[
          {
            label: 'بیمار و لابراتوار',
            validate: () =>
              !orderForm.lab_id
                ? 'انتخاب لابراتوار الزامی است'
                : !orderForm.patient_id
                  ? 'انتخاب بیمار الزامی است'
                  : null,
            content: (
              <>
                {labs.filter((l) => l.is_active).length === 0 ? (
                  <div className="p-4 rounded-2xl bg-warning-50 border border-warning-200 text-center">
                    <p className="text-sm font-bold text-warning-700 mb-1">هنوز لابراتواری ثبت نشده است</p>
                    <p className="text-xs text-warning-600 mb-3">
                      برای ثبت سفارش، اول باید حداقل یک لابراتوار اضافه کنید.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setOrderModalOpen(false)
                        setView('labs')
                      }}
                    >
                      رفتن به لیست لابراتوارها
                    </Button>
                  </div>
                ) : (
                  <Select
                    label="لابراتوار *"
                    value={orderForm.lab_id}
                    onChange={(v) => setOrderForm((p) => ({ ...p, lab_id: v }))}
                    options={labOptions}
                    placeholder="انتخاب لابراتوار"
                  />
                )}
                <PatientSelect
                  required
                  value={orderForm.patient_id}
                  onChange={(v) => {
                    // Real complaint from a direct walkthrough: this
                    // wizard asked for the tooth number from scratch
                    // every time, even when the same patient already had
                    // a very recent treatment recording exactly that. Now
                    // it suggests (not forces — still fully editable) the
                    // tooth from their most recent treatment automatically
                    // when only tooth_number is still empty.
                    const recentTreatment = !orderForm.tooth_number
                      ? [...treatments]
                          .filter((t) => t.patient_id === v && t.tooth_number)
                          .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0]
                      : null
                    setOrderForm((p) => ({
                      ...p,
                      patient_id: v,
                      tooth_number: recentTreatment ? recentTreatment.tooth_number! : p.tooth_number,
                    }))
                  }}
                  patients={patients}
                />
                {orderForm.patient_id && (
                  <div className="my-2 space-y-2">
                    <PatientAlerts
                      patient={patientMap.get(orderForm.patient_id) || null}
                      balance={patientBalancesMap.get(orderForm.patient_id) || null}
                    />
                    <PatientDebtBar
                      patientId={orderForm.patient_id}
                      balance={patientBalancesMap.get(orderForm.patient_id)}
                      cheques={cheques.filter((c) => c.patient_id === orderForm.patient_id)}
                      variant="compact"
                    />
                  </div>
                )}
                <Select
                  label="پزشک"
                  value={orderForm.doctor_id}
                  onChange={(v) => setOrderForm((p) => ({ ...p, doctor_id: v }))}
                  options={doctorOptions}
                  placeholder="انتخاب پزشک"
                />
              </>
            ),
          },
          {
            label: 'نوع کار',
            content: (
              <>
                <Select
                  label="نوع کار"
                  value={orderForm.work_type}
                  onChange={(v) => {
                    // Smart default: suggest a deadline based on this
                    // work type's typical turnaround — only when the
                    // field is still empty, so it never overwrites a
                    // date staff already deliberately chose or edited.
                    const suggested =
                      !orderForm.deadline && !editingOrder
                        ? clinicLocalDate(new Date(Date.now() + (typicalTurnaroundDays[v] ?? 7) * 86400000))
                        : orderForm.deadline
                    setOrderForm((p) => ({ ...p, work_type: v, deadline: suggested }))
                  }}
                  options={workTypes}
                />
                {orderForm.work_type === 'other' && (
                  <Input
                    label="نام نوع کار (دستی)"
                    value={orderForm.custom_work_type}
                    onChange={(v) => setOrderForm((p) => ({ ...p, custom_work_type: v }))}
                    placeholder="مثلاً: کاری که در لیست نیست"
                  />
                )}
                {(() => {
                  // Smart lab-mismatch check: for clinics running separate
                  // fixed vs removable-prosthetics labs, warn immediately
                  // if the selected work type doesn't match the already-
                  // chosen lab's declared specialty (default_for), and
                  // offer the correct lab in one tap — catching a mistake
                  // right when it happens instead of after the impression
                  // is already sent to the wrong place.
                  const wt = workTypes.find((w) => w.value === orderForm.work_type)
                  if (!wt || !selectedLab) return null
                  const labSpecialty = selectedLab.default_for as 'fixed' | 'removable' | null
                  if (!labSpecialty || labSpecialty === wt.category) return null
                  const betterLab = labs.find((l) => l.default_for === wt.category)
                  return (
                    <div className="p-3 rounded-xl bg-warning-50 border border-warning-200 text-warning-700 text-xs flex items-center justify-between gap-2">
                      <span>
                        «{wt.label}» جزو کارهای {wt.category === 'fixed' ? 'ثابت' : 'متحرک'} است، ولی لابراتوار انتخابی
                        برای {labSpecialty === 'fixed' ? 'ثابت' : 'متحرک'} ثبت شده.
                      </span>
                      {betterLab && (
                        <button
                          onClick={() => setOrderForm((p) => ({ ...p, lab_id: betterLab.id }))}
                          className="shrink-0 font-bold underline"
                        >
                          تغییر به {betterLab.name}
                        </button>
                      )}
                    </div>
                  )
                })()}
                {/* MOD-FIX-012: the arch gets the full width. It used to share a
                    two-column row with the shade field, which left the whole
                    dental arch squeezed into half a phone screen — unusable
                    for the one thing this step exists to do. Shade and
                    material are short fields and pair naturally below it. */}
                <ToothArchSelect
                  value={orderForm.tooth_number}
                  onChange={(v) => setOrderForm((p) => ({ ...p, tooth_number: v }))}
                  allowPrimary={false}
                />
                {/* MOD-FEAT-026: an inlay's surfaces are the single most
                    important fact about it after the tooth itself, and the
                    lab order had no way to say them. */}
                <SurfaceSelect
                  value={orderForm.tooth_surface}
                  onChange={(v) => setOrderForm((p) => ({ ...p, tooth_surface: v }))}
                  hint="برای اینله و اونله و ونیر — در بقیه اختیاری"
                />
                <Select
                  label="جنس"
                  value={orderForm.material}
                  onChange={(v) => setOrderForm((p) => ({ ...p, material: v }))}
                  options={materials}
                />
                <VitaShadePicker
                  label="رنگ"
                  value={orderForm.shade}
                  onChange={(v) => setOrderForm((p) => ({ ...p, shade: v }))}
                />
              </>
            ),
          },
          {
            label: 'موعد و هزینه',
            // deadline being skippable meant an order could exist with
            // NO due date at all — and the entire 'lab running late'
            // alarm system (Reminders' escalating 3-day/1-day/day-of/
            // overdue tiers) explicitly requires deadline to be set to
            // generate any reminder whatsoever for that order. An order
            // with no deadline was invisibly exempt from ever alarming.
            validate: () => (!orderForm.deadline ? 'موعد تحویل الزامی است — بدون آن هشدار تأخیر ساخته نمی‌شود' : null),
            content: (
              <>
                <PersianDateInput
                  label="موعد تحویل *"
                  value={orderForm.deadline}
                  onChange={(v) =>
                    setOrderForm((p) => ({
                      ...p,
                      deadline: v,
                      // Pre-fill a chase reminder two days ahead, but never
                      // overwrite one the operator already chose.
                      alarm_date: p.alarm_date || suggestAlarmDate(v, clinicLocalDate()) || '',
                    }))
                  }
                />
                <PersianDateInput
                  label="تاریخ یادآور (پیگیری از لابراتوار)"
                  value={orderForm.alarm_date}
                  onChange={(v) => setOrderForm((p) => ({ ...p, alarm_date: v }))}
                />

                {/* Physical location. All three or none — a partial
                    address still means opening every box on the shelf. */}
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="قفسه"
                    value={orderForm.shelf}
                    onChange={(v) => setOrderForm((p) => ({ ...p, shelf: v }))}
                  />
                  <Input
                    label="شماره قفسه"
                    value={orderForm.shelf_number}
                    onChange={(v) => setOrderForm((p) => ({ ...p, shelf_number: v }))}
                  />
                  <Input
                    label="فضای قفسه"
                    value={orderForm.shelf_space}
                    onChange={(v) => setOrderForm((p) => ({ ...p, shelf_space: v }))}
                  />
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderForm.work_done}
                      onChange={(e) =>
                        setOrderForm((p) => ({
                          ...p,
                          work_done: e.target.checked,
                          delivered: e.target.checked ? p.delivered : false,
                        }))
                      }
                    />
                    اتمام کار
                  </label>
                  {/* Delivery is disabled until the lab has finished:
                      a case cannot reach the patient before it exists. */}
                  <label
                    className={`flex items-center gap-2 text-sm ${orderForm.work_done ? 'cursor-pointer' : 'opacity-50'}`}
                  >
                    <input
                      type="checkbox"
                      disabled={!orderForm.work_done}
                      checked={orderForm.delivered}
                      onChange={(e) => setOrderForm((p) => ({ ...p, delivered: e.target.checked }))}
                    />
                    تحویل شده
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderForm.material_returned}
                      onChange={(e) => setOrderForm((p) => ({ ...p, material_returned: e.target.checked }))}
                    />
                    برگشت متریال
                  </label>
                </div>
                {!editingOrder && typicalTurnaroundDays[orderForm.work_type] && (
                  <p className="text-2xs text-slate-400 -mt-2">
                    پیشنهاد خودکار بر اساس زمان معمول «{workTypes.find((w) => w.value === orderForm.work_type)?.label}»
                    — قابل تغییر است
                  </p>
                )}
                <CurrencyInput
                  label="هزینه (تومان)"
                  value={orderForm.cost}
                  onChange={(v) => setOrderForm((p) => ({ ...p, cost: v }))}
                />
                <Select
                  label="وضعیت"
                  value={orderForm.status}
                  onChange={(v) => setOrderForm((p) => ({ ...p, status: v }))}
                  options={labOrderStatuses.map((s) => ({ value: s.value, label: s.label }))}
                />
              </>
            ),
          },
          {
            label: 'پیک و بارنامه',
            validate: () => {
              const res = validateDispatchInfo({
                dispatch_type: orderForm.dispatch_type,
                courier_phone: orderForm.courier_phone,
                tracking_code: orderForm.tracking_code,
              })
              return res.isValid ? null : res.errors[0]
            },
            content: (
              <>
                <Select
                  label="روش ارسال و تحویل"
                  value={orderForm.dispatch_type}
                  onChange={(v) => setOrderForm((p) => ({ ...p, dispatch_type: v as LabDispatchType }))}
                  options={DISPATCH_TYPE_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: `${opt.label} (${opt.description})`,
                  }))}
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <Input
                    label="نام پیک / متصدی حمل"
                    value={orderForm.courier_name}
                    onChange={(v) => setOrderForm((p) => ({ ...p, courier_name: v }))}
                    placeholder="مثلاً: علی رضایی یا تیپاکس"
                  />
                  <Input
                    label="تلفن تماس پیک"
                    value={orderForm.courier_phone}
                    onChange={(v) => setOrderForm((p) => ({ ...p, courier_phone: v }))}
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    dir="ltr"
                  />
                </div>
                <Input
                  label="کد رهگیری / شماره بارنامه"
                  value={orderForm.tracking_code}
                  onChange={(v) => setOrderForm((p) => ({ ...p, tracking_code: v }))}
                  placeholder="کد پیگیری مرسوله پستی، تیپاکس یا بارنامه"
                  dir="ltr"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <PersianDateInput
                    label="تاریخ خروج از مطب"
                    value={orderForm.dispatched_at}
                    onChange={(v) => setOrderForm((p) => ({ ...p, dispatched_at: v }))}
                  />
                  <PersianDateInput
                    label="تاریخ تخمینی بازگشت از پیک"
                    value={orderForm.expected_return_date}
                    onChange={(v) => setOrderForm((p) => ({ ...p, expected_return_date: v }))}
                  />
                </div>
              </>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <>
                <div className="grid grid-cols-2 gap-2 mb-1">
                  <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3">
                    <p className="text-2xs text-slate-400 mb-0.5">بیمار</p>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">
                      {selectedPatient ? `${selectedPatient.first_name} ${selectedPatient.last_name}` : '-'}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3">
                    <p className="text-2xs text-slate-400 mb-0.5">لابراتوار</p>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">
                      {selectedLab?.name || '-'}
                    </p>
                  </div>
                </div>
                <Textarea
                  label="یادداشت"
                  value={orderForm.notes}
                  onChange={(v) => setOrderForm((p) => ({ ...p, notes: v }))}
                  placeholder="یادداشت‌های سفارش..."
                />
              </>
            ),
          },
        ]}
      />
    )
  }

  // ===========================================================================
  // Render: Lab Modal
  // ===========================================================================

  const renderLabModal = () => (
    <Wizard
      open={labModalOpen}
      onClose={() => setLabModalOpen(false)}
      title={editingLab ? 'ویرایش لابراتوار' : 'لابراتوار جدید'}
      step={labWizardStep}
      onStepChange={setLabWizardStep}
      onFinish={handleSaveLab}
      finishLabel={editingLab ? 'ذخیره تغییرات' : 'ثبت لابراتوار'}
      saving={savingLab}
      steps={[
        {
          label: 'مشخصات',
          validate: () => (!labForm.name.trim() ? 'نام لابراتوار الزامی است' : null),
          content: (
            <>
              <Input
                label="نام لابراتوار *"
                value={labForm.name}
                onChange={(v) => setLabForm((p) => ({ ...p, name: v }))}
                placeholder="نام لابراتوار"
              />
              <Input
                label="نوع"
                value={labForm.type}
                onChange={(v) => setLabForm((p) => ({ ...p, type: v }))}
                placeholder="مثال: دیجیتال، سنتی"
              />
              <Select
                label="تخصص لابراتوار"
                value={labForm.default_for}
                onChange={(v) => setLabForm((p) => ({ ...p, default_for: v }))}
                options={[
                  { value: '', label: 'مشخص نیست / هر دو' },
                  { value: 'fixed', label: 'پروتز ثابت (روکش، پل، ونیر...)' },
                  { value: 'removable', label: 'پروتز متحرک (دنچر، اووردنچر...)' },
                ]}
              />
              <Input
                label="مسئول"
                value={labForm.contact_person}
                onChange={(v) => setLabForm((p) => ({ ...p, contact_person: v }))}
                placeholder="نام مسئول"
              />
            </>
          ),
        },
        {
          label: 'تماس',
          content: (
            <>
              <Input
                label="تلفن"
                value={labForm.phone}
                onChange={(v) => setLabForm((p) => ({ ...p, phone: v }))}
                placeholder="شماره تلفن"
                dir="ltr"
              />
              <Input
                label="ایمیل"
                type="email"
                value={labForm.email}
                onChange={(v) => setLabForm((p) => ({ ...p, email: v }))}
                placeholder="email@example.com"
                dir="ltr"
              />
              <Textarea
                label="آدرس"
                value={labForm.address}
                onChange={(v) => setLabForm((p) => ({ ...p, address: v }))}
                rows={2}
              />
            </>
          ),
        },
        {
          label: 'یادداشت',
          content: (
            <Textarea label="یادداشت" value={labForm.notes} onChange={(v) => setLabForm((p) => ({ ...p, notes: v }))} />
          ),
        },
      ]}
    />
  )

  // ===========================================================================
  // Render: Delete Confirm
  // ===========================================================================

  // ===========================================================================
  // Main Render
  // ===========================================================================

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4" {...ptr.handlers}>
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* ── Bolt Dental Care Lab Header Card (Screenshot 001448) ── */}
      <div
        data-testid="floot-lab-hero"
        className="glass-card relative overflow-hidden p-4 space-y-3"
      >
        <div data-testid="dentalcare-lab-hero" className="flex items-center justify-between gap-2 w-full">
          {/* Right (Start in RTL): Solid Pink FlaskConical Squircle + Title & Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-pink-500 flex items-center justify-center text-white shadow-[0_6px_16px_rgba(236,72,153,0.34)] shrink-0">
              <FlaskConical size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] font-black tracking-tight text-slate-800 dark:text-white leading-tight">لابراتوار</h1>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                ارسال و دریافت کار لابراتوار
              </p>
            </div>
          </div>

          {/* Left (End in RTL): Signature Pink + Squircle & Formal Work Order */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDentifyLabModalOpen(true)}
              className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 hover:bg-white dark:bg-slate-800 text-pink-600 flex items-center justify-center transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
              data-testid="dentify-lab-modal-button"
              aria-label="سفارش رسمی پروتز"
              title="سفارش رسمی پروتز"
            >
              <Layers size={18} />
            </button>
            <button
              onClick={() => {
                h.confirm()
                openCreateOrderModal()
                setOrderModalOpen(true)
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-pink-500 hover:bg-pink-600 active:scale-95 text-white shadow-[0_6px_16px_rgba(236,72,153,0.34)] press-scale cursor-pointer flex items-center justify-center shrink-0 touch-manipulation"
              aria-label="ثبت جدید سفارش لابراتوار"
              title="سفارش لابراتوار جدید"
            >
              <Plus size={22} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* High-Contrast Pastel Status Strip */}
        <div data-testid="lab-quick-stats" className="grid grid-cols-4 gap-1.5 text-center">
          <div className="p-2 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700/60">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">کل سفارش</span>
            <span className="text-sm font-black text-slate-800 dark:text-white tabular-nums block mt-0.5">
              {toPersianDigits(stats.total)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/50">
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 block truncate">در ساخت</span>
            <span className="text-sm font-black text-amber-800 dark:text-amber-200 tabular-nums block mt-0.5">
              {toPersianDigits(stats.inProgress)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-pink-50/90 dark:bg-pink-950/40 border border-pink-200/60 dark:border-pink-800/50">
            <span className="text-[10px] font-bold text-pink-700 dark:text-pink-300 block truncate">آماده</span>
            <span className="text-sm font-black text-pink-800 dark:text-pink-200 tabular-nums block mt-0.5">
              {toPersianDigits(stats.readyCount)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50">
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block truncate">تحویل‌شده</span>
            <span className="text-sm font-black text-emerald-800 dark:text-emerald-200 tabular-nums block mt-0.5">
              {toPersianDigits(stats.deliveredCount)}
            </span>
          </div>
        </div>
      </div>

      {/* Unified Enterprise Chip Toolbar (Compact Vertical Dropdown + Colorful Non-Repeating Chip Rail) */}
      <div data-testid="floot-lab-pills">
        <EnterpriseChipToolbar
          paletteOffset={4}
          activeFilterCount={(searchQuery ? 1 : 0) + (filterLab ? 1 : 0) + (filterStatus ? 1 : 0)}
          chips={[
            { key: 'orders', label: 'همه سفارش‌ها', count: toPersianDigits(stats.total), color: 'indigo' },
            { key: 'sent', label: 'ارسال‌شده', count: toPersianDigits(stats.total), color: 'sky' },
            { key: 'in_progress', label: 'در حال ساخت', count: toPersianDigits(stats.inProgress), color: 'amber' },
            { key: 'ready', label: 'آماده تحویل', count: toPersianDigits(stats.readyCount), color: 'emerald' },
            { key: 'delivered', label: 'تحویل بیمار', count: toPersianDigits(stats.deliveredCount), color: 'violet' },
            { key: 'labs', label: 'لابراتوارها', count: toPersianDigits(labs.length), color: 'rose' },
          ]}
          activeKey={view === 'labs' ? 'labs' : quickFilter === 'all' ? 'orders' : quickFilter}
          onSelect={(key) => {
            h.select()
            if (key === 'labs') {
              setView('labs')
            } else {
              setView('orders')
              setQuickFilter(key === 'orders' || key === 'sent' ? 'all' : (key as any))
            }
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="جستجوی سفارش، بیمار، نوع کار یا لابراتوار..."
          searchAriaLabel="جستجوی لابراتوار"
          showSearch={showMobileSearch}
          onToggleSearch={() => {
            h.tap()
            setShowMobileSearch((v) => !v)
          }}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
        />
      </div>

      {/* Floot Section Subheader (True RTL: Title on Right, Active Badge on Left) */}
      <div className="flex items-center justify-between gap-3 pt-1 px-0.5" data-testid="floot-lab-section-header">
        <div className="text-right">
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
            {view === 'labs' ? 'همکاران لابراتوار' : 'سفارش‌های لابراتوار'}
          </h2>
          <p className="text-2xs sm:text-xs font-bold text-slate-500 dark:text-slate-400">
            {toPersianDigits(view === 'labs' ? labs.length : labOrders.length)} رکورد ثبت‌شده
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="lab-quick-add"
            onClick={() => {
              h.confirm()
              if (view === 'labs') {
                openCreateLab()
              } else {
                openCreateOrderModal()
                setOrderModalOpen(true)
              }
            }}
            className="sr-only"
            aria-label="افزودن"
          >
            + افزودن
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-cyan-100 text-cyan-950 border border-cyan-200/90 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-cyan-600 animate-pulse" />
            جریان فعال لابراتوار
          </span>
        </div>
      </div>

      {/* Stats on desktop */}
      <div className="hidden sm:block">
        {renderStats()}
      </div>
      {renderReadyForDelivery()}
      {view === 'orders' && renderOrdersView()}
      {view === 'labs' && renderLabsView()}

      {/* Modals */}
      {renderOrderModal()}
      {renderLabModal()}
      {ConfirmActionModal}

      {/* Floot Nested Opening Detail Drawer for Lab Orders */}
      <LabOrderNestedDetailDrawer
        open={!!selectedLabOrder}
        onClose={() => setSelectedLabOrder(null)}
        order={selectedLabOrder}
        patientName={selectedLabOrder ? getPatientName(selectedLabOrder.patient_id) : undefined}
        labName={selectedLabOrder ? getLabName(selectedLabOrder.lab_id) : undefined}
        onStatusChange={(newStatus) => {
          if (selectedLabOrder) {
            quickStatusChange(selectedLabOrder, newStatus)
          }
        }}
        onUpdateShade={(newShade) => {
          if (selectedLabOrder) {
            updateLabOrder(selectedLabOrder.id, { shade: newShade } as any)
              .then(() => loadData())
              .catch(() => {})
          }
        }}
      />

      {/* Dentify Pro Official Laboratory Prosthetics Work Order Modal */}
      <DentifyProLabWorkOrderModal
        open={dentifyLabModalOpen}
        onClose={() => {
          setDentifyLabModalOpen(false)
          loadData()
        }}
      />

      {/* Unified Payment Modal (لابراتوار) */}
      <DentifyProPaymentModal
        open={Boolean(labPaymentTarget)}
        onClose={() => setLabPaymentTarget(null)}
        patientId={labPaymentTarget?.patient_id}
        patientName={labPaymentTarget ? getPatientName(labPaymentTarget.patient_id) : 'بیمار انتخاب‌نشده'}
        patientFileCode={
          labPaymentTarget
            ? patients.find((p) => p.id === labPaymentTarget.patient_id)?.file_number || '—'
            : '—'
        }
        payments={payments}
        doctors={doctors}
        treatments={treatments}
        implantCases={implantCases}
        labOrders={labOrders}
        initialValues={
          labPaymentTarget
            ? {
                amount: labPaymentTarget.cost && labPaymentTarget.cost > 0 ? labPaymentTarget.cost : undefined,
                doctorId: labPaymentTarget.doctor_id || '',
                toothNumber: labPaymentTarget.tooth_number || '',
                labOrderId: labPaymentTarget.id,
                description: `بابت لابراتوار: ${labPaymentTarget.work_type || 'سفارش'}`,
              }
            : undefined
        }
        sourceLabel="لابراتوار"
        onSuccess={async (payload) => {
          const targetPatientId = payload.patientId || labPaymentTarget?.patient_id
          if (!targetPatientId) return
          const created = await createPayment({
            patient_id: targetPatientId,
            encounter_id: payload.encounterId || null,
            implant_case_id: payload.implantCaseId || null,
            treatment_id: payload.treatmentId || null,
            doctor_id: payload.doctorId || null,
            amount: payload.amount,
            payment_method: payload.dbMethod,
            status: payload.status || 'completed',
            payment_date: payload.paymentDate || clinicLocalDate(),
            reference: payload.referenceNumber?.trim() || null,
            notes: buildCanonicalPaymentNotes(payload.description, payload.toothNumber),
            created_by: null,
          })
          await recordAuditLog({
            table_name: 'payments',
            operation: 'insert',
            record_id: created.id,
            summary: `ثبت پرداخت یکپارچه ${formatCurrency(payload.amount)} ت (دندان ${formatToothForPaymentDisplay(payload.toothNumber)}) از لابراتوار`,
          })
          setLabPaymentTarget(null)
          await loadData()
        }}
      />
    </div>
  )
}
