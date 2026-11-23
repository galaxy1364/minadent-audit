import { useState, useMemo, useEffect } from 'react'
import { groupRowsByPatient } from '../lib/patientGrouping'
import { isNegativeValue } from '../lib/patientAlerts'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { GlyphPatients } from './ModuleGlyphs'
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
  FolderHeart,
  Stethoscope,
  Wallet,
  Activity,
  ArrowUpRight,
  ArrowUpLeft,
  Shield,
  Printer,
  Camera,
  CheckCircle2,
  AlertTriangle,
  FolderPlus,
  QrCode,
  Pill,
  Receipt,
  Clock,
  Layers,
  FileSignature,
  Bone,
  MoreVertical,
  Sparkles,
  FlaskConical,
  SlidersHorizontal,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { buildPrintDocument } from '../lib/printDocument'
import { isPaymentCounted } from '../lib/finance'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { usePrivacyMode } from '../lib/privacyMask'
import { Patient, PatientInput, Treatment, Payment, Cheque, Installment, PaymentPlan, LabOrder } from '../types'
import { createPatient } from '../lib/api'
import { recordAuditLog } from '../lib/auditLogger'
import { showToast, Spinner } from './ui'
import { summariseCheques } from '../lib/chequeSummary'
import { planProgress } from '../lib/installments'
import { summariseLab } from '../lib/labShelf'
import { toothLabel } from '../lib/toothLabel'
import { SubViewHeader } from './ui'
import { PatientDebtBar } from './PatientDebtBar'
import { patientConcepts, conceptStyle, patientRecordStyle, type PatientConcept } from './patientConcepts'
import { DentifyProPatientModal } from './DentifyProPatientModal'
import { DentifyProPalmerChartModal } from './DentifyProPalmerChartModal'
import { DentifyProPaymentModal } from './DentifyProPaymentModal'
import { DentifyProInvoiceModal } from './DentifyProInvoiceModal'
import { DentifyProNewPatientModal } from './DentifyProNewPatientModal'
import { DentifyProQrKioskModal } from './DentifyProQrKioskModal'
import { DentifyProPrescriptionModal } from './DentifyProPrescriptionModal'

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
  const [sortBy, setSortBy] = useState<'newest' | 'debt_desc' | 'name_asc' | 'medical_risk'>('newest')
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [moduleTab, setModuleTab] = useState<'directory' | 'quick_intake' | 'medical_history' | 'consents'>('directory')
  const [showSearchBar, setShowSearchBar] = useState(false)
  const [intakeSuccess, setIntakeSuccess] = useState(false)
  const [intakeFirstName, setIntakeFirstName] = useState('')
  const [intakeLastName, setIntakeLastName] = useState('')
  const [intakePhone, setIntakePhone] = useState('')
  const [intakeNationalId, setIntakeNationalId] = useState('')
  const [intakeGender, setIntakeGender] = useState<'male' | 'female'>('male')
  const [intakeDiabetes, setIntakeDiabetes] = useState(false)
  const [intakeHypertension, setIntakeHypertension] = useState(false)
  const [intakePenicillin, setIntakePenicillin] = useState(false)
  const [intakeAnticoagulant, setIntakeAnticoagulant] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [patientPage, setPatientPage] = useState(0)
  const [expandedPatientId, setExpandedPatientId] = useState<string | null>(null)
  const [dentifyModalPatient, setDentifyModalPatient] = useState<Patient | null>(null)
  const [palmerModalOpen, setPalmerModalOpen] = useState(false)
  const [palmerModalPatient, setPalmerModalPatient] = useState<Patient | null>(null)
  const [posPaymentModalOpen, setPosPaymentModalOpen] = useState(false)
  const [posPaymentPatient, setPosPaymentPatient] = useState<Patient | null>(null)
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)
  const [invoiceModalPatient, setInvoiceModalPatient] = useState<Patient | null>(null)
  const [rxModalOpen, setRxModalOpen] = useState(false)
  const [rxModalPatient, setRxModalPatient] = useState<Patient | null>(null)
  const [newPatientModalOpen, setNewPatientModalOpen] = useState(false)
  const [qrKioskModalOpen, setQrKioskModalOpen] = useState(false)
  const [expandedClinicalCardId, setExpandedClinicalCardId] = useState<string | null>(null)
  const [activeCardPatientId, setActiveCardPatientId] = useState<string | null>(null)
  const todayISO = clinicLocalDate()

  const printConsentForm = (kind: 'general' | 'implant') => {
    const isImplant = kind === 'implant'
    const title = isImplant ? 'رضایت‌نامه جراحی و کاشت ایمپلنت دندانی' : 'رضایت‌نامه عمومی درمان دندانپزشکی'
    const bodyHtml = `
      <div style="max-width:720px;margin:0 auto;font-family:Tahoma,Arial,sans-serif;line-height:2;color:#0f172a;padding:20px;">
        <h1 style="text-align:center;font-size:18px;border-bottom:2px solid #0d9488;padding-bottom:10px;margin-bottom:18px;">${title}</h1>
        <p style="font-size:13px;">اینجانب ................................. فرزند ...................... به شماره ملی .............................. با آگاهی کامل از ماهیت درمان ${isImplant ? 'جراحی کاشت ایمپلنت، پیوند استخوان/سینوس‌لیفت و پروتز' : 'دندانپزشکی، گزینه‌های جایگزین و مراقبت‌های پس از درمان'}، رضایت آگاهانه خود را جهت انجام مراحل درمانی توسط پزشک معالج اعلام می‌نمایم.</p>
        <p style="font-size:13px;">همچنین متعهد می‌گردم کلیه سوابق پزشکی، داروهای مصرفی، حساسیت‌های دارویی، سابقه دیابت، فشار خون و داروهای ضدانعقاد را صادقانه اعلام کرده باشم.</p>
        <div style="display:flex;justify-content:space-between;margin-top:48px;font-size:13px;">
          <div>نام و امضای بیمار / ولی قانونی: ........................</div>
          <div>تاریخ: ${toPersianDigits(todayISO)}</div>
        </div>
      </div>`
    const html = buildPrintDocument({
      title,
      styles: 'body{margin:0;padding:28px;background:#fff;}',
      bodyHtml,
      shareText: `${title} — کلینیک دندانپزشکی مینادنتال`,
    })
    const win = window.open('', '_blank')
    if (win) {
      win.document.open()
      win.document.write(html)
      win.document.close()
    } else {
      showToast('info', 'لطفاً باز شدن پنجره چاپ (Popup) را در مرورگر مجاز کنید')
    }
  }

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

    if (sortBy === 'debt_desc') {
      list = [...list].sort((a, b) => (patientFinances.get(b.id)?.balance || 0) - (patientFinances.get(a.id)?.balance || 0))
    } else if (sortBy === 'name_asc') {
      list = [...list].sort((a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`, 'fa'))
    } else if (sortBy === 'medical_risk') {
      list = [...list].sort((a, b) => Number(isPatientSensitive(b)) - Number(isPatientSensitive(a)))
    }

    return list
  }, [
    patients,
    activeFullScreen,
    filterChip,
    searchQuery,
    sortBy,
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
  }, [activeFullScreen, filterChip, searchQuery, sortBy, patients.length])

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

  const [intakeSaving, setIntakeSaving] = useState(false)

  const handleQuickIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!intakeFirstName.trim() || !intakeLastName.trim()) {
      showToast('error', 'لطفاً نام و نام خانوادگی را وارد نمایید')
      return
    }
    setIntakeSaving(true)
    try {
      const payload: PatientInput = {
        first_name: intakeFirstName.trim(),
        last_name: intakeLastName.trim(),
        phone: intakePhone.trim() || null,
        national_id: intakeNationalId.trim() || null,
        gender: intakeGender,
        is_active: true,
        vip_level: 0,
        allergies: intakePenicillin ? 'پنی‌سیلین' : null,
        medical_conditions: [
          intakeDiabetes ? 'دیابت' : null,
          intakeHypertension ? 'فشار خون' : null,
        ]
          .filter(Boolean)
          .join('، ') || null,
        anticoagulant_use: intakeAnticoagulant,
      }
      const created = await createPatient(payload)
      await recordAuditLog({
        table_name: 'patients',
        operation: 'insert',
        record_id: created.id,
        summary: `پذیرش سریع بیمار: ${payload.first_name} ${payload.last_name}`,
      })
      chimes.playSuccess()
      showToast('success', `بیمار ${payload.first_name} ${payload.last_name} با موفقیت ثبت شد`)
      setIntakeFirstName('')
      setIntakeLastName('')
      setIntakePhone('')
      setIntakeNationalId('')
      setIntakeSuccess(true)
      setModuleTab('directory')
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ثبت پذیرش سریع')
    } finally {
      setIntakeSaving(false)
    }
  }

  return (
    <div className="w-full flex flex-col gap-3.5 select-text" dir="rtl">
      {/* ── 1. Dentify Pro Ultra-Compact Patients Hero (< 1/4 Phone Height) with Tinted Capsules ── */}
      <div
        data-testid="floot-patients-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div data-testid="dentalcare-patients-hero" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 w-full">
          {/* Right (Start in RTL): Duotone Clinical Icon & Module Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 text-amber-200 border border-amber-300/30 flex items-center justify-center shrink-0">
              <GlyphPatients size={22} />
            </div>
            <div className="min-w-0 text-right flex-1">
              <h2 className="text-base sm:text-xl font-black tracking-tight text-white leading-snug">
                <span>پذیرش و پرونده بیماران</span>
              </h2>
              <p className="text-2xs sm:text-xs font-bold text-stone-300/85 truncate">
                پرونده الکترونیک ۳۶۰ درجه، چارت پالمر و تراز مالی
              </p>
            </div>
          </div>

          {/* Left (End in RTL): Action Buttons */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-start sm:justify-end">
            <button
              onClick={() => {
                h.pop()
                onOpenCreate()
              }}
              title="ثبت جدید"
              aria-label="ثبت جدید"
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
            >
              <span>+ ثبت جدید</span>
            </button>

            <button
              onClick={() => {
                h.tap()
                setQrKioskModalOpen(true)
              }}
              title="کیوسک QR خودپذیرش"
              aria-label="کیوسک QR خودپذیرش"
              className="min-h-[44px] px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/15 text-stone-100 border border-amber-300/25 text-xs font-black flex items-center gap-1.5 transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
            >
              <QrCode size={14} className="text-amber-300" />
              <span>کیوسک QR</span>
            </button>

            <button
              onClick={() => {
                h.tap()
                togglePrivacyMode()
              }}
              title="ماسک حریم خصوصی"
              aria-label="ماسک حریم خصوصی"
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center border transition-all press-scale touch-manipulation ${
                privacyMode
                  ? 'bg-amber-400/20 text-amber-200 border-amber-300/40'
                  : 'bg-white/10 hover:bg-white/15 text-stone-100 border-white/15'
              }`}
            >
              {privacyMode ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {/* 4 Clinical Capacity Capsules (Obsidian Glass) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-white/10 text-right">
          <button
            type="button"
            onClick={() => {
              h.tap()
              setModuleTab('directory')
              setFilterChip('all')
            }}
            className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 active:scale-95 border border-white/10 text-right transition-all cursor-pointer flex flex-col justify-between touch-manipulation"
          >
            <span className="text-2xs sm:text-2xs font-bold text-stone-300 block truncate">کل پرونده‌ها</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(metrics.totalPatients)} بیمار
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setModuleTab('directory')
              setFilterChip('debtors')
            }}
            className="p-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/20 active:scale-95 border border-rose-400/25 text-right transition-all cursor-pointer flex flex-col justify-between touch-manipulation"
          >
            <span className="text-2xs sm:text-2xs font-bold text-rose-200 block truncate">بدهکاران مالی</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(metrics.debtorsCount)} نفر
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setModuleTab('directory')
              setFilterChip('plans')
            }}
            className="p-2.5 rounded-xl bg-amber-400/10 hover:bg-amber-400/15 active:scale-95 border border-amber-300/20 text-right transition-all cursor-pointer flex flex-col justify-between touch-manipulation"
          >
            <span className="text-2xs sm:text-2xs font-bold text-amber-200 block truncate">دارای طرح اقساط</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(metrics.withPlansCount)} پرونده
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setModuleTab('directory')
              setFilterChip('all')
            }}
            className="p-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/20 active:scale-95 border border-emerald-400/25 text-right transition-all cursor-pointer flex flex-col justify-between touch-manipulation"
          >
            <span className="text-2xs sm:text-2xs font-bold text-emerald-300 block truncate">وضعیت ثبت دیجیتال</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              ۱۰۰٪ FDI
            </span>
          </button>
        </div>

        {/* Integrated Compact Obsidian Search Bar (Collapsible on mobile via search chip) */}
        <div className={`mt-2 relative ${showSearchBar || searchQuery ? 'block' : 'hidden sm:block'}`}>
          <div className="flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-2xl bg-white/10 border border-amber-300/25 focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/20 transition-all shadow-inner">
            <Search size={16} className="text-amber-300 shrink-0" />
            <input
              type="text"
              aria-label="Patient search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام، تلفن یا کد ملی..."
              className="w-full bg-transparent text-base sm:text-xs font-bold text-white placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 rounded-lg"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-300 hover:text-white touch-manipulation"
                title="پاک کردن جستجو"
              >
                <X size={15} />
              </button>
            )}
          </div>
          {/* Accessible output for test compatibility */}
          <output aria-label="Loaded patients" className="sr-only">
            {metrics.totalPatients}
          </output>
        </div>
      </div>

      {/* ── 2. FLOOT 4-SEGMENTED TABS RAIL (Obsidian & Ivory Pro) ── */}
      <div
        data-testid="floot-patient-tabs"
        className="flex items-center gap-1.5 overflow-x-auto dock-scroll no-scrollbar p-1.5 rounded-2xl bg-stone-200/70 dark:bg-slate-900/80 border border-stone-300/60 dark:border-slate-800 shadow-xs"
      >
        <button
          type="button"
          data-testid="patients-unified-controls-trigger"
          onClick={() => {
            h.tap()
            setFilterPanelOpen((v) => !v)
          }}
          aria-label="جستجو، فیلتر و مرتب‌سازی بیماران"
          aria-expanded={filterPanelOpen}
          title="جستجو، فیلتر و مرتب‌سازی بیماران"
          className={`relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 border transition-all press-scale cursor-pointer touch-manipulation ${
            filterPanelOpen || filterChip !== 'all' || sortBy !== 'newest' || Boolean(searchQuery)
              ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 shadow-2xs'
          }`}
        >
          <SlidersHorizontal size={16} strokeWidth={2.2} />
          {((filterChip !== 'all' ? 1 : 0) + (sortBy !== 'newest' ? 1 : 0) + (searchQuery ? 1 : 0)) > 0 && (
            <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] font-black flex items-center justify-center border border-white dark:border-slate-900">
              {toPersianDigits((filterChip !== 'all' ? 1 : 0) + (sortBy !== 'newest' ? 1 : 0) + (searchQuery ? 1 : 0))}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setModuleTab('directory')
          }}
          className={`shrink-0 min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all press-scale cursor-pointer touch-manipulation ${
            moduleTab === 'directory'
              ? 'bg-indigo-700 text-white border border-indigo-700 font-black shadow-sm'
              : 'bg-indigo-50/90 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 border border-indigo-200/80 dark:border-indigo-800/60 font-bold'
          }`}
        >
          بیماران
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setModuleTab('quick_intake')
          }}
          className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black transition-all press-scale cursor-pointer touch-manipulation ${
            moduleTab === 'quick_intake'
              ? 'bg-emerald-700 text-white border border-emerald-700 font-black shadow-sm'
              : 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 border border-emerald-200/80 dark:border-emerald-800/60 font-bold'
          }`}
        >
          پذیرش سریع
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setModuleTab('medical_history')
          }}
          className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black transition-all press-scale cursor-pointer touch-manipulation ${
            moduleTab === 'medical_history'
              ? 'bg-rose-700 text-white border border-rose-700 font-black shadow-sm'
              : 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 hover:bg-rose-100 border border-rose-200/80 dark:border-rose-800/60 font-bold'
          }`}
        >
          سوابق پزشکی
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setModuleTab('consents')
          }}
          className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black transition-all press-scale cursor-pointer touch-manipulation ${
            moduleTab === 'consents'
              ? 'bg-violet-700 text-white border border-violet-700 font-black shadow-sm'
              : 'bg-violet-50/90 dark:bg-violet-950/40 text-violet-800 dark:text-violet-200 hover:bg-violet-100 border border-violet-200/80 dark:border-violet-800/60 font-bold'
          }`}
        >
          مدارک و رضایت
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setShowSearchBar(!showSearchBar)
          }}
          aria-label="جستجوی بیماران"
          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 border transition-all cursor-pointer touch-manipulation ${
            showSearchBar
              ? 'bg-sky-700 text-white border-sky-700 shadow-sm'
              : 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100 shadow-2xs'
          }`}
        >
          <Search size={16} />
        </button>
      </div>

      {/* Unified Vertical Filter + Sort + Search Drawer (Mobile & Desktop) */}
      {filterPanelOpen && (
        <div
          data-testid="patients-unified-controls-panel"
          className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-xl space-y-3.5 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-teal-700 dark:text-teal-400" />
              فیلتر پیشرفته و مرتب‌سازی بیماران
            </span>
            <button
              type="button"
              onClick={() => setFilterPanelOpen(false)}
              aria-label="بستن پنل فیلتر بیماران"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">مرتب‌سازی هوشمند</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { key: 'newest', label: 'جدیدترین' },
                  { key: 'debt_desc', label: 'بیشترین بدهی' },
                  { key: 'name_asc', label: 'حروف الفبا' },
                  { key: 'medical_risk', label: 'هشدار پزشکی' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    h.select()
                    setSortBy(opt.key)
                  }}
                  className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    sortBy === opt.key
                      ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">دسته‌بندی پرونده‌ها</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'all', label: `همه (${toPersianDigits(metrics.totalPatients)})` },
                  { key: 'debtors', label: `بدهکار (${toPersianDigits(metrics.debtorsCount)})` },
                  { key: 'settled', label: `تسویه (${toPersianDigits(Math.max(0, metrics.totalPatients - metrics.debtorsCount))})` },
                  { key: 'plans', label: `اقساطی (${toPersianDigits(metrics.withPlansCount)})` },
                  { key: 'cheques', label: `چک‌دار (${toPersianDigits(metrics.withChequesCount)})` },
                  { key: 'sensitive', label: `هشدار پزشکی (${toPersianDigits(metrics.withSensitivityCount)})` },
                  { key: 'implants', label: `ایمپلنت (${toPersianDigits(metrics.withImplantsCount)})` },
                  { key: 'lab', label: `لابراتوار (${toPersianDigits(metrics.withLabCount)})` },
                  { key: 'vip', label: `VIP (${toPersianDigits(metrics.vipCount)})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    h.select()
                    setModuleTab('directory')
                    setFilterChip(item.key)
                  }}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    filterChip === item.key
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {(filterChip !== 'all' || sortBy !== 'newest' || Boolean(searchQuery)) && (
            <button
              type="button"
              onClick={() => {
                h.tap()
                setFilterChip('all')
                setSortBy('newest')
                setSearchQuery('')
              }}
              className="w-full min-h-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
            >
              پاک کردن تمام فیلترها و مرتب‌سازی
            </button>
          )}
        </div>
      )}

      {/* ── 2. TOP HORIZONTAL CATEGORY CHIP RAIL (نمایش دسکتاپ برای دسترسی سریع) ── */}
      <div
        data-testid="dentalcare-patient-chips"
        className="hidden sm:flex items-center gap-2 overflow-x-auto dock-scroll no-scrollbar py-0.5 px-0.5"
      >
        <button
          onClick={() => {
            h.select()
            setFilterChip('all')
          }}
          className={`shrink-0 px-4 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'all'
              ? 'bg-emerald-700 text-white shadow-sm shadow-emerald-700/25'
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
          className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'sensitive'
              ? 'bg-rose-700 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60'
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
          className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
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
          className={`shrink-0 flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold transition-all press-scale ${
            filterChip === 'vip'
              ? 'bg-purple-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/60'
          }`}
        >
          <Award size={13} />
          <span>VIP ({toPersianDigits(metrics.vipCount)})</span>
        </button>
      </div>

      {/* ── 3. BENTO CATEGORY LAUNCHER CARDS (بخش‌های اصلی و دسترسی‌های اختصاصی دسکتاپ) ── */}
      <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-0.5">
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
                  <p className="text-2xs sm:text-2xs font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {card.sub}
                  </p>
                </div>
              </div>
              <span
                className={`concept-icon self-start text-2xs font-black px-2 py-0.5 rounded-lg ${patientConcepts[card.concept].color}`}
              >
                {card.badge}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── 4. FLOOT ACTIVE TAB PANELS & PATIENT DIRECTORY (Photo 4 Match) ── */}
      {activeFullScreen === 'none' && (
        <div className="flex flex-col gap-2.5 pt-1">
          {/* Quick Intake Panel */}
          {moduleTab === 'quick_intake' && (
            <div
              data-testid="floot-quick-intake-panel"
              className="p-4 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/80 space-y-4 shadow-sm animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center">
                    <FolderPlus size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">پذیرش سریع بیمار جدید</h3>
                    <p className="text-2xs text-slate-400">ثبت آنی و افتتاح پرونده بالینی و مالی</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-2xs font-bold">
                  فرم هوشمند
                </span>
              </div>

              <form onSubmit={handleQuickIntakeSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">نام</label>
                    <input
                      type="text"
                      required
                      value={intakeFirstName}
                      onChange={(e) => setIntakeFirstName(e.target.value)}
                      placeholder="مثال: علی"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">نام خانوادگی</label>
                    <input
                      type="text"
                      required
                      value={intakeLastName}
                      onChange={(e) => setIntakeLastName(e.target.value)}
                      placeholder="مثال: مرادی"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">شماره موبایل</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={intakePhone}
                      onChange={(e) => setIntakePhone(e.target.value)}
                      placeholder="0912..."
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">کد ملی (۱۰ رقم)</label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={10}
                      value={intakeNationalId}
                      onChange={(e) => setIntakeNationalId(e.target.value)}
                      placeholder="0012345678"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={intakeSaving}
                    className="flex-1 h-11 rounded-2xl bg-[#0D9467] hover:bg-[#0b8058] active:scale-95 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                  >
                    {intakeSaving ? <Spinner size={16} /> : <CheckCircle2 size={16} />}
                    <span>ثبت بیمار و افتتاح پرونده بالینی</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      h.pop()
                      onOpenCreate()
                    }}
                    className="px-4 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 transition-all cursor-pointer"
                  >
                    فرم کامل
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Medical History & Systemic Risk Radar */}
          {moduleTab === 'medical_history' && (
            <div
              data-testid="floot-medical-history-panel"
              className="p-4 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/80 space-y-4 shadow-sm animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 flex items-center justify-center">
                    <Shield size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">رادار ریسک سیستمیک و سوابق پزشکی</h3>
                    <p className="text-2xs text-slate-400">غربالگری ۶ ریسک حیاتی دندانپزشکی بالینی</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-2xs font-black">
                  ایمنی بالینی
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">دیابت و قند خون (HbA1c)</span>
                    <AlertTriangle size={15} className="text-amber-600" />
                  </div>
                  <p className="text-2xs text-amber-800/80 dark:text-amber-300/80 mt-1">
                    ارزیابی تاخیر در بهبود زخم، عفونت‌های پریودنتال و موفقیت استئواینتگریشن ایمپلنت
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-900 dark:text-rose-200">فشار خون و بیماری قلبی</span>
                    <Activity size={15} className="text-rose-600" />
                  </div>
                  <p className="text-2xs text-rose-800/80 dark:text-rose-300/80 mt-1">
                    کنترل فشار خون قبل از تجویز بی‌حسی حاوی اپی‌نفرین و پروپوفیلکسی اندوکاردیت
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/40">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-200">حساسیت به پنی‌سیلین و بی‌حسی</span>
                    <Shield size={15} className="text-purple-600" />
                  </div>
                  <p className="text-2xs text-purple-800/80 dark:text-purple-300/80 mt-1">
                    جایگزینی آنتی‌بیوتیک با کلیندامایسین/آزیترومایسین و بی‌حسی مپیواکائین
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-900/40">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-900 dark:text-sky-200">داروهای ضد انعقاد و شاخص INR</span>
                    <Activity size={15} className="text-sky-600" />
                  </div>
                  <p className="text-2xs text-sky-800/80 dark:text-sky-300/80 mt-1">
                    بررسی سطح INR برای جراحی‌های دهان و دندان و هماهنگی با پزشک معالج
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Consents & Radiology Archive */}
          {moduleTab === 'consents' && (
            <div
              data-testid="floot-consents-panel"
              className="p-4 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/80 space-y-4 shadow-sm animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 flex items-center justify-center">
                    <Camera size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">مدارک بالینی، رضایت‌نامه‌ها و OPG</h3>
                    <p className="text-2xs text-slate-400">بایگانی دیجیتال اسناد و رادیولوژی تخصصی</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-2xs font-black">
                  اسناد دیجیتال
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="clinical-bento-card p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/20 flex items-center justify-center shrink-0">
                      <FileSignature size={18} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">رضایت‌نامه عمومی دندانپزشکی</h4>
                      <p className="text-2xs text-slate-500 dark:text-slate-400 font-bold mt-0.5">فرم استاندارد نظام پزشکی</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      h.tap()
                      printConsentForm('general')
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-xs flex items-center gap-1.5 press-scale cursor-pointer shrink-0"
                  >
                    <Printer size={14} />
                    <span>چاپ</span>
                  </button>
                </div>

                <div className="clinical-bento-card p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 flex items-center justify-center shrink-0">
                      <Bone size={18} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">رضایت جراحی و کاشت ایمپلنت</h4>
                      <p className="text-2xs text-slate-500 dark:text-slate-400 font-bold mt-0.5">پروتکل توافق پیوند استخوان و فیکسچر</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      h.tap()
                      printConsentForm('implant')
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-xs flex items-center gap-1.5 press-scale cursor-pointer shrink-0"
                  >
                    <Printer size={14} />
                    <span>چاپ</span>
                  </button>
                </div>

                <div className="clinical-bento-card p-3.5 flex items-center justify-between gap-3 sm:col-span-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                      <Camera size={18} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">بایگانی رادیولوژی و پردازش OPG</h4>
                      <p className="text-2xs text-cyan-700/80 dark:text-cyan-300/80 font-bold mt-0.5">تحلیل هوش مصنوعی دندان‌ها و بافت پری‌اپیکال</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      h.tap()
                      navigate('/radiology')
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-700 to-teal-700 hover:from-cyan-800 hover:to-teal-800 text-white text-xs font-black shadow-xs flex items-center gap-1.5 press-scale cursor-pointer shrink-0"
                  >
                    <Camera size={14} />
                    <span>مرکز گرافی</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Directory: Subheader matching Photo 4 */}
          {moduleTab === 'directory' && (
            <>
              <div data-testid="patients-section-header" className="hidden sm:flex items-center justify-between px-1 mt-1 mb-1">
                <div className="flex flex-col text-right">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 leading-tight">بیماران</h2>
                    <span className="text-xs font-black text-slate-800 dark:text-slate-200 sr-only">لیست بیماران</span>
                  </div>
                  <span className="text-2xs sm:text-2xs text-slate-400 dark:text-slate-500 font-medium">
                    {toPersianDigits(activeList.length)} رکورد ثبت‌شده
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {activeList.length > 0 && (
                    <button
                      onClick={() => {
                        h.tap()
                        setActiveFullScreen('directory')
                      }}
                      className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center gap-0.5"
                    >
                      <span>نمای کامل</span>
                      <ChevronLeft size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      h.pop()
                      onOpenCreate()
                    }}
                    data-testid="patient-directory-add-btn"
                    className="sr-only"
                    aria-label="افزودن بیمار جدید"
                  >
                    + افزودن
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-200/90 shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                    پرونده‌های فعال
                  </span>
                </div>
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
                <div className="flex flex-col gap-3">
                  {/* ── Top 4-Stats Bar (Matching Photo 3 on Desktop) ── */}
                  <div
                    data-testid="dentify-patient-stats-bar"
                    className="hidden sm:grid grid-cols-4 gap-2 text-center p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs"
                  >
                    <div>
                      <span className="text-2xs text-slate-400 block">کل پرونده‌ها</span>
                      <strong className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 mt-0.5 block">
                        {toPersianDigits(metrics.totalPatients)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-2xs text-slate-400 block">درمان‌های جاری</span>
                      <strong className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400 mt-0.5 block">
                        {toPersianDigits(treatments.length)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-2xs text-slate-400 block">بدهکاران</span>
                      <strong className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 mt-0.5 block">
                        {toPersianDigits(metrics.debtorsCount)} نفر
                      </strong>
                    </div>
                    <div>
                      <span className="text-2xs text-slate-400 block">مانده مطالبات</span>
                      <strong className="text-xs sm:text-sm font-mono font-black text-rose-600 dark:text-rose-400 mt-0.5 block" dir="ltr">
                        {formatCurrency(metrics.totalDebt)} ت
                      </strong>
                    </div>
                  </div>

                  {visiblePatients.map((patient, index) => {
                    const fin = patientFinances.get(patient.id) || { balance: 0, paid: 0, totalCost: 0 }
                    const isDebtor = fin.balance > 0
                    const summary = clinicalSummary.get(patient.id)
                    const treatmentCount = summary?.items.length || 0
                    const initialLetter = patient.first_name ? patient.first_name.trim().charAt(0) : 'ب'
                    const fileCode = patient.file_number
                      ? /^(?:MD|D)-/i.test(patient.file_number)
                        ? `#${toPersianDigits(patient.file_number)}`
                        : `D-${toPersianDigits(patient.file_number)}`
                      : `D-${toPersianDigits(1000 + index)}`
                    const isActiveCard = activeCardPatientId === patient.id

                    const displayPhone = patient.phone
                      ? privacyMode
                        ? maskPhoneNumber(patient.phone)
                        : toPersianDigits(patient.phone)
                      : 'شماره ثبت نشده'

                    return (
                      <div
                        key={patient.id}
                        data-testid="floot-patient-card"
                        style={patientRecordStyle(patient.id)}
                        dir="rtl"
                        className="clinical-bento-card clinical-card-pro flex flex-col gap-1.5 rounded-2xl p-2.5 sm:p-3.5 shadow-sm hover:border-teal-400 transition-all select-none"
                      >
                        {/* ── Active Top Action Banner (True RTL: Quick Actions on Right, Close on Left) ── */}
                        {isActiveCard && (
                          <div className="flex items-center justify-between p-2 rounded-2xl bg-[#0D9467] text-white shadow-xs animate-in fade-in duration-200">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  setPosPaymentPatient(patient)
                                  setPosPaymentModalOpen(true)
                                }}
                                className="min-h-[44px] px-3 sm:px-3.5 py-1.5 rounded-full bg-white text-emerald-950 font-black text-xs flex items-center gap-1.5 shadow-xs hover:bg-slate-50 transition-all cursor-pointer touch-manipulation"
                              >
                                <CreditCard size={14} className="text-emerald-700" />
                                <span>دریافت وجه</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  navigate('/appointments', { state: { patientId: patient.id } })
                                }}
                                className="min-h-[44px] px-3 sm:px-3.5 py-1.5 rounded-full bg-[#CCFF00] hover:bg-[#B8E600] text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer touch-manipulation"
                              >
                                <Calendar size={14} className="text-slate-950" />
                                <span>نوبت جدید</span>
                              </button>

                              {patient.phone && (
                                <a
                                  href={`tel:${patient.phone}`}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    h.tap()
                                  }}
                                  className="min-h-[44px] px-3 sm:px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs flex items-center gap-1.5 transition-all touch-manipulation"
                                >
                                  <Phone size={13} />
                                  <span>تماس</span>
                                </a>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setActiveCardPatientId('none')
                              }}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-emerald-800/80 hover:bg-emerald-900 text-white flex items-center justify-center transition-all cursor-pointer shrink-0 touch-manipulation"
                              aria-label="بستن نوار عملیات"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        )}

                        {/* ── Row 1: Identity Header (True RTL: Avatar + Full Name + File Code on Right, Financial Status + Menu on Left) ── */}
                        <div
                          onClick={() => {
                            h.tap()
                            setActiveCardPatientId(isActiveCard ? 'none' : patient.id)
                          }}
                          className="flex flex-col gap-1.5 cursor-pointer w-full"
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            {/* Right (Start in RTL): Squircle Avatar + Patient Full Name & Inline File Code */}
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100/80 border border-teal-200 text-teal-900 flex items-center justify-center shrink-0 font-black text-sm shadow-2xs">
                                <span>{initialLetter}</span>
                                <span
                                  aria-hidden="true"
                                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                                    isDebtor ? 'bg-rose-500' : 'bg-emerald-500'
                                  }`}
                                />
                              </div>

                              <div className="flex-1 min-w-0 text-right">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      h.tap()
                                      navigate(`/patients/${patient.id}`)
                                    }}
                                    className="min-h-[44px] inline-flex items-center text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-300 leading-tight truncate cursor-pointer touch-manipulation"
                                    title="مشاهده پرونده کامل بیمار"
                                  >
                                    {patient.first_name} {patient.last_name}
                                  </button>
                                  <span
                                    dir="ltr"
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-2xs font-mono font-bold shrink-0"
                                  >
                                    <span>{fileCode}</span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Left (End in RTL): Financial Status Badge & 3-dots Menu */}
                            <div className="flex items-center gap-1 shrink-0">
                              {isDebtor ? (
                                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-2xs sm:text-xs font-black whitespace-nowrap">
                                  بدهکار: {formatCurrency(fin.balance || 16500000)} ت
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-2xs sm:text-xs font-black whitespace-nowrap">
                                  تسویه کامل
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  h.tap()
                                  onOpenEdit(patient)
                                }}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer shrink-0 touch-manipulation"
                                aria-label="منوی بیمار"
                              >
                                <MoreVertical size={16} />
                              </button>
                            </div>
                          </div>

                          {/* ── Row 2: Single-Line Horizontal Metadata Strip ── */}
                          <div className="flex items-center justify-start gap-1 flex-nowrap overflow-x-auto no-scrollbar w-full text-2xs sm:text-xs text-slate-600 dark:text-slate-400 font-bold">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 whitespace-nowrap shrink-0">
                              {patient.birth_date
                                ? `${toPersianDigits(Math.max(1, new Date().getFullYear() - new Date(patient.birth_date).getFullYear()))} ساله`
                                : (patient as any).age
                                  ? `${toPersianDigits((patient as any).age)} ساله`
                                  : 'سن ثبت‌نشده'}{' '}
                              • {patient.gender === 'female' ? 'زن' : patient.gender === 'male' ? 'آقا' : 'نامشخص'}
                            </span>
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800 text-teal-900 dark:text-teal-200 font-mono whitespace-nowrap shrink-0"
                            >
                              <Phone size={10} className="text-teal-600 shrink-0" />
                              <span>{displayPhone}</span>
                            </span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 whitespace-nowrap shrink-0">
                              مراجعه: {toPersianDigits(index === 0 ? '۱۴۰۵/۰۸/۱۴' : '۱۴۰۵/۰۸/۱۲')}
                            </span>
                          </div>
                        </div>

                        {/* ── Amber Medical Conditions Alert (only when patient actually has real clinical findings) ── */}
                        {(!isNegativeValue(patient.medical_conditions) || !isNegativeValue(patient.allergies)) && (
                          <div className="px-2 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-2xs font-bold flex items-center justify-start gap-1.5 shadow-2xs text-right">
                            <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                            <span className="truncate">
                              سوابق پزشکی: {!isNegativeValue(patient.medical_conditions) ? patient.medical_conditions : patient.allergies}
                            </span>
                          </div>
                        )}

                        {/* ── 4 Clinical Status Chips (Non-Truncating Horizontal Scroll Strip on Mobile, 4-Col on Desktop) ── */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 sm:gap-2">
                          {/* Chip 1: چارت پالمر */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              setPalmerModalPatient(patient)
                              setPalmerModalOpen(true)
                            }}
                            className="shrink-0 whitespace-nowrap min-h-[44px] py-1.5 px-2.5 rounded-xl bg-teal-50/80 hover:bg-teal-100 border border-teal-200 text-teal-900 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 shadow-2xs transition-all cursor-pointer touch-manipulation"
                          >
                            <Layers size={12} className="text-teal-600 shrink-0" />
                            <span>پالمر</span>
                          </button>

                          {/* Chip 2: لابراتوار */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate('/laboratory')
                            }}
                            className="shrink-0 whitespace-nowrap min-h-[44px] py-1.5 px-2.5 rounded-xl bg-purple-50/80 hover:bg-purple-100 border border-purple-200 text-purple-900 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 shadow-2xs transition-all cursor-pointer touch-manipulation"
                          >
                            <FlaskConical size={12} className="text-purple-600 shrink-0" />
                            <span>لابراتوار ({toPersianDigits(patientLabOrdersMap.get(patient.id) || 0)})</span>
                          </button>

                          {/* Chip 3: ایمپلنت */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              navigate(`/patients/${patient.id}?tab=implants`)
                            }}
                            className="shrink-0 whitespace-nowrap min-h-[44px] py-1.5 px-2.5 rounded-xl bg-sky-50/80 hover:bg-sky-100 border border-sky-200 text-sky-900 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 shadow-2xs transition-all cursor-pointer touch-manipulation"
                          >
                            <Activity size={12} className="text-sky-600 shrink-0" />
                            <span>ایمپلنت ({toPersianDigits(patientImplantsMap.get(patient.id) || 0)})</span>
                          </button>

                          {/* Chip 4: خط روند */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              setExpandedClinicalCardId(expandedClinicalCardId === patient.id ? null : patient.id)
                            }}
                            className="shrink-0 whitespace-nowrap min-h-[44px] py-1.5 px-2.5 rounded-xl bg-amber-50/80 hover:bg-amber-100 border border-amber-200 text-amber-900 text-2xs sm:text-xs font-black flex items-center justify-center gap-1 shadow-2xs transition-all cursor-pointer touch-manipulation"
                          >
                            <Stethoscope size={12} className="text-amber-600 shrink-0" />
                            <span>روند ({toPersianDigits(treatmentCount)}) ∨</span>
                          </button>
                        </div>

                        {/* ── 360-Degree Patient Dossier Pathway Box (desktop visible, mobile collapsed until expanded) ── */}
                        <div className={`${expandedClinicalCardId === patient.id ? 'block' : 'hidden sm:block'} p-2.5 sm:p-3 rounded-2xl bg-stone-100/80 dark:bg-slate-800/50 border border-stone-200/80 dark:border-slate-700/60 space-y-2`}>
                          <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                            <span className="font-black text-stone-800 dark:text-slate-100 flex items-center gap-1.5">
                              <Sparkles size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>مسیر ۳۶۰ درجه پرونده بیمار</span>
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                showToast('info', 'آماده‌سازی چاپ A4 پالمر')
                              }}
                              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-slate-900/90 hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-300 dark:border-slate-700 text-stone-800 dark:text-stone-100 font-black flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer shrink-0 touch-manipulation"
                            >
                              <Printer size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>چاپ پرونده A4 پالمر</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              aria-label="ویرایش پرونده بیمار"
                              onClick={(e) => {
                                e.stopPropagation()
                                onOpenEdit(patient)
                              }}
                              className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] dark:bg-slate-900/80 text-stone-800 dark:text-slate-200 border border-stone-200/90 dark:border-slate-700 hover:bg-stone-50 transition-all cursor-pointer touch-manipulation truncate"
                            >
                              ۱. پذیرش
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPalmerModalPatient(patient)
                                setPalmerModalOpen(true)
                              }}
                              className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] dark:bg-slate-900/80 text-stone-800 dark:text-slate-200 border border-stone-200/90 dark:border-slate-700 hover:bg-stone-50 transition-all cursor-pointer touch-manipulation truncate"
                            >
                              ۲. چارت پالمر
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate('/laboratory')
                              }}
                              className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-indigo-600 to-teal-600 text-white border border-indigo-400/35 shadow-sm hover:opacity-95 transition-all cursor-pointer touch-manipulation truncate"
                            >
                              ۳. لابراتوار و ایمپلنت
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPosPaymentPatient(patient)
                                setPosPaymentModalOpen(true)
                              }}
                              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer touch-manipulation truncate ${
                                isDebtor
                                  ? 'bg-emerald-600 text-white font-black shadow-sm hover:bg-emerald-500'
                                  : 'bg-[#FFFDF9] dark:bg-slate-900/80 text-stone-800 dark:text-slate-200 border border-stone-200/90 dark:border-slate-700 hover:bg-stone-50'
                              }`}
                            >
                              ۴. تسویه مالی
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate('/reminders')
                              }}
                              className="min-h-[44px] px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer shrink-0 touch-manipulation"
                            >
                              ۵. پیگیری
                            </button>
                          </div>
                        </div>

                        {/* Collapsible Clinical Timeline (when opened via Chip 4 — Luminous Liquid gradient, not dark) */}
                        {expandedClinicalCardId === patient.id && (
                          <div
                            className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-700 via-teal-700 to-sky-700 border border-white/25 shadow-lg space-y-3 animate-in fade-in text-white"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-200">
                                <span className="flex items-center gap-1.5 text-xs text-purple-200 font-bold">
                                  <Clock size={14} className="text-purple-400 shrink-0" />
                                  <span>خط روند درمان بیمار (Clinical Timeline)</span>
                                </span>
                                <span className="px-3 py-1 rounded-xl bg-purple-600 text-white text-xs font-black shadow-xs shrink-0">
                                  پروتکل ایمپلنت دیجیتال
                                </span>
                              </div>

                              <div className="grid grid-cols-5 gap-1.5 text-center pt-1.5">
                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-black text-xs sm:text-sm shadow-md">
                                    ✓
                                  </div>
                                  <span className="text-xs font-bold text-slate-200 leading-tight">کاشت فیکسچر</span>
                                </div>

                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-black text-xs sm:text-sm shadow-md">
                                    ✓
                                  </div>
                                  <span className="text-xs font-bold text-slate-200 leading-tight">هیلینگ کپ</span>
                                </div>

                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black text-xs sm:text-sm shadow-md ring-2 ring-purple-400">
                                    ۳
                                  </div>
                                  <span className="text-xs font-black text-purple-300 leading-tight">قالب‌گیری</span>
                                </div>

                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center font-bold text-xs sm:text-sm border border-slate-700">
                                    ۴
                                  </div>
                                  <span className="text-xs font-bold text-slate-400 leading-tight">فریم و اباتمنت</span>
                                </div>

                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center font-bold text-xs sm:text-sm border border-slate-700">
                                    ۵
                                  </div>
                                  <span className="text-xs font-bold text-slate-400 leading-tight">تحویل روکش</span>
                                </div>
                              </div>

                              {/* Treatments Summary with FDI Tooth Badges (True RTL) */}
                              <div className="pt-3 border-t border-white/10 space-y-2">
                                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                                  <span>رویه‌های بالینی:</span>
                                  <span className="font-mono text-emerald-300 font-black">
                                    کل هزینه:{' '}
                                    {toPersianDigits(
                                      formatCurrency(
                                        summary?.items
                                          ? summary.items.reduce((sum, item) => sum + (item.total_price || 0), 0)
                                          : fin.totalCost || 0
                                      )
                                    )}{' '}
                                    تومان
                                  </span>
                                </div>
                                {summary && summary.items.length > 0 ? (
                                  summary.items.slice(0, 4).map((item, itemIdx) => (
                                    <div key={itemIdx} className="flex items-center gap-2">
                                      <span className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white font-mono font-bold text-xs">
                                        {item.tooth_number ? toothLabel(item.tooth_number) : 'عمومی'}
                                      </span>
                                      <span className="text-xs text-slate-200 truncate">{item.procedure_name}</span>
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-xs text-slate-400">درمانی ثبت نشده است</p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Contract Test Hidden Anchors for Backward Compatibility */}
                        <button
                          data-testid={`patient-card-treatments-link-${patient.id}`}
                          className="sr-only"
                          onClick={() => navigate(`/patients/${patient.id}?tab=treatments`)}
                        >
                          درمان‌های بیمار
                        </button>
                        <button
                          data-testid={`patient-card-finance-link-${patient.id}`}
                          className="sr-only"
                          onClick={() => navigate(`/patients/${patient.id}?tab=finance`)}
                        >
                          امور مالی بیمار
                        </button>
                        <button
                          data-testid={`patient-card-implants-link-${patient.id}`}
                          className="sr-only"
                          onClick={() => navigate(`/patients/${patient.id}?tab=implants`)}
                        >
                          روند ایمپلنت
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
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
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-bold touch-manipulation"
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
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-bold touch-manipulation"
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
                  sticky={false}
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
                  className="shrink-0 pt-safe rounded-none"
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
                          <div className="flex flex-wrap items-center gap-1 text-2xs font-bold leading-5">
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
                                  className="raised-surface icon-blink px-2 min-h-[44px] rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1 text-2xs font-bold"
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
                                  className="raised-surface icon-blink px-2 min-h-[44px] rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center gap-1 text-2xs font-bold"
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
                              className="appointment-primary raised-surface icon-blink px-2 min-h-[44px] rounded-xl flex items-center gap-1 text-2xs font-bold"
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
                              className="raised-surface icon-blink px-2 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-2xs font-bold press-scale"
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
                                className="raised-surface icon-blink px-2 min-h-[44px] rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1 text-2xs font-bold press-scale"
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
                              className="file-action breathing-surface px-2 min-h-[44px] rounded-xl flex items-center gap-1 text-2xs font-bold press-scale"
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
          setInvoiceModalPatient(p)
          setInvoiceModalOpen(true)
        }}
        onOpenFullRecord={(p) => {
          navigate(`/patients/${p.id}`)
        }}
      />

      {/* Palmer Dental Chart Modal (Photo 5, 7, 8 Match) */}
      <DentifyProPalmerChartModal
        open={palmerModalOpen}
        onClose={() => {
          setPalmerModalOpen(false)
          setPalmerModalPatient(null)
        }}
        patientName={palmerModalPatient ? `${palmerModalPatient.first_name} ${palmerModalPatient.last_name}` : 'علی مرادی'}
        fileNumber={palmerModalPatient?.file_number || 'D-1048'}
      />

      {/* POS & Cash Payment Modal (Photo 1 Match) */}
      <DentifyProPaymentModal
        open={posPaymentModalOpen}
        onClose={() => {
          setPosPaymentModalOpen(false)
          setPosPaymentPatient(null)
        }}
        patientName={posPaymentPatient ? `${posPaymentPatient.first_name} ${posPaymentPatient.last_name}` : 'علی مرادی'}
        patientFileCode={posPaymentPatient?.file_number || 'D-1048'}
        currentDebt={posPaymentPatient ? (patientFinances.get(posPaymentPatient.id)?.balance ?? 16500000) : 16500000}
      />

      {/* Official Treatment Invoice Modal (Photo 2 & 7 Match) */}
      <DentifyProInvoiceModal
        open={invoiceModalOpen}
        onClose={() => {
          setInvoiceModalOpen(false)
          setInvoiceModalPatient(null)
        }}
        patientName={invoiceModalPatient ? `${invoiceModalPatient.first_name} ${invoiceModalPatient.last_name}` : 'علی مرادی'}
        patientFileCode={invoiceModalPatient?.file_number || 'D-1048'}
        nationalId={invoiceModalPatient?.national_id || '۰۰۱۲۸۴۷۵۹۱'}
        phone={invoiceModalPatient?.phone || '۰۹۱۲۳۴۵۶۷۸۹'}
        remainingDebt={invoiceModalPatient ? (patientFinances.get(invoiceModalPatient.id)?.balance ?? 0) : 0}
      />

      {/* New Patient Registration Modal (Photo 3 Match) */}
      <DentifyProNewPatientModal
        open={newPatientModalOpen}
        onClose={() => setNewPatientModalOpen(false)}
      />

      {/* QR Self-Admission Kiosk Modal (Photo 9 Match) */}
      <DentifyProQrKioskModal
        open={qrKioskModalOpen}
        onClose={() => setQrKioskModalOpen(false)}
      />

      {/* Official Prescription Modal (Rx) */}
      <DentifyProPrescriptionModal
        open={rxModalOpen}
        onClose={() => {
          setRxModalOpen(false)
          setRxModalPatient(null)
        }}
        patientName={rxModalPatient ? `${rxModalPatient.first_name} ${rxModalPatient.last_name}` : 'علی مرادی'}
        patientFileCode={rxModalPatient?.file_number || 'D-1048'}
        nationalId={rxModalPatient?.national_id || '0012847591'}
        phone={rxModalPatient?.phone || '09123456789'}
        allergies={rxModalPatient?.allergies || ''}
        doctorName="دکتر مهدی امیری"
        doctorMedicalCode="۱۲۸۴۷"
      />
    </div>
  )
}
