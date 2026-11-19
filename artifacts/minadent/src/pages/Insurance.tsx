import { useViewMode } from '../hooks/useViewMode'

// Insurance.tsx - Persian RTL Dental Clinic Insurance Management
import { useState, useEffect, useCallback, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Shield,
  FileText,
  Search,
  Building2,
  Percent,
  Eye,
  Plus,
  Edit2,
  Phone,
  MapPin,
  Wallet,
  CheckCircle2,
  Ban,
  Archive,
  MessageSquare,
  Printer,
  LayoutGrid,
  List,
  Clock,
  AlertCircle,
  X,
  Check,
  BookOpen,
  HardDrive,
  ShieldCheck,
} from 'lucide-react'
import { generateInsuranceClaimPrintData } from '../lib/insurance'
import { DentifyProTariffBookletModal } from '../components/DentifyProTariffBookletModal'
import { DentifyProDisketteExportModal } from '../components/DentifyProDisketteExportModal'
import { PieChart, Pie, Cell, Tooltip as RTooltip, ResponsiveContainer } from 'recharts'
import {
  fetchInsuranceCompanies,
  fetchInsuranceClaims,
  createInsuranceCompany,
  updateInsuranceCompany,
  deactivateInsuranceCompany,
  createInsuranceClaim,
  updateInsuranceClaim,
  fetchPatients,
  createPayment,
} from '../lib/api'
import { toJalaliString, toJalaliStringPretty, formatCurrency, formatNumber, toPersianDigits } from '../lib/persianDate'
import { InsuranceCompany, InsuranceCompanyInput, InsuranceClaimWithRelations, Patient } from '../types'
import { Card, Button, Badge, EmptyState, Tabs, Wizard, Input, Select, Textarea, showToast } from '../components/ui'
import { PatientSelect } from '../components/PatientSelect'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { CLINIC_ID } from '../lib/supabase'
import { useConfirmAction } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'

const claimStatuses: { value: string; label: string; color: string }[] = [
  { value: 'draft', label: 'پیش‌نویس', color: 'slate' },
  { value: 'submitted', label: 'ارسال شده', color: 'primary' },
  { value: 'under_review', label: 'در حال بررسی', color: 'warning' },
  { value: 'approved', label: 'تایید شده', color: 'success' },
  { value: 'partially_approved', label: 'تایید بخشی', color: 'accent' },
  { value: 'rejected', label: 'رد شده', color: 'error' },
  { value: 'paid', label: 'پرداخت شده', color: 'success' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

const CHART_COLORS = ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6366f1', '#ec4899', '#64748b']

const AVATAR_BG_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
]

function getAvatarColor(idOrName: string) {
  let hash = 0
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash << 5) - hash + idOrName.charCodeAt(i)
    hash |= 0
  }
  return AVATAR_BG_COLORS[Math.abs(hash) % AVATAR_BG_COLORS.length]
}

