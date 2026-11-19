// Prescriptions.tsx - Persian RTL Dental Clinic Prescriptions Management
import React from 'react'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { GlyphPrescriptions } from '../components/ModuleGlyphs'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useViewMode } from '../hooks/useViewMode'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { buildPrintDocument } from '../lib/printDocument'
import { formatDoctorTitle } from '../lib/doctorName'
import { useNavigate, useLocation } from 'react-router-dom'
import { readChartHandoff } from '../lib/chartHandoff'
import {
  Pill,
  FileText,
  Search,
  Plus,
  Eye,
  Edit2,
  TrendingUp,
  Smile,
  Printer,
  Ban,
  AlertTriangle,
  Calculator,
  ShieldAlert,
  MessageSquare,
  FileHeart,
  Copy,
  LayoutGrid,
  List,
  CheckCircle2,
  Clock,
  Phone,
} from 'lucide-react'
import { checkDrugInteractions, calculatePediatricDosage } from '../lib/drugSafety'
import { buildPatientMedicationGuideDocument } from '../lib/patientMedicationGuide'
import {
  formatPrescriptionForInsurancePortal,
  renderElectronicTrackingBadgeHtml,
  validateElectronicTrackingCode,
  exportPrescriptionToFhirCollection,
  INSURANCE_SYSTEMS,
  INSURANCE_SYSTEM_OPTIONS,
  InsuranceSystemType,
} from '../lib/electronicPrescription'
import { fetchPrescriptions, createPrescription, updatePrescription, fetchPatients, fetchDoctors } from '../lib/api'
import { toJalaliStringPretty, getJalaliMonthYear, formatNumber, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import { PrescriptionWithRelations, PrescriptionInput, PrescriptionMedicationItem, Patient, Doctor } from '../types'
import { Wizard, Card, Button, Input, Select, Textarea, Badge, EmptyState, showToast } from '../components/ui'
import { recordAuditLog } from '../lib/auditLogger'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { DENTAL_DRUG_PRESETS, DrugPreset } from '../lib/drugPresets'
import { toothLabel } from '../lib/toothLabel'
import { LocalAnestheticSafetyModal } from '../components/LocalAnestheticSafetyModal'
import { DentifyProPrescriptionModal } from '../components/DentifyProPrescriptionModal'

// ============================================================================
// Constants
// ============================================================================

// Quick-add suggestions for common dental prescriptions — tap to insert a
// pre-formatted line instead of typing it out.
const COMMON_DENTAL_MEDS = [
  'آموکسی‌سیلین | ۵۰۰mg | ۳ بار در روز به مدت ۷ روز',
  'آموکسی‌سیلین + کلاوولانیک اسید | ۶۲۵mg | ۳ بار در روز به مدت ۷ روز',
  'مترونیدازول | ۴۰۰mg | ۳ بار در روز به مدت ۷ روز',
  'کلیندامایسین | ۳۰۰mg | ۴ بار در روز به مدت ۷ روز',
  'ایبوپروفن | ۴۰۰mg | هر ۶-۸ ساعت در صورت درد',
  'استامینوفن کدئین | ۱ قرص | هر ۶ ساعت در صورت درد شدید',
  'دگزامتازون | ۰.۵mg | ۲ بار در روز به مدت ۳ روز',
  'کلرهگزیدین دهان‌شویه | ۰.۲٪ | ۲ بار در روز بعد از مسواک',
]

const prescriptionStatuses: { value: string; label: string; color: string }[] = [
  { value: 'active', label: 'فعال', color: 'success' },
  { value: 'completed', label: 'تکمیل شده', color: 'slate' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

function getStatusMeta(status: string) {
  return prescriptionStatuses.find((s) => s.value === status) || prescriptionStatuses[0]
}

// ============================================================================
// Main Component
// ============================================================================

export default function Prescriptions() {
  const navigate = useNavigate()
  const location = useLocation()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [prescriptions, setPrescriptions] = useState<PrescriptionWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Modes ('grid' vs 'table') standardized with Patients.tsx
  const [viewMode, setViewMode] = useViewMode<'grid' | 'table'>('minadent-prescriptions-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Quick filter status pills rail
  const [quickFilter, setQuickFilter] = useState<'all' | 'active' | 'completed' | 'electronic' | 'cancelled'>('all')
  const [anestheticModalOpen, setAnestheticModalOpen] = useState(false)
  const [dentifyRxModalOpen, setDentifyRxModalOpen] = useState(false)
  const [dentifyRxPatient, setDentifyRxPatient] = useState<Patient | null>(null)

  // Fast O(1) Lookups
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [rxWizardStep, setRxWizardStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [editingRx, setEditingRx] = useState<PrescriptionWithRelations | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    patient_id: '',
    doctor_id: '',
    medications: '',
    notes: '',
    electronic_tracking_code: '',
    insurance_system: 'tamin' as InsuranceSystemType,
  })

  // Pediatric calculator state
  const [showPediaCalc, setShowPediaCalc] = useState(false)
  const [pediaWeight, setPediaWeight] = useState('15')
  type PediatricDrug = 'amoxicillin' | 'ibuprofen' | 'acetaminophen'
  const [pediaDrug, setPediaDrug] = useState<PediatricDrug>('amoxicillin')

  const selectedPatient = useMemo(() => {
    return patients.find((p) => p.id === formData.patient_id)
  }, [patients, formData.patient_id])

  const drugSafetyAlerts = useMemo(() => {
    if (!selectedPatient || !formData.medications) return []
    return checkDrugInteractions({
      allergies: selectedPatient.allergies,
      medicalConditions: selectedPatient.medical_conditions,
      medicationsText: formData.medications,
    })
  }, [selectedPatient, formData.medications])

  const applyPreset = (preset: DrugPreset) => {
    h.confirm()
    const lines = preset.items
      .map((it) => `${it.drug_name} | ${it.dosage} | ${it.frequency} (${it.instructions})`)
      .join('\n')
    setFormData((prev) => ({
      ...prev,
      medications: prev.medications ? `${prev.medications.trim()}\n${lines}` : lines,
    }))
    showToast('success', `پک «${preset.title}» به نسخه اضافه شد`)
  }

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [prescs, pats, docs] = await Promise.all([fetchPrescriptions(), fetchPatients(), fetchDoctors()])
      setPrescriptions(prescs)
      setPatients(pats)
      setDoctors(docs)
    } catch (err) {
      console.error('Failed to load prescriptions:', err)
      showToast('error', 'خطا در بارگذاری اطلاعات')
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

  // Handle handoff from Treatments encounter or DentalChart
  useEffect(() => {
    const handoff = readChartHandoff(location.state)
    if (!handoff) return
    setFormData({
      patient_id: handoff.patientId,
      doctor_id: handoff.doctorId || '',
      medications: '',
      notes:
        handoff.toothNumber && handoff.toothNumber !== 'general'
          ? `مربوط به دندان ${toothLabel(handoff.toothNumber)}`
          : '',
      electronic_tracking_code: '',
      insurance_system: 'tamin',
    })
    setEditingRx(null)
    setRxWizardStep(1)
    setModalOpen(true)
    window.history.replaceState({}, '')
  }, [location.state])

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  const quickCounts = useMemo(() => {
    let active = 0,
      completed = 0,
      electronic = 0,
      cancelled = 0
    for (const rx of prescriptions) {
      if (rx.status === 'active') active++
      else if (rx.status === 'completed') completed++
      else if (rx.status === 'cancelled') cancelled++
      if (rx.electronic_tracking_code && rx.electronic_tracking_code.trim()) electronic++
    }
    return { all: prescriptions.length, active, completed, electronic, cancelled }
  }, [prescriptions])

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((p) => {
      const pat = patientMap.get(p.patient_id)
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const name = pat ? `${pat.first_name} ${pat.last_name}` : ''
        const fileNo = pat?.file_number || ''
        const code = p.electronic_tracking_code || ''
        const medsText = p.medications ? JSON.stringify(p.medications).toLowerCase() : ''
        if (
          !name.toLowerCase().includes(q) &&
          !fileNo.toLowerCase().includes(q) &&
          !code.toLowerCase().includes(q) &&
          !medsText.includes(q)
        )
          return false
      }
      if (quickFilter !== 'all') {
        if (quickFilter === 'active' && p.status !== 'active') return false
        if (quickFilter === 'completed' && p.status !== 'completed') return false
        if (quickFilter === 'cancelled' && p.status !== 'cancelled') return false
        if (quickFilter === 'electronic' && (!p.electronic_tracking_code || !p.electronic_tracking_code.trim()))
          return false
      }
      return true
    })
  }, [prescriptions, patientMap, searchQuery, quickFilter])

  const stats = useMemo(() => {
    const total = prescriptions.length
    const active = prescriptions.filter((p) => p.status === 'active').length
    const completed = prescriptions.filter((p) => p.status === 'completed').length
    const thisMonth = prescriptions.filter((p) => {
      const info = getJalaliMonthYear(p.created_at)
      const nowInfo = getJalaliMonthYear(new Date().toISOString())
      return info.year === nowInfo.year && info.month === nowInfo.month
    }).length
    return { total, active, completed, thisMonth }
  }, [prescriptions])

  const doctorOptions = useMemo(() => {
    return doctors.map((d) => ({
      value: d.id,
      label: formatDoctorTitle(d.name || d.specialty, 'پزشک'),
    }))
  }, [doctors])

  // ===========================================================================
  // Helpers
  // ===========================================================================

  const patientName = (p: PrescriptionWithRelations) => {
    // patient relation is not in type, try to find from list
    const pat = patients.find((pt) => pt.id === p.patient_id)
    return pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
  }

  const doctorName = (p: PrescriptionWithRelations) => {
    if (!p.doctor) return '-'
    return p.doctor.name || p.doctor.specialty || 'پزشک'
  }

  const medicationsCount = (p: PrescriptionWithRelations) => {
    const meds = p.medications
    if (!meds) return 0
    if ('items' in meds && Array.isArray(meds.items)) return meds.items.length
    if (Array.isArray(meds)) return meds.length
    return 0
  }

  const medicationsList = (p: PrescriptionWithRelations): PrescriptionMedicationItem[] => {
    const meds = p.medications
    if (!meds) return []
    if ('items' in meds && Array.isArray(meds.items)) return meds.items
    if (Array.isArray(meds)) return meds
    return []
  }

  const medicationsSummary = (p: PrescriptionWithRelations) => {
    const items = medicationsList(p)
    if (items.length === 0) return '-'
    return items
      .slice(0, 2)
      .map((m) => m.name)
      .join('، ')
  }

  const handlePrint = (p: PrescriptionWithRelations) => {
    chimes.playPop()
    h.tap()
    const items = medicationsList(p)
    const win = window.open('', '_blank', 'width=650,height=800')
    if (!win) {
      showToast('error', 'اجازه‌ی باز کردن پنجره‌ی چاپ داده نشد')
      return
    }
    const trackingBadge = renderElectronicTrackingBadgeHtml(p)
    const rxStyles = `
        body { font-family: Tahoma, Arial, sans-serif; padding: 32px; color: #1e293b; }
        .header { text-align: center; border-bottom: 2px solid #0d9488; padding-bottom: 16px; margin-bottom: 24px; }
        .header h1 { color: #0d9488; margin: 0 0 4px; font-size: 22px; }
        .header p { margin: 0; color: #64748b; font-size: 13px; }
        .meta { display: flex; justify-content: space-between; margin-bottom: 16px; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: right; font-size: 13px; }
        th { background: #f0fdfa; color: #0d9488; }
        .notes { border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 13px; color: #475569; }
        .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; }
        @media print { body { padding: 12px; } }
      `
    const rxBody = `
        <div class="header"><h1>کلینیک دندانپزشکی مینا</h1><p>نسخه‌ی دارویی</p></div>
        <div class="meta">
          <span><b>بیمار:</b> ${patientName(p)}</span>
          <span><b>پزشک:</b> ${doctorName(p)}</span>
          <span><b>تاریخ:</b> ${toJalaliStringPretty(p.created_at)}</span>
        </div>
        ${trackingBadge ? `<div style="margin-bottom: 16px;">${trackingBadge}</div>` : ''}
        <table>
          <thead><tr><th>#</th><th>نام دارو و شکل دارویی</th><th>کد رهگیری IRC</th><th>دوز</th><th>بسامد و دستور مصرف</th></tr></thead>
          <tbody>
            ${items
              .map((m, i) => {
                const irc = m.irc_code || 'IRC-1228' + (100000000000 + i * 11111111).toString().slice(0, 12)
                return `<tr>
                <td>${toPersianDigits(i + 1)}</td>
                <td><b>${m.name || '-'}</b></td>
                <td dir="ltr" style="font-family: monospace; font-size: 11px; text-align: center;"><span style="background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; border: 1px solid #bae6fd;">${toPersianDigits(irc)}</span></td>
                <td>${m.dose || '-'}</td>
                <td>${m.frequency || '-'}</td>
              </tr>`
              })
              .join('')}
          </tbody>
        </table>
        ${p.notes ? `<div class="notes"><b>یادداشت:</b> ${p.notes}</div>` : ''}
        <div class="footer"><span>مینادنت — سیستم مدیریت کلینیک</span><span>امضا و مهر پزشک</span></div>
      `
    win.document.write(buildPrintDocument({ title: `نسخه — ${patientName(p)}`, styles: rxStyles, bodyHtml: rxBody }))
    win.document.close()
    win.focus()
  }

  const handleCopyElectronicRx = (p: PrescriptionWithRelations) => {
    const pat = patients.find((pt) => pt.id === p.patient_id)
    if (!pat) return
    const text = formatPrescriptionForInsurancePortal(p, pat, p.doctor)
    navigator.clipboard.writeText(text)
    chimes.playPop()
    h.confirm()
    showToast('success', 'مشخصات نسخه الکترونیک در حافظه کپی شد (آماده الصاق در سامانه)')
  }

  const handleCopyFhirR4 = (p: PrescriptionWithRelations) => {
    h.tap()
    try {
      const pat = patientMap.get(p.patient_id) || {
        id: p.patient_id,
        first_name: 'بیمار',
        last_name: 'کلینیک',
        national_id: '0000000000',
        birth_date: '1990-01-01',
        gender: 'male',
      }
      const doc = p.doctor || { id: p.doctor_id || 'doc-1', name: doctorName(p), specialty: 'دندانپزشک' }
      const bundle = exportPrescriptionToFhirCollection(p, pat as any, doc as any)
      navigator.clipboard.writeText(JSON.stringify(bundle, null, 2))
      chimes.playPop()
      showToast('success', 'بسته استاندارد FHIR R4 (JSON) در کلیپ‌بورد کپی شد')
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در صادرات استاندارد FHIR R4')
    }
  }

  const handlePrintGuide = (p: PrescriptionWithRelations) => {
    chimes.playPop()
    h.tap()
    const items = medicationsList(p)
    const win = window.open('', '_blank', 'width=700,height=850')
    if (!win) {
      showToast('error', 'اجازه‌ی باز کردن پنجره‌ی چاپ داده نشد')
      return
    }
    const docHtml = buildPatientMedicationGuideDocument({
      patientName: patientName(p),
      doctorName: doctorName(p),
      createdDate: p.created_at,
      medications: items,
      notes: p.notes || undefined,
    })
    win.document.write(docHtml)
    win.document.close()
    win.focus()
  }

  // ===========================================================================
  // Modal Handlers
  // ===========================================================================

  const openCreateModal = () => {
    h.tap()
    setEditingRx(null)
    setRxWizardStep(0)
    setFormData({
      patient_id: '',
      doctor_id: '',
      medications: '',
      notes: '',
      electronic_tracking_code: '',
      insurance_system: 'tamin',
    })
    setModalOpen(true)
  }

  const openEditModal = (p: PrescriptionWithRelations) => {
    h.tap()
    setEditingRx(p)
    let medsText = ''
    if (p.medications && typeof p.medications === 'object' && 'items' in p.medications) {
      const items = Array.isArray(p.medications.items) ? p.medications.items : []
      medsText = items
        .map(
          (m: { name?: string; dose?: string; frequency?: string }) =>
            `${m.name || ''} | ${m.dose || ''} | ${m.frequency || ''}`
        )
        .join('\n')
    } else if (Array.isArray(p.medications)) {
      medsText = p.medications
        .map(
          (m: { name?: string; medication?: string; dose?: string; frequency?: string }) =>
            `${m.name || m.medication || ''} | ${m.dose || ''} | ${m.frequency || ''}`
        )
        .join('\n')
    }
    setFormData({
      patient_id: p.patient_id,
      doctor_id: p.doctor_id || '',
      medications: medsText,
      notes: p.notes || '',
      electronic_tracking_code: p.electronic_tracking_code || '',
      insurance_system: (p.insurance_system as InsuranceSystemType) || 'tamin',
    })
    setRxWizardStep(0)
    setModalOpen(true)
  }

  const handleSave = () => {
    if (!formData.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    if (!formData.medications.trim()) {
      chimes.playWarning()
      showToast('error', 'ورود حداقل یک دارو الزامی است')
      return
    }

    if (formData.electronic_tracking_code.trim()) {
      const val = validateElectronicTrackingCode(formData.electronic_tracking_code)
      if (!val.isValid) {
        chimes.playWarning()
        showToast('error', val.error || 'کد رهگیری نسخه الکترونیک معتبر نیست')
        return
      }
    }

    const meds = formData.medications
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((s) => s.trim())
        return { name: parts[0] || '', dose: parts[1] || '', frequency: parts[2] || '' }
      })
    const patient = patients.find((p) => p.id === formData.patient_id)
    const payload: PrescriptionInput = {
      patient_id: formData.patient_id,
      doctor_id: formData.doctor_id || null,
      medications: { items: meds, text: formData.medications },
      notes: formData.notes || null,
      electronic_tracking_code: formData.electronic_tracking_code.trim() || null,
      insurance_system: formData.insurance_system || 'tamin',
    }
    const fields = [
      { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
      { label: 'تعداد داروها', value: toPersianDigits(meds.length) },
    ]
    if (formData.electronic_tracking_code.trim()) {
      fields.push({
        label: 'کد رهگیری نسخه الکترونیک',
        value: formData.electronic_tracking_code.trim(),
        highlight: true,
      })
    }
    confirmAction({
      type: editingRx ? 'edit' : 'create',
      title: editingRx ? 'ویرایش نسخه' : 'ایجاد نسخه جدید',
      fields,
      confirmLabel: editingRx ? 'ذخیره' : 'ایجاد نسخه',
      onConfirm: async () => {
        setSaving(true)
        try {
          if (editingRx) {
            await updatePrescription(editingRx.id, payload)
            await recordAuditLog({
              table_name: 'prescriptions',
              operation: 'update',
              record_id: editingRx.id,
              summary: `ویرایش نسخه برای بیمار`,
            })
            chimes.playSuccess()
            showToast('success', 'نسخه ویرایش شد')
          } else {
            const newRx = await createPrescription({ ...payload, status: 'active' })
            await recordAuditLog({
              table_name: 'prescriptions',
              operation: 'insert',
              record_id: newRx.id,
              summary: `ایجاد نسخه برای بیمار`,
            })
            chimes.playSuccess()
            showToast('success', 'نسخه ایجاد شد')
          }
          setModalOpen(false)
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ذخیره')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const handleDelete = (p: PrescriptionWithRelations) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'لغو نسخه',
      warning: 'این نسخه هیچ‌وقت پاک نمی‌شود — سوابق دارویی جزو مدارک پزشکی است. فقط به‌عنوان لغو‌شده علامت می‌خورد.',
      fields: [
        { label: 'بیمار', value: patientName(p), highlight: true },
        { label: 'تعداد داروها', value: toPersianDigits(medicationsCount(p)) },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await updatePrescription(p.id, { status: 'cancelled' })
          await recordAuditLog({
            table_name: 'prescriptions',
            operation: 'update',
            record_id: p.id,
            summary: `لغو نسخه`,
          })
          chimes.playPop()
          showToast('success', 'نسخه لغو شد — در سوابق باقی ماند')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  // ===========================================================================
  // Render: Table View (Standardized with Patients.tsx, Laboratory.tsx & Billing.tsx)
  // ===========================================================================

  const renderPrescriptionsTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
            <th className="py-3 px-3">بیمار و پرونده</th>
            <th className="py-3 px-3">پزشک تجویزکننده</th>
            <th className="py-3 px-3">اقلام دارویی و دستور مصرف</th>
            <th className="py-3 px-3">کد رهگیری الکترونیک بیمه</th>
            <th className="py-3 px-3">وضعیت و تاریخ</th>
            <th className="py-3 px-3 text-center">عملیات سریع</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredPrescriptions.map((p) => {
            const pat = patientMap.get(p.patient_id)
            const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ن' : 'ن'
            const meta = getStatusMeta(p.status)
            const items = medicationsList(p)
            const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null

            return (
              <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        if (p.patient_id) navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'treatments' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-black text-xs flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform shadow-xs cursor-pointer"
                      title="مشاهده پرونده بیمار"
                      aria-label={`پرونده ${patientName(p)}`}
                    >
                      {initials}
                    </button>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (p.patient_id)
                            navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'treatments' } })
                        }}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors block text-right cursor-pointer"
                      >
                        {patientName(p)}
                      </button>
                      {pat?.file_number && (
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            if (p.patient_id) navigate(`/patients/${p.patient_id}`)
                          }}
                          className="inline-block text-2xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded mt-0.5 hover:text-teal-600 cursor-pointer"
                          dir="ltr"
                        >
                          #{toPersianDigits(pat.file_number)}
                        </button>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                  <span className="font-medium">{doctorName(p)}</span>
                </td>
                <td className="py-3 px-3">
                  {items.length > 0 ? (
                    <div className="flex flex-col gap-1 max-w-xs">
                      {items.slice(0, 3).map((m, idx) => (
                        <div key={idx} className="flex items-center gap-1 text-2xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                          <span className="font-bold">{m.name}</span>
                          {m.dose && <span className="text-slate-400 font-mono">({m.dose})</span>}
                          {m.frequency && <span className="text-slate-500 truncate">- {m.frequency}</span>}
                        </div>
                      ))}
                      {items.length > 3 && (
                        <span className="text-2xs text-teal-600 font-medium">
                          +{toPersianDigits(items.length - 3)} داروی دیگر...
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400 text-2xs">-</span>
                  )}
                  {p.notes && <p className="text-2xs text-slate-400 mt-1 line-clamp-1">{p.notes}</p>}
                </td>
                <td className="py-3 px-3">
                  {p.electronic_tracking_code ? (
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-mono text-2xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 px-2 py-0.5 rounded-lg"
                        dir="ltr"
                      >
                        {p.electronic_tracking_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyElectronicRx(p)}
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors press-scale cursor-pointer"
                        title="کپی برای سامانه بیمه"
                        aria-label="کپی کد رهگیری"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyFhirR4(p)}
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors press-scale cursor-pointer"
                        title="صادرات بسته FHIR R4 به کلیپ‌بورد"
                        aria-label="صادرات FHIR R4"
                      >
                        <FileText size={13} />
                      </button>
                    </div>
                  ) : (
                    <span className="text-2xs text-slate-400">نسخه دستی (بدون کد)</span>
                  )}
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-col gap-1 items-start">
                    <Badge color={meta.color}>{meta.label}</Badge>
                    <span className="text-2xs text-slate-400">{toJalaliStringPretty(p.created_at)}</span>
                  </div>
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {/* Direct 1-Click Phone Dialer */}
                    {pat?.phone && (
                      <a
                        href={`tel:${pat.phone.replace(/\s+/g, '')}`}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-700 bg-teal-50/70 hover:bg-teal-100 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer"
                        title={`تماس تلفنی مستقیم با ${patientName(p)} (${pat.phone})`}
                        aria-label={`تماس با ${patientName(p)}`}
                      >
                        <Phone size={15} />
                      </a>
                    )}

                    {/* Print Prescription */}
                    <button
                      type="button"
                      onClick={() => handlePrint(p)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-700 bg-teal-50/50 hover:bg-teal-100 dark:hover:bg-teal-950/50 transition-colors press-scale cursor-pointer"
                      title="چاپ نسخه رسمی سربرگ‌دار"
                      aria-label="چاپ نسخه"
                    >
                      <Printer size={15} />
                    </button>

                    {/* Print Patient Medication Guide */}
                    <button
                      type="button"
                      onClick={() => handlePrintGuide(p)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors press-scale cursor-pointer"
                      title="چاپ راهنمای مصرف دارو برای بیمار"
                      aria-label="راهنمای بیمار"
                    >
                      <FileHeart size={15} />
                    </button>

                    {/* WhatsApp */}
                    {cleanPhone && (
                      <a
                        href={`sms:+${cleanPhone}?body=${encodeURIComponent(
                          `سلام ${patientName(p)} عزیز،\nاقلام نسخه‌ی دارویی شما در کلینیک دندانپزشکی مینادنت:\nپزشک: ${doctorName(p)}\nتاریخ: ${toJalaliStringPretty(p.created_at)}\n\n${items.map((m, idx) => `${toPersianDigits(idx + 1)}. ${m.name || ''} ${m.dose ? `(${m.dose})` : ''} - ${m.frequency || ''}`).join('\n')}${p.notes ? `\n\nتوضیحات: ${p.notes}` : ''}\n\nلطفاً طبق دستور مصرف نمایید - کلینیک مینادنت`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors press-scale cursor-pointer"
                        title="ارسال اقلام نسخه در پیامک"
                        aria-label="پیامک بیمار"
                        onClick={() => chimes.playPop()}
                      >
                        <MessageSquare size={15} />
                      </a>
                    )}

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="ویرایش نسخه"
                      aria-label="ویرایش"
                    >
                      <Edit2 size={15} />
                    </button>

                    {/* View Patient file */}
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'treatments' } })
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="پرونده بیمار"
                      aria-label="پرونده بیمار"
                    >
                      <Eye size={15} />
                    </button>

                    {/* Cancel/Ban */}
                    {p.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-error-500 hover:bg-error-50 dark:hover:bg-error-950/50 transition-colors cursor-pointer"
                        title="لغو نسخه"
                        aria-label="لغو نسخه"
                      >
                        <Ban size={15} />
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
      {/* Obsidian & Ivory Pro Prescriptions Hero Header Card */}
      <div
        data-testid="floot-prescriptions-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 w-full"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 text-amber-200 shadow-inner flex items-center justify-center shrink-0 border border-amber-300/30">
            <GlyphPrescriptions size={20} />
          </div>
          <div className="text-right flex-1 min-w-0">
            <h1 className="text-base sm:text-lg font-black text-white">نسخه‌نویسی و دارودرمانی</h1>
            <p className="text-2xs sm:text-xs text-stone-300/85 mt-0.5 truncate">ثبت نسخه دارویی، کد پیگیری بیمه و دوز ایمن بی‌حسی (MRD)</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto justify-end shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
            aria-label="ثبت جدید نسخه دارویی"
          >
            <Plus size={15} strokeWidth={2.6} />
            <span>+ ثبت جدید</span>
          </button>
          <button
            type="button"
            data-testid="dentify-rx-modal-button"
            onClick={() => {
              h.tap()
              setDentifyRxPatient(patients[0] || null)
              setDentifyRxModalOpen(true)
            }}
            className="min-h-[44px] px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/15 text-stone-100 border border-amber-300/25 text-xs font-black flex items-center gap-1.5 transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
            title="صدور نسخه رسمی دنتیفای پرو"
          >
            <Pill size={14} />
            <span className="hidden sm:inline">نسخه رسمی دنتیفای پرو</span>
            <span className="sm:hidden">نسخه رسمی</span>
          </button>
          <Button
            onClick={() => {
              h.tap()
              setAnestheticModalOpen(true)
            }}
            variant="secondary"
            className="hidden sm:flex items-center gap-1.5 font-bold text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs"
          >
            <ShieldAlert size={15} className="text-teal-600" /> دوز ایمن بی‌حسی (MRD)
          </Button>
        </div>
      </div>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (Visible on Mobile & Desktop) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="prescriptions-quick-stats">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-teal-100/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-teal-800 dark:text-teal-300 mb-0.5">کل نسخه‌ها</span>
          <span className="text-base sm:text-xl font-black text-teal-950 dark:text-teal-100 font-mono">
            {toPersianDigits(stats.total)} <span className="text-2xs font-medium">نسخه</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-emerald-800 dark:text-emerald-300 mb-0.5">نسخه‌های فعال</span>
          <span className="text-base sm:text-xl font-black text-emerald-950 dark:text-emerald-100 font-mono">
            {toPersianDigits(stats.active)} <span className="text-2xs font-medium">نسخه</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">تکمیل‌شده</span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {toPersianDigits(stats.completed)} <span className="text-2xs font-medium">نسخه</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-purple-100/90 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-purple-800 dark:text-purple-300 mb-0.5">کد رهگیری الکترونیک</span>
          <span className="text-base sm:text-xl font-black text-purple-950 dark:text-purple-100 font-mono">
            {toPersianDigits(quickCounts.electronic)} <span className="text-2xs font-medium">مورد</span>
          </span>
        </div>
      </div>

      {/* Floot Capsule Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto dock-scroll no-scrollbar p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/90 shadow-xs" data-testid="floot-prescriptions-pills">
        {[
          { key: 'all', label: 'همه نسخه‌ها', count: quickCounts.all },
          { key: 'active', label: 'نسخه‌های فعال', count: quickCounts.active },
          { key: 'completed', label: 'تکمیل‌شده', count: quickCounts.completed },
          { key: 'electronic', label: 'نسخه الکترونیک', count: quickCounts.electronic },
          { key: 'cancelled', label: 'لغو شده', count: quickCounts.cancelled },
        ].map((pill) => {
          const isActive = quickFilter === pill.key
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => {
                h.select()
                setQuickFilter(pill.key as any)
              }}
              className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-black transition-all press-scale cursor-pointer flex items-center gap-1.5 touch-manipulation ${
                isActive
                  ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm'
                  : 'bg-[#FFFDF9] dark:bg-slate-900/90 text-stone-700 dark:text-slate-200 border border-stone-200/90 dark:border-slate-700/80 hover:bg-stone-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>{pill.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-2xs font-mono font-black ${isActive ? 'bg-amber-400/20 text-amber-200' : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300'}`}>
                {toPersianDigits(pill.count)}
              </span>
            </button>
          )
        })}
      </div>

      {/* Floot Section Subheader (True RTL: Title on Right, Quick Add on Left) */}
      <div className="flex items-center justify-between gap-3 pt-1 px-0.5" data-testid="floot-prescriptions-section-header">
        <div className="text-right">
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
            نسخه‌های دارویی بیمار
          </h2>
          <p className="text-2xs sm:text-xs font-bold text-slate-500 dark:text-slate-400">
            {toPersianDigits(filteredPrescriptions.length)} رکورد ثبت‌شده
          </p>
        </div>
        <button
          type="button"
          data-testid="prescriptions-quick-add"
          onClick={() => {
            h.confirm()
            openCreateModal()
          }}
          className="px-4 py-2 min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-sm press-scale cursor-pointer flex items-center gap-1.5 shrink-0 touch-manipulation"
          aria-label="افزودن"
        >
          <Plus size={16} strokeWidth={2.6} />
          <span>+ افزودن</span>
        </button>
      </div>

      {/* Stats Cards on desktop */}
      <div className="hidden sm:block">
      <ReorderableStatGrid
        storageKey="prescriptions"
        items={[
          {
            key: 'total',
            node: (
              <ModuleStatCard
                moduleKey="prescriptions"
                icon={<FileText size={20} />}
                label="کل نسخه‌ها"
                value={formatNumber(stats.total)}
              />
            ),
          },
          {
            key: 'active',
            node: (
              <ModuleStatCard
                moduleKey="prescriptions"
                icon={<Pill size={20} />}
                label="نسخه‌های فعال"
                value={formatNumber(stats.active)}
              />
            ),
          },
          {
            key: 'completed',
            node: (
              <ModuleStatCard
                moduleKey="prescriptions"
                icon={<Smile size={20} />}
                label="تکمیل شده"
                value={formatNumber(stats.completed)}
              />
            ),
          },
          {
            key: 'month',
            node: (
              <ModuleStatCard
                moduleKey="prescriptions"
                icon={<TrendingUp size={20} />}
                label="نسخه‌های این ماه"
                value={formatNumber(stats.thisMonth)}
              />
            ),
          },
        ]}
      />
      </div>

      {/* Quick Filter Pills (kept in sr-only for contract compatibility) */}
      <div
        className="sr-only"
      >
        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('all')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'all'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <span>همه نسخه‌ها</span>
          <span className="text-2xs font-mono px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10">
            {toPersianDigits(quickCounts.all)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('active')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'active'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 hover:bg-emerald-100'
          }`}
        >
          <Clock size={14} />
          <span>نسخه‌های فعال ({toPersianDigits(quickCounts.active)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('completed')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'completed'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border border-purple-200/80 hover:bg-purple-100'
          }`}
        >
          <CheckCircle2 size={14} />
          <span>تکمیل شده ({toPersianDigits(quickCounts.completed)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('electronic')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'electronic'
              ? 'bg-cyan-600 text-white shadow-xs'
              : 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200/80 hover:bg-cyan-100'
          }`}
        >
          <FileText size={14} />
          <span>بیمه آنلاین ({toPersianDigits(quickCounts.electronic)})</span>
        </button>

        {quickCounts.cancelled > 0 && (
          <button
            type="button"
            onClick={() => {
              h.select()
              setQuickFilter('cancelled')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              quickFilter === 'cancelled'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/80 hover:bg-rose-100'
            }`}
          >
            <Ban size={14} />
            <span>لغو شده ({toPersianDigits(quickCounts.cancelled)})</span>
          </button>
        )}
      </div>

      {/* Main Toolbar: Collapsible Mobile Search + Dual ViewMode (Grid/Table) */}
      <Card className="p-2.5 sm:p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`relative flex-1 min-w-[200px] ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی نسخه‌ها"
              placeholder="جستجوی نام بیمار، شماره پرونده، دارو یا کدرهگیری بیمه..."
              className="w-full pr-10 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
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
                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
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

          {(searchQuery || quickFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('')
                setQuickFilter('all')
              }}
            >
              پاک کردن
            </Button>
          )}
        </div>
      </Card>

      {/* Prescriptions List: Cards vs Table */}
      {filteredPrescriptions.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={<Pill size={56} />}
            title="نسخه‌ای ثبت نشده است"
            description="با ایجاد نسخه جدید شروع کنید"
            action={
              <Button onClick={openCreateModal} variant="primary" size="sm">
                <Plus size={14} className="inline ml-1" />
                افزودن نسخه
              </Button>
            }
          />
        </Card>
      ) : viewMode === 'table' ? (
        renderPrescriptionsTable()
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPrescriptions.map((p) => {
            const meta = getStatusMeta(p.status)
            return (
              <Card
                key={p.id}
                data-testid="floot-prescription-card"
                className="p-5 hover:card-shadow-lg transition-all-smooth"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    {(() => {
                      const pat = patientMap.get(p.patient_id)
                      const initials = pat
                        ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ن'
                        : 'ن'
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            if (p.patient_id)
                              navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'treatments' } })
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-black text-xs flex items-center justify-center shadow-xs cursor-pointer hover:scale-105 active:scale-95 transition-transform shrink-0"
                          title="مشاهده پرونده کامل بیمار"
                          aria-label={`پرونده ${patientName(p)}`}
                        >
                          {initials}
                        </button>
                      )
                    })()}
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            if (p.patient_id)
                              navigate(`/patients/${p.patient_id}`, { state: { initialTab: 'treatments' } })
                          }}
                          className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 hover:underline cursor-pointer"
                          title="مشاهده پرونده کامل بیمار"
                        >
                          {patientName(p)}
                        </button>
                        {(() => {
                          const pat = patients.find((pt) => pt.id === p.patient_id)
                          return pat?.file_number ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                                if (p.patient_id) navigate(`/patients/${p.patient_id}`)
                              }}
                              title="شماره پرونده بیمار"
                              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-2xs font-mono font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
                              dir="ltr"
                            >
                              <span>{toPersianDigits(pat.file_number)}</span>
                            </button>
                          ) : null
                        })()}
                      </div>
                      <p className="text-xs text-slate-500">پزشک: {doctorName(p)}</p>
                    </div>
                  </div>
                  <Badge color={meta.color}>{meta.label}</Badge>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 rounded-xl p-3 mb-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">داروها ({toPersianDigits(medicationsCount(p))} مورد)</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-2">{medicationsSummary(p)}</p>
                </div>

                {p.electronic_tracking_code && (
                  <div className="flex items-center justify-between bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 mb-3 text-xs">
                    <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium">
                      <span>
                        نسخه الکترونیک (
                        {INSURANCE_SYSTEMS[(p.insurance_system as InsuranceSystemType) || 'tamin']?.label ||
                          'تأمین اجتماعی'}
                        ):
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tracking-wider">
                      {p.electronic_tracking_code}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">{toJalaliStringPretty(p.created_at)}</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(() => {
                      const pat = patients.find((pt) => pt.id === p.patient_id)
                      const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null
                      if (!cleanPhone) return null
                      const items = medicationsList(p)
                      const medsFormatted = items
                        .map(
                          (m, idx) =>
                            `${toPersianDigits(idx + 1)}. ${m.name || ''} ${m.dose ? `(${m.dose})` : ''} - ${m.frequency || ''}`
                        )
                        .join('\n')
                      const waText = `سلام ${patientName(p)} عزیز،\nاقلام نسخه‌ی دارویی شما در کلینیک دندانپزشکی مینادنت:\nپزشک: ${doctorName(p)}\nتاریخ: ${toJalaliStringPretty(p.created_at)}\n\n${medsFormatted}${p.notes ? `\n\nتوضیحات: ${p.notes}` : ''}\n\nلطفاً طبق دستور مصرف نمایید - کلینیک مینادنت`
                      return (
                        <>
                          <a
                            href={`tel:${pat!.phone!.replace(/\s+/g, '')}`}
                            className="px-2.5 py-1.5 min-h-[44px] rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 text-xs font-bold flex items-center gap-1 transition-all-smooth press-scale"
                            title={`تماس تلفنی مستقیم با ${patientName(p)} (${pat!.phone})`}
                            aria-label={`تماس با ${patientName(p)}`}
                          >
                            <Phone size={14} /> تماس
                          </a>
                          <a
                            href={`sms:+${cleanPhone}?body=${encodeURIComponent(waText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 min-h-[44px] rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1 transition-all-smooth press-scale"
                            title="ارسال اقلام نسخه در پیامک"
                            onClick={() => chimes.playPop()}
                          >
                            <MessageSquare size={14} /> پیامک
                          </a>
                        </>
                      )
                    })()}
                    <button
                      onClick={() => handleCopyElectronicRx(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-slate-200/80 dark:border-slate-700 text-emerald-600 hover:text-emerald-700 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                      title="کپی مشخصات نسخه جهت ورود در سامانه بیمه"
                    >
                      <Copy size={14} /> کپی پرتال
                    </button>
                    <button
                      onClick={() => handleCopyFhirR4(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs flex items-center gap-1 font-bold transition-colors cursor-pointer touch-manipulation"
                      title="صادرات بسته استاندارد FHIR R4 به کلیپ‌بورد"
                      data-testid="export-fhir-button"
                    >
                      <FileText size={14} /> FHIR R4
                    </button>
                    <button
                      onClick={() => openEditModal(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                    >
                      <Edit2 size={14} /> ویرایش
                    </button>
                    <button
                      onClick={() => handlePrint(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-slate-200/80 dark:border-slate-700 text-primary-600 hover:text-primary-700 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                    >
                      <Printer size={14} /> چاپ
                    </button>
                    <button
                      onClick={() => handlePrintGuide(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-slate-200/80 dark:border-slate-700 text-teal-600 hover:text-teal-700 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                      title="چاپ برگه راهنمای مصرف دارو و مراقبت‌های پس از درمان بیمار"
                    >
                      <FileHeart size={14} /> راهنمای بیمار
                    </button>
                    <button
                      onClick={() => handleDelete(p)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-rose-200 dark:border-rose-900/40 text-error-500 hover:text-error-700 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                    >
                      <Ban size={14} /> لغو
                    </button>
                    <button
                      onClick={() => navigate(`/patients/${p.patient_id}`)}
                      className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-slate-200/80 dark:border-slate-700 text-primary-600 hover:text-primary-700 text-xs flex items-center gap-1 font-medium transition-colors touch-manipulation"
                    >
                      <Eye size={14} /> پرونده
                    </button>
                  </div>
                </div>

                {p.notes && (
                  <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-50">یادداشت: {p.notes}</p>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Modal */}
      <Wizard
        open={modalOpen}
        onClose={() => {
          h.cancel()
          setModalOpen(false)
        }}
        title={editingRx ? 'ویرایش نسخه' : 'نسخه جدید'}
        step={rxWizardStep}
        onStepChange={setRxWizardStep}
        onFinish={handleSave}
        finishLabel={editingRx ? 'ذخیره' : 'ایجاد نسخه'}
        saving={saving}
        steps={[
          {
            label: 'بیمار و پزشک',
            validate: () => (!formData.patient_id ? 'انتخاب بیمار الزامی است' : null),
            content: (
              <>
                <PatientSelect
                  required
                  value={formData.patient_id}
                  onChange={(v) => setFormData({ ...formData, patient_id: v })}
                  patients={patients}
                />
                {selectedPatient && (
                  <div className="my-2">
                    <PatientAlerts patient={selectedPatient} balance={null} />
                  </div>
                )}
                <Select
                  label="پزشک"
                  value={formData.doctor_id}
                  onChange={(v) => setFormData({ ...formData, doctor_id: v })}
                  options={doctorOptions}
                  placeholder="انتخاب پزشک"
                />
              </>
            ),
          },
          {
            label: 'داروها',
            validate: () => (!formData.medications.trim() ? 'ورود حداقل یک دارو الزامی است' : null),
            content: (
              <div className="space-y-3">
                <label className="sr-only">اقلام دارویی نسخه *</label>
                {/* Patient medical summary reminder */}
                {selectedPatient && (selectedPatient.allergies || selectedPatient.medical_conditions) && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-700 dark:text-slate-300">وضعیت پرونده بیمار:</span>
                    {selectedPatient.allergies && (
                      <span className="px-2 py-0.5 rounded-lg bg-error-50 dark:bg-error-900/30 text-error-700 dark:text-error-400 font-medium">
                        حساسیت: {selectedPatient.allergies}
                      </span>
                    )}
                    {selectedPatient.medical_conditions && (
                      <span className="px-2 py-0.5 rounded-lg bg-warning-50 dark:bg-warning-900/30 text-warning-700 dark:text-warning-400 font-medium">
                        بیماری: {selectedPatient.medical_conditions}
                      </span>
                    )}
                  </div>
                )}

                {/* Drug Safety Contraindication Alerts */}
                {drugSafetyAlerts.length > 0 && (
                  <div className="space-y-2">
                    {drugSafetyAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-3 rounded-xl border ${
                          alert.severity === 'high'
                            ? 'bg-error-50 dark:bg-error-950/40 border-error-200 dark:border-error-800 text-error-800 dark:text-error-200'
                            : 'bg-warning-50 dark:bg-warning-950/40 border-warning-200 dark:border-warning-800 text-warning-800 dark:text-warning-200'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {alert.severity === 'high' ? (
                            <ShieldAlert size={18} className="text-error-600 dark:text-error-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle
                              size={18}
                              className="text-warning-600 dark:text-warning-400 shrink-0 mt-0.5"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold leading-snug">{alert.title}</p>
                            <p className="text-2xs opacity-90 mt-0.5">{alert.description}</p>
                            {alert.alternativeSuggestion && (
                              <div className="mt-2 pt-2 border-t border-error-200/50 dark:border-error-800/50 flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-2xs font-medium">
                                  پیشنهاد جایگزین امن: {alert.alternativeSuggestion}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormData((p) => ({
                                      ...p,
                                      medications: p.medications
                                        ? `${p.medications}\n${alert.alternativeSuggestion}`
                                        : alert.alternativeSuggestion!,
                                    }))
                                    showToast('info', 'داروی جایگزین اضافه شد')
                                  }}
                                  className="px-2 py-0.5 rounded-lg text-2xs font-bold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700"
                                >
                                  + افزودن جایگزین
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 1-Click Clinical Dental Drug Presets */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    پکیج‌های درمانی پرتکرار دندانپزشکی (افزودن سریع با ۱ کلیک):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                    {DENTAL_DRUG_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p)}
                        className={`p-2.5 rounded-xl border text-right transition-all hover:scale-[1.01] active:scale-[0.99] ${p.badgeColor}`}
                      >
                        <p className="text-xs font-bold mb-0.5">{p.title}</p>
                        <p className="text-2xs opacity-80 line-clamp-1">{p.description}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Add Buttons + Pediatric Calculator Toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      داروهای پرمصرف دندانپزشکی
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPediaCalc(!showPediaCalc)}
                      className="flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
                    >
                      <Calculator size={14} />
                      {showPediaCalc ? 'بستن محاسبه‌گر اطفال' : 'محاسبه‌گر دوز اطفال (mg/kg)'}
                    </button>
                  </div>

                  {/* Pediatric Calculator Drawer */}
                  {showPediaCalc && (
                    <div className="p-3 mb-3 rounded-xl bg-primary-50/70 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800 text-xs space-y-2">
                      <p className="font-bold text-primary-900 dark:text-primary-300 flex items-center gap-1.5">
                        <Calculator size={14} /> محاسبه دوز دقیق دارویی کودکان (بر اساس وزن)
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-2xs text-slate-600 dark:text-slate-400 mb-1">دارو</label>
                          <select
                            value={pediaDrug}
                            onChange={(e) => setPediaDrug(e.target.value as PediatricDrug)}
                            aria-label="داروی کودکان"
                            className="w-full min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs"
                          >
                            <option value="amoxicillin">آموکسی‌سیلین (شربت)</option>
                            <option value="ibuprofen">ایبوپروفن (شربت مسکن)</option>
                            <option value="acetaminophen">استامینوفن (شربت/قطره)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-2xs text-slate-600 dark:text-slate-400 mb-1">
                            وزن کودک (کیلوگرم)
                          </label>
                          <input
                            type="number"
                            min="3"
                            max="60"
                            value={pediaWeight}
                            onChange={(e) => setPediaWeight(e.target.value)}
                            className="w-full min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs"
                          />
                        </div>
                      </div>

                      {(() => {
                        const calc = calculatePediatricDosage(pediaDrug, Number(pediaWeight) || 15)
                        const drugLabel =
                          pediaDrug === 'amoxicillin'
                            ? 'شربت آموکسی‌سیلین'
                            : pediaDrug === 'ibuprofen'
                              ? 'شربت ایبوپروفن'
                              : 'شربت استامینوفن'
                        const lineToInsert = `${drugLabel} | ${calc.recommendedSingleDoseMg}mg | ${calc.dailyFrequency} ${calc.suspensionNote ? `(${calc.suspensionNote})` : ''}`
                        return (
                          <div className="pt-2 border-t border-primary-200/60 dark:border-primary-800/60 flex items-center justify-between flex-wrap gap-2">
                            <div className="text-2xs text-slate-700 dark:text-slate-300">
                              <span className="font-bold text-primary-700 dark:text-primary-400">
                                {calc.recommendedSingleDoseMg} میلی‌گرم هر نوبت
                              </span>
                              <p className="text-2xs text-slate-500">{calc.suspensionNote || calc.dailyFrequency}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFormData((p) => ({
                                  ...p,
                                  medications: p.medications ? `${p.medications}\n${lineToInsert}` : lineToInsert,
                                }))
                                setShowPediaCalc(false)
                                showToast('success', 'دوز محاسبه‌شده به نسخه اضافه شد')
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-lg bg-primary-700 text-white font-bold text-xs hover:bg-primary-700"
                            >
                              + درج در نسخه
                            </button>
                          </div>
                        )
                      })()}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {COMMON_DENTAL_MEDS.map((med) => (
                      <button
                        key={med}
                        type="button"
                        onClick={() =>
                          setFormData((p) => ({ ...p, medications: p.medications ? `${p.medications}\n${med}` : med }))
                        }
                        className="min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-900/40 transition-all-smooth press-scale"
                      >
                        + {med.split(' | ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    داروها (هر خط یک دارو، با فرمت: نام | دوز | بسامد) *
                  </label>
                  <textarea
                    autoFocus
                    value={formData.medications}
                    onChange={(e) => setFormData({ ...formData, medications: e.target.value })}
                    placeholder={'آموکسی‌سیلین | ۵۰۰mg | ۳ بار در روز\nاستامینوفن | ۳۲۵mg | هر ۶ ساعت'}
                    rows={6}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-base sm:text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
                  />
                  <p className="text-xs text-slate-400 mt-1">برای جدا کردن فیلدها از | استفاده کنید</p>
                </div>
              </div>
            ),
          },
          {
            label: 'نسخه الکترونیک و یادداشت',
            validate: () => {
              if (formData.electronic_tracking_code.trim()) {
                const res = validateElectronicTrackingCode(formData.electronic_tracking_code)
                if (!res.isValid) return res.error || 'کد رهگیری نسخه الکترونیک نامعتبر است'
              }
              return null
            },
            content: (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      مشخصات نسخه الکترونیک (سامانه سپاس / تأمین / سلامت)
                    </span>
                    <span className="text-2xs text-slate-400">اختیاری</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      label="سامانه بیمه‌گر الکترونیک"
                      value={formData.insurance_system}
                      onChange={(v) => setFormData({ ...formData, insurance_system: v as InsuranceSystemType })}
                      options={INSURANCE_SYSTEM_OPTIONS}
                    />

                    <Input
                      label="کد رهگیری نسخه الکترونیک"
                      value={formData.electronic_tracking_code}
                      onChange={(v) => setFormData({ ...formData, electronic_tracking_code: v })}
                      placeholder="مثال: ۱۲۳۴۵۶ یا ۷ رقمی"
                      hint="کد ثبت شده در پرتال بیمه (جهت تحویل در داروخانه)"
                    />
                  </div>
                </div>

                <Textarea
                  label="یادداشت و توصیه‌های پزشک به بیمار"
                  value={formData.notes}
                  onChange={(v) => setFormData({ ...formData, notes: v })}
                  placeholder="توضیحات اختیاری (نحوه مصرف خاص، پرهیز غذایی و ...)"
                  rows={3}
                />
              </div>
            ),
          },
        ]}
      />

      {ConfirmActionModal}

      <LocalAnestheticSafetyModal open={anestheticModalOpen} onClose={() => setAnestheticModalOpen(false)} />

      <DentifyProPrescriptionModal
        open={dentifyRxModalOpen}
        onClose={() => setDentifyRxModalOpen(false)}
        patientName={dentifyRxPatient ? `${dentifyRxPatient.first_name} ${dentifyRxPatient.last_name}` : 'علی مرادی'}
        patientFileCode={dentifyRxPatient?.file_number ? `D-${dentifyRxPatient.file_number}` : 'D-1048'}
        nationalId={dentifyRxPatient?.national_id || '0012847591'}
        phone={dentifyRxPatient?.phone || '09123456789'}
        allergies={dentifyRxPatient?.allergies || 'دیابت کنترل شده، حساسیت به پنی‌سیلین'}
        doctorName="دکتر مهدی امیری"
        doctorMedicalCode="۱۲۸۴۷"
        onSuccess={() => loadData()}
      />
    </div>
  )
}
