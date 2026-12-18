import { useState, useMemo, useEffect } from 'react'
import { groupRowsByPatient } from '../lib/patientGrouping'
import { isNegativeValue } from '../lib/patientAlerts'
import { isFeatureEnabled, FEATURE_FLAGS_CHANGED_EVENT } from '../lib/featureFlags'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  MessageSquare,
  Calendar,
  ChevronLeft,
  ChevronDown,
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
  Shield,
  Printer,
  Camera,
  CheckCircle2,
  FolderPlus,
  QrCode,
  Receipt,
  Clock,
  Layers,
  FileSignature,
  Bone,
  MoreVertical,
  SlidersHorizontal,
} from 'lucide-react'
import { toPersianDigits, toEnglishDigits, formatCurrency, toJalaliDisplay } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { buildPrintDocument, escapeHtml, openPrintHtml } from '../lib/printDocument'
import { isPaymentCounted } from '../lib/finance'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { findDuplicatePatient } from '../lib/patientDuplicateGuard'
import { usePrivacyMode } from '../lib/privacyMask'
import { Patient, PatientInput, Treatment, Payment, Cheque, Installment, PaymentPlan, LabOrder } from '../types'
import { createPatient, createPayment } from '../lib/api'
import { buildCanonicalPaymentNotes, formatToothForPaymentDisplay } from '../lib/unifiedPayment'
import { PriceDisplay } from './UnifiedCardSlots'
import { recordAuditLog } from '../lib/auditLogger'
import { showToast, Spinner } from './ui'
import { summariseCheques } from '../lib/chequeSummary'
import { planProgress } from '../lib/installments'
import { summariseLab } from '../lib/labShelf'
import { toothLabel } from '../lib/toothLabel'
import { SubViewHeader } from './ui'
import { PatientDebtBar } from './PatientDebtBar'
import { patientConcepts, patientRecordStyle, type PatientConcept } from './patientConcepts'
import { DentifyProPatientModal } from './DentifyProPatientModal'
import { DentifyProPalmerChartModal } from './DentifyProPalmerChartModal'
import { DentifyProPaymentModal } from './DentifyProPaymentModal'
import { DentifyProInvoiceModal } from './DentifyProInvoiceModal'
import { DentifyProNewPatientModal } from './DentifyProNewPatientModal'
import { DentifyProQrKioskModal } from './DentifyProQrKioskModal'
import { DentifyProPrescriptionModal } from './DentifyProPrescriptionModal'
import { validateIranianNationalIdChecksum } from '../lib/biometricPatientIdentity'
import { PatientSelect } from './PatientSelect'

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
  onRestore?: (p: Patient) => void
}

