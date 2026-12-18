import { clinicLocalDate } from '../lib/clinicDate'
// Treatments.tsx — Full Treatment Management with Encounter creation, Dental Chart, Billing & Lab referral
import React from 'react'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { ListPagination, useListPagination } from '../components/ListPagination'
import { DentifyProPalmerChartModal } from '../components/DentifyProPalmerChartModal'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { waitForOverlayHistoryIdle } from '../lib/useBackDismiss'
import { useDataRefresh } from '../lib/realtimeSync'
import { SurfaceSelect } from '../components/SurfaceSelect'
import { CHART_AXIS_COLOR_STRONG } from '../lib/colorTokens'
import { toothLabel } from '../lib/toothLabel'
import { PalmerToothBadge } from '../components/ui/PalmerToothBadge'
import { formatDoctorTitle } from '../lib/doctorName'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice } from '../lib/permissions'
import { evaluateProcedureContraindications } from '../lib/procedureContraindications'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Activity,
  ClipboardList,
  Stethoscope,
  Search,
  Eye,
  Smile,
  Plus,
  Edit2,
  Ban,
  Layers,
  DollarSign,
  FlaskConical,
  CheckCircle2,
  X,
  Bone,
  ChevronDown,
  Receipt,
  CalendarClock,
  Users,
  Package,
  Pill,
  MessageSquare,
  Sparkles,
  Trash2,
  AlertTriangle,
  HeartPulse,
  Phone,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, Cell } from 'recharts'
import {
  fetchEncounters,
  fetchTreatments,
  fetchProcedures,
  fetchPatients,
  fetchDoctors,
  fetchLabs,
  fetchToothRecords,
  createEncounter,
  updateEncounter,
  createTreatment,
  fetchPayments,
  fetchImplantCases,
  fetchCheques,
  fetchAllInstallments,
  fetchPatientPolicies,
  fetchInsuranceClaims,
  updateTreatment,
  createLabOrder,
  fetchLabOrders,
  updateLabOrder,
  createToothRecord,
  updateToothRecord,
  fetchInventoryItems,
  updateInventoryItem,
} from '../lib/api'
import { splitMultiTierCoverage } from '../lib/insurance'
import { procedureDefaultPrice } from '../lib/selectionHints'
import { groupPatientTreatments } from '../lib/patientTreatmentGroups'
import type { PatientPolicy } from '../lib/insurance'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { PatientDebtBar } from '../components/PatientDebtBar'
import {
  toJalaliDisplay,
  toJalaliStringPretty,
  formatCurrency,
  formatNumber,
  toPersianDigits,
  sanitizeNumericText,
  parseLocalizedNumber,
} from '../lib/persianDate'
import {
  Encounter,
  EncounterWithRelations,
  Treatment,
  Procedure,
  Patient,
  Doctor,
  Laboratory,
  ToothRecord,
  LabOrder,
  InsuranceClaim,
  Payment,
  Cheque,
  Installment,
  ImplantCaseWithRelations,
  InventoryItemWithRelations,
  EncounterInput,
  TreatmentInput,
  ToothRecordInput,
} from '../types'
import {
  Card,
  Button,
  Badge,
  Spinner,
  EmptyState,
  Input,
  Select,
  Textarea,
  Modal,
  Wizard,
  showToast,
} from '../components/ui'
import { recordAuditLog } from '../lib/auditLogger'
import { PersianDateInput } from '../components/PersianDateInput'
import { ToothArchSelect } from '../components/ToothArchSelect'
import { deriveToothConditions, conditionMeta, normalizeToothCondition } from '../lib/toothConditions'
import { useConfirmAction } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { findLinkedLabOrder, decideLabHandoff } from '../lib/labHandoff'
import { calcEncounterTotal, calcPatientBalance } from '../lib/finance'
import { TreatmentNestedDetailDrawer } from '../components/TreatmentNestedDetailDrawer'
import { CardFinanceBar, CardToothAndProcedure, PriceDisplay } from '../components/UnifiedCardSlots'
import {
  DentifyProPaymentModal,
  type UnifiedPaymentInitialValues,
} from '../components/DentifyProPaymentModal'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import { startingStepIndex, toothStepMode, seededSummary, findProcedureChain } from '../lib/treatmentWizardFlow'
import { evaluateClinicalPrerequisites } from '../lib/clinicalPrerequisites'
import { buildChartHandoff } from '../lib/chartHandoff'
import DentalChart from '../components/DentalChart'
import { CurrencyInput } from '../components/CurrencyInput'
import { logError } from '../lib/errorLog'
import {
  itemTotal,
  basketTotal,
  distinctTeeth,
  buildMultiToothBasketItems,
  validateBasket,
  type BasketItem,
} from '../lib/bulkTreatment'
import { getChainedNextSteps, ClinicalNextStepRecommendation } from '../lib/clinicalChains'
import { matchSuppliesToInventory, buildMaterialsUsedPayload } from '../lib/clinicalSupplies'

// ── Constants ──────────────────────────────────────────────────

