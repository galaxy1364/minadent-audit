import { useViewMode } from '../hooks/useViewMode'
import { ListPagination, useListPagination } from '../components/ListPagination'
import { BoltSaftehTab } from '../components/BoltSaftehTab'
import { DentifyProPaymentModal, type UnifiedPaymentInitialValues } from '../components/DentifyProPaymentModal'
import { DentifyProInvoiceModal } from '../components/DentifyProInvoiceModal'
import { GlyphBilling } from '../components/ModuleGlyphs'
import { clinicLocalDate } from '../lib/clinicDate'

// Billing.tsx - Persian RTL Dental Clinic Billing & Payments Management
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useDataRefresh } from '../lib/realtimeSync'
import { PatientDebtBar } from '../components/PatientDebtBar'
import { colorTokens, CHART_AXIS_COLOR } from '../lib/colorTokens'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { toothLabel, toothCode } from '../lib/toothLabel'
import { PalmerToothBadge } from '../components/ui/PalmerToothBadge'
import { buildPrintDocument, escapeHtml } from '../lib/printDocument'
import { formatDoctorTitle } from '../lib/doctorName'
import { EnterpriseChipToolbar } from '../components/EnterpriseChipToolbar'
import {
  resolveAttribution,
  stripToothTagFromNotes,
} from '../lib/paymentAttribution'
import {
  buildCanonicalPaymentNotes,
  formatToothForPaymentDisplay,
} from '../lib/unifiedPayment'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice } from '../lib/permissions'
import {
  validateCheque,
  chequeModeHint,
  formatSayadId,
  validateSayadId,
  SAYAD_STATUS_CONFIG,
  validateChequeTransfer,
  validateGuaranteeReturn,
  planChequeStatusTransition,
  type SayadCreditStatus,
  type ChequeTransferDraft,
  type GuaranteeReturnDraft,
} from '../lib/chequeValidation'
import { generatePosReceiptHtml } from '../lib/posTerminal'
import { PatientFinanceOverview } from '../components/PatientFinanceOverview'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  CreditCard,
  Plus,
  Search,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Wallet,
  Calendar,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Filter,
  Receipt,
  Banknote,
  Clock,
  Printer,
  Ban,
  Archive,
  MessageSquare,
  Users,
  Sparkles,
  FileText,
  LayoutGrid,
  List,
  ArrowRightLeft,
  Undo2,
  ArrowUpRight,
  Phone,
  Eye,
  EyeOff,
  RotateCw,
} from 'lucide-react'
import { ChevronDown } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell as RCell,
} from 'recharts'
import {
  fetchPayments,
  createPayment,
  updatePayment,
  cancelPayment,
  fetchEncounters,
  fetchCheques,
  createCheque,
  updateCheque,
  fetchPaymentPlans,
  createPaymentPlan,
  updatePaymentPlan,
  cancelPaymentPlan,
  updateInstallment,
  fetchPatients,
  fetchExpenses,
  createExpense,
  updateExpense,
  deactivateExpense,
  fetchTreatments,
  fetchImplantCases,
  fetchImplantCostItems,
  fetchDoctors,
  fetchStaff,
  fetchLabOrders,
} from '../lib/api'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import { normalizeDoctorIdentityName } from '../lib/doctorName'
import { buildDoctorShareConfigFromRecord, calculateDoctorShare } from '../lib/doctorShare'
import { buildDoctorSettlementSummary, type DoctorSettlementEntry } from '../lib/doctorSettlementLedger'
import {
  currentDoctorWorkMonth,
  doctorWorkDate,
  treatmentEarnedDate,
  validateDoctorWorkPeriod,
} from '../lib/doctorWorkPeriod'
import { buildSchedule, splitAmount, planProgress, reconcilePlan } from '../lib/installments'
import {
  toJalaliDisplay,
  toJalaliStringPretty,
  getJalaliMonthYear,
  jalaliToGregorian,
  jalaliMonthLength,
  formatCurrency,
  formatNumber,
  toPersianDigits,
  toEnglishDigits,
} from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import {
  Payment,
  Encounter,
  Cheque,
  PaymentPlanWithRelations,
  Patient,
  Expense,
  Treatment,
  ImplantCase,
  Installment,
  LabOrder,
  Doctor,
} from '../types'
import { calcAllPatientBalances, calcClinicCreditTotal, describeFinancialStanding } from '../lib/finance'
import {
  fetchBillingPatientDirectory,
  projectedPatientBalances,
  type PatientChoice,
  type FinancialPatientCost,
} from '../lib/billingPatientDirectory'
import { getActivePrincipal } from '../lib/tenantSession'
import { canAccess } from '../lib/permissions'
import { isDemoMode } from '../lib/demoMode'
import { subscribeSync } from '../lib/sync'
import { db } from '../lib/db'
import { downloadICSReminder } from '../lib/icsReminder'
import { fetchCashRegisterSessions, openCashRegisterSession, closeCashRegisterSession } from '../lib/api'
import type { CashRegisterSession } from '../types'
import {
  Wizard,
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  Spinner,
  EmptyState,
  Tabs,
  showToast,
  Modal,
  FilterChip,
} from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { CurrencyInput } from '../components/CurrencyInput'
import { tileThemes, getHashColor } from '../lib/colors'
import { ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { recordAuditLog } from '../lib/auditLogger'

// ============================================================================
// Constants
// ============================================================================

const paymentMethods: { value: string; label: string; color: string }[] = [
  { value: 'cash', label: 'نقدی', color: 'success' },
  { value: 'card', label: 'کارت', color: 'primary' },
  { value: 'transfer', label: 'انتقال بانکی', color: 'accent' },
  { value: 'installment', label: 'اقساط', color: 'warning' },
  { value: 'cheque', label: 'چک', color: 'warning' },
  { value: 'cheque_endorsement', label: 'واگذاری چک (خرج شده)', color: 'info' },
  { value: 'insurance', label: 'بیمه', color: 'secondary' },
]

const paymentStatuses: { value: string; label: string; color: string }[] = [
  { value: 'completed', label: 'تکمیل شده', color: 'success' },
  { value: 'pending', label: 'در انتظار', color: 'warning' },
  { value: 'failed', label: 'ناموفق', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
  { value: 'voided', label: 'باطل شده', color: 'error' },
]

const chequeStatuses: { value: string; label: string; color: string }[] = [
  { value: 'pending', label: 'در انتظار (نزد صندوق)', color: 'warning' },
  { value: 'deposited', label: 'واگذار به بانک (در جریان وصول)', color: 'primary' },
  { value: 'cleared', label: 'پاس شد', color: 'success' },
  { value: 'transferred', label: 'خرج شده (واگذار به غیر)', color: 'info' },
  { value: 'bounced', label: 'برگشت خورده', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

const planStatuses: { value: string; label: string; color: string }[] = [
  { value: 'active', label: 'فعال', color: 'success' },
  { value: 'completed', label: 'تکمیل شده', color: 'primary' },
  { value: 'defaulted', label: 'نکول', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

const pieColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

const persianMonthNames = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
]

// ============================================================================
// Main Component
// ============================================================================

export default function Billing() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const navigate = useNavigate()
  // Closed on open: the payment list is why this page exists.
  const [chartsOpen, setChartsOpen] = useState(false)
  const [financeOverviewPatientId, setFinanceOverviewPatientId] = useState<string | null>(null)
  const [showQBankBalance, setShowQBankBalance] = useState(true)
  const location = useLocation()
  const returnPatientRef = useRef<string | null>(null)

  const [payments, setPayments] = useState<Payment[]>([])
  const [encounters, setEncounters] = useState<Encounter[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  // MOD-FEAT-020: needed to turn a payment's doctor_id into a name.
  const [doctors, setDoctors] = useState<Array<{ id: string; name: string | null } & Partial<Doctor>>>([])
  const [staffMembers, setStaffMembers] = useState<Array<{ id: string; full_name: string; share_type?: string | null; share_percentage?: number | null; fixed_share_amount?: number | null }>>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [implantCostItems, setImplantCostItems] = useState<Awaited<ReturnType<typeof fetchImplantCostItems>>>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlanWithRelations[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [patients, setPatients] = useState<PatientChoice[]>([])
  const [clinicalPatients, setClinicalPatients] = useState<Patient[]>([])
  const [financialPatientCosts, setFinancialPatientCosts] = useState<FinancialPatientCost[] | null>(null)
  const [financialProjectionPending, setFinancialProjectionPending] = useState(false)
  const projectionSyncRef = useRef<string | null>(null)
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [initialLoadError, setInitialLoadError] = useState(false)
  const initialLoadSettledRef = useRef(false)
  const financialReadinessWaitingRef = useRef(false)
  const loadInFlightRef = useRef(false)
  const reloadRequestedRef = useRef(false)

  // Tab state
  const [activeTab, setActiveTab] = useState('payments')
  const [doctorWorkPeriod, setDoctorWorkPeriod] = useState(() => currentDoctorWorkMonth())
  const [doctorAllTime, setDoctorAllTime] = useState(false)
  const [expandedDoctorWorkId, setExpandedDoctorWorkId] = useState<string | null>(null)

  // Dentify Pro Unified Modals
  const [dentifyInvoiceModalOpen, setDentifyInvoiceModalOpen] = useState(false)
  const [selectedDentifyPatient, setSelectedDentifyPatient] = useState<any>(null)

  // Dual View Modes ('grid' vs 'table') standardized with Patients.tsx
  const [viewMode, setViewModeState] = useViewMode<'grid' | 'table'>('minadent-billing-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewModeState(mode)
  }

  // Quick filter status pills rail
  const [quickFilter, setQuickFilter] = useState<
    'all' | 'card' | 'cash' | 'transfer' | 'installment' | 'cheque' | 'debtors' | 'creditors'
  >('all')
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'debtors' | 'creditors'>('all')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [filterMethod, setFilterMethod] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterChequeStatus, setFilterChequeStatus] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Unified Payment Modal
  const { profile } = useAuth()
  const canManagerEdit = canEditFinancialPrice(profile?.role)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null)
  const [paymentInitialValues, setPaymentInitialValues] = useState<UnifiedPaymentInitialValues | undefined>(undefined)
  const [selectedPaymentPatientId, setSelectedPaymentPatientId] = useState<string>('')
  const [cashSessions, setCashSessions] = useState<CashRegisterSession[]>([])
  const [openSession, setOpenSession] = useState<CashRegisterSession | null>(null)
  const [openingBalanceInput, setOpeningBalanceInput] = useState('')
  const [countedBalanceInput, setCountedBalanceInput] = useState('')
  const [closingNotes, setClosingNotes] = useState('')
  const [savingRegister, setSavingRegister] = useState(false)
  const [ledgerSummaryOpen, setLedgerSummaryOpen] = useState(false)

  // Cheque modal
  const [chequeModalOpen, setChequeModalOpen] = useState(false)
  const [chequeWizardStep, setChequeWizardStep] = useState(0)
  const [savingCheque, setSavingCheque] = useState(false)
  const [chequeForm, setChequeForm] = useState({
    patient_id: '',
    amount: '',
    bank_name: '',
    branch: '',
    cheque_number: '',
    account_number: '',
    issue_date: clinicLocalDate(),
    due_date: clinicLocalDate(),
    payee_name: '',
    sayad_id: '',
    sayad_status: 'white' as SayadCreditStatus,
    notes: '',
    status: 'pending',
    // MOD-FEAT-029: تا امروز فرم همیشه purpose: 'payment' می‌نوشت، پس
    // چک ضمانت اصلاً قابل ساخت نبود.
    isGuarantee: false,
    payment_plan_id: '',
  })

  // Cheque transfer (خرج چک / واگذاری به غیر)
  const [transferModalOpen, setTransferModalOpen] = useState(false)
  const [chequeToTransfer, setChequeToTransfer] = useState<Cheque | null>(null)
  const [transferForm, setTransferForm] = useState<ChequeTransferDraft>({
    transferred_to_name: '',
    transferred_to_type: 'laboratory',
    transferred_date: clinicLocalDate(),
    transferred_notes: '',
  })
  const [savingTransfer, setSavingTransfer] = useState(false)

  // Guarantee return modal (استرداد چک ضمانت به بیمار)
  const [guaranteeReturnModalOpen, setGuaranteeReturnModalOpen] = useState(false)
  const [chequeToReturn, setChequeToReturn] = useState<Cheque | null>(null)
  const [guaranteeReturnForm, setGuaranteeReturnForm] = useState<GuaranteeReturnDraft>({
    guarantee_returned_at: clinicLocalDate(),
    guarantee_return_notes: '',
  })
  const [savingGuaranteeReturn, setSavingGuaranteeReturn] = useState(false)

  // Cheque quick filter tab
  const [chequeFilterTab, setChequeFilterTab] = useState<
    'all' | 'pending' | 'transferred' | 'guarantee' | 'bounced' | 'cleared'
  >('all')

  // Payment plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false)
  const [rescheduleInstallment, setRescheduleInstallment] = useState<any>(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [savingReschedule, setSavingReschedule] = useState(false)
  // Real gap found from a walkthrough: an installment could only be
  // marked paid instantly in cash — no way to record "patient gave a
  // post-dated cheque for THIS installment" (the common monthly-cheque
  // pattern). This modal captures that cheque's details; the installment
  // itself only becomes 'paid' later, when that specific cheque clears.
  const [chequeInstallment, setChequeInstallment] = useState<{ inst: any; plan: any } | null>(null)
  const [instChequeForm, setInstChequeForm] = useState({
    bank_name: '',
    cheque_number: '',
    account_number: '',
    sayad_id: '',
    due_date: '',
    payee_name: '',
  })
  const [savingInstCheque, setSavingInstCheque] = useState(false)
  const [planWizardStep, setPlanWizardStep] = useState(0)
  const [savingPlan, setSavingPlan] = useState(false)
  const [planForm, setPlanForm] = useState({
    patient_id: '',
    encounter_id: '',
    total_amount: '',
    installment_count: '3',
    start_date: clinicLocalDate(),
    notes: '',
    // Guarantee cheque — always required, covers the full remaining
    // balance, separate from the (cash-only) monthly installments.
    guarantee_bank_name: '',
    guarantee_branch: '',
    guarantee_cheque_number: '',
    guarantee_account_number: '',
    guarantee_sayad_id: '',
    guarantee_issue_date: clinicLocalDate(),
    guarantee_due_date: '',
    guarantee_payee_name: '',
  })

  // Expense modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [expenseWizardStep, setExpenseWizardStep] = useState(0)
  const [savingExpense, setSavingExpense] = useState(false)
  const [expenseForm, setExpenseForm] = useState({
    category: '',
    amount: '',
    description: '',
    date: clinicLocalDate(),
    payment_method: 'cash',
  })

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async (): Promise<void> => {
    if (loadInFlightRef.current) {
      reloadRequestedRef.current = true
      return
    }
    loadInFlightRef.current = true
    setLoading(!initialLoadSettledRef.current)
    setInitialLoadError(false)
    try {
      const [pays, encs, chqs, plans, pats, exps, trts, implCases, implCostItems, cashSess, docs, staffList, labs] = await Promise.all([
        fetchPayments(),
        fetchEncounters(),
        fetchCheques(),
        fetchPaymentPlans(),
        canAccess(getActivePrincipal()?.role, '/patients') || isDemoMode()
          ? fetchPatients().then((patients) => ({ patients, clinicalPatients: patients, costs: null }))
          : fetchBillingPatientDirectory().then((directory) => ({ ...directory, clinicalPatients: [] })),
        fetchExpenses(),
        fetchTreatments(),
        fetchImplantCases(),
        fetchImplantCostItems(),
        fetchCashRegisterSessions(),
        fetchDoctors(),
        fetchStaff().catch(() => []),
        fetchLabOrders(),
      ])
      if (pats.costs !== null && !(await db.sync_meta.get(`${getActivePrincipal()?.clinic_id}:payments`))) {
        financialReadinessWaitingRef.current = true
        return
      }
      financialReadinessWaitingRef.current = false
      // The directory request may span many pages. Re-read receipts after the
      // successful-pull marker, not the earlier parallel cold-cache snapshot.
      setPayments(pats.costs === null ? pays : await fetchPayments())
      setEncounters(encs)
      setCheques(chqs)
      setPaymentPlans(plans)
      setPatients(pats.patients)
      setClinicalPatients(pats.clinicalPatients)
      setFinancialPatientCosts(pats.costs)
      setExpenses(exps)
      setTreatments(trts)
      setImplantCases(implCases)
      setImplantCostItems(implCostItems)
      setDoctors(docs as never)
      setStaffMembers(staffList || [])
      setCashSessions(cashSess)
      setOpenSession(cashSess.find((s) => s.status === 'open') || null)
      setLabOrders(labs)
      initialLoadSettledRef.current = true
    } catch (err) {
      financialReadinessWaitingRef.current = false
      console.error('Error loading billing data:', err)
      showToast('error', 'خطا در بارگذاری اطلاعات مالی')
      if (!initialLoadSettledRef.current) setInitialLoadError(true)
    } finally {
      setLoading(financialReadinessWaitingRef.current && !initialLoadSettledRef.current)
      loadInFlightRef.current = false
      if (reloadRequestedRef.current) {
        reloadRequestedRef.current = false
        queueMicrotask(() => {
          void loadData()
        })
      }
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useEffect(
    () =>
      subscribeSync((status, pending, lastSync, failed) => {
        setFinancialProjectionPending(pending > 0 || failed > 0 || status === 'error' || status === 'offline')
        const previous = projectionSyncRef.current
        projectionSyncRef.current = lastSync
        if (
          (financialPatientCosts !== null || financialReadinessWaitingRef.current) &&
          lastSync &&
          previous !== lastSync &&
          pending === 0
        )
          void loadData()
      }),
    [loadData, financialPatientCosts]
  )
  useDataRefresh(
    [
      'payments',
      'treatments',
      'implant_cases',
      'implant_cost_items',
      'cheques',
      'payment_plans',
      'installments',
      'expenses',
      'patients',
      'cash_register_sessions',
      'encounters',
      'lab_orders',
    ],
    loadData
  )
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Arrived here from a finished treatment session's 'ارسال به مالی'
  // button — carries the patient, encounter, and calculated total so
  // staff doesn't re-enter anything already known, and opens straight
  /**
   * MOD-FEAT-030: opens the payment form already knowing the patient and
   * what they still owe. Shared by the cross-page hand-off below and by
   * the shortcut on each payment card, so the amount suggested is
   * produced in one place rather than two that can disagree.
   */
  const openPaymentModal = (patientId: string, amount?: number) => {
    setEditingPayment(null)
    setSelectedPaymentPatientId(patientId)
    const owed = amount ?? patientBalancesMap.get(patientId)?.balance ?? 0
    setPaymentInitialValues({
      amount: owed > 0 ? owed : undefined,
    })
    setPaymentModalOpen(true)
  }

  const openEditPaymentModal = (payment: Payment) => {
    h.tap()
    setEditingPayment(payment)
    setSelectedPaymentPatientId(payment.patient_id)
    setPaymentInitialValues(undefined)
    setPaymentModalOpen(true)
  }

  // into recording the payment instead of a plain patient list.
  useEffect(() => {
    const state = location.state as {
      openPaymentForPatientId?: string
      suggestedAmount?: number
      fromEncounterId?: string
      fromTreatmentId?: string
      fromImplantCaseId?: string
      suggestedDoctorId?: string
      suggestedToothNumber?: string
      suggestedNote?: string
      initialTab?: string
      filterPatientName?: string
    } | null
    if (!state) return
    if (state.initialTab) {
      setActiveTab(state.initialTab)
      if (state.filterPatientName) setSearchQuery(state.filterPatientName)
      navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { replace: true, state: null }
      )
      return
    }
    if (!state.openPaymentForPatientId) return
    returnPatientRef.current = state.openPaymentForPatientId
    const enc = state.fromEncounterId ? encounters.find((x) => x.id === state.fromEncounterId) : undefined
    setEditingPayment(null)
    setSelectedPaymentPatientId(state.openPaymentForPatientId)
    setPaymentInitialValues({
      amount: state.suggestedAmount,
      doctorId: state.suggestedDoctorId || enc?.doctor_id || '',
      toothNumber: state.suggestedToothNumber || '',
      treatmentId: state.fromTreatmentId || '',
      implantCaseId: state.fromImplantCaseId || '',
      encounterId: state.fromEncounterId || '',
      description: state.suggestedNote || '',
    })
    setPaymentModalOpen(true)
    navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace: true, state: null }
    )
  }, [
    location.state,
    location.pathname,
    location.search,
    location.hash,
    navigate,
    encounters,
  ])

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  const patientMap = useMemo(() => {
    const map = new Map<string, PatientChoice>()
    patients.forEach((p) => map.set(p.id, p))
    return map
  }, [patients])

  const getPatientName = useCallback(
    (patientId: string) => {
      const p = patientMap.get(patientId)
      return p ? `${p.first_name} ${p.last_name}` : 'نامشخص'
    },
    [patientMap]
  )

  // Top-level (not nested inside another useMemo) so both `stats` below
  // and the payment-form debt breakdown can both read the full
  // per-patient balance objects (not just the plain balance number).
  const patientBalancesMap = useMemo(
    () =>
      financialPatientCosts === null
        ? calcAllPatientBalances(payments, treatments, implantCases, implantCostItems).byPatient
        : projectedPatientBalances(financialPatientCosts, payments),
    [payments, treatments, implantCases, implantCostItems, financialPatientCosts]
  )

  const stats = useMemo(() => {
    const totalRevenue = payments.filter((p) => p.status === 'completed').reduce((sum, p) => sum + p.amount, 0)
    const currentJalaliMonth = getJalaliMonthYear(clinicLocalDate())
    const monthlyRevenue = payments
      .filter((p) => {
        if (p.status !== 'completed' || !p.payment_date) return false
        const pm = getJalaliMonthYear(p.payment_date)
        return pm.year === currentJalaliMonth.year && pm.month === currentJalaliMonth.month
      })
      .reduce((sum, p) => sum + p.amount, 0)
    // Guarantee cheques are collateral against a payment plan's balance —
    // that balance is already counted once in outstandingBalance via the
    // plan's installments, so including the guarantee cheque here too
    // would double-count the same debt as if it were separate incoming cash.
    const pendingCheques = cheques.filter(
      (c) => c.purpose !== 'guarantee' && (c.status === 'pending' || c.status === 'deposited')
    )
    const pendingChequeAmount = pendingCheques.reduce((sum, c) => sum + c.amount, 0)
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0)

    // Same shared basis (treatments minus payments) as Dashboard and
    // Patients, so the number is provably identical everywhere instead
    // of silently drifting from a cached encounters.total_amount field.
    const outstandingBalance = Array.from(patientBalancesMap.values()).reduce(
      (s, fin) => s + (fin.balance > 0 ? fin.balance : 0),
      0
    )
    const patientBalances = new Map(Array.from(patientBalancesMap.entries()).map(([id, fin]) => [id, fin.balance]))

    return {
      totalRevenue,
      monthlyRevenue,
      pendingCheques: pendingCheques.length,
      pendingChequeAmount,
      outstandingBalance,
      patientBalances,
      totalExpenses,
    }
  }, [payments, cheques, expenses, patientBalancesMap])

  // Revenue chart data - last 6 true Jalali months
  const revenueChartData = useMemo(() => {
    const cur = getJalaliMonthYear(clinicLocalDate())
    const data: { month: string; revenue: number }[] = []
    for (let i = 5; i >= 0; i--) {
      let jm = cur.month - i
      let jy = cur.year
      while (jm <= 0) {
        jm += 12
        jy -= 1
      }
      const monthStart = jalaliToGregorian(jy, jm, 1)
      const monthEnd = jalaliToGregorian(jy, jm, jalaliMonthLength(jy, jm))
      const monthRevenue = payments
        .filter((p) => p.status === 'completed' && p.payment_date >= monthStart && p.payment_date <= monthEnd)
        .reduce((sum, p) => sum + p.amount, 0)
      data.push({ month: persianMonthNames[jm - 1], revenue: monthRevenue })
    }
    return data
  }, [payments])

  // Payment method distribution for pie chart
  const pieChartData = useMemo(() => {
    const methodCounts = new Map<string, number>()
    payments
      .filter((p) => p.status === 'completed')
      .forEach((p) => {
        methodCounts.set(p.payment_method, (methodCounts.get(p.payment_method) || 0) + p.amount)
      })
    return paymentMethods
      .map((m) => ({
        name: m.label,
        value: methodCounts.get(m.value) || 0,
      }))
      .filter((d) => d.value > 0)
  }, [payments])

  // Filtered payments
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      // Quick filter
      if (quickFilter === 'card' && p.payment_method !== 'card') return false
      if (quickFilter === 'cash' && p.payment_method !== 'cash') return false
      if (quickFilter === 'transfer' && p.payment_method !== 'transfer') return false
      if (quickFilter === 'installment' && p.payment_method !== 'installment') return false
      if (quickFilter === 'cheque' && p.payment_method !== 'cheque') return false
      if (quickFilter === 'debtors') {
        const bal = patientBalancesMap.get(p.patient_id)?.balance ?? 0
        if (bal <= 0) return false
      }
      if (quickFilter === 'creditors') {
        const bal = patientBalancesMap.get(p.patient_id)?.balance ?? 0
        if (bal >= 0) return false
      }

      if (searchQuery) {
        const name = toEnglishDigits(getPatientName(p.patient_id)).toLowerCase()
        const pat = patientMap.get(p.patient_id)
        const file = toEnglishDigits(pat?.file_number || '').toLowerCase()
        const rrn = toEnglishDigits(p.pos_rrn || '').toLowerCase()
        const ref = toEnglishDigits(p.reference || '').toLowerCase()
        const q = toEnglishDigits(searchQuery).toLowerCase()
        if (!name.includes(q) && !file.includes(q) && !rrn.includes(q) && !ref.includes(q)) return false
      }
      if (filterMethod && p.payment_method !== filterMethod) return false
      if (filterStatus && p.status !== filterStatus) return false
      return true
    })
  }, [payments, quickFilter, searchQuery, filterMethod, filterStatus, patientBalancesMap, getPatientName, patientMap])

  // Filtered cheques
  const filteredCheques = useMemo(() => {
    return cheques.filter((c) => {
      if (searchQuery) {
        const name = toEnglishDigits(getPatientName(c.patient_id)).toLowerCase()
        const chequeNo = c.cheque_number ? toEnglishDigits(String(c.cheque_number)).toLowerCase() : ''
        const recipient = c.transferred_to_name ? c.transferred_to_name.toLowerCase() : ''
        const bank = c.bank_name ? c.bank_name.toLowerCase() : ''
        const q = toEnglishDigits(searchQuery).toLowerCase().trim()
        if (!name.includes(q) && !chequeNo.includes(q) && !recipient.includes(q) && !bank.includes(q)) return false
      }
      if (filterChequeStatus && c.status !== filterChequeStatus) return false

      if (chequeFilterTab === 'pending') {
        return c.status === 'pending' && c.purpose !== 'guarantee'
      }
      if (chequeFilterTab === 'transferred') {
        return c.status === 'transferred'
      }
      if (chequeFilterTab === 'guarantee') {
        return c.purpose === 'guarantee'
      }
      if (chequeFilterTab === 'bounced') {
        return c.status === 'bounced'
      }
      if (chequeFilterTab === 'cleared') {
        return c.status === 'cleared'
      }
      return true
    })
  }, [cheques, searchQuery, filterChequeStatus, chequeFilterTab, getPatientName])

  const paymentPagination = useListPagination(filteredPayments)
  const chequePagination = useListPagination(filteredCheques)
  const planPagination = useListPagination(paymentPlans)

  // Patient balances list (debtors + overpaid/credit accounts)
  const patientBalanceList = useMemo(() => {
    return Array.from(stats.patientBalances.entries())
      .map(([patientId, balance]) => ({ patientId, balance }))
      .filter((b) => b.balance > 0)
      .sort((a, b) => b.balance - a.balance)
  }, [stats.patientBalances])

  const patientCreditList = useMemo(() => {
    return Array.from(stats.patientBalances.entries())
      .map(([patientId, balance]) => ({ patientId, balance }))
      .filter((b) => b.balance < 0)
      .sort((a, b) => a.balance - b.balance)
  }, [stats.patientBalances])

  const clinicTotalCredit = useMemo(() => calcClinicCreditTotal(patientBalancesMap), [patientBalancesMap])

  // Quick maps for clickable Cheque & Installment indicators directly on every Billing card/row
  const patientObligationSummaryMap = useMemo(() => {
    const todayStr = clinicLocalDate()
    const map = new Map<
      string,
      {
        activeCheques: number
        bouncedCheques: number
        unpaidInstallments: number
        overdueInstallments: number
      }
    >()
    const ensure = (pid: string) => {
      let cur = map.get(pid)
      if (!cur) {
        cur = { activeCheques: 0, bouncedCheques: 0, unpaidInstallments: 0, overdueInstallments: 0 }
        map.set(pid, cur)
      }
      return cur
    }
    for (const ch of cheques) {
      if (ch.status === 'cancelled' || ch.status === 'cleared' || ch.status === 'transferred') continue
      const entry = ensure(ch.patient_id)
      entry.activeCheques += 1
      if (ch.status === 'bounced' || (ch.due_date && ch.due_date < todayStr)) {
        entry.bouncedCheques += 1
      }
    }
    for (const plan of paymentPlans) {
      if (plan.status === 'cancelled' || plan.status === 'completed') continue
      const insts = plan.installments || []
      for (const inst of insts) {
        if (inst.status === 'paid' || inst.status === 'cancelled') continue
        const entry = ensure(plan.patient_id)
        entry.unpaidInstallments += 1
        if (inst.due_date && inst.due_date < todayStr) {
          entry.overdueInstallments += 1
        }
      }
    }
    return map
  }, [cheques, paymentPlans])

  // ===========================================================================
  // Handlers
  // ===========================================================================

  const handleSaveCheque = () => {
    if (!chequeForm.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!chequeForm.amount || Number(chequeForm.amount) <= 0) {
      chimes.playWarning()
      showToast('error', 'مبلغ را وارد کنید')
      return
    }
    const patient = patientMap.get(chequeForm.patient_id)
    confirmAction({
      type: 'create',
      title: 'ثبت چک',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'مبلغ', value: `${formatCurrency(Number(chequeForm.amount))} ت` },
        { label: 'بانک', value: chequeForm.bank_name || '-' },
        { label: 'سررسید', value: toJalaliDisplay(chequeForm.due_date) },
        ...(chequeForm.sayad_status
          ? [
              {
                label: 'رتبه صیاد',
                value: SAYAD_STATUS_CONFIG[chequeForm.sayad_status]?.label || chequeForm.sayad_status,
              },
            ]
          : []),
      ],
      confirmLabel: 'ثبت چک',
      onConfirm: async () => {
        setSavingCheque(true)
        try {
          const createdCheque = await createCheque({
            patient_id: chequeForm.patient_id,
            amount: Number(chequeForm.amount),
            bank_name: chequeForm.bank_name || null,
            branch: chequeForm.branch || null,
            cheque_number: chequeForm.cheque_number || null,
            account_number: chequeForm.account_number || null,
            issue_date: chequeForm.issue_date,
            due_date: chequeForm.due_date,
            payee_name: chequeForm.payee_name || null,
            sayad_id: toEnglishDigits(chequeForm.sayad_id || '').trim() || null,
            notes: chequeForm.notes || null,
            sayad_status: chequeForm.sayad_status || 'white',
            purpose: chequeForm.isGuarantee ? 'guarantee' : 'payment',
            payment_plan_id: chequeForm.isGuarantee ? chequeForm.payment_plan_id || null : null,
            status: chequeForm.status,
            created_by: profile?.id || null,
          })
          if (chequeForm.status === 'cleared' && !chequeForm.isGuarantee) {
            const directPlan = planChequeStatusTransition(
              { ...createdCheque, status: 'pending' },
              'cleared',
              payments
            )
            if (directPlan.allowed && directPlan.creditPaymentToCreate) {
              await createPayment({
                patient_id: directPlan.creditPaymentToCreate.patient_id,
                encounter_id: null,
                amount: directPlan.creditPaymentToCreate.amount,
                payment_method: directPlan.creditPaymentToCreate.payment_method,
                reference: directPlan.creditPaymentToCreate.reference,
                notes: directPlan.creditPaymentToCreate.notes || `وصول چک شماره ${createdCheque.cheque_number || '-'}`,
                status: directPlan.creditPaymentToCreate.status,
                payment_date: clinicLocalDate(),
                created_by: profile?.id || null,
              })
            }
          }
          chimes.playSuccess()
          showToast('success', 'چک ثبت شد')
          setChequeModalOpen(false)
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ثبت')
        } finally {
          setSavingCheque(false)
        }
      },
    })
  }

  const handleSavePlan = () => {
    if (!planForm.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!planForm.total_amount || Number(planForm.total_amount) <= 0) {
      chimes.playWarning()
      showToast('error', 'مبلغ کل را وارد کنید')
      return
    }
    const count = Number(planForm.installment_count)
    if (count < 1) {
      chimes.playWarning()
      showToast('error', 'تعداد اقساط باید حداقل ۱ باشد')
      return
    }
    // Guarantee cheque is always mandatory for a payment plan — it secures
    // the full balance, separate from the cash-only monthly installments.
    if (!planForm.guarantee_cheque_number.trim()) {
      chimes.playWarning()
      showToast('error', 'شماره چک ضمانت الزامی است')
      return
    }
    if (!planForm.guarantee_due_date) {
      chimes.playWarning()
      showToast('error', 'تاریخ سررسید چک ضمانت الزامی است')
      return
    }
    const guaranteeSayadDigits = toEnglishDigits(planForm.guarantee_sayad_id || '').trim()
    if (guaranteeSayadDigits && (guaranteeSayadDigits.length !== 16 || !/^[0-9]+$/.test(guaranteeSayadDigits))) {
      chimes.playWarning()
      showToast('error', 'شناسه صیاد چک ضمانت باید ۱۶ رقم باشد')
      return
    }
    const patient = patientMap.get(planForm.patient_id)
    confirmAction({
      type: 'create',
      title: 'طرح قسطی جدید',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'مبلغ کل', value: `${formatCurrency(Number(planForm.total_amount))} ت` },
        { label: 'تعداد اقساط', value: toPersianDigits(count) },
        // Shows the real first and last figures rather than one rounded
        // number the final instalment will not match.
        {
          label: 'مبلغ هر قسط',
          value: (() => {
            const parts = splitAmount(Number(planForm.total_amount), count)
            const first = parts[0] ?? 0
            const last = parts[parts.length - 1] ?? 0
            return first === last
              ? `${formatCurrency(first)} ت`
              : `${formatCurrency(first)} ت — قسط آخر ${formatCurrency(last)} ت`
          })(),
        },
        {
          label: 'چک ضمانت',
          value: `${formatCurrency(Number(planForm.total_amount))} ت — شماره ${planForm.guarantee_cheque_number}`,
          highlight: true,
        },
      ],
      confirmLabel: 'ایجاد طرح',
      onConfirm: async () => {
        setSavingPlan(true)
        try {
          const totalAmount = Number(planForm.total_amount)
          // Amounts and dates come from one tested place. The version
          // that lived here used Date.setMonth, which overflows: a plan
          // starting 31 January put its second instalment on 3 March.
          const installments = buildSchedule(totalAmount, count, planForm.start_date).map((row) => ({
            patient_id: planForm.patient_id,
            installment_number: row.installment_number,
            amount: row.amount,
            due_date: row.due_date,
            status: 'pending',
          }))
          await createPaymentPlan(
            {
              patient_id: planForm.patient_id,
              encounter_id: planForm.encounter_id || null,
              total_amount: totalAmount,
              installment_count: count,
              start_date: planForm.start_date,
              status: 'active',
              notes: planForm.notes || null,
              created_by: null,
            },
            installments,
            {
              patient_id: planForm.patient_id,
              bank_name: planForm.guarantee_bank_name || null,
              branch: planForm.guarantee_branch || null,
              cheque_number: planForm.guarantee_cheque_number,
              account_number: planForm.guarantee_account_number || null,
              sayad_id: guaranteeSayadDigits || null,
              issue_date: planForm.guarantee_issue_date,
              due_date: planForm.guarantee_due_date,
              payee_name: planForm.guarantee_payee_name || null,
              status: 'pending',
              notes: 'چک ضمانت طرح قسطی',
              created_by: null,
            }
          )
          chimes.playSuccess()
          showToast('success', 'طرح قسطی و چک ضمانت ایجاد شد')
          setPlanModalOpen(false)
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا')
        } finally {
          setSavingPlan(false)
        }
      },
    })
  }

  const handleDeleteCheque = (cheque: Cheque) => {
    h.tap()
    // Per clinic policy: a cheque (a real financial/legal instrument) is
    // never permanently deleted. Marking it 'لغو شده' (cancelled) keeps
    // it fully visible in every list forever — it's the honest record
    // of "this cheque was voided", not an erased one.
    confirmAction({
      type: 'status',
      title: 'لغو چک',
      warning: 'این چک هیچ‌وقت پاک نمی‌شود — فقط به‌عنوان لغو‌شده علامت می‌خورد و در سوابق باقی می‌ماند.',
      fields: [
        { label: 'بیمار', value: getPatientName(cheque.patient_id), highlight: true },
        { label: 'مبلغ', value: `${formatCurrency(cheque.amount)} ت` },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          const cancelPlan = planChequeStatusTransition(cheque, 'cancelled', payments)
          await updateCheque(cheque.id, { status: 'cancelled' })
          if (cancelPlan.paymentIdToCancel) {
            await cancelPayment(cancelPlan.paymentIdToCancel)
            if (cheque.installment_id) {
              await updateInstallment(cheque.installment_id, { status: 'pending', payment_date: null })
            }
          }
          chimes.playPop()
          showToast('success', 'چک لغو شد — در سوابق باقی ماند')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  const handleDeletePlan = (plan: PaymentPlanWithRelations) => {
    h.tap()
    // Same policy as cheques/payments above — a payment plan (and the
    // guarantee cheque + installments it's tied to) is never permanently
    // deleted, only marked cancelled.
    confirmAction({
      type: 'status',
      title: 'لغو طرح قسطی',
      warning: 'این طرح هیچ‌وقت پاک نمی‌شود — فقط به‌عنوان لغو‌شده علامت می‌خورد و در سوابق باقی می‌ماند.',
      fields: [
        { label: 'بیمار', value: getPatientName(plan.patient_id), highlight: true },
        { label: 'مبلغ کل', value: `${formatCurrency(plan.total_amount)} ت` },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await cancelPaymentPlan(plan.id)
          chimes.playPop()
          showToast('success', 'طرح قسطی و اقساط پرداخت‌نشده آن لغو شد — در سوابق باقی ماند')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  const handleOpenTransferModal = (cheque: Cheque) => {
    h.tap()
    setChequeToTransfer(cheque)
    setTransferForm({
      transferred_to_name: cheque.transferred_to_name || '',
      transferred_to_type: cheque.transferred_to_type || 'laboratory',
      transferred_date: cheque.transferred_date || clinicLocalDate(),
      transferred_notes: cheque.transferred_notes || '',
    })
    setTransferModalOpen(true)
  }

  const handleSaveTransfer = async () => {
    if (!chequeToTransfer) return
    const check = validateChequeTransfer(chequeToTransfer, transferForm)
    if (!check.isValid) {
      showToast('error', check.error || 'خطا در اطلاعات واگذاری')
      return
    }
    const plan = planChequeStatusTransition(chequeToTransfer, 'transferred', payments, transferForm)
    if (!plan.allowed) {
      showToast('error', plan.error || 'واگذاری چک مجاز نیست')
      return
    }
    h.confirm()
    setSavingTransfer(true)
    try {
      await updateCheque(chequeToTransfer.id, {
        status: 'transferred',
        transferred_to_name: transferForm.transferred_to_name.trim(),
        transferred_to_type: transferForm.transferred_to_type,
        transferred_date: transferForm.transferred_date,
        transferred_notes: transferForm.transferred_notes?.trim() || null,
      })
      if (plan.creditPaymentToCreate) {
        await createPayment({
          patient_id: plan.creditPaymentToCreate.patient_id,
          encounter_id: null,
          amount: plan.creditPaymentToCreate.amount,
          payment_method: plan.creditPaymentToCreate.payment_method,
          reference: plan.creditPaymentToCreate.reference,
          notes: plan.creditPaymentToCreate.notes || null,
          status: plan.creditPaymentToCreate.status,
          payment_date: clinicLocalDate(),
          created_by: null,
        })
      }
      chimes.playSuccess()
      showToast('success', `چک با موفقیت خرج شد و به ${transferForm.transferred_to_name} واگذار گردید`)
      setTransferModalOpen(false)
      setChequeToTransfer(null)
      await loadData()
    } catch {
      chimes.playAlarm()
      showToast('error', 'خطا در ثبت واگذاری چک')
    } finally {
      setSavingTransfer(false)
    }
  }

  const handleOpenGuaranteeReturnModal = (cheque: Cheque) => {
    h.tap()
    setChequeToReturn(cheque)
    setGuaranteeReturnForm({
      guarantee_returned_at: cheque.guarantee_returned_at || clinicLocalDate(),
      guarantee_return_notes: cheque.guarantee_return_notes || '',
    })
    setGuaranteeReturnModalOpen(true)
  }

  const handleSaveGuaranteeReturn = async () => {
    if (!chequeToReturn) return
    const check = validateGuaranteeReturn(chequeToReturn, guaranteeReturnForm)
    if (!check.isValid) {
      showToast('error', check.error || 'خطا در اطلاعات عودت چک')
      return
    }
    h.confirm()
    setSavingGuaranteeReturn(true)
    try {
      await updateCheque(chequeToReturn.id, {
        guarantee_status: 'returned',
        guarantee_returned_at: guaranteeReturnForm.guarantee_returned_at,
        guarantee_return_notes: guaranteeReturnForm.guarantee_return_notes?.trim() || null,
      })
      chimes.playSuccess()
      showToast('success', 'چک ضمانت با موفقیت به بیمار مسترد شد')
      setGuaranteeReturnModalOpen(false)
      setChequeToReturn(null)
      await loadData()
    } catch {
      chimes.playAlarm()
      showToast('error', 'خطا در ثبت عودت چک ضمانت')
    } finally {
      setSavingGuaranteeReturn(false)
    }
  }

  const quickChequeStatusChange = (cheque: Cheque, newStatus: string) => {
    h.select()
    if (newStatus === 'transferred') {
      handleOpenTransferModal(cheque)
      return
    }
    const plan = planChequeStatusTransition(
      cheque,
      newStatus as 'pending' | 'deposited' | 'cleared' | 'transferred' | 'bounced' | 'returned' | 'cancelled',
      payments
    )
    if (!plan.allowed) {
      showToast('error', plan.error || 'تغییر وضعیت چک مجاز نیست')
      return
    }
    const meta = chequeStatuses.find((s) => s.value === newStatus) || chequeStatuses[0]
    const willCredit = !!plan.creditPaymentToCreate
    const willReverse = Boolean(plan.paymentIdToCancel || plan.reversalPaymentToCreate)
    confirmAction({
      type: 'status',
      title: 'تغییر وضعیت چک',
      fields: [
        { label: 'بیمار', value: getPatientName(cheque.patient_id), highlight: true },
        { label: 'مبلغ', value: `${formatCurrency(cheque.amount)} ت` },
        { label: 'وضعیت فعلی', value: chequeStatuses.find((s) => s.value === cheque.status)?.label || cheque.status },
        { label: 'وضعیت جدید', value: meta.label, highlight: true },
        ...(willCredit ? [{ label: 'اثر روی مانده‌حساب', value: 'مانده‌حساب بیمار به همین میزان کاهش می‌یابد' }] : []),
        ...(willReverse
          ? [{ label: 'اثر روی مانده‌حساب', value: 'اعتبار ثبت‌شده چک ابطال شده و بدهی به حساب بیمار بازمی‌گردد' }]
          : []),
      ],
      confirmLabel: 'تایید',
      onConfirm: async () => {
        try {
          await updateCheque(cheque.id, { status: newStatus })
          if (plan.creditPaymentToCreate) {
            await createPayment({
              patient_id: plan.creditPaymentToCreate.patient_id,
              encounter_id: null,
              amount: plan.creditPaymentToCreate.amount,
              payment_method: plan.creditPaymentToCreate.payment_method,
              reference: plan.creditPaymentToCreate.reference,
              notes: plan.creditPaymentToCreate.notes || `وصول چک شماره ${cheque.cheque_number || '-'}`,
              status: plan.creditPaymentToCreate.status,
              payment_date: clinicLocalDate(),
              created_by: profile?.id || null,
            })
            if (cheque.installment_id) {
              await updateInstallment(cheque.installment_id, {
                status: 'paid',
                payment_date: clinicLocalDate(),
              })
              const ownerPlan = paymentPlans.find(
                (pl) => pl.id === cheque.payment_plan_id || pl.installments?.some((x: any) => x.id === cheque.installment_id)
              )
              if (ownerPlan && ownerPlan.installments?.every((x: any) => x.id === cheque.installment_id || x.status === 'paid')) {
                await updatePaymentPlan(ownerPlan.id, { status: 'completed' })
              }
            }
          }
          if (plan.paymentIdToCancel) {
            await cancelPayment(plan.paymentIdToCancel)
            if (cheque.installment_id) {
              await updateInstallment(cheque.installment_id, {
                status: 'pending',
                payment_date: null,
              })
            }
          }
          chimes.playSuccess()
          showToast(
            'success',
            willCredit
              ? 'چک وصول شد و مانده‌حساب به‌روز شد'
              : willReverse
                ? 'وضعیت چک تغییر یافت و اعتبار چک در مانده بیمار معکوس گردید'
                : 'وضعیت تغییر کرد'
          )
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا')
        }
      },
    })
  }

  const markInstallmentPaid = (installment: Installment, plan: PaymentPlanWithRelations) => {
    const linkedActiveCheque = cheques.find(
      (c) => c.installment_id === installment.id && (c.status === 'pending' || c.status === 'deposited')
    )
    if (linkedActiveCheque) {
      chimes.playWarning()
      showToast('error', `برای این قسط چک شماره ${linkedActiveCheque.cheque_number || ''} ثبت شده و در انتظار وصول است`)
      return
    }
    h.confirm()
    confirmAction({
      type: 'status',
      title: 'پرداخت قسط',
      fields: [
        {
          label: 'قسط',
          value: `قسط ${toPersianDigits(installment.installment_number)} — ${formatCurrency(installment.amount)} ت`,
          highlight: true,
        },
        { label: 'تاریخ', value: toJalaliDisplay(clinicLocalDate()) },
      ],
      confirmLabel: 'تایید پرداخت',
      onConfirm: async () => {
        try {
          await updateInstallment(installment.id, {
            status: 'paid',
            payment_date: clinicLocalDate(),
          })
          // Same fix as cheques/insurance: an installment's own status
          // field isn't what calcPatientBalance reads — without a real
          // Payment record, the patient's balance stayed unchanged even
          // after every installment was fully paid off.
          await createPayment({
            patient_id: plan.patient_id,
            encounter_id: null,
            amount: installment.amount,
            payment_method: 'cash',
            reference: null,
            notes: `پرداخت قسط ${installment.installment_number} از طرح قسطی`,
            status: 'completed',
            payment_date: clinicLocalDate(),
            created_by: null,
          })
          // If every installment in this plan is now paid, the plan
          // itself should stop showing as 'active' forever.
          const allPaid = plan.installments.every((i) => i.id === installment.id || i.status === 'paid')
          if (allPaid && plan.status !== 'completed') {
            await updatePaymentPlan(plan.id, { status: 'completed' })
          }
          chimes.playSuccess()
          showToast('success', allPaid ? 'قسط پرداخت شد و طرح قسطی تکمیل شد' : 'قسط پرداخت شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا')
        }
      },
    })
  }

  // ===========================================================================
  // Render: Stats
  // ===========================================================================

  const renderStats = () => (
    <ReorderableStatGrid
      storageKey="billing"
      items={[
        {
          key: 'revenue',
          node: (
            <ModuleStatCard
              moduleKey="billing"
              icon={<DollarSign size={20} />}
              label="کل درآمد"
              value={`${formatCurrency(stats.totalRevenue)} ت`}
            />
          ),
        },
        {
          key: 'monthly',
          node: (
            <ModuleStatCard
              moduleKey="billing"
              icon={<TrendingUp size={20} />}
              label="درآمد این ماه"
              value={`${formatCurrency(stats.monthlyRevenue)} ت`}
            />
          ),
        },
        {
          key: 'outstanding',
          node: (
            <ModuleStatCard
              moduleKey="billing"
              icon={<Wallet size={20} />}
              label="مطالبات معوق"
              value={`${formatCurrency(stats.outstandingBalance)} ت`}
            />
          ),
        },
        {
          key: 'cheques',
          node: (
            <ModuleStatCard
              moduleKey="billing"
              icon={<Banknote size={20} />}
              label="چک‌های در انتظار"
              value={`${formatCurrency(stats.pendingChequeAmount)} ت`}
            />
          ),
        },
      ]}
    />
  )

  // ===========================================================================
  // Render: Charts
  // ===========================================================================

  /**
   * MOD-UI-012 | نمودارها جمع‌شونده و پیش‌فرض بسته
   *
   * گزارش مهدی: «این دو تا نمودار رو می‌خوام حالت جمع‌شونده بگذاری… در
   * حالت عادی باید جمع باشه که ما اون نوار سرچ و چیپ و پرداختی‌ها رو
   * اول ببینیم.»
   *
   * Two 220px charts sat above the search box, the tabs and the payment
   * list — so on a phone the daily work of this page began below the
   * fold. A chart is something you consult occasionally; a payment list
   * is why the page is opened. The occasional thing was taking the space
   * of the constant one.
   *
   * Collapsed by default rather than removed: the charts are genuinely
   * useful, just not on every visit.
   */
  const renderCharts = () => {
    if (activeTab === 'shares' || !chartsOpen) return null
    return <div className="mb-2">{renderChartBodies()}</div>
  }

  const renderChartBodies = () => (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {/* Revenue Chart */}
      <Card className="p-4 md:p-6 lg:col-span-2">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-100 mb-3">درآمد ۶ ماه اخیر</h3>
        <div dir="ltr">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueChartData}>
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }} axisLine={false} tickLine={false} />
              <YAxis
                width={50}
                tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : formatNumber(v))}
              />
              <RTooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.18)', backgroundColor: '#0f172a', color: '#f8fafc' }}
                formatter={(value: number) => [`${formatCurrency(value)} تومان`, 'درآمد']}
              />
              <Bar dataKey="revenue" fill={colorTokens.success[500]} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Payment Methods Pie */}
      <Card className="p-4 md:p-6">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-100 mb-3">روش‌های پرداخت</h3>
        {pieChartData.length === 0 ? (
          <div className="flex items-center justify-center h-[220px] text-sm text-slate-400">داده‌ای موجود نیست</div>
        ) : (
          <div dir="ltr">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  innerRadius={40}
                >
                  {pieChartData.map((_, i) => (
                    <RCell key={i} fill={pieColors[i % pieColors.length]} />
                  ))}
                </Pie>
                <RTooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.18)', backgroundColor: '#0f172a', color: '#f8fafc' }}
                  formatter={(value: number) => `${formatCurrency(value)} ت`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="mt-2 space-y-1">
          {pieChartData.map((d, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: pieColors[i % pieColors.length] }} />
              <span className="text-slate-600 dark:text-slate-300">{d.name}</span>
              <span className="text-slate-500 dark:text-slate-400 mr-auto tabular-nums">{formatCurrency(d.value)} ت</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )

  // ===========================================================================
  // Render: Payments Tab
  // ===========================================================================

  const handlePrintReceipt = (p: Payment) => {
    const methodMeta = paymentMethods.find((m) => m.value === p.payment_method) || paymentMethods[0]
    const win = window.open('', '_blank', 'width=550,height=700')
    if (!win) {
      showToast('error', 'اجازه‌ی باز کردن پنجره‌ی چاپ داده نشد')
      return
    }
    const receiptStyles = `
        body { font-family: Tahoma, Arial, sans-serif; padding: 32px; color: #1e293b; }
        .header { text-align: center; border-bottom: 2px solid #0d9488; padding-bottom: 16px; margin-bottom: 24px; }
        .header h1 { color: #0d9488; margin: 0 0 4px; font-size: 22px; }
        .header p { margin: 0; color: #64748b; font-size: 13px; }
        .amount { text-align: center; font-size: 32px; font-weight: 800; color: #0d9488; margin: 24px 0; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        td { padding: 10px; font-size: 14px; border-bottom: 1px solid #f1f5f9; }
        td:first-child { color: #64748b; font-weight: bold; width: 40%; }
        .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; }
        @media print { body { padding: 12px; } }
      `
    const receiptBody = `
        <div class="header"><h1>کلینیک دندانپزشکی مینا</h1><p>رسید پرداخت</p></div>
        <div class="amount">${formatCurrency(p.amount)} تومان</div>
        <table>
          <tr><td>بیمار</td><td>${escapeHtml(getPatientName(p.patient_id))}</td></tr>
          ${(() => {
            const a = resolveAttribution(p, treatments as never, doctors as never, implantCases as never)
            const rows: string[] = []
            if (a.procedureName || a.toothNumber)
              rows.push(
                `<tr><td>بابت</td><td>${escapeHtml(a.procedureName || 'درمان')}${a.toothNumber ? ` — دندان ${escapeHtml(toothCode(a.toothNumber))}` : ''}</td></tr>`
              )
            if (a.doctorName) rows.push(`<tr><td>پزشک</td><td>${escapeHtml(formatDoctorTitle(a.doctorName))}</td></tr>`)
            return rows.join('')
          })()}
          <tr><td>روش پرداخت</td><td>${escapeHtml(methodMeta.label)}</td></tr>
          <tr><td>تاریخ</td><td>${escapeHtml(toJalaliStringPretty(p.payment_date))}</td></tr>
          ${p.reference ? `<tr><td>شماره مرجع</td><td dir="ltr">${escapeHtml(p.reference)}</td></tr>` : ''}
        </table>
        <div class="footer"><span>مینادنت — سیستم مدیریت کلینیک</span><span>مهر و امضا</span></div>
      `
    win.document.write(
      buildPrintDocument({
        title: 'رسید پرداخت',
        styles: receiptStyles,
        bodyHtml: receiptBody,
        shareText: `رسید پرداخت — مینادنت\nبیمار: ${getPatientName(p.patient_id)}\nمبلغ: ${formatCurrency(p.amount)} ت\nتاریخ: ${toJalaliStringPretty(p.payment_date)}`,
      })
    )
    win.document.close()
    win.focus()
  }

  const renderPaymentsTable = () => (
    <div className="clinical-bento-card overflow-x-auto rounded-2xl">
      <table className="w-full text-right border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
            <th className="py-3 px-3">بیمار و پرونده</th>
            <th className="py-3 px-3">مبلغ دریافتی</th>
            <th className="py-3 px-3">روش و مرجع / RRN</th>
            <th className="py-3 px-3">پزشک، دندان و ریز درمان</th>
            <th className="py-3 px-3">تاریخ</th>
            <th className="py-3 px-3">مانده حساب بیمار</th>
            <th className="py-3 px-3">وضعیت</th>
            <th className="py-3 px-3 text-center">عملیات سریع</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {paymentPagination.items.map((p) => {
            const methodMeta = paymentMethods.find((m) => m.value === p.payment_method) || paymentMethods[0]
            const statusMeta = paymentStatuses.find((s) => s.value === p.status) || paymentStatuses[0]
            const pat = patientMap.get(p.patient_id)
            const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ب' : 'م'
            const bal = patientBalancesMap.get(p.patient_id)?.balance ?? 0
            const attribution = resolveAttribution(p, treatments as never, doctors as never, implantCases as never)
            const cleanNotes = stripToothTagFromNotes(p.notes)
            const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null

            return (
              <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'payments' } })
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
                          navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'payments' } })
                        }}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors block"
                      >
                        {getPatientName(p.patient_id)}
                      </button>
                      {pat?.file_number && (
                        <span
                          className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded mt-0.5"
                          dir="ltr"
                        >
                          #{toPersianDigits(pat.file_number)}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {formatCurrency(p.amount)} <span className="text-2xs font-normal text-slate-500">تومان</span>
                  </span>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-0.5 items-start">
                    <Badge color={methodMeta.color}>{methodMeta.label}</Badge>
                    {p.pos_rrn && (
                      <span className="text-2xs font-mono text-emerald-700 dark:text-emerald-300" dir="ltr">
                        RRN: {toPersianDigits(p.pos_rrn)}
                      </span>
                    )}
                    {p.reference && !p.pos_rrn && (
                      <span className="text-2xs text-slate-400 font-mono" dir="ltr">
                        {p.reference}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                    {attribution.doctorName && (
                      <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-2xs font-bold border border-teal-200/70 dark:border-teal-800/50 whitespace-nowrap">
                        {formatDoctorTitle(attribution.doctorName)}
                      </span>
                    )}
                    {attribution.toothNumber && (
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 text-2xs font-bold border border-indigo-200/70 dark:border-indigo-800/50 whitespace-nowrap">
                        دندان {toothLabel(attribution.toothNumber)}
                      </span>
                    )}
                    {attribution.procedureName && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-2xs font-semibold truncate max-w-[180px]">
                        {attribution.procedureName}
                      </span>
                    )}
                    {!attribution.doctorName && !attribution.toothNumber && !attribution.procedureName && (
                      <span className="text-2xs text-slate-400">بابت مشخص نشده</span>
                    )}
                  </div>
                  {cleanNotes && (
                    <p className="text-2xs text-slate-500 dark:text-slate-400 truncate max-w-[240px] mt-1">
                      {cleanNotes}
                    </p>
                  )}
                </td>
                <td className="py-3 px-3 text-slate-500 text-2xs">{toJalaliStringPretty(p.payment_date)}</td>
                <td className="py-3 px-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {bal > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${p.patient_id}`, {
                            state: { initialTab: 'payments', openPaymentModal: true },
                          })
                        }}
                        className="text-2xs font-black text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 rounded-lg border border-rose-200/80 hover:bg-rose-100 transition-colors flex items-center gap-1"
                        title="تسویه سریع مانده بدهی"
                      >
                        <span>مانده: {formatCurrency(bal)} ت</span>
                      </button>
                    ) : (
                      <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                        تسویه
                      </span>
                    )}
                    {(() => {
                      const obs = patientObligationSummaryMap.get(p.patient_id)
                      const pName = getPatientName(p.patient_id)
                      if (!obs) return null
                      return (
                        <>
                          {obs.activeCheques > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                setSearchQuery(pName)
                                setActiveTab('cheques')
                              }}
                              title="مشاهده چک‌های صیادی بیمار"
                              className={`text-2xs font-black px-2 py-0.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                                obs.bouncedCheques > 0
                                  ? 'bg-rose-600 text-white border-rose-700'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}
                            >
                              <FileText size={11} /> چک ({toPersianDigits(obs.activeCheques)})
                            </button>
                          )}
                          {obs.unpaidInstallments > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                setSearchQuery(pName)
                                setActiveTab('installments')
                              }}
                              title="مشاهده اقساط بیمار"
                              className={`text-2xs font-black px-2 py-0.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                                obs.overdueInstallments > 0
                                  ? 'bg-rose-600 text-white border-rose-700'
                                  : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                              }`}
                            >
                              <CalendarClock size={11} /> اقساط ({toPersianDigits(obs.unpaidInstallments)})
                            </button>
                          )}
                        </>
                      )
                    })()}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    {canManagerEdit && (
                      <button
                        type="button"
                        onClick={() => openEditPaymentModal(p)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors touch-manipulation"
                        title="ویرایش مبلغ، پزشک، دندان و جزئیات پرداخت"
                        aria-label="ویرایش پرداخت"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => handlePrintReceipt(p)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-primary-600 hover:bg-primary-50 transition-colors touch-manipulation"
                      title="چاپ رسید"
                      aria-label="چاپ رسید"
                    >
                      <Printer size={14} />
                    </button>
                    {(p.pos_rrn || p.payment_method === 'card') && (
                      <button
                        type="button"
                        onClick={() => {
                          chimes.playPop()
                          h.tap()
                          const patient = patientMap.get(p.patient_id) || {
                            id: p.patient_id,
                            first_name: 'بیمار',
                            last_name: 'محترم',
                          }
                          const slipHtml = generatePosReceiptHtml(p, patient, { name: 'کلینیک تخصصی دندانپزشکی مینا' })
                          const win = window.open('', '_blank', 'width=420,height=600')
                          if (win) {
                            win.document.write(slipHtml)
                            win.document.close()
                            win.focus()
                          }
                        }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-50 transition-colors touch-manipulation"
                        title="چاپ فیش پوز"
                        aria-label="چاپ فیش پوز"
                      >
                        <Receipt size={14} />
                      </button>
                    )}
                    {cleanPhone && (
                      <a
                        href={`sms:+${cleanPhone}?body=${encodeURIComponent(`سلام ${pat ? `${pat.first_name} ${pat.last_name}` : 'بیمار'} عزیز، رسید پرداخت: ${formatCurrency(p.amount)} تومان.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors touch-manipulation"
                        title="ارسال رسید به پیامک"
                      >
                        <MessageSquare size={14} />
                      </a>
                    )}
                    {bal > 0 && (
                      <button
                        onClick={() => {
                          h.tap()
                          openPaymentModal(p.patient_id)
                        }}
                        className="min-h-[44px] px-2.5 rounded-xl text-2xs font-bold text-primary-700 dark:text-teal-200 bg-primary-50 dark:bg-teal-950/60 hover:bg-primary-100 dark:hover:bg-teal-900/70 transition-colors flex items-center gap-1 touch-manipulation"
                        title="پرداخت جدید برای این پرونده"
                      >
                        <Plus size={12} /> پرداخت
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const renderPaymentsTab = () => (
    <div className="space-y-3.5">
      {/* Quick Status Filter Pills (Horizontal Dock-Scroll Rail matching Global Standard) */}
      <EnterpriseChipToolbar
        paletteOffset={0}
        compactControlsMenu
        activeFilterCount={(searchQuery ? 1 : 0) + (filterMethod ? 1 : 0) + (filterStatus ? 1 : 0)}
        chips={[
          { key: 'all', label: 'همه پرداخت‌ها', count: toPersianDigits(payments.length), color: 'teal' },
          { key: 'card', label: 'کارتخوان POS', count: toPersianDigits(payments.filter((p) => p.payment_method === 'card').length), icon: <CreditCard size={14} />, color: 'indigo' },
          { key: 'cash', label: 'نقدی', count: toPersianDigits(payments.filter((p) => p.payment_method === 'cash').length), icon: <Banknote size={14} />, color: 'emerald' },
          { key: 'transfer', label: 'انتقال بانکی', count: toPersianDigits(payments.filter((p) => p.payment_method === 'transfer').length), icon: <ArrowUpRight size={14} />, color: 'cyan' },
          { key: 'installment', label: 'اقساط', count: toPersianDigits(payments.filter((p) => p.payment_method === 'installment').length), icon: <Clock size={14} />, color: 'amber' },
          { key: 'cheque', label: 'چک صیاد', count: toPersianDigits(payments.filter((p) => p.payment_method === 'cheque').length), icon: <FileText size={14} />, color: 'fuchsia' },
          { key: 'debtors', label: 'بدهکاران', count: toPersianDigits(patientBalanceList.length), icon: <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />, color: 'rose' },
          { key: 'creditors', label: 'بستانکاران', count: toPersianDigits(patientCreditList.length), icon: <span className="w-2 h-2 rounded-full bg-sky-500" />, color: 'sky' },
        ]}
        activeKey={quickFilter}
        onSelect={(key) => {
          h.select()
          setQuickFilter(key as typeof quickFilter)
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجوی نام بیمار یا پرونده..."
        searchAriaLabel="جستجوی نام بیمار یا پرونده"
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        filterContent={
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="روش پرداخت"
                value={filterMethod}
                onChange={setFilterMethod}
                options={paymentMethods.map((m) => ({ value: m.value, label: m.label }))}
                placeholder="همه روش‌ها"
              />
              <Select
                label="وضعیت"
                value={filterStatus}
                onChange={setFilterStatus}
                options={paymentStatuses.map((s) => ({ value: s.value, label: s.label }))}
                placeholder="همه وضعیت‌ها"
              />
            </div>
            {(searchQuery || filterMethod || filterStatus) && (
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setSearchQuery('')
                  setFilterMethod('')
                  setFilterStatus('')
                }}
                className="w-full min-h-[44px] rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 cursor-pointer"
              >
                پاک کردن تمام فیلترها
              </button>
            )}
          </div>
        }
        extraEnd={
          <Button
            onClick={() => {
              setEditingPayment(null)
              setSelectedPaymentPatientId('')
              setPaymentInitialValues(undefined)
              setPaymentModalOpen(true)
            }}
            className="hidden sm:inline-flex min-h-[44px] bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-bold shrink-0"
          >
            <Plus size={16} /> ثبت پرداخت
          </Button>
        }
      />

      {/* Content: Empty vs Table vs Grid */}
      {filteredPayments.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={<CreditCard size={56} />}
            title="پرداختی یافت نشد"
            description={
              searchQuery || filterMethod || filterStatus || quickFilter !== 'all'
                ? 'فیلترها را تغییر دهید'
                : 'برای ثبت پرداخت جدید کلیک کنید'
            }
          />
        </Card>
      ) : viewMode === 'table' ? (
        renderPaymentsTable()
      ) : (
        <div className="space-y-2">
          {paymentPagination.items.map((p, idx) => {
            const methodMeta = paymentMethods.find((m) => m.value === p.payment_method) || paymentMethods[0]
            const statusMeta = paymentStatuses.find((s) => s.value === p.status) || paymentStatuses[0]
            const theme = tileThemes[getHashColor(p.patient_id)]
            const staggerDelay = Math.min(idx, 15) * 0.05
            const pat = patientMap.get(p.patient_id)
            const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ب' : 'م'

            return (
              <Card
                key={p.id}
                data-testid="floot-payment-card"
                className={`p-3 sm:p-3.5 rounded-2xl relative overflow-hidden transition-all duration-300 hover:shadow-lg stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                style={{ animationDelay: `${staggerDelay}s` }}
              >
                <div className="relative z-10 space-y-1.5">
                  {/* Row 1: Patient + Status Badge, then full readable amount/method/date line */}
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'payments' } })
                        }}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white font-black text-xs flex items-center justify-center shadow-xs cursor-pointer shrink-0 touch-manipulation"
                        title="مشاهده پرونده مالی بیمار"
                        aria-label={`پرونده مالی ${getPatientName(p.patient_id)}`}
                      >
                        {initials}
                      </button>
                      <div className="min-w-0 flex-1 text-right">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="font-extrabold text-[13.5px] sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                              {getPatientName(p.patient_id)}
                            </span>
                            {pat?.file_number && (
                              <span
                                className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-[10px] font-mono font-bold shrink-0 whitespace-nowrap inline-block [unicode-bidi:isolate]"
                                dir="ltr"
                              >
                                {'\u2066'}#{toPersianDigits(pat.file_number)}{'\u2069'}
                              </span>
                            )}
                          </div>
                          <div className="shrink-0">
                            <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs mt-1">
                          <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                            {formatCurrency(p.amount)} ت
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap">
                            • {methodMeta.label} • {toJalaliStringPretty(p.payment_date)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Row 1.5: Full Itemized Breakdown (پزشک، شماره دندان، نام درمان و ریز پرداخت) */}
                  {(() => {
                    const attr = resolveAttribution(p, treatments as never, doctors as never, implantCases as never)
                    const cleanNotes = stripToothTagFromNotes(p.notes)
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 text-2xs">
                        {attr.doctorName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/50 font-bold">
                            {formatDoctorTitle(attr.doctorName)}
                          </span>
                        )}
                        {attr.toothNumber && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50 font-bold">
                            <PalmerToothBadge value={attr.toothNumber} prefix="دندان" />
                          </span>
                        )}
                        {attr.procedureName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                            {attr.procedureName}
                          </span>
                        )}
                        {p.pos_rrn && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono" dir="ltr">
                            RRN: {toPersianDigits(p.pos_rrn)}
                          </span>
                        )}
                        {p.reference && !p.pos_rrn && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono" dir="ltr">
                            مرجع: {p.reference}
                          </span>
                        )}
                        {cleanNotes && (
                          <span className="text-slate-500 dark:text-slate-400 font-medium">{cleanNotes}</span>
                        )}
                      </div>
                    )
                  })()}

                  {/* Row 2: Debt / Credit (بستانکار) / Settled Indicator + Clickable Cheque/Installment Icons + Finance Overview */}
                  {(() => {
                    const bal = patientBalancesMap.get(p.patient_id)?.balance ?? 0
                    const standing = describeFinancialStanding(bal)
                    const obs = patientObligationSummaryMap.get(p.patient_id)
                    const pName = getPatientName(p.patient_id)
                    return (
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                          standing.status === 'debtor'
                            ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200/90 dark:border-rose-900/60'
                            : standing.status === 'credit'
                              ? 'bg-sky-50/90 dark:bg-sky-950/30 border-sky-200/90 dark:border-sky-900/60'
                              : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span
                            className={`text-[11.5px] sm:text-xs font-extrabold whitespace-nowrap ${
                              standing.status === 'debtor'
                                ? 'text-rose-700 dark:text-rose-300'
                                : standing.status === 'credit'
                                  ? 'text-sky-700 dark:text-sky-300'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {standing.label}
                          </span>
                          {obs && obs.activeCheques > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                setSearchQuery(pName)
                                setActiveTab('cheques')
                              }}
                              aria-label={`مشاهده چک‌های ${pName}`}
                              className={`min-h-[44px] px-2.5 rounded-xl text-2xs font-black flex items-center gap-1 border cursor-pointer touch-manipulation ${
                                obs.bouncedCheques > 0
                                  ? 'bg-rose-600 text-white border-rose-700'
                                  : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200'
                              }`}
                            >
                              <FileText size={13} />
                              <span>چک ({toPersianDigits(obs.activeCheques)})</span>
                            </button>
                          )}
                          {obs && obs.unpaidInstallments > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                setSearchQuery(pName)
                                setActiveTab('installments')
                              }}
                              aria-label={`مشاهده اقساط ${pName}`}
                              className={`min-h-[44px] px-2.5 rounded-xl text-2xs font-black flex items-center gap-1 border cursor-pointer touch-manipulation ${
                                obs.overdueInstallments > 0
                                  ? 'bg-rose-600 text-white border-rose-700'
                                  : 'bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-200'
                              }`}
                            >
                              <CalendarClock size={13} />
                              <span>اقساط ({toPersianDigits(obs.unpaidInstallments)})</span>
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            setFinanceOverviewPatientId(p.patient_id)
                          }}
                          className="min-h-[44px] px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 hover:bg-indigo-50 text-2xs font-bold shrink-0 whitespace-nowrap cursor-pointer press-scale touch-manipulation"
                        >
                          خلاصه مالی
                        </button>
                      </div>
                    )
                  })()}

                  {/* Row 3: Single-Row Scrollable Action Rail (zero multi-row wrapping on mobile) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x [overscroll-behavior-x:contain] pt-1.5 border-t border-slate-100 dark:border-slate-800">
                    {canManagerEdit && (
                      <button
                        type="button"
                        onClick={() => openEditPaymentModal(p)}
                        title="ویرایش مبلغ، پزشک، دندان و جزئیات پرداخت"
                        aria-label="ویرایش پرداخت"
                        className="shrink-0 whitespace-nowrap min-h-[44px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Edit2 size={13} /> ویرایش
                      </button>
                    )}
                    {(patientBalancesMap.get(p.patient_id)?.balance ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          openPaymentModal(p.patient_id)
                        }}
                        className="shrink-0 whitespace-nowrap min-h-[44px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-primary-700 dark:text-teal-200 bg-primary-50 dark:bg-teal-950/60 hover:bg-primary-100 dark:hover:bg-teal-900/70 border border-primary-200/60 dark:border-teal-700/50 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Plus size={12} /> پرداخت جدید
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePrintReceipt(p)}
                      title="چاپ رسید پرداخت"
                      aria-label="چاپ رسید"
                      className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-xl text-primary-600 dark:text-teal-300 bg-slate-50 dark:bg-slate-800 hover:bg-primary-50 dark:hover:bg-slate-700 transition-colors cursor-pointer press-scale touch-manipulation"
                    >
                      <Printer size={16} />
                    </button>
                    {(p.pos_rrn || p.payment_method === 'card') && (
                      <button
                        type="button"
                        onClick={() => {
                          chimes.playPop()
                          h.tap()
                          const patient = pat || {
                            id: p.patient_id,
                            first_name: 'بیمار',
                            last_name: 'محترم',
                          }
                          const slipHtml = generatePosReceiptHtml(p, patient, {
                            name: 'کلینیک تخصصی دندانپزشکی مینا',
                          })
                          const win = window.open('', '_blank', 'width=420,height=600')
                          if (win) {
                            win.document.write(slipHtml)
                            win.document.close()
                            win.focus()
                          } else {
                            showToast('error', 'اجازه‌ی باز کردن پنجره چاپ داده نشد')
                          }
                        }}
                        className="shrink-0 whitespace-nowrap min-h-[44px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 transition-colors font-bold border border-emerald-200 dark:border-emerald-700/50 cursor-pointer touch-manipulation"
                        title="چاپ رسید حرارتی کارتخوان (POS Slip)"
                      >
                        <Receipt size={12} className="text-emerald-600 dark:text-emerald-300" /> رسید پوز
                      </button>
                    )}
                    {(() => {
                      const patient = pat
                      if (!patient?.phone) return null
                      const cleanPhone = patient.phone.replace(/\D/g, '').replace(/^0/, '98')
                      const waReceiptText = `سلام ${patient.first_name} ${patient.last_name} عزیز،\nرسید دریافت وجه کلینیک دندانپزشکی مینا:\nمبلغ: ${formatCurrency(p.amount)} تومان\nروش: ${methodMeta.label}\nتاریخ: ${toJalaliStringPretty(p.payment_date)}\nبا تشکر از پرداخت شما.`
                      return (
                        <>
                          <a
                            href={`tel:${patient.phone}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 press-scale flex items-center justify-center rounded-xl text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200/60 dark:border-emerald-700/50 transition-colors touch-manipulation"
                            title={`تماس تلفنی با بیمار (${patient.phone})`}
                            aria-label={`تماس تلفنی با ${patient.first_name} ${patient.last_name}`}
                            onClick={() => chimes.playPop()}
                          >
                            <Phone size={16} />
                          </a>
                          {cleanPhone && (
                            <a
                              href={`sms:+${cleanPhone}?body=${encodeURIComponent(waReceiptText)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 press-scale flex items-center justify-center rounded-xl text-teal-700 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/70 border border-teal-200/60 dark:border-teal-700/50 transition-colors touch-manipulation"
                              title="ارسال رسید به پیامک بیمار"
                              aria-label={`ارسال پیامک به ${patient.first_name} ${patient.last_name}`}
                              onClick={() => chimes.playPop()}
                            >
                              <MessageSquare size={16} />
                            </a>
                          )}
                        </>
                      )
                    })()}
                    {canManagerEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          h.warning()
                          confirmAction({
                            type: 'status',
                            title: 'لغو پرداخت',
                            warning:
                              'این پرداخت هرگز پاک نمی‌شود — فقط لغو می‌شود و از مانده‌حساب کسر می‌گردد، سابقه‌اش برای همیشه باقی می‌ماند.',
                            fields: [
                              { label: 'مبلغ', value: `${formatCurrency(p.amount)} ت`, highlight: true },
                              { label: 'بیمار', value: getPatientName(p.patient_id) },
                            ],
                            confirmLabel: 'تایید لغو',
                            onConfirm: async () => {
                              try {
                                await updatePayment(p.id, { status: 'cancelled' })
                                chimes.playPop()
                                showToast('success', 'پرداخت لغو شد — مانده‌حساب اصلاح شد')
                                loadData()
                              } catch {
                                chimes.playWarning()
                                showToast('error', 'خطا در لغو')
                              }
                            },
                          })
                        }}
                        title="لغو پرداخت (دسترسی مدیر)"
                        aria-label="لغو پرداخت"
                        className="shrink-0 whitespace-nowrap min-h-[44px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 hover:text-error-600 dark:hover:text-rose-400 hover:bg-error-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Ban size={13} />
                        <span className="sm:hidden">لغو</span>
                        <span className="hidden sm:inline">لغو پرداخت</span>
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <ListPagination pagination={paymentPagination} label="پرداخت‌ها" />
    </div>
  )

  // ===========================================================================
  // Render: Cash Register Tab (صندوق‌داری هوشمند)
  // ===========================================================================

  const handleOpenRegister = () => {
    const opening = Number(openingBalanceInput) || 0
    confirmAction({
      type: 'create',
      title: 'باز کردن صندوق',
      fields: [{ label: 'موجودی اولیه', value: `${formatCurrency(opening)} ت`, highlight: true }],
      confirmLabel: 'باز کردن',
      onConfirm: async () => {
        setSavingRegister(true)
        try {
          await openCashRegisterSession(opening)
          chimes.playSuccess()
          showToast('success', 'صندوق باز شد')
          setOpeningBalanceInput('')
          await loadData()
        } catch (err) {
          chimes.playWarning()
          showToast('error', err instanceof Error ? err.message : 'خطا در باز کردن صندوق')
        } finally {
          setSavingRegister(false)
        }
      },
    })
  }

  // Expected cash = opening balance + every completed CASH payment
  // recorded since the register opened — the real-world number that
  // should be sitting in the physical drawer right now.
  //
  // Uses created_at (the real moment the payment was entered into the
  // system), not payment_date (a date-only field staff can backdate to
  // "when the money was actually received"). Comparing against
  // payment_date caused false discrepancies: a cash payment recorded
  // this morning with today's payment_date would count toward a
  // register opened this afternoon, even though that cash was never in
  // *this* session's drawer — and the same bug would silently pull in
  // payments from an earlier, already-closed session on the same day.
  const expectedCashInDrawer = useMemo(() => {
    if (!openSession) return 0
    const cashSinceOpen = payments
      .filter((p) => p.status === 'completed' && p.payment_method === 'cash' && p.created_at >= openSession.opened_at)
      .reduce((s, p) => s + p.amount, 0)
    const cashExpensesSinceOpen = expenses
      .filter((e) => {
        if (e.is_active === false || e.payment_method !== 'cash') return false
        return e.created_at ? e.created_at >= openSession.opened_at : (e.date || '') >= openSession.opened_at.slice(0, 10)
      })
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
    return openSession.opening_balance + cashSinceOpen - cashExpensesSinceOpen
  }, [openSession, payments, expenses])

  const handleCloseRegister = () => {
    if (!openSession) return
    const counted = Number(countedBalanceInput) || 0
    const discrepancy = counted - expectedCashInDrawer
    confirmAction({
      type: 'status',
      title: 'بستن صندوق',
      warning:
        discrepancy !== 0
          ? `مغایرت ${formatCurrency(Math.abs(discrepancy))} تومان ${discrepancy > 0 ? '(اضافه)' : '(کسری)'} شناسایی شد`
          : undefined,
      fields: [
        { label: 'موجودی مورد انتظار', value: `${formatCurrency(expectedCashInDrawer)} ت` },
        { label: 'موجودی شمارش‌شده', value: `${formatCurrency(counted)} ت`, highlight: true },
        {
          label: 'مغایرت',
          value: `${discrepancy === 0 ? 'بدون مغایرت' : formatCurrency(Math.abs(discrepancy)) + ' ت'}`,
        },
      ],
      confirmLabel: 'بستن صندوق',
      onConfirm: async () => {
        setSavingRegister(true)
        try {
          await closeCashRegisterSession(openSession.id, expectedCashInDrawer, counted, closingNotes || null)
          chimes.playSuccess()
          showToast('success', 'صندوق بسته شد')
          setCountedBalanceInput('')
          setClosingNotes('')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در بستن صندوق')
        } finally {
          setSavingRegister(false)
        }
      },
    })
  }

  const renderCashRegisterTab = () => (
    <div className="space-y-4">
      {!openSession ? (
        <Card className="p-5 text-center">
          <Wallet size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-bold text-slate-700 mb-1">صندوق بسته است</p>
          <p className="text-xs text-slate-500 mb-4">برای شروع کار روزانه، صندوق را با موجودی اولیه باز کنید</p>
          <div className="max-w-xs mx-auto space-y-3">
            <CurrencyInput label="موجودی اولیه (تومان)" value={openingBalanceInput} onChange={setOpeningBalanceInput} />
            <Button
              variant="primary"
              onClick={handleOpenRegister}
              disabled={savingRegister}
              className="w-full justify-center"
            >
              {savingRegister ? <Spinner size={16} /> : 'باز کردن صندوق'}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-bold text-slate-800">صندوق باز است</p>
                <p className="text-xs text-slate-400">از {toJalaliStringPretty(openSession.opened_at.slice(0, 10))}</p>
              </div>
              <Badge color="success">فعال</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <p className="text-2xs text-slate-400">موجودی اولیه</p>
                <p className="text-sm font-extrabold text-slate-700">{formatCurrency(openSession.opening_balance)} ت</p>
              </div>
              <div className="p-3 rounded-xl bg-primary-50">
                <p className="text-2xs text-primary-500">موجودی مورد انتظار الان</p>
                <p className="text-sm font-extrabold text-primary-700">{formatCurrency(expectedCashInDrawer)} ت</p>
              </div>
            </div>
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-500">بستن صندوق (پایان روز)</p>
              <CurrencyInput
                label="موجودی شمارش‌شده (تومان)"
                value={countedBalanceInput}
                onChange={setCountedBalanceInput}
              />
              <Textarea
                label="یادداشت (اختیاری)"
                value={closingNotes}
                onChange={setClosingNotes}
                rows={2}
                placeholder="توضیح مغایرت در صورت وجود"
              />
              <Button
                variant="primary"
                onClick={handleCloseRegister}
                disabled={savingRegister || !countedBalanceInput}
                className="w-full justify-center"
              >
                {savingRegister ? <Spinner size={16} /> : 'بستن صندوق'}
              </Button>
            </div>
          </Card>
        </>
      )}

      {cashSessions.filter((s) => s.status === 'closed').length > 0 && (
        <div>
          <p className="text-xs font-bold text-slate-500 mb-2">تاریخچه‌ی صندوق</p>
          <div className="space-y-2">
            {cashSessions
              .filter((s) => s.status === 'closed')
              .slice(0, 15)
              .map((s) => (
                <Card key={s.id} className="p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{toJalaliStringPretty(s.opened_at.slice(0, 10))}</span>
                    {s.discrepancy === 0 ? (
                      <Badge color="success">بدون مغایرت</Badge>
                    ) : (
                      <Badge color="error">مغایرت {formatCurrency(Math.abs(s.discrepancy || 0))} ت</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 text-2xs text-slate-500">
                    <span>اولیه: {formatCurrency(s.opening_balance)}</span>
                    <span>مورد انتظار: {formatCurrency(s.expected_closing_balance || 0)}</span>
                    <span>شمارش‌شده: {formatCurrency(s.counted_closing_balance || 0)}</span>
                  </div>
                  {s.notes && <p className="text-2xs text-slate-400 mt-1.5">{s.notes}</p>}
                </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  )

  // ===========================================================================
  // Render: Cheques Tab
  // ===========================================================================

  const renderChequesTab = () => {
    const todayStr = clinicLocalDate()
    const pendingCheques = cheques.filter((c) => c.status === 'pending' || c.status === 'deposited')
    const pendingTotal = pendingCheques.reduce((s, c) => s + Number(c.amount || 0), 0)
    const overdueChequesCount = pendingCheques.filter((c) => c.due_date && c.due_date < todayStr).length
    return (
    <div className="space-y-3">
      {/* Exact Bolt Top-Accent Amber Cheques Summary Card */}
      <div className="glass-card dt-top-accent-amber p-4 flex items-center justify-between gap-3">
        <div className="text-right min-w-0">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">چک‌های در جریان</p>
          <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5 truncate">
            {formatCurrency(pendingTotal)} ت
          </p>
        </div>
        <div className="text-left shrink-0 space-y-1">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
            تعداد: {toPersianDigits(pendingCheques.length)}
          </p>
          {overdueChequesCount > 0 && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {toPersianDigits(overdueChequesCount)} سررسید گذشته
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی بیمار، شماره چک یا گیرنده..."
            aria-label="جستجوی چک"
            className="w-full pr-10 pl-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
          />
        </div>
        <Button variant="secondary" size="md" onClick={() => setShowFilters(!showFilters)}>
          <Filter size={16} /> فیلتر پیشرفته
        </Button>
        <Button
          onClick={() => {
            setChequeWizardStep(0)
            setChequeModalOpen(true)
          }}
        >
          <Plus size={16} /> ثبت چک
        </Button>
      </div>

      {showFilters && (
        <Card className="p-4">
          <Select
            label="وضعیت چک"
            value={filterChequeStatus}
            onChange={setFilterChequeStatus}
            options={chequeStatuses.map((s) => ({ value: s.value, label: s.label }))}
            placeholder="همه وضعیت‌ها"
          />
        </Card>
      )}

      {/* Quick Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto dock-scroll no-scrollbar py-1">
        {(
          [
            { key: 'all', label: 'همه چک‌ها', count: cheques.length },
            {
              key: 'pending',
              label: 'نزد صندوق (در انتظار)',
              count: cheques.filter((c) => c.status === 'pending' && c.purpose !== 'guarantee').length,
            },
            {
              key: 'transferred',
              label: 'خرج شده (واگذار به غیر)',
              count: cheques.filter((c) => c.status === 'transferred').length,
            },
            { key: 'guarantee', label: 'چک‌های ضمانت', count: cheques.filter((c) => c.purpose === 'guarantee').length },
            { key: 'bounced', label: 'برگشتی', count: cheques.filter((c) => c.status === 'bounced').length },
            { key: 'cleared', label: 'وصول شده', count: cheques.filter((c) => c.status === 'cleared').length },
          ] as const
        ).map((tab) => {
          const isActive = chequeFilterTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                h.tap()
                setChequeFilterTab(tab.key)
              }}
              className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-2xl text-xs font-bold transition-all press-scale cursor-pointer flex items-center gap-1.5 touch-manipulation ${
                isActive
                  ? 'bg-purple-700 text-white shadow-sm shadow-purple-900/30 font-black'
                  : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700/60'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-2xs font-mono font-black ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                {toPersianDigits(tab.count)}
              </span>
            </button>
          )
        })}
      </div>

      {filteredCheques.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon={<Banknote size={56} />} title="چکی یافت نشد" />
        </Card>
      ) : (
        <div className="space-y-2">
          {chequePagination.items.map((c, idx) => {
            const statusMeta = chequeStatuses.find((s) => s.value === c.status) || chequeStatuses[0]
            const dueDate = new Date(c.due_date)
            const now = new Date()
            const daysLeft = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            const isOverdue = daysLeft < 0 && c.status === 'pending'
            const isTransferred = c.status === 'transferred'
            const isGuarantee = c.purpose === 'guarantee'
            const isGuaranteeReturned = isGuarantee && c.guarantee_status === 'returned'
            const theme = tileThemes[getHashColor(c.patient_id)]
            const staggerDelay = Math.min(idx, 15) * 0.05
            const patientObj = patientMap.get(c.patient_id)
            return (
              <Card
                key={c.id}
                className={`p-4 relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                style={{ animationDelay: `${staggerDelay}s` }}
              >
                <div
                  className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow ${theme.text}`}
                />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 flex-wrap justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${isOverdue ? 'bg-error-50 text-error-600' : isTransferred ? 'bg-sky-50 text-sky-600' : isGuaranteeReturned ? 'bg-teal-50 text-teal-600' : statusMeta.color === 'success' ? 'bg-success-50 text-success-600' : 'bg-warning-50 text-warning-600'}`}
                      >
                        <Banknote size={18} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                            {formatCurrency(c.amount)} تومان
                          </p>
                          {isGuarantee && (
                            <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold">
                              ضمانت طرح قسطی
                            </span>
                          )}
                          {c.installment_id && (
                            <span className="text-2xs px-1.5 py-0.5 rounded-lg bg-primary-100 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 font-bold">
                              چک قسط
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500">
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${c.patient_id}`, {
                                state: { initialTab: 'payments', focusSection: 'section-cheques' },
                              })
                            }}
                            className="font-bold text-primary-700 dark:text-primary-400 hover:underline cursor-pointer"
                            title="مشاهده چک‌های بیمار در پرونده"
                          >
                            {getPatientName(c.patient_id)}
                          </button>
                          {patientObj?.file_number && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                navigate(`/patients/${c.patient_id}`)
                              }}
                              title="شماره پرونده بیمار"
                              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-2xs font-mono font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
                              dir="ltr"
                            >
                              <FileText size={8} className="text-primary-400" />
                              <span>{toPersianDigits(patientObj.file_number)}</span>
                            </button>
                          )}
                          <span>- سررسید: {toJalaliStringPretty(c.due_date)}</span>
                        </div>
                        {c.bank_name && (
                          <p className="text-xs text-slate-400">
                            بانک: {c.bank_name} {c.cheque_number && `- شماره: ${toPersianDigits(c.cheque_number)}`}
                          </p>
                        )}
                        {c.sayad_id && (
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="text-2xs text-slate-400 font-mono">
                              <span>صیاد:</span> <bdi dir="ltr">{formatSayadId(c.sayad_id)}</bdi>
                            </span>
                            {c.sayad_status && SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus] && (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-bold border ${SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus].bgClass} ${SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus].borderClass} ${SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus].textClass}`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor: SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus].color,
                                  }}
                                />
                                {SAYAD_STATUS_CONFIG[c.sayad_status as SayadCreditStatus].label.split(' ')[0]}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isOverdue && <Badge color="error">علی‌رغم سررسید</Badge>}
                      {c.status === 'pending' && !isOverdue && daysLeft <= 7 && (
                        <Badge color="warning">{toPersianDigits(daysLeft)} روز مانده</Badge>
                      )}
                      <Badge color={statusMeta.color}>{statusMeta.label}</Badge>

                      {/* Quick status change */}
                      <select
                        value={c.status}
                        onChange={(e) => quickChequeStatusChange(c, e.target.value)}
                        aria-label={`تغییر وضعیت چک ${formatCurrency(c.amount)} تومانی بیمار ${getPatientName(c.patient_id)} با سررسید ${toJalaliStringPretty(c.due_date)}`}
                        className="min-h-[44px] text-base sm:text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-primary-400"
                      >
                        {chequeStatuses.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      {/* Action: Transfer / Endorse */}
                      {c.status === 'pending' && !isGuarantee && (
                        <button
                          type="button"
                          onClick={() => handleOpenTransferModal(c)}
                          title="خرج کردن / واگذاری چک به غیر (لابراتوار، تامین‌کننده، پزشک)"
                          className="min-h-[44px] px-2.5 py-1 text-xs font-bold rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 border border-sky-200 dark:border-sky-800 transition-colors flex items-center gap-1 cursor-pointer press-scale"
                        >
                          <ArrowRightLeft size={13} />
                          <span>خرج چک</span>
                        </button>
                      )}

                      {/* Action: Return Guarantee */}
                      {isGuarantee && !isGuaranteeReturned && (
                        <button
                          type="button"
                          onClick={() => handleOpenGuaranteeReturnModal(c)}
                          title="استرداد چک ضمانت به بیمار"
                          className="min-h-[44px] px-2.5 py-1 text-xs font-bold rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 border border-teal-200 dark:border-teal-800 transition-colors flex items-center gap-1 cursor-pointer press-scale"
                        >
                          <Undo2 size={13} />
                          <span>عودت به بیمار</span>
                        </button>
                      )}

                      {/* Patient Phone Call */}
                      {patientObj?.phone && (
                        <a
                          href={`tel:${patientObj.phone}`}
                          title={`تماس تلفنی با بیمار (${patientObj.phone})`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                        >
                          <Phone size={14} />
                        </a>
                      )}

                      {c.status !== 'cleared' && (
                        <button
                          onClick={() => handleDeleteCheque(c)}
                          aria-label={`لغو چک ${formatCurrency(c.amount)} تومانی بیمار ${getPatientName(c.patient_id)} با سررسید ${toJalaliStringPretty(c.due_date)}`}
                          title="لغو"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-error-600 hover:bg-error-50 transition-colors cursor-pointer"
                        >
                          <Ban size={14} />
                        </button>
                      )}

                      {c.status === 'pending' && (
                        <button
                          onClick={() =>
                            downloadICSReminder({
                              title: `سررسید چک — ${getPatientName(c.patient_id)}`,
                              description: `مبلغ ${formatCurrency(c.amount)} تومان`,
                              dueDate: c.due_date,
                              filename: `cheque-reminder-${c.id}.ics`,
                            })
                          }
                          aria-label={`افزودن یادآوری سررسید چک ${formatCurrency(c.amount)} تومانی بیمار ${getPatientName(c.patient_id)} برای ${toJalaliStringPretty(c.due_date)} به تقویم`}
                          title="افزودن یادآوری به تقویم گوشی"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer"
                        >
                          <CalendarClock size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Transferred Banner */}
                  {isTransferred && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/40 text-xs text-sky-800 dark:text-sky-200 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <ArrowUpRight size={14} className="text-sky-600 dark:text-sky-400" />
                        <span className="font-bold">واگذار شده به: {c.transferred_to_name}</span>
                        <span className="text-2xs px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900/60 font-medium">
                          {c.transferred_to_type === 'laboratory'
                            ? 'لابراتوار دندانسازی'
                            : c.transferred_to_type === 'doctor'
                              ? 'پزشک'
                              : c.transferred_to_type === 'supplier'
                                ? 'تامین‌کننده کالا/مواد'
                                : c.transferred_to_type === 'expense'
                                  ? 'هزینه جاری کلینیک'
                                  : 'سایر'}
                        </span>
                        {c.transferred_date && (
                          <span className="text-2xs text-sky-600 dark:text-sky-400">
                            - تاریخ واگذاری: {toJalaliStringPretty(c.transferred_date)}
                          </span>
                        )}
                        {c.transferred_notes && (
                          <span className="text-2xs text-slate-500 dark:text-slate-400">({c.transferred_notes})</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenTransferModal(c)}
                        title="ویرایش مشخصات واگذاری چک"
                        className="text-2xs px-2 py-1 rounded-lg bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-bold hover:bg-sky-50 transition-colors cursor-pointer"
                      >
                        ویرایش واگذاری
                      </button>
                    </div>
                  )}

                  {/* Guarantee State Banner */}
                  {isGuarantee &&
                    (isGuaranteeReturned ? (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-900/40 text-xs text-teal-800 dark:text-teal-200 flex items-center gap-1.5 flex-wrap">
                        <CheckCircle2 size={14} className="text-teal-600 dark:text-teal-400" />
                        <span className="font-bold">چک ضمانت مسترد شد به بیمار</span>
                        {c.guarantee_returned_at && (
                          <span className="text-2xs text-teal-600 dark:text-teal-400">
                            در تاریخ {toJalaliStringPretty(c.guarantee_returned_at)}
                          </span>
                        )}
                        {c.guarantee_return_notes && (
                          <span className="text-2xs text-slate-500 dark:text-slate-400">
                            ({c.guarantee_return_notes})
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-2xs font-medium">
                          وثیقه و ضمانت فعال نزد کلینیک — پس از تسویه کامل اقساط، به بیمار عودت دهید.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenGuaranteeReturnModal(c)}
                          className="text-2xs px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold hover:bg-teal-700 transition-colors flex items-center gap-1 cursor-pointer press-scale"
                        >
                          <Undo2 size={12} />
                          <span>استرداد به بیمار</span>
                        </button>
                      </div>
                    ))}

                  {c.notes && <p className="text-xs text-slate-400 mt-2">{c.notes}</p>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <ListPagination pagination={chequePagination} label="چک‌ها" />
    </div>
    )
  }

  // ===========================================================================
  // Render: Payment Plans Tab
  // ===========================================================================

  const renderPlansTab = () => {
    const todayStr = clinicLocalDate()
    const activePlans = paymentPlans.filter((p) => p.status === 'active')
    const activeRemaining = activePlans.reduce((sum, p) => {
      const pInsts = p.installments || []
      const unpaid = pInsts.filter((i) => i.status !== 'paid' && i.status !== 'cancelled').reduce((s, i) => s + Number(i.amount || 0), 0)
      return sum + (pInsts.length > 0 ? unpaid : Math.max(0, Number(p.total_amount || 0)))
    }, 0)
    const overdueInstCount = activePlans.reduce(
      (count, p) => count + (p.installments || []).filter((i) => i.status === 'pending' && i.due_date && i.due_date < todayStr).length,
      0
    )
    return (
      <div className="space-y-3">
        {/* Exact Bolt Top-Accent Green Installments Summary Card */}
        <div className="glass-card dt-top-accent-green p-4 flex items-center justify-between gap-3">
          <div className="text-right min-w-0">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">باقی‌مانده اقساط فعال</p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 truncate">
              {formatCurrency(activeRemaining)} ت
            </p>
          </div>
          <div className="text-left shrink-0 space-y-1">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              اقساط فعال: {toPersianDigits(activePlans.length)}
            </p>
            {overdueInstCount > 0 && (
              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {toPersianDigits(overdueInstCount)} سررسید گذشته
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">طرح‌های قسطی</h3>
          <Button
            onClick={() => {
              setPlanWizardStep(0)
              setPlanModalOpen(true)
            }}
          >
            <Plus size={16} /> طرح قسطی جدید
          </Button>
        </div>

        {paymentPlans.length === 0 ? (
          <Card className="p-6">
            <EmptyState icon={<Calendar size={56} />} title="طرح قسطی ثبت نشده" />
          </Card>
        ) : (
          <div className="space-y-3">
            {planPagination.items.map((plan, idx) => {
              const statusMeta = planStatuses.find((s) => s.value === plan.status) || planStatuses[0]
              const installments = plan.installments || []
              // Progress comes from the tested helper: it excludes
              // cancelled rows, which the inline version counted as money
              // still owed forever.
              const prog = planProgress(installments, todayStr)
              const paidCount = prog.paidCount
              const paidAmount = prog.paid
              const progress = prog.total > 0 ? (prog.paid / prog.total) * 100 : 0
              // If someone edited an instalment after the plan was agreed,
              // the rows and the header disagree. Say so rather than
              // showing whichever number happens to be rendered.
              const check = reconcilePlan({ planTotal: plan.total_amount, installments })
              const theme = tileThemes[getHashColor(plan.patient_id)]
              const staggerDelay = Math.min(idx, 15) * 0.05
              return (
                <Card
                  key={plan.id}
                  className={`p-4 relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                  style={{ animationDelay: `${staggerDelay}s` }}
                >
                  <div
                    className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow ${theme.text}`}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 flex-wrap mb-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${plan.patient_id}`, {
                                state: { initialTab: 'payments', focusSection: 'section-payment-plans' },
                              })
                            }}
                            className="font-bold text-sm text-slate-800 hover:text-primary-600 hover:underline cursor-pointer"
                            title="مشاهده اقساط بیمار در پرونده"
                          >
                            {getPatientName(plan.patient_id)}
                          </button>
                          {patientMap.get(plan.patient_id)?.file_number && (
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                navigate(`/patients/${plan.patient_id}`)
                              }}
                              title="شماره پرونده بیمار"
                              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-2xs font-mono font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
                              dir="ltr"
                            >
                              <FileText size={8} className="text-primary-400" />
                              <span>{toPersianDigits(patientMap.get(plan.patient_id)!.file_number!)}</span>
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          مبلغ کل: {formatCurrency(plan.total_amount)} تومان - {toPersianDigits(plan.installment_count)}{' '}
                          قسط
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {patientMap.get(plan.patient_id)?.phone && (
                          <a
                            href={`tel:${patientMap.get(plan.patient_id)!.phone}`}
                            title={`تماس تلفنی با بیمار (${patientMap.get(plan.patient_id)!.phone})`}
                            aria-label={`تماس تلفنی با ${getPatientName(plan.patient_id)}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              chimes.playPop()
                            }}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 transition-colors press-scale touch-manipulation"
                          >
                            <Phone size={14} />
                          </a>
                        )}
                        <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                        {paidCount === 0 && (
                          <button
                            onClick={() => handleDeletePlan(plan)}
                            aria-label={`لغو طرح قسطی ${formatCurrency(plan.total_amount)} تومانی بیمار ${getPatientName(plan.patient_id)}`}
                            title="لغو"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                          >
                            <Ban size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span>
                          {toPersianDigits(paidCount)} از {toPersianDigits(plan.installment_count)} قسط پرداخت شده
                        </span>
                        <span>
                          {formatCurrency(paidAmount)} / {formatCurrency(plan.total_amount)} ت
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-success-500 transition-all-smooth"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-3 flex-wrap mt-1.5 text-xs">
                        {prog.overdueCount > 0 && (
                          <span className="text-error-600 font-medium">
                            {toPersianDigits(prog.overdueCount)} قسط سررسید گذشته
                          </span>
                        )}
                        {prog.nextDue && (
                          <span className="text-slate-500">قسط بعدی: {toJalaliDisplay(prog.nextDue)}</span>
                        )}
                      </div>
                      {!check.ok && (
                        <p className="mt-2 text-xs text-amber-700">
                          ⚠ {check.message} ({formatCurrency(Math.abs(check.difference))} ت اختلاف)
                        </p>
                      )}
                    </div>

                    {/* Installments */}
                    {installments.length > 0 && (
                      <div className="space-y-1.5">
                        {installments.map((inst: any) => (
                          <div
                            key={inst.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400">
                                قسط {toPersianDigits(inst.installment_number)}
                              </span>
                              <span className="text-sm text-slate-700">{formatCurrency(inst.amount)} ت</span>
                              <span className="text-xs text-slate-400">
                                سررسید: {toJalaliStringPretty(inst.due_date)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {inst.status === 'paid' ? (
                                <Badge color="success">
                                  <CheckCircle2 size={10} /> پرداخت شده
                                </Badge>
                              ) : inst.status === 'cancelled' ? (
                                <Badge color="error">لغو شده</Badge>
                              ) : (
                                <>
                                  {inst.status === 'overdue' ? (
                                    <Badge color="error">سررسید گذشته</Badge>
                                  ) : (
                                    <Badge color="warning">در انتظار</Badge>
                                  )}
                                  {cheques.some(
                                    (ch) => ch.installment_id === inst.id && (ch.status === 'pending' || ch.status === 'deposited')
                                  ) ? (
                                    <Badge color="primary">چک در انتظار وصول</Badge>
                                  ) : (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="success"
                                        onClick={() => markInstallmentPaid(inst, plan)}
                                        className="min-h-[44px]"
                                      >
                                        نقدی
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => {
                                          h.tap()
                                          setChequeInstallment({ inst, plan })
                                          setInstChequeForm({
                                            bank_name: '',
                                            cheque_number: '',
                                            account_number: '',
                                            sayad_id: '',
                                            due_date: inst.due_date,
                                            payee_name: '',
                                          })
                                        }}
                                        className="min-h-[44px]"
                                      >
                                        با چک
                                      </Button>
                                    </>
                                  )}
                                  <button
                                    onClick={() => {
                                      h.tap()
                                      setRescheduleInstallment(inst)
                                      setRescheduleDate(inst.due_date)
                                    }}
                                    aria-label={`تغییر موعد قسط ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(inst.amount)} تومانی بیمار ${getPatientName(plan.patient_id)}`}
                                    title="تغییر موعد قسط — مثلاً وقتی بیمار می‌گوید دیرتر پرداخت می‌کند"
                                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-warning-600 hover:bg-warning-50 transition-colors"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    onClick={() =>
                                      downloadICSReminder({
                                        title: `سررسید قسط — ${getPatientName(plan.patient_id)}`,
                                        description: `قسط ${inst.installment_number} — مبلغ ${formatCurrency(inst.amount)} تومان`,
                                        dueDate: inst.due_date,
                                        filename: `installment-reminder-${inst.id}.ics`,
                                      })
                                    }
                                    aria-label={`افزودن یادآوری قسط ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(inst.amount)} تومانی بیمار ${getPatientName(plan.patient_id)} برای ${toJalaliStringPretty(inst.due_date)} به تقویم`}
                                    title="افزودن یادآوری به تقویم گوشی"
                                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                                  >
                                    <CalendarClock size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {plan.notes && <p className="text-xs text-slate-400 mt-2">{plan.notes}</p>}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
        <ListPagination pagination={planPagination} label="طرح‌های قسطی" />
      </div>
    )
  }

  // ===========================================================================
  // Render: Patient Balances Tab
  // ===========================================================================

  // ── Expenses Tab ──────────────────────────────────────────
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const openCreateExpense = () => {
    setEditingExpense(null)
    setExpenseForm({
      category: '',
      amount: '',
      description: '',
      date: clinicLocalDate(),
      payment_method: 'cash',
    })
    setExpenseWizardStep(0)
    setExpenseModalOpen(true)
  }

  const openEditExpense = (e: Expense) => {
    setEditingExpense(e)
    setExpenseForm({
      category: e.category,
      amount: String(e.amount),
      description: e.description || '',
      date: e.date,
      payment_method: e.payment_method || 'cash',
    })
    setExpenseWizardStep(0)
    setExpenseModalOpen(true)
  }

  const handleSaveExpense = async () => {
    if (!expenseForm.category.trim() || !expenseForm.amount) {
      showToast('error', 'دسته‌بندی و مبلغ الزامی است')
      return
    }
    setSavingExpense(true)
    try {
      const payload = {
        category: expenseForm.category.trim(),
        amount: Number(expenseForm.amount),
        description: expenseForm.description || null,
        date: expenseForm.date,
        payment_method: expenseForm.payment_method,
        reference: null,
      }
      if (editingExpense) {
        await updateExpense(editingExpense.id, payload)
        showToast('success', 'هزینه ویرایش شد')
      } else {
        await createExpense(payload)
        showToast('success', 'هزینه ثبت شد')
      }
      setExpenseModalOpen(false)
      loadData()
    } catch {
      showToast('error', 'خطا در ثبت هزینه')
    } finally {
      setSavingExpense(false)
    }
  }

  const handleDeleteExpense = (e: Expense) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن هزینه',
      fields: [
        { label: 'دسته‌بندی', value: e.category, highlight: true },
        { label: 'مبلغ', value: `${formatCurrency(e.amount)} ت` },
      ],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateExpense(e.id)
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  const renderExpensesTab = () => {
    // Reuse the single already-memoized totalExpenses from `stats` instead of
    // recomputing it from scratch on every render — keeps this number
    // provably identical to the one shown elsewhere and avoids drift if the
    // stats calculation ever gains filtering logic that this copy wouldn't.
    const { totalExpenses } = stats

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ModuleStatCard
              moduleKey="billing"
              icon={<Receipt size={20} />}
              label="کل هزینه‌ها"
              value={`${formatCurrency(totalExpenses)} ت`}
            />
          </div>
          <Button variant="primary" size="sm" onClick={openCreateExpense}>
            <Plus size={16} className="inline ml-1" /> هزینه جدید
          </Button>
        </div>

        {expenses.length === 0 ? (
          <Card className="p-5">
            <EmptyState
              icon={<Receipt size={56} />}
              title="هزینه‌ای ثبت نشده است"
              description="برای ثبت هزینه جدید کلیک کنید"
              action={
                <Button size="sm" onClick={openCreateExpense}>
                  <Plus size={16} /> افزودن
                </Button>
              }
            />
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden">
            {/* Compact Mobile Expense Cards (zero horizontal scroll) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
              {expenses
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                .map((e) => (
                  <div
                    key={e.id}
                    data-testid="floot-expense-mobile-card"
                    className="p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                          {e.category}
                        </span>
                        <span className="text-2xs text-slate-400 shrink-0">
                          {e.date ? toJalaliDisplay(e.date) : '-'}
                        </span>
                      </div>
                      <p className="text-xs font-black text-error-600 dark:text-rose-400 font-mono">
                        {formatCurrency(e.amount)} ت
                      </p>
                      {e.description && (
                        <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">{e.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditExpense(e)}
                        aria-label={`ویرایش هزینه ${e.category}`}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-800 rounded-xl transition-colors touch-manipulation"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(e)}
                        aria-label={`غیرفعال کردن هزینه ${e.category}`}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-error-600 hover:bg-error-50 dark:hover:bg-rose-950/50 rounded-xl transition-colors touch-manipulation"
                      >
                        <Archive size={14} />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
            <div className="hidden md:block overflow-x-auto no-scrollbar">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">دسته‌بندی</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">مبلغ</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">تاریخ</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">توضیحات</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400"></th>
                  </tr>
                </thead>
                <tbody>
                  {expenses
                    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                    .map((e) => (
                      <tr key={e.id} className="border-b border-slate-50 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all-smooth">
                        <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{e.category}</td>
                        <td className="px-4 py-3 text-error-600 dark:text-rose-400 font-bold">{formatCurrency(e.amount)} ت</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{e.date ? toJalaliDisplay(e.date) : '-'}</td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">{e.description || '-'}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => openEditExpense(e)}
                            aria-label={`ویرایش هزینه ${e.category} به مبلغ ${formatCurrency(e.amount)} مورخ ${toJalaliDisplay(e.date)}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteExpense(e)}
                            aria-label={`غیرفعال کردن هزینه ${e.category} به مبلغ ${formatCurrency(e.amount)} مورخ ${toJalaliDisplay(e.date)}`}
                            title="غیرفعال کردن"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"
                          >
                            <Archive size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    )
  }

  const renderExpenseModal = () => (
    <Wizard
      open={expenseModalOpen}
      onClose={() => setExpenseModalOpen(false)}
      title={editingExpense ? 'ویرایش هزینه' : 'ثبت هزینه'}
      step={expenseWizardStep}
      onStepChange={setExpenseWizardStep}
      onFinish={handleSaveExpense}
      finishLabel={editingExpense ? 'ذخیره' : 'ثبت هزینه'}
      saving={savingExpense}
      steps={[
        {
          label: 'مبلغ و دسته',
          validate: () =>
            !expenseForm.category.trim()
              ? 'دسته‌بندی الزامی است'
              : !expenseForm.amount || Number(expenseForm.amount) <= 0
                ? 'مبلغ الزامی است'
                : null,
          content: (
            <>
              <Input
                label="دسته‌بندی *"
                value={expenseForm.category}
                onChange={(v) => setExpenseForm((p) => ({ ...p, category: v }))}
                placeholder="مثال: اجاره، حقوق، تجهیزات..."
              />
              <CurrencyInput
                label="مبلغ (تومان) *"
                value={expenseForm.amount}
                onChange={(v) => setExpenseForm((p) => ({ ...p, amount: v }))}
              />
              <PersianDateInput
                label="تاریخ"
                value={expenseForm.date}
                onChange={(v) => setExpenseForm((p) => ({ ...p, date: v }))}
              />
            </>
          ),
        },
        {
          label: 'پرداخت و توضیحات',
          content: (
            <>
              <Select
                label="روش پرداخت"
                value={expenseForm.payment_method}
                onChange={(v) => setExpenseForm((p) => ({ ...p, payment_method: v }))}
                options={paymentMethods.map((m) => ({ value: m.value, label: m.label }))}
              />
              <Textarea
                label="توضیحات"
                value={expenseForm.description}
                onChange={(v) => setExpenseForm((p) => ({ ...p, description: v }))}
                placeholder="توضیحات..."
                rows={3}
              />
            </>
          ),
        },
      ]}
    />
  )

  const renderBalancesTab = () => {
    const displayedBalances =
      balanceFilter === 'debtors'
        ? patientBalanceList
        : balanceFilter === 'creditors'
          ? patientCreditList
          : [...patientBalanceList, ...patientCreditList]

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">مانده حساب بیماران (بدهکار و بستانکار)</h3>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge color="error">مطالبات: {formatCurrency(stats.outstandingBalance)} ت</Badge>
            {clinicTotalCredit > 0 && (
              <Badge color="info">اعتبار بستانکاران: {formatCurrency(clinicTotalCredit)} ت</Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: 'all', label: `همه (${toPersianDigits(patientBalanceList.length + patientCreditList.length)})` },
              { key: 'debtors', label: `بدهکاران (${toPersianDigits(patientBalanceList.length)})` },
              { key: 'creditors', label: `بستانکاران (${toPersianDigits(patientCreditList.length)})` },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                h.select()
                setBalanceFilter(f.key)
              }}
              className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold transition-all cursor-pointer ${
                balanceFilter === f.key
                  ? f.key === 'creditors'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : f.key === 'debtors'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-white/80 dark:border-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {displayedBalances.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              icon={<CheckCircle2 size={56} />}
              title={balanceFilter === 'creditors' ? 'بیمار بستانکاری وجود ندارد' : 'مطالبات معوقی وجود ندارد'}
              description="همه حساب‌های این دسته تسویه هستند"
            />
          </Card>
        ) : (
          <div className="space-y-2">
            {displayedBalances.map((b, idx) => {
              const theme = tileThemes[getHashColor(b.patientId)]
              const staggerDelay = Math.min(idx, 15) * 0.05
              const fullBal = patientBalancesMap.get(b.patientId) || { balance: b.balance, paid: 0, totalCost: 0 }
              const isCredit = fullBal.balance < 0
              return (
                <Card
                  key={b.patientId}
                  className={`p-3.5 cursor-pointer relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                  style={{ animationDelay: `${staggerDelay}s` }}
                >
                  <div
                    className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow ${theme.text}`}
                  />
                  <div
                    className="relative z-10 flex items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-primary-400 rounded-lg"
                    role="button"
                    tabIndex={0}
                    aria-label={`مشاهده پرونده مالی ${getPatientName(b.patientId) || ''}`.trim()}
                    onClick={() => {
                      h.tap()
                      navigate(`/patients/${b.patientId}`, { state: { initialTab: 'payments', openPaymentModal: !isCredit } })
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        h.tap()
                        navigate(`/patients/${b.patientId}`, {
                          state: { initialTab: 'payments', openPaymentModal: !isCredit },
                        })
                      }
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300'
                            : 'bg-error-50 text-error-600 dark:bg-rose-950/50 dark:text-rose-300'
                        }`}
                      >
                        <Wallet size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-[13.5px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                            {getPatientName(b.patientId)}
                          </p>
                          {patientMap.get(b.patientId)?.file_number && (
                            <span
                              className="patient-file-badge inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-[10px] font-mono font-bold"
                              dir="ltr"
                            >
                              <FileText size={8} className="text-primary-400" />
                              <span>{toPersianDigits(patientMap.get(b.patientId)!.file_number!)}</span>
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] font-semibold mt-0.5 ${isCredit ? 'text-sky-700 dark:text-sky-300' : 'text-error-600'}`}>
                          {isCredit
                            ? `اعتبار (پیش‌پرداخت / اضافه‌پرداخت): ${formatCurrency(Math.abs(fullBal.balance))} ت`
                            : 'کلیک برای ثبت پرداخت یا تسویه فوری'}
                        </p>
                      </div>
                    </div>
                    <PatientDebtBar
                      patientId={b.patientId}
                      balance={fullBal}
                      variant="compact"
                    />
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const renderDoctorShareTab = () => {
    let periodError = ''
    if (!doctorAllTime) {
      try {
        validateDoctorWorkPeriod(doctorWorkPeriod)
      } catch {
        periodError = 'بازهٔ کارکرد معتبر نیست؛ تاریخ شروع و پایان را اصلاح کنید.'
      }
    }
    const staffToDoc = new Map<string, string>()
    for (const d of doctors) {
      const sid = (d as Doctor & { staff_id?: string | null }).staff_id
      if (sid) staffToDoc.set(sid, d.id)
    }
    const encounterDoctorMap = new Map<string, string | null>()
    for (const enc of encounters) encounterDoctorMap.set(enc.id, enc.doctor_id ?? null)
    const resolvedShareTreatments = treatments.map((t) => {
      const rawDoc = t.doctor_id || (t.encounter_id ? encounterDoctorMap.get(t.encounter_id) ?? null : null)
      const normalizedDoc = rawDoc && staffToDoc.has(rawDoc) ? staffToDoc.get(rawDoc)! : rawDoc
      return normalizedDoc !== t.doctor_id ? { ...t, doctor_id: normalizedDoc } : t
    })
    const resolvedShareLabs = labOrders.map((l) => {
      const normalizedDoc = l.doctor_id && staffToDoc.has(l.doctor_id) ? staffToDoc.get(l.doctor_id)! : l.doctor_id
      return normalizedDoc !== l.doctor_id ? { ...l, doctor_id: normalizedDoc } : l
    })
    const staffById = new Map(staffMembers.map((s) => [s.id, s]))
    const staffByName = new Map(
      staffMembers
        .map((s) => [normalizeDoctorIdentityName(s.full_name), s] as const)
        .filter(([k]) => Boolean(k))
    )
    const shareCards = periodError
      ? []
      : doctors.map((doc) => {
          const linkedStaff =
            (doc.staff_id ? staffById.get(doc.staff_id) : undefined) ||
            staffByName.get(normalizeDoctorIdentityName(doc.name))
          const shareConfig = buildDoctorShareConfigFromRecord(
            doc,
            linkedStaff
              ? {
                  share_type: linkedStaff.share_type,
                  share_percentage: linkedStaff.share_percentage,
                  fixed_salary: linkedStaff.fixed_share_amount,
                }
              : null
          )
          const role = shareConfig.role || 'doctor'
          const breakdown = calculateDoctorShare(
            shareConfig,
            resolvedShareTreatments,
            resolvedShareLabs,
            doctorAllTime ? undefined : doctorWorkPeriod
          )
          const docSettlementEntries: DoctorSettlementEntry[] = doctorAllTime
            ? []
            : expenses
                .filter(
                  (e) =>
                    e.category === 'سهم پزشک' &&
                    ((e as { doctor_id?: string }).doctor_id === doc.id ||
                      (e.description || '').includes(doc.name || '__none__'))
                )
                .map((e) => ({
                  id: e.id,
                  clinic_id: e.clinic_id,
                  doctor_id: doc.id,
                  period_start: doctorWorkPeriod.start,
                  period_end: doctorWorkPeriod.end,
                  entry_type: 'payout' as const,
                  amount: Number(e.amount) || 0,
                  payment_date: e.date,
                  payment_method: e.payment_method,
                  description: e.description,
                  status: 'completed' as const,
                }))
          const settlementSummary = doctorAllTime
            ? null
            : buildDoctorSettlementSummary({
                doctorId: doc.id,
                period: doctorWorkPeriod,
                earnedShare: breakdown.finalDoctorShare,
                entries: docSettlementEntries,
              })
          const inPeriod = (dateStr: string | null) => {
            if (doctorAllTime) return true
            if (!dateStr) return false
            return dateStr >= doctorWorkPeriod.start && dateStr <= doctorWorkPeriod.end
          }
          // Pure work-only details for this doctor: strictly completed treatments
          // and non-cancelled lab orders in the selected period. Never mixes
          // patient receipts, debt, installments, payment cheques, or guarantees.
          const workTreatments = resolvedShareTreatments
            .filter(
              (t) =>
                t.doctor_id === doc.id &&
                t.status === 'completed' &&
                inPeriod(treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null }))
            )
            .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
          const workLabOrders = resolvedShareLabs.filter(
            (lo) =>
              lo.doctor_id === doc.id &&
              lo.status !== 'cancelled' &&
              Number(lo.cost || 0) > 0 &&
              inPeriod(doctorWorkDate(lo.created_at))
          )
          return { doc, breakdown, role, shareConfig, settlementSummary, workTreatments, workLabOrders }
        })

    const totalPayable = shareCards.reduce((sum, item) => sum + item.breakdown.finalDoctorShare, 0)

    return (
      <div className="space-y-4">
        <div className="clinical-bento-card p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-xs shrink-0">
              <DollarSign size={20} strokeWidth={2.2} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>کارکرد پزشکان؛ مستقل از وصول مطب</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                فرمول قفل‌شده کلینیک: سهم مهدی (کل کارکرد − هزینه لابراتوار)، سهم دکتر مینا ((کارکرد − قطعات ایمپلنت − لابراتوار) ÷ ۲)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                h.tap()
                navigate('/doctor-shares')
              }}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-600 text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition-all press-scale flex items-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <Sparkles size={14} />
              ماژول اختصاصی سهم پزشکان (ریز کامل بیمار و دندان)
            </button>
            <div className="text-left bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs">
              <p className="text-2xs text-emerald-800 dark:text-emerald-300 font-bold">مجموع سهم محاسبه‌شدهٔ پزشکان</p>
              <p className="text-base font-black text-emerald-900 dark:text-emerald-200 font-mono mt-0.5" dir="ltr">
                {periodError ? '—' : `${formatCurrency(totalPayable)} ت`}
              </p>
            </div>
          </div>
        </div>

        <Card className="p-4 sm:p-5 space-y-3.5 border-purple-100 dark:border-purple-900/30">
          <div className="p-3 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 text-xs text-purple-900 dark:text-purple-200 space-y-1">
            <p className="font-bold">
              دریافتی بیمار، اقساط، چک و ضمانت متعلق به حساب مطب است و کارکرد پزشک را تغییر نمی‌دهد. این گزارش محاسبهٔ سهم است؛ ثبت پرداخت مدیر به پزشک و بستن دوره، دفتر تسویهٔ مستقل می‌خواهد.
            </p>
            <p className="text-2xs text-purple-700/80 dark:text-purple-300/70">
              برای تسویهٔ نهایی، حق‌الزحمهٔ جراحی و پروتز ثبت‌شده در پروندهٔ ایمپلنت را نیز جداگانه بررسی کنید؛ این جمع مربوط به درمان‌های ثبت‌شده و هزینهٔ لابراتوار است.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <PersianDateInput
              label="از تاریخ کارکرد"
              value={doctorWorkPeriod.start}
              onChange={(start) => {
                setDoctorAllTime(false)
                setDoctorWorkPeriod((p) => ({ ...p, start }))
              }}
            />
            <PersianDateInput
              label="تا تاریخ کارکرد"
              value={doctorWorkPeriod.end}
              onChange={(end) => {
                setDoctorAllTime(false)
                setDoctorWorkPeriod((p) => ({ ...p, end }))
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.select()
                setDoctorWorkPeriod(currentDoctorWorkMonth())
                setDoctorAllTime(false)
              }}
              className={`px-4 py-2 min-h-[44px] rounded-2xl text-xs font-bold transition-all press-scale cursor-pointer touch-manipulation ${
                !doctorAllTime
                  ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              ماه جاری شمسی
            </button>
            <button
              type="button"
              onClick={() => {
                h.select()
                setDoctorAllTime(true)
              }}
              className={`px-4 py-2 min-h-[44px] rounded-2xl text-xs font-bold transition-all press-scale cursor-pointer touch-manipulation ${
                doctorAllTime
                  ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              کل سوابق کارکرد
            </button>
          </div>
          <p role="status" className="text-2xs text-slate-500 dark:text-slate-400 font-medium">
            {doctorAllTime
              ? 'بازه: کل سوابق'
              : 'بازه: ' + toJalaliDisplay(doctorWorkPeriod.start) + ' تا ' + toJalaliDisplay(doctorWorkPeriod.end)}
            {' — مبنا: تاریخ ثبت درمان و هزینهٔ لابراتوار، به وقت تهران؛ فقط درمان‌های انجام‌شده محاسبه می‌شوند.'}
          </p>
          {periodError && (
            <p role="alert" className="text-error-700 dark:text-error-300">
              {periodError}
            </p>
          )}
        </Card>

        {periodError ? null : shareCards.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              icon={<Users size={56} />}
              title="پزشکی تعریف نشده است"
              description="در بخش کاربران و پرسنل پزشکان کلینیک را ثبت نمایید."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shareCards.map(({ doc, breakdown, role, settlementSummary, workTreatments, workLabOrders }) => {
              const isWorkExpanded = expandedDoctorWorkId === doc.id
              return (
              <Card
                key={doc.id}
                role="region"
                aria-label={`کارکرد ${doc.name || 'پزشک'}`}
                className="p-5 space-y-4 relative overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 flex items-center justify-center font-bold">
                      {(doc.name || 'د')[0]}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{doc.name || 'پزشک'}</h3>
                      <p className="text-2xs text-slate-500">
                        {role === 'mehdi'
                          ? 'مالک کلینیک (فرمول ۱۰۰٪)'
                          : role === 'mina'
                            ? 'دکتر مینا (فرمول ۵۰٪ منهای قطعات و لابراتوار)'
                            : `درصد کارانه: ${toPersianDigits(breakdown.commissionPercent)}٪`}
                      </p>
                    </div>
                  </div>
                  <Badge color={role === 'mehdi' ? 'primary' : role === 'mina' ? 'accent' : 'slate'}>
                    {toPersianDigits(breakdown.commissionPercent)}٪ سهم
                  </Badge>
                </div>

                <div className="space-y-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span>مبلغ درمان‌های انجام‌شده:</span>
                    <span className="font-bold">{formatCurrency(breakdown.totalGrossWork)} ت</span>
                  </div>
                  {breakdown.implantPartsValue > 0 && (
                    <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                      <span>کسر قطعات ایمپلنت (سهم مالک):</span>
                      <span>− {formatCurrency(breakdown.implantPartsValue)} ت</span>
                    </div>
                  )}
                  {breakdown.totalLabCost > 0 && (
                    <div className="flex items-center justify-between text-error-600 dark:text-error-400">
                      <span>کسر هزینه لابراتوار:</span>
                      <span>− {formatCurrency(breakdown.totalLabCost)} ت</span>
                    </div>
                  )}
                  <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-slate-700 dark:text-slate-200 font-medium">
                    <span>مبنای خالص محاسبه:</span>
                    <span>{formatCurrency(breakdown.netBase)} ت</span>
                  </div>
                </div>

                {breakdown.unpricedTreatmentCount > 0 && (
                  <p role="alert" className="text-xs text-amber-800 dark:text-amber-200">
                    {toPersianDigits(breakdown.unpricedTreatmentCount)} درمان قیمت نهایی معتبر ندارند؛ پیش از تسویه مبلغ
                    خدمت را تکمیل کنید. سهم بیمار جایگزین قیمت خدمت نشده است.
                  </p>
                )}
                {(breakdown.undatedTreatmentCount > 0 || breakdown.undatedLabCount > 0) && (
                  <p role="alert" className="text-xs text-amber-800 dark:text-amber-200">
                    {toPersianDigits(breakdown.undatedTreatmentCount)} درمان و{' '}
                    {toPersianDigits(breakdown.undatedLabCount)} هزینهٔ لابراتوار تاریخ معتبر ندارند و در این بازه
                    محاسبه نشده‌اند.
                  </p>
                )}
                <div className="pt-2 flex items-center justify-between">
                  <div>
                    <p className="text-2xs text-slate-400">سهم خالص محاسبه‌شده (کارکرد درمان تکمیل‌شده)</p>
                    <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(breakdown.finalDoctorShare)} تومان
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="text-2xs text-slate-400">سهم ناخالص باقیمانده برای کلینیک</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {formatCurrency(breakdown.clinicShare)} ت
                    </p>
                  </div>
                </div>
                {settlementSummary && (
                  <div
                    data-testid={`billing-doc-settlement-${doc.id}`}
                    className="p-3 rounded-xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/40 dark:bg-violet-950/20 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-violet-900 dark:text-violet-200">
                      <span>دفتر تسویه مدیر با پزشک (مستقل از وصول بیمار)</span>
                      <span
                        title={`MD-SETTLE-DOC-${doc.id}`}
                        className="font-mono text-2xs px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-900/50 shrink-0"
                        dir="ltr"
                      >
                        MD-SET-{String(doc.id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span>پرداخت‌شده به پزشک در این دوره:</span>
                      <span className="font-bold">{formatCurrency(settlementSummary.paidAmount)} تومان</span>
                    </div>
                    <div className="flex items-center justify-between text-violet-700 dark:text-violet-300 font-bold">
                      <span>مانده قابل پرداخت به پزشک:</span>
                      <span>{formatCurrency(settlementSummary.unpaidBalance)} تومان</span>
                    </div>
                  </div>
                )}

                {/* Pure work-only itemized details (no clinic receivables, installments, cheques, or guarantees) */}
                <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid={`doctor-work-details-toggle-${doc.id}`}
                    aria-expanded={isWorkExpanded}
                    onClick={() => {
                      h.tap()
                      setExpandedDoctorWorkId(isWorkExpanded ? null : doc.id)
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation"
                  >
                    <span>
                      جزئیات کارکرد پزشک ({toPersianDigits(workTreatments.length)} درمان انجام‌شده
                      {workLabOrders.length > 0 ? ` · ${toPersianDigits(workLabOrders.length)} لابراتوار` : ''})
                    </span>
                    <span className="text-teal-700 dark:text-teal-300 font-extrabold">
                      {isWorkExpanded ? 'بستن' : 'مشاهده جزئیات'}
                    </span>
                  </button>

                  {isWorkExpanded && (
                    <div
                      data-testid={`doctor-work-details-panel-${doc.id}`}
                      className="mt-2.5 space-y-2.5 text-xs"
                    >
                      <p className="text-2xs text-slate-500 dark:text-slate-400">
                        فهرست زیر صرفاً کارکرد درمانی تکمیل‌شده و کسورات قراردادی همین پزشک است و هیچ ارتباطی با وصول، اقساط، چک یا طلب مطب ندارد.
                      </p>
                      {workTreatments.length === 0 ? (
                        <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-center">
                          در این بازه درمان تکمیل‌شده‌ای برای این پزشک ثبت نشده است.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar">
                          {workTreatments.map((t) => {
                            const tooth = t.tooth_number ? ` · دندان ${toothLabel(t.tooth_number)}` : ''
                            return (
                              <div
                                key={t.id}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                    {t.procedure_name || 'خدمت درمانی'}
                                    {tooth}
                                  </p>
                                  <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">
                                    {getPatientName(t.patient_id)} · {toJalaliDisplay(treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null }) || '')}
                                  </p>
                                </div>
                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0" dir="ltr">
                                  {formatCurrency(Number(t.total_price) || 0)} ت
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {workLabOrders.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <p className="text-2xs font-bold text-rose-700 dark:text-rose-300">کسورات لابراتوار همین دوره:</p>
                          {workLabOrders.map((lo) => (
                            <div
                              key={lo.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/50"
                            >
                              <span className="truncate text-slate-700 dark:text-slate-200">
                                {lo.work_type || 'سفارش لابراتوار'} — {getPatientName(lo.patient_id)}
                              </span>
                              <span className="font-mono font-bold text-rose-700 dark:text-rose-300 shrink-0" dir="ltr">
                                − {formatCurrency(Number(lo.cost) || 0)} ت
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ===========================================================================
  // Render: Modals (Unified DentifyProPaymentModal handles payment create/edit)
  // ===========================================================================

  const renderChequeModal = () => (
    <Wizard
      open={chequeModalOpen}
      onClose={() => {
        h.cancel()
        setChequeModalOpen(false)
      }}
      title="ثبت چک جدید"
      step={chequeWizardStep}
      onStepChange={setChequeWizardStep}
      onFinish={handleSaveCheque}
      finishLabel="ثبت چک"
      saving={savingCheque}
      steps={[
        {
          label: 'بیمار و مبلغ',
          validate: () => {
            const { error } = validateCheque(
              {
                patient_id: chequeForm.patient_id,
                amount: chequeForm.amount,
                isGuarantee: chequeForm.isGuarantee,
                payment_plan_id: chequeForm.payment_plan_id || null,
              },
              'basics'
            )
            return error
          },
          content: (
            <>
              <PatientSelect
                value={chequeForm.patient_id}
                onChange={(v) => setChequeForm((p) => ({ ...p, patient_id: v }))}
                patients={patients}
                balances={patientBalancesMap}
              />
              {chequeForm.patient_id && (
                <div className="my-2">
                  <PatientAlerts
                    patient={patients.find((x) => x.id === chequeForm.patient_id) || null}
                    balance={patientBalancesMap.get(chequeForm.patient_id) ?? null}
                  />
                </div>
              )}
              <CurrencyInput
                label="مبلغ (تومان)"
                value={chequeForm.amount}
                onChange={(v) => setChequeForm((p) => ({ ...p, amount: v }))}
              />
              <Input
                label="در وجه"
                value={chequeForm.payee_name}
                onChange={(v) => setChequeForm((p) => ({ ...p, payee_name: v }))}
              />

              {/* MOD-FEAT-029: the two kinds carry different obligations —
                  one gets banked, the other gets held — so the choice is
                  made before any of the fields that depend on it. */}
              <div
                className={`p-3 rounded-xl border ${chequeForm.isGuarantee ? 'border-slate-300 bg-slate-50 dark:bg-slate-800' : 'border-primary-200 bg-primary-50 dark:bg-primary-900/20'}`}
              >
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chequeForm.isGuarantee}
                    onChange={(e) => {
                      h.tap()
                      setChequeForm((p) => ({ ...p, isGuarantee: e.target.checked, payment_plan_id: '' }))
                    }}
                    className="w-4 h-4 accent-slate-600"
                  />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">این چک ضمانت است</span>
                </label>
                <p className="mt-1.5 text-2xs text-slate-600 dark:text-slate-400">
                  {chequeModeHint(chequeForm.isGuarantee)}
                </p>
              </div>

              {chequeForm.isGuarantee && (
                <Select
                  label="طرح قسطی که این ضمانت پشتش است *"
                  value={chequeForm.payment_plan_id}
                  onChange={(v) => setChequeForm((p) => ({ ...p, payment_plan_id: v }))}
                  options={paymentPlans
                    .filter((pl) => pl.patient_id === chequeForm.patient_id)
                    .map((pl) => ({
                      value: pl.id,
                      label: `طرح ${formatCurrency(pl.total_amount)} ت — ${toPersianDigits(pl.installment_count ?? 0)} قسط`,
                    }))}
                  placeholder={chequeForm.patient_id ? 'انتخاب طرح قسطی…' : 'اول بیمار را انتخاب کنید'}
                />
              )}
            </>
          ),
        },
        {
          label: 'مشخصات بانکی',
          validate: () => {
            const digits = toEnglishDigits(chequeForm.sayad_id || '').trim()
            if (digits && (digits.length !== 16 || !/^[0-9]+$/.test(digits))) {
              return 'شناسه صیاد باید ۱۶ رقم باشد'
            }
            // A payment cheque is going to be banked, so what the clinic
            // needs in order to bank it is not optional. A guarantee is
            // held, so it is.
            return validateCheque({
              patient_id: chequeForm.patient_id,
              amount: chequeForm.amount,
              isGuarantee: chequeForm.isGuarantee,
              payment_plan_id: chequeForm.payment_plan_id || null,
              cheque_number: chequeForm.cheque_number,
              bank_name: chequeForm.bank_name,
              due_date: chequeForm.due_date,
              sayad_id: chequeForm.sayad_id,
            }).error
          },
          content: (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="نام بانک"
                  value={chequeForm.bank_name}
                  onChange={(v) => setChequeForm((p) => ({ ...p, bank_name: v }))}
                />
                <Input
                  label="شعبه"
                  value={chequeForm.branch}
                  onChange={(v) => setChequeForm((p) => ({ ...p, branch: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="شماره چک"
                  value={chequeForm.cheque_number}
                  onChange={(v) => setChequeForm((p) => ({ ...p, cheque_number: v }))}
                  dir="ltr"
                />
                <Input
                  label="شماره حساب"
                  value={chequeForm.account_number}
                  onChange={(v) => setChequeForm((p) => ({ ...p, account_number: v }))}
                  dir="ltr"
                />
              </div>
              <div>
                <Input
                  label="شناسه صیاد ۱۶ رقمی (اختیاری)"
                  value={chequeForm.sayad_id}
                  onChange={(v) => setChequeForm((p) => ({ ...p, sayad_id: v }))}
                  placeholder="۱۶ رقمی، از روی چک"
                  dir="ltr"
                />
                {chequeForm.sayad_id && (
                  <div className="mt-1 flex items-center justify-between text-xs px-1">
                    <span className="text-slate-500 font-mono" dir="ltr">
                      {formatSayadId(chequeForm.sayad_id)}
                    </span>
                    <span
                      className={
                        validateSayadId(chequeForm.sayad_id).isValid ? 'text-emerald-600 font-medium' : 'text-rose-500'
                      }
                    >
                      {validateSayadId(chequeForm.sayad_id).isValid
                        ? '✓ شناسه معتبر ۱۶ رقمی'
                        : validateSayadId(chequeForm.sayad_id).error}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  رتبه اعتباری صیاد صادرکننده چک
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(Object.keys(SAYAD_STATUS_CONFIG) as SayadCreditStatus[]).map((statusKey) => {
                    const cfg = SAYAD_STATUS_CONFIG[statusKey]
                    const isSelected = chequeForm.sayad_status === statusKey
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => {
                          h.select()
                          setChequeForm((p) => ({ ...p, sayad_status: statusKey }))
                        }}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl text-xs font-bold border transition-all-smooth press-scale ${
                          isSelected
                            ? `${cfg.bgClass} ${cfg.borderClass} ${cfg.textClass} ring-2 ring-primary-400 shadow-xs`
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full mb-1" style={{ backgroundColor: cfg.color }} />
                        <span className="text-2xs truncate max-w-full">
                          {statusKey === 'white'
                            ? 'سفید'
                            : statusKey === 'yellow'
                              ? 'زرد'
                              : statusKey === 'orange'
                                ? 'نارنجی'
                                : statusKey === 'brown'
                                  ? 'قهوه‌ای'
                                  : 'قرمز'}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {chequeForm.sayad_status && (
                  <p className="text-2xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                    <span>وضعیت:</span>
                    <span className="font-bold">{SAYAD_STATUS_CONFIG[chequeForm.sayad_status].label}</span>
                  </p>
                )}
              </div>
            </>
          ),
        },
        {
          label: 'تاریخ و وضعیت',
          content: (
            <>
              <div className="grid grid-cols-2 gap-3">
                <PersianDateInput
                  label="تاریخ صدور"
                  value={chequeForm.issue_date}
                  onChange={(v) => setChequeForm((p) => ({ ...p, issue_date: v }))}
                />
                <PersianDateInput
                  label="تاریخ سررسید"
                  value={chequeForm.due_date}
                  onChange={(v) => setChequeForm((p) => ({ ...p, due_date: v }))}
                />
              </div>
              <Select
                label="وضعیت"
                value={chequeForm.status}
                onChange={(v) => setChequeForm((p) => ({ ...p, status: v }))}
                options={chequeStatuses.map((s) => ({ value: s.value, label: s.label }))}
              />
            </>
          ),
        },
        {
          label: 'یادداشت',
          content: (
            <Textarea
              label="یادداشت"
              value={chequeForm.notes}
              onChange={(v) => setChequeForm((p) => ({ ...p, notes: v }))}
              rows={3}
            />
          ),
        },
      ]}
    />
  )

  const renderPlanModal = () => (
    <Wizard
      open={planModalOpen}
      onClose={() => {
        h.cancel()
        setPlanModalOpen(false)
      }}
      title="طرح قسطی جدید"
      step={planWizardStep}
      onStepChange={setPlanWizardStep}
      onFinish={handleSavePlan}
      finishLabel="ایجاد طرح"
      saving={savingPlan}
      steps={[
        {
          label: 'بیمار و مبلغ',
          validate: () =>
            !planForm.patient_id
              ? 'انتخاب بیمار الزامی است'
              : !planForm.total_amount || Number(planForm.total_amount) <= 0
                ? 'مبلغ کل را وارد کنید'
                : null,
          content: (
            <>
              <PatientSelect
                required
                value={planForm.patient_id}
                onChange={(v) => setPlanForm((p) => ({ ...p, patient_id: v }))}
                patients={patients}
                balances={patientBalancesMap}
              />
              <CurrencyInput
                label="مبلغ کل (تومان) *"
                value={planForm.total_amount}
                onChange={(v) => setPlanForm((p) => ({ ...p, total_amount: v }))}
              />
            </>
          ),
        },
        {
          label: 'اقساط',
          validate: () => (Number(planForm.installment_count) < 1 ? 'تعداد اقساط باید حداقل ۱ باشد' : null),
          content: (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="تعداد اقساط"
                  type="number"
                  value={planForm.installment_count}
                  onChange={(v) => setPlanForm((p) => ({ ...p, installment_count: v }))}
                  dir="ltr"
                />
                <PersianDateInput
                  label="تاریخ شروع"
                  value={planForm.start_date}
                  onChange={(v) => setPlanForm((p) => ({ ...p, start_date: v }))}
                />
              </div>
              {planForm.total_amount && planForm.installment_count && Number(planForm.installment_count) > 0 && (
                <div className="p-3 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 text-sm">
                  <p>
                    مبلغ هر قسط:{' '}
                    <span className="font-bold">
                      {formatCurrency(Math.round(Number(planForm.total_amount) / Number(planForm.installment_count)))}
                    </span>{' '}
                    تومان
                  </p>
                  <p className="text-xs text-primary-500 mt-1">اقساط به صورت ماهانه و از تاریخ شروع محاسبه می‌شوند</p>
                </div>
              )}
            </>
          ),
        },
        {
          label: 'چک ضمانت',
          validate: () => {
            if (!planForm.guarantee_cheque_number.trim()) return 'شماره چک ضمانت الزامی است'
            if (!planForm.guarantee_due_date) return 'تاریخ سررسید چک ضمانت الزامی است'
            const digits = toEnglishDigits(planForm.guarantee_sayad_id || '').trim()
            if (digits && (digits.length !== 16 || !/^[0-9]+$/.test(digits))) return 'شناسه صیاد باید ۱۶ رقم باشد'
            return null
          },
          content: (
            <>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm mb-1">
                <p>
                  هر طرح قسطی نیازمند یک چک ضمانت به مبلغ کل بدهی است. این چک جدا از اقساط ماهانه (که نقدی ثبت می‌شوند)
                  نگهداری می‌شود.
                </p>
                {planForm.total_amount && (
                  <p className="mt-1 font-bold">مبلغ چک ضمانت: {formatCurrency(Number(planForm.total_amount))} تومان</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="نام بانک"
                  value={planForm.guarantee_bank_name}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_bank_name: v }))}
                />
                <Input
                  label="شعبه"
                  value={planForm.guarantee_branch}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_branch: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="شماره چک *"
                  value={planForm.guarantee_cheque_number}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_cheque_number: v }))}
                  dir="ltr"
                />
                <Input
                  label="شماره حساب"
                  value={planForm.guarantee_account_number}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_account_number: v }))}
                  dir="ltr"
                />
              </div>
              <Input
                label="شناسه صیاد (اختیاری)"
                value={planForm.guarantee_sayad_id}
                onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_sayad_id: v }))}
                placeholder="۱۶ رقمی، از روی چک"
                dir="ltr"
              />
              <Input
                label="در وجه"
                value={planForm.guarantee_payee_name}
                onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_payee_name: v }))}
              />
              <div className="grid grid-cols-2 gap-3">
                <PersianDateInput
                  label="تاریخ صدور"
                  value={planForm.guarantee_issue_date}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_issue_date: v }))}
                />
                <PersianDateInput
                  label="تاریخ سررسید *"
                  value={planForm.guarantee_due_date}
                  onChange={(v) => setPlanForm((p) => ({ ...p, guarantee_due_date: v }))}
                />
              </div>
            </>
          ),
        },
        {
          label: 'یادداشت',
          content: (
            <Textarea
              label="یادداشت"
              value={planForm.notes}
              onChange={(v) => setPlanForm((p) => ({ ...p, notes: v }))}
              rows={3}
            />
          ),
        },
      ]}
    />
  )

  // ===========================================================================
  // Main Render
  // ===========================================================================

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="glass-card px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200">
          در حال دریافت دفتر مالی؛ ثبت پرداخت پس از تکمیل دریافت فعال می‌شود.
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  if (initialLoadError && !initialLoadSettledRef.current) {
    return (
      <div role="alert" className="glass-card max-w-md mx-auto my-8 p-6 text-center space-y-4">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
          دریافت اطلاعات مالی کامل نشد. اتصال و وضعیت همگام‌سازی را بررسی کنید.
        </p>
        <Button
          onClick={() => {
            void loadData()
          }}
        >
          تلاش دوباره
        </Button>
      </div>
    )
  }

  const tabs = [
    { key: 'payments', label: 'پرداخت‌ها', icon: <CreditCard size={18} />, color: 'teal' },
    { key: 'register', label: 'صندوق', icon: <Wallet size={18} />, color: 'blue' },
    { key: 'cheques', label: 'چک‌ها', icon: <Banknote size={18} />, color: 'purple' },
    { key: 'plans', label: 'طرح‌های قسطی', icon: <Calendar size={18} />, color: 'amber' },
    { key: 'expenses', label: 'هزینه‌ها', icon: <Receipt size={18} />, color: 'rose' },
    { key: 'balances', label: 'مانده حساب', icon: <Wallet size={18} />, color: 'indigo' },
    { key: 'shares', label: 'سهم پزشکان', icon: <DollarSign size={18} />, color: 'emerald' },
  ]

  return (
    <div
      className="w-full flex flex-col justify-start gap-2.5 pt-0 pb-0 select-text"
      {...ptr.handlers}
    >
      {financialPatientCosts !== null && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          {financialProjectionPending
            ? 'ماندهٔ ایمپلنت در انتظار همگام‌سازی است؛ تغییرات محلی هنوز در ماندهٔ سرور قطعی نشده‌اند.'
            : 'هزینه و وصول ایمپلنت بر پایهٔ آخرین دریافت از سرور است؛ دریافت‌های عادی ثبت‌شده روی این دستگاه نیز در مانده لحاظ شده‌اند.'}
        </p>
      )}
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
      {/* ── Bolt Dental Care Financial Header Card (Screenshots 001508-001534) ── */}
      <div
        data-testid="floot-billing-hero"
        className="glass-card p-4 space-y-3"
      >
        <div data-testid="dentalcare-billing-hero" className="flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-green-500 text-white shadow-[0_6px_16px_rgba(34,197,94,0.34)] flex items-center justify-center shrink-0">
              <Wallet size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] font-black text-slate-800 dark:text-white leading-tight">
                مالی
                <span className="sr-only">مالی و حسابداری</span>
              </h1>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                مدیریت مالی و اقساط
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="dentify-pos-button"
              onClick={() => {
                h.tap()
                setEditingPayment(null)
                setSelectedPaymentPatientId(clinicalPatients[0]?.id || patients[0]?.id || '')
                setPaymentInitialValues(undefined)
                setPaymentModalOpen(true)
              }}
              className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 dark:bg-slate-800 hover:bg-white text-emerald-600 dark:text-emerald-300 flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation"
              title="ثبت پرداخت کارتخوان POS / نقد"
              aria-label="کارتخوان POS"
            >
              <CreditCard size={18} />
            </button>
            <button
              type="button"
              data-testid="dentify-invoice-button"
              onClick={() => {
                h.tap()
                setSelectedDentifyPatient(clinicalPatients[0] || null)
                setDentifyInvoiceModalOpen(true)
              }}
              className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 dark:bg-slate-800 hover:bg-white text-amber-600 dark:text-amber-300 flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation"
              title="صدور و چاپ فاکتور رسمی"
              aria-label="فاکتور رسمی"
            >
              <Printer size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                h.confirm()
                setEditingPayment(null)
                setSelectedPaymentPatientId('')
                setPaymentInitialValues(undefined)
                setPaymentModalOpen(true)
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-green-500 hover:bg-green-600 active:scale-95 text-white flex items-center justify-center shadow-[0_6px_16px_rgba(34,197,94,0.34)] press-scale cursor-pointer touch-manipulation"
              aria-label="ثبت پرداخت"
            >
              <Plus size={22} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* Bolt Segmented Bar Inside Header Card (Screenshot 001508) */}
        <div
          className="dt-segmented-bar flex gap-1 overflow-x-auto no-scrollbar touch-pan-x [overscroll-behavior-x:contain]"
          data-testid="floot-billing-pills"
        >
          {[
            { key: 'payments', label: 'تراکنش‌ها', icon: <CreditCard size={13} /> },
            { key: 'plans', label: 'اقساط', icon: <Calendar size={13} /> },
            { key: 'cheques', label: 'چک‌ها', icon: <FileText size={13} /> },
            { key: 'safteh', label: 'سفته', icon: <FileText size={13} /> },
            { key: 'shares', label: 'کارکرد پزشک', icon: <Users size={13} /> },
            { key: 'register', label: 'صندوق', icon: <Wallet size={13} /> },
            { key: 'balances', label: 'مانده', icon: <Wallet size={13} /> },
            { key: 'expenses', label: 'هزینه', icon: <Receipt size={13} /> },
          ].map((tab) => {
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  h.select()
                  setActiveTab(tab.key as any)
                }}
                className={`shrink-0 min-h-[40px] px-3 py-1.5 rounded-[14px] text-xs font-bold transition-all press-scale cursor-pointer flex items-center gap-1.5 touch-manipulation ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-green-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Exact Bolt 2-Col Income/Expense KPIs + Net Profit/Loss Top-Accented Card (Screenshot 001508) */}
      {activeTab !== 'shares' &&
        (() => {
          const netProfit = (stats?.totalRevenue || 0) - (stats?.totalExpenses || 0)
          return (
            <div className="space-y-2.5">
              <div data-keep-2col="true" className="grid grid-cols-2 gap-2.5 text-right">
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setActiveTab('payments')
                    setQuickFilter('all')
                  }}
                  className="glass-card p-4 text-right cursor-pointer press-scale touch-manipulation"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">درآمد کل</span>
                    <span className="w-7 h-7 rounded-xl bg-green-100/90 dark:bg-green-950/60 text-green-600 flex items-center justify-center">
                      <TrendingUp size={15} />
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-black text-green-600 dark:text-emerald-400 tabular-nums truncate">
                    {formatCurrency(stats.totalRevenue)} ت
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setActiveTab('expenses')
                  }}
                  className="glass-card p-4 text-right cursor-pointer press-scale touch-manipulation"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">هزینه کل</span>
                    <span className="w-7 h-7 rounded-xl bg-rose-100/90 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center">
                      <TrendingDown size={15} />
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-black text-rose-500 dark:text-rose-400 tabular-nums truncate">
                    {formatCurrency(stats.totalExpenses)} ت
                  </p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setLedgerSummaryOpen(true)
                }}
                className={`glass-card w-full p-4 flex items-center justify-between gap-2 text-right cursor-pointer press-scale touch-manipulation ${
                  netProfit >= 0 ? 'dt-top-accent-green' : 'dt-top-accent-red'
                }`}
              >
                <div>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                    {netProfit >= 0 ? 'سود خالص کلینیک' : 'زیان خالص کلینیک'}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    مطالبات باز: {formatCurrency(stats.outstandingBalance)} ت · {toPersianDigits(stats.pendingCheques)} چک در جریان
                  </span>
                </div>
                <span
                  dir="ltr"
                  className={`text-lg font-black tabular-nums whitespace-nowrap ${
                    netProfit >= 0 ? 'text-green-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                  }`}
                >
                  {netProfit < 0 ? '-' : '+'}
                  {formatCurrency(Math.abs(netProfit))} ت
                </span>
              </button>
            </div>
          )
        })()}

      {/* Legacy sr-only quick add hook */}
      <button
        type="button"
        data-testid="billing-quick-add"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => {
          h.confirm()
          if (activeTab === 'plans') {
            setPlanModalOpen(true)
          } else if (activeTab === 'cheques') {
            setChequeModalOpen(true)
          } else if (activeTab === 'expenses') {
            setExpenseModalOpen(true)
          } else {
            setEditingPayment(null)
            setSelectedPaymentPatientId('')
            setPaymentInitialValues(undefined)
            setPaymentModalOpen(true)
          }
        }}
        className="sr-only"
        aria-label="افزودن"
      >
        + افزودن
      </button>

      {/* Focused-Overlay Clinic Ledger Summary Trigger (Strict Dual-Ledger Isolation: hidden on Doctor Shares tab) */}
      {activeTab !== 'shares' &&
        (() => {
          const netProfit = (stats?.totalRevenue || 0) - (stats?.totalExpenses || 0)
          const todayISO = clinicLocalDate()
          const todayIn = payments
            .filter((p) => p.status === 'completed' && (p.payment_date || '').slice(0, 10) === todayISO)
            .reduce((s, p) => s + (p.amount || 0), 0)
          const todayOut = expenses
            .filter((e) => (e.date || '').slice(0, 10) === todayISO)
            .reduce((s, e) => s + (e.amount || 0), 0)
          return (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setLedgerSummaryOpen(true)
                  }}
                  className="glass-card px-3 py-2.5 min-h-[46px] flex items-center justify-between gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer touch-manipulation"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {netProfit >= 0 ? (
                      <TrendingUp size={15} className="text-emerald-500 shrink-0" />
                    ) : (
                      <TrendingDown size={15} className="text-rose-500 shrink-0" />
                    )}
                    <span className="truncate">تراز کلینیک</span>
                  </span>
                  <span
                    className={`font-mono font-black tabular-nums whitespace-nowrap text-[11px] ${
                      netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {netProfit < 0 ? '-' : '+'}
                    {toPersianDigits(formatCurrency(Math.abs(netProfit)))}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setChartsOpen((o) => !o)
                  }}
                  aria-expanded={chartsOpen}
                  className="glass-card px-3 py-2.5 min-h-[46px] flex items-center justify-between gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer touch-manipulation"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <TrendingUp size={15} className="text-teal-600 shrink-0" />
                    <span className="truncate">نمودار درآمد</span>
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 shrink-0 transition-transform ${chartsOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              <Modal
                open={ledgerSummaryOpen}
                onClose={() => setLedgerSummaryOpen(false)}
                title="خلاصه تراز درآمد و هزینه دفتر کلینیک"
                size="lg"
              >
                <div className="grid grid-cols-2 gap-3 text-right py-1">
                  <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/50">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">درآمد کل وصولی</span>
                    <strong className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-300 font-mono tabular-nums mt-1 block">
                      {toPersianDigits(formatCurrency(stats.totalRevenue))} ت
                    </strong>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-800/50">
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-300 block">هزینه کل کلینیک</span>
                    <strong className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-300 font-mono tabular-nums mt-1 block">
                      {toPersianDigits(formatCurrency(stats.totalExpenses))} ت
                    </strong>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/35 border border-teal-200/80 dark:border-teal-800/50">
                    <span className="text-xs font-bold text-teal-800 dark:text-teal-300 block">وصولی امروز</span>
                    <strong className="text-base sm:text-lg font-black text-teal-800 dark:text-teal-200 font-mono tabular-nums mt-1 block">
                      +{toPersianDigits(formatCurrency(todayIn))} ت
                    </strong>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50">
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block">هزینه امروز</span>
                    <strong className="text-base sm:text-lg font-black text-amber-800 dark:text-amber-200 font-mono tabular-nums mt-1 block">
                      -{toPersianDigits(formatCurrency(todayOut))} ت
                    </strong>
                  </div>
                </div>
              </Modal>
            </>
          )
        })()}

      {/* Hidden backward-compatible container for legacy test hooks */}
      <div data-testid="qbank-financial-hero" className="hidden" aria-hidden="true" />

      {/* MOD-FEAT-031 */}
      <Modal
        open={!!financeOverviewPatientId}
        onClose={() => setFinanceOverviewPatientId(null)}
        title="نمای کلی مالی بیمار"
        accentColor="#22c55e"
        icon={<Wallet size={20} />}
        size="lg"
      >
        {financeOverviewPatientId && (
          <PatientFinanceOverview
            hasMedicalAlerts={(() => {
              const p = patients.find((x) => x.id === financeOverviewPatientId)
              return !!p?.allergies || !!p?.medical_conditions
            })()}
            patientId={financeOverviewPatientId}
            patientName={getPatientName(financeOverviewPatientId)}
            payments={payments}
            treatments={treatments}
            currentPatient={clinicalPatients.find((x) => x.id === financeOverviewPatientId)}
            allPatients={clinicalPatients}
            balanceOverride={
              financialPatientCosts === null ? undefined : patientBalancesMap.get(financeOverviewPatientId)
            }
            allPayments={payments}
            allTreatments={treatments}
            doctors={doctors as never}
            implantCases={implantCases}
            cheques={cheques as never}
            canEditPayments={canManagerEdit}
            onEditPayment={(payment) => {
              setFinanceOverviewPatientId(null)
              openEditPaymentModal(payment)
            }}
          />
        )}
      </Modal>

      {renderCharts()}

      <div className="hidden" aria-hidden="true">
        <Tabs
          tabs={tabs}
          active={activeTab}
          onChange={(key) => {
            h.select()
            setActiveTab(key)
          }}
        />
      </div>

      {activeTab === 'payments' && renderPaymentsTab()}
      {activeTab === 'register' && renderCashRegisterTab()}
      {activeTab === 'cheques' && renderChequesTab()}
      {activeTab === 'safteh' && <BoltSaftehTab patients={patients} />}
      {activeTab === 'plans' && renderPlansTab()}
      {activeTab === 'expenses' && renderExpensesTab()}
      {activeTab === 'balances' && renderBalancesTab()}
      {activeTab === 'shares' && renderDoctorShareTab()}

      {renderChequeModal()}
      {renderPlanModal()}
      {renderExpenseModal()}

      <Modal open={!!rescheduleInstallment} onClose={() => setRescheduleInstallment(null)} title="تغییر موعد قسط" size="md">
        <div className="space-y-3 p-1">
          {rescheduleInstallment && (
            <p className="text-xs text-slate-500">
              قسط {toPersianDigits(rescheduleInstallment.installment_number)} —{' '}
              {formatCurrency(rescheduleInstallment.amount)} تومان. موعد فعلی:{' '}
              {toJalaliStringPretty(rescheduleInstallment.due_date)}. یادآوری‌ها خودکار با موعد جدید هماهنگ می‌شوند.
            </p>
          )}
          <PersianDateInput label="موعد جدید" value={rescheduleDate} onChange={setRescheduleDate} />
          <Button
            onClick={async () => {
              if (!rescheduleInstallment) return
              setSavingReschedule(true)
              try {
                await updateInstallment(rescheduleInstallment.id, { due_date: rescheduleDate })
                showToast('success', 'موعد قسط تغییر کرد')
                setRescheduleInstallment(null)
                await loadData()
              } catch {
                showToast('error', 'خطا در تغییر موعد')
              } finally {
                setSavingReschedule(false)
              }
            }}
            disabled={savingReschedule || !rescheduleDate}
            className="w-full"
          >
            {savingReschedule ? <Spinner size={16} /> : 'ذخیره‌ی موعد جدید'}
          </Button>
        </div>
      </Modal>

      <Modal open={!!chequeInstallment} onClose={() => setChequeInstallment(null)} title="ثبت قسط با چک" size="md">
        <div className="space-y-3 p-1">
          {chequeInstallment && (
            <p className="text-xs text-slate-500">
              قسط {toPersianDigits(chequeInstallment.inst.installment_number)} —{' '}
              {formatCurrency(chequeInstallment.inst.amount)} تومان. این قسط تا وصول واقعی چک، «در انتظار» می‌ماند — به
              محض پاس‌شدن چک (از تب «چک‌ها»)، هم مانده‌حساب کم می‌شود و هم این قسط خودکار «پرداخت‌شده» علامت می‌خورد.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="نام بانک"
              value={instChequeForm.bank_name}
              onChange={(v) => setInstChequeForm((p) => ({ ...p, bank_name: v }))}
            />
            <Input
              label="شماره چک"
              value={instChequeForm.cheque_number}
              onChange={(v) => setInstChequeForm((p) => ({ ...p, cheque_number: v }))}
              dir="ltr"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="شماره حساب"
              value={instChequeForm.account_number}
              onChange={(v) => setInstChequeForm((p) => ({ ...p, account_number: v }))}
              dir="ltr"
            />
            <Input
              label="شناسه صیاد (اختیاری)"
              value={instChequeForm.sayad_id}
              onChange={(v) => setInstChequeForm((p) => ({ ...p, sayad_id: v }))}
              dir="ltr"
            />
          </div>
          <Input
            label="در وجه"
            value={instChequeForm.payee_name}
            onChange={(v) => setInstChequeForm((p) => ({ ...p, payee_name: v }))}
          />
          <PersianDateInput
            label="تاریخ سررسید چک"
            value={instChequeForm.due_date}
            onChange={(v) => setInstChequeForm((p) => ({ ...p, due_date: v }))}
          />
          <Button
            onClick={async () => {
              if (!chequeInstallment) return
              if (!instChequeForm.cheque_number.trim()) {
                showToast('error', 'شماره چک الزامی است')
                return
              }
              setSavingInstCheque(true)
              try {
                await createCheque({
                  patient_id: chequeInstallment.plan.patient_id,
                  amount: chequeInstallment.inst.amount,
                  bank_name: instChequeForm.bank_name || null,
                  branch: null,
                  cheque_number: instChequeForm.cheque_number,
                  account_number: instChequeForm.account_number || null,
                  sayad_id: toEnglishDigits(instChequeForm.sayad_id || '').trim() || null,
                  issue_date: clinicLocalDate(),
                  due_date: instChequeForm.due_date,
                  payee_name: instChequeForm.payee_name || null,
                  status: 'pending',
                  notes: `چک قسط شماره ${chequeInstallment.inst.installment_number}`,
                  created_by: null,
                  purpose: 'payment',
                  payment_plan_id: chequeInstallment.plan.id,
                  installment_id: chequeInstallment.inst.id,
                })
                showToast('success', 'چک قسط ثبت شد — تا وصول، «در انتظار» می‌ماند')
                setChequeInstallment(null)
                await loadData()
              } catch {
                showToast('error', 'خطا در ثبت چک')
              } finally {
                setSavingInstCheque(false)
              }
            }}
            disabled={savingInstCheque || !instChequeForm.cheque_number.trim() || !instChequeForm.due_date}
            className="w-full"
          >
            {savingInstCheque ? <Spinner size={16} /> : 'ثبت چک قسط'}
          </Button>
        </div>
      </Modal>

      {/* مودال خرج کردن و واگذاری چک به غیر */}
      <Modal
        open={transferModalOpen}
        onClose={() => {
          h.cancel()
          setTransferModalOpen(false)
        }}
        title="خرج کردن و واگذاری چک به غیر"
        size="md"
      >
        {chequeToTransfer && (
          <div className="space-y-4 p-1">
            <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200">
              <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                <span className="font-bold">بیمار: {getPatientName(chequeToTransfer.patient_id)}</span>
                <span className="font-mono font-bold text-sm text-sky-700 dark:text-sky-300">
                  {formatCurrency(chequeToTransfer.amount)} تومان
                </span>
              </div>
              <div className="flex items-center gap-2 text-2xs text-sky-600 dark:text-sky-400 flex-wrap">
                <span>بانک: {chequeToTransfer.bank_name || '-'}</span>
                <span>سریال: {chequeToTransfer.cheque_number || '-'}</span>
                <span>سررسید: {toJalaliStringPretty(chequeToTransfer.due_date)}</span>
                {chequeToTransfer.sayad_id && (
                  <span className="font-mono">
                    <span>صیاد:</span> <bdi dir="ltr">{formatSayadId(chequeToTransfer.sayad_id)}</bdi>
                  </span>
                )}
              </div>
            </div>

            <Input
              label="نام تحویل‌گیرنده / طرف حساب *"
              placeholder="مثلاً: لابراتوار دندانسازی پارس، دکتر سمیعی، شرکت تجهیزات"
              value={transferForm.transferred_to_name}
              onChange={(v) => setTransferForm((p) => ({ ...p, transferred_to_name: v }))}
              required
            />

            <Select
              label="نوع طرف حساب / دسته‌بندی هزینه *"
              value={transferForm.transferred_to_type}
              onChange={(v) =>
                setTransferForm((p) => ({ ...p, transferred_to_type: v as ChequeTransferDraft['transferred_to_type'] }))
              }
              options={[
                { value: 'laboratory', label: 'لابراتوار و پروتز دندانی' },
                { value: 'doctor', label: 'پزشک / کارانه و حق‌الزحمه' },
                { value: 'supplier', label: 'تامین‌کننده کالا، تجهیزات و مواد' },
                { value: 'expense', label: 'هزینه‌های جاری و متفرقه کلینیک' },
                { value: 'other', label: 'سایر اشخاص / تسویه حساب' },
              ]}
            />

            <PersianDateInput
              label="تاریخ واگذاری / خرج چک *"
              value={transferForm.transferred_date}
              onChange={(v) => setTransferForm((p) => ({ ...p, transferred_date: v }))}
            />

            <Textarea
              label="توضیحات و بابت (اختیاری)"
              placeholder="توضیح فاکتور، سفارش لابراتوار یا شماره بارنامه مرتبط"
              value={transferForm.transferred_notes || ''}
              onChange={(v) => setTransferForm((p) => ({ ...p, transferred_notes: v }))}
              rows={2}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="secondary"
                onClick={() => {
                  h.cancel()
                  setTransferModalOpen(false)
                }}
              >
                انصراف
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveTransfer}
                disabled={savingTransfer || !transferForm.transferred_to_name.trim()}
                className="bg-sky-600 hover:bg-sky-700"
              >
                {savingTransfer ? <Spinner size={16} /> : 'ثبت واگذاری و خرج چک'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* مودال استرداد چک ضمانت به بیمار */}
      <Modal
        open={guaranteeReturnModalOpen}
        onClose={() => {
          h.cancel()
          setGuaranteeReturnModalOpen(false)
        }}
        title="استرداد چک ضمانت به بیمار"
        size="md"
      >
        {chequeToReturn && (
          <div className="space-y-4 p-1">
            <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200">
              <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                <span className="font-bold">بیمار: {getPatientName(chequeToReturn.patient_id)}</span>
                <span className="font-mono font-bold text-sm text-teal-700 dark:text-teal-300">
                  {formatCurrency(chequeToReturn.amount)} تومان
                </span>
              </div>
              <p className="text-2xs text-teal-600 dark:text-teal-400">
                این چک به عنوان وثیقه نگهداری شده و اکنون پس از تسویه حساب آماده تحویل فیزیکی به بیمار است.
              </p>
            </div>

            <PersianDateInput
              label="تاریخ عودت چک به بیمار *"
              value={guaranteeReturnForm.guarantee_returned_at}
              onChange={(v) => setGuaranteeReturnForm((p) => ({ ...p, guarantee_returned_at: v }))}
            />

            <Textarea
              label="توضیحات و رسید عودت (اختیاری)"
              placeholder="مثلاً: تحویل فیزیکی به شخص بیمار با اخذ رسید و امضا"
              value={guaranteeReturnForm.guarantee_return_notes || ''}
              onChange={(v) => setGuaranteeReturnForm((p) => ({ ...p, guarantee_return_notes: v }))}
              rows={2}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="secondary"
                onClick={() => {
                  h.cancel()
                  setGuaranteeReturnModalOpen(false)
                }}
              >
                انصراف
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveGuaranteeReturn}
                disabled={savingGuaranteeReturn || !guaranteeReturnForm.guarantee_returned_at}
                className="bg-teal-600 hover:bg-teal-700"
              >
                {savingGuaranteeReturn ? <Spinner size={16} /> : 'تایید عودت چک به بیمار'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Single Unified Payment & Invoice Modals */}
      <DentifyProPaymentModal
        open={paymentModalOpen}
        onClose={() => {
          setEditingPayment(null)
          setPaymentInitialValues(undefined)
          setPaymentModalOpen(false)
        }}
        patientId={editingPayment ? editingPayment.patient_id : selectedPaymentPatientId || undefined}
        patients={patients as Patient[]}
        patientBalancesMap={patientBalancesMap}
        payments={payments}
        doctors={doctors as Doctor[]}
        treatments={treatments}
        implantCases={implantCases}
        labOrders={labOrders}
        editingPayment={editingPayment}
        initialValues={paymentInitialValues}
        sourceLabel="مالی"
        onSuccess={async (payload) => {
          const targetId = payload.patientId || selectedPaymentPatientId
          if (!targetId) return
          await executeCanonicalPaymentSubmission({
            payload,
            patientId: targetId,
            sourceLabel: 'بخش مالی',
            createdBy: profile?.id || null,
          })
          setEditingPayment(null)
          setPaymentInitialValues(undefined)
          setPaymentModalOpen(false)
          await loadData()
          if (returnPatientRef.current && targetId === returnPatientRef.current) {
            const originId = returnPatientRef.current
            returnPatientRef.current = null
            navigate(`/patients/${originId}`, { state: { initialTab: 'payments' } })
          }
        }}
      />

      <DentifyProInvoiceModal
        open={dentifyInvoiceModalOpen}
        onClose={() => setDentifyInvoiceModalOpen(false)}
        patientName={selectedDentifyPatient ? `${selectedDentifyPatient.first_name} ${selectedDentifyPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        patientFileCode={selectedDentifyPatient?.file_number ? (selectedDentifyPatient.file_number.startsWith('MD-') ? `#${selectedDentifyPatient.file_number}` : `D-${selectedDentifyPatient.file_number}`) : '—'}
        nationalId={selectedDentifyPatient?.national_id || '—'}
        phone={selectedDentifyPatient?.phone || '—'}
      />

      {ConfirmActionModal}
    </div>
  )
}