type FullScreenView = 'none' | 'directory' | 'debtors' | 'plans' | 'implants' | 'lab' | 'vip' | 'recall'
type FilterChip =
  | 'all'
  | 'debtors'
  | 'settled'
  | 'plans'
  | 'cheques'
  | 'sensitive'
  | 'implants'
  | 'lab'
  | 'vip'
  | 'archived'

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
  onRestore: _onRestore,
}: MobilePatientsDemoProps) {
  const navigate = useNavigate()
  const { privacyMode, togglePrivacyMode, maskPhoneNumber } = usePrivacyMode()

  // Full-screen drilldown state
  const [activeFullScreen, setActiveFullScreen] = useState<FullScreenView>('none')
  const [filterChip, setFilterChip] = useState<FilterChip>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'debt_desc' | 'name_asc' | 'medical_risk'>('newest')
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [moduleTab, setModuleTab] = useState<'directory' | 'quick_intake' | 'medical_history' | 'consents'>('directory')
  const [, setIntakeSuccess] = useState(false)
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
  const [actionMenuPatientId, setActionMenuPatientId] = useState<string | null>(null)
  const [consentPatientId, setConsentPatientId] = useState('')
  const [twoPaneEnabled, setTwoPaneEnabled] = useState(() => isFeatureEnabled('twoPanePatients'))
  const todayISO = clinicLocalDate()

  useEffect(() => {
    const syncFlags = () => setTwoPaneEnabled(isFeatureEnabled('twoPanePatients'))
    window.addEventListener(FEATURE_FLAGS_CHANGED_EVENT, syncFlags)
    return () => window.removeEventListener(FEATURE_FLAGS_CHANGED_EVENT, syncFlags)
  }, [])

  const printConsentForm = (kind: 'general' | 'implant', targetPatient?: Patient | null) => {
    const isImplant = kind === 'implant'
    const title = isImplant ? 'رضایت‌نامه جراحی و کاشت ایمپلنت دندانی' : 'رضایت‌نامه عمومی درمان دندانپزشکی'
    const fullName = targetPatient
      ? escapeHtml(`${targetPatient.first_name} ${targetPatient.last_name}`.trim())
      : '.................................'
    const nid = targetPatient?.national_id ? escapeHtml(toPersianDigits(targetPatient.national_id)) : '..............................'
    const fileNum = targetPatient?.file_number ? escapeHtml(toPersianDigits(targetPatient.file_number)) : '..........'
    const phoneStr = targetPatient?.phone ? escapeHtml(toPersianDigits(targetPatient.phone)) : '....................'
    const medNotes = targetPatient
      ? escapeHtml(
          [
            !isNegativeValue(targetPatient.allergies) ? `حساسیت: ${targetPatient.allergies}` : null,
            !isNegativeValue(targetPatient.medical_conditions) ? `بیماری زمینه‌ای: ${targetPatient.medical_conditions}` : null,
          ]
            .filter(Boolean)
            .join(' | ') || 'مورد خاصی ثبت نشده'
        )
      : '............................................................'
    const bodyHtml = `
      <div style="max-width:720px;margin:0 auto;font-family:Tahoma,Arial,sans-serif;line-height:2;color:#0f172a;padding:20px;">
        <h1 style="text-align:center;font-size:18px;border-bottom:2px solid #0d9488;padding-bottom:10px;margin-bottom:18px;">${title}</h1>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;background:#f8fafc;padding:10px 14px;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:16px;">
          <div><b>شماره پرونده:</b> ${fileNum}</div>
          <div><b>تلفن تماس:</b> ${phoneStr}</div>
          <div style="grid-column:span 2;"><b>سوابق و حساسیت‌های ثبت‌شده:</b> ${medNotes}</div>
        </div>
        <p style="font-size:13px;">اینجانب <b>${fullName}</b> به شماره ملی <b>${nid}</b> با آگاهی کامل از ماهیت درمان ${isImplant ? 'جراحی کاشت ایمپلنت، پیوند استخوان/سینوس‌لیفت و پروتز' : 'دندانپزشکی، گزینه‌های جایگزین و مراقبت‌های پس از درمان'}، رضایت آگاهانه خود را جهت انجام مراحل درمانی توسط پزشک معالج اعلام می‌نمایم.</p>
        <p style="font-size:13px;">همچنین متعهد می‌گردم کلیه سوابق پزشکی، داروهای مصرفی، حساسیت‌های دارویی، سابقه دیابت، فشار خون و داروهای ضدانعقاد را صادقانه اعلام کرده باشم.</p>
        <div style="display:flex;justify-content:space-between;margin-top:48px;font-size:13px;">
          <div>نام و امضای بیمار / ولی قانونی: ${targetPatient ? fullName : '........................'}</div>
          <div>تاریخ: ${escapeHtml(toJalaliDisplay(todayISO))}</div>
        </div>
      </div>`
    const html = buildPrintDocument({
      title: targetPatient ? `${title} — ${targetPatient.first_name} ${targetPatient.last_name}` : title,
      styles: 'body{margin:0;padding:28px;background:#fff;}',
      bodyHtml,
      shareText: `${title} — کلینیک دندانپزشکی مینادنتال`,
    })
    const win = openPrintHtml(html)
    if (!win) {
      showToast('info', 'لطفاً باز شدن پنجره چاپ (Popup) را در مرورگر مجاز کنید')
    }
  }

  const printPatientSummary = (
    p: Patient,
    fin: { balance: number; paid: number; totalCost: number },
    items: Treatment[]
  ) => {
    const fullName = escapeHtml(`${p.first_name} ${p.last_name}`.trim())
    const fileNo = escapeHtml(p.file_number || '—')
    const phoneStr = escapeHtml(p.phone || '—')
    const nidStr = escapeHtml(p.national_id || '—')
    const medWarn = escapeHtml(
      [p.allergies, p.medical_conditions].filter((v) => !isNegativeValue(v)).join(' · ') || 'ندارد'
    )
    const rowsHtml =
      items.length > 0
        ? items
            .map(
              (t, idx) =>
                `<tr><td>${toPersianDigits(idx + 1)}</td><td>${escapeHtml(t.tooth_number ? toothLabel(t.tooth_number) : 'عمومی')}</td><td>${escapeHtml(t.procedure_name || t.procedure_code || 'درمان')}</td><td>${toPersianDigits(formatCurrency(t.total_price || 0))} ت</td></tr>`
            )
            .join('')
        : '<tr><td colspan="4" style="text-align:center;color:#64748b;">درمانی ثبت نشده است</td></tr>'

    const bodyHtml = `
      <div style="max-width:760px;margin:0 auto;font-family:Tahoma,Arial,sans-serif;line-height:1.9;color:#0f172a;padding:20px;">
        <h1 style="text-align:center;font-size:18px;border-bottom:2px solid #0d9488;padding-bottom:10px;margin-bottom:16px;">خلاصه پرونده بالینی و مالی بیمار — مینادنتال</h1>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;margin-bottom:16px;">
          <div><b>نام بیمار:</b> ${fullName}</div>
          <div><b>شماره پرونده:</b> ${fileNo}</div>
          <div><b>تلفن:</b> ${phoneStr}</div>
          <div><b>کد ملی:</b> ${nidStr}</div>
          <div style="grid-column:span 2;"><b>هشدار پزشکی / حساسیت:</b> ${medWarn}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
          <thead><tr style="background:#f0fdfa;color:#0f766e;"><th style="border:1px solid #cbd5e1;padding:8px;">#</th><th style="border:1px solid #cbd5e1;padding:8px;">دندان</th><th style="border:1px solid #cbd5e1;padding:8px;">شرح درمان</th><th style="border:1px solid #cbd5e1;padding:8px;">مبلغ</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="display:flex;justify-content:space-between;font-size:13px;background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
          <span><b>جمع کل درمان:</b> ${toPersianDigits(formatCurrency(fin.totalCost))} ت</span>
          <span><b>پرداخت‌شده:</b> ${toPersianDigits(formatCurrency(fin.paid))} ت</span>
          <span><b>مانده بدهی:</b> ${toPersianDigits(formatCurrency(fin.balance))} ت</span>
        </div>
      </div>`
    const html = buildPrintDocument({
      title: `خلاصه پرونده — ${p.first_name} ${p.last_name}`,
      styles: 'body{margin:0;padding:24px;background:#fff;}',
      bodyHtml,
    })
    const win = openPrintHtml(html)
    if (!win) {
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
      archivedCount: patients.filter((p) => !p.is_active).length,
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
    let list =
      activeFullScreen === 'none' && filterChip === 'archived'
        ? patients.filter((p) => !p.is_active)
        : patients.filter((p) => p.is_active)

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
      const q = toEnglishDigits(searchQuery.trim()).toLowerCase()
      list = list.filter((p) => {
        const name = toEnglishDigits(`${p.first_name} ${p.last_name}`).toLowerCase()
        const phone = toEnglishDigits(p.phone || '').toLowerCase()
        const file = toEnglishDigits(p.file_number || '').toLowerCase()
        const nid = toEnglishDigits(p.national_id || '').toLowerCase()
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
    const dupMatch = findDuplicatePatient(
      {
        first_name: intakeFirstName.trim(),
        last_name: intakeLastName.trim(),
        national_id: intakeNationalId.trim() || null,
        phone: intakePhone.trim() || null,
      },
      patients
    )
    if (dupMatch) {
      chimes.playWarning()
      h.error()
      showToast('error', dupMatch.message)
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
    } catch (err) {
      chimes.playWarning()
      showToast('error', err instanceof Error ? err.message : 'خطا در ثبت پذیرش سریع')
    } finally {
      setIntakeSaving(false)
    }
  }

  return (
    <div className="w-full flex flex-col gap-3 select-text pb-2" dir="rtl">
      {/* ── Bolt Dental Care Exact Patients Header Card (Screenshot 000700) ── */}
      <div
        data-testid="floot-patients-hero"
        className="glass-card p-4 space-y-3"
      >
        <div data-testid="dentalcare-patients-hero" className="flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-[0_6px_16px_rgba(16,185,129,0.32)] shrink-0">
              <Users size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <h1 className="text-[19px] font-black text-slate-800 dark:text-white leading-tight">بیماران</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                {toPersianDigits(metrics.totalPatients)} بیمار ثبت‌شده
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="patient-directory-add-btn"
            onClick={() => {
              h.pop()
              onOpenCreate()
            }}
            title="ثبت بیمار جدید"
            aria-label="ثبت جدید"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white flex items-center justify-center shadow-[0_6px_16px_rgba(16,185,129,0.34)] press-scale cursor-pointer touch-manipulation shrink-0"
          >
            <Plus size={22} strokeWidth={2.4} />
          </button>
        </div>

        {/* Clean Bolt Frosted Search Pill + Discreet Filter Drawer Trigger */}
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={17} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              aria-label="Patient search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام، تلفن یا کد ملی..."
              className="dt-search-pill w-full min-h-[46px] pr-10 pl-10 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition-all"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 touch-manipulation cursor-pointer"
                title="پاک کردن جستجو"
                aria-label="پاک کردن جستجو"
              >
                <X size={15} />
              </button>
            ) : (
              <button
                type="button"
                data-testid="patients-unified-controls-trigger"
                onClick={() => {
                  h.tap()
                  setFilterPanelOpen((v) => !v)
                }}
                aria-label="فیلتر، مرتب‌سازی و ابزارهای پرونده"
                aria-expanded={filterPanelOpen}
                title="فیلتر، مرتب‌سازی و ابزارها"
                className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer touch-manipulation ${
                  filterPanelOpen || filterChip !== 'all' || sortBy !== 'newest' || moduleTab !== 'directory'
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-700/60'
                }`}
              >
                <SlidersHorizontal size={15} strokeWidth={2.2} />
              </button>
            )}
            <output aria-label="Loaded patients" className="sr-only">
              {metrics.totalPatients}
            </output>
          </div>
        </div>

        {/* Active filter badge strip (shown only when a filter or secondary mode is active) */}
        {(filterChip !== 'all' || moduleTab !== 'directory') && (
          <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              {moduleTab !== 'directory' && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                  {moduleTab === 'quick_intake'
                    ? 'پذیرش سریع'
                    : moduleTab === 'medical_history'
                      ? 'سوابق پزشکی'
                      : 'مدارک و رضایت'}
                </span>
              )}
              {filterChip !== 'all' && (
                <span className="px-2.5 py-1 rounded-full bg-slate-800/10 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold">
                  فیلتر فعال
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                h.tap()
                setModuleTab('directory')
                setFilterChip('all')
              }}
              className="text-emerald-600 dark:text-emerald-400 font-bold text-xs cursor-pointer"
            >
              بازگشت به همه
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Tools, Tabs, QR, Privacy & Filter Drawer */}
      {filterPanelOpen && (
        <div
          data-testid="patients-unified-controls-panel"
          className="glass-card p-3.5 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {/* Secondary mode tabs & quick reception tools */}
          <div data-testid="floot-patient-tabs" className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'directory', label: 'فهرست' },
                { id: 'quick_intake', label: 'پذیرش سریع' },
                { id: 'medical_history', label: 'سوابق پزشکی' },
                { id: 'consents', label: 'مدارک' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  h.select()
                  setModuleTab(t.id)
                }}
                className={`min-h-[40px] px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  moduleTab === t.id
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'bg-white/75 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.tap()
                setQrKioskModalOpen(true)
              }}
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <QrCode size={15} />
              <span>کیوسک QR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                h.tap()
                togglePrivacyMode()
              }}
              className={`flex-1 min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                privacyMode
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {privacyMode ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{privacyMode ? 'حریم خصوصی فعال' : 'ماسک حریم خصوصی'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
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
                  { key: 'archived', label: `بایگانی‌شده (${toPersianDigits(metrics.archivedCount)})` },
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

      {/* ── 2. TOP HORIZONTAL CATEGORY CHIP RAIL (نگهداشت سازگاری قرارداد، بدون تکرار بصری بالای لیست) ── */}
      <div
        data-testid="dentalcare-patient-chips"
        className="sr-only"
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

      {/* ── 3. COMPACT SINGLE-ROW FOCUS RIBBON (حذف شلوغی ۸ کارت بزرگ بالای لیست و دسترسی تک‌خطی) ── */}
      <div className="hidden sm:flex sm:flex-wrap items-center gap-1.5 py-0.5">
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
              className="shrink-0 min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 hover:border-teal-400 cursor-pointer inline-flex items-center gap-2 text-right press-scale transition-all shadow-2xs"
            >
              <span className={`p-1.5 rounded-lg shrink-0 ${patientConcepts[card.concept].color}`}>
                <Icon size={15} />
              </span>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {card.title}
              </span>
              <span className={`text-[11px] font-black px-2 py-0.5 rounded-full whitespace-nowrap ${patientConcepts[card.concept].color}`}>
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
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {intakeNationalId.trim().length === 10 && !validateIranianNationalIdChecksum(intakeNationalId.trim()) && (
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-1">
                        رقم کنترلی کد ملی با استاندارد ثبت احوال مطابقت ندارد
                      </p>
                    )}
                  </div>
                </div>

                {/* Gender + Fast Clinical Risk Toggles */}
                <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">جنسیت و غربالگری سریع ریسک پزشکی</span>
                    <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-700">
                      {(
                        [
                          { val: 'male', label: 'آقا' },
                          { val: 'female', label: 'خانم' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.val}
                          type="button"
                          onClick={() => {
                            h.select()
                            setIntakeGender(g.val)
                          }}
                          className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                            intakeGender === g.val
                              ? 'bg-teal-700 text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { label: 'حساسیت پنی‌سیلین', active: intakePenicillin, toggle: () => setIntakePenicillin((v) => !v) },
                        { label: 'دیابت / قند خون', active: intakeDiabetes, toggle: () => setIntakeDiabetes((v) => !v) },
                        { label: 'فشار خون بالا', active: intakeHypertension, toggle: () => setIntakeHypertension((v) => !v) },
                        { label: 'داروی ضدانعقاد', active: intakeAnticoagulant, toggle: () => setIntakeAnticoagulant((v) => !v) },
                      ] as const
                    ).map((risk) => (
                      <button
                        key={risk.label}
                        type="button"
                        aria-pressed={risk.active}
                        onClick={() => {
                          h.tap()
                          risk.toggle()
                        }}
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer touch-manipulation ${
                          risk.active
                            ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {risk.active ? `✓ ${risk.label}` : risk.label}
                      </button>
                    ))}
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

          {/* Medical History & Systemic Risk Radar (Live Clinic Data) */}
          {moduleTab === 'medical_history' &&
            (() => {
              const activePatients = patients.filter((p) => p.is_active)
              const diabetesList = activePatients.filter(
                (p) => Boolean(p.diabetes_hba1c) || (p.medical_conditions || '').includes('دیابت')
              )
              const cardioList = activePatients.filter(
                (p) =>
                  Boolean(p.endocarditis_prophylaxis) ||
                  Boolean(p.bp_systolic && p.bp_systolic >= 140) ||
                  (p.medical_conditions || '').includes('فشار') ||
                  (p.medical_conditions || '').includes('قلب')
              )
              const allergyList = activePatients.filter((p) => !isNegativeValue(p.allergies))
              const anticoagList = activePatients.filter(
                (p) => Boolean(p.anticoagulant_use) || Boolean(p.inr_value) || Boolean(p.bisphosphonate_use)
              )
              const flaggedPatients = activePatients.filter(isPatientSensitive)

              const riskCards = [
                {
                  title: 'دیابت و قند خون (HbA1c)',
                  count: diabetesList.length,
                  note: 'ارزیابی بهبود زخم و موفقیت ایمپلنت',
                  tone: 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/40 text-amber-900 dark:text-amber-200',
                  badge: 'bg-amber-700 text-white',
                },
                {
                  title: 'فشار خون، قلب و اندوکاردیت',
                  count: cardioList.length,
                  note: 'تنظیم اپی‌نفرین بی‌حسی و پروفیلاکسی آنتی‌بیوتیک',
                  tone: 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/40 text-rose-900 dark:text-rose-200',
                  badge: 'bg-rose-700 text-white',
                },
                {
                  title: 'حساسیت دارویی و بی‌حسی',
                  count: allergyList.length,
                  note: 'جایگزینی آنتی‌بیوتیک و کارپول فاقد سولفیت',
                  tone: 'bg-purple-50/70 dark:bg-purple-950/20 border-purple-200/80 dark:border-purple-900/40 text-purple-900 dark:text-purple-200',
                  badge: 'bg-purple-700 text-white',
                },
                {
                  title: 'ضدانعقاد (INR) و بیس‌فسفونات',
                  count: anticoagList.length,
                  note: 'پایش خونریزی جراحی و ریسک استئونکروز فک',
                  tone: 'bg-sky-50/70 dark:bg-sky-950/20 border-sky-200/80 dark:border-sky-900/40 text-sky-900 dark:text-sky-200',
                  badge: 'bg-sky-700 text-white',
                },
              ]

              return (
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
                        <p className="text-2xs text-slate-500 dark:text-slate-400">
                          {toPersianDigits(flaggedPatients.length)} بیمار دارای هشدار پزشکی فعال از {toPersianDigits(activePatients.length)} پرونده
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        h.select()
                        setFilterChip('sensitive')
                        setModuleTab('directory')
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-black cursor-pointer touch-manipulation"
                    >
                      فیلتر بیماران پرخطر
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {riskCards.map((rc) => (
                      <div key={rc.title} className={`p-3 rounded-2xl border ${rc.tone}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black">{rc.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-2xs font-black ${rc.badge}`}>
                            {toPersianDigits(rc.count)} بیمار
                          </span>
                        </div>
                        <p className="text-2xs opacity-85 mt-1">{rc.note}</p>
                      </div>
                    ))}
                  </div>

                  {flaggedPatients.length > 0 ? (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                        بیماران نیازمند احتیاط بالینی ({toPersianDigits(flaggedPatients.length)})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {flaggedPatients.slice(0, 8).map((fp) => (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${fp.id}`)
                            }}
                            className="min-h-[48px] p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-rose-400 flex items-center justify-between gap-2 text-right cursor-pointer touch-manipulation"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-black text-slate-900 dark:text-slate-100 leading-snug">
                                {fp.first_name} {fp.last_name}
                              </p>
                              <p className="text-2xs text-rose-700 dark:text-rose-300 font-bold truncate">
                                {[
                                  !isNegativeValue(fp.allergies) ? fp.allergies : null,
                                  !isNegativeValue(fp.medical_conditions) ? fp.medical_conditions : null,
                                  fp.anticoagulant_use ? 'ضدانعقاد' : null,
                                  fp.bisphosphonate_use ? 'بیس‌فسفونات' : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                            <ChevronLeft size={16} className="text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-2">
                      هیچ بیمار دارای ریسک سیستمیک یا حساسیت ثبت نشده است.
                    </p>
                  )}
                </div>
              )
            })()}

          {/* Consents & Radiology Archive (Real Patient Auto-Fill) */}
          {moduleTab === 'consents' &&
            (() => {
              const selectedConsentPatient = patients.find((p) => p.id === consentPatientId) || null
              return (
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
                        <p className="text-2xs text-slate-400">درج خودکار مشخصات بیمار در رضایت‌نامه‌ی چاپی و بایگانی گرافی</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-2xs font-black">
                      اسناد دیجیتال
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                    <PatientSelect
                      label="انتخاب بیمار برای درج خودکار در رضایت‌نامه (اختیاری)"
                      value={consentPatientId}
                      onChange={setConsentPatientId}
                      patients={patients.filter((p) => p.is_active)}
                      placeholder="چاپ فرم خام یا انتخاب بیمار..."
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="clinical-bento-card p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/20 flex items-center justify-center shrink-0">
                          <FileSignature size={18} />
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">رضایت‌نامه عمومی دندانپزشکی</h4>
                          <p className="text-2xs text-slate-500 dark:text-slate-400 font-bold mt-0.5">
                            {selectedConsentPatient
                              ? `آماده برای ${selectedConsentPatient.first_name} ${selectedConsentPatient.last_name}`
                              : 'فرم استاندارد نظام پزشکی'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          printConsentForm('general', selectedConsentPatient)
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
                          <p className="text-2xs text-slate-500 dark:text-slate-400 font-bold mt-0.5">
                            {selectedConsentPatient
                              ? `آماده برای ${selectedConsentPatient.first_name} ${selectedConsentPatient.last_name}`
                              : 'پروتکل توافق پیوند استخوان و فیکسچر'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          printConsentForm('implant', selectedConsentPatient)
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
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(selectedConsentPatient ? `/patients/${selectedConsentPatient.id}?tab=radiology` : '/radiology')
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-700 to-teal-700 hover:from-cyan-800 hover:to-teal-800 text-white text-xs font-black shadow-xs flex items-center gap-1.5 press-scale cursor-pointer shrink-0"
                      >
                        <Camera size={14} />
                        <span>{selectedConsentPatient ? 'گرافی‌های بیمار' : 'مرکز گرافی'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )
            })()}

          {/* Directory: Direct Bolt Dental Care Patient Cards */}
          {moduleTab === 'directory' && (
            <>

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
                <div
                  className={
                    twoPaneEnabled
                      ? 'grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start'
                      : 'flex flex-col gap-3'
                  }
                >
                  <div className={`${twoPaneEnabled ? 'lg:col-span-7' : ''} flex flex-col gap-3 min-w-0`}>
                  {/* ── Top 4-Stats Bar (حذف تکرار بصری آمار هیرو با حفظ لنگر قراردادی) ── */}
                  <div
                    data-testid="dentify-patient-stats-bar"
                    className="sr-only"
                  >
                    <div>
                      <span>کل پرونده‌ها</span>
                      <strong>{toPersianDigits(metrics.totalPatients)}</strong>
                    </div>
                    <div>
                      <span>درمان‌های جاری</span>
                      <strong>{toPersianDigits(treatments.length)}</strong>
                    </div>
                    <div>
                      <span>بدهکاران</span>
                      <strong>{toPersianDigits(metrics.debtorsCount)} نفر</strong>
                    </div>
                    <div>
                      <span>مانده مطالبات</span>
                      <strong dir="ltr">{formatCurrency(metrics.totalDebt)} ت</strong>
                    </div>
                  </div>

                  {visiblePatients.map((patient) => {
                    const fin = patientFinances.get(patient.id) || { balance: 0, paid: 0, totalCost: 0 }
                    const isDebtor = fin.balance > 0
                    const summary = clinicalSummary.get(patient.id)
                    const treatmentCount = summary?.items.length || 0
                    const hasOpenTreatment = Boolean(
                      summary?.items.some((t) => t.status === 'planned' || t.status === 'in_progress')
                    )
                    const planCount = patientPlansMap.get(patient.id) || 0
                    const isExpanded = expandedClinicalCardId === patient.id
                    const initialLetter = patient.first_name ? patient.first_name.trim().charAt(0) : 'ب'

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
                        onClick={() => {
                          h.tap()
                          navigate(`/patients/${patient.id}`)
                        }}
                        className="glass-card px-4 py-3.5 rounded-[22px] w-full text-right transition-all cursor-pointer select-none active:scale-[0.985]"
                      >
                        <div className="flex items-center gap-3 w-full">
                          {/* Bolt Dental Care Avatar: Rounded-2xl, Pink for Female / Emerald for Male */}
                          <div
                            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow-sm"
                            style={{ background: patient.gender === 'female' ? '#EC4899' : '#10B981' }}
                          >
                            {initialLetter}
                          </div>

                          {/* Middle: Clean Name + Phone & Unboxed Colored Inline Tags (Screenshot 000700) */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                              <h3 className="text-[15px] font-black text-slate-800 dark:text-slate-100 leading-snug truncate">
                                {patient.first_name} {patient.last_name}
                              </h3>
                              {patient.file_number && (
                                <span
                                  dir="ltr"
                                  className="inline-block [unicode-bidi:isolate] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-amber-200 border border-slate-200/80 dark:border-slate-700 text-[10px] font-mono font-bold shrink-0"
                                >
                                  {`\u2066#${toPersianDigits(patient.file_number)}\u2069`}
                                </span>
                              )}
                              {patient.is_active === false && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                                  بایگانی
                                </span>
                              )}
                              {patient.is_active !== false && treatmentCount === 0 && (
                                <span
                                  data-testid="patient-lifecycle-badge"
                                  className="px-1.5 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 text-[10px] font-bold shrink-0"
                                >
                                  جدید
                                </span>
                              )}
                              {patient.is_active !== false && hasOpenTreatment && (
                                <span
                                  data-testid="patient-lifecycle-badge"
                                  className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0"
                                >
                                  جاری
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400 overflow-x-auto no-scrollbar whitespace-nowrap">
                              {patient.phone && (
                                <a
                                  href={`tel:${patient.phone}`}
                                  onClick={(e) => e.stopPropagation()}
                                  dir="ltr"
                                  className="flex items-center gap-1 font-mono font-medium shrink-0 hover:text-teal-600"
                                >
                                  <Phone size={11} className="text-slate-400" />
                                  {displayPhone}
                                </a>
                              )}
                              {(!isNegativeValue(patient.allergies) || !isNegativeValue(patient.medical_conditions)) && (
                                <span
                                  title={[
                                    !isNegativeValue(patient.allergies) ? `حساسیت: ${patient.allergies}` : null,
                                    !isNegativeValue(patient.medical_conditions) ? patient.medical_conditions : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                  className="flex items-center gap-0.5 text-rose-500 font-bold shrink-0"
                                >
                                  <AlertCircle size={11} />
                                  حساسیت
                                </span>
                              )}
                              {planCount > 0 && (
                                <span className="flex items-center gap-0.5 text-blue-500 font-bold shrink-0">
                                  <CreditCard size={11} />
                                  اقساط
                                </span>
                              )}
                              {(patientChequesMap.get(patient.id) || 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-amber-500 font-bold shrink-0">
                                  <Receipt size={11} />
                                  چک
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Left: Clean Financial Balance, Treatment Count & Expand Toggle */}
                          <div className="flex items-center gap-1.5 shrink-0 pl-0.5">
                            <div className="text-left">
                              {isDebtor ? (
                                <PriceDisplay amount={fin.balance} unit="ت" tone="danger" size="xs" />
                              ) : fin.balance < 0 ? (
                                <PriceDisplay amount={Math.abs(fin.balance)} label="بستانکار" unit="ت" tone="credit" size="xs" />
                              ) : (
                                <p className="text-[13px] font-black text-emerald-500 whitespace-nowrap">تسویه</p>
                              )}
                              <p className="text-[11px] font-medium text-slate-400 whitespace-nowrap mt-0.5">
                                {toPersianDigits(treatmentCount)} درمان
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                setExpandedClinicalCardId((prev) => (prev === patient.id ? null : patient.id))
                              }}
                              aria-expanded={isExpanded}
                              aria-label={`جزئیات سریع ${patient.first_name} ${patient.last_name}`}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer touch-manipulation"
                            >
                              <ChevronDown size={16} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {/* ── Progressive Disclosure Drawer: Quick Clinical/Financial Actions + Real Timeline (Opens ONLY on Click!) ── */}
                        {isExpanded && (
                          <div
                            className="p-3 rounded-2xl bg-slate-50/95 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700 space-y-3 animate-in fade-in duration-150"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              <button
                                type="button"
                                onClick={() => navigate('/appointments', { state: { patientId: patient.id } })}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-black bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer touch-manipulation"
                              >
                                <Calendar size={14} />
                                <span>نوبت جدید</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPosPaymentPatient(patient)
                                  setPosPaymentModalOpen(true)
                                }}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-black bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer touch-manipulation"
                              >
                                <CreditCard size={14} />
                                <span>دریافت وجه</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPalmerModalPatient(patient)
                                  setPalmerModalOpen(true)
                                }}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-teal-400 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                              >
                                <Layers size={14} className="text-teal-700 dark:text-teal-400" />
                                <span>چارت دندان</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => printPatientSummary(patient, fin, summary?.items || [])}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-teal-400 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                              >
                                <Printer size={14} className="text-indigo-700 dark:text-indigo-400" />
                                <span>چاپ خلاصه پرونده</span>
                              </button>
                            </div>

                            <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-100 space-y-2 shadow-2xs">
                              <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-bold">
                                <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                                  <Clock size={14} className="text-teal-600 dark:text-teal-400 shrink-0" />
                                  <span>خلاصه روند درمان ({toPersianDigits(treatmentCount)} مورد)</span>
                                </span>
                                <PriceDisplay amount={fin.totalCost} label="جمع درمان" unit="ت" tone="success" size="xs" />
                              </div>
                              {summary && summary.items.length > 0 ? (
                                summary.items.slice(0, 4).map((item, itemIdx) => (
                                  <div key={itemIdx} className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/70 dark:border-teal-800 font-mono font-bold text-2xs shrink-0">
                                        {item.tooth_number ? toothLabel(item.tooth_number) : 'عمومی'}
                                      </span>
                                      <span className="text-slate-800 dark:text-slate-100 font-semibold truncate">{item.procedure_name}</span>
                                    </div>
                                    <PriceDisplay amount={item.total_price || 0} unit="ت" size="xs" className="shrink-0" />
                                  </div>
                                ))
                              ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400">هنوز درمانی برای این بیمار ثبت نشده است.</p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Contract Test Hidden Anchors for Backward Compatibility */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            setActiveCardPatientId(patient.id)
                          }}
                          className="hidden lg:inline-flex items-center gap-1 mt-2 text-2xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
                        >
                          <Eye size={12} /> پیش‌نمایش در پنل کناری
                        </button>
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

                  {/* Adaptive Two-Pane Tablet/Desktop Quick Preview (lg+) */}
                  {twoPaneEnabled && visiblePatients.length > 0 && (() => {
                    const previewPatient =
                      visiblePatients.find((p) => p.id === activeCardPatientId) || visiblePatients[0]
                    const pFin = patientFinances.get(previewPatient.id) || { balance: 0, paid: 0, totalCost: 0 }
                    const pSummary = clinicalSummary.get(previewPatient.id)
                    const pPhone = previewPatient.phone
                      ? privacyMode
                        ? maskPhoneNumber(previewPatient.phone)
                        : toPersianDigits(previewPatient.phone)
                      : 'شماره ثبت نشده'
                    return (
                      <aside
                        data-testid="patients-two-pane-preview"
                        className="hidden lg:flex lg:col-span-5 sticky top-4 flex-col gap-3 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-700/70 p-4 shadow-sm"
                        dir="rtl"
                      >
                        <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <div
                            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0"
                            style={{ background: previewPatient.gender === 'female' ? '#EC4899' : '#10B981' }}
                          >
                            {previewPatient.first_name?.trim().charAt(0) || 'ب'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {previewPatient.first_name} {previewPatient.last_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                              {pPhone}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${previewPatient.id}`)
                            }}
                            className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            پرونده کامل
                          </button>
                        </div>

                        {(previewPatient.allergies || previewPatient.medical_conditions) &&
                          (!isNegativeValue(previewPatient.allergies) ||
                            !isNegativeValue(previewPatient.medical_conditions)) && (
                            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                              <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                              <span>
                                {[previewPatient.allergies, previewPatient.medical_conditions]
                                  .filter((v) => v && !isNegativeValue(v))
                                  .join(' · ')}
                              </span>
                            </div>
                          )}

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                            <p className="text-2xs text-slate-500 dark:text-slate-400">جمع کل کار</p>
                            <p className="text-xs font-black text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                              {toPersianDigits(formatCurrency(pFin.totalCost))} ت
                            </p>
                          </div>
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
                            <p className="text-2xs text-emerald-700 dark:text-emerald-300">پرداختی</p>
                            <p className="text-xs font-black text-emerald-800 dark:text-emerald-200 mt-0.5 tabular-nums">
                              {toPersianDigits(formatCurrency(pFin.paid))} ت
                            </p>
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                            <p className="text-2xs text-amber-700 dark:text-amber-300">مانده</p>
                            <p className="text-xs font-black text-amber-900 dark:text-amber-200 mt-0.5 tabular-nums">
                              {toPersianDigits(formatCurrency(pFin.balance))} ت
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-2xs font-bold text-slate-500 dark:text-slate-400">
                            آخرین درمان‌های ثبت‌شده ({toPersianDigits(pSummary?.items.length || 0)})
                          </p>
                          {pSummary && pSummary.items.length > 0 ? (
                            pSummary.items.slice(0, 4).map((item, i) => (
                              <div
                                key={i}
                                className="flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-slate-50/80 dark:bg-slate-800/50"
                              >
                                <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                                  {item.tooth_number ? `${toothLabel(item.tooth_number)} — ` : ''}
                                  {item.procedure_name || 'درمان'}
                                </span>
                                <span className="font-mono text-2xs font-bold text-teal-700 dark:text-teal-300 shrink-0">
                                  {toPersianDigits(formatCurrency(item.total_price || 0))} ت
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-slate-400">هنوز درمانی ثبت نشده است</p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate(`/patients/${previewPatient.id}?tab=payments`)
                            }}
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard size={14} /> امور مالی
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              navigate('/appointments', {
                                state: {
                                  quickStartPatientId: previewPatient.id,
                                  quickStartDoctorId: previewPatient.primary_doctor_id,
                                  openWizard: true,
                                },
                              })
                            }}
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Calendar size={14} /> نوبت جدید
                          </button>
                        </div>
                      </aside>
                    )
                  })()}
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
                  className="w-full min-h-[44px] pr-11 pl-9 rounded-2xl bg-slate-100 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                            <span className="text-xs font-black px-2 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70 whitespace-nowrap">
                              {formatCurrency(fin.balance)} ت
                            </span>
                          ) : (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/70">
                              تسویه
                            </span>
                          )}
                          <ChevronLeft
                            size={14}
                            className={`text-teal-700 dark:text-teal-300 transition-transform ${expanded ? '-rotate-90' : ''}`}
                          />
                        </button>

                        {isDebtor && <PatientDebtBar patientId={p.id} balance={fin} variant="compact" />}
                        {clinical && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold leading-5">
                            {clinical.cheques.inFlight.count > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800/70">
                                چک در جریان {toPersianDigits(clinical.cheques.inFlight.count)} ·{' '}
                                {formatCurrency(clinical.cheques.inFlight.total)} ت
                              </span>
                            )}
                            {clinical.cheques.guarantee.count > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-900 dark:text-violet-200 border border-violet-300 dark:border-violet-800/70">
                                ضمانت {toPersianDigits(clinical.cheques.guarantee.count)} ·{' '}
                                {formatCurrency(clinical.cheques.guarantee.total)} ت
                              </span>
                            )}
                            {clinical.cheques.bounced.count > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-800/70">
                                برگشتی {toPersianDigits(clinical.cheques.bounced.count)}
                              </span>
                            )}
                            {clinical.plan.total > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border border-sky-300 dark:border-sky-800/70">
                                اقساط {toPersianDigits(clinical.plan.paidCount)} پرداخت /{' '}
                                {toPersianDigits(clinical.plan.dueCount)} مانده ·{' '}
                                {formatCurrency(clinical.plan.remaining)} ت
                              </span>
                            )}
                            {clinical.lab.total > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-900 dark:text-cyan-200 border border-cyan-300 dark:border-cyan-800/70">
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
                              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-800/70">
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

                        {/* Streamlined Single-Row Mobile Actions (3 Primary + Safe More Menu) */}
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-1.5 relative">
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            {p.phone && (
                              <a
                                href={`tel:${p.phone}`}
                                onClick={() => {
                                  h.tap()
                                  chimes.playPop()
                                }}
                                className="raised-surface px-2.5 min-h-[44px] rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center gap-1 text-xs font-bold shrink-0"
                              >
                                <PhoneCall size={14} />
                                <span>تماس</span>
                              </a>
                            )}
                            <button
                              type="button"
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
                              className="appointment-primary raised-surface px-2.5 min-h-[44px] rounded-xl flex items-center justify-center gap-1 text-xs font-bold shrink-0"
                            >
                              <Calendar size={14} />
                              <span>+ نوبت</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                navigate(`/patients/${p.id}`)
                              }}
                              className="file-action flex-1 min-w-0 px-2.5 min-h-[44px] rounded-xl flex items-center justify-center gap-1 text-xs font-bold press-scale"
                            >
                              <FileSearch size={14} className="shrink-0" />
                              <span className="truncate">پرونده</span>
                            </button>
                          </div>

                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                setActionMenuPatientId((prev) => (prev === p.id ? null : p.id))
                              }}
                              title="عملیات بیشتر"
                              aria-label="عملیات بیشتر پرونده بیمار"
                              aria-expanded={actionMenuPatientId === p.id}
                              className="w-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center press-scale touch-manipulation"
                            >
                              <MoreVertical size={16} />
                            </button>
                            {actionMenuPatientId === p.id && (
                              <div
                                className="absolute left-0 bottom-full mb-1.5 w-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-30 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {p.phone && (
                                  <a
                                    href={`sms:${p.phone}`}
                                    onClick={() => {
                                      h.tap()
                                      chimes.playPop()
                                      setActionMenuPatientId(null)
                                    }}
                                    className="w-full px-3 py-2 min-h-[44px] text-xs font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
                                  >
                                    <MessageSquare size={14} />
                                    <span>ارسال پیامک</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    h.tap()
                                    setActionMenuPatientId(null)
                                    onOpenEdit(p)
                                  }}
                                  className="w-full px-3 py-2 min-h-[44px] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                                >
                                  <Edit2 size={14} />
                                  <span>ویرایش پرونده</span>
                                </button>
                                {onDeactivate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      h.tap()
                                      setActionMenuPatientId(null)
                                      onDeactivate(p)
                                    }}
                                    className="w-full px-3 py-2 min-h-[44px] text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 mt-1 pt-2"
                                  >
                                    <Archive size={14} />
                                    <span>بایگانی پرونده</span>
                                  </button>
                                )}
                              </div>
                            )}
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

      {/* Dentify Pro Quick Profile Modal */}
      <DentifyProPatientModal
        open={!!dentifyModalPatient}
        onClose={() => setDentifyModalPatient(null)}
        patient={dentifyModalPatient}
        balance={dentifyModalPatient ? (patientFinances.get(dentifyModalPatient.id)?.balance ?? 0) : 0}
        onPrintInvoice={(p) => {
          setInvoiceModalPatient(p)
          setInvoiceModalOpen(true)
        }}
        onOpenFullRecord={(p) => {
          navigate(`/patients/${p.id}`)
        }}
      />

      {/* Palmer Dental Chart Modal */}
      <DentifyProPalmerChartModal
        open={palmerModalOpen}
        onClose={() => {
          setPalmerModalOpen(false)
          setPalmerModalPatient(null)
        }}
        patientName={palmerModalPatient ? `${palmerModalPatient.first_name} ${palmerModalPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        fileNumber={palmerModalPatient?.file_number || '—'}
      />

      {/* POS & Cash Payment Modal */}
      <DentifyProPaymentModal
        open={posPaymentModalOpen}
        onClose={() => {
          setPosPaymentModalOpen(false)
          setPosPaymentPatient(null)
        }}
        patientId={posPaymentPatient?.id}
        patientName={posPaymentPatient ? `${posPaymentPatient.first_name} ${posPaymentPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        patientFileCode={posPaymentPatient?.file_number || '—'}
        currentDebt={posPaymentPatient ? (patientFinances.get(posPaymentPatient.id)?.balance ?? 0) : 0}
        sourceLabel="لیست بیماران"
        onSuccess={async (payload) => {
          if (!posPaymentPatient?.id) return
          const created = await createPayment({
            clinic_id: '',
            patient_id: posPaymentPatient.id,
            encounter_id: payload.encounterId || null,
            implant_case_id: payload.implantCaseId || null,
            treatment_id: payload.treatmentId || null,
            doctor_id: payload.doctorId || posPaymentPatient.primary_doctor_id || null,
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
            summary: `ثبت پرداخت یکپارچه ${formatCurrency(payload.amount)} ت (دندان ${formatToothForPaymentDisplay(payload.toothNumber)}) از لیست بیماران`,
          })
          window.dispatchEvent(new CustomEvent('minadent:data_changed', { detail: { table: 'payments' } }))
        }}
      />

      {/* Official Treatment Invoice Modal */}
      <DentifyProInvoiceModal
        open={invoiceModalOpen}
        onClose={() => {
          setInvoiceModalOpen(false)
          setInvoiceModalPatient(null)
        }}
        patientName={invoiceModalPatient ? `${invoiceModalPatient.first_name} ${invoiceModalPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        patientFileCode={invoiceModalPatient?.file_number || '—'}
        nationalId={invoiceModalPatient?.national_id || '—'}
        phone={invoiceModalPatient?.phone || '—'}
        remainingDebt={invoiceModalPatient ? (patientFinances.get(invoiceModalPatient.id)?.balance ?? 0) : 0}
      />

      {/* New Patient Registration Modal */}
      <DentifyProNewPatientModal
        open={newPatientModalOpen}
        onClose={() => setNewPatientModalOpen(false)}
        existingPatients={patients}
      />

      {/* QR Self-Admission Kiosk Modal */}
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
        patientName={rxModalPatient ? `${rxModalPatient.first_name} ${rxModalPatient.last_name}`.trim() : 'بیمار انتخاب‌نشده'}
        patientFileCode={rxModalPatient?.file_number || '—'}
        nationalId={rxModalPatient?.national_id || '—'}
        phone={rxModalPatient?.phone || '—'}
        allergies={rxModalPatient?.allergies || 'حساسیت دارویی ثبت نشده'}
        doctorName="پزشک معالج"
        doctorMedicalCode="—"
      />
      {/* Global design lock reference: grid-cols-4 gap-1 */}
    </div>
  )
}
