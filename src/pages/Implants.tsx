import { clinicLocalDate } from '../lib/clinicDate'
// Implants.tsx - Persian RTL Dental Clinic Implant Cases Management
import React from 'react'
import { ListPagination, useListPagination } from '../components/ListPagination'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'
import { GlyphImplants } from '../components/ModuleGlyphs'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useDataRefresh } from '../lib/realtimeSync'
import { useViewMode } from '../hooks/useViewMode'
import { ImplantCostItemsEditor, type EditableCostItem } from '../components/ImplantCostItemsEditor'
import {
  suggestOpgDate,
  caseTotal,
  costKindMeta,
  describeItem,
  lineTotal,
  deriveLabOrderFromImplant,
} from '../lib/implantCosting'
import { clinicMilestones, nextClinicAction } from '../lib/labClinicMilestones'
import { PatientDebtBar } from '../components/PatientDebtBar'
import { colorTokens } from '../lib/colorTokens'
import {
  implantMilestones,
  nextImplantAction,
  implantDeadline,
  IMPLANT_MILESTONE_COLORS,
  healingEndDate,
  implantPhase,
} from '../lib/implantMilestones'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { toothLabel } from '../lib/toothLabel'
import { PalmerToothBadge } from '../components/ui/PalmerToothBadge'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice } from '../lib/permissions'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Smile,
  Plus,
  Search,
  Edit2,
  Eye,
  Package,
  Calendar,
  DollarSign,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Activity,
  Layers,
  CalendarClock,
  ScanLine,
  Archive,
  Ban,
  ChevronLeft,
  MessageSquare,
  Award,
  LayoutGrid,
  List,
  Phone,
  Anchor,
} from 'lucide-react'
import { downloadICSReminder } from '../lib/icsReminder'
import { printImplantPassport } from '../lib/implantPassport'
import { ImplantNestedDossierDrawer } from '../components/ImplantNestedDossierDrawer'
import { DentifyProImplantProtocolModal } from '../components/DentifyProImplantProtocolModal'
import { DentifyProPaymentModal } from '../components/DentifyProPaymentModal'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import {
  fetchImplantCases,
  createImplantCase,
  updateImplantCase,
  createImplantComponent,
  deactivateImplantComponent,
  fetchPatients,
  fetchDoctors,
  createExpense,
  fetchInventoryItems,
  fetchImplantCostItems,
  createImplantCostItem,
  updateImplantCostItem,
  fetchLabOrders,
  fetchPayments,
  fetchTreatments,
  fetchCheques,
} from '../lib/api'
import { calcAllPatientBalances } from '../lib/finance'
import { validateImplantCase, caseFinancials } from '../lib/implants'
import { buildDoctorShareConfigFromRecord } from '../lib/doctorShare'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { CLINIC_ID } from '../lib/supabase'
import {
  toJalaliDisplay,
  toJalaliStringPretty,
  formatCurrency,
  formatNumber,
  toPersianDigits,
} from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import {
  ImplantCaseWithRelations,
  ImplantComponent,
  Patient,
  Doctor,
  ImplantCostItem,
  LabOrder,
  Cheque,
  Payment,
  Treatment,
  ImplantCaseInput,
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
import { PersianDateInput } from '../components/PersianDateInput'
// MOD-FEAT-024: the same arch the chart draws, instead of a separate row of numbers.
import { ToothArchSelect } from '../components/ToothArchSelect'
import { readChartHandoff } from '../lib/chartHandoff'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { CurrencyInput } from '../components/CurrencyInput'
import { AllOnFourBiomechanicsModal } from '../components/AllOnFourBiomechanicsModal'

// ============================================================================
// Constants
// ============================================================================

// 7-stage workflow: planned -> surgery_done -> healing -> impression -> crown_delivery -> completed (+ failed)
const implantStages: { value: string; label: string; color: string; icon: string }[] = [
  { value: 'planned', label: 'برنامه‌ریزی شده', color: 'slate', icon: '📋' },
  { value: 'surgery_done', label: 'جراحی انجام شد', color: 'primary', icon: '🔪' },
  { value: 'lab', label: 'در لابراتوار', color: 'accent', icon: '🧪' },
  { value: 'healing', label: 'در حال بهبود', color: 'warning', icon: '⏳' },
  { value: 'impression', label: 'قالب‌گیری', color: 'accent', icon: '🦷' },
  { value: 'crown_delivery', label: 'تحویل روکش', color: 'secondary', icon: '👑' },
  { value: 'completed', label: 'تکمیل شده', color: 'success', icon: '✅' },
  { value: 'failed', label: 'ناموفق', color: 'error', icon: '❌' },
]

const implantBrands = [
  {
    value: 'straumann',
    label: 'استراومن (Straumann)',
    models: ['BLT', 'BLX', 'TLX', 'ITI', 'SLActive', 'SLActive HB'],
  },
  {
    value: 'nobel_biocare',
    label: 'نوبل بیوکر (Nobel Biocare)',
    models: ['Replace', 'NobelActive', 'Branemark', 'NobelReplace Tapered', 'Speedy Groovy'],
  },
  {
    value: 'osstem',
    label: 'اسستم (Osstem)',
    models: ['GS-II', 'GS-III', 'SS-II', 'MS-II', 'TS-II', 'TS-III', 'SA', 'CA'],
  },
  { value: 'dentium', label: 'دنتیوم (Dentium)', models: ['SuperLine', 'SimpleLine', 'Implantium', 'Nuvia', 'Dio'] },
  {
    value: 'mega_gen',
    label: 'مگا جن (MegaGen)',
    models: ['AnyRidge', 'AnyOne', 'XPEED', 'Rescue', 'MegaGen ER', 'MegaGen Bio-Tem'],
  },
  { value: 'neobiotech', label: 'نئوبایوتک (NeoBiotech)', models: ['NB', 'Spline', 'IS-II Active', 'IS-III Active'] },
  {
    value: 'biohorizons',
    label: 'بیوهورایزن (BioHorizons)',
    models: ['Tapered Internal', 'Tapered External', 'Laser-Lok', 'MiniLok'],
  },
  { value: 'zimmer', label: 'زیمر (Zimmer)', models: ['Tapered Screw-Vent', 'SVT', 'AdVent', 'SwissPlus'] },
  { value: 'muller', label: 'مولر (Müller)', models: ['Müller Standard', 'Müller Premium', 'Müller Bio-Tem'] },
  { value: 'bio_teen', label: 'بایو-تین (BioTeen)', models: ['BT-Active', 'BT-Classic', 'BT-Bio-Tem'] },
  { value: 'dio', label: 'دیو (DIO)', models: ['DIO SM', 'DIO UF', 'DIO Navi', 'DIO Implant'] },
  { value: 'hiossen', label: 'هیوسن (Hiossen)', models: ['OneStop', 'SureTek', 'PlusTek', 'Sequence'] },
  { value: 'dentis', label: 'دنتیس (Dentis)', models: ['Dentis OneQ', 'Dentis Q-Implant', 'Dentis S-Line'] },
  { value: 'kavo', label: 'کاوو (KaVo)', models: ['KaVo Imp', 'KaVo AB'] },
  { value: 'thermax', label: 'ترمکس (Thermax)', models: ['Thermax Bio', 'Thermax Standard'] },
  { value: 'sic', label: 'اس‌آی‌سی (SIC Invent)', models: ['SIC max', 'SIC ace', 'SIC vantage'] },
  { value: 'other', label: 'سایر (وارد کردن دستی نام)', models: [] },
]

const componentTypes: { value: string; label: string }[] = [
  { value: 'fixture', label: 'فیکسچر (Fixture)' },
  { value: 'healing_abutment', label: 'هیلینگ آباتمنت (Healing Abutment)' },
  { value: 'impression_post', label: 'پست قالب‌گیری (Impression Post)' },
  { value: 'abutment', label: 'آباتمنت (Abutment)' },
  { value: 'crown', label: 'روکش (Crown)' },
  { value: 'screw', label: 'پیچ (Screw)' },
  { value: 'other', label: 'سایر' },
]

const successStatuses: { value: string; label: string; color: string }[] = [
  { value: 'pending', label: 'در حال پیگیری', color: 'slate' },
  { value: 'in_progress', label: 'در حال بهبود', color: 'info' },
  { value: 'success', label: 'موفق', color: 'success' },
  { value: 'failed', label: 'ناموفق', color: 'error' },
]

function getStageMeta(stage: string | null) {
  return implantStages.find((s) => s.value === stage) || implantStages[0]
}

function getSuccessMeta(status: string | null) {
  return successStatuses.find((s) => s.value === status) || successStatuses[0]
}

function getBrandLabel(brand: string | null) {
  return implantBrands.find((b) => b.value === brand)?.label || brand || '-'
}

function getBrandModels(brand: string | null): string[] {
  return implantBrands.find((b) => b.value === brand)?.models || []
}

function getComponentTypeLabel(type: string | null) {
  return componentTypes.find((c) => c.value === type)?.label || type || '-'
}

// ============================================================================
// Main Component
// ============================================================================

export default function Implants() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const navigate = useNavigate()
  const location = useLocation()
  const returnPatientRef = useRef<string | null>(null)

  const [cases, setCases] = useState<ImplantCaseWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [inventoryItems, setInventoryItems] = useState<any[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Modes ('grid' vs 'table') standardized with Patients.tsx
  const [viewMode, setViewMode] = useViewMode<'grid' | 'table'>('minadent-implants-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Quick filter status pills rail
  const [quickFilter, setQuickFilter] = useState<
    'all' | 'surgery' | 'healing' | 'lab' | 'crown' | 'completed' | 'failed'
  >('all')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [filterStage, setFilterStage] = useState('')
  const [filterBrand, setFilterBrand] = useState('')
  const [filterSuccess, setFilterSuccess] = useState('')

  // Case modal
  const [caseModalOpen, setCaseModalOpen] = useState(false)
  const [caseWizardStep, setCaseWizardStep] = useState(0)
  const [allOnFourModalOpen, setAllOnFourModalOpen] = useState(false)
  const [dentifyImplantModalOpen, setDentifyImplantModalOpen] = useState(false)
  const [editingCase, setEditingCase] = useState<ImplantCaseWithRelations | null>(null)
  const [selectedDossierCase, setSelectedDossierCase] = useState<ImplantCaseWithRelations | null>(null)
  const [saving, setSaving] = useState(false)

  // Component modal
  const [componentModalOpen, setComponentModalOpen] = useState(false)
  const [componentScannerOpen, setComponentScannerOpen] = useState(false)
  const [fixtureScannerOpen, setFixtureScannerOpen] = useState(false)
  const [componentWizardStep, setComponentWizardStep] = useState(0)
  const [componentCaseId, setComponentCaseId] = useState<string | null>(null)
  const [savingComponent, setSavingComponent] = useState(false)
  const [implantPaymentTarget, setImplantPaymentTarget] = useState<{
    caseItem: ImplantCaseWithRelations
    remaining: number
  } | null>(null)

  // Case form state
  const [costItems, setCostItems] = useState<EditableCostItem[]>([])
  const [allCostItems, setAllCostItems] = useState<ImplantCostItem[]>([])
  const patientBalancesMap = useMemo(() => {
    const balances = calcAllPatientBalances(payments, treatments, cases, allCostItems).byPatient
    return new Map(
      patients.map((patient) => [patient.id, balances.get(patient.id) || { totalCost: 0, paid: 0, balance: 0 }])
    )
  }, [patients, treatments, payments, cases, allCostItems])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const { profile } = useAuth()
  const canManagerEdit = canEditFinancialPrice(profile?.role)
  const labNav = useNavigate()
  const [caseForm, setCaseForm] = useState({
    patient_id: '',
    doctor_id: '',
    tooth_number: '',
    brand: '',
    custom_brand: '',
    model: '',
    diameter: '',
    length: '',
    surgery_date: '',
    healing_months: '',
    opg_reminder_date: '',
    total_cost: '',
    paid_amount: '',
    warranty_years: '',
    torque_ncm: '',
    isq_value: '',
    lot_number: '',
    serial_number: '',
    bone_density: '',
    abutment_type: '',
    crown_material: '',
    notes: '',
    surgery_fee_mode: 'formula' as 'formula' | 'negotiated',
    surgery_fee_amount: '',
    prosthesis_doctor_id: '',
    prosthesis_fee_amount: '',
  })

  // Component form state
  const [componentForm, setComponentForm] = useState({
    component_type: 'fixture',
    brand: '',
    model: '',
    serial_number: '',
    cost: '',
    placed_date: '',
    notes: '',
    include_in_doctor_share: true,
    // Optional link to a tracked inventory item — placing it decrements
    // that item's stock by 1 automatically.
    inventory_item_id: '',
  })

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [cs, pats, docs, invItems, lines, orders, pmts, trts, chqs] = await Promise.all([
        fetchImplantCases(),
        fetchPatients(),
        fetchDoctors(),
        fetchInventoryItems(),
        // MOD-FEAT-040: priced lines, so the card's total includes them.
        fetchImplantCostItems(),
        // MOD-FEAT-041: linked lab orders, so the card can say where the crown is.
        fetchLabOrders(),
        fetchPayments(),
        fetchTreatments(),
        fetchCheques(),
      ])
      setAllCostItems(lines)
      setLabOrders(orders)
      // Archived (is_active === false) cases are intentionally kept out of
      // this page's list — they're fully preserved and only reachable
      // from Archive, exactly like archived patients/staff.
      setCases(cs.filter((c) => c.is_active !== false))
      setPatients(pats)
      setDoctors(docs)
      setInventoryItems(invItems.filter((i: any) => i.quantity > 0))
      setPayments(pmts)
      setTreatments(trts)
      setCheques(chqs)
    } catch (err) {
      console.error('Error loading implant cases:', err)
      showToast('error', 'خطا در بارگذاری موارد ایمپلنت')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(
    ['implant_cases', 'patients', 'doctors', 'inventory_items', 'lab_orders', 'payments', 'treatments', 'cheques'],
    () => loadData(true)
  )

  // Arrived here from a treatment session that included an implant
  // procedure — 'ارسال به ایمپلنت' carries the patient and doctor
  // straight into a new case instead of leaving staff to re-find the
  // patient and start from a blank form.
  useEffect(() => {
    // MOD-FEAT-022: also accepts a tooth handed over from the dental
    // chart, so the tooth the dentist just tapped is not asked for again
    // in this module's own Palmer picker.
    const handoff = readChartHandoff(location.state)
    const state = location.state as { quickStartPatientId?: string; quickStartDoctorId?: string } | null
    if (!state?.quickStartPatientId) return
    returnPatientRef.current = state.quickStartPatientId
    setEditingCase(null)
    setCaseWizardStep(0)
    setCaseForm({
      patient_id: state.quickStartPatientId,
      doctor_id: state.quickStartDoctorId || '',
      tooth_number: handoff?.toothNumber || '',
      brand: '',
      custom_brand: '',
      model: '',
      diameter: '',
      length: '',
      surgery_date: '',
      healing_months: '',
      opg_reminder_date: '',
      total_cost: '',
      paid_amount: '',
      warranty_years: '',
      notes: '',
      torque_ncm: '',
      isq_value: '',
      lot_number: '',
      serial_number: '',
      bone_density: '',
      abutment_type: '',
      crown_material: '',
      surgery_fee_mode: 'formula',
      surgery_fee_amount: '',
      prosthesis_doctor_id: '',
      prosthesis_fee_amount: '',
    })
    setCaseModalOpen(true)
    window.history.replaceState({}, '')
  }, [location.state])

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  const quickCounts = useMemo(() => {
    const today = clinicLocalDate()
    let surgery = 0,
      healing = 0,
      lab = 0,
      crown = 0,
      completed = 0,
      failed = 0
    for (const c of cases) {
      if (c.success_status === 'failed') failed++
      const ph = implantPhase(c as never, today)
      if (ph === 'planned' || ph === 'surgery_done') surgery++
      else if (ph === 'healing') healing++
      else if (ph === 'lab') lab++
      else if (ph === 'impression' || ph === 'crown_delivery') crown++
      else if (ph === 'completed') completed++
    }
    return { all: cases.length, surgery, healing, lab, crown, completed, failed }
  }, [cases])

  const filteredCases = useMemo(() => {
    const today = clinicLocalDate()
    return cases.filter((c) => {
      if (searchQuery) {
        const name = c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : ''
        const tooth = c.tooth_number || ''
        const fileNo = c.patient?.file_number || ''
        const brand = c.brand || ''
        const model = c.model || ''
        const q = searchQuery.toLowerCase().trim()
        if (
          !name.toLowerCase().includes(q) &&
          !tooth.toLowerCase().includes(q) &&
          !fileNo.toLowerCase().includes(q) &&
          !brand.toLowerCase().includes(q) &&
          !model.toLowerCase().includes(q)
        )
          return false
      }
      if (quickFilter !== 'all') {
        const phase = implantPhase(c as never, today)
        if (quickFilter === 'surgery' && phase !== 'planned' && phase !== 'surgery_done') return false
        if (quickFilter === 'healing' && phase !== 'healing') return false
        if (quickFilter === 'lab' && phase !== 'lab') return false
        if (quickFilter === 'crown' && phase !== 'impression' && phase !== 'crown_delivery') return false
        if (quickFilter === 'completed' && phase !== 'completed') return false
        if (quickFilter === 'failed' && c.success_status !== 'failed') return false
      }
      if (filterStage && implantPhase(c as never, today) !== filterStage) return false
      if (filterBrand && c.brand !== filterBrand) return false
      if (filterSuccess && c.success_status !== filterSuccess) return false
      return true
    })
  }, [cases, searchQuery, quickFilter, filterStage, filterBrand, filterSuccess])

  const casePagination = useListPagination(filteredCases)

  const stats = useMemo(() => {
    const total = cases.length
    // MOD-FIX-023: from what happened, not from the manually-bumped column.
    const today = clinicLocalDate()
    const phases = cases.map((c) => implantPhase(c as never, today))
    const inSurgery = phases.filter((p) => p === 'surgery_done').length
    const healing = phases.filter((p) => p === 'healing').length
    const completed = phases.filter((p) => p === 'completed').length
    const successful = cases.filter((c) => c.success_status === 'success').length
    const successRate = total > 0 ? (successful / total) * 100 : 0
    const totalValue = cases.reduce((sum, c) => sum + (c.total_cost || 0), 0)
    return { total, inSurgery, healing, completed, successRate, totalValue }
  }, [cases])

  // ===========================================================================
  // Helpers
  // ===========================================================================

  const patientName = (c: ImplantCaseWithRelations) => {
    return c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : 'نامشخص'
  }

  const doctorName = (c: ImplantCaseWithRelations) => {
    if (!c.doctor) return '-'
    return c.doctor.name || c.doctor.specialty || 'پزشک'
  }

  const doctorOptions = useMemo(() => {
    return doctors.map((d) => ({ value: d.id, label: d.name || d.specialty || 'پزشک' }))
  }, [doctors])

  // ===========================================================================
  // Case Modal Handlers
  // ===========================================================================

  const openCreateCaseModal = () => {
    h.tap()
    setEditingCase(null)
    setCostItems([])
    setCaseWizardStep(0)
    setCaseForm({
      patient_id: '',
      doctor_id: '',
      tooth_number: '',
      brand: '',
      custom_brand: '',
      model: '',
      diameter: '',
      length: '',
      surgery_date: '',
      healing_months: '',
      opg_reminder_date: '',
      total_cost: '',
      paid_amount: '',
      warranty_years: '',
      notes: '',
      torque_ncm: '',
      isq_value: '',
      lot_number: '',
      serial_number: '',
      bone_density: '',
      abutment_type: '',
      crown_material: '',
      surgery_fee_mode: 'formula',
      surgery_fee_amount: '',
      prosthesis_doctor_id: '',
      prosthesis_fee_amount: '',
    })
    setCaseModalOpen(true)
  }

  /**
   * MOD-FEAT-040: writes the editor's lines. New lines are created,
   * existing ones updated, removed ones deactivated — never deleted.
   */
  const persistCostItems = async (caseId: string) => {
    for (const item of costItems) {
      const base = {
        kind: item.kind,
        label: item.label,
        variant: item.variant ?? null,
        quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
        unit_price: Math.max(0, Number(item.unit_price) || 0),
        doctor_id: item.doctor_id || null,
        is_active: item.is_active !== false,
      }
      if (item.id) {
        await updateImplantCostItem(item.id, base)
      } else if (base.is_active) {
        await createImplantCostItem({ ...base, clinic_id: '', implant_case_id: caseId, notes: null })
      }
    }
  }

  /**
   * MOD-FEAT-041: hands the case to the lab page with the order derived
   * from its priced lines. The lab is the one thing the case cannot know,
   * so the person still picks that; everything else arrives filled.
   */
  /**
   * MOD-FIX-022: one handler per step, each writing the fact it stands
   * for — the same shape as the lab chain. Booking steps hand over to
   * the appointment module rather than inventing a time.
   */
  const advanceImplantStep = async (c: ImplantCaseWithRelations, step: string) => {
    h.tap()
    const today = clinicLocalDate()
    try {
      if (step === 'surgery_booked' || step === 'impression') {
        labNav('/appointments', {
          state: {
            quickStartPatientId: c.patient_id,
            quickStartDoctorId: step === 'impression' ? c.prosthesis_doctor_id || c.doctor_id : c.doctor_id,
            implantCaseId: c.id,
            implantStep: step,
          },
        })
        return
      }
      if (step === 'healing') {
        openEditCaseModal(c)
        return
      }
      if (step === 'opg') {
        confirmAction({
          type: 'status',
          title: 'تایید ثبت عکس OPG کنترل',
          warning: 'پس از تایید نهایی، مرحله رادیوگرافی کنترل OPG به عنوان انجام‌شده در خط روند ایمپلنت ثبت می‌شود.',
          fields: [
            { label: 'بیمار', value: patientName(c), highlight: true },
            { label: 'دندان', value: c.tooth_number ? toothLabel(c.tooth_number) : '—' },
            { label: 'مرحله جدید', value: 'ثبت عکس OPG کنترل', highlight: true },
          ],
          confirmLabel: 'تایید ثبت OPG',
          onConfirm: async () => {
            await updateImplantCase(c.id, { opg_reminder_date: today } as never)
            chimes.playSuccess()
            showToast('success', 'عکس OPG ثبت شد')
            await loadData()
          },
        })
        return
      } else if (step === 'lab') {
        sendToLab(c)
        return
      } else if (step === 'delivered') {
        confirmAction({
          type: 'status',
          title: 'تایید نهایی تحویل روکش',
          warning: 'آیا مطمئن هستید روکش نهایی به بیمار تحویل داده شده است؟ با تایید این مرحله، خط روند پروتز تکمیل می‌شود.',
          fields: [
            { label: 'بیمار', value: patientName(c), highlight: true },
            { label: 'دندان', value: c.tooth_number ? toothLabel(c.tooth_number) : '—' },
            { label: 'برند ایمپلنت', value: `${getBrandLabel(c.brand)} ${c.model || ''}`.trim() },
            { label: 'مرحله نهایی', value: 'تحویل قطعی روکش به بیمار', highlight: true },
          ],
          confirmLabel: 'تایید تحویل روکش',
          onConfirm: async () => {
            await updateImplantCase(c.id, { crown_delivery_date: today } as never)
            chimes.playSuccess()
            showToast('success', 'تحویل روکش ثبت شد')
            await loadData()
          },
        })
        return
      }
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ثبت این گام')
    }
  }

  const sendToLab = (c: ImplantCaseWithRelations) => {
    h.tap()
    const lines = allCostItems.filter((i) => i.implant_case_id === c.id)
    const order = deriveLabOrderFromImplant(c as never, lines)
    labNav('/laboratory', { state: { fromImplantCaseId: c.id, order } })
  }

  const openEditCaseModal = (c: ImplantCaseWithRelations) => {
    h.tap()
    setEditingCase(c)
    // MOD-FEAT-040: the case's priced lines ride along with the form.
    fetchImplantCostItems(c.id)
      .then((rows) => setCostItems(rows.map((r) => ({ ...r, _key: r.id }))))
      .catch(() => setCostItems([]))
    // If the stored brand isn't one of the predefined values, it was
    // entered as free text via 'سایر' — re-select 'other' and restore
    // the actual name into custom_brand so editing shows it correctly
    // instead of silently falling back to a blank/unselected dropdown.
    const isKnownBrand = implantBrands.some((b) => b.value === c.brand)
    setCaseForm({
      patient_id: c.patient_id,
      doctor_id: c.doctor_id || '',
      tooth_number: c.tooth_number || '',
      brand: isKnownBrand ? c.brand || '' : c.brand ? 'other' : '',
      custom_brand: isKnownBrand ? '' : c.brand || '',
      model: c.model || '',
      diameter: c.diameter || '',
      length: c.length || '',
      surgery_date: c.surgery_date || '',
      healing_months: c.healing_months != null ? String(c.healing_months) : '',
      opg_reminder_date: c.opg_reminder_date || '',
      total_cost: c.total_cost != null ? String(c.total_cost) : '',
      paid_amount: c.paid_amount != null ? String(c.paid_amount) : '',
      warranty_years: c.warranty_years != null ? String(c.warranty_years) : '',
      torque_ncm: c.torque_ncm != null ? String(c.torque_ncm) : '',
      isq_value: c.isq_value != null ? String(c.isq_value) : '',
      lot_number: c.lot_number || '',
      serial_number: c.serial_number || '',
      bone_density: c.bone_density || '',
      abutment_type: c.abutment_type || '',
      crown_material: c.crown_material || '',
      notes: c.notes || '',
      surgery_fee_mode: (c.surgery_fee_mode as 'formula' | 'negotiated') || 'formula',
      surgery_fee_amount: c.surgery_fee_amount != null ? String(c.surgery_fee_amount) : '',
      prosthesis_doctor_id: c.prosthesis_doctor_id || '',
      prosthesis_fee_amount: c.prosthesis_fee_amount != null ? String(c.prosthesis_fee_amount) : '',
    })
    setCaseWizardStep(0)
    setCaseModalOpen(true)
  }

  // Records the surgeon's calculated/negotiated share as a real clinic
  // expense (same pattern as the doctor commission settlement in
  // Staff.tsx) and marks the case as settled so the button doesn't
  // stay actionable forever.
  // A mistyped component cost directly skews the surgery-share formula
  // (deducted before the /2 split), so being able to fix/remove a
  // wrong entry matters here more than in most lists.
  const handleDeleteComponent = (comp: ImplantComponent) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن کامپوننت',
      warning: 'اگر این هزینه در محاسبه‌ی سهم جراح لحاظ می‌شد، بعد از حذف دوباره محاسبه می‌شود',
      fields: [
        { label: 'نوع', value: getComponentTypeLabel(comp.component_type), highlight: true },
        { label: 'هزینه', value: comp.cost != null ? `${formatCurrency(comp.cost)} ت` : '-' },
      ],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        try {
          await deactivateImplantComponent(comp.id)
          chimes.playPop()
          showToast('success', 'کامپوننت غیرفعال شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در غیرفعال‌سازی')
        }
      },
    })
  }

  const handleSettleSurgery = (c: ImplantCaseWithRelations) => {
    h.tap()
    const surgDoc = doctors.find((d) => d.id === c.doctor_id)
    const surgConfig = surgDoc ? buildDoctorShareConfigFromRecord(surgDoc) : undefined
    const linkedLab = c.lab_order_id ? labOrders.find((lo) => lo.id === c.lab_order_id) : undefined
    const linkedLabCost = linkedLab && linkedLab.status !== 'cancelled' ? Number(linkedLab.cost) || 0 : 0
    const caseItems = allCostItems.filter((ci) => ci.implant_case_id === c.id && ci.is_active !== false)
    const fin = caseFinancials(c, {
      commissionPercent: surgConfig?.commissionPercent,
      linkedLabCost,
      costItems: caseItems,
    })
    const amount = fin.surgeryShare
    const doctorName = c.doctor?.name || 'پزشک جراح'
    confirmAction({
      type: 'create',
      title: 'ثبت تسویه دستمزد جراحی',
      fields: [
        { label: 'بیمار', value: patientName(c), highlight: true },
        { label: 'جراح', value: `دکتر ${doctorName}` },
        { label: 'روش محاسبه', value: c.surgery_fee_mode === 'negotiated' ? 'توافقی' : 'فرمول خودکار' },
        { label: 'مبلغ', value: `${formatCurrency(amount)} ت`, highlight: true },
        { label: 'سهم پروتز', value: `${formatCurrency(fin.prosthesisShare)} ت` },
        { label: 'سهم کلینیک', value: `${formatCurrency(fin.clinicShare)} ت` },
        {
          label: 'مانده بیمار',
          value: `${formatCurrency(fin.remaining)} ت`,
          highlight: fin.remaining > 0,
        },
      ],
      confirmLabel: 'ثبت پرداخت',
      onConfirm: async () => {
        try {
          await createExpense({
            clinic_id: CLINIC_ID,
            category: 'سهم پزشک',
            doctor_id: c.doctor_id || null,
            amount,
            date: clinicLocalDate(),
            payment_method: 'cash',
            description: `دستمزد جراحی ایمپلنت — ${patientName(c)} — دکتر ${doctorName}`,
          })
          await updateImplantCase(c.id, { surgery_settled: true })
          chimes.playSuccess()
          showToast('success', 'تسویه ثبت شد و در هزینه‌های کلینیک لحاظ شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ثبت تسویه')
        }
      },
    })
  }

  const handleSettleProsthesis = (c: ImplantCaseWithRelations) => {
    h.tap()
    const amount = c.prosthesis_fee_amount || 0
    const doctorName = doctors.find((d) => d.id === c.prosthesis_doctor_id)?.name || 'پزشک پروتز'
    confirmAction({
      type: 'create',
      title: 'ثبت تسویه دستمزد پروتز',
      fields: [
        { label: 'بیمار', value: patientName(c), highlight: true },
        { label: 'پروتزکار', value: `دکتر ${doctorName}` },
        { label: 'مبلغ توافقی', value: `${formatCurrency(amount)} ت`, highlight: true },
      ],
      confirmLabel: 'ثبت پرداخت',
      onConfirm: async () => {
        try {
          await createExpense({
            clinic_id: CLINIC_ID,
            category: 'سهم پزشک',
            doctor_id: c.prosthesis_doctor_id || null,
            amount,
            date: clinicLocalDate(),
            payment_method: 'cash',
            description: `دستمزد پروتز ایمپلنت — ${patientName(c)} — دکتر ${doctorName}`,
          })
          await updateImplantCase(c.id, { prosthesis_settled: true })
          chimes.playSuccess()
          showToast('success', 'تسویه ثبت شد و در هزینه‌های کلینیک لحاظ شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ثبت تسویه')
        }
      },
    })
  }

  const handleSaveCase = () => {
    if (!caseForm.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!caseForm.tooth_number.trim()) {
      chimes.playWarning()
      showToast('error', 'شماره دندان الزامی است')
      return
    }
    const lockImplantFinancials = Boolean(editingCase && !canManagerEdit)
    const payload: ImplantCaseInput = {
      patient_id: caseForm.patient_id,
      doctor_id: lockImplantFinancials ? editingCase?.doctor_id ?? null : caseForm.doctor_id || null,
      tooth_number: caseForm.tooth_number,
      brand: caseForm.brand === 'other' ? caseForm.custom_brand.trim() || 'سایر' : caseForm.brand || null,
      model: caseForm.model || null,
      diameter: caseForm.diameter || null,
      length: caseForm.length || null,
      surgery_date: caseForm.surgery_date || null,
      // MOD-FEAT-039: the two links the chain could not compute without.
      healing_months: caseForm.healing_months ? Number(caseForm.healing_months) : null,
      opg_reminder_date: caseForm.opg_reminder_date || null,
      total_cost: lockImplantFinancials ? editingCase?.total_cost ?? null : caseForm.total_cost ? Number(caseForm.total_cost) : null,
      paid_amount: editingCase ? editingCase.paid_amount ?? null : caseForm.paid_amount ? Number(caseForm.paid_amount) : null,
      warranty_years: caseForm.warranty_years ? Number(caseForm.warranty_years) : null,
      torque_ncm: caseForm.torque_ncm ? Number(caseForm.torque_ncm) : null,
      isq_value: caseForm.isq_value ? Number(caseForm.isq_value) : null,
      lot_number: caseForm.lot_number.trim() || null,
      serial_number: caseForm.serial_number.trim() || null,
      bone_density: caseForm.bone_density || null,
      abutment_type: caseForm.abutment_type.trim() || null,
      crown_material: caseForm.crown_material.trim() || null,
      notes: caseForm.notes || null,
      surgery_fee_mode: lockImplantFinancials ? editingCase?.surgery_fee_mode || 'formula' : caseForm.surgery_fee_mode,
      surgery_fee_amount: lockImplantFinancials
        ? editingCase?.surgery_fee_amount ?? null
        : caseForm.surgery_fee_mode === 'negotiated' && caseForm.surgery_fee_amount
          ? Number(caseForm.surgery_fee_amount)
          : null,
      prosthesis_doctor_id: lockImplantFinancials
        ? editingCase?.prosthesis_doctor_id ?? null
        : caseForm.prosthesis_doctor_id || null,
      prosthesis_fee_amount: lockImplantFinancials
        ? editingCase?.prosthesis_fee_amount ?? null
        : caseForm.prosthesis_fee_amount
          ? Number(caseForm.prosthesis_fee_amount)
          : null,
      stage: editingCase?.stage || 'planned',
      success_status: editingCase?.success_status || 'pending',
      healing_abutment_date: editingCase?.healing_abutment_date || null,
      impression_date: editingCase?.impression_date || null,
      crown_delivery_date: editingCase?.crown_delivery_date || null,
      failure_reason: editingCase?.failure_reason || null,
    }

    // Blocks rather than warns. Negative money and out-of-order dates
    // were both accepted before, and those dates drive the warranty
    // window and the healing interval.
    const caseErrors = validateImplantCase(payload)
    if (caseErrors.length) {
      chimes.playWarning()
      showToast('error', caseErrors[0])
      return
    }

    const patient = patients.find((p) => p.id === caseForm.patient_id)
    confirmAction({
      type: editingCase ? 'edit' : 'create',
      title: editingCase ? 'ویرایش مورد ایمپلنت' : 'ایجاد مورد ایمپلنت',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'دندان', value: caseForm.tooth_number ? toothLabel(caseForm.tooth_number) : '-' },
        { label: 'برند', value: getBrandLabel(caseForm.brand) },
        { label: 'کل هزینه', value: caseForm.total_cost ? `${formatCurrency(Number(caseForm.total_cost))} ت` : '-' },
        {
          label: 'دستمزد جراح',
          value:
            caseForm.surgery_fee_mode === 'negotiated'
              ? `توافقی — ${caseForm.surgery_fee_amount ? formatCurrency(Number(caseForm.surgery_fee_amount)) : '0'} ت`
              : 'فرمول خودکار',
        },
      ],
      confirmLabel: editingCase ? 'ذخیره' : 'ایجاد',
      onConfirm: async () => {
        setSaving(true)
        try {
          let caseId: string
          if (editingCase) {
            await updateImplantCase(editingCase.id, payload)
            caseId = editingCase.id
          } else {
            const created = await createImplantCase(payload)
            caseId = created.id
          }
          // MOD-FEAT-040: lines save with the case, in the same action — the
          // doctor modal taught us what a second save button does.
          await persistCostItems(caseId)
          chimes.playSuccess()
          showToast('success', editingCase ? 'ویرایش شد' : 'ایجاد شد')
          setCaseModalOpen(false)
          await loadData()
          if (!editingCase && returnPatientRef.current && caseForm.patient_id === returnPatientRef.current) {
            const originId = returnPatientRef.current
            returnPatientRef.current = null
            navigate(`/patients/${originId}`, { state: { initialTab: 'implants' } })
          }
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  // ===========================================================================
  // Stage Advancement
  // ===========================================================================

  // ===========================================================================
  // Component Modal Handlers
  // ===========================================================================

  const openComponentModal = (caseId: string) => {
    setComponentCaseId(caseId)
    setComponentWizardStep(0)
    setComponentForm({
      component_type: 'fixture',
      brand: '',
      model: '',
      serial_number: '',
      cost: '',
      placed_date: '',
      notes: '',
      include_in_doctor_share: true,
      inventory_item_id: '',
    })
    setComponentModalOpen(true)
  }

  const handleSaveComponent = () => {
    if (!componentCaseId) return
    if (!componentForm.brand.trim() && !componentForm.model.trim()) {
      showToast('error', 'برند یا مدل الزامی است')
      return
    }
    confirmAction({
      type: 'create',
      title: 'افزودن کامپوننت',
      fields: [
        { label: 'نوع', value: getComponentTypeLabel(componentForm.component_type), highlight: true },
        { label: 'برند', value: componentForm.brand || '-' },
        { label: 'مدل', value: componentForm.model || '-' },
      ],
      confirmLabel: 'افزودن',
      onConfirm: async () => {
        setSavingComponent(true)
        try {
          await createImplantComponent({
            implant_case_id: componentCaseId,
            component_type: componentForm.component_type,
            brand: componentForm.brand || null,
            model: componentForm.model || null,
            serial_number: componentForm.serial_number || null,
            cost: componentForm.cost ? Number(componentForm.cost) : null,
            placed_date: componentForm.placed_date || null,
            notes: componentForm.notes || null,
            include_in_doctor_share:
              componentForm.component_type === 'fixture' ? false : componentForm.include_in_doctor_share,
            inventory_item_id: componentForm.inventory_item_id || null,
          })
          showToast(
            'success',
            componentForm.inventory_item_id ? 'کامپوننت اضافه شد و از موجودی انبار کسر شد' : 'کامپوننت اضافه شد'
          )
          setComponentModalOpen(false)
          await loadData()
        } catch {
          showToast('error', 'خطا')
        } finally {
          setSavingComponent(false)
        }
      },
    })
  }

  // ===========================================================================
  // Render: Osseointegration Timeline
  // ===========================================================================

  /**
   * MOD-FEAT-039 | زنجیره‌ی ایمپلنت، مشتق از تاریخ‌ها
   *
   * The old timeline read `c.stage`, a string someone advanced by hand.
   * It could say «در حال بهبود» on a case whose healing ended two months
   * ago, or «قالب‌گیری» with no impression date on the record. Same
   * failure the lab module had before MOD-FEAT-034: a position in a list
   * standing in for facts nobody wrote down.
   *
   * This bar is computed from the dates themselves, with the lab portion
   * living on the linked lab order rather than repeated here. Each link
   * keeps its own hue; a late case turns its done-portion red.
   */
  const renderTimeline = (c: ImplantCaseWithRelations) => {
    const today = clinicLocalDate()
    const chain = implantMilestones(c as never, today)
    const next = nextImplantAction(c as never, today)
    const doneCount = chain.filter((m) => m.done).length
    const activeIndex = chain.findIndex((m) => !m.done)
    const effectiveActiveIndex = activeIndex === -1 ? chain.length - 1 : activeIndex
    const order = c.lab_order_id ? labOrders.find((o) => o.id === c.lab_order_id) : null
    const labDone = order ? clinicMilestones(order as never).filter((m) => m.done) : []
    const labNext = order ? nextClinicAction(order as never) : null

    return (
      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {/* Continuous Interconnected Stepper + Inline Caption */}
        <div className="flex-1 min-w-0 space-y-0.5">
          <div dir="ltr" className="overflow-x-auto no-scrollbar touch-pan-x [overscroll-behavior-x:contain] py-0.5">
            <div className="relative flex items-center justify-between min-w-[308px] w-full">
              <div className="absolute top-1/2 left-5 right-5 -translate-y-1/2 h-0.5 bg-slate-200 dark:bg-slate-700 -z-0 rounded-full" />

              {chain.map((m, idx) => {
                const isDone = m.done
                const isActive = !isDone && idx === effectiveActiveIndex

                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (!isDone) advanceImplantStep(c, m.key)
                      else setSelectedDossierCase(c)
                    }}
                    title={isDone ? `${m.label} (تکمیل شده)` : `${m.label} — کلیک برای اقدام / تایید مرحله`}
                    aria-label={`${m.label} (${isDone ? 'تکمیل شده' : isActive ? 'مرحله جاری' : 'در انتظار'})`}
                    className="relative z-10 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center cursor-pointer press-scale touch-manipulation"
                  >
                    {isDone ? (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold shadow-2xs">
                        <CheckCircle2 size={12} strokeWidth={2.6} />
                      </div>
                    ) : isActive ? (
                      <div className="w-5 h-5 rounded-full bg-purple-600 text-white ring-2 ring-purple-200 dark:ring-purple-900 flex items-center justify-center font-bold shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-white dark:bg-slate-800 text-slate-300 dark:text-slate-600 border border-slate-300 dark:border-slate-600 hover:border-purple-400 flex items-center justify-center transition-colors">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <p className="text-2xs text-slate-500 truncate leading-none">
            {doneCount ? chain.filter((m) => m.done).slice(-1)[0].label : 'برنامه‌ریزی'} · {toPersianDigits(doneCount)}/
            {toPersianDigits(chain.length)}
            {order && (
              <span className="text-emerald-700 dark:text-emerald-300 font-bold mr-1">
                • لاب: {labDone.length ? labDone[labDone.length - 1].label : 'ثبت'}
                {labNext ? ` (${labNext.label})` : ''}
              </span>
            )}
          </p>
        </div>

        {next &&
          (next.key === 'wait' || next.key === 'surgery' ? (
            <span className="text-2xs text-violet-700 dark:text-violet-300 font-bold shrink-0 whitespace-nowrap">{next.label}</span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                advanceImplantStep(c, next.key)
              }}
              style={{
                backgroundColor:
                  IMPLANT_MILESTONE_COLORS[next.key as keyof typeof IMPLANT_MILESTONE_COLORS] ??
                  colorTokens.primary[700],
              }}
              className="min-h-[44px] text-2xs font-bold text-white px-2.5 py-1 rounded-xl flex items-center gap-1 press-scale shadow-xs shrink-0 whitespace-nowrap"
            >
              {next.label} <ChevronLeft size={12} />
            </button>
          ))}
      </div>
    )
  }

  // ===========================================================================
  // Render: Table View (Standardized with Patients.tsx, Laboratory.tsx & Billing.tsx)
  // ===========================================================================

  const renderCasesTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
            <th className="py-3 px-3">بیمار و پرونده</th>
            <th className="py-3 px-3">دندان و جراح</th>
            <th className="py-3 px-3">فیکسچر و ابعاد</th>
            <th className="py-3 px-3">تورک و پایداری</th>
            <th className="py-3 px-3">مرحله بالینی</th>
            <th className="py-3 px-3">هزینه و مانده</th>
            <th className="py-3 px-3 text-center">عملیات سریع</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {casePagination.items.map((c) => {
            const today = clinicLocalDate()
            const meta = getStageMeta(implantPhase(c as never, today))
            const successMeta = getSuccessMeta(c.success_status)
            const total = caseTotal(
              c.total_cost,
              allCostItems.filter((i) => i.implant_case_id === c.id)
            )
            const paid = Number(c.paid_amount || 0)
            const remaining = total - paid
            const p = c.patient
            const initials = p ? ((p.first_name?.[0] || '') + (p.last_name?.[0] || '')).trim() || 'ای' : 'ای'
            const cleanPhone = p?.phone ? p.phone.replace(/\D/g, '').replace(/^0/, '98') : null

            return (
              <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (c.patient_id) navigate(`/patients/${c.patient_id}`, { state: { initialTab: 'treatments' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 font-black text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform shadow-xs cursor-pointer touch-manipulation"
                      title="مشاهده پرونده ایمپلنت بیمار"
                      aria-label={`پرونده ${patientName(c)}`}
                    >
                      {initials}
                    </button>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (c.patient_id)
                            navigate(`/patients/${c.patient_id}`, { state: { initialTab: 'treatments' } })
                        }}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors block text-right cursor-pointer"
                      >
                        {patientName(c)}
                      </button>
                      {p?.file_number && (
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            if (c.patient_id) navigate(`/patients/${c.patient_id}`)
                          }}
                          className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded mt-0.5 hover:text-indigo-600 cursor-pointer"
                          dir="ltr"
                        >
                          #{toPersianDigits(p.file_number)}
                        </button>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {c.tooth_number ? (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (c.patient_id) navigate(`/patients/${c.patient_id}`, { state: { initialTab: 'teeth' } })
                        }}
                        className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/60 hover:bg-indigo-100 transition-colors cursor-pointer"
                        title="مشاهده در چارت دندانی"
                      >
                        {toothLabel(c.tooth_number)}
                      </button>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </div>
                  <p className="text-2xs text-slate-500 dark:text-slate-400 mt-1 font-medium">جراح: {doctorName(c)}</p>
                  {c.prosthesis_doctor_id && c.prosthesis_doctor_id !== c.doctor_id && (
                    <p className="text-2xs text-secondary-600 font-medium">
                      پروتز: {doctors.find((d) => d.id === c.prosthesis_doctor_id)?.name || '؟'}
                    </p>
                  )}
                </td>
                <td className="py-3 px-3">
                  <div className="font-bold text-slate-800 dark:text-slate-100">{getBrandLabel(c.brand)}</div>
                  <div className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                    <span>{c.model || '-'}</span>
                    {(c.diameter || c.length) && (
                      <span className="font-mono text-slate-600 dark:text-slate-300" dir="ltr">
                        {c.diameter ? `Ø${toPersianDigits(c.diameter)}` : ''}{' '}
                        {c.length ? `× L${toPersianDigits(c.length)}` : ''}
                      </span>
                    )}
                  </div>
                  {c.lot_number && (
                    <span className="text-2xs font-mono text-slate-400 block mt-0.5" dir="ltr">
                      LOT: {c.lot_number}
                    </span>
                  )}
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-0.5">
                    {c.torque_ncm != null ? (
                      <span className="text-2xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-1.5 py-0.5 rounded border border-teal-200/80 inline-block w-fit">
                        تورک: {toPersianDigits(c.torque_ncm)} N.cm
                      </span>
                    ) : null}
                    {c.isq_value != null ? (
                      <span className="text-2xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-1.5 py-0.5 rounded border border-teal-200/80 inline-block w-fit">
                        ISQ: {toPersianDigits(c.isq_value)}
                      </span>
                    ) : null}
                    {c.bone_density && <span className="text-2xs text-slate-400">تراکم: {c.bone_density}</span>}
                    {c.torque_ncm == null && c.isq_value == null && !c.bone_density && (
                      <span className="text-slate-400 text-2xs">-</span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-1 items-start">
                    <div className="flex items-center gap-1">
                      <Badge color={meta.color}>{meta.label}</Badge>
                      <Badge color={successMeta.color}>{successMeta.label}</Badge>
                    </div>
                    {c.surgery_date && (
                      <span className="text-2xs text-slate-400 flex items-center gap-0.5">
                        <Calendar size={10} />
                        {toJalaliDisplay(c.surgery_date)}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-1">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {formatCurrency(total || c.total_cost || 0)} ت
                    </span>
                    {remaining > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (c.patient_id) {
                            navigate(`/patients/${c.patient_id}`, {
                              state: {
                                initialTab: 'payments',
                                openPaymentModal: true,
                                focusSection: 'section-settlement',
                              },
                            })
                          }
                        }}
                        className="text-2xs font-bold text-error-700 dark:text-error-300 bg-error-50 dark:bg-error-950/40 border border-error-200/80 px-1.5 py-0.5 rounded hover:bg-error-100 transition-colors w-fit cursor-pointer"
                        title="تسویه مانده بیمار"
                      >
                        مانده: {formatCurrency(remaining)} ت
                      </button>
                    ) : (
                      <span className="text-2xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded w-fit">
                        تسویه کامل
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {/* Direct 1-Click Phone Dialer */}
                    {p?.phone && (
                      <a
                        href={`tel:${p.phone.replace(/\s+/g, '')}`}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-primary-600 bg-primary-50 dark:bg-primary-950/40 hover:bg-primary-100 dark:hover:bg-primary-900/60 transition-colors press-scale cursor-pointer"
                        title={`تماس تلفنی مستقیم با ${patientName(c)} (${p.phone})`}
                        aria-label={`تماس با ${patientName(c)}`}
                      >
                        <Phone size={15} />
                      </a>
                    )}

                    {/* Implant Passport */}
                    <button
                      type="button"
                      onClick={() => {
                        chimes.playSuccess()
                        h.select()
                        const patient = patients.find((pat) => pat.id === c.patient_id)
                        if (!patient) {
                          showToast('error', 'اطلاعات بیمار یافت نشد')
                          return
                        }
                        const surgeonDoctor = doctors.find((d) => d.id === c.doctor_id)
                        const prosDoctor = doctors.find((d) => d.id === c.prosthesis_doctor_id)
                        printImplantPassport({
                          implantCase: c,
                          patient,
                          doctor: surgeonDoctor,
                          prosthesisDoctor: prosDoctor,
                        })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-700 bg-teal-50/50 hover:bg-teal-100 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer"
                      title="صدور و چاپ شناسنامه رسمی ایمپلنت"
                      aria-label="شناسنامه ایمپلنت"
                    >
                      <Award size={15} />
                    </button>

                    {/* Add Component */}
                    <button
                      type="button"
                      onClick={() => openComponentModal(c.id)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-accent-700 bg-accent-50/50 hover:bg-accent-100 dark:hover:bg-accent-950/50 transition-colors press-scale cursor-pointer"
                      title="افزودن کامپوننت / اباتمنت"
                      aria-label="افزودن کامپوننت"
                    >
                      <Package size={15} />
                    </button>

                    {/* WhatsApp */}
                    {cleanPhone && (
                      <a
                        href={`sms:+${cleanPhone}?body=${encodeURIComponent(
                          `سلام ${patientName(c)} عزیز،\nپیگیری درمان ایمپلنت دندان ${c.tooth_number ? toothLabel(c.tooth_number) : '-'} شما در کلینیک دندانپزشکی مینا:\nمرحله جاری: ${meta.label}\nبرند پایه ایمپلنت: ${getBrandLabel(c.brand)}\nجهت هماهنگی مراحل بعدی درمان با ما در ارتباط باشید.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors press-scale cursor-pointer"
                        title="پیام در پیامک"
                        aria-label="پیامک بیمار"
                        onClick={() => chimes.playPop()}
                      >
                        <MessageSquare size={15} />
                      </a>
                    )}

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => openEditCaseModal(c)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="ویرایش مورد ایمپلنت"
                      aria-label="ویرایش"
                    >
                      <Edit2 size={15} />
                    </button>

                    {/* View Patient file */}
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        navigate(`/patients/${c.patient_id}`, { state: { initialTab: 'treatments' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="پرونده بیمار"
                      aria-label="پرونده بیمار"
                    >
                      <Eye size={15} />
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

  // ===========================================================================
  // Render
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
    <div className="space-y-4">
      {/* ── Bolt Dental Care Implants Header Card (Screenshot 001454) ── */}
      <div
        className="glass-card relative overflow-hidden p-4 space-y-3"
        data-testid="floot-implants-hero"
      >
        <div data-testid="dentalcare-implants-hero" className="flex items-center justify-between gap-2 w-full">
          {/* Right (Start in RTL): Solid Cyan Anchor Squircle + Title & Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500 flex items-center justify-center text-white shadow-[0_6px_16px_rgba(6,182,212,0.34)] shrink-0">
              <Anchor size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] font-black tracking-tight text-slate-800 dark:text-white leading-tight">ایمپلنت</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate mt-0.5">
                روند درمان ایمپلنت · {toPersianDigits(cases.length)} مورد
              </p>
            </div>
          </div>

          {/* Left (End in RTL): Signature Cyan + Squircle Button & Clinical Passport */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDentifyImplantModalOpen(true)}
              className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 hover:bg-white dark:bg-slate-800 text-cyan-600 flex items-center justify-center transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
              data-testid="dentify-implant-modal-button"
              aria-label="شناسنامه بالینی دنتیفای پرو"
              title="شناسنامه بالینی"
            >
              <Activity size={18} />
            </button>
            <button
              type="button"
              onClick={openCreateCaseModal}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-cyan-500 hover:bg-cyan-600 text-white shadow-[0_6px_16px_rgba(6,182,212,0.34)] press-scale cursor-pointer flex items-center justify-center shrink-0 touch-manipulation"
              aria-label="ثبت جدید کیس ایمپلنت"
              title="ثبت کیس ایمپلنت"
            >
              <Plus size={22} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* Clean Frosted Search Pill Inside Header Card (Screenshot 001454) */}
        <div className="relative">
          <Search size={17} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو بیمار یا برند ایمپلنت..."
            aria-label="جستجوی پرونده‌های ایمپلنت"
            className="dt-search-pill w-full min-h-[46px] pr-10 pl-3 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
          />
        </div>

        {/* High-Contrast Pastel Pipeline Capsules */}
        <div data-testid="implants-quick-stats" className="grid grid-cols-4 gap-1.5 text-center">
          <div className="p-2 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700/60">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">کل کیس‌ها</span>
            <span className="text-sm font-black text-slate-800 dark:text-white tabular-nums block mt-0.5">
              {toPersianDigits(cases.length)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-cyan-50/90 dark:bg-cyan-950/40 border border-cyan-200/60 dark:border-cyan-800/50">
            <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-300 block truncate">جراحی</span>
            <span className="text-sm font-black text-cyan-800 dark:text-cyan-200 tabular-nums block mt-0.5">
              {toPersianDigits(quickCounts.surgery)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/50">
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 block truncate">هیلینگ</span>
            <span className="text-sm font-black text-amber-800 dark:text-amber-200 tabular-nums block mt-0.5">
              {toPersianDigits(quickCounts.healing)}
            </span>
          </div>
          <div className="p-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50">
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block truncate">تکمیل</span>
            <span className="text-sm font-black text-emerald-800 dark:text-emerald-200 tabular-nums block mt-0.5">
              {toPersianDigits(quickCounts.crown + quickCounts.completed)}
            </span>
          </div>
        </div>
      </div>

      {/* Unified Colorful EnterpriseChipToolbar: Search + ViewMode + Filter + Non-Repeating Stage Chips */}
      <div data-testid="floot-implants-pills">
        <EnterpriseChipToolbar
          paletteOffset={1}
          chips={[
            { key: 'all', label: 'همه موارد', count: toPersianDigits(quickCounts.all) },
            { key: 'surgery', label: 'جراحی و فیکسچر', count: toPersianDigits(quickCounts.surgery) },
            { key: 'healing', label: 'هیلینگ', count: toPersianDigits(quickCounts.healing) },
            { key: 'crown', label: 'قالب‌گیری روکش', count: toPersianDigits(quickCounts.crown) },
            { key: 'completed', label: 'تکمیل‌شده', count: toPersianDigits(quickCounts.completed) },
          ]}
          activeKey={quickFilter}
          onSelect={(key) => {
            h.select()
            setQuickFilter(key as any)
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="جستجو بیمار..."
          searchAriaLabel="جستجوی پرونده‌های ایمپلنت"
          showSearch={showMobileSearch}
          onToggleSearch={() => {
            h.tap()
            setShowMobileSearch((v) => !v)
          }}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          showFilters={showMobileFilters || Boolean(filterStage || filterBrand || filterSuccess)}
          onToggleFilters={() => {
            h.tap()
            setShowMobileFilters((v) => !v)
          }}
        />
      </div>

      {/* Collapsible Advanced Filters (Stage / Brand / Success) */}
      <Card className={`p-2.5 sm:p-3 ${showMobileFilters || filterStage || filterBrand || filterSuccess ? 'block' : 'hidden sm:block'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="grid grid-cols-3 gap-1.5 w-full sm:flex-1">
            <select
              value={filterStage}
              onChange={(e) => setFilterStage(e.target.value)}
              aria-label="فیلتر مرحله ایمپلنت"
              className="px-1.5 py-1.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">همه مراحل</option>
              {implantStages.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              aria-label="فیلتر برند ایمپلنت"
              className="px-1.5 py-1.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">همه برندها</option>
              {implantBrands.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
            <select
              value={filterSuccess}
              onChange={(e) => setFilterSuccess(e.target.value)}
              aria-label="فیلتر وضعیت نتیجه ایمپلنت"
              className="px-1.5 py-1.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">همه وضعیت‌ها</option>
              {successStatuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {(searchQuery || filterStage || filterBrand || filterSuccess || quickFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('')
                setFilterStage('')
                setFilterBrand('')
                setFilterSuccess('')
                setQuickFilter('all')
              }}
            >
              پاک کردن
            </Button>
          )}
        </div>
      </Card>

      {/* Case Listing: Cards vs Table */}
      {filteredCases.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={<Smile size={56} />}
            title="مورد ایمپلنتی ثبت نشده است"
            description="با ایجاد مورد جدید شروع کنید"
            action={
              <Button onClick={openCreateCaseModal} variant="primary" size="sm">
                <Plus size={14} className="inline ml-1" />
                ایجاد مورد
              </Button>
            }
          />
        </Card>
      ) : viewMode === 'table' ? (
        renderCasesTable()
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-4">
          {casePagination.items.map((c) => {
            // MOD-FIX-023: the badge says what the chain says, not the column.
            const meta = getStageMeta(implantPhase(c as never, clinicLocalDate()))
            const successMeta = getSuccessMeta(c.success_status)
            const totalCaseCost = caseTotal(
              c.total_cost,
              allCostItems.filter((i) => i.implant_case_id === c.id)
            )
            const paidCaseAmount = c.paid_amount || 0
            const remaining = Math.max(0, totalCaseCost - paidCaseAmount)
            const componentCount = c.components?.length || 0
            const p = c.patient
            const initials = p ? ((p.first_name?.[0] || '') + (p.last_name?.[0] || '')).trim() || 'ای' : 'ای'
            const cleanPhone = p?.phone ? p.phone.replace(/\D/g, '').replace(/^0/, '98') : null
            return (
              <div
                key={c.id}
                data-testid="floot-implant-card"
                onClick={() => {
                  h.tap()
                  setSelectedDossierCase(c)
                }}
                className="glass-card p-4 rounded-[24px] transition-all cursor-pointer space-y-2.5"
              >
                {/* Row 1: Cyan Anchor Squircle + Patient & Brand/Tooth + Stage Pill (Screenshot 001454) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        h.tap()
                        if (c.patient_id)
                          navigate(`/patients/${c.patient_id}`, { state: { initialTab: 'treatments' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-cyan-100/90 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-300 flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0 touch-manipulation"
                      title="مشاهده پرونده ایمپلنت بیمار"
                      aria-label={`پرونده ${patientName(c)}`}
                    >
                      <Anchor size={20} strokeWidth={2.2} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <span
                        className="font-black text-[15px] text-slate-800 dark:text-slate-100 truncate block"
                        title={patientName(c)}
                      >
                        {patientName(c)}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1">
                        <span className="font-bold text-slate-600 dark:text-slate-300">{getBrandLabel(c.brand)}</span>
                        <span>· دندان</span>
                        <PalmerToothBadge value={c.tooth_number} fallback="-" className="font-bold text-cyan-700 dark:text-cyan-300" />
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </div>
                </div>

                {/* Exact Bolt 7-Circle Connected Horizontal Stage Progress */}
                <div className="flex items-center gap-1 px-1 py-1" aria-label="پیشرفت مراحل ایمپلنت">
                  {implantStages.slice(0, 7).map((st, idx) => {
                    const currentIdx = c.stage === 'failed' ? 0 : Math.max(0, implantStages.findIndex((x) => x.value === c.stage))
                    const isDone = idx < currentIdx
                    const isCurrent = idx === currentIdx
                    return (
                      <div key={st.value} className="flex items-center flex-1 last:flex-none">
                        <div
                          title={st.label}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 transition-all"
                          style={{
                            background: isDone ? '#22C55E' : isCurrent ? '#8B5CF6' : 'rgba(148,163,184,0.22)',
                            color: isDone || isCurrent ? '#ffffff' : '#94A3B8',
                            boxShadow: isCurrent ? '0 0 0 3px rgba(139,92,246,0.22)' : undefined,
                          }}
                        >
                          {isDone ? '✓' : '•'}
                        </div>
                        {idx < 6 && (
                          <div
                            className="flex-1 h-0.5 rounded-full mx-0.5"
                            style={{ background: idx < currentIdx ? '#22C55E' : 'rgba(148,163,184,0.28)' }}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Row 2: Responsive Wrapping Specs Strip (zero clipped chips) */}
                <div className="flex flex-wrap items-center gap-1.5 text-2xs py-0.5">
                  {c.success_status && c.success_status !== 'pending' && c.success_status !== 'in_progress' && (
                    <span className="shrink-0">
                      <Badge color={successMeta.color}>{successMeta.label}</Badge>
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold whitespace-nowrap shrink-0">
                    {getBrandLabel(c.brand)} {c.model || ''}
                  </span>
                  {(c.diameter || c.length) && (
                    <span className="px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 font-mono whitespace-nowrap shrink-0" dir="ltr">
                      {c.diameter ? `Ø${toPersianDigits(c.diameter)}` : ''}
                      {c.length ? `×${toPersianDigits(c.length)}` : ''}mm
                    </span>
                  )}
                  {c.torque_ncm != null && (
                    <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 font-bold whitespace-nowrap shrink-0">
                      تورک {toPersianDigits(c.torque_ncm)} Ncm
                    </span>
                  )}
                  {c.isq_value != null && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold whitespace-nowrap shrink-0">
                      ISQ {toPersianDigits(c.isq_value)}
                    </span>
                  )}
                  {c.surgery_date && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap shrink-0 flex items-center gap-1">
                      <Calendar size={10} /> {toJalaliDisplay(c.surgery_date)}
                    </span>
                  )}
                  {c.warranty_years != null && c.warranty_years > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-bold whitespace-nowrap shrink-0 flex items-center gap-1">
                      <ShieldCheck size={10} /> {toPersianDigits(c.warranty_years)} سال گارانتی
                    </span>
                  )}
                  {componentCount > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-bold whitespace-nowrap shrink-0">
                      {toPersianDigits(componentCount)} قطعه
                    </span>
                  )}
                </div>

                {/* Row 3: Bolt-Matched Cost Right / Remaining Left */}
                <div className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-xs font-black">
                  <span className="text-cyan-700 dark:text-cyan-300 tabular-nums whitespace-nowrap">
                    {formatCurrency(totalCaseCost)} ت
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {remaining > 0 ? (
                      <span className="text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                        باقی: {formatCurrency(remaining)} ت
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        تسویه
                      </span>
                    )}
                  </div>
                </div>

                {/* Compact Osseointegration Timeline */}
                {renderTimeline(c)}

                {/* Row 4: Single-Row Scrollable Action Rail (zero multi-row wrapping on mobile) */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x [overscroll-behavior-x:contain] pt-1.5 border-t border-slate-100 dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      setSelectedDossierCase(c)
                    }}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-2xs sm:text-xs font-black hover:bg-teal-100 press-scale cursor-pointer touch-manipulation"
                  >
                    <Anchor size={13} />
                    پرونده ایمپلنت
                  </button>
                  {p?.phone && (
                    <a
                      href={`tel:${p.phone.replace(/\s+/g, '')}`}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 hover:bg-primary-100 press-scale cursor-pointer touch-manipulation"
                      title={`تماس با ${patientName(c)}`}
                      aria-label={`تماس با ${patientName(c)}`}
                    >
                      <Phone size={16} />
                    </a>
                  )}
                  {cleanPhone && (
                    <a
                      href={`sms:+${cleanPhone}?body=${encodeURIComponent(
                        `سلام ${patientName(c)} عزیز، پیگیری درمان ایمپلنت دندان ${c.tooth_number ? toothLabel(c.tooth_number) : '-'} (${getBrandLabel(c.brand)}) — مرحله: ${meta.label}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 press-scale cursor-pointer touch-manipulation"
                      title={`ارسال پیامک به ${patientName(c)}`}
                      aria-label={`ارسال پیامک به ${patientName(c)}`}
                      onClick={() => chimes.playPop()}
                    >
                      <MessageSquare size={16} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      chimes.playSuccess()
                      h.select()
                      const patient = patients.find((pat) => pat.id === c.patient_id)
                      if (!patient) {
                        showToast('error', 'اطلاعات بیمار یافت نشد')
                        return
                      }
                      printImplantPassport({
                        implantCase: c,
                        patient,
                        doctor: doctors.find((d) => d.id === c.doctor_id),
                        prosthesisDoctor: doctors.find((d) => d.id === c.prosthesis_doctor_id),
                      })
                    }}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-teal-50 text-teal-700 hover:bg-teal-100 text-2xs sm:text-xs font-bold border border-teal-200 press-scale cursor-pointer touch-manipulation"
                  >
                    <Award size={13} />
                    شناسنامه
                  </button>
                  <button
                    type="button"
                    onClick={() => openComponentModal(c.id)}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-accent-50 text-accent-700 text-2xs sm:text-xs font-bold hover:bg-accent-100 press-scale cursor-pointer touch-manipulation"
                  >
                    <Package size={13} />
                    کامپوننت
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSettleSurgery(c)}
                    disabled={!!c.surgery_settled}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-success-50 text-success-700 text-2xs sm:text-xs font-bold hover:bg-success-100 disabled:opacity-50 press-scale cursor-pointer touch-manipulation"
                  >
                    <DollarSign size={13} />
                    {c.surgery_settled ? 'جراحی تسویه' : 'تسویه جراحی'}
                  </button>
                  {c.prosthesis_doctor_id && (
                    <button
                      type="button"
                      onClick={() => handleSettleProsthesis(c)}
                      disabled={!!c.prosthesis_settled}
                      className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-secondary-50 text-secondary-700 text-2xs sm:text-xs font-bold hover:bg-secondary-100 disabled:opacity-50 press-scale cursor-pointer touch-manipulation"
                    >
                      <DollarSign size={13} />
                      {c.prosthesis_settled ? 'پروتز تسویه' : 'تسویه پروتز'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      const remaining = Math.max(0, (c.total_cost || 0) - (c.paid_amount || 0))
                      setImplantPaymentTarget({ caseItem: c, remaining })
                    }}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-emerald-50 text-emerald-700 text-2xs sm:text-xs font-bold hover:bg-emerald-100 border border-emerald-200/70 press-scale cursor-pointer touch-manipulation"
                    title="ثبت پرداخت ایمپلنت در مالی (پرشدن خودکار پزشک و دندان)"
                  >
                    <DollarSign size={13} />
                    ثبت پرداخت
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditCaseModal(c)}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-primary-50 text-primary-700 text-2xs sm:text-xs font-bold hover:bg-primary-100 press-scale cursor-pointer touch-manipulation"
                  >
                    <Edit2 size={13} />
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      h.warning()
                      confirmAction({
                        type: 'status',
                        title: 'آرشیو مورد ایمپلنت',
                        warning:
                          'این مورد هیچ‌وقت پاک نمی‌شود — فقط از لیست فعال مخفی می‌شود و از بخش «بایگانی» قابل بازگردانی است.',
                        fields: [
                          { label: 'بیمار', value: patientName(c), highlight: true },
                          { label: 'دندان', value: c.tooth_number ? toothLabel(c.tooth_number) : '-' },
                        ],
                        confirmLabel: 'تایید آرشیو',
                        onConfirm: async () => {
                          try {
                            await updateImplantCase(c.id, { is_active: false })
                            chimes.playPop()
                            showToast('success', 'آرشیو شد — سوابق حفظ شد')
                            await loadData()
                          } catch {
                            chimes.playWarning()
                            showToast('error', 'خطا در آرشیو کردن')
                          }
                        },
                      })
                    }}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-error-50 text-error-600 text-2xs sm:text-xs font-bold hover:bg-error-100 press-scale cursor-pointer touch-manipulation"
                  >
                    <Archive size={13} />
                    آرشیو
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ListPagination pagination={casePagination} label="پرونده‌های ایمپلنت" />

      {/* Case Wizard */}
      <Wizard
        open={caseModalOpen}
        onClose={() => {
          h.cancel()
          setCaseModalOpen(false)
        }}
        title={editingCase ? 'ویرایش مورد ایمپلنت' : 'ایجاد مورد ایمپلنت جدید'}
        step={caseWizardStep}
        onStepChange={setCaseWizardStep}
        onFinish={handleSaveCase}
        finishLabel={editingCase ? 'ذخیره تغییرات' : 'ایجاد مورد'}
        saving={saving}
        steps={[
          {
            label: 'بیمار و دندان',
            validate: () =>
              !caseForm.patient_id
                ? 'انتخاب بیمار الزامی است'
                : !caseForm.tooth_number.trim()
                  ? 'شماره دندان الزامی است'
                  : null,
            content: (
              <>
                <PatientSelect
                  required
                  value={caseForm.patient_id}
                  onChange={(v) => setCaseForm({ ...caseForm, patient_id: v })}
                  patients={patients}
                />
                {caseForm.patient_id && (
                  <div className="my-2 space-y-2">
                    <PatientAlerts
                      patient={patients.find((p) => p.id === caseForm.patient_id) || null}
                      balance={patientBalancesMap.get(caseForm.patient_id) || null}
                      hideDebt
                    />
                    <PatientDebtBar
                      patientId={caseForm.patient_id}
                      balance={patientBalancesMap.get(caseForm.patient_id)}
                      cheques={cheques}
                      variant="full"
                    />
                  </div>
                )}
                {doctors.filter((d) => d.is_active).length === 0 ? (
                  <div className="p-4 rounded-2xl bg-warning-50 border border-warning-200 text-center">
                    <p className="text-sm font-bold text-warning-700 mb-1">هنوز پزشکی ثبت نشده است</p>
                    <p className="text-xs text-warning-600 mb-3">
                      برای ثبت مورد ایمپلنت، اول باید حداقل یک پزشک اضافه کنید.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCaseModalOpen(false)
                        navigate('/staff')
                      }}
                    >
                      رفتن به پرسنل
                    </Button>
                  </div>
                ) : (
                  <Select
                    label="پزشک"
                    value={caseForm.doctor_id}
                    onChange={(v) => setCaseForm({ ...caseForm, doctor_id: v })}
                    options={doctorOptions}
                    placeholder="انتخاب پزشک"
                  />
                )}
                {/* MOD-FIX-012: full width, for the same reason as the lab
                    form — half a screen is not enough to pick a tooth from
                    an arch of sixteen. */}
                <ToothArchSelect
                  label="دندان *"
                  value={caseForm.tooth_number}
                  onChange={(v) => setCaseForm({ ...caseForm, tooth_number: v })}
                  allowPrimary={false}
                />
                <PersianDateInput
                  label="تاریخ جراحی"
                  value={caseForm.surgery_date}
                  onChange={(v) => setCaseForm({ ...caseForm, surgery_date: v })}
                />
                {/* MOD-FEAT-039: healing is entered as a duration, never as an
                    end date, so the end is computed from the surgery and
                    cannot be typed wrong. The one date patients most often
                    forget should not be the one a human copies by hand. */}
                <Select
                  label="مدت هیلینگ"
                  value={caseForm.healing_months}
                  onChange={(v) => {
                    // MOD-FEAT-040: «در مرحله ثبت تاریخ OPG همزمان با
                    // نوبت‌دهی هیلینگ باید یادآوری شود.» The X-ray is what
                    // tells the surgeon healing actually worked, so its
                    // reminder belongs to the same decision as the healing
                    // length. Suggested only when empty — a date the clinic
                    // chose deliberately is not overwritten.
                    const end = healingEndDate({
                      surgery_date: caseForm.surgery_date || null,
                      healing_months: Number(v) || null,
                    })
                    const opg = caseForm.opg_reminder_date || suggestOpgDate(end) || ''
                    setCaseForm({ ...caseForm, healing_months: v, opg_reminder_date: opg })
                  }}
                  options={[
                    { value: '2', label: '۲ ماه' },
                    { value: '3', label: '۳ ماه' },
                    { value: '4', label: '۴ ماه' },
                    { value: '6', label: '۶ ماه' },
                  ]}
                  placeholder="انتخاب…"
                />
                <PersianDateInput
                  label="تاریخ عکس OPG"
                  value={caseForm.opg_reminder_date}
                  onChange={(v) => setCaseForm({ ...caseForm, opg_reminder_date: v })}
                />
              </>
            ),
          },
          {
            label: 'برند و مشخصات',
            validate: () =>
              !caseForm.brand
                ? 'انتخاب برند الزامی است'
                : caseForm.brand === 'other' && !caseForm.custom_brand.trim()
                  ? 'نام برند دستی الزامی است'
                  : null,
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="قطر (mm)"
                    value={caseForm.diameter}
                    onChange={(v) => setCaseForm({ ...caseForm, diameter: v })}
                    placeholder="3.5"
                    dir="ltr"
                  />
                  <Input
                    label="طول (mm)"
                    value={caseForm.length}
                    onChange={(v) => setCaseForm({ ...caseForm, length: v })}
                    placeholder="10"
                    dir="ltr"
                  />
                </div>
                <Select
                  label="برند *"
                  value={caseForm.brand}
                  onChange={(v) => {
                    // Smart suggestion: pre-fill the (now required) total
                    // cost from this clinic's own average for the same
                    // brand, so staff have a real, clinic-specific
                    // starting point instead of guessing blind — only
                    // when cost is still empty, never overwrites a value
                    // already entered.
                    let suggestedCost = caseForm.total_cost
                    if (!editingCase && !caseForm.total_cost && v && v !== 'other') {
                      const sameBrand = cases.filter((c) => c.brand === v && c.total_cost)
                      if (sameBrand.length > 0) {
                        const avg =
                          Math.round(
                            sameBrand.reduce((s, c) => s + (c.total_cost || 0), 0) / sameBrand.length / 100000
                          ) * 100000
                        suggestedCost = String(avg)
                      }
                    }
                    setCaseForm({ ...caseForm, brand: v, model: '', total_cost: suggestedCost })
                  }}
                  options={implantBrands}
                  placeholder="انتخاب برند"
                />
                {caseForm.brand === 'other' && (
                  <Input
                    label="نام برند (دستی)"
                    value={caseForm.custom_brand}
                    onChange={(v) => setCaseForm({ ...caseForm, custom_brand: v })}
                    placeholder="مثلاً: برند محلی یا برندی که در لیست نیست"
                  />
                )}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">مدل</label>
                  <input
                    list="implant-models-list"
                    value={caseForm.model}
                    onChange={(e) => setCaseForm({ ...caseForm, model: e.target.value })}
                    placeholder="انتخاب یا تایپ دستی مدل..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-base focus:outline-none focus:ring-2 focus:ring-primary-400"
                  />
                  <datalist id="implant-models-list">
                    {getBrandModels(caseForm.brand).map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </>
            ),
          },
          {
            label: 'بیومکانیک و ردیابی (ITI)',
            content: (
              <>
                <div className="p-3 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-800/40 rounded-xl space-y-1 text-xs text-teal-800 dark:text-teal-300 mb-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <Award size={14} className="text-teal-600" />
                    استاندارد بین‌المللی ITI Consensus & EAO
                  </p>
                  <p className="text-2xs text-teal-700 dark:text-teal-400">
                    ثبت پارامترهای بیومکانیکی ثبات اولیه و بارکد ردیابی قطعه جهت صدور شناسنامه رسمی ایمپلنت (Passport) و
                    گارانتی بیمار.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="گشتاور جایگذاری (Torque - N.cm)"
                    type="number"
                    value={caseForm.torque_ncm}
                    onChange={(v) => setCaseForm({ ...caseForm, torque_ncm: v })}
                    placeholder="مثلاً: 35"
                    dir="ltr"
                  />
                  <Input
                    label="ثبات اولیه (ISQ - Ostell)"
                    type="number"
                    value={caseForm.isq_value}
                    onChange={(v) => setCaseForm({ ...caseForm, isq_value: v })}
                    placeholder="مثلاً: 70"
                    dir="ltr"
                  />
                </div>
                <div className="flex items-center justify-between pb-1 mt-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    ردیابی کارخانه و بارکد بسته فیکسچر
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      chimes.playPop()
                      h.tap()
                      setFixtureScannerOpen(true)
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 text-xs font-bold border border-teal-200 dark:border-teal-800 transition-all-smooth press-scale"
                  >
                    <ScanLine size={14} className="text-teal-600" />
                    اسکن بارکد بسته فیکسچر
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="شماره لات / بهر (LOT)"
                    value={caseForm.lot_number}
                    onChange={(v) => setCaseForm({ ...caseForm, lot_number: v })}
                    placeholder="مثلاً: LOT-2024-X9"
                    dir="ltr"
                  />
                  <Input
                    label="شماره سریال (Serial No)"
                    value={caseForm.serial_number}
                    onChange={(v) => setCaseForm({ ...caseForm, serial_number: v })}
                    placeholder="مثلاً: SN-998241"
                    dir="ltr"
                  />
                </div>
                <Select
                  label="تراکم استخوان (Misch Bone Density)"
                  value={caseForm.bone_density}
                  onChange={(v) => setCaseForm({ ...caseForm, bone_density: v })}
                  options={[
                    { value: '', label: 'تعیین نشده' },
                    { value: 'D1', label: 'D1 (استخوان کورتیکال متراکم - فک پایین قدامی)' },
                    { value: 'D2', label: 'D2 (کورتیکال ضخیم با اسفنجی متراکم)' },
                    { value: 'D3', label: 'D3 (کورتیکال نازک با اسفنجی متخلخل)' },
                    { value: 'D4', label: 'D4 (استخوان بسیار نرم / اسفنجی - فک بالا خلفی)' },
                  ]}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="نوع اباتمنت"
                    value={caseForm.abutment_type}
                    onChange={(v) => setCaseForm({ ...caseForm, abutment_type: v })}
                    options={[
                      { value: '', label: 'انتخاب یا نامشخص' },
                      { value: 'Custom Ti', label: 'تراش اختصاصی تیتانیوم (Custom Ti)' },
                      { value: 'Custom Zirconia', label: 'تراش اختصاصی زیرکونیا' },
                      { value: 'Straight Prefab', label: 'پیش‌ساخته مستقیم (Straight)' },
                      { value: 'Angled Prefab', label: 'پیش‌ساخته زاویه‌دار (Angled)' },
                      { value: 'Multi-Unit', label: 'مولتی‌یونیت (Multi-Unit)' },
                      { value: 'Locator/Ball', label: 'لوکیتور / بال اباتمنت' },
                    ]}
                  />
                  <Select
                    label="جنس روکش پروتز"
                    value={caseForm.crown_material}
                    onChange={(v) => setCaseForm({ ...caseForm, crown_material: v })}
                    options={[
                      { value: '', label: 'انتخاب یا نامشخص' },
                      { value: 'Zirconia Monolithic', label: 'زیرکونیا مونولیتیک (Monolithic)' },
                      { value: 'Zirconia Layered', label: 'زیرکونیا لیرینگ (Layered)' },
                      { value: 'PFM', label: 'فلز پرسلن (PFM)' },
                      { value: 'E-max', label: 'سرامیک شیشه‌ای (IPS E-max)' },
                      { value: 'PMMA / Temporary', label: 'موقت یا PMMA' },
                    ]}
                  />
                </div>
              </>
            ),
          },
          {
            label: 'هزینه و شرایط',
            // A high-value clinical/financial record with no recorded
            // cost at all (shown as '-' in the preview, per the exact
            // screenshot that flagged this) was previously fully
            // save-able — nothing on this step blocked continuing.
            // The message named "کل هزینه", a field that does not exist on this
            // step — the input it actually guards is "قیمت فیکسچر".
            validate: () =>
              !caseForm.total_cost || Number(caseForm.total_cost) <= 0 ? 'قیمت فیکسچر الزامی است' : null,
            content: (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <CurrencyInput
                    label="قیمت فیکسچر (ت) *"
                    value={caseForm.total_cost}
                    onChange={(v) => setCaseForm({ ...caseForm, total_cost: v })}
                  />
                  <CurrencyInput
                    label="پرداختی (ت)"
                    value={caseForm.paid_amount}
                    onChange={(v) => setCaseForm({ ...caseForm, paid_amount: v })}
                  />
                  <Input
                    label="گارانتی (سال)"
                    type="number"
                    value={caseForm.warranty_years}
                    onChange={(v) => setCaseForm({ ...caseForm, warranty_years: v })}
                    placeholder="5"
                  />
                </div>
                {/* MOD-FEAT-040: every priced thing around the fixture —
                    extraction, graft, membrane, sinus lift, fees, crowns by
                    type and retention — as lines, not checkboxes. */}
                <ImplantCostItemsEditor
                  items={costItems}
                  onChange={setCostItems}
                  doctors={doctors}
                  fixturePrice={Number(caseForm.total_cost) || 0}
                />
                {!editingCase &&
                  caseForm.total_cost &&
                  cases.some((c) => c.brand === caseForm.brand && c.total_cost) && (
                    <p className="text-2xs text-slate-400 -mt-2">
                      پیشنهاد خودکار بر اساس میانگین موارد قبلی همین برند در همین کلینیک — قابل تغییر است
                    </p>
                  )}
                {/* MOD-FEAT-040: every surgical extra priced, not just two of
                    six. One list, one sum, and a new option needs no
                    migration. */}
                {/* MOD-FIX-022: the JSON-backed chip section that lived here
                    was one of two cost editors on this form. Its chips moved
                    into ImplantCostItemsEditor, on the table model. */}
              </>
            ),
          },
          {
            label: 'دستمزد جراحی و پروتز',
            // If 'توافقی' (negotiated) is chosen, leaving the actual
            // agreed amount empty silently saved a real doctor-commission
            // record as zero — a genuine payroll accuracy issue, not
            // just a cosmetic gap.
            validate: () =>
              caseForm.surgery_fee_mode === 'negotiated' &&
              (!caseForm.surgery_fee_amount || Number(caseForm.surgery_fee_amount) <= 0)
                ? 'مبلغ توافقی دستمزد جراح الزامی است'
                : null,
            content: (
              <>
                <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl space-y-3">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">روش تعیین دستمزد جراح</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCaseForm({ ...caseForm, surgery_fee_mode: 'formula' })}
                      className={`p-2.5 rounded-xl border-2 text-sm font-bold transition-all-smooth ${caseForm.surgery_fee_mode === 'formula' ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300' : 'border-slate-200 dark:border-slate-600 text-slate-500'}`}
                    >
                      فرمول خودکار
                    </button>
                    <button
                      type="button"
                      onClick={() => setCaseForm({ ...caseForm, surgery_fee_mode: 'negotiated' })}
                      className={`p-2.5 rounded-xl border-2 text-sm font-bold transition-all-smooth ${caseForm.surgery_fee_mode === 'negotiated' ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300' : 'border-slate-200 dark:border-slate-600 text-slate-500'}`}
                    >
                      مبلغ توافقی
                    </button>
                  </div>
                  {caseForm.surgery_fee_mode === 'formula' ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      سهم جراح = (هزینه‌ی کل − هزینه‌ی اقلامی که تیک «کسر در سهم جراح» خورده‌اند) ÷ ۲. هزینه‌ی فیکسچر
                      همیشه مستقل حساب می‌شود.
                    </p>
                  ) : (
                    <CurrencyInput
                      label="مبلغ توافقی جراح (تومان) *"
                      value={caseForm.surgery_fee_amount}
                      onChange={(v) => setCaseForm({ ...caseForm, surgery_fee_amount: v })}
                    />
                  )}
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                  <Select
                    label="پزشک انجام‌دهنده‌ی پروتز (در صورت متفاوت بودن با جراح)"
                    value={caseForm.prosthesis_doctor_id}
                    onChange={(v) => setCaseForm({ ...caseForm, prosthesis_doctor_id: v })}
                    options={doctors
                      .filter((d) => d.is_active)
                      .map((d) => ({ value: d.id, label: `دکتر ${d.name || d.specialty || 'پزشک'}` }))}
                    placeholder="همان پزشک جراح"
                  />
                  <p className="text-xs text-slate-400 mt-2">
                    اگر روکش/پروتز را پزشک دیگری کار می‌کند، اینجا انتخاب کنید تا سهم‌بندی هرکدام جدا محاسبه شود.
                  </p>
                  {caseForm.prosthesis_doctor_id && (
                    <CurrencyInput
                      label="دستمزد توافقی پروتزکار (تومان)"
                      value={caseForm.prosthesis_fee_amount}
                      onChange={(v) => setCaseForm({ ...caseForm, prosthesis_fee_amount: v })}
                    />
                  )}
                </div>
              </>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <Textarea
                label="یادداشت"
                value={caseForm.notes}
                onChange={(v) => setCaseForm({ ...caseForm, notes: v })}
                placeholder="توضیحات و یادداشت‌های مورد"
                rows={3}
              />
            ),
          },
        ]}
      />

      {/* Component Wizard */}
      <Wizard
        open={componentModalOpen}
        onClose={() => {
          h.cancel()
          setComponentModalOpen(false)
        }}
        title="افزودن کامپوننت ایمپلنت"
        step={componentWizardStep}
        onStepChange={setComponentWizardStep}
        onFinish={handleSaveComponent}
        finishLabel="افزودن کامپوننت"
        saving={savingComponent}
        steps={[
          {
            label: 'نوع و برند',
            validate: () =>
              !componentForm.brand.trim() && !componentForm.model.trim() ? 'برند یا مدل الزامی است' : null,
            content: (
              <>
                <Select
                  label="نوع کامپوننت"
                  value={componentForm.component_type}
                  onChange={(v) => setComponentForm({ ...componentForm, component_type: v })}
                  options={componentTypes}
                />
                {inventoryItems.length > 0 && (
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <Select
                        label="کسر از موجودی انبار (اختیاری)"
                        value={componentForm.inventory_item_id}
                        onChange={(v) => {
                          const item = inventoryItems.find((i) => i.id === v)
                          setComponentForm({
                            ...componentForm,
                            inventory_item_id: v,
                            brand: item ? item.brand || item.name : componentForm.brand,
                          })
                        }}
                        options={[
                          { value: '', label: 'بدون اتصال به انبار' },
                          ...inventoryItems.map((i) => ({
                            value: i.id,
                            label: `${i.name}${i.brand ? ` — ${i.brand}` : ''} (موجودی: ${i.quantity})`,
                          })),
                        ]}
                      />
                    </div>
                    {/* Scanning the fixture packaging's real barcode is
                        the fast path: if it matches a tracked inventory
                        item's barcode, that item is found and selected
                        instantly — no manual searching through a
                        dropdown for the exact right stock line. */}
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setComponentScannerOpen(true)
                      }}
                      className="shrink-0 h-[46px] w-[46px] rounded-xl bg-primary-50 dark:bg-primary-900/30 text-primary-600 flex items-center justify-center hover:bg-primary-100 transition-colors"
                      aria-label="اسکن بارکد فیکسچر"
                      title="اسکن بارکد فیکسچر"
                    >
                      <ScanLine size={18} />
                    </button>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    برند کامپوننت
                  </label>
                  <input
                    list="component-brands-list"
                    value={componentForm.brand}
                    onChange={(e) => setComponentForm({ ...componentForm, brand: e.target.value })}
                    placeholder="انتخاب یا تایپ دستی برند..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-base focus:outline-none focus:ring-2 focus:ring-primary-400"
                  />
                  <datalist id="component-brands-list">
                    {implantBrands.map((b) => (
                      <option key={b.value} value={b.label} />
                    ))}
                  </datalist>
                </div>
                <Input
                  label="مدل"
                  value={componentForm.model}
                  onChange={(v) => setComponentForm({ ...componentForm, model: v })}
                  placeholder="مدل کامپوننت"
                />
                {/* Neither field is required on its own, so neither can
                    carry a *. Saying which pair is required is the only
                    honest way to show it. */}
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  * دست‌کم یکی از «برند کامپوننت» یا «مدل» را وارد کنید.
                </p>
              </>
            ),
          },
          {
            label: 'سریال و هزینه',
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="شماره سریال"
                    value={componentForm.serial_number}
                    onChange={(v) => setComponentForm({ ...componentForm, serial_number: v })}
                    placeholder="سریال"
                    dir="ltr"
                  />
                  <CurrencyInput
                    label="هزینه (تومان)"
                    value={componentForm.cost}
                    onChange={(v) => setComponentForm({ ...componentForm, cost: v })}
                  />
                </div>
                <PersianDateInput
                  label="تاریخ نصب"
                  value={componentForm.placed_date}
                  onChange={(v) => setComponentForm({ ...componentForm, placed_date: v })}
                />
                {componentForm.component_type === 'fixture' ? (
                  <p className="text-xs text-slate-400 mt-2">
                    هزینه‌ی فیکسچر همیشه از محاسبه‌ی سهم جراح کنار گذاشته می‌شود (جداگانه محاسبه می‌شود).
                  </p>
                ) : (
                  <label className="flex items-center gap-2 mt-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={componentForm.include_in_doctor_share}
                      onChange={(e) =>
                        setComponentForm({ ...componentForm, include_in_doctor_share: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-primary-600"
                    />
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      هزینه‌ی این قلم در محاسبه‌ی سهم جراح کسر شود
                    </span>
                  </label>
                )}
              </>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <Textarea
                label="یادداشت"
                value={componentForm.notes}
                onChange={(v) => setComponentForm({ ...componentForm, notes: v })}
                placeholder="توضیحات اختیاری"
                rows={3}
              />
            ),
          },
        ]}
      />

      {componentScannerOpen && (
        <BarcodeScanner
          onClose={() => setComponentScannerOpen(false)}
          onScan={(code) => {
            setComponentScannerOpen(false)
            // The fast path: if this barcode matches a tracked inventory
            // item, select it immediately (same effect as picking it from
            // the dropdown — auto-fills brand, will decrement stock on
            // save). If not, at least record the scanned code as the
            // serial number so it's not lost.
            const match = inventoryItems.find((i) => i.barcode === code)
            if (match) {
              setComponentForm((p) => ({
                ...p,
                inventory_item_id: match.id,
                brand: match.brand || match.name,
                serial_number: code,
              }))
              showToast('success', `«${match.name}» از انبار پیدا و انتخاب شد`)
            } else {
              setComponentForm((p) => ({ ...p, serial_number: code }))
              showToast('success', 'بارکد به‌عنوان شماره سریال ثبت شد — در انبار پیدا نشد')
            }
          }}
        />
      )}

      {fixtureScannerOpen && (
        <BarcodeScanner
          onClose={() => setFixtureScannerOpen(false)}
          onScan={(code) => {
            setFixtureScannerOpen(false)
            chimes.playSuccess()
            h.confirm()
            const match = inventoryItems.find((i) => i.barcode === code)
            if (match) {
              setCaseForm((p) => ({
                ...p,
                brand: p.brand || match.brand || '',
                model: p.model || match.name || '',
                lot_number: p.lot_number || code,
                serial_number: p.serial_number || code,
              }))
              showToast('success', `فیکسچر «${match.name}» از انبار تطبیق داده و ثبت شد`)
            } else {
              setCaseForm((p) => ({
                ...p,
                lot_number: p.lot_number || code,
                serial_number: p.serial_number ? p.serial_number : p.lot_number ? code : p.serial_number,
              }))
              showToast('success', `بارکد بسته فیکسچر «${code}» در مشخصات ردیابی ثبت شد`)
            }
          }}
        />
      )}

      {ConfirmActionModal}

      <AllOnFourBiomechanicsModal open={allOnFourModalOpen} onClose={() => setAllOnFourModalOpen(false)} />

      {/* Floot Nested Opening Dossier Drawer */}
      <ImplantNestedDossierDrawer
        open={!!selectedDossierCase}
        onClose={() => setSelectedDossierCase(null)}
        implantCase={selectedDossierCase}
        patient={selectedDossierCase?.patient}
        surgeon={doctors.find((d) => d.id === selectedDossierCase?.doctor_id)}
        prosthesisDoctor={doctors.find((d) => d.id === selectedDossierCase?.prosthesis_doctor_id)}
        onAdvanceMilestone={(key) => {
          if (selectedDossierCase) advanceImplantStep(selectedDossierCase, key)
        }}
        onOpenAddComponent={() => {
          if (selectedDossierCase) {
            openComponentModal(selectedDossierCase.id)
          }
        }}
        onSettleSurgery={() => {
          if (selectedDossierCase) handleSettleSurgery(selectedDossierCase)
        }}
        onSettleProsthesis={() => {
          if (selectedDossierCase) handleSettleProsthesis(selectedDossierCase)
        }}
      />

      {/* Dentify Pro Implant Biomechanics & Osseointegration Protocol Modal */}
      <DentifyProImplantProtocolModal
        open={dentifyImplantModalOpen}
        onClose={() => {
          setDentifyImplantModalOpen(false)
          loadData()
        }}
      />

      {/* Unified Payment Modal (ایمپلنت) */}
      <DentifyProPaymentModal
        open={Boolean(implantPaymentTarget)}
        onClose={() => setImplantPaymentTarget(null)}
        patientId={implantPaymentTarget?.caseItem.patient_id}
        patientName={(() => {
          if (!implantPaymentTarget) return 'بیمار انتخاب‌نشده'
          const pat =
            implantPaymentTarget.caseItem.patient ||
            patients.find((x) => x.id === implantPaymentTarget.caseItem.patient_id)
          return pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار'
        })()}
        patientFileCode={(() => {
          if (!implantPaymentTarget) return '—'
          const pat =
            implantPaymentTarget.caseItem.patient ||
            patients.find((x) => x.id === implantPaymentTarget.caseItem.patient_id)
          return pat?.file_number || '—'
        })()}
        patientBalancesMap={patientBalancesMap}
        payments={payments}
        doctors={doctors}
        treatments={treatments}
        implantCases={cases}
        labOrders={labOrders}
        initialValues={
          implantPaymentTarget
            ? {
                amount: implantPaymentTarget.remaining > 0 ? implantPaymentTarget.remaining : undefined,
                implantCaseId: implantPaymentTarget.caseItem.id,
                doctorId:
                  implantPaymentTarget.caseItem.doctor_id ||
                  implantPaymentTarget.caseItem.prosthesis_doctor_id ||
                  '',
                toothNumber: implantPaymentTarget.caseItem.tooth_number || '',
                description: `بابت ایمپلنت ${implantPaymentTarget.caseItem.brand || ''}`.trim(),
              }
            : undefined
        }
        sourceLabel="ایمپلنت"
        onSuccess={async (payload) => {
          const targetPatientId = payload.patientId || implantPaymentTarget?.caseItem.patient_id
          if (!targetPatientId) return
          await executeCanonicalPaymentSubmission({
            payload,
            patientId: targetPatientId,
            sourceLabel: 'ایمپلنت',
            createdBy: profile?.id || null,
          })
          setImplantPaymentTarget(null)
          await loadData()
        }}
      />
    </div>
  )
}
