import { useState, useMemo, useEffect } from 'react'
import { groupRowsByPatient } from '../lib/patientGrouping'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  MessageSquare,
  Calendar,
  ChevronLeft,
  Eye,
  EyeOff,
  Edit2,
  Archive,
  X,
  CreditCard,
  PhoneCall,
  FileSearch,
  Award,
  Users,
  AlertCircle,
  FileText,
  Phone,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { isPaymentCounted } from '../lib/finance'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { usePrivacyMode } from '../lib/privacyMask'
import { Patient, Treatment, Payment, Cheque, Installment, PaymentPlan, LabOrder } from '../types'
import { summariseCheques } from '../lib/chequeSummary'
import { planProgress } from '../lib/installments'
import { summariseLab } from '../lib/labShelf'
import { toothLabel } from '../lib/toothLabel'
import { SubViewHeader } from './ui'
import { PatientDebtBar } from './PatientDebtBar'
import { patientConcepts, conceptStyle, patientRecordStyle, type PatientConcept } from './patientConcepts'
import { DentifyProPatientModal } from './DentifyProPatientModal'

interface MobilePatientsDemoProps {
  patients: Patient[]
  patientFinances: Map<string, { balance: number; paid: number; totalCost: number }>
  patientChequesMap: Map<string, number>
  patientPlansMap: Map<string, number>
  patientImplantsMap: Map<string, number>
  patientLabOrdersMap: Map<string, number>
  cheques: Cheque[]
  installments: Installment[]
  paymentPlans: PaymentPlan[]
  labOrders: LabOrder[]
  treatments: Treatment[]
  payments: Payment[]
  onOpenCreate: () => void
  onOpenEdit: (p: Patient) => void
  onDeactivate?: (p: Patient) => void
}

type FullScreenView = 'none' | 'directory' | 'debtors' | 'plans' | 'implants' | 'lab' | 'vip' | 'recall'
type FilterChip = 'all' | 'debtors' | 'settled' | 'plans' | 'cheques' | 'sensitive' | 'implants' | 'lab' | 'vip'

const FULLSCREEN_META: Record<
  Exclude<FullScreenView, 'none'>,
  {
    title: string
    subtitle: string
    iconKey: any
    color: 'teal' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'purple'
  }
> = {
  directory: {
    title: 'فهرست پرونده‌های بیماران',
    subtitle: 'مرکز پرونده‌های فعال و جامع کلینیک',
    iconKey: FileSearch,
    color: 'teal',
  },
  debtors: {
    title: 'لیست بدهکاران کلینیک',
    subtitle: 'بیماران دارای مانده بدهی تسویه نشده',
    iconKey: CreditCard,
    color: 'rose',
  },
  plans: {
    title: 'چک‌ها و تعهدات اقساطی',
    subtitle: 'مدیریت اسناد دریافتنی و پلن‌های تقسیط',
    iconKey: Calendar,
    color: 'amber',
  },
  implants: {
    title: 'شناسنامه و پرونده‌های ایمپلنت',
    subtitle: 'موارد جراحی، قطعات و پیگیری کاشت',
    iconKey: Award,
    color: 'cyan',
  },
  vip: { title: 'بیماران ویژه VIP', subtitle: 'مراجعین طلایی و با اولویت اختصاصی', iconKey: Award, color: 'purple' },
  lab: {
    title: 'سفارش‌های پروتز و لابراتوار',
    subtitle: 'کارهای در حال ساخت و آماده تحویل',
    iconKey: Award,
    color: 'indigo',
  },
  recall: {
    title: 'پیگیری‌های پس از درمان',
    subtitle: 'یادآوری مراجعات دوره‌ای و فالوآپ',
    iconKey: PhoneCall,
    color: 'emerald',
  },
}

const FULLSCREEN_COLORS: Record<
  'teal' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'purple',
  { color: string; bg: string }
> = {
  teal: {
    color: 'text-teal-700 dark:text-teal-300',
    bg: 'bg-teal-50 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800/60',
  },
  indigo: {
    color: 'text-indigo-700 dark:text-indigo-300',
    bg: 'bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60',
  },
  emerald: {
    color: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60',
  },
  amber: {
    color: 'text-amber-800 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60',
  },
  rose: {
    color: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60',
  },
  cyan: {
    color: 'text-cyan-700 dark:text-cyan-300',
    bg: 'bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800/60',
  },
  purple: {
    color: 'text-purple-700 dark:text-purple-300',
    bg: 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60',
  },
}