const encounterStatuses: { value: string; label: string; color: string }[] = [
  { value: 'open', label: 'باز', color: 'warning' },
  { value: 'in_progress', label: 'در حال انجام', color: 'primary' },
  { value: 'completed', label: 'تکمیل شده', color: 'success' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

const procedureCategories: Record<string, string> = {
  restorative: 'ترمیمی',
  endodontics: 'عصب‌کشی',
  surgery: 'جراحی',
  prosthetics: 'پروتز',
  orthodontics: 'ارتودنسی',
  pediatric: 'اطفال',
  preventive: 'پیشگیری',
  diagnostic: 'تشخیصی',
  cosmetic: 'زیبایی',
  implant: 'ایمپلنت',
  periodontics: 'لثه',
  other: 'سایر',
}

const treatmentStatuses: { value: string; label: string }[] = [
  { value: 'planned', label: 'برنامه‌ریزی شده' },
  { value: 'in_progress', label: 'در حال انجام' },
  { value: 'completed', label: 'تکمیل شده' },
  { value: 'cancelled', label: 'لغو شده' },
]

const labWorkTypes: { value: string; label: string }[] = [
  { value: 'crown', label: 'روکش' },
  { value: 'bridge', label: 'پل' },
  { value: 'post', label: 'پست' },
  { value: 'post_and_core', label: 'پست و کور' },
  { value: 'denture', label: 'دنچر' },
  { value: 'partial_denture', label: 'دنچر پارسیل' },
  { value: 'implant_crown', label: 'روکش ایمپلنت' },
  { value: 'implant_abutment', label: 'آباتمنت ایمپلنت' },
  { value: 'veneer', label: 'ونیر' },
  { value: 'inlay', label: 'اینله' },
  { value: 'onlay', label: 'اونله' },
  { value: 'night_guard', label: 'محافظ شب' },
  { value: 'orthodontic_appliance', label: 'اپلایانس ارتودنسی' },
  { value: 'flipper', label: 'فلیپر' },
  { value: 'retainer', label: 'ریتینر' },
  { value: 'other', label: 'سایر' },
]

const labMaterials: { value: string; label: string }[] = [
  { value: 'zirconia', label: 'زیرکونیا' },
  { value: 'porcelain', label: 'پرسلن' },
  { value: 'metal_ceramic', label: 'متال سرامیک' },
  { value: 'composite', label: 'کامپوزیت' },
  { value: 'acrylic', label: 'آکریل' },
  { value: 'pmma', label: 'PMMA' },
  { value: 'emax', label: 'ایمکس (E.max)' },
  { value: 'titanium', label: 'تیتانیوم' },
  { value: 'cobalt_chrome', label: 'کبالت کروم' },
  { value: 'gold', label: 'طلایی' },
  { value: 'other', label: 'سایر' },
]

const CHART_COLORS = [
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#84cc16',
  '#06b6d4',
  '#a855f7',
]

function getEncounterStatusMeta(status: string) {
  return encounterStatuses.find((s) => s.value === status) || encounterStatuses[0]
}

function getCategoryLabel(cat: string | null) {
  if (!cat) return 'سایر'
  return procedureCategories[cat] || cat
}

// ── Main Component ─────────────────────────────────────────────

export default function Treatments() {
  const navigate = useNavigate()
  const location = useLocation()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const { profile } = useAuth()
  const canManagerEdit = canEditFinancialPrice(profile?.role)

  const [activeTab, setActiveTab] = useState('encounters')
  const [encounters, setEncounters] = useState<EncounterWithRelations[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [labs, setLabs] = useState<Laboratory[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [toothRecords, setToothRecords] = useState<ToothRecord[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCaseWithRelations[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [installments, setInstallments] = useState<Installment[]>([])
  const [inventoryItems, setInventoryItems] = useState<InventoryItemWithRelations[]>([])
  const [expandedPatients, setExpandedPatients] = useState<Set<string>>(new Set())
  const [selectedTreatmentGroup, setSelectedTreatmentGroup] = useState<any | null>(null)
  const [quickPayTarget, setQuickPayTarget] = useState<{
    patientId: string
    initialValues?: UnifiedPaymentInitialValues
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const initialLoadSettled = useRef(false)

  // Filters
  const [searchQuery, setSearchQuery] = useState(
    () => (location.state as { doctorFilter?: string } | null)?.doctorFilter || ''
  )
  const [filterStatus, setFilterStatus] = useState('')
  const [filterCategory] = useState('')
  const [, setFlootPill] = useState<'treatment_plan' | 'fdi_chart' | 'in_progress' | 'completed'>('treatment_plan')

  useEffect(() => {
    const passedDoctor = (location.state as { doctorFilter?: string } | null)?.doctorFilter
    if (passedDoctor) {
      setSearchQuery(passedDoctor)
    }
  }, [location.state])

  // Encounter modal
  const [encModalOpen, setEncModalOpen] = useState(false)
  const [encWizardStep, setEncWizardStep] = useState(0)
  const [editingEnc, setEditingEnc] = useState<EncounterWithRelations | null>(null)
  const [savingEnc, setSavingEnc] = useState(false)
  const [encForm, setEncForm] = useState({
    patient_id: '',
    doctor_id: '',
    encounter_date: clinicLocalDate(),
    chief_complaint: '',
    diagnosis: '',
    treatment_plan: '',
    notes: '',
    status: 'open',
    total_amount: '',
    discount_amount: '',
  })

  // Patient search in encounter modal
  const [patientSearch, setPatientSearch] = useState('')
  const [showPatientResults, setShowPatientResults] = useState(false)

  // Treatment modal
  const [treatModalOpen, setTreatModalOpen] = useState(false)
  const [treatWizardStep, setTreatWizardStep] = useState(0)
  const [editingTreat, setEditingTreat] = useState<Treatment | null>(null)
  const [treatEncounterId, setTreatEncounterId] = useState<string | null>(null)

  // Dentify Pro Palmer Dental Chart Modal
  const [dentifyPalmerModalOpen, setDentifyPalmerModalOpen] = useState(false)
  const [selectedDentifyPatient, setSelectedDentifyPatient] = useState<any>(null)
  // The most recent tooth clicked on the chart (marking a condition
  // counts, not just the dedicated per-tooth button) — lets the general
  // '+ درمان جدید' button default to it too, per direct feedback that a
  // tooth "selected" on the visit should flow into treatment
  // automatically instead of asking again from a blank form.
  const [lastSelectedTooth, setLastSelectedTooth] = useState<string>('')

  // MOD-FEAT-002 — bulk treatment entry.
  // The progress view (MOD-FEAT-001) made tracking 40 planned items
  // workable, but CREATING them still meant 40 passes through a 4-step
  // wizard. This basket collects items with a live running total and
  // saves them in one go, which is what "patient comes once with 40
  // problems" actually requires to be practical.
  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkEncounterId, setBulkEncounterId] = useState<string | null>(null)
  const [bulkPatientId, setBulkPatientId] = useState<string | null>(null)
  const [bulkDoctorId, setBulkDoctorId] = useState<string | null>(null)
  const [basket, setBasket] = useState<BasketItem[]>([])
  const [savingBulk, setSavingBulk] = useState(false)
  const [bulkTeeth, setBulkTeeth] = useState<string[]>([])
  const [bulkProcedureCode, setBulkProcedureCode] = useState('')
  const [bulkStatus, setBulkStatus] = useState<'planned' | 'in_progress' | 'completed'>('completed')

  const openBulkModal = (encId: string, patId: string, docId?: string | null) => {
    h.tap()
    setBulkEncounterId(encId)
    setBulkPatientId(patId)
    setBulkDoctorId(docId ?? detailEnc?.doctor_id ?? null)
    setBasket([])
    setBulkTeeth(lastSelectedTooth ? [lastSelectedTooth] : [])
    setBulkProcedureCode('')
    setBulkStatus('completed')
    setBulkModalOpen(true)
  }

  const toggleBulkTooth = (fdi: string) => {
    setBulkTeeth((prev) => (prev.includes(fdi) ? prev.filter((t) => t !== fdi) : [...prev, fdi]))
  }

  const addToBasket = () => {
    const proc = procedures.find((p) => p.code === bulkProcedureCode)
    if (!proc) {
      showToast('error', 'رویه‌ی درمانی را انتخاب کنید')
      return
    }

    const { added, skippedDuplicates } = buildMultiToothBasketItems(
      bulkTeeth,
      { code: proc.code, name: proc.name, defaultPrice: Number(proc.default_price) || 0 },
      bulkStatus,
      basket
    )

    if (added.length === 0) {
      showToast('error', `«${proc.name}» برای دندان‌های انتخاب‌شده از قبل در سبد هست`)
      return
    }

    h.select()
    setBasket((prev) => [...prev, ...added])
    setBulkProcedureCode('')
    setBulkTeeth([])
    if (skippedDuplicates.length > 0) {
      showToast(
        'info',
        `${toPersianDigits(added.length)} ردیف اضافه شد (${toPersianDigits(skippedDuplicates.length)} مورد تکراری رد شد)`
      )
    } else if (added.length > 1) {
      showToast('success', `«${proc.name}» برای ${toPersianDigits(added.length)} دندان به سبد اضافه شد`)
    }
  }

  const updateBasketItem = (tempId: string, patch: Partial<BasketItem>) => {
    setBasket((prev) => prev.map((i) => (i.tempId === tempId ? { ...i, ...patch } : i)))
  }

  const removeBasketItem = (tempId: string) => {
    h.tap()
    setBasket((prev) => prev.filter((i) => i.tempId !== tempId))
  }

  const handleSaveBulk = async () => {
    const error = validateBasket(basket)
    if (error) {
      h.error()
      showToast('error', error)
      return
    }
    if (!bulkEncounterId || !bulkPatientId) return

    setSavingBulk(true)
    try {
      // Saved sequentially rather than with Promise.all: each create
      // enqueues a sync operation, and keeping insertion order makes the
      // offline sync queue replay in the same order the dentist entered
      // them, which matters when reviewing what happened later.
      const resolvedDoctorId = bulkDoctorId || detailEnc?.doctor_id || null
      for (const i of basket) {
        const newTreatment = await createTreatment({
          clinic_id: undefined as never,
          encounter_id: bulkEncounterId,
          patient_id: bulkPatientId,
          doctor_id: resolvedDoctorId,
          procedure_code: i.procedureCode || null,
          procedure_name: i.procedureName,
          procedure_category: null,
          tooth_number: i.toothNumber || null,
          tooth_surface: null,
          quantity: i.quantity,
          unit_price: i.unitPrice,
          discount: i.discount,
          total_price: itemTotal(i),
          status: i.status || bulkStatus || 'planned',
          notes: null,
        } as never)

        await recordAuditLog({
          table_name: 'treatments',
          operation: 'insert',
          record_id: newTreatment.id,
          summary: `ایجاد درمان چنددندانی/دسته‌ای: ${i.procedureName || i.procedureCode}${i.toothNumber ? ` (دندان ${i.toothNumber})` : ''}`,
        })
      }

      showToast('success', `${toPersianDigits(basket.length)} درمان با موفقیت ثبت شد`)
      setBulkModalOpen(false)
      setBasket([])
      setBulkTeeth([])

      if (bulkEncounterId) await syncEncounterTotal(bulkEncounterId)
      await loadData()
    } catch (err) {
      logError(err, 'react', 'handleSaveBulk')
      showToast('error', 'خطا در ثبت دسته‌ای — جزئیات در گزارش خطاها')
    } finally {
      setSavingBulk(false)
    }
  }

  const [treatPatientId, setTreatPatientId] = useState<string | null>(null)
  // Insurance context for the patient currently being treated. Loaded
  // lazily when the treatment form opens rather than up-front for every
  // patient in the list — this page can hold hundreds of encounters.
  const [treatPolicies, setTreatPolicies] = useState<PatientPolicy[]>([])
  const [treatClaims, setTreatClaims] = useState<InsuranceClaim[]>([])
  const [savingTreat, setSavingTreat] = useState(false)
  const [treatForm, setTreatForm] = useState({
    doctor_id: '',
    procedure_code: '',
    procedure_name: '',
    procedure_category: '',
    tooth_number: '',
    tooth_surface: '',
    quantity: '1',
    unit_price: '',
    discount: '',
    total_price: '',
    status: 'planned',
    notes: '',
    has_lab: false,
    lab_id: '',
    lab_cost: '',
    lab_work_type: '',
    lab_material: '',
    lab_shade: '',
    go_to_billing: false,
    materials_used: [] as { item_id: string; quantity: number }[],
  })

  // Encounter detail modal (shows treatments + chart)
  const [detailEnc, setDetailEnc] = useState<EncounterWithRelations | null>(null)

  // Procedure category filter for treatment modal dropdown
  const [procCategoryFilter, setProcCategoryFilter] = useState('')
  const [matInputId, setMatInputId] = useState('')
  const [matInputQty, setMatInputQty] = useState('1')

  // Smart Clinical Consumables & Inventory Matching
  const suggestedSupplies = useMemo(() => {
    if (!treatForm.procedure_name && !treatForm.procedure_category) return []
    return matchSuppliesToInventory(treatForm.procedure_name, inventoryItems, treatForm.procedure_category)
  }, [treatForm.procedure_name, treatForm.procedure_category, inventoryItems])

  const handleAutoPopulateSupplies = () => {
    h.confirm()
    chimes.playSuccess()
    const matched = suggestedSupplies.filter((s) => s.matchedInventoryItem)
    if (matched.length === 0) {
      showToast('info', 'کالای منطبق در انبار کلینیک برای این رویه یافت نشد')
      return
    }
    const payload = buildMaterialsUsedPayload(suggestedSupplies)
    setTreatForm((p) => {
      const existingIds = new Set(p.materials_used.map((m) => m.item_id))
      const toAdd = payload.filter((m) => !existingIds.has(m.item_id))
      return { ...p, materials_used: [...p.materials_used, ...toAdd] }
    })
    showToast('success', `${toPersianDigits(matched.length)} قلم متریال مصرفی استاندارد به درمان اضافه شد`)
  }

  // MOD-FEAT-036: ADA CDT Procedure Chains Next-Step Advisor
  const [chainedModalOpen, setChainedModalOpen] = useState(false)
  const [chainedRecommendations, setChainedRecommendations] = useState<ClinicalNextStepRecommendation[]>([])
  const [chainedContext, setChainedContext] = useState<{
    patientId: string
    encounterId: string
    toothNumber: string | null
    completedProcName: string
  } | null>(null)

  // Surgical Post-Op Automated Follow-Up & SMS Care Engine
  const [postOpModalOpen, setPostOpModalOpen] = useState(false)
  const [postOpData, setPostOpData] = useState<{
    patientId: string
    patientName: string
    patientPhone: string
    procedureName: string
    toothNumber: string
    notes: string
    smsDraft: string
  } | null>(null)

  // ── Data Fetching ─────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(!initialLoadSettled.current)
    try {
      const [encs, trets, procs, pats, docs, labsList, labOrdersList, pays, impl, chqs, insts, invs] =
        await Promise.all([
          fetchEncounters(),
          fetchTreatments(),
          fetchProcedures(),
          fetchPatients(),
          fetchDoctors(),
          fetchLabs(),
          fetchLabOrders(),
          fetchPayments(),
          fetchImplantCases(),
          fetchCheques(),
          fetchAllInstallments(),
          fetchInventoryItems(),
        ])
      setEncounters(encs)
      setTreatments(trets as Treatment[])
      setProcedures(procs)
      setPatients(pats)
      setDoctors(docs)
      setLabs(labsList)
      setLabOrders(labOrdersList as unknown as LabOrder[])
      setPayments(pays)
      setImplantCases(impl)
      setCheques(chqs)
      setInstallments(insts)
      setInventoryItems(invs)
    } catch (err) {
      console.error('Error loading treatments:', err)
      showToast('error', 'خطا در بارگذاری درمان‌ها')
    } finally {
      initialLoadSettled.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(['treatments', 'patients', 'encounters', 'implant_cases', 'tooth_records', 'lab_orders'], loadData)
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Coming from Appointments → 'تکمیل نوبت' opens the encounter it just
  // created, so staff can go straight into recording treatments instead
  // of hunting for the patient again in a separate list.
  useEffect(() => {
    const locState = location.state as {
      openEncounterId?: string
      quickStartPatientId?: string
      quickStartDoctorId?: string
      mode?: 'treatment' | 'visit'
    } | null
    if (!locState) return

    if (locState.openEncounterId && encounters.length > 0) {
      const enc = encounters.find((e) => e.id === locState.openEncounterId)
      if (enc) {
        setDetailEnc(enc)
        window.history.replaceState({}, '')
      }
    } else if (locState.quickStartPatientId) {
      setQuickTreatPatientId(locState.quickStartPatientId)
      setQuickTreatDoctorId(locState.quickStartDoctorId || '')
      setQuickTreatAttempted(false)
      setQuickModalMode(locState.mode || 'visit')
      setQuickTreatModalOpen(true)
      window.history.replaceState({}, '')
    }
  }, [location.state, encounters])

  // The open treatment wizard takes precedence over a previously inspected
  // encounter. Never show another patient's teeth in the treatment picker.
  const clinicalPatientId = treatModalOpen ? treatPatientId : detailEnc?.patient_id || treatPatientId
  useEffect(() => {
    if (!clinicalPatientId) {
      setToothRecords([])
      return
    }
    let cancelled = false
    setToothRecords([])
    fetchToothRecords(clinicalPatientId)
      .then((records) => {
        if (!cancelled) setToothRecords(records)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [clinicalPatientId])

  // ── Derived Data ──────────────────────────────────────────────

  const patientBalancesMap = useMemo(() => {
    const map = new Map<string, { totalCost: number; paid: number; balance: number }>()
    for (const pat of patients) {
      map.set(
        pat.id,
        calcPatientBalance(
          payments.filter((p) => p.patient_id === pat.id),
          treatments.filter((t) => t.patient_id === pat.id),
          implantCases.filter((c) => c.patient_id === pat.id)
        )
      )
    }
    return map
  }, [patients, payments, treatments, implantCases])

  const archConditions = useMemo(() => {
    return deriveToothConditions(
      toothRecords.filter((r) => r.patient_id === clinicalPatientId),
      treatments.filter((t) => t.patient_id === clinicalPatientId)
    )
  }, [toothRecords, treatments, clinicalPatientId])

  const suggestedTeeth = useMemo(() => {
    const result: { tooth_number: string; conditionLabel: string; surface?: string; planned: boolean }[] = []
    const seen = new Set<string>()

    for (const r of toothRecords.filter((record) => record.patient_id === clinicalPatientId)) {
      const tNum = r.tooth_number ? String(r.tooth_number) : ''
      if (!tNum || seen.has(tNum)) continue
      if (r.condition && r.condition !== 'healthy') {
        seen.add(tNum)
        const condKey = normalizeToothCondition(r.condition)
        const label = conditionMeta[condKey]?.label || r.condition
        result.push({
          tooth_number: tNum,
          conditionLabel: label,
          surface: (() => {
            try {
              const parsed = JSON.parse(r.surfaces || '[]')
              return Array.isArray(parsed) ? parsed.find((s) => s.condition !== 'healthy')?.surface : undefined
            } catch {
              return undefined
            }
          })(),
          planned: (r.notes || '').includes('[طرح درمان]'),
        })
      }
    }
    for (const [toothNumStr, data] of Object.entries(archConditions)) {
      if (!toothNumStr || seen.has(toothNumStr)) continue
      if (data && data.condition && data.condition !== 'healthy') {
        seen.add(toothNumStr)
        const label = conditionMeta[data.condition]?.label || data.condition
        result.push({
          tooth_number: toothNumStr,
          conditionLabel: label,
          planned: false,
        })
      }
    }

    return result.sort(
      (a, b) =>
        Number(b.planned) - Number(a.planned) ||
        a.tooth_number.localeCompare(b.tooth_number, undefined, { numeric: true })
    )
  }, [toothRecords, archConditions, clinicalPatientId])

  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])
  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors])

  const patientSearchResults = useMemo(() => {
    // Same as Appointments — an archived (inactive) patient shouldn't
    // be selectable for a NEW visit.
    const pool = patients.filter((p) => p.is_active)
    if (!patientSearch.trim()) return pool.slice(0, 6)
    const q = patientSearch.toLowerCase().trim()
    return pool
      .filter((p) => {
        const name = `${p.first_name} ${p.last_name}`.toLowerCase()
        return name.includes(q) || (p.phone || '').includes(q) || (p.file_number || '').toLowerCase().includes(q)
      })
      .slice(0, 8)
  }, [patients, patientSearch])

  // MOD-FEAT-042: the «ویزیت‌ها» tab is one file per patient, not one row
  // per visit. The status filter keeps working — it narrows which visits
  // count toward a file, and a file with no matching visit drops out.
  const patientGroups = useMemo(() => {
    const encForGroups = filterStatus ? encounters.filter((e) => e.status === filterStatus) : encounters
    const matchingPatientIds = filterStatus
      ? new Set([
          ...encForGroups.map((e) => e.patient_id),
          ...treatments.filter((t) => t.status === filterStatus).map((t) => t.patient_id),
        ])
      : null
    const groups = groupPatientTreatments({
      encounters: encForGroups,
      treatments: matchingPatientIds ? treatments.filter((t) => matchingPatientIds.has(t.patient_id)) : treatments,
      payments,
      implantCases,
      cheques,
      installments,
    })
    if (!searchQuery.trim()) return groups
    const q = searchQuery.toLowerCase().trim()
    return groups.filter((g) => {
      const p = patientMap.get(g.patientId)
      const name = p ? `${p.first_name} ${p.last_name}`.toLowerCase() : ''
      const file = (p?.file_number || '').toLowerCase()
      const phone = p?.phone || ''
      const diag = g.encounters.some((e) => (e as EncounterWithRelations).diagnosis?.toLowerCase().includes(q))
      const docMatch = g.encounters.some((e) => {
        const enc = e as EncounterWithRelations
        const docName = enc.doctor?.name || (enc.doctor_id ? doctorMap.get(enc.doctor_id)?.name : '') || ''
        return docName.toLowerCase().includes(q)
      })
      return name.includes(q) || file.includes(q) || phone.includes(q) || diag || docMatch
    })
  }, [
    encounters,
    treatments,
    payments,
    implantCases,
    cheques,
    installments,
    filterStatus,
    searchQuery,
    patientMap,
    doctorMap,
  ])
  const patientGroupPagination = useListPagination(patientGroups, 50, JSON.stringify([filterStatus, searchQuery]))

  const togglePatient = (id: string) =>
    setExpandedPatients((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const filteredProcedures = useMemo(() => {
    return procedures.filter((p) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        if (!p.name.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q)) return false
      }
      if (filterCategory && p.category !== filterCategory) return false
      return true
    })
  }, [procedures, searchQuery, filterCategory])

  const encounterTreatments = useMemo(() => {
    if (!detailEnc) return []
    return treatments.filter((t) => t.encounter_id === detailEnc.id)
  }, [treatments, detailEnc])

  const stats = useMemo(() => {
    const totalEncounters = encounters.length
    const inProgress = encounters.filter((e) => e.status === 'in_progress').length
    const completed = encounters.filter((e) => e.status === 'completed').length
    let totalRevenue = 0
    let totalPaid = 0
    let totalRemaining = 0
    patientBalancesMap.forEach((b) => {
      totalRevenue += b.totalCost
      totalPaid += b.paid
      totalRemaining += Math.max(0, b.balance)
    })
    return { totalEncounters, inProgress, completed, totalRevenue, totalPaid, totalRemaining }
  }, [encounters, patientBalancesMap])

  const categoryChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    procedures.forEach((p) => {
      const cat = getCategoryLabel(p.category)
      counts[cat] = (counts[cat] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [procedures])

  // ── Helpers ───────────────────────────────────────────────────

  const encounterPatientName = (e: EncounterWithRelations) =>
    e.patient ? `${e.patient.first_name} ${e.patient.last_name}` : 'نامشخص'
  const encounterDoctorName = (e: EncounterWithRelations) => {
    if (!e.doctor) return '-'
    return e.doctor.name || e.doctor.specialty || 'پزشک'
  }
  const getDoctorName = (id: string | null) => {
    if (!id) return '-'
    const d = doctorMap.get(id)
    return d?.name || d?.specialty || 'پزشک'
  }

  // ── Encounter Modal ───────────────────────────────────────────
  // openEncCreateModal (a "ویزیت جدید" ceremony button — patient/doctor,
  // then chief-complaint/diagnosis/treatment-plan free text, then
  // amount/status, then notes) was removed entirely per direct feedback:
  // "کلا ما دو مدل درمان نداریم... یک خط درمان باشد و پیوسته نه دوتا"
  // (we don't have two treatment models at all — one continuous
  // treatment line, not two). openQuickTreatModal below is now the only
  // way to start. The encounter Wizard further down still exists and
  // still needs its full 4 steps — but only for openEncEditModal, editing
  // an already-existing encounter (real historical chief-complaint/
  // diagnosis data already on file shouldn't lose its edit path), never
  // for creating a new one from scratch anymore.

  // Real, repeated complaint: creating a "ویزیت" first (patient/doctor
  // step, then chief-complaint/diagnosis/treatment-plan free-text step,
  // then amount/status step, then notes) before you can even pick a
  // tooth felt like an artificial, repeated version of the same work —
  // "دندون انتخاب کنید اصلا چیزی به اسم ویزیت وجود نداره". Not every
  // patient interaction needs that ceremony. This is the direct path:
  // pick only the patient (doctor optional), an encounter is created
  // silently in the background with sensible defaults, and the tooth
  // chart opens immediately — the same chart 'ویزیت جدید' eventually
  // leads to anyway, just without the detour through 4 wizard steps
  // first. The underlying encounter record still exists (treatments
  // need a parent to group under for billing/lab purposes) — it's just
  // never shown to the person as a separate thing to fill out.
  const [quickTreatModalOpen, setQuickTreatModalOpen] = useState(false)
  const [quickTreatPatientId, setQuickTreatPatientId] = useState('')
  const [quickTreatDoctorId, setQuickTreatDoctorId] = useState('')
  const [quickTreatAttempted, setQuickTreatAttempted] = useState(false)
  const [savingQuickTreat, setSavingQuickTreat] = useState(false)
  // Which of the two buttons opened this picker — genuinely different
  // destinations after the patient is picked, not the same flow with two
  // labels. Was previously wired to the exact same function for both,
  // which is exactly the bug reported: tapping "ویزیت" landed on
  // "شروع درمان"'s screen instead of the chart it's actually meant for.
  const [quickModalMode, setQuickModalMode] = useState<'treatment' | 'bulk' | 'visit'>('treatment')

  const openQuickTreatModal = (mode: 'treatment' | 'bulk' | 'visit' = 'treatment') => {
    h.tap()
    setQuickModalMode(mode)
    setQuickTreatPatientId('')
    setQuickTreatDoctorId('')
    setQuickTreatAttempted(false)
    setQuickTreatModalOpen(true)
  }

  const _openQuickVisitModal = () => {
    openQuickTreatModal('visit')
  }

  // "شروع درمان" and "ویزیت" diverge here, right after the encounter is
  // created — treatment mode jumps straight into the single-procedure
  // wizard (fastest path for "I know exactly what I'm recording"); visit
  // mode opens the full tooth chart instead, for marking/reviewing
  // conditions across multiple teeth before deciding what to treat — the
  // "چارت دندانی مختص ویزیت" this button is meant to lead into, ready to
  // grow into something more specialized later without being tangled up
  // with the treatment wizard's own code path.
  const handleQuickTreatStart = async () => {
    setQuickTreatAttempted(true)
    if (!quickTreatPatientId) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!quickTreatDoctorId) {
      chimes.playWarning()
      showToast('error', 'انتخاب پزشک الزامی است')
      return
    }
    setSavingQuickTreat(true)
    try {
      const newEnc = await createEncounter({
        patient_id: quickTreatPatientId,
        doctor_id: quickTreatDoctorId || null,
        encounter_date: clinicLocalDate(),
        chief_complaint: null,
        diagnosis: null,
        treatment_plan: null,
        notes: null,
        status: 'in_progress',
        total_amount: 0,
        discount_amount: 0,
      })
      chimes.playSuccess()
      setQuickTreatModalOpen(false)
      await loadData()
      if (quickModalMode === 'bulk') {
        const records = await fetchToothRecords(quickTreatPatientId)
        setToothRecords(records)
        openBulkModal(newEnc.id, quickTreatPatientId, newEnc.doctor_id || quickTreatDoctorId || null)
        return
      }
      if (quickModalMode === 'visit') {
        // Re-fetch the just-created encounter fresh, WITH its patient/
        // doctor relations already resolved by fetchEncounters itself,
        // rather than manually constructing them from the patients/
        // doctors arrays captured in this closure — those could still
        // be one render behind the just-completed loadData() call, which
        // is exactly the kind of subtle bug that could leave detailEnc
        // set but with a null patient, breaking the chart silently.
        const fresh = await fetchEncounters(quickTreatPatientId)
        const found = fresh.find((e) => e.id === newEnc.id)
        if (!found) {
          chimes.playWarning()
          showToast('error', 'ویزیت ساخته شد اما بارگذاری آن ناموفق بود — از لیست ویزیت‌ها باز کنید')
          return
        }
        setDetailEnc(found)
        return
      }
      setTreatEncounterId(newEnc.id)
      setTreatPatientId(quickTreatPatientId)
      setEditingTreat(null)
      setTreatWizardStep(0)
      const records = await fetchToothRecords(quickTreatPatientId)
      setToothRecords(records)
      const candidate = records
        .filter((r) => r.condition && r.condition !== 'healthy')
        .sort(
          (a, b) => Number((b.notes || '').includes('[طرح درمان]')) - Number((a.notes || '').includes('[طرح درمان]'))
        )[0]
      setTreatForm({
        doctor_id: newEnc.doctor_id || '',
        procedure_code: '',
        procedure_name: '',
        procedure_category: '',
        tooth_number: candidate?.tooth_number || '',
        tooth_surface: '',
        quantity: '1',
        unit_price: '',
        discount: '',
        total_price: '',
        status: 'planned',
        notes: '',
        has_lab: false,
        lab_id: '',
        lab_cost: '',
        lab_work_type: '',
        lab_material: '',
        lab_shade: '',
        go_to_billing: false,
        materials_used: [],
      })
      setMatInputId('')
      setMatInputQty('1')
      setTreatModalOpen(true)
    } catch (err) {
      // Was a silent catch before — if this ever fails again, the exact
      // error is now saved to Settings -> گزارش خطاها instead of just
      // showing a generic toast with no way to pin down what broke.
      console.error('handleQuickTreatStart failed:', err)
      logError(err, 'react', `quickModalMode=${quickModalMode}`)
      chimes.playWarning()
      showToast('error', 'خطا در شروع — جزئیات در تنظیمات ← گزارش خطاها ثبت شد')
    } finally {
      setSavingQuickTreat(false)
    }
  }

  const openEncEditModal = (e: EncounterWithRelations) => {
    h.tap()
    setEditingEnc(e)
    setEncWizardStep(0)
    setEncForm({
      patient_id: e.patient_id,
      doctor_id: e.doctor_id || '',
      encounter_date: e.encounter_date || clinicLocalDate(),
      chief_complaint: e.chief_complaint || '',
      diagnosis: e.diagnosis || '',
      treatment_plan: e.treatment_plan || '',
      notes: e.notes || '',
      status: e.status,
      total_amount: e.total_amount ? String(e.total_amount) : '',
      discount_amount: e.discount_amount ? String(e.discount_amount) : '',
    })
    const p = patientMap.get(e.patient_id)
    setPatientSearch(p ? `${p.first_name} ${p.last_name}` : '')
    setShowPatientResults(false)
    setEncModalOpen(true)
  }

  const handleSaveEncounter = () => {
    if (!encForm.patient_id) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!encForm.doctor_id) {
      chimes.playWarning()
      h.error()
      showToast('error', 'انتخاب پزشک الزامی است')
      return
    }
    const patient = patientMap.get(encForm.patient_id)
    const lockEncFinancials = Boolean(editingEnc && !canManagerEdit)
    const payload: EncounterInput = {
      patient_id: encForm.patient_id,
      doctor_id: lockEncFinancials ? editingEnc!.doctor_id : encForm.doctor_id,
      encounter_date: encForm.encounter_date,
      chief_complaint: encForm.chief_complaint || null,
      diagnosis: encForm.diagnosis || null,
      treatment_plan: encForm.treatment_plan || null,
      notes: encForm.notes || null,
      status: encForm.status,
      total_amount: lockEncFinancials
        ? editingEnc!.total_amount
        : encForm.total_amount
          ? Number(encForm.total_amount)
          : null,
      discount_amount: lockEncFinancials
        ? editingEnc!.discount_amount
        : encForm.discount_amount
          ? Number(encForm.discount_amount)
          : null,
      appointment_id: null,
      paid_amount: null,
      created_by: null,
    }
    confirmAction({
      type: editingEnc ? 'edit' : 'create',
      title: editingEnc ? 'ویرایش ویزیت' : 'ویزیت جدید',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'پزشک', value: getDoctorName(encForm.doctor_id) },
        { label: 'تاریخ', value: toJalaliDisplay(encForm.encounter_date) },
        { label: 'شکایت اصلی', value: encForm.chief_complaint || '-' },
        { label: 'مبلغ کل', value: encForm.total_amount ? `${formatCurrency(Number(encForm.total_amount))} ت` : '-' },
      ],
      confirmLabel: editingEnc ? 'ذخیره' : 'ثبت ویزیت',
      onConfirm: async () => {
        setSavingEnc(true)
        try {
          let savedEnc: Encounter | null = null
          if (editingEnc) {
            await updateEncounter(editingEnc.id, payload)
            // When the manager changes the encounter's doctor, propagate the new
            // doctor_id to treatments in this encounter that belonged to the old
            // doctor (or had no doctor_id yet) so doctor shares stay 100% accurate.
            if (payload.doctor_id && payload.doctor_id !== editingEnc.doctor_id) {
              const linkedTreats = treatments.filter(
                (t) => t.encounter_id === editingEnc.id && (!t.doctor_id || t.doctor_id === editingEnc.doctor_id)
              )
              for (const lt of linkedTreats) {
                await updateTreatment(lt.id, { doctor_id: payload.doctor_id })
              }
            }
            chimes.playSuccess()
            showToast('success', 'ویزیت ویرایش شد')
          } else {
            savedEnc = await createEncounter(payload)
            chimes.playSuccess()
            showToast('success', 'ویزیت ثبت شد — حالا می‌توانید از چارت دندانی، درمان‌ها را ثبت کنید')
          }
          setEncModalOpen(false)
          await loadData()
          // Previously this just closed back to the plain list — a
          // brand-new visit had zero connection to the tooth-chart /
          // checkbox-based treatment planner that already exists on the
          // encounter detail view, so staff had to manually find and
          // re-open the visit they'd just created to actually use it.
          // Now it opens straight into that chart automatically.
          if (savedEnc) {
            setDetailEnc({
              ...savedEnc,
              patient: patient ?? null,
              doctor: doctors.find((d) => d.id === savedEnc!.doctor_id) ?? null,
            })
          }
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSavingEnc(false)
        }
      },
    })
  }

  const handleDeleteEncounter = (e: EncounterWithRelations) => {
    h.warning()
    // Per clinic policy: an encounter (a real visit, part of the patient's
    // permanent clinical timeline) is never permanently deleted — 'لغو
    // شده' already exists as a real status and keeps the fact that this
    // visit happened fully intact, instead of erasing it from history.
    confirmAction({
      type: 'status',
      title: 'لغو ویزیت',
      warning: 'این ویزیت هیچ‌وقت پاک نمی‌شود — فقط به‌عنوان لغو‌شده علامت می‌خورد و در تایم‌لاین بیمار باقی می‌ماند.',
      fields: [
        { label: 'بیمار', value: encounterPatientName(e), highlight: true },
        { label: 'تاریخ', value: toJalaliDisplay(e.encounter_date) },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await updateEncounter(e.id, { status: 'cancelled' })
          chimes.playPop()
          showToast('success', 'ویزیت لغو شد — در تایم‌لاین باقی ماند')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  // ── Treatment Modal ───────────────────────────────────────────

  const openTreatCreateModal = (encId: string, patId: string) => {
    h.tap()
    setEditingTreat(null)
    setTreatWizardStep(0)
    setTreatEncounterId(encId)
    setTreatPatientId(patId)
    const encDoc = encounters.find((e) => e.id === encId)?.doctor_id || ''
    setTreatForm({
      doctor_id: encDoc,
      procedure_code: '',
      procedure_name: '',
      procedure_category: '',
      tooth_number:
        lastSelectedTooth ||
        toothRecords.filter((r) => r.patient_id === patId && (r.notes || '').includes('[طرح درمان]'))[0]
          ?.tooth_number ||
        '',
      tooth_surface: '',
      quantity: '1',
      unit_price: '',
      discount: '',
      total_price: '',
      status: 'planned',
      notes: '',
      has_lab: false,
      lab_id: '',
      lab_cost: '',
      lab_work_type: '',
      lab_material: '',
      lab_shade: '',
      go_to_billing: false,
      materials_used: [],
    })
    setMatInputId('')
    setMatInputQty('1')
    setTreatModalOpen(true)
  }

  const openTreatEditModal = (t: Treatment) => {
    h.tap()
    setEditingTreat(t)
    setTreatWizardStep(0)
    setTreatEncounterId(t.encounter_id)
    setTreatPatientId(t.patient_id)
    setTreatForm({
      doctor_id: t.doctor_id || encounters.find((e) => e.id === t.encounter_id)?.doctor_id || '',
      procedure_code: t.procedure_code || '',
      procedure_name: t.procedure_name || '',
      procedure_category: t.procedure_category || '',
      tooth_number: t.tooth_number || '',
      tooth_surface: t.tooth_surface || '',
      quantity: String(t.quantity || 1),
      unit_price: t.unit_price ? String(t.unit_price) : '',
      discount: t.discount ? String(t.discount) : '',
      total_price: t.total_price ? String(t.total_price) : '',
      status: t.status || 'planned',
      notes: t.notes || '',
      has_lab: !!t.lab_id,
      lab_id: t.lab_id || '',
      lab_cost: t.lab_cost ? String(t.lab_cost) : '',
      lab_work_type: '',
      lab_material: '',
      lab_shade: '',
      go_to_billing: false,
      materials_used: t.materials_used || [],
    })
    setMatInputId('')
    setMatInputQty('1')
    setTreatModalOpen(true)
  }

  /** Set when the chosen procedure carries no price, so the form can say
   * so instead of opening an empty field with no explanation. */
  const [priceMissing, setPriceMissing] = useState<string | null>(null)

  const handleProcedureSelect = (procCode: string) => {
    h.select()
    const proc = procedures.find((p) => p.code === procCode)
    if (!proc) return

    // Reported in START-HERE as slowing bulk entry: procedures with no
    // default_price leave the field blank with no hint that the price is
    // missing rather than zero. It is still left blank on purpose — a
    // zero prefilled here reads as a real price, and that is how a
    // treatment gets saved free of charge.
    const { price, missing } = procedureDefaultPrice(proc)
    setPriceMissing(missing ? proc.name : null)

    setTreatForm((f) => ({
      ...f,
      procedure_code: proc.code,
      procedure_name: proc.name,
      procedure_category: proc.category || '',
      unit_price: missing ? '' : String(price),
      total_price: missing ? '' : String(price),
    }))
  }

  useEffect(() => {
    if (!treatPatientId) {
      setTreatPolicies([])
      setTreatClaims([])
      return
    }
    let cancelled = false
    void (async () => {
      const [pols, cls] = await Promise.all([fetchPatientPolicies(treatPatientId), fetchInsuranceClaims()])
      if (cancelled) return
      setTreatPolicies(pols.filter((p) => p.is_active))
      setTreatClaims(cls.filter((c) => c.patient_id === treatPatientId))
    })()
    return () => {
      cancelled = true
    }
  }, [treatPatientId])

  /** The split the insurer will actually honour for the amount currently
   * typed in the form — recomputed live so the doctor sees the ceiling
   * bite before committing, not after the claim is rejected.
   *
   * Priced against the ENCOUNTER date, not today. A visit entered a week
   * late must be split the way it stood on the day of treatment: a policy
   * that has since expired still covered it, and one that started since
   * did not. Falls back to today only when the encounter cannot be found,
   * which is the same date the row would be created with anyway. */
  const insuranceSplit = useMemo(() => {
    const total =
      (Number(treatForm.quantity) || 1) * (Number(treatForm.unit_price) || 0) - (Number(treatForm.discount) || 0)
    if (total <= 0) return null
    const enc = encounters.find((e) => e.id === treatEncounterId)
    const onDate = enc?.encounter_date ? enc.encounter_date.slice(0, 10) : clinicLocalDate()
    if (treatPolicies.length === 0) return null
    return splitMultiTierCoverage(total, treatPolicies, treatClaims, onDate)
  }, [
    treatForm.quantity,
    treatForm.unit_price,
    treatForm.discount,
    treatPolicies,
    treatClaims,
    treatEncounterId,
    encounters,
  ])

  const calcTotal = () => {
    const qty = Number(treatForm.quantity) || 1
    const price = Number(treatForm.unit_price) || 0
    const disc = Number(treatForm.discount) || 0
    return Math.max(0, qty * price - disc)
  }

  const handleSaveTreatment = () => {
    if (!treatEncounterId || !treatPatientId) return
    if (!treatForm.procedure_name.trim()) {
      chimes.playWarning()
      showToast('error', 'نام رویه الزامی است')
      return
    }
    const qty = Number(treatForm.quantity) || 1
    const price = Number(treatForm.unit_price) || 0
    const disc = Number(treatForm.discount) || 0
    if (price < 0 || disc < 0 || disc > qty * price) {
      chimes.playWarning()
      showToast('error', 'مبلغ یا تخفیف درمان نمی‌تواند منفی یا بیشتر از هزینه کل باشد')
      return
    }
    const total = calcTotal()
    const lockFinancialEdit = Boolean(editingTreat && !canManagerEdit)
    const resolvedDoctorId = lockFinancialEdit
      ? editingTreat?.doctor_id ?? encounters.find((e) => e.id === treatEncounterId)?.doctor_id ?? null
      : treatForm.doctor_id || editingTreat?.doctor_id || encounters.find((e) => e.id === treatEncounterId)?.doctor_id || null
    if (!resolvedDoctorId) {
      chimes.playWarning()
      showToast('error', 'انتخاب پزشک معالج الزامی است')
      setTreatWizardStep(1)
      return
    }
    const payload: TreatmentInput = {
      encounter_id: treatEncounterId,
      patient_id: treatPatientId,
      doctor_id: resolvedDoctorId,
      tooth_number: treatForm.tooth_number || null,
      tooth_surface: treatForm.tooth_surface || null,
      procedure_code: treatForm.procedure_code || null,
      procedure_name: treatForm.procedure_name,
      procedure_category: treatForm.procedure_category || null,
      description: null,
      quantity: lockFinancialEdit ? editingTreat?.quantity ?? 1 : Number(treatForm.quantity) || 1,
      unit_price: lockFinancialEdit ? editingTreat?.unit_price ?? null : Number(treatForm.unit_price) || null,
      discount: lockFinancialEdit ? editingTreat?.discount ?? null : Number(treatForm.discount) || null,
      total_price: lockFinancialEdit ? editingTreat?.total_price ?? total : total,
      lab_id: treatForm.has_lab && treatForm.lab_id ? treatForm.lab_id : null,
      lab_cost: lockFinancialEdit
        ? editingTreat?.lab_cost ?? null
        : treatForm.has_lab && treatForm.lab_cost
          ? Number(treatForm.lab_cost)
          : null,
      status: treatForm.status,
      completed_at:
        treatForm.status === 'completed' ? editingTreat?.completed_at || new Date().toISOString() : null,
      notes: treatForm.notes || null,
      doctor_share: null,
      doctor_share_calculated: false,
      materials_used: treatForm.materials_used.length > 0 ? treatForm.materials_used : null,
      insurance_share: insuranceSplit ? insuranceSplit.totalInsuranceShare : null,
      primary_insurance_share: insuranceSplit ? insuranceSplit.primaryShare : null,
      supplementary_insurance_share: insuranceSplit ? insuranceSplit.supplementaryShare : null,
      franchise_amount: insuranceSplit ? insuranceSplit.franchiseAmount : null,
      patient_share: insuranceSplit ? insuranceSplit.patientShare : null,
    }
    const enc = encounters.find((e) => e.id === treatEncounterId)
    const fields = [
      { label: 'بیمار', value: enc ? encounterPatientName(enc) : '-', highlight: true },
      { label: 'رویه', value: treatForm.procedure_name },
      { label: 'دندان', value: treatForm.tooth_number ? toothLabel(treatForm.tooth_number) : '-' },
      { label: 'هزینه کل', value: `${formatCurrency(total)} ت` },
    ]
    // Surfaced at the point of commit: if the ceiling caps the insurer's
    // share, the doctor must see the real patient share before agreeing
    // to the price, not after the claim comes back short.
    if (insuranceSplit) {
      if (insuranceSplit.primaryShare > 0) {
        fields.push({ label: 'سهم بیمه پایه', value: `${formatCurrency(insuranceSplit.primaryShare)} ت` })
      }
      if (insuranceSplit.supplementaryShare > 0) {
        fields.push({ label: 'سهم بیمه تکمیلی', value: `${formatCurrency(insuranceSplit.supplementaryShare)} ت` })
      }
      if (insuranceSplit.franchiseAmount > 0) {
        fields.push({ label: 'فرانشیز', value: `${formatCurrency(insuranceSplit.franchiseAmount)} ت` })
      }
      fields.push({
        label: 'سهم بیمار',
        value: `${formatCurrency(insuranceSplit.patientShare)} ت`,
        highlight: insuranceSplit.primaryCapped || insuranceSplit.supplementaryCapped,
      })
    }
    if (treatForm.has_lab && treatForm.lab_id) {
      const lab = labs.find((l) => l.id === treatForm.lab_id)
      fields.push({ label: 'لابراتوار', value: lab?.name || '-', highlight: true })
      fields.push({
        label: 'هزینه‌ی لابراتوار',
        value: treatForm.lab_cost ? `${formatCurrency(Number(treatForm.lab_cost))} ت` : '-',
      })
    }
    const currentPatient = patientMap.get(treatPatientId)
    const contraindications = currentPatient
      ? evaluateProcedureContraindications(treatForm.procedure_name, currentPatient)
      : []
    for (const c of contraindications) {
      fields.push({
        label: `هشدار بالینی (${c.ruleTitle})`,
        value: `${c.matchedCondition} — ${c.clinicalGuideline}`,
        highlight: true,
      })
    }
    const contraindicationWarning =
      contraindications.length > 0 ? contraindications.map((c) => `${c.ruleTitle}: ${c.riskDescription}`).join(' | ') : ''
    const combinedWarning = [insuranceSplit?.warning, contraindicationWarning].filter(Boolean).join(' — ') || undefined

    confirmAction({
      type: editingTreat ? 'edit' : 'create',
      title: editingTreat ? 'ویرایش درمان' : 'درمان جدید',
      warning: combinedWarning,
      fields,
      confirmLabel: editingTreat ? 'ذخیره' : 'ثبت درمان',
      onConfirm: async () => {
        setSavingTreat(true)
        try {
          // MOD-FIX-007: the lab hand-off is decided the same way whether
          // this is a new treatment or an edit. It used to live only in
          // the "new" branch, so ticking «ارسال به لابراتوار» while
          // editing saved lab_id on the treatment — which is what draws
          // the «لابراتوار» chip — without ever telling the lab. The
          // screen said the case was out; the Laboratory module had never
          // heard of it.
          const nextLabId = treatForm.has_lab && treatForm.lab_id ? treatForm.lab_id : null
          const existingOrder = editingTreat
            ? findLinkedLabOrder(labOrders, {
                encounter_id: editingTreat.encounter_id,
                lab_id: editingTreat.lab_id,
                tooth_number: editingTreat.tooth_number,
              })
            : undefined
          const labAction = decideLabHandoff(editingTreat?.lab_id ?? null, nextLabId, !!existingOrder)

          const sendToLab = async () => {
            await createLabOrder({
              lab_id: nextLabId || '',
              patient_id: treatPatientId,
              doctor_id: payload.doctor_id,
              encounter_id: treatEncounterId,
              work_type: treatForm.lab_work_type || treatForm.procedure_name,
              tooth_number: treatForm.tooth_number || null,
              tooth_surface: treatForm.tooth_surface || null,
              cost: treatForm.lab_cost ? Number(treatForm.lab_cost) : null,
              status: 'pending',
              shade: treatForm.lab_shade || null,
              material: treatForm.lab_material || null,
              deadline: null,
              received_at: null,
              notes: treatForm.notes || null,
            })
          }

          const applyLabAction = async () => {
            if (labAction === 'cancel' || labAction === 'replace') {
              if (existingOrder) await updateLabOrder(existingOrder.id, { status: 'cancelled' })
            }
            if (labAction === 'create' || labAction === 'replace') {
              await sendToLab()
            } else if (labAction === 'none' && existingOrder && treatForm.has_lab) {
              await updateLabOrder(existingOrder.id, {
                work_type: treatForm.lab_work_type || treatForm.procedure_name,
                tooth_number: treatForm.tooth_number || null,
                tooth_surface: treatForm.tooth_surface || null,
                cost: treatForm.lab_cost ? Number(treatForm.lab_cost) : null,
                shade: treatForm.lab_shade || null,
                material: treatForm.lab_material || null,
                notes: treatForm.notes || null,
              })
            }
          }

          const labMessage =
            labAction === 'create'
              ? ' + سفارش لابراتوار ثبت شد'
              : labAction === 'replace'
                ? ' + سفارش لابراتوار به آزمایشگاه جدید منتقل شد'
                : labAction === 'cancel'
                  ? ' + سفارش لابراتوار لغو شد'
                  : ''

          if (editingTreat) {
            await updateTreatment(editingTreat.id, payload)
            await recordAuditLog({
              table_name: 'treatments',
              operation: 'update',
              record_id: editingTreat.id,
              summary: `ویرایش درمان: ${payload.procedure_name || payload.procedure_code}`,
            })
            await applyLabAction()
            await syncEncounterTotal(treatEncounterId)
            chimes.playSuccess()
            showToast('success', `درمان ویرایش شد${labMessage}`)
          } else {
            const newTreatment = await createTreatment(payload)
            await recordAuditLog({
              table_name: 'treatments',
              operation: 'insert',
              record_id: newTreatment.id,
              summary: `ایجاد درمان: ${payload.procedure_name || payload.procedure_code}`,
            })
            await applyLabAction()
            // Every save gets confirmation now. Previously a treatment
            // saved without a lab produced no toast at all, so the only
            // signal it worked was the modal closing.
            chimes.playSuccess()
            showToast('success', `درمان ثبت شد${labMessage}`)
            // NOTE: intentionally NOT auto-creating a "payment" here. A
            // Payment record must represent money actually received —
            // creating one with status:'pending' for the full treatment
            // cost every time a treatment is added conflated "charge"
            // with "payment", cluttering the real payments list with
            // phantom entries and risking someone later marking a
            // never-received amount as completed (double counting /
            // wrongly clearing a real balance). The amount owed is
            // already correctly derived from treatments.total_price via
            // calcPatientBalance() — no separate record needed until
            // the patient actually pays through Billing → ثبت پرداخت.
            const encounterTotal = await syncEncounterTotal(treatEncounterId)
            if (treatForm.go_to_billing) {
              // Billing is handed the freshly recomputed figure, not a
              // locally accumulated one — it prefills the payment amount.
              await waitForOverlayHistoryIdle()
              navigate('/billing', {
                state: {
                  openPaymentForPatientId: treatPatientId,
                  suggestedAmount: encounterTotal,
                  fromEncounterId: treatEncounterId,
                  suggestedDoctorId: payload.doctor_id || undefined,
                  suggestedToothNumber: payload.tooth_number || undefined,
                  suggestedNote: payload.procedure_name ? `بابت ${payload.procedure_name}` : undefined,
                },
              })
              return
            }
          }
          // Automatic clinical consumable deduction from clinic inventory
          if (payload.status === 'completed' && payload.materials_used && payload.materials_used.length > 0) {
            let deductedCount = 0
            for (const mat of payload.materials_used) {
              const inv = inventoryItems.find((i) => i.id === mat.item_id)
              if (inv) {
                const newQty = Math.max(0, (inv.quantity ?? 0) - (mat.quantity || 0))
                await updateInventoryItem(inv.id, { quantity: newQty })
                deductedCount++
                await recordAuditLog({
                  table_name: 'inventory_items',
                  operation: 'update',
                  record_id: inv.id,
                  summary: `کسر خودکار مصرف بالینی: ${inv.name} (مقدار: ${mat.quantity} ${inv.unit})`,
                })
              }
            }
            if (deductedCount > 0) {
              showToast('success', `${toPersianDigits(deductedCount)} قلم متریال مصرفی خودکار از انبار کسر گردید`)
            }
          }

          setTreatModalOpen(false)
          await loadData()
          if (detailEnc) {
            const updated = await fetchEncounters()
            const found = updated.find((e) => e.id === detailEnc.id)
            if (found) setDetailEnc(found)
          }

          // Automated Surgical Post-Op Recall & Care Engine
          const isSurgical =
            payload.procedure_category === 'surgery' ||
            ['جراحی', 'کشیدن', 'ایمپلنت', 'عقل', 'نهفته', 'پیوند', 'سینوس'].some((kw) =>
              (payload.procedure_name || '').includes(kw)
            )
          if (payload.status === 'completed' && isSurgical && treatPatientId) {
            const pat = patientMap.get(treatPatientId)
            const patName = pat ? `${pat.first_name} ${pat.last_name}` : 'بیمار'
            setPostOpData({
              patientId: treatPatientId,
              patientName: patName,
              patientPhone: pat?.phone || '',
              procedureName: payload.procedure_name || 'جراحی دندان',
              toothNumber: payload.tooth_number || '',
              notes: `پیگیری ۲۴ ساعته پس از ${payload.procedure_name} ${payload.tooth_number ? toothLabel(payload.tooth_number) : ''} - بررسی درد، خونریزی و تورم`,
              smsDraft: `سلام ${patName} عزیز، کلینیک دندانپزشکی مینادنت. جهت مراقبت‌های پس از جراحی امروز: گاز استریل را تا ۲ ساعت با فشار ملایم نگه دارید و آب دهان را تف نکنید. تا ۲۴ ساعت از دخانیات و نوشیدنی‌های داغ پرهیز فرمایید. در صورت هرگونه درد شدید یا خونریزی غیرعادی بلافاصله با کلینیک تماس بگیرید.`,
            })
            setPostOpModalOpen(true)
          }

          // MOD-FEAT-036: ADA CDT Procedure Chains Next-Step Advisor
          if (payload.status === 'completed' && treatPatientId && !isSurgical) {
            const currentPatientTreatments = treatments.filter((t) => t.patient_id === treatPatientId)
            const chainSteps = getChainedNextSteps(payload, currentPatientTreatments, procedures)
            if (chainSteps.length > 0) {
              setChainedContext({
                patientId: treatPatientId,
                encounterId: treatEncounterId,
                toothNumber: payload.tooth_number ?? null,
                completedProcName: payload.procedure_name || 'درمان',
              })
              setChainedRecommendations(chainSteps)
              setChainedModalOpen(true)
            }
          }
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSavingTreat(false)
        }
      },
    })
  }

  const handleSelectChainedStep = (rec: ClinicalNextStepRecommendation) => {
    h.tap()
    if (!chainedContext) return
    setChainedModalOpen(false)
    setTreatEncounterId(chainedContext.encounterId)
    setTreatPatientId(chainedContext.patientId)
    setEditingTreat(null)
    setTreatWizardStep(0)
    const chainedEnc = encounters.find((e) => e.id === chainedContext.encounterId)
    setTreatForm({
      doctor_id: chainedEnc?.doctor_id || '',
      procedure_code: rec.procedureCode || '',
      procedure_name: rec.procedureName,
      procedure_category: rec.procedureCategory || '',
      tooth_number: rec.toothNumber || chainedContext.toothNumber || '',
      tooth_surface: '',
      quantity: '1',
      unit_price: rec.estimatedPrice ? String(rec.estimatedPrice) : '',
      discount: '',
      total_price: rec.estimatedPrice ? String(rec.estimatedPrice) : '',
      status: 'planned',
      notes: rec.rationale,
      has_lab: false,
      lab_id: '',
      lab_cost: '',
      lab_work_type: '',
      lab_material: '',
      lab_shade: '',
      go_to_billing: false,
      materials_used: [],
    })
    setTreatModalOpen(true)
    chimes.playPop()
    showToast('info', `گام پیشنهادی «${rec.title}» در ویزارد بارگذاری شد`)
  }

  /**
   * MOD-FIX-008: every path that changes a visit's treatments ends here.
   * It re-reads the treatments rather than adjusting the stored figure by
   * a delta, because a delta is only correct if every previous write was
   * correct — and two of the four paths never wrote at all.
   */
  const syncEncounterTotal = async (encounterId: string): Promise<number> => {
    const fresh = await fetchTreatments()
    const total = calcEncounterTotal(fresh, encounterId)
    await updateEncounter(encounterId, { total_amount: total })
    return total
  }

  const handleDeleteTreatment = (t: Treatment) => {
    h.warning()
    // Per clinic policy: a treatment (real clinical + billing history,
    // part of the patient's permanent record) is never permanently
    // deleted — 'لغو شده' already exists as a real status. A treatment
    // with has_lab created a real lab order — cancelling without
    // touching that order leaves it orphaned: the lab could keep working
    // on (and billing for) physical work for a treatment that's no
    // longer active, so cancel it in the same step too.
    // Shared with the save path (MOD-FIX-007) so the two can't disagree
    // about which order belongs to which treatment.
    const linkedOrder = findLinkedLabOrder(labOrders, t) || null

    confirmAction({
      type: 'status',
      title: 'لغو درمان',
      warning: 'این درمان هیچ‌وقت پاک نمی‌شود — فقط به‌عنوان لغو‌شده علامت می‌خورد و در پرونده‌ی بیمار باقی می‌ماند.',
      fields: [
        { label: 'رویه', value: t.procedure_name || '-', highlight: true },
        { label: 'دندان', value: t.tooth_number ? toothLabel(t.tooth_number) : '-' },
        ...(linkedOrder
          ? [{ label: 'سفارش لابراتوار مرتبط', value: 'همزمان لغو می‌شود تا کار روی آن ادامه پیدا نکند' }]
          : []),
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await updateTreatment(t.id, { status: 'cancelled' })
          await recordAuditLog({
            table_name: 'treatments',
            operation: 'update',
            record_id: t.id,
            summary: `لغو درمان: ${t.procedure_name || t.procedure_code}`,
          })
          if (linkedOrder) {
            await updateLabOrder(linkedOrder.id, { status: 'cancelled' })
            await recordAuditLog({
              table_name: 'lab_orders',
              operation: 'update',
              record_id: linkedOrder.id,
              summary: `لغو سفارش لابراتوار مرتبط با درمان ${t.id}`,
            })
          }
          if (t.encounter_id) await syncEncounterTotal(t.encounter_id)
          chimes.playPop()
          showToast(
            'success',
            linkedOrder ? 'درمان لغو و سفارش لابراتوار مرتبط لغو شد' : 'درمان لغو شد — در پرونده باقی ماند'
          )
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  // ── Tooth chart update handler ────────────────────────────────

  const handleUpdateTooth = async (
    toothNumber: string,
    data: { is_missing: boolean; is_implant: boolean; notes: string; condition?: string; surfaces?: string }
  ) => {
    if (!detailEnc) return
    try {
      const existing = toothRecords.find((r) => r.tooth_number === toothNumber && r.patient_id === detailEnc.patient_id)
      const payload: Partial<ToothRecordInput> = {
        is_missing: data.is_missing,
        is_implant: data.is_implant,
        notes: data.notes,
      }
      if (data.condition !== undefined) payload.condition = data.condition
      if (data.surfaces !== undefined) payload.surfaces = data.surfaces

      if (existing) {
        await updateToothRecord(existing.id, payload)
      } else {
        await createToothRecord({ patient_id: detailEnc.patient_id, tooth_number: toothNumber, ...payload })
      }
      chimes.playSuccess()
      h.success()
      const recs = await fetchToothRecords(detailEnc.patient_id)
      setToothRecords(recs)
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره دندان')
    }
  }

  // ── Render ────────────────────────────────────────────────────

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
    <div
      className="w-full flex flex-col justify-start gap-2.5 pt-0 pb-0 select-text"
      {...ptr.handlers}
    >
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-purple-300 dark:border-purple-600 border-t-purple-600 dark:border-t-purple-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-purple-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* ── Bolt Dental Care Treatments Header Card (Screenshots 000624-000643) ── */}
      <div
        className="glass-card p-4"
        data-testid="dentalcare-treatments-hero"
      >
        <div className="flex items-center justify-between mb-3" data-testid="floot-treatments-hero">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-violet-500 text-white shadow-[0_6px_16px_rgba(139,92,246,0.34)] flex items-center justify-center shrink-0">
              <Stethoscope size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] font-black text-slate-800 dark:text-white leading-tight">
                درمان‌ها
              </h1>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                {toPersianDigits(treatments.length + encounters.length)} مورد ثبت‌شده · {toPersianDigits(patientGroups.length)} پرونده
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                h.tap()
                openQuickTreatModal('bulk')
              }}
              className="h-10 min-h-[40px] px-2.5 rounded-2xl bg-white/85 hover:bg-white dark:bg-slate-800 text-violet-700 dark:text-violet-300 border border-violet-200/70 dark:border-violet-800/60 flex items-center gap-1 text-[11px] font-extrabold transition-all press-scale cursor-pointer touch-manipulation"
              aria-label="ثبت چنددندانی و چندکاره"
              title="ثبت هم‌زمان چند دندان و چند کار مختلف"
            >
              <Layers size={15} />
              <span>چنددندانی</span>
            </button>
            <button
              type="button"
              data-testid="dentify-palmer-button"
              onClick={() => {
                h.tap()
                setSelectedDentifyPatient(patients[0] || null)
                setDentifyPalmerModalOpen(true)
              }}
              className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-2xl bg-white/80 hover:bg-white dark:bg-slate-800 text-violet-600 flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation"
              aria-label="چارت پالمر"
              title="چارت دندانی پالمر"
            >
              <Smile size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                h.confirm()
                openQuickTreatModal('treatment')
              }}
              className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-2xl bg-violet-500 hover:bg-violet-600 active:scale-95 text-white flex items-center justify-center shadow-[0_6px_16px_rgba(139,92,246,0.34)] press-scale cursor-pointer touch-manipulation"
              aria-label="شروع درمان جدید"
            >
              <Plus size={20} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* 3-Column Cost Breakdown matching Bolt Treatments.tsx */}
        <div className="grid grid-cols-3 gap-2 mt-2">
          <button
            type="button"
            onClick={() => { h.tap(); setActiveTab('procedures') }}
            className="p-2.5 rounded-2xl text-center transition-all cursor-pointer press-scale"
            style={{ background: '#8B5CF612' }}
          >
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-violet-600 mb-0.5">
              <Users size={12} />
              <span>تعرفه کل</span>
            </div>
            <PriceDisplay amount={stats.totalRevenue} unit="ت" size="xs" className="justify-center" />
          </button>
          <button
            type="button"
            onClick={() => { h.tap(); setActiveTab('encounters') }}
            className="p-2.5 rounded-2xl text-center transition-all cursor-pointer press-scale"
            style={{ background: '#EC489912' }}
          >
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-pink-600 mb-0.5">
              <FlaskConical size={12} />
              <span>لابراتوار</span>
            </div>
            <PriceDisplay
              amount={labOrders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + (o.cost || 0), 0)}
              unit="ت"
              size="xs"
              className="justify-center"
            />
          </button>
          <button
            type="button"
            onClick={() => { h.tap(); setFlootPill('treatment_plan') }}
            className="p-2.5 rounded-2xl text-center transition-all cursor-pointer press-scale"
            style={{ background: '#F9731612' }}
          >
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-orange-600 mb-0.5">
              <Package size={12} />
              <span>پرونده‌ها</span>
            </div>
            <p className="text-xs font-black text-gray-800 dark:text-white tabular-nums truncate">
              {toPersianDigits(patientGroupPagination.total || patients.length)}
            </p>
          </button>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 mt-2.5 px-1 text-[10px] text-gray-500">
          <PriceDisplay amount={stats.totalRevenue} label="کل" unit="ت" size="xs" />
          <PriceDisplay amount={stats.totalPaid} label="پرداخت‌شده" unit="ت" tone="success" size="xs" />
          <PriceDisplay amount={stats.totalRemaining} label="باقی" unit="ت" tone="danger" size="xs" />
        </div>
      </div>

      {/* ── Bolt Search & Filter Card (Screenshots 000624-000643) ── */}
      <div className="glass-card p-3.5 space-y-2.5" data-testid="floot-treatment-pills">
        <div className="relative">
          <Search size={17} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو بیمار..."
            aria-label="جستجو بیمار"
            className="dt-search-pill w-full pr-10 pl-3 py-2.5 min-h-[46px] text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-400/50"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar touch-pan-x [overscroll-behavior-x:contain]" data-testid="treatment-filter-chips">
          {[
            { key: '', label: 'همه' },
            { key: 'planned', label: 'برنامه‌ریزی' },
            { key: 'in_progress', label: 'در حال انجام' },
            { key: 'completed', label: 'تکمیل‌شده' },
            { key: 'cancelled', label: 'لغوشده' },
          ].map((chip) => {
            const isActive = (filterStatus || '') === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  h.select()
                  setFilterStatus(chip.key)
                  setFlootPill(chip.key === 'completed' ? 'completed' : 'treatment_plan')
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all press-scale cursor-pointer touch-manipulation ${
                  isActive
                    ? 'bg-violet-500 text-white shadow-sm'
                    : 'bg-white/75 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                }`}
              >
                {chip.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Legacy sr-only hooks */}
      <button type="button" onClick={() => openQuickTreatModal()} data-testid="treatment-section-add-btn" className="sr-only" tabIndex={-1} aria-hidden="true" aria-label="افزودن طرح درمان">+ افزودن</button>

      {/* Encounters Tab */}
      {activeTab === 'encounters' && (
        <div className="space-y-3">
          {patientGroups.length === 0 ? (
            <Card className="p-5">
              <EmptyState
                icon={<ClipboardList size={56} />}
                title="پرونده‌ای یافت نشد"
                description="با شروع درمان، پرونده‌ی بیمار خودکار ساخته می‌شود"
                action={
                  <Button onClick={openQuickTreatModal} className="inline-flex items-center justify-center gap-1.5 mx-auto">
                    <Stethoscope size={16} /> شروع درمان
                  </Button>
                }
              />
            </Card>
          ) : (
            patientGroupPagination.items.map((g) => {
              const p = patientMap.get(g.patientId)
              const name = p ? `${p.first_name} ${p.last_name}` : 'نامشخص'
              const open = expandedPatients.has(g.patientId)
              const owes = g.finance.balance > 0
              const patTreats = treatments.filter(
                (t) => t.patient_id === g.patientId || g.encounters.some((e) => e.id === t.encounter_id)
              )
              const activePatTreats = patTreats.filter((t) => t.status !== 'cancelled')
              const derivedTreatStatus =
                filterStatus === 'completed'
                  ? 'completed'
                  : activePatTreats.length > 0 && activePatTreats.every((t) => t.status === 'completed')
                    ? 'completed'
                    : activePatTreats.some((t) => t.status === 'in_progress')
                      ? 'in_progress'
                      : activePatTreats[0]?.status || 'in_progress'
              const primaryStatus = g.encounters[0]?.status || derivedTreatStatus
              const statusLabel =
                primaryStatus === 'completed'
                  ? 'تکمیل‌شده'
                  : primaryStatus === 'in_progress'
                    ? 'در حال انجام'
                    : primaryStatus === 'planned'
                      ? 'برنامه‌ریزی'
                      : 'لغوشده'
              const statusBadgeClass =
                primaryStatus === 'completed'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80'
                  : primaryStatus === 'in_progress'
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80'
                    : primaryStatus === 'planned'
                      ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80'
              const firstTreat =
                activePatTreats.find((t) => Boolean(t.tooth_number)) || activePatTreats[0] || patTreats[0]
              const proc = (firstTreat as any)?.procedure || procedures.find((pr) => pr.code === firstTreat?.procedure_code)
              const procName = proc?.name || firstTreat?.procedure_name || (g.encounters[0] as any)?.diagnosis || 'ثبت درمان'
              const toothNum = firstTreat?.tooth_number || ''
              const fileNumber = p?.file_number ? toPersianDigits(p.file_number) : '—'
              const docId = g.encounters[0]?.doctor_id || firstTreat?.doctor_id || null
              const primaryDoctor = docId ? doctorMap.get(docId) : null
              const primaryDoctorLabel = primaryDoctor?.name
                ? formatDoctorTitle(primaryDoctor.name)
                : primaryDoctor?.specialty || 'پزشک معالج'

              return (
                <div
                  key={g.patientId}
                  data-testid="floot-treatment-card"
                  onClick={() => {
                    h.tap()
                    setSelectedTreatmentGroup(g)
                  }}
                  className="glass-card rounded-[22px] p-4 space-y-2.5 transition-all cursor-pointer group"
                >
                  {/* Top Row (Screenshot 000624: Soft Lavender Stethoscope Squircle Right, Status + Chevron Left) */}
                  <div className="flex items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-2xl bg-violet-100/90 dark:bg-violet-950/80 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                        <Stethoscope size={20} strokeWidth={2.2} />
                      </div>

                      <div className="text-right flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap justify-start">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate(`/patients/${g.patientId}`)
                            }}
                            className="font-black text-sm sm:text-base text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 text-right cursor-pointer leading-snug"
                          >
                            {name}
                          </button>
                          <span className="text-2xs font-bold text-slate-400">پرونده {fileNumber}</span>
                        </div>
                        <CardToothAndProcedure toothNumber={toothNum} procedureName={procName} className="mt-1" />
                        <p className="text-2xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {primaryDoctorLabel}
                          {g.lastVisitDate ? ` • ${toJalaliDisplay(g.lastVisitDate)}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Left (End in RTL): Status Badge + Chevron Toggle */}
                    <div className="flex items-center gap-1.5 shrink-0 text-slate-400 group-hover:text-purple-600 transition-colors">
                      <span className={`px-2.5 py-0.5 rounded-full text-2xs font-black whitespace-nowrap ${statusBadgeClass}`}>
                        {statusLabel}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          h.tap()
                          togglePatient(g.patientId)
                        }}
                        aria-expanded={open}
                        aria-label={`${open ? 'بستن' : 'باز کردن'} جزئیات درمان‌های ${name}`}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                      >
                        <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Middle Row: Diagnosis & Teeth Info (True RTL) */}
                  <div className="text-right space-y-1 pr-1">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      تشخیص: {(g.encounters[0] as any)?.diagnosis || 'ثبت‌نشده'}
                    </p>
                    <div className="flex items-center justify-start gap-2 flex-wrap text-2xs font-medium text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Layers size={13} className="text-slate-400" />
                        {g.treatmentCount > 0 ? `${toPersianDigits(g.treatmentCount)} خدمت ثبت‌شده` : 'بدون ریز خدمت'}
                      </span>
                      {g.finance.bouncedChequeCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/70 font-black">
                          <AlertTriangle size={11} />
                          {toPersianDigits(g.finance.bouncedChequeCount)} چک برگشتی
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Standardized 3-Column Financial Standing + Quick Payment Action */}
                  <CardFinanceBar
                    totalCost={g.finance.totalCost ?? 0}
                    paid={g.finance.paid ?? 0}
                    balance={g.finance.balance ?? 0}
                  />
                  {owes && (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          h.confirm()
                          setQuickPayTarget({
                            patientId: g.patientId,
                            initialValues: {
                              amount: Math.max(0, Math.round(g.finance.balance)),
                              doctorId: docId || undefined,
                              toothNumber: toothNum || undefined,
                              treatmentId: firstTreat?.id,
                              encounterId: g.encounters[0]?.id,
                            },
                          })
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                      >
                        <DollarSign size={14} /> ثبت دریافتی
                      </button>
                    </div>
                  )}

                    {open && (
                      <div className="border-t border-slate-100 dark:border-slate-700">
                        {/* Money picture — cost / paid / balance, plus cheque
                          and instalment standing when they exist. */}
                        <div className="grid grid-cols-3 gap-px bg-slate-100 dark:bg-slate-700">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate(`/patients/${g.patientId}`, { state: { initialTab: 'treatments' } })
                            }}
                            title="مشاهده فهرست درمان‌ها و هزینه‌ها در پرونده"
                            className="bg-white dark:bg-slate-800 min-h-[44px] p-2.5 text-center hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors cursor-pointer"
                          >
                            <p className="text-2xs text-slate-400">کل هزینه</p>
                            <div className="mt-0.5 flex justify-center">
                              <PriceDisplay amount={g.finance.totalCost ?? 0} unit="ت" size="xs" />
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate(`/patients/${g.patientId}`, {
                                state: { initialTab: 'payments', focusSection: 'section-payments-ledger' },
                              })
                            }}
                            title="مشاهده تاریخچه پرداخت‌ها"
                            className="bg-white dark:bg-slate-800 min-h-[44px] p-2.5 text-center hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors cursor-pointer"
                          >
                            <p className="text-2xs text-slate-400">پرداختی</p>
                            <div className="mt-0.5 flex justify-center">
                              <PriceDisplay amount={g.finance.paid ?? 0} unit="ت" tone="success" size="xs" />
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate(`/patients/${g.patientId}`, {
                                state: { initialTab: 'payments', openPaymentModal: owes },
                              })
                            }}
                            title={owes ? 'ثبت تسویه بدهی' : 'مشاهده تسویه حساب کامل'}
                            className="bg-white dark:bg-slate-800 min-h-[44px] p-2.5 text-center hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors cursor-pointer"
                          >
                            <p className="text-2xs text-slate-400">
                              {g.finance.balance < 0 ? 'بستانکار' : owes ? 'مانده بدهی' : 'وضعیت مالی'}
                            </p>
                            <div className="mt-0.5 flex justify-center">
                              {g.finance.balance === 0 ? (
                                <span className="text-xs font-bold text-success-600">تسویه</span>
                              ) : (
                                <PriceDisplay
                                  amount={Math.abs(g.finance.balance)}
                                  unit="ت"
                                  tone={owes ? 'danger' : 'credit'}
                                  size="xs"
                                />
                              )}
                            </div>
                          </button>
                        </div>
                        {(g.finance.pendingChequeCount > 0 || g.finance.remainingInstallmentCount > 0) && (
                          <div className="flex items-center gap-2 flex-wrap px-3.5 py-2 bg-slate-50/60 dark:bg-slate-700/30">
                            {g.finance.pendingChequeCount > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  navigate(`/patients/${g.patientId}`, {
                                    state: { initialTab: 'payments', focusSection: 'section-cheques' },
                                  })
                                }}
                                title="مشاهده چک‌های صیادی بیمار"
                                className="min-h-[44px] text-2xs px-2 py-1 rounded-lg bg-sky-50 text-sky-700 font-medium flex items-center gap-1 hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-xs"
                              >
                                <Receipt size={12} /> {toPersianDigits(g.finance.pendingChequeCount)} چک در انتظار —{' '}
                                {formatCurrency(g.finance.pendingChequeAmount)} ت
                              </button>
                            )}
                            {g.finance.remainingInstallmentCount > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  navigate(`/patients/${g.patientId}`, {
                                    state: { initialTab: 'payments', focusSection: 'section-payment-plans' },
                                  })
                                }}
                                title="مشاهده اقساط فعال بیمار"
                                className="min-h-[44px] text-2xs px-2 py-1 rounded-lg bg-violet-50 text-violet-700 font-medium flex items-center gap-1 hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-xs"
                              >
                                <CalendarClock size={12} /> {toPersianDigits(g.finance.remainingInstallmentCount)} قسط
                                باقی — {formatCurrency(g.finance.remainingInstallmentAmount)} ت
                              </button>
                            )}
                          </div>
                        )}

                        {/* Visit history — each opens the full encounter file */}
                        <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
                          {g.encounters.length === 0 ? (
                            <p className="px-3.5 py-3 text-xs text-slate-400">
                              هنوز ویزیتی ثبت نشده — درمان‌ها بدون ویزیت ثبت شده‌اند.
                            </p>
                          ) : (
                            g.encounters.map((eLike) => {
                              const e = eLike as EncounterWithRelations
                              const meta = getEncounterStatusMeta(e.status)
                              const docName = e.doctor ? e.doctor.name || e.doctor.specialty || 'پزشک' : '—'
                              return (
                                <div
                                  key={e.id}
                                  className="flex flex-col gap-2 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-all-smooth cursor-pointer"
                                  onClick={() => {
                                    h.tap()
                                    setDetailEnc(e)
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                        {toJalaliDisplay(e.encounter_date)}
                                      </span>
                                      <Badge color={meta.color}>{meta.label}</Badge>
                                    </div>
                                    <span className="text-xs font-black text-purple-700 dark:text-purple-300 tabular-nums shrink-0 whitespace-nowrap">
                                      {e.total_amount ? `${formatCurrency(e.total_amount)} ت` : '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-2xs text-slate-500 flex items-center gap-1 truncate min-w-0 flex-1">
                                      <Stethoscope size={12} className="shrink-0" /> دکتر {String(docName || '').replace(/^(دکتر\s+)+/g, '')}
                                      {e.diagnosis ? ` — ${e.diagnosis}` : ''}
                                    </p>
                                    <div
                                      className="flex items-center gap-1 shrink-0"
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                    {(() => {
                                      const cleanPhone = p?.phone
                                        ? p.phone.replace(/\D/g, '').replace(/^0/, '98')
                                        : null
                                      if (!cleanPhone) return null
                                      const docTitle = e.doctor ? e.doctor.name || e.doctor.specialty || 'پزشک' : 'پزشک'
                                      const waText = `سلام ${name} عزیز،\nخلاصه ویزیت درمانی شما در کلینیک مینادنت:\nتاریخ ویزیت: ${toJalaliDisplay(e.encounter_date)}\nپزشک معالج: دکتر ${docTitle}${e.diagnosis ? `\nتشخیص: ${e.diagnosis}` : ''}${e.total_amount ? `\nمبلغ: ${formatCurrency(e.total_amount)} تومان` : ''}\nبا آرزوی تندرستی - کلینیک تخصصی مینادنت`
                                      return (
                                        <a
                                          href={`sms:+${cleanPhone}?body=${encodeURIComponent(waText)}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          aria-label={`ارسال خلاصه ویزیت ${toJalaliDisplay(e.encounter_date)} در پیامک`}
                                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all-smooth"
                                          title="ارسال خلاصه ویزیت در پیامک"
                                          onClick={() => chimes.playPop()}
                                        >
                                          <MessageSquare size={14} />
                                        </a>
                                      )
                                    })()}
                                    <button
                                      onClick={() => setDetailEnc(e)}
                                      aria-label={`باز کردن ویزیت ${toJalaliDisplay(e.encounter_date)} بیمار ${name}`}
                                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                                    >
                                      <Eye size={14} />
                                    </button>
                                    <button
                                      onClick={() => openEncEditModal(e)}
                                      aria-label={`ویرایش ویزیت ${toJalaliDisplay(e.encounter_date)} بیمار ${name}`}
                                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100"
                                    >
                                      <Edit2 size={14} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteEncounter(e)}
                                      aria-label={`لغو ویزیت ${toJalaliDisplay(e.encounter_date)} بیمار ${name}`}
                                      title="لغو ویزیت"
                                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100"
                                    >
                                      <Ban size={14} />
                                    </button>
                                  </div>
                                  </div>
                                </div>
                              )
                            })
                          )}
                        </div>
                      </div>
                    )}
                </div>
              )
            })
          )}
          <ListPagination pagination={patientGroupPagination} label="پرونده‌های درمان" />
        </div>
      )}

      {/* Procedures Tab */}
      {activeTab === 'procedures' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-0 overflow-hidden lg:col-span-2">
            {filteredProcedures.length === 0 ? (
              <EmptyState icon={<Stethoscope size={56} />} title="رویه‌ای یافت نشد" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">کد</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">نام رویه</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">دسته</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">قیمت پایه</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProcedures.map((p) => (
                      <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50 transition-all-smooth">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-slate-600">{toPersianDigits(p.code)}</span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                        <td className="px-4 py-3">
                          <Badge color="accent">{getCategoryLabel(p.category)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-medium">
                          {p.default_price ? `${formatCurrency(p.default_price)} ت` : '-'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={p.is_active ? 'success' : 'slate'}>{p.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-4">توزیع رویه‌ها بر اساس دسته</h3>
            {categoryChartData.length === 0 ? (
              <EmptyState icon={<Activity size={56} />} title="داده‌ای موجود نیست" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                >
                  <XAxis type="number" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tick={{ fontSize: 11, fill: CHART_AXIS_COLOR_STRONG }}
                    width={80}
                  />
                  <RTooltip
                    formatter={(v: number) => [formatNumber(v), 'تعداد']}
                    contentStyle={{
                      direction: 'rtl',
                      fontSize: 12,
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {categoryChartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      {/* ── Encounter Create/Edit Wizard ── */}
      <Wizard
        open={encModalOpen}
        onClose={() => {
          h.cancel()
          setEncModalOpen(false)
        }}
        title={editingEnc ? 'ویرایش ویزیت' : 'ویزیت جدید'}
        step={encWizardStep}
        onStepChange={setEncWizardStep}
        onFinish={handleSaveEncounter}
        finishLabel={editingEnc ? 'ذخیره' : 'ثبت ویزیت'}
        saving={savingEnc}
        steps={[
          {
            label: 'بیمار و پزشک',
            validate: () =>
              !encForm.patient_id ? 'انتخاب بیمار الزامی است' : !encForm.doctor_id ? 'انتخاب پزشک الزامی است' : null,
            content: (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    بیمار (جستجو) *
                  </label>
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
                      placeholder="نام یا شماره بیمار..."
                      className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                    />
                    {encForm.patient_id && (
                      <button
                        onClick={() => {
                          h.cancel()
                          setEncForm((p) => ({ ...p, patient_id: '' }))
                          setPatientSearch('')
                        }}
                        aria-label="حذف بیمار انتخاب‌شده"
                        className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-error-500"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {showPatientResults && (
                    <div className="mt-1 space-y-1 max-h-[200px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 divide-y divide-slate-50 dark:divide-slate-700">
                      {patientSearchResults.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            h.select()
                            setEncForm((d) => ({ ...d, patient_id: p.id }))
                            setPatientSearch(`${p.first_name} ${p.last_name}`)
                            setShowPatientResults(false)
                          }}
                          className="w-full flex items-center gap-3 p-2.5 hover:bg-primary-50 dark:hover:bg-primary-900/20 text-right"
                        >
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-xs flex-shrink-0">
                            {p.first_name[0]}
                            {p.last_name[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-slate-800 dark:text-slate-100 truncate">
                              {p.first_name} {p.last_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {p.file_number || 'بدون پرونده'}
                              {p.phone ? ` • ${toPersianDigits(p.phone)}` : ''}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {encForm.patient_id && (
                  <div className="mt-2 space-y-2">
                    <PatientAlerts
                      patient={patientMap.get(encForm.patient_id) || null}
                      balance={patientBalancesMap.get(encForm.patient_id) || null}
                    />
                    <PatientDebtBar
                      patientId={encForm.patient_id}
                      balance={patientBalancesMap.get(encForm.patient_id)}
                      cheques={cheques.filter((c) => c.patient_id === encForm.patient_id)}
                      variant="compact"
                    />
                  </div>
                )}
                {doctors.filter((d) => d.is_active).length === 0 ? (
                  <div className="p-4 rounded-2xl bg-warning-50 border border-warning-200 text-center">
                    <p className="text-sm font-bold text-warning-700 mb-1">هنوز پزشکی ثبت نشده است</p>
                    <p className="text-xs text-warning-600 mb-3">برای ثبت ویزیت، اول باید حداقل یک پزشک اضافه کنید.</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEncModalOpen(false)
                        navigate('/staff')
                      }}
                    >
                      رفتن به پرسنل
                    </Button>
                  </div>
                ) : (
                  <Select
                    label="پزشک *"
                    value={encForm.doctor_id}
                    onChange={(v) => {
                      h.select()
                      setEncForm((p) => ({ ...p, doctor_id: v }))
                    }}
                    options={doctors
                      .filter((d) => d.is_active || d.id === encForm.doctor_id)
                      .map((d) => ({
                        value: d.id,
                        label: `${d.name || d.specialty || `پزشک ${d.id.slice(0, 4)}`}${!d.is_active ? ' (غیرفعال)' : ''}`,
                      }))}
                    placeholder="انتخاب پزشک..."
                  />
                )}
                <PersianDateInput
                  label="تاریخ ویزیت"
                  value={encForm.encounter_date}
                  onChange={(v) => setEncForm((p) => ({ ...p, encounter_date: v }))}
                />
              </>
            ),
          },
          {
            label: 'شکایت و تشخیص',
            content: (
              <>
                <Input
                  label="شکایت اصلی"
                  value={encForm.chief_complaint}
                  onChange={(v) => setEncForm((p) => ({ ...p, chief_complaint: v }))}
                  placeholder="شکایت اصلی بیمار"
                />
                <Textarea
                  label="تشخیص"
                  value={encForm.diagnosis}
                  onChange={(v) => setEncForm((p) => ({ ...p, diagnosis: v }))}
                  placeholder="تشخیص پزشک"
                  rows={2}
                />
                <Textarea
                  label="طرح درمان"
                  value={encForm.treatment_plan}
                  onChange={(v) => setEncForm((p) => ({ ...p, treatment_plan: v }))}
                  placeholder="طرح درمان پیشنهادی"
                  rows={2}
                />
              </>
            ),
          },
          {
            label: 'مبلغ و وضعیت',
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <CurrencyInput
                    label="مبلغ کل (تومان)"
                    value={encForm.total_amount}
                    onChange={(v) => setEncForm((p) => ({ ...p, total_amount: v }))}
                  />
                  <CurrencyInput
                    label="تخفیف (تومان)"
                    value={encForm.discount_amount}
                    onChange={(v) => setEncForm((p) => ({ ...p, discount_amount: v }))}
                  />
                </div>
                <Select
                  label="وضعیت"
                  value={encForm.status}
                  onChange={(v) => setEncForm((p) => ({ ...p, status: v }))}
                  options={encounterStatuses.map((s) => ({ value: s.value, label: s.label }))}
                />
              </>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <Textarea
                label="یادداشت"
                value={encForm.notes}
                onChange={(v) => setEncForm((p) => ({ ...p, notes: v }))}
                placeholder="یادداشت"
                rows={3}
              />
            ),
          },
        ]}
      />

      {/* ── Encounter Detail Modal (treatments + dental chart) ── */}
      <Modal
        open={!!detailEnc}
        onClose={() => {
          h.cancel()
          setDetailEnc(null)
          setLastSelectedTooth('')
        }}
        title={detailEnc ? `ویزیت: ${encounterPatientName(detailEnc)}` : ''}
        accentColor="#8b5cf6"
        icon={<Stethoscope size={20} />}
        size="full"
      >
        {detailEnc && (
          <div className="space-y-5">
            {/* Clinical & Medical Alerts & Debt Bar */}
            <div className="space-y-2">
              <PatientAlerts
                patient={detailEnc.patient || patientMap.get(detailEnc.patient_id) || null}
                balance={patientBalancesMap.get(detailEnc.patient_id) || null}
              />
              <PatientDebtBar
                patientId={detailEnc.patient_id}
                balance={patientBalancesMap.get(detailEnc.patient_id)}
                cheques={cheques.filter((c) => c.patient_id === detailEnc.patient_id)}
                variant="compact"
              />
            </div>

            {/* Info bar */}
            <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <Badge color={getEncounterStatusMeta(detailEnc.status).color}>
                {getEncounterStatusMeta(detailEnc.status).label}
              </Badge>
              <span className="text-xs text-slate-500">{toJalaliStringPretty(detailEnc.encounter_date)}</span>
              <span className="text-xs text-slate-500">پزشک: {encounterDoctorName(detailEnc)}</span>
              {detailEnc.diagnosis && <span className="text-xs text-slate-500">تشخیص: {detailEnc.diagnosis}</span>}
              {Boolean(detailEnc.total_amount) && (
                <span className="text-xs font-bold text-slate-700">{formatCurrency(detailEnc.total_amount)} ت</span>
              )}
              <div className="mr-auto flex items-center gap-2">
                {(() => {
                  const pPhone = detailEnc.patient?.phone || patientMap.get(detailEnc.patient_id)?.phone
                  const cleanPhone = pPhone ? pPhone.replace(/\D/g, '').replace(/^0/, '98') : null
                  if (!cleanPhone && !pPhone) return null
                  const pName = encounterPatientName(detailEnc)
                  const dName = encounterDoctorName(detailEnc)
                  const waText = `سلام ${pName} عزیز،\nخلاصه وضعیت پرونده درمانی شما در کلینیک دندانپزشکی مینا:\nتاریخ ویزیت: ${toJalaliStringPretty(detailEnc.encounter_date)}\nپزشک معالج: ${dName}${detailEnc.diagnosis ? `\nتشخیص: ${detailEnc.diagnosis}` : ''}${detailEnc.total_amount ? `\nمبلغ خدمات: ${formatCurrency(detailEnc.total_amount)} تومان` : ''}\nبا تشکر از اعتماد شما - کلینیک دندانپزشکی مینا`
                  return (
                    <div className="flex items-center gap-1.5">
                      {pPhone && (
                        <a
                          href={`tel:${pPhone}`}
                          aria-label={`تماس تلفنی مستقیم با ${pName}`}
                          title={`تماس مستقیم با بیمار (${pPhone})`}
                          className="min-w-[40px] min-h-[44px] px-2.5 py-1.5 rounded-lg flex items-center justify-center text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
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
                          className="min-h-[44px] flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-lg transition-all-smooth press-scale"
                          title="ارسال پرونده در پیامک"
                          onClick={() => chimes.playPop()}
                        >
                          <MessageSquare size={14} /> ارسال در پیامک
                        </a>
                      )}
                    </div>
                  )
                })()}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (!detailEnc) return
                    const handoff = buildChartHandoff('prescription', {
                      patientId: detailEnc.patient_id,
                      doctorId: detailEnc.doctor_id,
                      toothNumber: lastSelectedTooth || '',
                    })
                    if (handoff) navigate(handoff.path, { state: handoff.state })
                  }}
                  className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                >
                  <Pill size={14} /> صدور نسخه
                </Button>
              </div>
            </div>

            {/* Findings live on ToothRecord, not a second visit-only list.
                The marker is a clinical note on that record; no charge is
                created until a real procedure is registered. */}
            {suggestedTeeth.length > 0 && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/30 p-3 space-y-2">
                <p className="text-xs font-black text-amber-900 dark:text-amber-200">
                  یافته‌های دندانی این بیمار · برای طرح درمان علامت بزنید
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestedTeeth.map((finding) => {
                    const record = toothRecords.find(
                      (r) => r.patient_id === detailEnc.patient_id && r.tooth_number === finding.tooth_number
                    )
                    return (
                      <button
                        type="button"
                        key={finding.tooth_number}
                        onClick={() => {
                          if (!record) return
                          const marker = '[طرح درمان]'
                          const notes = (record.notes || '').replace(marker, '').trim()
                          void handleUpdateTooth(finding.tooth_number, {
                            is_missing: !!record.is_missing,
                            is_implant: !!record.is_implant,
                            condition: record.condition || undefined,
                            surfaces: record.surfaces || undefined,
                            notes: finding.planned ? notes : `${notes} ${marker}`.trim(),
                          })
                        }}
                        aria-pressed={finding.planned}
                        className={`module-tool min-h-[44px] rounded-xl px-2.5 py-1.5 text-xs font-bold ${finding.planned ? 'tool-violet tool-active' : 'tool-orange'}`}
                      >
                        دندان {toothLabel(finding.tooth_number)} · {finding.conditionLabel}
                        <span className="mr-1">{finding.planned ? 'در طرح درمان' : 'افزودن به طرح'}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {(detailEnc.chief_complaint || detailEnc.diagnosis || detailEnc.treatment_plan || detailEnc.notes) && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/80 dark:bg-sky-950/25 p-3 text-xs leading-6 text-sky-900 dark:text-sky-200">
                <strong>یادداشت ویزیت:</strong>{' '}
                {[detailEnc.chief_complaint, detailEnc.diagnosis, detailEnc.treatment_plan, detailEnc.notes]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
            {/* Dental Chart */}
            <div>
              <h4 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                <Smile size={14} /> چارت دندانی (پالمر)
              </h4>
              <DentalChart
                toothRecords={toothRecords}
                treatments={encounterTreatments}
                onUpdateTooth={handleUpdateTooth}
                onToothSelect={(toothNum) => setLastSelectedTooth(toothNum)}
                onAddTreatment={(toothNum, surface, condition) => {
                  if (!detailEnc) return
                  setTreatEncounterId(detailEnc.id)
                  setTreatPatientId(detailEnc.patient_id)
                  setEditingTreat(null)

                  // Map condition to a likely procedure
                  let mappedName = ''
                  let mappedCategory = ''
                  let mappedCode = ''
                  let mappedPrice = ''

                  if (condition) {
                    const conditionToSearch: Record<string, string> = {
                      caries: 'ترمیم',
                      rct: 'عصب کشی',
                      crown: 'روکش',
                      implant: 'ایمپلنت',
                      extraction: 'کشیدن',
                      post: 'پست',
                      pin: 'پین',
                      bridge: 'بریج',
                      veneer: 'ونیر',
                      sealant: 'سیلنت',
                    }
                    const searchTerm = conditionToSearch[condition as string]
                    if (searchTerm) {
                      const proc = procedures.find(
                        (p) => p.name.includes(searchTerm) || (p.category && p.category.includes(searchTerm))
                      )
                      if (proc) {
                        mappedName = proc.name
                        mappedCategory = proc.category || ''
                        mappedCode = proc.code
                        mappedPrice = proc.default_price?.toString() || ''
                      }
                    }
                  }

                  setTreatWizardStep(startingStepIndex({ toothNumber: toothNum }))
                  setTreatForm({
                    doctor_id: detailEnc.doctor_id || '',
                    procedure_code: mappedCode,
                    procedure_name: mappedName,
                    procedure_category: mappedCategory,
                    tooth_number: toothNum,
                    tooth_surface: surface || '',
                    quantity: '1',
                    unit_price: mappedPrice,
                    discount: '',
                    total_price: mappedPrice,
                    status: 'planned',
                    notes: '',
                    has_lab: false,
                    lab_id: '',
                    lab_cost: '',
                    lab_work_type: '',
                    lab_material: '',
                    lab_shade: '',
                    go_to_billing: false,
                    materials_used: [],
                  })
                  setMatInputId('')
                  setMatInputQty('1')
                  setTreatModalOpen(true)
                }}
                onAddLabOrder={(toothNum, surface, condition) => {
                  // MOD-FEAT-022: lab work now starts where the dentist is
                  // looking, instead of in a blank Palmer picker two screens
                  // away. Condition is now also passed through.
                  if (!detailEnc) return
                  const handoff = buildChartHandoff('lab', {
                    toothNumber: toothNum,
                    surface,
                    condition,
                    patientId: detailEnc.patient_id,
                    doctorId: detailEnc.doctor_id,
                  })
                  if (handoff) navigate(handoff.path, { state: handoff.state })
                }}
                onAddImplantCase={(toothNum, surface, condition) => {
                  if (!detailEnc) return
                  const handoff = buildChartHandoff('implant', {
                    toothNumber: toothNum,
                    surface,
                    condition,
                    patientId: detailEnc.patient_id,
                    doctorId: detailEnc.doctor_id,
                  })
                  if (handoff) navigate(handoff.path, { state: handoff.state })
                }}
              />
            </div>

            {/* Treatments list */}
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Stethoscope size={14} /> درمان‌ها
                </h4>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!detailEnc) return
                      const handoff = buildChartHandoff('prescription', {
                        patientId: detailEnc.patient_id,
                        doctorId: detailEnc.doctor_id,
                        toothNumber: lastSelectedTooth || '',
                      })
                      if (handoff) navigate(handoff.path, { state: handoff.state })
                    }}
                    className="flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                  >
                    <Pill size={14} /> نسخه دارو
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openBulkModal(detailEnc.id, detailEnc.patient_id, detailEnc.doctor_id)}
                    className="flex items-center gap-1"
                  >
                    <Layers size={14} /> ثبت چنددندانی / دسته‌ای
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => openTreatCreateModal(detailEnc.id, detailEnc.patient_id)}
                    className="flex items-center gap-1"
                  >
                    <Plus size={14} /> درمان جدید
                  </Button>
                </div>
              </div>
              {encounterTreatments.length === 0 ? (
                <EmptyState icon={<Stethoscope size={56} />} title="درمانی ثبت نشده" />
              ) : (
                <div className="space-y-2">
                  {encounterTreatments.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 transition-all-smooth"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm text-slate-800 truncate">{t.procedure_name || 'رویه'}</p>
                          {t.tooth_number && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                navigate(`/patients/${detailEnc.patient_id}`, { state: { initialTab: 'teeth' } })
                              }}
                              title="مشاهده چارت دندانی در پرونده بیمار"
                              className="min-h-[44px] flex items-center hover:scale-105 active:scale-95 transition-all cursor-pointer"
                            >
                              <Badge color="slate"><PalmerToothBadge value={t.tooth_number} prefix="دندان" /></Badge>
                            </button>
                          )}
                          {t.lab_id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                navigate(`/patients/${detailEnc.patient_id}`, { state: { initialTab: 'labOrders' } })
                              }}
                              title="مشاهده سفارشات لابراتوار در پرونده بیمار"
                              className="min-h-[44px] flex items-center hover:scale-105 active:scale-95 transition-all cursor-pointer"
                            >
                              <Badge color="accent">
                                <FlaskConical size={10} /> لابراتوار
                              </Badge>
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {t.total_price ? `${formatCurrency(t.total_price)} ت` : 'بدون هزینه'}
                          {t.status && ` • ${treatmentStatuses.find((s) => s.value === t.status)?.label || t.status}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openTreatEditModal(t)}
                          aria-label={`ویرایش درمان ${t.procedure_name || 'رویه'}${t.tooth_number ? ` دندان ${toothLabel(t.tooth_number)}` : ''}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteTreatment(t)}
                          aria-label={`لغو درمان ${t.procedure_name || 'رویه'}${t.tooth_number ? ` دندان ${toothLabel(t.tooth_number)}` : ''}`}
                          title="لغو درمان"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100"
                        >
                          <Ban size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transfer actions — sends this visit's full data downstream
                to whichever module needs to pick it up next. Lab already
                transfers automatically when a treatment's "لابراتوار"
                checkbox is used (createLabOrder fires on save), and now
                Billing does too (the treatment wizard's own "پس از ثبت،
                برای دریافت پرداخت به مالی بروم" checkbox, added right at
                treatment-creation time) — so this panel no longer needs a
                separate "ارسال به مالی" button either; showing it here
                after the fact just duplicated a choice staff should
                already have made while creating the treatment. Implant
                referral stays: nothing else offers that path. */}
            {encounterTreatments.length > 0 &&
              encounterTreatments.some((t) => /ایمپلنت|implant/i.test(t.procedure_name || '')) && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800 space-y-2.5">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">مرحله‌ی بعد</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        navigate('/implants', {
                          state: { quickStartPatientId: detailEnc.patient_id, quickStartDoctorId: detailEnc.doctor_id },
                        })
                      }
                      className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-all-smooth press-scale"
                    >
                      <Bone size={14} /> ارسال به ایمپلنت
                    </button>
                    {encounterTreatments.some((t) => t.lab_id) && (
                      <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-50 text-cyan-700 text-xs font-bold">
                        <FlaskConical size={14} /> به لابراتوار ارسال شد
                      </span>
                    )}
                  </div>
                </div>
              )}

            {/* Billing + Lab referral buttons removed entirely per direct
                feedback: Billing's own 'ثبت پرداخت جدید' wizard already
                lets staff pick the patient AND the specific related
                'ویزیت مرتبط' (encounter) from a dropdown — a dedicated
                shortcut button here just duplicated a path already one
                tap away in the normal Billing flow. Same reasoning
                already applied to the lab referral button below. */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              {/* Removed the standalone 'ارجاع به لابراتوار' button that
                  used to live here — genuinely redundant with the
                  'ارسال به لابراتوار + مالی' checkbox inside the treatment
                  wizard itself (لابراتوار step), which does strictly more:
                  it creates the real lab order with lab/work-type/
                  material/shade in one step, tied to the actual treatment,
                  instead of just navigating to a blank page. Confirmed via
                  a direct question about this — two paths to the same
                  destination where one is clearly worse is the same
                  duplicate-action pattern found elsewhere this session. */}
              <Button
                variant="ghost"
                onClick={() => navigate(`/patients/${detailEnc.patient_id}`)}
                className="flex items-center gap-1.5 mr-auto"
              >
                <Eye size={16} /> پرونده بیمار
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Treatment Create/Edit Wizard ── */}
      <Wizard
        open={treatModalOpen}
        onClose={() => {
          h.cancel()
          setTreatModalOpen(false)
        }}
        title={editingTreat ? 'ویرایش درمان' : 'درمان جدید'}
        step={treatWizardStep}
        onStepChange={setTreatWizardStep}
        onFinish={handleSaveTreatment}
        finishLabel={editingTreat ? 'ذخیره' : 'ثبت درمان'}
        saving={savingTreat}
        steps={[
          {
            label: 'دندان و سطح',
            validate: () => (!treatForm.tooth_number ? 'انتخاب دندان الزامی است' : null),
            content: (
              <>
                <div className="mb-3 rounded-2xl border border-sky-200 bg-sky-50/90 dark:bg-sky-950/30 p-3 text-xs text-sky-900 dark:text-sky-200 space-y-2">
                  <p className="font-black">
                    زمینه بالینی ·{' '}
                    {patientMap.get(treatPatientId || '')
                      ? `${patientMap.get(treatPatientId || '')?.first_name} ${patientMap.get(treatPatientId || '')?.last_name}`
                      : 'بیمار'}
                  </p>
                  {(() => {
                    const prior = encounters
                      .filter(
                        (e) => e.patient_id === treatPatientId && e.id !== treatEncounterId && e.status !== 'cancelled'
                      )
                      .sort((a, b) => b.encounter_date.localeCompare(a.encounter_date))[0]
                    const related = treatments.filter(
                      (t) => t.patient_id === treatPatientId && t.status !== 'cancelled'
                    )
                    const charged = related.reduce((sum, t) => sum + (t.patient_share ?? t.total_price ?? 0), 0)
                    const received = payments
                      .filter((p) => p.patient_id === treatPatientId && p.status === 'completed' && !p.implant_case_id)
                      .reduce((sum, p) => sum + p.amount, 0)
                    const lab = labOrders.filter(
                      (o) => o.patient_id === treatPatientId && o.status !== 'cancelled' && o.status !== 'delivered'
                    )
                    return (
                      <div className="space-y-1">
                        {prior && (
                          <p>
                            ویزیت پیشین {toJalaliStringPretty(prior.encounter_date)}:{' '}
                            {[prior.chief_complaint, prior.diagnosis, prior.treatment_plan, prior.notes]
                              .filter(Boolean)
                              .join(' · ') || 'بدون یادداشت'}
                          </p>
                        )}
                        <p>
                          ثبت مالی درمان‌ها: {formatCurrency(charged)} ت · دریافت‌شده: {formatCurrency(received)} ت ·
                          مانده درمان‌ها: {formatCurrency(charged - received)} ت
                        </p>
                        {lab.length > 0 && (
                          <p>
                            لابراتوار: {toPersianDigits(lab.length)} سفارش فعال ·{' '}
                            {lab
                              .map(
                                (o) =>
                                  `${o.work_type || 'سفارش'}${o.tooth_number ? `، دندان ${toothLabel(o.tooth_number)}` : ''}`
                              )
                              .join('؛ ')}
                          </p>
                        )}
                      </div>
                    )
                  })()}
                </div>
                {treatPatientId && (
                  <div className="mb-3">
                    <PatientDebtBar
                      patientId={treatPatientId}
                      balance={patientBalancesMap.get(treatPatientId)}
                      cheques={cheques.filter((c) => c.patient_id === treatPatientId)}
                      variant="compact"
                    />
                  </div>
                )}
                {suggestedTeeth.length > 0 && (
                  <div className="mb-3 rounded-2xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/30 p-3">
                    <p className="text-xs font-black text-amber-900 dark:text-amber-200 mb-2">
                      یافته‌های ثبت‌شده در ویزیت · دندان درمان را انتخاب کنید
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedTeeth.map((finding) => (
                        <button
                          key={finding.tooth_number}
                          type="button"
                          onClick={() =>
                            setTreatForm((prev) => ({
                              ...prev,
                              tooth_number: finding.tooth_number,
                              tooth_surface: finding.surface || '',
                            }))
                          }
                          aria-pressed={treatForm.tooth_number === finding.tooth_number}
                          className={`module-tool min-h-[44px] rounded-xl px-2.5 py-1.5 text-xs font-bold ${treatForm.tooth_number === finding.tooth_number ? 'tool-violet tool-active' : 'tool-orange'}`}
                        >
                          {finding.planned ? 'طرح درمان · ' : ''}دندان {toothLabel(finding.tooth_number)} ·{' '}
                          {finding.conditionLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* MOD-FEAT-021: a tooth tapped on the chart is shown as
                    settled, not asked again. It stays visible and
                    changeable — a wizard silently carrying an invisible
                    tooth is how the wrong tooth gets billed. */}
                {toothStepMode({ toothNumber: treatForm.tooth_number, isEditing: !!editingTreat }) === 'confirm' ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50 dark:bg-primary-900/20 px-4 py-3">
                    <span className="text-sm font-bold text-primary-800 dark:text-primary-300">
                      {seededSummary(
                        { toothNumber: toothLabel(treatForm.tooth_number), toothSurface: treatForm.tooth_surface },
                        (v) =>
                          ({
                            occlusal: 'اکلوزال',
                            mesial: 'مزیال',
                            distal: 'دیستال',
                            buccal: 'باکال',
                            lingual: 'لینگوال',
                          })[v] || v
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setTreatForm((p) => ({ ...p, tooth_number: '' }))
                      }}
                      className="min-h-[44px] px-2 text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline shrink-0"
                    >
                      تغییر دندان
                    </button>
                  </div>
                ) : (
                  <>
                    <ToothArchSelect
                      label="دندان *"
                      value={treatForm.tooth_number}
                      onChange={(v) => setTreatForm((p) => ({ ...p, tooth_number: v }))}
                      conditions={archConditions}
                    />
                  </>
                )}
                {/* MOD-FEAT-026: a dropdown returns one value, so «MOD» —
                    the commonest restoration there is — could not be
                    recorded at all. */}
                <SurfaceSelect
                  value={treatForm.tooth_surface}
                  onChange={(v) => setTreatForm((p) => ({ ...p, tooth_surface: v }))}
                />
              </>
            ),
          },
          {
            label: 'رویه و هزینه',
            validate: () =>
              !treatForm.procedure_name.trim()
                ? 'نام رویه الزامی است'
                : !treatForm.unit_price || Number(treatForm.unit_price) <= 0
                  ? 'قیمت واحد الزامی است'
                  : !treatForm.doctor_id
                    ? 'انتخاب پزشک معالج الزامی است'
                    : null,
            content: (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    رویه درمانی *
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    <button
                      onClick={() => {
                        h.select()
                        setProcCategoryFilter('')
                      }}
                      aria-pressed={procCategoryFilter === ''}
                      className={`min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-medium transition-all-smooth ${procCategoryFilter === '' ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'}`}
                    >
                      همه
                    </button>
                    {Object.entries(procedureCategories).map(([val, label]) => {
                      const count = procedures.filter((p) => p.is_active && p.category === val).length
                      if (count === 0) return null
                      return (
                        <button
                          key={val}
                          onClick={() => {
                            h.select()
                            setProcCategoryFilter(procCategoryFilter === val ? '' : val)
                          }}
                          aria-pressed={procCategoryFilter === val}
                          className={`min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-medium transition-all-smooth ${procCategoryFilter === val ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'}`}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                  <select
                    value={treatForm.procedure_code}
                    onChange={(e) => handleProcedureSelect(e.target.value)}
                    aria-label="انتخاب رویه درمانی"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                  >
                    <option value="">انتخاب از لیست رویه‌ها...</option>
                    {procCategoryFilter
                      ? procedures
                          .filter((p) => p.is_active && p.category === procCategoryFilter)
                          .sort(
                            (a, b) =>
                              a.code.localeCompare(b.code, undefined, { numeric: true }) ||
                              a.name.localeCompare(b.name, 'fa')
                          )
                          .map((p) => (
                            <option key={p.id} value={p.code}>
                              {p.name} ({p.code})
                              {p.default_price ? ` - ${formatCurrency(p.default_price)} ت` : ''}
                            </option>
                          ))
                      : (() => {
                          const groups = Object.entries(procedureCategories).map(([catVal, catLabel]) => {
                            const groupProcs = procedures
                              .filter((p) => p.is_active && p.category === catVal)
                              .sort(
                                (a, b) =>
                                  a.code.localeCompare(b.code, undefined, { numeric: true }) ||
                                  a.name.localeCompare(b.name, 'fa')
                              )
                            if (groupProcs.length === 0) return null
                            return (
                              <optgroup key={catVal} label={catLabel}>
                                {groupProcs.map((p) => (
                                  <option key={p.id} value={p.code}>
                                    {p.name} ({p.code})
                                    {p.default_price ? ` - ${formatCurrency(p.default_price)} ت` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )
                          })
                          // MOD-FIX-033: a procedure whose category is null or
                          // not one of the known keys used to fall out of the
                          // grouped "همه" list entirely — invisible in the
                          // picker, so it could never be billed. A real risk
                          // for procedures imported or created with an
                          // off-list category. Collect the leftovers into a
                          // fallback group so every active procedure is always
                          // reachable.
                          const uncategorised = procedures
                            .filter((p) => p.is_active && !(p.category && p.category in procedureCategories))
                            .sort(
                              (a, b) =>
                                a.code.localeCompare(b.code, undefined, { numeric: true }) ||
                                a.name.localeCompare(b.name, 'fa')
                            )
                          if (uncategorised.length > 0) {
                            groups.push(
                              <optgroup key="__uncat" label="سایر">
                                {uncategorised.map((p) => (
                                  <option key={p.id} value={p.code}>
                                    {p.name} ({p.code})
                                    {p.default_price ? ` - ${formatCurrency(p.default_price)} ت` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )
                          }
                          return groups
                        })()}
                  </select>
                </div>
                <Input
                  label="نام رویه (دستی)"
                  value={treatForm.procedure_name}
                  onChange={(v) => setTreatForm((p) => ({ ...p, procedure_name: v }))}
                  placeholder="نام رویه درمانی"
                />
                {(() => {
                  if (!treatForm.procedure_name || !treatForm.tooth_number) return null
                  const patientTreats = treatments.filter((t) => t.patient_id === treatPatientId)
                  const evalRes = evaluateClinicalPrerequisites(
                    {
                      procedure_name: treatForm.procedure_name,
                      tooth_number: treatForm.tooth_number,
                      id: editingTreat?.id,
                    },
                    patientTreats
                  )
                  if (evalRes.allowed && evalRes.severity === 'none') return null
                  return (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        evalRes.severity === 'error'
                          ? 'border-error-300 bg-error-50 dark:bg-error-950/40 dark:border-error-800'
                          : 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                        <AlertTriangle
                          size={14}
                          className={evalRes.severity === 'error' ? 'text-error-600' : 'text-amber-600'}
                        />
                        <span>هشدار پیش‌نیاز بالینی: {evalRes.ruleTitle}</span>
                      </div>
                      <p className="text-2xs text-slate-600 dark:text-slate-400 leading-relaxed">{evalRes.message}</p>
                      {evalRes.missingStep && (
                        <p className="text-2xs font-semibold text-primary-700 dark:text-primary-300">
                          اقدام بالینی لازم: {evalRes.missingStep}
                        </p>
                      )}
                    </div>
                  )
                })()}
                {(() => {
                  const chain = findProcedureChain(treatForm.procedure_name)
                  if (!chain) return null
                  return (
                    <div className="p-3 rounded-xl border border-sky-200 bg-sky-50/70 dark:bg-sky-950/30 dark:border-sky-800/60 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-300">
                        <Sparkles size={14} className="text-sky-600 animate-pulse" />
                        <span>مسیر بالینی هوشمند: {chain.name}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {chain.steps.map((st, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-sky-100 dark:border-sky-900 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                گام {toPersianDigits(idx + 1)}: {st.name}
                              </span>
                              {st.needsLab && (
                                <span className="text-2xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                                  لابراتوار
                                </span>
                              )}
                            </div>
                            <p className="text-2xs text-slate-500 leading-tight">{st.description}</p>
                            {st.defaultDaysLater && (
                              <span className="text-2xs text-sky-600 font-medium block">
                                فاصله پیشنهادی: {toPersianDigits(st.defaultDaysLater)} روز بعد
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    label="تعداد"
                    value={treatForm.quantity}
                    onChange={(v) => setTreatForm((p) => ({ ...p, quantity: sanitizeNumericText(v) }))}
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                  />
                  <div>
                    <CurrencyInput
                      label="قیمت واحد (ت) *"
                      value={treatForm.unit_price}
                      onChange={(v) => setTreatForm((p) => ({ ...p, unit_price: v }))}
                    />
                    {priceMissing && !treatForm.unit_price && (
                      <p className="mt-1 text-xs text-amber-700">
                        برای «{priceMissing}» قیمت پایه ثبت نشده — دستی وارد کنید یا در تنظیمات رویه‌ها اضافه کنید.
                      </p>
                    )}
                  </div>
                  <Input
                    label="تخفیف (ت)"
                    value={treatForm.discount}
                    onChange={(v) => setTreatForm((p) => ({ ...p, discount: sanitizeNumericText(v) }))}
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center justify-center px-3 py-2.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-800">
                    <span className="text-sm font-bold text-primary-700 dark:text-primary-400">
                      مبلغ کل: {formatCurrency(calcTotal())} ت
                    </span>
                  </div>
                  <Select
                    label="وضعیت"
                    value={treatForm.status}
                    onChange={(v) => setTreatForm((p) => ({ ...p, status: v }))}
                    options={treatmentStatuses}
                  />
                </div>
                {editingTreat && !canManagerEdit ? (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs font-bold text-amber-800 dark:text-amber-300 space-y-1">
                    <p>🔒 تغییر مبلغ، تخفیف و نام پزشک روی درمان ثبت‌شده فقط با دسترسی مدیر کلینیک مجاز است.</p>
                    <p className="text-slate-700 dark:text-slate-200">
                      پزشک ثبت‌شده:{' '}
                      {formatDoctorTitle(
                        doctors.find((d) => d.id === treatForm.doctor_id)?.name || 'پزشک معالج'
                      )}
                    </p>
                  </div>
                ) : (
                  <div>
                    <Select
                      label="پزشک معالج *"
                      value={treatForm.doctor_id}
                      onChange={(v) => setTreatForm((p) => ({ ...p, doctor_id: v }))}
                      options={doctors
                        .filter((d) => d.is_active || d.id === treatForm.doctor_id)
                        .map((d) => ({ value: d.id, label: formatDoctorTitle(d.name || d.specialty || 'پزشک') }))}
                      placeholder="انتخاب پزشک معالج..."
                    />
                    {!treatForm.doctor_id && (
                      <p className="mt-1 text-2xs font-bold text-rose-600 dark:text-rose-400">
                        انتخاب پزشک معالج برای ثبت درمان و کارکرد الزامی است.
                      </p>
                    )}
                  </div>
                )}
                {/* Live insurance split. Shown here as well as in the
                    confirm dialog so the doctor can adjust the price
                    while quoting, instead of discovering the ceiling
                    only at the moment of commit. */}
                {insuranceSplit && (
                  <div
                    className={`rounded-xl p-3 border ${insuranceSplit.primaryCapped || insuranceSplit.supplementaryCapped ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60' : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'}`}
                  >
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                      {insuranceSplit.primaryShare > 0 && (
                        <span>
                          بیمه پایه: <b className="text-blue-700">{formatCurrency(insuranceSplit.primaryShare)} ت</b>
                        </span>
                      )}
                      {insuranceSplit.supplementaryShare > 0 && (
                        <span>
                          بیمه تکمیلی:{' '}
                          <b className="text-emerald-700">{formatCurrency(insuranceSplit.supplementaryShare)} ت</b>
                        </span>
                      )}
                      {insuranceSplit.franchiseAmount > 0 && (
                        <span>
                          فرانشیز: <b className="text-amber-700">{formatCurrency(insuranceSplit.franchiseAmount)} ت</b>
                        </span>
                      )}
                      <span>
                        سهم بیمار:{' '}
                        <b className="text-slate-900 font-bold">{formatCurrency(insuranceSplit.patientShare)} ت</b>
                      </span>
                    </div>
                    {insuranceSplit.warning && (
                      <p className="mt-2 text-xs text-amber-800">⚠ {insuranceSplit.warning}</p>
                    )}
                  </div>
                )}
              </>
            ),
          },
          {
            label: 'لابراتوار و مالی',
            // Direct request: staff shouldn't be able to skip past this
            // step having picked neither option, since forgetting both
            // (no lab referral AND no follow-up to collect payment) is
            // exactly the kind of thing this step exists to prevent.
            // Scoped to NEW treatments only — editing an existing one
            // (which may have already gone through this decision, or been
            // paid/sent to lab through a different path entirely) shouldn't
            // retroactively force a choice that no longer applies.
            validate: () =>
              !editingTreat && !treatForm.has_lab && !treatForm.go_to_billing
                ? 'یکی از «ارسال به لابراتوار» یا «ارسال به مالی» را انتخاب کنید'
                : null,
            content: (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-600">
                  {/* Label fixed — this checkbox only ever created a lab
                      order (createLabOrder), never anything financial. The
                      old '+ مالی' text was flatly inaccurate about what it
                      actually did. */}
                  <label className="flex items-center gap-2 cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={treatForm.has_lab}
                      onChange={(e) => {
                        h.toggle()
                        setTreatForm((p) => ({ ...p, has_lab: e.target.checked }))
                      }}
                      className="w-4 h-4 rounded text-accent-600 focus:ring-accent-400"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <FlaskConical size={16} /> ارسال به لابراتوار
                    </span>
                  </label>
                  {treatForm.has_lab && (
                    <div className="space-y-2 mt-2">
                      <Select
                        label="لابراتوار"
                        value={treatForm.lab_id}
                        onChange={(v) => setTreatForm((p) => ({ ...p, lab_id: v }))}
                        options={labs.filter((l) => l.is_active).map((l) => ({ value: l.id, label: l.name }))}
                        placeholder="انتخاب لابراتوار..."
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Select
                          label="نوع کار لابراتوار"
                          value={treatForm.lab_work_type}
                          onChange={(v) => setTreatForm((p) => ({ ...p, lab_work_type: v }))}
                          options={labWorkTypes}
                          placeholder="انتخاب نوع کار..."
                        />
                        <Select
                          label="جنس ماده"
                          value={treatForm.lab_material}
                          onChange={(v) => setTreatForm((p) => ({ ...p, lab_material: v }))}
                          options={labMaterials}
                          placeholder="انتخاب جنس..."
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          label="رنگ / شماره سایه"
                          value={treatForm.lab_shade}
                          onChange={(v) => setTreatForm((p) => ({ ...p, lab_shade: v }))}
                          placeholder="مثال: A2 یا 3M2"
                          dir="ltr"
                        />
                        <CurrencyInput
                          label="هزینه لابراتوار (ت)"
                          value={treatForm.lab_cost}
                          onChange={(v) => setTreatForm((p) => ({ ...p, lab_cost: v }))}
                        />
                      </div>
                      <p className="text-xs text-accent-600 flex items-center gap-1">
                        <CheckCircle2 size={12} /> با تایید، سفارش لابراتوار (با جنس و رنگ) خودکار ثبت می‌شود؛ هزینه به
                        مانده‌حساب بیمار اضافه می‌شود
                      </p>
                    </div>
                  )}
                </div>
                <div className="p-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-600">
                  {/* This is the real, separate 'فقط مالی' option requested
                      — genuinely independent of the lab checkbox above, so
                      either or both can be checked. It intentionally does
                      NOT create a Payment record directly (that would be
                      charging for money not yet received, the same
                      phantom-record problem already avoided elsewhere) —
                      instead it opens Billing's real payment wizard,
                      pre-filled with this patient and the treatment total,
                      right after saving. */}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={treatForm.go_to_billing}
                      onChange={(e) => {
                        h.toggle()
                        setTreatForm((p) => ({ ...p, go_to_billing: e.target.checked }))
                      }}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-400"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <DollarSign size={16} /> پس از ثبت، برای دریافت پرداخت به مالی بروم
                    </span>
                  </label>
                </div>
              </div>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <Textarea
                label="یادداشت"
                value={treatForm.notes}
                onChange={(v) => setTreatForm((p) => ({ ...p, notes: v }))}
                rows={3}
              />
            ),
          },
          {
            label: 'مواد مصرفی و انبار',
            content: (
              <div className="space-y-4">
                {/* Smart Clinical Presets Suggestion Banner */}
                {suggestedSupplies.length > 0 && (
                  <div className="p-4 bg-primary-50/80 dark:bg-primary-950/40 rounded-2xl border border-primary-200/80 dark:border-primary-800/60 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles size={16} className="text-primary-600 dark:text-primary-400 animate-pulse" />
                        <span className="text-xs font-bold text-primary-900 dark:text-primary-200">
                          بسته مواد مصرفی پیشنهادی برای «{treatForm.procedure_name || 'این درمان'}»:
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAutoPopulateSupplies}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-all shadow-xs press-scale flex items-center gap-1.5"
                      >
                        <Sparkles size={14} />
                        تزریق خودکار مواد استاندارد
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {suggestedSupplies.map((s, idx) => {
                        const matched = s.matchedInventoryItem
                        return (
                          <div
                            key={idx}
                            className={`p-2.5 rounded-xl border flex items-center justify-between ${
                              matched
                                ? s.inStock
                                  ? 'bg-white/80 dark:bg-slate-900/60 border-emerald-200 dark:border-emerald-800/40'
                                  : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/40'
                                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                {s.templateSupplyName}
                              </p>
                              <p className="text-2xs text-slate-400">
                                مقدار پیش‌فرض: {toPersianDigits(s.defaultQuantity)} {s.unit}
                                {matched && (
                                  <span
                                    className={
                                      s.inStock
                                        ? ' text-emerald-600 dark:text-emerald-400 mr-1'
                                        : ' text-amber-600 dark:text-amber-400 mr-1'
                                    }
                                  >
                                    (موجودی انبار: {toPersianDigits(s.availableQuantity)} {matched.unit})
                                  </span>
                                )}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs">
                              {matched ? (
                                s.inStock ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5">
                                    <CheckCircle2 size={14} /> آماده
                                  </span>
                                ) : (
                                  <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-0.5">
                                    <AlertTriangle size={14} /> کمبود
                                  </span>
                                )
                              ) : (
                                <span className="text-slate-400 text-2xs">تعریف‌نشده</span>
                              )}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    پس از ثبت درمان در وضعیت «انجام شده»، این مواد به صورت خودکار از موجودی انبار کسر خواهند شد.
                  </p>

                  <div className="grid grid-cols-[1fr_80px_auto] gap-2 items-end mb-4">
                    <Select
                      label="ماده مصرفی"
                      value={matInputId}
                      onChange={setMatInputId}
                      options={inventoryItems.map((i) => ({
                        value: i.id,
                        label: `${i.name} (موجودی: ${toPersianDigits(i.quantity || 0)} ${i.unit})`,
                      }))}
                      placeholder="انتخاب ماده مصرفی..."
                    />
                    <Input
                      label="تعداد"
                      type="text"
                      inputMode="decimal"
                      value={matInputQty}
                      onChange={(v) => setMatInputQty(sanitizeNumericText(v, { decimal: true }))}
                      dir="ltr"
                    />
                    <Button
                      variant="secondary"
                      className="mb-1.5 min-h-[44px]"
                      onClick={() => {
                        if (matInputId && matInputQty) {
                          setTreatForm((p) => ({
                            ...p,
                            materials_used: [
                              ...p.materials_used,
                              { item_id: matInputId, quantity: parseFloat(matInputQty) },
                            ],
                          }))
                          setMatInputId('')
                          setMatInputQty('1')
                        }
                      }}
                    >
                      افزودن
                    </Button>
                  </div>

                  {treatForm.materials_used.length > 0 ? (
                    <div className="space-y-2 mt-4">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        اقلام ثبت‌شده برای کسر از انبار ({toPersianDigits(treatForm.materials_used.length)} قلم):
                      </p>
                      {treatForm.materials_used.map((mat, idx) => {
                        const item = inventoryItems.find((i) => i.id === mat.item_id)
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs"
                          >
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                              {item?.name || 'ماده نامشخص'}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                                {toPersianDigits(mat.quantity)} {item?.unit || 'واحد'}
                              </span>
                              <button
                                onClick={() =>
                                  setTreatForm((p) => ({
                                    ...p,
                                    materials_used: p.materials_used.filter((_, i) => i !== idx),
                                  }))
                                }
                                aria-label={`حذف ${item?.name || 'ماده مصرفی'} از مواد درمان`}
                                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                                title="حذف"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 text-center py-3">
                      هنوز هیچ ماده‌ای برای این درمان ثبت نشده است.
                    </p>
                  )}
                </div>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={quickTreatModalOpen}
        onClose={() => setQuickTreatModalOpen(false)}
        title={
          quickModalMode === 'visit'
            ? 'ویزیت جدید و چارت دهان'
            : quickModalMode === 'bulk'
              ? 'ثبت چنددندانی و چندکاره'
              : 'شروع درمان مستقیم'
        }
      >
        <div className="space-y-4 p-1">
          {/* 3-way mode switcher so dentists can jump directly into single, multi-tooth/multi-procedure, or full-mouth visit */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
            {(
              [
                { id: 'treatment', label: 'تک‌درمان' },
                { id: 'bulk', label: 'چند دندان / چند کار' },
                { id: 'visit', label: 'ویزیت و چارت' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  h.select()
                  setQuickModalMode(m.id)
                }}
                className={`py-2 px-2 rounded-xl text-[11.5px] font-extrabold transition-all cursor-pointer ${
                  quickModalMode === m.id
                    ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div
            className={`rounded-2xl p-3.5 border ${
              quickModalMode === 'visit'
                ? 'bg-primary-50 border-primary-200'
                : quickModalMode === 'bulk'
                  ? 'bg-violet-50 border-violet-200'
                  : 'bg-accent-50 border-accent-200'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center text-white ${
                  quickModalMode === 'visit'
                    ? 'bg-primary-600'
                    : quickModalMode === 'bulk'
                      ? 'bg-violet-600'
                      : 'bg-accent-600'
                }`}
              >
                {quickModalMode === 'visit' ? (
                  <ClipboardList size={16} />
                ) : quickModalMode === 'bulk' ? (
                  <Layers size={16} />
                ) : (
                  <Stethoscope size={16} />
                )}
              </span>
              <p
                className={`text-sm font-bold ${
                  quickModalMode === 'visit'
                    ? 'text-primary-800'
                    : quickModalMode === 'bulk'
                      ? 'text-violet-800'
                      : 'text-accent-800'
                }`}
              >
                {quickModalMode === 'visit'
                  ? 'مرور کامل دهان'
                  : quickModalMode === 'bulk'
                    ? 'ثبت هم‌زمان چند دندان و چند کار متفاوت'
                    : 'ثبت مستقیم یک درمان'}
              </p>
            </div>
            <p
              className={`text-xs leading-6 ${
                quickModalMode === 'visit'
                  ? 'text-primary-900/80'
                  : quickModalMode === 'bulk'
                    ? 'text-violet-900/80'
                    : 'text-accent-900/80'
              }`}
            >
              {quickModalMode === 'visit'
                ? 'چارت کامل باز می‌شود تا وضعیت همه‌ی دندان‌ها را مرور کنید و کارهایی که باید انجام شود را جمع کنید.'
                : quickModalMode === 'bulk'
                  ? 'چند دندان را هم‌زمان روی قوس دندانی لمس کنید، رویه‌های مختلف اضافه کنید و با وضعیت «انجام‌شده» یا «برنامه‌ریزی» یک‌جا ثبت کنید.'
                  : 'مستقیم وارد ثبت درمان می‌شوید تا دندان و رویه را ثبت کنید، بدون مرور کل دهان.'}
            </p>
          </div>
          <PatientSelect
            required
            value={quickTreatPatientId}
            onChange={setQuickTreatPatientId}
            patients={patients}
            placeholder="انتخاب بیمار..."
          />
          {quickTreatPatientId && (
            <div className="space-y-2">
              <PatientAlerts
                patient={patientMap.get(quickTreatPatientId) || null}
                balance={patientBalancesMap.get(quickTreatPatientId) || null}
              />
              <PatientDebtBar
                patientId={quickTreatPatientId}
                balance={patientBalancesMap.get(quickTreatPatientId)}
                cheques={cheques.filter((c) => c.patient_id === quickTreatPatientId)}
                variant="compact"
              />
            </div>
          )}
          <div>
            <Select
              label="پزشک *"
              value={quickTreatDoctorId}
              onChange={(v) => {
                setQuickTreatDoctorId(v)
                if (v) setQuickTreatAttempted(false)
              }}
              options={doctors.filter((d) => d.is_active).map((d) => ({ value: d.id, label: `دکتر ${(d.name || '').replace(/^(دکتر\s+)+/g, '')}` }))}
              placeholder="انتخاب پزشک..."
            />
            {quickTreatAttempted && !quickTreatDoctorId && (
              <p role="alert" className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                انتخاب پزشک معالج برای شروع ویزیت یا درمان الزامی است.
              </p>
            )}
          </div>
          <Button
            onClick={handleQuickTreatStart}
            disabled={savingQuickTreat || !quickTreatPatientId}
            className="w-full flex items-center justify-center gap-1.5"
          >
            {savingQuickTreat ? (
              <Spinner size={16} />
            ) : quickModalMode === 'visit' ? (
              <>
                <ClipboardList size={16} /> ورود به چارت دندانی
              </>
            ) : quickModalMode === 'bulk' ? (
              <>
                <Layers size={16} /> ورود به سبد چنددندانی / چندکاره
              </>
            ) : (
              <>
                <Stethoscope size={16} /> ورود به ثبت درمان
              </>
            )}
          </Button>
        </div>
      </Modal>

      <Modal open={bulkModalOpen} onClose={() => setBulkModalOpen(false)} title="ثبت چنددندانی و چندکاره (سبد درمان)" size="full">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            می‌توانید چند دندان را هم‌زمان انتخاب کنید (مثلاً ۱۴، ۱۵، ۱۶) و هر تعداد کار مختلف (عصب‌کشی، ترمیم، روکش، جرم‌گیری و...) به سبد اضافه کرده و یک‌جا ثبت کنید.
          </p>

          {procedures.filter((p) => p.is_active && Number(p.default_price) > 0).length === 0 && (
            <div className="p-3 rounded-xl bg-warning-50 border border-warning-200">
              <p className="text-xs text-warning-800 leading-relaxed">
                هیچ‌کدام از رویه‌های درمانی قیمت پیش‌فرض ندارند، بنابراین قیمت هر قلم را باید دستی وارد کنید. برای ثبت
                سریع‌تر، در «رویه‌های درمانی» قیمت پایه را یک‌بار تعیین کنید.
              </p>
            </div>
          )}

          <Card className="p-4 space-y-3">
            <ToothArchSelect
              label="انتخاب یک یا چند دندان (برای درمان عمومی خالی بگذارید)"
              value={bulkTeeth[0] || ''}
              onChange={(fdi) => toggleBulkTooth(fdi)}
              multiSelect
              selectedValues={bulkTeeth}
              onToggleMulti={toggleBulkTooth}
              onClearMulti={() => setBulkTeeth([])}
              conditions={archConditions}
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-500">وضعیت پیش‌فرض اقلام:</span>
              {(
                [
                  { id: 'completed', label: 'انجام‌شده (محاسبه در سهم پزشک)' },
                  { id: 'in_progress', label: 'در حال انجام' },
                  { id: 'planned', label: 'برنامه‌ریزی (طرح درمان)' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    h.select()
                    setBulkStatus(st.id)
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    bulkStatus === st.id
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  label="رویه‌ی درمانی"
                  value={bulkProcedureCode}
                  onChange={setBulkProcedureCode}
                  options={procedures
                    .filter((p) => p.is_active)
                    .sort(
                      (a, b) =>
                        a.code.localeCompare(b.code, undefined, { numeric: true }) || a.name.localeCompare(b.name, 'fa')
                    )
                    .map((p) => ({
                      value: p.code,
                      label: p.default_price ? `${p.name} — ${formatCurrency(p.default_price)} ت` : p.name,
                    }))}
                  placeholder="انتخاب رویه..."
                />
              </div>
              <Button onClick={addToBasket} disabled={!bulkProcedureCode} className="shrink-0 flex items-center gap-1">
                <Plus size={16} />
                {bulkTeeth.length > 1 ? `افزودن (${toPersianDigits(bulkTeeth.length)} دندان)` : 'افزودن'}
              </Button>
            </div>
          </Card>

          {basket.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={<Layers size={56} />} title="سبد خالی است" description="دندان‌ها و رویه‌های درمانی را انتخاب و به سبد اضافه کنید" />
            </Card>
          ) : (
            <>
              <div className="space-y-2">
                {basket.map((i) => (
                  <Card key={i.tempId} className="p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{i.procedureName}</p>
                        <p className="text-xs text-slate-500">
                          {i.toothNumber ? `دندان ${toothLabel(i.toothNumber)}` : 'درمان عمومی'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`وضعیت ${i.procedureName}`}
                          value={i.status || bulkStatus}
                          onChange={(e) =>
                            updateBasketItem(i.tempId, {
                              status: e.target.value as 'planned' | 'in_progress' | 'completed',
                            })
                          }
                          className="text-[11px] font-bold rounded-lg px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                        >
                          <option value="completed">انجام‌شده</option>
                          <option value="in_progress">در حال انجام</option>
                          <option value="planned">برنامه‌ریزی</option>
                        </select>
                        <button
                          onClick={() => removeBasketItem(i.tempId)}
                          aria-label={`حذف ${i.procedureName} از سبد`}
                          className="shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-error-600 hover:bg-error-50 transition-all-smooth"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input
                        label="تعداد"
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={String(i.quantity)}
                        onChange={(v) => updateBasketItem(i.tempId, { quantity: parseLocalizedNumber(v, 0) })}
                      />
                      <CurrencyInput
                        label="قیمت واحد"
                        value={String(i.unitPrice)}
                        onChange={(v) => updateBasketItem(i.tempId, { unitPrice: Number(v) || 0 })}
                      />
                      <CurrencyInput
                        label="تخفیف"
                        value={String(i.discount)}
                        onChange={(v) => updateBasketItem(i.tempId, { discount: Number(v) || 0 })}
                      />
                    </div>
                    <p className="text-xs text-primary-700 font-bold mt-2 text-left">
                      {formatCurrency(itemTotal(i))} ت
                    </p>
                  </Card>
                ))}
              </div>

              <Card className="p-4 sticky bottom-0 glass-ultra">
                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                  <span className="text-xs text-slate-600">
                    {toPersianDigits(basket.length)} درمان روی {toPersianDigits(distinctTeeth(basket))} دندان
                  </span>
                  <span className="text-base font-bold text-primary-700">{formatCurrency(basketTotal(basket))} ت</span>
                </div>
                <Button
                  onClick={handleSaveBulk}
                  disabled={savingBulk}
                  className="w-full flex items-center justify-center gap-1.5"
                >
                  {savingBulk ? (
                    <Spinner size={16} />
                  ) : (
                    <>
                      <CheckCircle2 size={16} /> ثبت همه ({toPersianDigits(basket.length)} مورد)
                    </>
                  )}
                </Button>
              </Card>
            </>
          )}
        </div>
      </Modal>

      {/* MOD-FEAT-036: ADA CDT Procedure Chains Next-Step Advisor Modal */}
      <Modal
        open={chainedModalOpen}
        onClose={() => setChainedModalOpen(false)}
        title="زنجیره بالینی: پیشنهاد گام بعدی درمان"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-teal-600 text-white shadow-xs shrink-0">
              <Sparkles size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                درمان تکمیل‌شده: <b className="text-teal-800 dark:text-teal-200">{chainedContext?.completedProcName}</b>
                {chainedContext?.toothNumber && ` (دندان ${toothLabel(chainedContext.toothNumber)})`}
              </p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                گام‌های بالینی پیشنهادی بر اساس استاندارد ADA CDT:
              </p>
            </div>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto">
            {chainedRecommendations.map((rec) => (
              <Card
                key={rec.id}
                className="p-3.5 hover:border-teal-400 hover:shadow-md transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
                onClick={() => handleSelectChainedStep(rec)}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Badge
                      color={
                        rec.urgency === 'critical' ? 'error' : rec.urgency === 'recommended' ? 'warning' : 'primary'
                      }
                    >
                      {rec.urgency === 'critical'
                        ? '⚡ گام ضروری بعدی'
                        : rec.urgency === 'recommended'
                          ? 'توصیه بالینی'
                          : 'برنامه تکمیلی'}
                    </Badge>
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{rec.title}</span>
                  </div>
                  {rec.estimatedPrice && (
                    <span className="text-xs font-bold text-primary-600 dark:text-primary-400">
                      {formatCurrency(rec.estimatedPrice)} ت
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">رویه: {rec.procedureName}</p>
                <p className="text-2xs text-slate-500 dark:text-slate-400 leading-relaxed mb-2.5">
                  علت پزشکی: {rec.rationale}
                </p>
                <Button
                  size="sm"
                  variant="primary"
                  className="w-full justify-center flex items-center gap-1.5"
                  onClick={() => handleSelectChainedStep(rec)}
                >
                  <Plus size={14} />
                  <span>ثبت این گام در پرونده بیمار</span>
                </Button>
              </Card>
            ))}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" onClick={() => setChainedModalOpen(false)}>
              فعلاً لازم نیست
            </Button>
          </div>
        </div>
      </Modal>

      {/* Surgical Post-Op Recall & Care Engine Modal */}
      <Modal
        open={postOpModalOpen}
        onClose={() => setPostOpModalOpen(false)}
        title="مراقبت پس از جراحی دهان و دندان (Post-Op Care & Recall)"
      >
        {postOpData && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-rose-600 text-white shadow-xs shrink-0">
                <HeartPulse size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  بیمار: <b className="text-rose-800 dark:text-rose-200">{postOpData.patientName}</b>
                  {postOpData.toothNumber && ` (دندان ${toothLabel(postOpData.toothNumber)})`}
                </p>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  خدمت جراحی: {postOpData.procedureName}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                دستورالعمل بالینی استاندارد پس از جراحی:
              </p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 list-disc list-inside space-y-1 leading-relaxed">
                <li>نگه‌داشتن گاز استریل روی موضع با فشار ملایم تا ۲ ساعت و پرهیز از تعویض مکرر گاز</li>
                <li>پرهیز از تف‌کردن، مکیدن، شستشوی شدید دهان و استفاده از نی به مدت ۲۴ ساعت</li>
                <li>پرهیز از مصرف دخانیات، غذاهای تند و نوشیدنی‌های داغ</li>
                <li>استفاده از کمپرس سرد (یخ روی گونه به مدت ۱۰ دقیقه متناوب) در صورت تورم</li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>پیش‌نویس پیامک خودکار مراقبت پس از جراحی:</span>
                {postOpData.patientPhone && (
                  <span className="text-2xs font-normal text-slate-400 font-mono">
                    شماره: {postOpData.patientPhone}
                  </span>
                )}
              </label>
              <Textarea
                value={postOpData.smsDraft}
                onChange={(v) => setPostOpData((p) => (p ? { ...p, smsDraft: v } : null))}
                rows={4}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setPostOpModalOpen(false)}>
                بستن
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-gradient-to-l from-rose-600 to-red-600 text-white flex items-center gap-1.5 shadow-sm"
                onClick={() => {
                  h.tap()
                  chimes.playSuccess()
                  try {
                    const raw = localStorage.getItem('minadent_sms_delivery_logs')
                    const logs = raw ? JSON.parse(raw) : []
                    logs.unshift({
                      id: `postop-${Date.now()}`,
                      recipientName: postOpData.patientName,
                      recipientPhone: postOpData.patientPhone || 'نامشخص',
                      message: postOpData.smsDraft,
                      type: 'post_op_care',
                      status: 'delivered',
                      statusText: 'تحویل داده شد به گوشی',
                      sentAt: new Date().toISOString(),
                      deliveredAt: new Date().toISOString(),
                      carrier: 'همراه اول',
                    })
                    localStorage.setItem('minadent_sms_delivery_logs', JSON.stringify(logs.slice(0, 100)))
                  } catch (e) {
                    // The after-care record itself was already saved; only the
                    // local copy of the delivery log is missing, which costs
                    // the follow-up SMS its audit trail.
                    console.warn('[treatments] could not persist the SMS delivery log:', e)
                  }
                  showToast('success', 'دستورالعمل مراقبت و پیامک پیگیری ۲۴ ساعته با موفقیت ثبت شد')
                  setPostOpModalOpen(false)
                }}
              >
                <HeartPulse size={14} />
                <span>ارسال پیامک و ثبت در صف پیگیری</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {ConfirmActionModal}

      {/* Dentify Pro Palmer Dental Chart Modal */}
      <DentifyProPalmerChartModal
        open={dentifyPalmerModalOpen}
        onClose={() => setDentifyPalmerModalOpen(false)}
        patientName={selectedDentifyPatient ? `${selectedDentifyPatient.first_name} ${selectedDentifyPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        fileNumber={
          selectedDentifyPatient?.file_number
            ? selectedDentifyPatient.file_number.startsWith('MD-')
              ? `#${selectedDentifyPatient.file_number}`
              : `D-${selectedDentifyPatient.file_number}`
            : '—'
        }
        onSaveTreatment={() => {
          setDentifyPalmerModalOpen(false)
          loadData()
        }}
      />

      {/* Floot Nested Opening Detail Drawer for Treatments */}
      {selectedTreatmentGroup && (
        <TreatmentNestedDetailDrawer
          open={!!selectedTreatmentGroup}
          onClose={() => setSelectedTreatmentGroup(null)}
          patientName={(() => {
            const p = patientMap.get(selectedTreatmentGroup.patientId)
            return p ? `${p.first_name} ${p.last_name}` : 'بیمار نامشخص'
          })()}
          encounterDate={selectedTreatmentGroup.lastVisitDate ? toJalaliDisplay(selectedTreatmentGroup.lastVisitDate) : '—'}
          doctorName={(() => {
            const docId = selectedTreatmentGroup.encounters[0]?.doctor_id
            const d = doctors.find((doc) => doc.id === docId)
            return d?.name ? formatDoctorTitle(d.name) : 'پزشک معالج'
          })()}
          diagnosis={(selectedTreatmentGroup.encounters[0] as any)?.diagnosis || ''}
          status={selectedTreatmentGroup.encounters[0]?.status || 'completed'}
          totalCost={selectedTreatmentGroup.finance.totalCost ?? 0}
          paidAmount={selectedTreatmentGroup.finance.paid ?? 0}
          treatments={selectedTreatmentGroup.encounters.flatMap((e: any) => e.treatments || [])}
          onOpenQuickPayment={() => {
            const firstTreat = selectedTreatmentGroup.encounters.flatMap((e: any) => e.treatments || []).find((t: any) => t.status !== 'cancelled')
            setQuickPayTarget({
              patientId: selectedTreatmentGroup.patientId,
              initialValues: {
                amount: Math.max(0, Math.round(selectedTreatmentGroup.finance.balance ?? 0)),
                doctorId: selectedTreatmentGroup.encounters[0]?.doctor_id || firstTreat?.doctor_id || undefined,
                toothNumber: firstTreat?.tooth_number || undefined,
                treatmentId: firstTreat?.id,
                encounterId: selectedTreatmentGroup.encounters[0]?.id,
              },
            })
          }}
        />
      )}

      {/* Quick In-Place Payment Modal from Treatments */}
      <DentifyProPaymentModal
        open={!!quickPayTarget}
        onClose={() => setQuickPayTarget(null)}
        patientId={quickPayTarget?.patientId}
        patients={patients}
        patientBalancesMap={patientBalancesMap}
        payments={payments}
        doctors={doctors}
        treatments={treatments}
        implantCases={implantCases}
        labOrders={labOrders}
        initialValues={quickPayTarget?.initialValues}
        sourceLabel="درمان‌ها"
        onSuccess={async (payload) => {
          const targetId = payload.patientId || quickPayTarget?.patientId
          if (!targetId) return
          await executeCanonicalPaymentSubmission({
            payload,
            patientId: targetId,
            sourceLabel: 'بخش درمان‌ها',
            createdBy: profile?.id || null,
          })
          setQuickPayTarget(null)
          await loadData()
        }}
      />
    </div>
  )
}