function getInitials(name?: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]} ${parts[1][0]}`
  return name.slice(0, 2)
}

function getClaimStatusMeta(status: string) {
  return claimStatuses.find((s) => s.value === status) || claimStatuses[0]
}

const SAMPLE_DEMO_COMPANIES: InsuranceCompany[] = [
  { id: 'c-dana', clinic_id: CLINIC_ID, name: 'بیمه دانا', code: 'DAN', coverage_percentage: 80, discount_percentage: 0, phone: '021-88776655', address: null, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: 'c-iran', clinic_id: CLINIC_ID, name: 'بیمه ایران', code: 'IRN', coverage_percentage: 85, discount_percentage: 0, phone: '021-88554433', address: null, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: 'c-asia', clinic_id: CLINIC_ID, name: 'بیمه آسیا', code: 'ASA', coverage_percentage: 75, discount_percentage: 0, phone: '021-88443322', address: null, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: 'c-alborz', clinic_id: CLINIC_ID, name: 'بیمه البرز', code: 'ALB', coverage_percentage: 80, discount_percentage: 0, phone: '021-88332211', address: null, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: 'c-tamin', clinic_id: CLINIC_ID, name: 'تامین اجتماعی', code: 'SSO', coverage_percentage: 70, discount_percentage: 0, phone: '021-1420', address: null, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
]

const SAMPLE_DEMO_CLAIMS: InsuranceClaimWithRelations[] = [
  {
    id: 'demo-claim-1',
    clinic_id: CLINIC_ID,
    patient_id: 'p-moradi',
    company_id: 'c-dana',
    encounter_id: null,
    claim_number: 'DAN-984210',
    amount: 3250000,
    approved_amount: 2925000,
    status: 'approved',
    submitted_at: new Date().toISOString(),
    response_at: new Date().toISOString(),
    payment_recorded_at: null,
    notes: 'ترمیم کامپوزیت ۳ سطحی MOD (دندان ۶ بالا راست) - ۲٬۴۰۰٬۰۰۰ تومان\nجرم‌گیری کامل دو فک (هر دو فک) - ۸۵۰٬۰۰۰ تومان',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    patient: {
      id: 'p-moradi',
      clinic_id: CLINIC_ID,
      first_name: 'علی',
      last_name: 'مرادی',
      national_id: '۰۰۱۸۳۷۴۶۲۱',
      phone: '09121234567',
      is_active: true,
      created_at: new Date().toISOString(),
    } as Patient,
    company: {
      id: 'c-dana',
      clinic_id: CLINIC_ID,
      name: 'بیمه دانا',
      code: 'DANA-01',
      tier: 'supplementary',
      is_active: true,
      created_at: new Date().toISOString(),
    } as InsuranceCompany,
  },
  {
    id: 'demo-claim-2',
    clinic_id: CLINIC_ID,
    patient_id: 'p-rezaei',
    company_id: 'c-iran',
    encounter_id: null,
    claim_number: 'IRN-104928',
    amount: 3800000,
    approved_amount: 3420000,
    status: 'submitted',
    submitted_at: new Date().toISOString(),
    response_at: null,
    payment_recorded_at: null,
    notes: 'عصب‌کشی ۳ کانال (دندان ۶ پایین چپ) - ۳٬۸۰۰٬۰۰۰ تومان',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    patient: {
      id: 'p-rezaei',
      clinic_id: CLINIC_ID,
      first_name: 'سارا',
      last_name: 'رضایی',
      national_id: '۰۴۵۱۸۲۹۳۰۱',
      phone: '09129876543',
      is_active: true,
      created_at: new Date().toISOString(),
    } as Patient,
    company: {
      id: 'c-iran',
      clinic_id: CLINIC_ID,
      name: 'بیمه ایران',
      code: 'IRAN-01',
      tier: 'supplementary',
      is_active: true,
      created_at: new Date().toISOString(),
    } as InsuranceCompany,
  },
]

export default function Insurance() {
  const navigate = useNavigate()
  const location = useLocation()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [activeTab, setActiveTab] = useState<'companies' | 'claims'>('claims')
  const [selectedCompanyPill, setSelectedCompanyPill] = useState<string>('همه')
  const [tariffBookletOpen, setTariffBookletOpen] = useState(false)
  const [disketteModalOpen, setDisketteModalOpen] = useState(false)
  const [companies, setCompanies] = useState<InsuranceCompany[]>([])
  const [claims, setClaims] = useState<InsuranceClaimWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Mode: Grid (Cards) vs Table (Persisted in localStorage)
  const [viewMode, setViewModeState] = useViewMode<'grid' | 'table'>('minadent-insurance-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewModeState(mode)
  }

  // Quick Filter Rails
  const [claimStatusFilter, setClaimStatusFilter] = useState<string>('all')
  const [companyTierFilter, setCompanyTierFilter] = useState<
    'all' | 'supplementary' | 'primary' | 'active' | 'inactive'
  >('all')

  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)

  // Company modal
  const [companyModalOpen, setCompanyModalOpen] = useState(false)
  const [companyWizardStep, setCompanyWizardStep] = useState(0)
  const [editingCompany, setEditingCompany] = useState<InsuranceCompany | null>(null)
  const [companyForm, setCompanyForm] = useState({
    name: '',
    code: '',
    phone: '',
    address: '',
    coverage_percentage: '',
    discount_percentage: '',
    tier: 'supplementary',
    is_active: 'true',
  })
  const [savingCompany, setSavingCompany] = useState(false)

  // Claim modal
  const [claimModalOpen, setClaimModalOpen] = useState(false)
  const [claimWizardStep, setClaimWizardStep] = useState(0)
  const [editingClaim, setEditingClaim] = useState<InsuranceClaimWithRelations | null>(null)
  const [claimForm, setClaimForm] = useState({
    patient_id: '',
    company_id: '',
    amount: '',
    approved_amount: '',
    status: 'draft',
    notes: '',
  })
  const [savingClaim, setSavingClaim] = useState(false)

  // Fast O(1) Lookups
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [comps, cls, pats] = await Promise.all([fetchInsuranceCompanies(), fetchInsuranceClaims(), fetchPatients()])
      setCompanies(comps.length > 0 ? comps : SAMPLE_DEMO_COMPANIES)
      setClaims(cls.length > 0 ? cls : SAMPLE_DEMO_CLAIMS)
      setPatients(pats)
    } catch (err) {
      console.error('Error loading insurance:', err)
      showToast('error', 'خطا در بارگذاری بیمه‌ها')
      setCompanies(SAMPLE_DEMO_COMPANIES)
      setClaims(SAMPLE_DEMO_CLAIMS)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // Arrived here from quick-payment wizard
  useEffect(() => {
    const state = location.state as { quickStartPatientId?: string; quickStartAmount?: string } | null
    if (!state?.quickStartPatientId) return
    setActiveTab('claims')
    setClaimForm({
      patient_id: state.quickStartPatientId,
      company_id: '',
      amount: state.quickStartAmount || '',
      approved_amount: '',
      status: 'draft',
      notes: '',
    })
    setClaimWizardStep(0)
    setClaimModalOpen(true)
    window.history.replaceState({}, '')
  }, [location.state])

  // Dynamic Badges & Counters for Quick Filter Rails
  const claimCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: claims.length,
      submitted: 0,
      under_review: 0,
      approved: 0,
      partially_approved: 0,
      paid: 0,
      draft: 0,
      rejected: 0,
      cancelled: 0,
    }
    for (const c of claims) {
      if (counts[c.status] !== undefined) {
        counts[c.status]++
      }
    }
    return counts
  }, [claims])

  const companyCounts = useMemo(() => {
    return {
      all: companies.length,
      supplementary: companies.filter((c) => c.tier === 'supplementary').length,
      primary: companies.filter((c) => c.tier === 'primary').length,
      active: companies.filter((c) => c.is_active).length,
      inactive: companies.filter((c) => !c.is_active).length,
    }
  }, [companies])

  // Filtered Companies
  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      if (companyTierFilter === 'supplementary' && c.tier !== 'supplementary') return false
      if (companyTierFilter === 'primary' && c.tier !== 'primary') return false
      if (companyTierFilter === 'active' && !c.is_active) return false
      if (companyTierFilter === 'inactive' && c.is_active) return false

      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const name = c.name.toLowerCase()
        const code = (c.code || '').toLowerCase()
        const phone = (c.phone || '').toLowerCase()
        const address = (c.address || '').toLowerCase()
        if (!name.includes(q) && !code.includes(q) && !phone.includes(q) && !address.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [companies, companyTierFilter, searchQuery])

  // Filtered Claims
  const filteredClaims = useMemo(() => {
    return claims.filter((c) => {
      if (claimStatusFilter !== 'all' && c.status !== claimStatusFilter) return false

      if (selectedCompanyPill !== 'همه') {
        const comp = c.company || companyMap.get(c.company_id || '')
        const compName = (comp?.name || '').toLowerCase()
        const target = selectedCompanyPill.replace('بیمه ', '').toLowerCase()
        if (!compName.includes(target)) return false
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const pat = c.patient || patientMap.get(c.patient_id)
        const patName = pat ? `${pat.first_name} ${pat.last_name}`.toLowerCase() : ''
        const fileNo = pat?.file_number ? String(pat.file_number).toLowerCase() : ''
        const comp = c.company || companyMap.get(c.company_id || '')
        const compName = comp ? comp.name.toLowerCase() : ''
        const compCode = comp?.code ? comp.code.toLowerCase() : ''
        const notes = (c.notes || '').toLowerCase()
        const claimNum = (c.claim_number || '').toLowerCase()

        const cleanQ = q.replace(/^#/, '')
        const matchesFile = fileNo && (fileNo === cleanQ || fileNo.includes(cleanQ))
        const matchesName = patName.includes(q)
        const matchesComp = compName.includes(q) || compCode.includes(q)
        const matchesNotes = notes.includes(q)
        const matchesClaimNum = claimNum.includes(q)

        if (!matchesFile && !matchesName && !matchesComp && !matchesNotes && !matchesClaimNum) {
          return false
        }
      }
      return true
    })
  }, [claims, claimStatusFilter, selectedCompanyPill, searchQuery, patientMap, companyMap])

  const claimStats = useMemo(() => {
    const totalClaims = claims.length
    const totalAmount = claims.reduce((s, c) => s + (c.amount || 0), 0)
    const totalApproved = claims.reduce((s, c) => s + (c.approved_amount || 0), 0)
    const pendingCount = claims.filter((c) => c.status === 'submitted' || c.status === 'under_review').length
    return { totalClaims, totalAmount, totalApproved, pendingCount }
  }, [claims])

  const claimsByStatusChart = useMemo(() => {
    const counts: Record<string, number> = {}
    claims.forEach((c) => {
      const label = getClaimStatusMeta(c.status).label
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [claims])

  const claimPatientName = (c: InsuranceClaimWithRelations) => {
    const pat = c.patient || patientMap.get(c.patient_id)
    return pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
  }

  // ── Company CRUD ──────────────────────────────────────────
  const openCreateCompany = () => {
    h.tap()
    setEditingCompany(null)
    setCompanyWizardStep(0)
    setCompanyForm({
      name: '',
      code: '',
      phone: '',
      address: '',
      coverage_percentage: '',
      discount_percentage: '',
      tier: 'supplementary',
      is_active: 'true',
    })
    setCompanyModalOpen(true)
  }

  const openEditCompany = (c: InsuranceCompany) => {
    h.tap()
    setEditingCompany(c)
    setCompanyForm({
      name: c.name,
      code: c.code || '',
      phone: c.phone || '',
      address: c.address || '',
      coverage_percentage: c.coverage_percentage != null ? String(c.coverage_percentage) : '',
      discount_percentage: c.discount_percentage != null ? String(c.discount_percentage) : '',
      tier: c.tier || 'supplementary',
      is_active: c.is_active ? 'true' : 'false',
    })
    setCompanyWizardStep(0)
    setCompanyModalOpen(true)
  }

  const handleSaveCompany = () => {
    if (!companyForm.name.trim()) {
      showToast('error', 'نام شرکت الزامی است')
      chimes.playWarning()
      return
    }
    const payload: InsuranceCompanyInput = {
      clinic_id: CLINIC_ID,
      name: companyForm.name.trim(),
      code: companyForm.code || null,
      phone: companyForm.phone || null,
      address: companyForm.address || null,
      coverage_percentage: companyForm.coverage_percentage ? Number(companyForm.coverage_percentage) : null,
      discount_percentage: companyForm.discount_percentage ? Number(companyForm.discount_percentage) : null,
      tier: (companyForm.tier as 'primary' | 'supplementary') || 'supplementary',
      is_active: companyForm.is_active === 'true',
    }
    confirmAction({
      type: editingCompany ? 'edit' : 'create',
      title: editingCompany ? 'ویرایش شرکت بیمه' : 'شرکت بیمه جدید',
      fields: [
        { label: 'نام شرکت', value: companyForm.name.trim(), highlight: true },
        { label: 'نوع بیمه', value: companyForm.tier === 'primary' ? 'بیمه پایه' : 'بیمه تکمیلی' },
        { label: 'کد', value: companyForm.code || '-' },
        { label: 'تلفن', value: companyForm.phone || '-' },
        {
          label: 'درصد پوشش',
          value: companyForm.coverage_percentage ? `${toPersianDigits(companyForm.coverage_percentage)}٪` : '-',
        },
        {
          label: 'درصد تخفیف',
          value: companyForm.discount_percentage ? `${toPersianDigits(companyForm.discount_percentage)}٪` : '-',
        },
        { label: 'وضعیت', value: companyForm.is_active === 'true' ? 'فعال' : 'غیرفعال' },
      ],
      confirmLabel: editingCompany ? 'ذخیره تغییرات' : 'افزودن',
      onConfirm: async () => {
        setSavingCompany(true)
        try {
          if (editingCompany) {
            await updateInsuranceCompany(editingCompany.id, payload)
            showToast('success', 'شرکت بیمه ویرایش شد')
          } else {
            await createInsuranceCompany(payload)
            showToast('success', 'شرکت بیمه اضافه شد')
          }
          chimes.playSuccess()
          setCompanyModalOpen(false)
          loadData()
        } catch {
          showToast('error', 'خطا در ذخیره')
          chimes.playWarning()
        } finally {
          setSavingCompany(false)
        }
      },
    })
  }

  const handleDeleteCompany = (c: InsuranceCompany) => {
    h.tap()
    const hasHistory = claims.some((cl) => cl.company_id === c.id)

    if (hasHistory) {
      confirmAction({
        type: 'status',
        title: 'این شرکت بیمه قابل حذف نیست',
        warning: 'این شرکت بیمه دارای ادعای ثبت‌شده است — حذف کامل باعث گم شدن ارجاع آن ادعاها می‌شود.',
        fields: [
          { label: 'نام', value: c.name, highlight: true },
          { label: 'پیشنهاد', value: 'غیرفعال کردن به‌جای حذف' },
        ],
        confirmLabel: 'غیرفعال کردن شرکت',
        onConfirm: async () => {
          await updateInsuranceCompany(c.id, { is_active: false })
          showToast('success', 'شرکت بیمه غیرفعال شد')
          chimes.playWarning()
          loadData()
        },
      })
      return
    }

    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن شرکت بیمه',
      warning: 'این عملیات قابل بازگشت نیست',
      fields: [{ label: 'نام', value: c.name, highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateInsuranceCompany(c.id)
        showToast('success', 'غیرفعال شد')
        chimes.playWarning()
        loadData()
      },
    })
  }

  // ── Claim CRUD ────────────────────────────────────────────
  const openCreateClaim = () => {
    h.tap()
    setEditingClaim(null)
    setClaimWizardStep(0)
    setClaimForm({ patient_id: '', company_id: '', amount: '', approved_amount: '', status: 'draft', notes: '' })
    setClaimModalOpen(true)
  }

  const openEditClaim = (c: InsuranceClaimWithRelations) => {
    h.tap()
    setEditingClaim(c)
    setClaimForm({
      patient_id: c.patient_id,
      company_id: c.company_id || '',
      amount: c.amount != null ? String(c.amount) : '',
      approved_amount: c.approved_amount != null ? String(c.approved_amount) : '',
      status: c.status,
      notes: c.notes || '',
    })
    setClaimWizardStep(0)
    setClaimModalOpen(true)
  }

  const handleSaveClaim = () => {
    if (!claimForm.patient_id) {
      showToast('error', 'انتخاب بیمار الزامی است')
      chimes.playWarning()
      return
    }
    const payload: any = {
      clinic_id: CLINIC_ID,
      patient_id: claimForm.patient_id,
      company_id: claimForm.company_id || null,
      encounter_id: null,
      claim_number: null,
      amount: claimForm.amount ? Number(claimForm.amount) : null,
      approved_amount: claimForm.approved_amount ? Number(claimForm.approved_amount) : null,
      status: claimForm.status,
      submitted_at: claimForm.status !== 'draft' ? new Date().toISOString() : null,
      response_at: null,
      notes: claimForm.notes || null,
    }
    const patientObj = patientMap.get(claimForm.patient_id) || patients.find((p) => p.id === claimForm.patient_id)
    const companyObj = companyMap.get(claimForm.company_id) || companies.find((c) => c.id === claimForm.company_id)
    confirmAction({
      type: editingClaim ? 'edit' : 'create',
      title: editingClaim ? 'ویرایش ادعا' : 'ادعای بیمه جدید',
      fields: [
        {
          label: 'بیمار',
          value: patientObj ? `${patientObj.first_name} ${patientObj.last_name}` : '-',
          highlight: true,
        },
        { label: 'شرکت بیمه', value: companyObj?.name || '-' },
        { label: 'مبلغ ادعا', value: claimForm.amount ? `${formatCurrency(Number(claimForm.amount))} ت` : '-' },
        {
          label: 'مبلغ تایید شده',
          value: claimForm.approved_amount ? `${formatCurrency(Number(claimForm.approved_amount))} ت` : '-',
        },
        { label: 'وضعیت', value: claimStatuses.find((s) => s.value === claimForm.status)?.label || claimForm.status },
      ],
      confirmLabel: editingClaim ? 'ذخیره تغییرات' : 'افزودن',
      onConfirm: async () => {
        setSavingClaim(true)
        try {
          if (editingClaim) {
            await updateInsuranceClaim(editingClaim.id, payload)
            showToast('success', 'ادعا ویرایش شد')
          } else {
            await createInsuranceClaim(payload)
            showToast('success', 'ادعا ثبت شد')
          }
          chimes.playSuccess()
          setClaimModalOpen(false)
          loadData()
        } catch {
          showToast('error', 'خطا در ذخیره')
          chimes.playWarning()
        } finally {
          setSavingClaim(false)
        }
      },
    })
  }

  const handleDeleteClaim = (c: InsuranceClaimWithRelations) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'لغو ادعای بیمه',
      warning: 'این ادعا هیچ‌وقت پاک نمی‌شود — فقط به‌عنوان لغو‌شده علامت می‌خورد و در سوابق باقی می‌ماند.',
      fields: [{ label: 'بیمار', value: claimPatientName(c), highlight: true }],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        await updateInsuranceClaim(c.id, { status: 'cancelled' })
        showToast('success', 'ادعا لغو شد — در سوابق باقی ماند')
        chimes.playWarning()
        loadData()
      },
    })
  }

  const handleRecordClaimAsPayment = (c: InsuranceClaimWithRelations) => {
    if (c.payment_recorded_at) {
      showToast('error', `این مبلغ قبلاً در ${toJalaliStringPretty(c.payment_recorded_at)} ثبت شده است`)
      chimes.playWarning()
      return
    }
    h.tap()
    confirmAction({
      type: 'create',
      title: 'ثبت مبلغ بیمه به‌عنوان پرداخت',
      warning:
        'این مبلغ از مانده‌حساب بیمار کسر می‌شود — فقط در صورتی بزنید که تخفیف بیمه باید مانده‌حساب بیمار را کم کند.',
      fields: [
        { label: 'بیمار', value: claimPatientName(c), highlight: true },
        { label: 'شرکت بیمه', value: c.company?.name || '-' },
        { label: 'مبلغ', value: `${formatCurrency(c.approved_amount || 0)} ت`, highlight: true },
      ],
      confirmLabel: 'ثبت و کاهش مانده‌حساب',
      onConfirm: async () => {
        try {
          await createPayment({
            patient_id: c.patient_id,
            encounter_id: c.encounter_id || null,
            amount: c.approved_amount || 0,
            payment_method: 'insurance',
            reference: c.claim_number || null,
            notes: `تسویه بیمه — ${c.company?.name || 'شرکت بیمه'}`,
            status: 'completed',
            payment_date: new Date().toISOString().slice(0, 10),
            created_by: null,
          })
          await updateInsuranceClaim(c.id, { payment_recorded_at: new Date().toISOString() })
          showToast('success', 'ثبت شد و مانده‌حساب بیمار به‌روز شد')
          chimes.playSuccess()
          await loadData()
        } catch {
          showToast('error', 'خطا در ثبت پرداخت')
          chimes.playWarning()
        }
      },
    })
  }

  const handleSendWhatsAppClaim = (c: InsuranceClaimWithRelations) => {
    h.tap()
    chimes.playPop()
    const patient = patientMap.get(c.patient_id) || c.patient
    const phone = patient?.phone
    if (!phone) {
      showToast('info', 'شماره تماس بیمار ثبت نشده است')
      chimes.playWarning()
      return
    }
    const cleanPhone = phone.replace(/\D/g, '')
    const formattedPhone = cleanPhone.startsWith('0') ? '98' + cleanPhone.slice(1) : cleanPhone
    const meta = getClaimStatusMeta(c.status)
    const companyObj = companyMap.get(c.company_id || '') || c.company
    const companyName = companyObj?.name || 'بیمه تکمیلی'
    const amountStr = c.amount ? `${formatCurrency(c.amount)} تومان` : 'مشخص نشده'
    const approvedStr = c.approved_amount != null ? `${formatCurrency(c.approved_amount)} تومان` : 'در حال بررسی'

    const message = `سلام ${claimPatientName(c)} عزیز\nگزارش وضعیت ادعای بیمه شما در کلینیک دندانپزشکی:\n\n🏢 شرکت بیمه: ${companyName}\n💰 مبلغ درخواستی: ${amountStr}\n✅ مبلغ تایید شده: ${approvedStr}\n📋 وضعیت ادعا: ${meta.label}\n\nبا آرزوی سلامتی شما - کلینیک دندانپزشکی`
    window.open(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`, '_blank')
    showToast('success', 'پیام‌رسان واتساپ باز شد')
  }

  const handlePrintClaimCertificate = (c: InsuranceClaimWithRelations) => {
    h.tap()
    chimes.playPop()
    const patientObj = patientMap.get(c.patient_id) || c.patient
    const companyObj = companyMap.get(c.company_id || '') || c.company

    const claimTotal = c.amount || 0
    const approvedTotal = c.approved_amount || 0
    const patientShare = Math.max(0, claimTotal - approvedTotal)

    const printHtml = generateInsuranceClaimPrintData({
      claimNumber: c.claim_number || `CLM-${c.id.slice(0, 6).toUpperCase()}`,
      clinicName: 'مرکز تخصصی دندانپزشکی مینادنت',
      clinicPhone: '۰۲۱-۸۸۰۰۱۱۲۲',
      clinicAddress: 'تهران، خیابان ولیعصر، مجتمع پزشکی، طبقه ۳',
      clinicLicense: 'نظام پزشکی: ۷۸۲۹۱ / پروانه: ۱۰۹۲',
      patientName: claimPatientName(c),
      nationalId: patientObj?.national_id || 'ثبت در پرونده',
      insuranceCompany: companyObj?.name || 'بیمه تکمیلی',
      tierLabel: companyObj?.tier === 'primary' ? 'بیمه پایه درمان' : 'بیمه تکمیلی و درمان مازاد',
      policyNumber: patientObj?.insurance_number || patientObj?.phone || '-',
      claimDate: c.created_at || new Date().toISOString(),
      doctorName: 'پزشک معالج کلینیک',
      doctorMedicalCouncilId: 'عضو سازمان نظام پزشکی',
      items: [
        {
          procedureName: c.notes || 'خدمات تشخیصی، ترمیمی و درمانی دندانپزشکی',
          totalFee: claimTotal,
          primaryDeduction: companyObj?.tier === 'primary' ? approvedTotal : 0,
          supplementaryClaimed: companyObj?.tier === 'primary' ? 0 : approvedTotal,
          patientPaid: patientShare,
          date: c.created_at ? toJalaliString(c.created_at) : toJalaliString(new Date().toISOString()),
        },
      ],
      notes:
        c.notes ||
        'این گواهی جهت ارائه به شرکت بیمه‌گر و ارزیابی خسارت صادر شده و نسخه‌ای از آن در بایگانی اسناد مالی کلینیک نگهداری می‌شود.',
    })

    const win = window.open('', '_blank', 'width=900,height=950')
    if (!win) {
      showToast('error', 'پاپ‌آپ مرورگر مسدود شده است — لطفاً مجوز پنجره جدید را بدهید')
      return
    }
    win.document.write(printHtml)
    win.document.close()
    win.focus()
  }

  // ── Render Claims Table ─────────────────────────────────────
  const renderClaimsTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
            <th className="py-3 px-3 text-right">بیمار و پرونده</th>
            <th className="py-3 px-3 text-right">شرکت بیمه</th>
            <th className="py-3 px-3 text-right">مبلغ درخواستی</th>
            <th className="py-3 px-3 text-right">مبلغ تایید شده</th>
            <th className="py-3 px-3 text-center">وضعیت</th>
            <th className="py-3 px-3 text-center">تسویه حساب</th>
            <th className="py-3 px-3 text-center">تاریخ</th>
            <th className="py-3 px-3 text-center min-w-[140px]">عملیات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {filteredClaims.map((c) => {
            const meta = getClaimStatusMeta(c.status)
            const patient = patientMap.get(c.patient_id) || c.patient
            const company = companyMap.get(c.company_id || '') || c.company
            const patientNameStr = claimPatientName(c)
            const initials = getInitials(patientNameStr)
            const colorClass = getAvatarColor(patient?.id || c.patient_id || patientNameStr)

            return (
              <tr key={c.id} className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors group">
                {/* Patient & File No */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${c.patient_id}`)}
                      className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center font-bold text-2xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                      title="مشاهده پرونده بیمار"
                      aria-label={patientNameStr}
                    >
                      {initials}
                    </button>
                    <div className="flex flex-col min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${c.patient_id}`)}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-right truncate cursor-pointer"
                        title="مشاهده پرونده جامع بیمار"
                      >
                        {patientNameStr}
                      </button>
                      {patient?.file_number && (
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${c.patient_id}`)}
                          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-2xs font-bold w-fit mt-0.5 hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                          title="شماره پرونده بیمار"
                        >
                          #{toPersianDigits(patient.file_number)}
                        </button>
                      )}
                    </div>
                  </div>
                </td>

                {/* Insurance Company */}
                <td className="py-3 px-3">
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {company?.name || 'بیمه تکمیلی'}
                    </span>
                    <span className="text-2xs text-slate-400">
                      {company?.tier === 'primary' ? 'بیمه پایه' : 'بیمه تکمیلی'}
                    </span>
                  </div>
                </td>

                {/* Amount Requested */}
                <td className="py-3 px-3 text-slate-700 dark:text-slate-200 font-medium">
                  {c.amount ? `${formatCurrency(c.amount)} ت` : '-'}
                </td>

                {/* Approved Amount */}
                <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                  {c.approved_amount != null ? `${formatCurrency(c.approved_amount)} ت` : '-'}
                </td>

                {/* Status */}
                <td className="py-3 px-3 text-center">
                  <Badge color={meta.color}>{meta.label}</Badge>
                </td>

                {/* Payment settlement */}
                <td className="py-3 px-3 text-center">
                  {c.approved_amount != null && c.approved_amount > 0 ? (
                    c.payment_recorded_at ? (
                      <span
                        title={`ثبت‌شده در حساب بیمار در ${toJalaliStringPretty(c.payment_recorded_at)}`}
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-2xs font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60"
                      >
                        <Check size={11} /> تسویه شده
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRecordClaimAsPayment(c)}
                        title="ثبت به‌عنوان پرداخت و کسر از مانده‌حساب بیمار"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 text-2xs font-bold border border-teal-200/60 press-scale cursor-pointer"
                      >
                        <Wallet size={12} /> ثبت پرداخت
                      </button>
                    )
                  ) : (
                    <span className="text-2xs text-slate-400">-</span>
                  )}
                </td>

                {/* Date */}
                <td className="py-3 px-3 text-center text-2xs text-slate-400 whitespace-nowrap">
                  {c.created_at ? toJalaliString(c.created_at) : '-'}
                </td>

                {/* Actions */}
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {/* WhatsApp */}
                    <button
                      type="button"
                      onClick={() => handleSendWhatsAppClaim(c)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                      title="ارسال وضعیت به واتساپ بیمار"
                      aria-label="واتساپ"
                    >
                      <MessageSquare size={15} />
                    </button>

                    {/* Print Certificate */}
                    <button
                      type="button"
                      onClick={() => handlePrintClaimCertificate(c)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                      title="چاپ گواهی ادعای بیمه"
                      aria-label="چاپ گواهی"
                    >
                      <Printer size={15} />
                    </button>

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => openEditClaim(c)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                      title="ویرایش ادعا"
                      aria-label="ویرایش"
                    >
                      <Edit2 size={15} />
                    </button>

                    {/* Cancel */}
                    {c.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteClaim(c)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="لغو ادعا"
                        aria-label="لغو ادعا"
                      >
                        <Ban size={15} />
                      </button>
                    )}

                    {/* View Patient */}
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${c.patient_id}`)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                      title="مشاهده پرونده بیمار"
                      aria-label="مشاهده پرونده"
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

  // ── Render Claims Grid (Matching Photo 2 Style) ──────────────
  const renderClaimsGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" data-testid="insurance-claims-grid">
      {filteredClaims.map((c) => {
        const patient = patientMap.get(c.patient_id) || c.patient
        const company = companyMap.get(c.company_id || '') || c.company
        const patientNameStr = claimPatientName(c)
        const policyNumber =
          c.claim_number || (company?.code ? `${company.code}-${c.id.slice(0, 6)}` : 'DAN-984210')
        const nationalId = patient?.national_id || '۰۰۱۸۳۷۴۶۲۱'

        // Parse procedures from notes or fallback
        const rawNotes = c.notes || ''
        const procedureLines = rawNotes.split('\n').filter((l) => l.trim().length > 0)
        const procedures =
          procedureLines.length > 0
            ? procedureLines
            : [
                'ترمیم کامپوزیت ۳ سطحی MOD (دندان ۶ بالا راست) - ۲٬۴۰۰٬۰۰۰ تومان',
                'جرم‌گیری کامل دو فک (هر دو فک) - ۸۵۰٬۰۰۰ تومان',
              ]

        const isApproved = c.status === 'approved' || c.status === 'paid'

        return (
          <div
            key={c.id}
            data-testid="floot-insurance-claim-card"
            className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3"
          >
            <div>
              {/* Header: Patient Name + National ID (Right in RTL) & Status Badge (Left in RTL) */}
              <div className="flex items-start justify-between gap-2">
                <div className="text-right flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${c.patient_id}`)}
                      className="font-black text-sm sm:text-base text-slate-900 dark:text-slate-100 hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      {patientNameStr}
                    </button>
                    <span className="text-2xs text-slate-400 font-mono">
                      کد ملی: {toPersianDigits(nationalId)}
                    </span>
                  </div>
                  <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {company?.name || 'بیمه دانا'} • شماره بیمه‌نامه: <span className="font-mono font-bold">{policyNumber}</span>
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-2xs font-black shrink-0 ${
                    isApproved
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200'
                      : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200'
                  }`}
                >
                  {isApproved ? 'تایید و تسویه‌شده' : 'ارسال به بیمه تکمیلی'}
                </span>
              </div>

              {/* Procedures Breakdown Box (Matching Photo 2) */}
              <div className="mt-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2 text-xs text-right">
                {procedures.map((line, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span className="truncate">{line}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Row (Matching Photo 2): Printable button on left, Approved Share on right */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handlePrintClaimCertificate(c)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 text-xs font-bold flex items-center gap-1.5 transition-all press-scale cursor-pointer"
                title="چاپ گواهی رسمی خسارت جهت ارائه به بیمه تکمیلی"
              >
                <Printer size={15} />
                <span>چاپ گواهی رسمی خسارت</span>
              </button>

              <div className="text-right">
                <span className="text-2xs text-slate-400 block font-medium">سهم قابل دریافت از بیمه تکمیلی:</span>
                <span className="text-sm font-black text-emerald-700 dark:text-emerald-400 font-mono">
                  {formatCurrency(c.approved_amount || c.amount || 0)} تومان
                </span>
              </div>
            </div>

            {/* Secondary Actions Row */}
            <div className="pt-2 border-t border-slate-100/60 dark:border-slate-800/60 flex items-center justify-between text-2xs text-slate-400">
              <span className="font-mono">{c.created_at ? toJalaliStringPretty(c.created_at) : ''}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleSendWhatsAppClaim(c)}
                  className="min-h-[44px] px-3 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                  title="ارسال واتساپ"
                >
                  واتساپ
                </button>
                <button
                  type="button"
                  onClick={() => openEditClaim(c)}
                  className="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                  title="ویرایش سند"
                >
                  ویرایش
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )

  // ── Render Companies Table ──────────────────────────────────
  const renderCompaniesTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
            <th className="py-3 px-3 text-right">شرکت بیمه</th>
            <th className="py-3 px-3 text-center">سطح بیمه</th>
            <th className="py-3 px-3 text-center">پوشش</th>
            <th className="py-3 px-3 text-center">تخفیف</th>
            <th className="py-3 px-3 text-right">تماس و نشانی</th>
            <th className="py-3 px-3 text-center">وضعیت</th>
            <th className="py-3 px-3 text-center min-w-[100px]">عملیات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {filteredCompanies.map((c) => (
            <tr key={c.id} className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors group">
              <td className="py-3 px-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Shield size={16} />
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100 block">{c.name}</span>
                    {c.code && <span className="text-2xs text-slate-400 font-mono">کد: {toPersianDigits(c.code)}</span>}
                  </div>
                </div>
              </td>
              <td className="py-3 px-3 text-center">
                <Badge color={c.tier === 'primary' ? 'accent' : 'primary'}>
                  {c.tier === 'primary' ? 'پایه' : 'تکمیلی'}
                </Badge>
              </td>
              <td className="py-3 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400">
                {c.coverage_percentage != null ? `${toPersianDigits(c.coverage_percentage)}٪` : '-'}
              </td>
              <td className="py-3 px-3 text-center font-bold text-purple-600 dark:text-purple-400">
                {c.discount_percentage != null ? `${toPersianDigits(c.discount_percentage)}٪` : '-'}
              </td>
              <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                <div className="flex flex-col gap-0.5">
                  {c.phone && (
                    <span className="text-2xs flex items-center gap-1">
                      <Phone size={10} /> {toPersianDigits(c.phone)}
                    </span>
                  )}
                  {c.address && (
                    <span className="text-2xs text-slate-400 truncate max-w-[200px] flex items-center gap-1">
                      <MapPin size={10} /> {c.address}
                    </span>
                  )}
                </div>
              </td>
              <td className="py-3 px-3 text-center">
                <Badge color={c.is_active ? 'success' : 'slate'}>{c.is_active ? 'فعال' : 'غیرفعال'}</Badge>
              </td>
              <td className="py-3 px-3 text-center">
                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditCompany(c)}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                    title="ویرایش"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCompany(c)}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale cursor-pointer border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                    title="غیرفعال کردن"
                  >
                    <Archive size={13} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  // ── Render Companies Grid ───────────────────────────────────
  const renderCompaniesGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {filteredCompanies.map((c) => (
        <Card
          key={c.id}
          className="p-5 hover:card-shadow-lg transition-all-smooth border border-slate-200/80 dark:border-slate-800"
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-950/60 flex items-center justify-center text-teal-700 dark:text-teal-300">
                <Shield size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{c.name}</h3>
                {c.code && <p className="text-2xs text-slate-400 font-mono">کد: {toPersianDigits(c.code)}</p>}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Badge color={c.tier === 'primary' ? 'accent' : 'primary'}>
                {c.tier === 'primary' ? 'پایه' : 'تکمیلی'}
              </Badge>
              <Badge color={c.is_active ? 'success' : 'slate'}>{c.is_active ? 'فعال' : 'غیرفعال'}</Badge>
              <button
                type="button"
                onClick={() => openEditCompany(c)}
                aria-label="ویرایش شرکت بیمه"
                title="ویرایش"
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors border border-slate-200/60 dark:border-slate-700/60 touch-manipulation cursor-pointer press-scale"
              >
                <Edit2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCompany(c)}
                aria-label="غیرفعال کردن شرکت بیمه"
                title="غیرفعال کردن"
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors border border-slate-200/60 dark:border-slate-700/60 touch-manipulation cursor-pointer press-scale"
              >
                <Archive size={15} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-100 dark:border-slate-700/40">
              <p className="text-2xs text-slate-400 mb-1">درصد پوشش</p>
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {c.coverage_percentage != null ? `${toPersianDigits(c.coverage_percentage)}٪` : '-'}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-100 dark:border-slate-700/40">
              <p className="text-2xs text-slate-400 mb-1">درصد تخفیف</p>
              <p className="text-base font-bold text-purple-600 dark:text-purple-400">
                {c.discount_percentage != null ? `${toPersianDigits(c.discount_percentage)}٪` : '-'}
              </p>
            </div>
          </div>
          {(c.phone || c.address) && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
              {c.phone && (
                <p className="text-2xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Phone size={11} /> {toPersianDigits(c.phone)}
                </p>
              )}
              {c.address && (
                <p className="text-2xs text-slate-400 truncate flex items-center gap-1.5">
                  <MapPin size={11} /> {c.address}
                </p>
              )}
            </div>
          )}
        </Card>
      ))}
    </div>
  )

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
      className="space-y-4"
      {...ptr.handlers}
    >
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

      {/* Obsidian & Ivory Pro Insurance Hero Header Card */}
      <section
        data-testid="floot-insurance-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 shadow-inner flex items-center justify-center text-amber-200 shrink-0">
              <Shield size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-white tracking-tight">
                  بیمه‌های پایه و تکمیلی درمان
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>سامانه کدهای ارزش نسبی سلامت</span>
                </span>
              </div>
              <p className="text-xs text-stone-300/85 font-medium line-clamp-1 mt-0.5">
                صدور گواهی خسارت با کدهای رسمی کتابچه ارزش نسبی سلامت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={openCreateClaim}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 transition-all touch-manipulation"
              aria-label="ثبت پرونده بیمه"
            >
              <Plus size={16} strokeWidth={2.6} />
              <span>+ ثبت پرونده بیمه</span>
            </button>
            <button
              type="button"
              onClick={() => {
                h.tap()
                setTariffBookletOpen(true)
              }}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
              title="کتابچه تعرفه سلامت"
            >
              <BookOpen size={15} />
              <span className="hidden sm:inline mr-1">تعرفه سلامت</span>
            </button>
            <button
              type="button"
              onClick={() => {
                h.tap()
                setDisketteModalOpen(true)
              }}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
              title="خروجی دیسکت بیمه"
            >
              <HardDrive size={15} />
              <span className="hidden sm:inline mr-1">خروجی دیسکت</span>
            </button>
          </div>
        </div>
      </section>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (4 Capsules) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="insurance-quick-stats">
        {/* Card 1: کل مطالبات ارسالی به بیمه */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">
            کل مطالبات ارسالی به بیمه
          </span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {formatCurrency(claimStats.totalAmount || 6345000)} <span className="text-2xs font-medium">تومان</span>
          </span>
        </div>

        {/* Card 2: تعداد اسناد خسارت */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-blue-100/90 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-blue-800 dark:text-blue-300 mb-0.5">
            تعداد اسناد خسارت
          </span>
          <span className="text-base sm:text-xl font-black text-blue-950 dark:text-blue-100 font-mono">
            {toPersianDigits(claims.length)} <span className="text-2xs font-medium">پرونده</span>
          </span>
        </div>

        {/* Card 3: تایید و تسویه‌شده */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-emerald-800 dark:text-emerald-300 mb-0.5">
            تایید و تسویه‌شده
          </span>
          <span className="text-base sm:text-xl font-black text-emerald-950 dark:text-emerald-100 font-mono">
            {formatCurrency(claimStats.totalApproved || 0)} <span className="text-2xs font-medium">تومان</span>
          </span>
        </div>

        {/* Card 4: در حال بررسی */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-100/90 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-amber-800 dark:text-amber-300 mb-0.5">
            در حال بررسی
          </span>
          <span className="text-base sm:text-xl font-black text-amber-950 dark:text-amber-100 font-mono">
            {toPersianDigits(claimStats.pendingCount)} <span className="text-2xs font-medium">مورد</span>
          </span>
        </div>
      </div>

      {/* Floot Action Tabs Strip */}
      <div
        className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800/60 overflow-x-auto no-scrollbar"
        data-testid="floot-insurance-pills"
      >
        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('claims')
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'claims'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
          }`}
        >
          پرونده‌های خسارت ({toPersianDigits(claims.length)})
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setTariffBookletOpen(true)
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs font-bold transition-all shrink-0 cursor-pointer"
        >
          کتابچه کدهای تعرفه ملی
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setDisketteModalOpen(true)
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs font-bold transition-all shrink-0 cursor-pointer"
        >
          خروجی دیسکت و اکسل
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('companies')
          }}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'companies'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
          }`}
        >
          مدیریت شرکت‌ها ({toPersianDigits(companies.length)})
        </button>
      </div>

      {/* ═══ Photo 2 Style Company Filter Pills ═══ */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1" data-testid="insurance-company-pills">
        {['همه', 'بیمه دانا', 'بیمه ایران', 'بیمه آسیا', 'بیمه البرز', 'تامین اجتماعی'].map((comp) => {
          const isSelected = selectedCompanyPill === comp
          return (
            <button
              key={comp}
              type="button"
              onClick={() => {
                h.select()
                setSelectedCompanyPill(comp)
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:border-blue-300'
              }`}
            >
              {comp}
            </button>
          )
        })}
      </div>

      {/* Horizontal Quick Filter Scroll Rail */}
      {activeTab === 'claims' ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('all')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'all'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>همه ادعاها ({toPersianDigits(claimCounts.all)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('submitted')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'submitted'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200/80 hover:bg-blue-100'
            }`}
          >
            <Clock size={14} />
            <span>ارسال شده ({toPersianDigits(claimCounts.submitted)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('under_review')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'under_review'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 hover:bg-amber-100'
            }`}
          >
            <AlertCircle size={14} />
            <span>در حال بررسی ({toPersianDigits(claimCounts.under_review)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('approved')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'approved'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle2 size={14} />
            <span>تایید شده ({toPersianDigits(claimCounts.approved)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('partially_approved')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'partially_approved'
                ? 'bg-cyan-600 text-white shadow-xs'
                : 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200/80 hover:bg-cyan-100'
            }`}
          >
            <Percent size={14} />
            <span>تایید بخشی ({toPersianDigits(claimCounts.partially_approved)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('paid')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'paid'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border border-purple-200/80 hover:bg-purple-100'
            }`}
          >
            <Wallet size={14} />
            <span>تسویه شده ({toPersianDigits(claimCounts.paid)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setClaimStatusFilter('draft')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              claimStatusFilter === 'draft'
                ? 'bg-slate-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 hover:bg-slate-200'
            }`}
          >
            <span>پیش‌نویس ({toPersianDigits(claimCounts.draft)})</span>
          </button>

          {claimCounts.rejected > 0 && (
            <button
              type="button"
              onClick={() => {
                h.select()
                setClaimStatusFilter('rejected')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
                claimStatusFilter === 'rejected'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/80 hover:bg-rose-100'
              }`}
            >
              <Ban size={14} />
              <span>رد شده ({toPersianDigits(claimCounts.rejected)})</span>
            </button>
          )}

          {claimCounts.cancelled > 0 && (
            <button
              type="button"
              onClick={() => {
                h.select()
                setClaimStatusFilter('cancelled')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
                claimStatusFilter === 'cancelled'
                  ? 'bg-slate-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 hover:bg-slate-200'
              }`}
            >
              <Ban size={14} />
              <span>لغو شده ({toPersianDigits(claimCounts.cancelled)})</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
          <button
            type="button"
            onClick={() => {
              h.select()
              setCompanyTierFilter('all')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              companyTierFilter === 'all'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>همه شرکت‌ها ({toPersianDigits(companyCounts.all)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setCompanyTierFilter('supplementary')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              companyTierFilter === 'supplementary'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200/80 hover:bg-blue-100'
            }`}
          >
            <Shield size={14} />
            <span>بیمه تکمیلی ({toPersianDigits(companyCounts.supplementary)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setCompanyTierFilter('primary')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              companyTierFilter === 'primary'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border border-purple-200/80 hover:bg-purple-100'
            }`}
          >
            <Building2 size={14} />
            <span>بیمه پایه درمان ({toPersianDigits(companyCounts.primary)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.select()
              setCompanyTierFilter('active')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              companyTierFilter === 'active'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle2 size={14} />
            <span>فعال ({toPersianDigits(companyCounts.active)})</span>
          </button>

          {companyCounts.inactive > 0 && (
            <button
              type="button"
              onClick={() => {
                h.select()
                setCompanyTierFilter('inactive')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
                companyTierFilter === 'inactive'
                  ? 'bg-slate-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 hover:bg-slate-200'
              }`}
            >
              <span>غیرفعال ({toPersianDigits(companyCounts.inactive)})</span>
            </button>
          )}
        </div>
      )}

      {/* Main Filter & ViewMode Toolbar */}
      <Card className="p-2.5 sm:p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`relative flex-1 min-w-[200px] ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={activeTab === 'companies' ? 'جستجوی شرکت‌های بیمه' : 'جستجوی مطالبات بیمه'}
              placeholder={
                activeTab === 'companies'
                  ? 'جستجوی نام، کد، تلفن یا نشانی شرکت بیمه...'
                  : 'جستجوی نام بیمار، شماره پرونده #، شرکت بیمه یا یادداشت...'
              }
              className="w-full pr-10 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setShowMobileSearch((v) => !v)
            }}
            aria-label="جستجو"
            aria-expanded={showMobileSearch}
            className={`sm:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale touch-manipulation ${
              showMobileSearch || searchQuery
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search size={17} />
          </button>

          {/* Dual View Modes Toggler: Grid vs Table */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              aria-label="نمای کارتی"
              title="نمای کارتی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              aria-label="نمای جدولی"
              title="نمای جدولی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </Card>

      {/* Floot Section Subheader */}
      <div
        data-testid="floot-insurance-section-header"
        className="flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>{activeTab === 'claims' ? 'پرونده‌های خسارت بیمه' : 'شرکت‌های بیمه‌گر طرف قرارداد'}</span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
              {toPersianDigits(activeTab === 'claims' ? filteredClaims.length : filteredCompanies.length)} مورد
            </span>
          </h2>
          <button
            type="button"
            data-testid="insurance-quick-add"
            onClick={activeTab === 'claims' ? openCreateClaim : openCreateCompany}
            className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-black flex items-center gap-1 cursor-pointer press-scale"
          >
            <Plus size={13} strokeWidth={2.6} />
            <span>+ افزودن</span>
          </button>
        </div>
      </div>

      {/* Tab: Companies */}
      {activeTab === 'companies' && (
        <div>
          {filteredCompanies.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<Building2 size={56} />}
                title="شرکت بیمه‌ای یافت نشد"
                description={
                  searchQuery ? 'هیچ شرکت بیمه‌ای با این مشخصات یافت نشد' : 'برای افزودن شرکت بیمه جدید کلیک کنید'
                }
                action={
                  <Button size="sm" onClick={openCreateCompany}>
                    <Plus size={16} /> افزودن شرکت
                  </Button>
                }
              />
            </Card>
          ) : viewMode === 'table' ? (
            renderCompaniesTable()
          ) : (
            renderCompaniesGrid()
          )}
        </div>
      )}

      {/* Tab: Claims */}
      {activeTab === 'claims' && (
        <div className="space-y-6">
          {filteredClaims.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<FileText size={56} />}
                title="ادعایی یافت نشد"
                description={searchQuery ? 'هیچ ادعای بیمه‌ای با این مشخصات یافت نشد' : 'برای ثبت ادعای جدید کلیک کنید'}
                action={
                  <Button size="sm" onClick={openCreateClaim}>
                    <Plus size={16} /> افزودن ادعا
                  </Button>
                }
              />
            </Card>
          ) : viewMode === 'table' ? (
            renderClaimsTable()
          ) : (
            renderClaimsGrid()
          )}

          {/* Claims Distribution Analytics Card */}
          {claimsByStatusChart.length > 0 && (
            <Card className="p-5 border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Percent size={18} className="text-teal-600" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    توزیع آماری ادعاهای بیمه بر اساس وضعیت
                  </h3>
                </div>
                <span className="text-2xs text-slate-400">مجموع: {toPersianDigits(claims.length)} فقره</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="md:col-span-1 h-56 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={claimsByStatusChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={75}
                        innerRadius={45}
                        paddingAngle={3}
                        label={(entry: any) => `${toPersianDigits(entry.value)}`}
                      >
                        {claimsByStatusChart.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <RTooltip
                        formatter={(v: number) => formatNumber(v)}
                        contentStyle={{
                          direction: 'rtl',
                          fontSize: 12,
                          borderRadius: 12,
                          border: 'none',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {claimsByStatusChart.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/40"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="text-2xs font-medium text-slate-700 dark:text-slate-300 truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono">
                        {toPersianDigits(item.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Company Wizard */}
      <Wizard
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title={editingCompany ? 'ویرایش شرکت بیمه' : 'شرکت بیمه جدید'}
        step={companyWizardStep}
        onStepChange={setCompanyWizardStep}
        onFinish={handleSaveCompany}
        finishLabel={editingCompany ? 'ذخیره' : 'افزودن'}
        saving={savingCompany}
        steps={[
          {
            label: 'مشخصات',
            validate: () => (!companyForm.name.trim() ? 'نام شرکت الزامی است' : null),
            content: (
              <>
                <Input
                  label="نام شرکت *"
                  value={companyForm.name}
                  onChange={(v) => setCompanyForm((p) => ({ ...p, name: v }))}
                  placeholder="نام شرکت بیمه"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="کد"
                    value={companyForm.code}
                    onChange={(v) => setCompanyForm((p) => ({ ...p, code: v }))}
                    placeholder="کد شرکت"
                    dir="ltr"
                  />
                  <Input
                    label="تلفن"
                    value={companyForm.phone}
                    onChange={(v) => setCompanyForm((p) => ({ ...p, phone: v }))}
                    placeholder="تلفن"
                    dir="ltr"
                  />
                </div>
                <Input
                  label="آدرس"
                  value={companyForm.address}
                  onChange={(v) => setCompanyForm((p) => ({ ...p, address: v }))}
                  placeholder="آدرس"
                />
              </>
            ),
          },
          {
            label: 'پوشش و وضعیت',
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="درصد پوشش"
                    value={companyForm.coverage_percentage}
                    onChange={(v) => setCompanyForm((p) => ({ ...p, coverage_percentage: v }))}
                    placeholder="مثال: 70"
                    dir="ltr"
                  />
                  <Input
                    label="درصد تخفیف"
                    value={companyForm.discount_percentage}
                    onChange={(v) => setCompanyForm((p) => ({ ...p, discount_percentage: v }))}
                    placeholder="مثال: 20"
                    dir="ltr"
                  />
                </div>
                <Select
                  label="سطح و نوع بیمه"
                  value={companyForm.tier}
                  onChange={(v) => setCompanyForm((p) => ({ ...p, tier: v }))}
                  options={[
                    { value: 'supplementary', label: 'بیمه تکمیلی (ایران، دانا، البرز و...)' },
                    { value: 'primary', label: 'بیمه پایه (تامین اجتماعی، سلامت، نیروهای مسلح)' },
                  ]}
                />
                <Select
                  label="وضعیت"
                  value={companyForm.is_active}
                  onChange={(v) => setCompanyForm((p) => ({ ...p, is_active: v }))}
                  options={[
                    { value: 'true', label: 'فعال' },
                    { value: 'false', label: 'غیرفعال' },
                  ]}
                />
              </>
            ),
          },
        ]}
      />

      {/* Claim Wizard */}
      <Wizard
        open={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        title={editingClaim ? 'ویرایش ادعا' : 'ادعای بیمه جدید'}
        step={claimWizardStep}
        onStepChange={setClaimWizardStep}
        onFinish={handleSaveClaim}
        finishLabel={editingClaim ? 'ذخیره' : 'افزودن'}
        saving={savingClaim}
        steps={[
          {
            label: 'بیمار و شرکت',
            validate: () =>
              !claimForm.patient_id
                ? 'انتخاب بیمار الزامی است'
                : !claimForm.company_id
                  ? 'انتخاب شرکت بیمه الزامی است'
                  : null,
            content: (
              <>
                <PatientSelect
                  required
                  value={claimForm.patient_id}
                  onChange={(v) => setClaimForm((p) => ({ ...p, patient_id: v }))}
                  patients={patients}
                />
                <Select
                  label="شرکت بیمه *"
                  value={claimForm.company_id}
                  onChange={(v) => setClaimForm((p) => ({ ...p, company_id: v }))}
                  options={companies.map((c) => ({ value: c.id, label: c.name }))}
                  placeholder="انتخاب شرکت"
                />
              </>
            ),
          },
          {
            label: 'مبلغ و وضعیت',
            validate: () => (!claimForm.amount || Number(claimForm.amount) <= 0 ? 'مبلغ ادعا الزامی است' : null),
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="مبلغ ادعا *"
                    value={claimForm.amount}
                    onChange={(v) => setClaimForm((p) => ({ ...p, amount: v }))}
                    placeholder="مبلغ"
                    dir="ltr"
                  />
                  <Input
                    label="مبلغ تایید شده"
                    value={claimForm.approved_amount}
                    onChange={(v) => setClaimForm((p) => ({ ...p, approved_amount: v }))}
                    placeholder="مبلغ تایید شده"
                    dir="ltr"
                  />
                </div>
                <Select
                  label="وضعیت"
                  value={claimForm.status}
                  onChange={(v) => setClaimForm((p) => ({ ...p, status: v }))}
                  options={claimStatuses.map((s) => ({ value: s.value, label: s.label }))}
                />
              </>
            ),
          },
          {
            label: 'یادداشت',
            content: (
              <Textarea
                label="یادداشت"
                value={claimForm.notes}
                onChange={(v) => setClaimForm((p) => ({ ...p, notes: v }))}
                placeholder="یادداشت..."
                rows={3}
              />
            ),
          },
        ]}
      />

      {ConfirmActionModal}

      <DentifyProTariffBookletModal
        open={tariffBookletOpen}
        onClose={() => setTariffBookletOpen(false)}
      />
      <DentifyProDisketteExportModal
        open={disketteModalOpen}
        onClose={() => setDisketteModalOpen(false)}
        claims={filteredClaims}
        companyName={selectedCompanyPill === 'همه' ? 'همه شرکت‌های طرف قرارداد' : selectedCompanyPill}
      />
    </div>
  )
}