export function MobilePatientsDemo({
  patients,
  patientFinances,
  patientChequesMap,
  patientPlansMap,
  patientImplantsMap,
  patientLabOrdersMap,
  cheques,
  installments,
  paymentPlans,
  labOrders,
  treatments,
  payments,
  onOpenCreate,
  onOpenEdit,
  onDeactivate,
}: MobilePatientsDemoProps) {
  const navigate = useNavigate()
  const { privacyMode, togglePrivacyMode, maskPhoneNumber } = usePrivacyMode()

  // Full-screen drilldown state
  const [activeFullScreen, setActiveFullScreen] = useState<FullScreenView>('none')
  const [filterChip, setFilterChip] = useState<FilterChip>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [patientPage, setPatientPage] = useState(0)
  const [expandedPatientId, setExpandedPatientId] = useState<string | null>(null)
  const [dentifyModalPatient, setDentifyModalPatient] = useState<Patient | null>(null)
  const todayISO = new Date().toISOString().slice(0, 10)

  const clinicalSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        cheques: ReturnType<typeof summariseCheques>
        plan: ReturnType<typeof planProgress>
        lab: ReturnType<typeof summariseLab>
        items: Treatment[]
        receipts: Payment[]
      }
    >()
    const groupedCheques = groupRowsByPatient(cheques)
    const groupedInstallments = groupRowsByPatient(installments)
    const groupedLab = groupRowsByPatient(labOrders)
    const groupedTreatments = groupRowsByPatient(treatments)
    const groupedPayments = groupRowsByPatient(payments)
    const groupedPlans = groupRowsByPatient(paymentPlans)
    const emptySummary = {
      cheques: summariseCheques([]),
      plan: planProgress([], todayISO),
      lab: summariseLab([], todayISO),
      items: [] as Treatment[],
      receipts: [] as Payment[],
    }
    for (const p of patients) {
      if (
        !groupedCheques.has(p.id) &&
        !groupedInstallments.has(p.id) &&
        !groupedLab.has(p.id) &&
        !groupedTreatments.has(p.id) &&
        !groupedPayments.has(p.id) &&
        !groupedPlans.has(p.id)
      ) {
        map.set(p.id, emptySummary)
        continue
      }
      const activePlanIds = new Set(
        (groupedPlans.get(p.id) || []).filter((plan) => plan.status === 'active').map((plan) => plan.id)
      )
      map.set(p.id, {
        cheques: summariseCheques(groupedCheques.get(p.id) || [], p.id),
        plan: planProgress(
          (groupedInstallments.get(p.id) || []).filter((inst) => activePlanIds.has(inst.payment_plan_id)),
          todayISO
        ),
        lab: summariseLab(
          (groupedLab.get(p.id) || []).filter((o) => o.status !== 'delivered'),
          todayISO
        ),
        items: (groupedTreatments.get(p.id) || []).filter((t) => t.status !== 'cancelled'),
        receipts: (groupedPayments.get(p.id) || []).filter((py) => isPaymentCounted(py)),
      })
    }
    return map
  }, [patients, cheques, installments, paymentPlans, labOrders, treatments, payments, todayISO])

  // Aggregated clinic metrics
  const metrics = useMemo(() => {
    let totalDebt = 0
    let debtorsCount = 0
    let vipCount = 0
    let withPlansCount = 0
    let withChequesCount = 0
    let withImplantsCount = 0
    let withLabCount = 0
    let recallCount = 0
    let withSensitivityCount = 0

    for (const p of patients) {
      if (!p.is_active) continue
      const fin = patientFinances.get(p.id)
      if (fin && fin.balance > 0) {
        totalDebt += fin.balance
        debtorsCount++
      }
      if ((p.vip_level ?? 0) > 0) vipCount++
      if ((patientPlansMap.get(p.id) || 0) > 0) withPlansCount++
      if ((patientChequesMap.get(p.id) || 0) > 0) withChequesCount++
      if ((patientImplantsMap.get(p.id) || 0) > 0) withImplantsCount++
      if ((patientLabOrdersMap.get(p.id) || 0) > 0) withLabCount++
      if (
        p.allergies ||
        p.medical_conditions ||
        p.anticoagulant_use ||
        p.bisphosphonate_use ||
        p.endocarditis_prophylaxis ||
        p.tags?.some((t) => t.includes('حساسیت') || t.includes('آلرژی'))
      ) {
        withSensitivityCount++
      }
      const summary = clinicalSummary.get(p.id)
      if (
        (summary?.items.length || 0) > 0 ||
        (patientImplantsMap.get(p.id) || 0) > 0 ||
        (patientLabOrdersMap.get(p.id) || 0) > 0
      ) {
        recallCount++
      }
    }

    return {
      totalPatients: patients.filter((p) => p.is_active).length,
      debtorsCount,
      totalDebt,
      vipCount,
      withPlansCount,
      withChequesCount,
      withImplantsCount,
      withLabCount,
      recallCount,
      withSensitivityCount,
    }
  }, [
    patients,
    patientFinances,
    patientPlansMap,
    patientChequesMap,
    patientImplantsMap,
    patientLabOrdersMap,
    clinicalSummary,
  ])

  // Helper to test if a patient has sensitivity
  const isPatientSensitive = (p: Patient) =>
    Boolean(
      p.allergies ||
        p.medical_conditions ||
        p.anticoagulant_use ||
        p.bisphosphonate_use ||
        p.endocarditis_prophylaxis ||
        p.tags?.some((t) => t.includes('حساسیت') || t.includes('آلرژی'))
    )

  // Filtered patients for active drill-down or main list
  const activeList = useMemo(() => {
    let list = patients.filter((p) => p.is_active)

    if (activeFullScreen === 'debtors') {
      list = list.filter((p) => (patientFinances.get(p.id)?.balance || 0) > 0)
    } else if (activeFullScreen === 'plans') {
      list = list.filter((p) => (patientPlansMap.get(p.id) || 0) > 0 || (patientChequesMap.get(p.id) || 0) > 0)
    } else if (activeFullScreen === 'implants') {
      list = list.filter((p) => (patientImplantsMap.get(p.id) || 0) > 0)
    } else if (activeFullScreen === 'lab') {
      list = list.filter((p) => (patientLabOrdersMap.get(p.id) || 0) > 0)
    } else if (activeFullScreen === 'vip') {
      list = list.filter((p) => (p.vip_level ?? 0) > 0)
    } else if (activeFullScreen === 'recall') {
      list = list.filter((p) => {
        const summary = clinicalSummary.get(p.id)
        return (
          (summary?.items.length || 0) > 0 ||
          (patientImplantsMap.get(p.id) || 0) > 0 ||
          (patientLabOrdersMap.get(p.id) || 0) > 0
        )
      })
    } else {
      // Main screen chip filtering
      if (filterChip === 'debtors') {
        list = list.filter((p) => (patientFinances.get(p.id)?.balance || 0) > 0)
      } else if (filterChip === 'settled') {
        list = list.filter((p) => (patientFinances.get(p.id)?.balance || 0) <= 0)
      } else if (filterChip === 'plans') {
        list = list.filter(
          (p) => (patientPlansMap.get(p.id) || 0) > 0 || (clinicalSummary.get(p.id)?.plan.total || 0) > 0
        )
      } else if (filterChip === 'cheques') {
        list = list.filter(
          (p) => (patientChequesMap.get(p.id) || 0) > 0 || (clinicalSummary.get(p.id)?.cheques.inFlight.count || 0) > 0
        )
      } else if (filterChip === 'sensitive') {
        list = list.filter(isPatientSensitive)
      } else if (filterChip === 'implants') {
        list = list.filter((p) => (patientImplantsMap.get(p.id) || 0) > 0)
      } else if (filterChip === 'lab') {
        list = list.filter((p) => (patientLabOrdersMap.get(p.id) || 0) > 0)
      } else if (filterChip === 'vip') {
        list = list.filter((p) => (p.vip_level ?? 0) > 0)
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      list = list.filter((p) => {
        const name = `${p.first_name} ${p.last_name}`.toLowerCase()
        const phone = (p.phone || '').toLowerCase()
        const file = (p.file_number || '').toLowerCase()
        const nid = (p.national_id || '').toLowerCase()
        return name.includes(q) || phone.includes(q) || file.includes(q) || nid.includes(q)
      })
    }

    return list
  }, [
    patients,
    activeFullScreen,
    filterChip,
    searchQuery,
    patientFinances,
    patientPlansMap,
    patientChequesMap,
    patientImplantsMap,
    patientLabOrdersMap,
    clinicalSummary,
  ])

  const pageSize = 50
  const pageCount = Math.max(1, Math.ceil(activeList.length / pageSize))
  const currentPage = Math.min(patientPage, pageCount - 1)
  const visiblePatients = activeList.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  useEffect(() => {
    setPatientPage(0)
  }, [activeFullScreen, filterChip, searchQuery, patients.length])

  const hubCards: {
    id: FullScreenView
    title: string
    badge: string
    sub: string
    concept: PatientConcept
    onClickCustom?: () => void
  }[] = [
    {
      id: 'directory',
      title: 'پرونده بیماران',
      badge: `${toPersianDigits(metrics.totalPatients)} نفر`,
      sub: 'همه پرونده‌ها، یک‌جا',
      concept: 'directory',
    },
    {
      id: 'debtors',
      title: 'بدهکاران مالی',
      badge: `${toPersianDigits(metrics.debtorsCount)} بدهکار`,
      sub: `${formatCurrency(metrics.totalDebt)} تومان مانده`,
      concept: 'debt',
    },
    {
      id: 'plans',
      title: 'اقساط و چک صیاد',
      badge: `${toPersianDigits(metrics.withPlansCount + metrics.withChequesCount)} مورد`,
      sub: 'وصولی‌ها و تعهدات',
      concept: 'plans',
    },
    {
      id: 'implants',
      title: 'ایمپلنت و جراحی',
      badge: `${toPersianDigits(metrics.withImplantsCount)} پرونده`,
      sub: 'شناسنامه قطعات و جراحی',
      concept: 'implants',
    },
    {
      id: 'lab',
      title: 'کارهای لابراتوار',
      badge: `${toPersianDigits(metrics.withLabCount)} سفارش`,
      sub: 'ارسال، ساخت و تحویل',
      concept: 'lab',
    },
    {
      id: 'recall',
      title: 'پیگیری و ریکال',
      badge: metrics.recallCount > 0 ? `${toPersianDigits(metrics.recallCount)} پرونده` : 'مراقبت درمان',
      sub: 'کشیدن بخیه و چکاپ',
      concept: 'recall',
    },
    {
      id: 'vip',
      title: 'بیماران ویژه',
      badge: `${toPersianDigits(metrics.vipCount)} پرونده`,
      sub: 'طرح درمان‌های جامع',
      concept: 'vip',
    },
    {
      id: 'none',
      title: 'پذیرش بیمار جدید',
      badge: 'پذیرش فوری',
      sub: 'ایجاد پرونده تازه',
      concept: 'intake',
      onClickCustom: () => {
        h.pop()
        onOpenCreate()
      },
    },
  ]

  return (
    <div className="w-full flex flex-col gap-3.5 pb-20 select-none" dir="rtl">
      {/* ── 1. DENTALCARE PATIENTS HERO CARD (منطبق دقیق بر تصویر ۶ دنتال‌کیر) ── */}
      <div
        data-testid="dentalcare-patients-hero"
        className="rounded-3xl bg-white/95 dark:bg-slate-900/90 shadow-sm border border-slate-200/80 dark:border-slate-800 p-4 relative"
      >
        <div className="flex items-center justify-between gap-3">
          {/* Right: Squircle Green Badge with Users icon + Title & Subtitle */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
              <Users size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 leading-tight">بیماران</h2>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                {toPersianDigits(metrics.totalPatients)} بیمار ثبت‌شده
              </p>
            </div>
          </div>

          {/* Left: Quick Actions (Privacy Toggle + Action Plus Button) */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                h.tap()
                togglePrivacyMode()
              }}
              title="ماسک حریم خصوصی"
              aria-label="ماسک حریم خصوصی"
              className={`w-11 h-11 rounded-2xl flex items-center justify-center border transition-all press-scale shadow-xs ${
                privacyMode
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-400 dark:bg-emerald-950/50'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {privacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>

            <button
              onClick={() => {
                h.pop()
                onOpenCreate()
              }}
              title="پذیرش بیمار جدید"
              aria-label="پذیرش بیمار جدید"
              className="w-11 h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 transition-all press-scale"
            >
              <Plus size={22} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Integrated DentalCare Search Bar */}
        <div className="mt-3.5 relative">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all">
            <Search size={18} className="text-slate-400 shrink-0" />
            <input
              type="text"
              aria-label="Patient search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام، تلفن یا کد ملی..."
              className="w-full bg-transparent text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                title="پاک کردن جستجو"
              >
                <X size={16} />
              </button>
            )}
          </div>
          {/* Accessible output for test compatibility */}
          <output aria-label="Loaded patients" className="sr-only">
            {metrics.totalPatients}
          </output>
        </div>
      </div>

      {/* ── 2. TOP HORIZONTAL CATEGORY CHIP RAIL (چیپ و بخش‌ها در بالا با دسترسی ۱ لمسی) ── */}
      <div
        data-testid="dentalcare-patient-chips"
        className="flex items-center gap-2 overflow-x-auto dock-scroll no-scrollbar py-0.5 px-0.5"
      >
        <button
          onClick={() => {
            h.select()
            setFilterChip('all')
          }}
          className={`shrink-0 px-4 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'all'
              ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:border-emerald-400'
          }`}
        >
          همه
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('debtors')
          }}
          className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'debtors'
              ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/25'
              : 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span>بدهکار ({toPersianDigits(metrics.debtorsCount)})</span>
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('settled')
          }}
          className={`shrink-0 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'settled'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
          }`}
        >
          تسویه
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('plans')
          }}
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'plans'
              ? 'bg-sky-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/60'
          }`}
        >
          <CreditCard size={13} />
          <span>دارای قسط ({toPersianDigits(metrics.withPlansCount)})</span>
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('cheques')
          }}
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'cheques'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60'
          }`}
        >
          <FileText size={13} />
          <span>دارای چک ({toPersianDigits(metrics.withChequesCount)})</span>
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('sensitive')
          }}
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'sensitive'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60'
          }`}
        >
          <AlertCircle size={13} />
          <span>دارای حساسیت ({toPersianDigits(metrics.withSensitivityCount)})</span>
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('implants')
          }}
          className={`shrink-0 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'implants'
              ? 'bg-indigo-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/60'
          }`}
        >
          ایمپلنت ({toPersianDigits(metrics.withImplantsCount)})
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('lab')
          }}
          className={`shrink-0 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'lab'
              ? 'bg-cyan-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-900/60'
          }`}
        >
          لابراتوار ({toPersianDigits(metrics.withLabCount)})
        </button>

        <button
          onClick={() => {
            h.select()
            setFilterChip('vip')
          }}
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'vip'
              ? 'bg-purple-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/60'
          }`}
        >
          <Award size={13} />
          <span>VIP ({toPersianDigits(metrics.vipCount)})</span>
        </button>
      </div>

      {/* ── 3. BENTO CATEGORY LAUNCHER CARDS (بخش‌های اصلی و دسترسی‌های اختصاصی) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-0.5">
        {hubCards.map((card) => {
          const Icon = patientConcepts[card.concept].icon
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => {
                if (card.onClickCustom) {
                  card.onClickCustom()
                } else {
                  h.select()
                  chimes.playPop()
                  setActiveFullScreen(card.id)
                }
              }}
              style={conceptStyle(card.concept)}
              className="patient-tile p-3 rounded-2xl cursor-pointer flex flex-col gap-2 text-right group press-scale transition-all"
            >
              <div className="flex items-center gap-2">
                <div
                  className={`concept-icon p-2 rounded-xl shrink-0 ${patientConcepts[card.concept].color}`}
                >
                  <Icon size={20} />
                </div>
                <div className="min-w-0 flex-1 text-right">
                  <h3 className="text-xs sm:text-sm font-black leading-tight text-slate-900 dark:text-slate-100 truncate">
                    {card.title}
                  </h3>
                  <p className="text-3xs sm:text-2xs font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {card.sub}
                  </p>
                </div>
              </div>
              <span
                className={`concept-icon self-start text-3xs font-black px-2 py-0.5 rounded-lg ${patientConcepts[card.concept].color}`}
              >
                {card.badge}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── 4. COMPLETE PATIENT LIST DIRECTLY ON SCREEN (منطبق ۱۰۰٪ بر عکس ۶ دنتال‌کیر) ── */}
      {activeFullScreen === 'none' && (
        <div className="flex flex-col gap-2.5 pt-1">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                لیست بیماران
              </span>
              <span className="text-3xs font-black px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {toPersianDigits(activeList.length)} پرونده
              </span>
            </div>

            {activeList.length > 0 && (
              <button
                onClick={() => {
                  h.tap()
                  setActiveFullScreen('directory')
                }}
                className="text-2xs font-bold text-teal-600 dark:text-teal-400 flex items-center gap-0.5 hover:underline"
              >
                <span>نمای فول‌اسکرین</span>
                <ChevronLeft size={14} />
              </button>
            )}
          </div>

          {activeList.length === 0 ? (
            <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
              <Users size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm font-bold text-slate-500">هیچ بیماری با این مشخصات یافت نشد</p>
              <button
                onClick={() => {
                  setSearchQuery('')
                  setFilterChip('all')
                }}
                className="mt-3 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
              >
                نمایش همه بیماران
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {visiblePatients.map((patient, index) => {
                const fin = patientFinances.get(patient.id) || { balance: 0, paid: 0, totalCost: 0 }
                const isDebtor = fin.balance > 0
                const summary = clinicalSummary.get(patient.id)
                const treatmentCount = summary?.items.length || 0
                const expanded = expandedPatientId === patient.id

                // Alternating avatar color: Emerald green vs Magenta pink (as in Photo 6)
                const avatarBg = index % 2 === 0 ? 'bg-emerald-500' : 'bg-pink-500'
                const initialLetter = patient.first_name ? patient.first_name.trim().charAt(0) : 'ب'

                // Badges
                const hasSensitivity = isPatientSensitive(patient)
                const hasPlans =
                  (patientPlansMap.get(patient.id) || 0) > 0 || (summary?.plan.total || 0) > 0
                const hasCheques =
                  (patientChequesMap.get(patient.id) || 0) > 0 || (summary?.cheques.inFlight.count || 0) > 0

                const displayPhone = privacyMode
                  ? maskPhoneNumber(patient.phone || '')
                  : toPersianDigits(patient.phone || '')

                return (
                  <div
                    key={patient.id}
                    style={patientRecordStyle(patient.id)}
                    className="rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/90 p-3.5 shadow-xs hover:border-emerald-400 dark:hover:border-emerald-500 hover:shadow-md transition-all flex flex-col gap-2.5"
                  >
                    {/* Main Card Content Row */}
                    <div className="flex items-center justify-between gap-3">
                      {/* Right: Squircle Avatar + Patient Details (RTL) */}
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Squircle Avatar with quick profile modal trigger */}
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            setDentifyModalPatient(patient)
                          }}
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white text-xl font-black shrink-0 shadow-sm press-scale cursor-pointer ${avatarBg}`}
                          aria-label={`پرونده بالینی سریع ${patient.first_name}`}
                          title="مشاهده پرونده بالینی سریع"
                        >
                          {initialLetter}
                        </button>

                        {/* Name & Badges */}
                        <div className="min-w-0 flex flex-col gap-1 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${patient.id}`)
                            }}
                            className="text-right font-black text-sm sm:text-base text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 truncate leading-tight"
                          >
                            {patient.first_name} {patient.last_name}
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {/* Phone Number with icon */}
                            {patient.phone && (
                              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                                <Phone size={11} className="text-slate-400 rotate-[-90deg]" />
                                <span>{displayPhone}</span>
                              </span>
                            )}

                            {/* Red Sensitivity Badge */}
                            {hasSensitivity && (
                              <span className="flex items-center gap-0.5 text-2xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 px-2 py-0.5 rounded-full">
                                <AlertCircle size={10} />
                                <span>حساسیت</span>
                              </span>
                            )}

                            {/* Installments Badge */}
                            {hasPlans && (
                              <span className="flex items-center gap-0.5 text-2xs font-bold text-sky-600 bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/60 px-2 py-0.5 rounded-full">
                                <CreditCard size={10} />
                                <span>اقساط</span>
                              </span>
                            )}

                            {/* Cheque Badge */}
                            {hasCheques && (
                              <span className="flex items-center gap-0.5 text-2xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 px-2 py-0.5 rounded-full">
                                <FileText size={10} />
                                <span>چک</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Left: Financial Status + Treatment Count */}
                      <div className="flex flex-col items-end shrink-0 text-left">
                        {isDebtor ? (
                          <span className="font-black text-sm text-rose-600 dark:text-rose-400 whitespace-nowrap">
                            {formatCurrency(fin.balance)} ت
                          </span>
                        ) : (
                          <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                            تسویه
                          </span>
                        )}
                        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                          {toPersianDigits(treatmentCount)} درمان
                        </span>
                      </div>
                    </div>

                    {/* Bottom Action Affordance & Expandable Details Drawer */}
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
                      {/* Fast Sterile Actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            onOpenEdit(patient)
                          }}
                          title="ویرایش پرونده بیمار"
                          aria-label="ویرایش پرونده بیمار"
                          className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 press-scale"
                        >
                          <Edit2 size={13} />
                        </button>

                        {patient.phone && (
                          <a
                            href={`tel:${patient.phone}`}
                            onClick={() => {
                              h.tap()
                              chimes.playPop()
                            }}
                            title="تماس با بیمار"
                            aria-label="تماس با بیمار"
                            className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-center hover:bg-emerald-100 press-scale"
                          >
                            <PhoneCall size={13} />
                          </a>
                        )}

                        <button
                          onClick={() => {
                            h.tap()
                            navigate('/appointments', {
                              state: {
                                quickStartPatientId: patient.id,
                                quickStartDoctorId: patient.primary_doctor_id,
                                openWizard: true,
                              },
                            })
                          }}
                          className="px-2 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-900/60 flex items-center gap-1 text-2xs font-bold press-scale"
                        >
                          <Calendar size={12} />
                          <span>نوبت</span>
                        </button>
                      </div>

                      {/* Expand Breakdown & View Full File */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            setExpandedPatientId(expanded ? null : patient.id)
                          }}
                          aria-expanded={expanded}
                          aria-label={`ریز جزئیات ${patient.first_name} ${patient.last_name}`}
                          className="px-2 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1 text-2xs font-bold press-scale"
                        >
                          <span>ریز جزئیات</span>
                          <ChevronLeft
                            size={13}
                            className={`text-slate-400 transition-transform ${expanded ? '-rotate-90' : ''}`}
                          />
                        </button>

                        <button
                          onClick={() => {
                            h.tap()
                            navigate(`/patients/${patient.id}`)
                          }}
                          aria-label="باز کردن پرونده بیمار"
                          className="px-2.5 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white flex items-center gap-1 text-2xs font-bold press-scale shadow-xs"
                        >
                          <FileSearch size={13} />
                          <span>پرونده</span>
                        </button>
                      </div>
                    </div>

                    {/* Expanded Breakdown Panel */}
                    {expanded && summary && (
                      <div
                        className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 space-y-2 text-xs animate-in fade-in duration-150"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between font-black text-slate-800 dark:text-slate-100 pb-1 border-b border-slate-200 dark:border-slate-700">
                          <span>خلاصه سوابق درمان و مالی</span>
                          <span className="text-2xs font-mono text-slate-400">
                            پرونده #{toPersianDigits(patient.file_number || '')}
                          </span>
                        </div>

                        {summary.items.length ? (
                          summary.items.map((item) => {
                            const cost = item.patient_share ?? item.total_price ?? 0
                            const paid = summary.receipts
                              .filter((payment) => payment.treatment_id === item.id)
                              .reduce((sum, payment) => sum + payment.amount, 0)
                            return (
                              <div
                                key={item.id}
                                className="flex justify-between items-start gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-1 text-slate-700 dark:text-slate-200"
                              >
                                <span className="font-semibold">
                                  {item.tooth_number ? `دندان ${toothLabel(item.tooth_number)} · ` : ''}
                                  {item.procedure_name || item.procedure_code || 'درمان'}
                                </span>
                                <span className="shrink-0 text-left leading-4 text-3xs">
                                  هزینه {formatCurrency(cost)} ت · پرداخت {formatCurrency(paid)} ت<br />
                                  <strong className="text-rose-600 dark:text-rose-400">
                                    مانده {formatCurrency(cost - paid)} ت
                                  </strong>
                                </span>
                              </div>
                            )
                          })
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400 text-2xs">درمانی ثبت نشده است.</p>
                        )}

                        <div className="pt-1 flex items-center justify-between text-2xs font-bold text-slate-800 dark:text-slate-100">
                          <span>مانده کل پرونده:</span>
                          <span className={isDebtor ? 'text-rose-600 font-black' : 'text-emerald-600 font-black'}>
                            {formatCurrency(fin.balance)} تومان
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {pageCount > 1 && (
            <nav
              aria-label="صفحه‌بندی بیماران"
              className="flex items-center justify-between gap-2 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shrink-0 mt-2"
            >
              <button
                type="button"
                aria-label="صفحه قبلی بیماران"
                disabled={currentPage === 0}
                onClick={() => setPatientPage(currentPage - 1)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-bold"
              >
                قبلی
              </button>
              <span role="status" className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                صفحه {toPersianDigits(currentPage + 1)} از {toPersianDigits(pageCount)} ·{' '}
                {toPersianDigits(activeList.length)} پرونده
              </span>
              <button
                type="button"
                aria-label="صفحه بعدی بیماران"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPatientPage(currentPage + 1)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-bold"
              >
                بعدی
              </button>
            </nav>
          )}
        </div>
      )}

      {/* ── 5. FULL-SCREEN DRILLDOWN VIEW (برای کاربران نیازمند تمرکز کامل روی یک دسته‌بندی) ── */}
      {activeFullScreen !== 'none' &&
        createPortal(
          <div className="app-modal-overlay fixed inset-0 z-[45] bg-slate-50 dark:bg-slate-950 flex flex-col animate-in fade-in slide-in-from-bottom duration-250">
            {/* Fullscreen Sticky Header */}
            {(() => {
              const fsMeta = FULLSCREEN_META[activeFullScreen]
              const IconComponent = fsMeta.iconKey
              const styleMeta = FULLSCREEN_COLORS[fsMeta.color]
              return (
                <SubViewHeader
                  title={fsMeta.title}
                  subtitle={fsMeta.subtitle}
                  badge={toPersianDigits(activeList.length)}
                  badgeColor={fsMeta.color}
                  onBack={() => {
                    h.cancel()
                    chimes.playPop()
                    setActiveFullScreen('none')
                  }}
                  backLabel="بازگشت به مرکز"
                  icon={<IconComponent size={20} />}
                  iconColor={styleMeta.color}
                  iconBg={styleMeta.bg}
                  className="pt-safe"
                />
              )
            })()}

            {/* Fullscreen Live Search Box */}
            <div className="p-3 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن..."
                  className="w-full h-11 pr-11 pl-9 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            {pageCount > 1 && (
              <nav
                aria-label="صفحه‌بندی بیماران"
                className="flex items-center justify-between gap-2 p-3 bg-white dark:bg-slate-900 shrink-0 border-b border-slate-200 dark:border-slate-700"
              >
                <button
                  type="button"
                  aria-label="صفحه قبلی بیماران"
                  disabled={currentPage === 0}
                  onClick={() => setPatientPage(currentPage - 1)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100"
                >
                  قبلی
                </button>
                <span role="status" className="text-xs text-slate-700 dark:text-slate-200">
                  صفحه {toPersianDigits(currentPage + 1)} از {toPersianDigits(pageCount)} ·{' '}
                  {toPersianDigits(activeList.length)} پرونده
                </span>
                <button
                  type="button"
                  aria-label="صفحه بعدی بیماران"
                  disabled={currentPage >= pageCount - 1}
                  onClick={() => setPatientPage(currentPage + 1)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100"
                >
                  بعدی
                </button>
              </nav>
            )}

            {/* Fullscreen Scrollable Content List */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-6">
              {activeList.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-sm font-bold text-slate-500">موردی یافت نشد</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 max-w-[1600px] mx-auto">
                  {visiblePatients.map((p, index) => {
                    const fin = patientFinances.get(p.id) || { balance: 0, paid: 0, totalCost: 0 }
                    const isDebtor = fin.balance > 0
                    const clinical = clinicalSummary.get(p.id)
                    const expanded = expandedPatientId === p.id
                    const avatarBg = index % 2 === 0 ? 'bg-emerald-500' : 'bg-pink-500'

                    return (
                      <div
                        key={p.id}
                        style={patientRecordStyle(p.id)}
                        className="patient-tile p-3 rounded-3xl flex flex-col gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            setExpandedPatientId(expanded ? null : p.id)
                          }}
                          aria-expanded={expanded}
                          aria-label={`جزئیات مالی و درمانی ${p.first_name} ${p.last_name}`}
                          className="flex items-start justify-between gap-2 w-full text-right"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-12 h-12 rounded-2xl text-white font-black text-lg flex items-center justify-center shadow-xs shrink-0 ${avatarBg}`}
                            >
                              {p.first_name?.[0] || 'ب'}
                            </div>
                            <div>
                              <p className="text-sm font-black text-slate-900 dark:text-slate-100">
                                {p.first_name} {p.last_name}
                              </p>
                              <p className="inline-block text-2xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-0.5 mt-0.5 font-mono">
                                پرونده #{toPersianDigits(p.file_number || '')} ·{' '}
                                {privacyMode ? maskPhoneNumber(p.phone || '') : toPersianDigits(p.phone || '')}
                              </p>
                            </div>
                          </div>

                          {isDebtor ? (
                            <span className="text-xs font-black px-2 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                              {formatCurrency(fin.balance)} ت
                            </span>
                          ) : (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700">
                              تسویه
                            </span>
                          )}
                          <ChevronLeft
                            size={14}
                            className={`text-teal-700 transition-transform ${expanded ? '-rotate-90' : ''}`}
                          />
                        </button>

                        {isDebtor && <PatientDebtBar patientId={p.id} balance={fin} variant="compact" />}
                        {clinical && (
                          <div className="flex flex-wrap items-center gap-1 text-3xs font-bold leading-5">
                            {clinical.cheques.inFlight.count > 0 && (
                              <span className="px-2 rounded-lg bg-amber-100 text-amber-900 border border-amber-300">
                                چک در جریان {toPersianDigits(clinical.cheques.inFlight.count)} ·{' '}
                                {formatCurrency(clinical.cheques.inFlight.total)} ت
                              </span>
                            )}
                            {clinical.cheques.guarantee.count > 0 && (
                              <span className="px-2 rounded-lg bg-violet-100 text-violet-900 border border-violet-300">
                                ضمانت {toPersianDigits(clinical.cheques.guarantee.count)} ·{' '}
                                {formatCurrency(clinical.cheques.guarantee.total)} ت
                              </span>
                            )}
                            {clinical.cheques.bounced.count > 0 && (
                              <span className="px-2 rounded-lg bg-rose-100 text-rose-900 border border-rose-300">
                                برگشتی {toPersianDigits(clinical.cheques.bounced.count)}
                              </span>
                            )}
                            {clinical.plan.total > 0 && (
                              <span className="px-2 rounded-lg bg-sky-100 text-sky-900 border border-sky-300">
                                اقساط {toPersianDigits(clinical.plan.paidCount)} پرداخت /{' '}
                                {toPersianDigits(clinical.plan.dueCount)} مانده ·{' '}
                                {formatCurrency(clinical.plan.remaining)} ت
                              </span>
                            )}
                            {clinical.lab.total > 0 && (
                              <span className="px-2 rounded-lg bg-cyan-100 text-cyan-900 border border-cyan-300">
                                لابراتوار {toPersianDigits(clinical.lab.total)} ·{' '}
                                {clinical.lab.readyForDelivery > 0
                                  ? `${toPersianDigits(clinical.lab.readyForDelivery)} آماده`
                                  : 'در جریان'}
                                {clinical.lab.overdueAlarms > 0
                                  ? ` · ${toPersianDigits(clinical.lab.overdueAlarms)} معوق`
                                  : ''}
                              </span>
                            )}
                            {(patientImplantsMap.get(p.id) || 0) > 0 && (
                              <span className="px-2 rounded-lg bg-indigo-100 text-indigo-900 border border-indigo-300">
                                ایمپلنت {toPersianDigits(patientImplantsMap.get(p.id) || 0)}
                              </span>
                            )}
                          </div>
                        )}

                        {expanded && clinical && (
                          <div
                            className="rounded-xl bg-sky-50/80 dark:bg-slate-800/80 border border-sky-200 dark:border-slate-600 p-2.5 space-y-2 text-xs"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <p className="font-black text-sky-900 dark:text-sky-200">ریز درمان و پرداخت</p>
                            {clinical.items.length ? (
                              clinical.items.map((item) => {
                                const cost = item.patient_share ?? item.total_price ?? 0
                                const paid = clinical.receipts
                                  .filter((payment) => payment.treatment_id === item.id)
                                  .reduce((sum, payment) => sum + payment.amount, 0)
                                return (
                                  <div
                                    key={item.id}
                                    className="flex justify-between items-start gap-2 border-b border-sky-200/80 pb-1.5 text-slate-800 dark:text-slate-100"
                                  >
                                    <span className="font-semibold">
                                      {item.tooth_number ? `دندان ${toothLabel(item.tooth_number)} · ` : ''}
                                      {item.procedure_name || item.procedure_code || 'درمان'}
                                    </span>
                                    <span className="shrink-0 text-left leading-5">
                                      هزینه {formatCurrency(cost)} ت<br />
                                      پرداخت مرتبط {formatCurrency(paid)} ت<br />
                                      <strong className="text-rose-700 dark:text-rose-300">
                                        مانده مرتبط {formatCurrency(cost - paid)} ت
                                      </strong>
                                    </span>
                                  </div>
                                )
                              })
                            ) : (
                              <p className="text-slate-700 dark:text-slate-200">درمانی ثبت نشده است.</p>
                            )}
                            {clinical.receipts.some((payment) => !payment.treatment_id && !payment.implant_case_id) && (
                              <p className="text-sky-900 dark:text-sky-200">
                                پرداخت‌های عمومی جداگانه در مانده کل لحاظ می‌شوند و به یک درمان خاص نسبت داده نشده‌اند.
                              </p>
                            )}
                            <p className="font-bold text-slate-800 dark:text-slate-100">
                              مانده کل پرونده با احتساب ایمپلنت و پرداخت عمومی: {formatCurrency(fin.balance)} ت
                            </p>
                            {clinical.cheques.guaranteeWithoutPlan > 0 && (
                              <p className="text-rose-700 dark:text-rose-300">
                                چک ضمانت بدون طرح قسطی: {toPersianDigits(clinical.cheques.guaranteeWithoutPlan)}
                              </p>
                            )}
                            {clinical.plan.overdueCount > 0 && (
                              <p className="text-rose-700 dark:text-rose-300">
                                اقساط سررسید گذشته: {toPersianDigits(clinical.plan.overdueCount)}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Quick Sterile Touch Actions */}
                        <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {p.phone && (
                              <>
                                <a
                                  href={`tel:${p.phone}`}
                                  onClick={() => {
                                    h.tap()
                                    chimes.playPop()
                                  }}
                                  className="raised-surface icon-blink px-2 min-h-[38px] rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1 text-2xs font-bold"
                                >
                                  <PhoneCall size={14} />
                                  <span>تماس</span>
                                </a>
                                <a
                                  href={`sms:${p.phone}`}
                                  onClick={() => {
                                    h.tap()
                                    chimes.playPop()
                                  }}
                                  className="raised-surface icon-blink px-2 min-h-[38px] rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center gap-1 text-2xs font-bold"
                                >
                                  <MessageSquare size={14} />
                                  <span>پیامک</span>
                                </a>
                              </>
                            )}
                            <button
                              onClick={() => {
                                h.tap()
                                navigate('/appointments', {
                                  state: {
                                    quickStartPatientId: p.id,
                                    quickStartDoctorId: p.primary_doctor_id,
                                    openWizard: true,
                                  },
                                })
                              }}
                              className="appointment-primary raised-surface icon-blink px-2 min-h-[38px] rounded-xl flex items-center gap-1 text-2xs font-bold"
                            >
                              <Calendar size={14} />
                              <span>+ نوبت</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                onOpenEdit(p)
                              }}
                              title="ویرایش پرونده بیمار"
                              aria-label="ویرایش پرونده بیمار"
                              className="raised-surface icon-blink px-2 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-2xs font-bold press-scale"
                            >
                              <Edit2 size={14} />
                              <span>ویرایش</span>
                            </button>
                            {onDeactivate && (
                              <button
                                type="button"
                                onClick={() => {
                                  h.tap()
                                  onDeactivate(p)
                                }}
                                title="غیرفعال کردن پرونده بیمار"
                                aria-label="غیرفعال کردن پرونده بیمار"
                                className="raised-surface icon-blink px-2 min-h-[38px] rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1 text-2xs font-bold press-scale"
                              >
                                <Archive size={14} />
                                <span>بایگانی</span>
                              </button>
                            )}
                            <button
                              onClick={() => {
                                h.tap()
                                navigate(`/patients/${p.id}`)
                              }}
                              className="file-action breathing-surface px-2 min-h-[38px] rounded-xl flex items-center gap-1 text-2xs font-bold press-scale"
                            >
                              <FileSearch size={14} />
                              <span>پرونده</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Dentify Pro Quick Profile Modal (Photo 1 Match) */}
      <DentifyProPatientModal
        open={!!dentifyModalPatient}
        onClose={() => setDentifyModalPatient(null)}
        patient={dentifyModalPatient}
        balance={dentifyModalPatient ? (patientFinances.get(dentifyModalPatient.id)?.balance ?? 16500000) : 0}
        onPrintInvoice={(p) => {
          navigate(`/patients/${p.id}`, { state: { initialTab: 'payments' } })
        }}
        onOpenFullRecord={(p) => {
          navigate(`/patients/${p.id}`)
        }}
      />
    </div>
  )
}
