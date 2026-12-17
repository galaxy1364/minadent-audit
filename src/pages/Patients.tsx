import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Phone, AlertCircle, FileText, User, Users, Heart, Shield, MapPin } from 'lucide-react'
import {
  fetchPatients,
  createPatient,
  updatePatient,
  fetchDoctors,
  fetchPayments,
  fetchTreatments,
  fetchImplantCases,
  peekNextFileNumber,
  fetchCheques,
  fetchPaymentPlans,
  fetchLabOrders,
  fetchAllInstallments,
} from '../lib/api'
import { useDataRefresh } from '../lib/realtimeSync'
import { syncNow } from '../lib/sync'
import { toPersianDigits, toEnglishDigits } from '../lib/persianDate'
import { formatDoctorTitle } from '../lib/doctorName'
import {
  Patient,
  PatientInput,
  Doctor,
  Payment,
  Treatment,
  ImplantCase,
  Cheque,
  PaymentPlan,
  LabOrder,
  Installment,
} from '../types'
import { Modal, Button, Input, Select, Textarea, Spinner, showToast } from '../components/ui'
import { recordAuditLog } from '../lib/auditLogger'
import { PatientPhotoUpload } from '../components/PatientPhotoUpload'
import { PatientSelect } from '../components/PatientSelect'
import { PersianDateInput } from '../components/PersianDateInput'

import { useConfirmAction, ConfirmActionConfig } from '../components/ConfirmAction'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { calcAllPatientBalances } from '../lib/finance'
import { calculateAge } from '../lib/patientUtils'
import { findDuplicatePatient } from '../lib/patientDuplicateGuard'
import { MobilePatientsDemo } from '../components/MobilePatientsDemo'
import { validateIranianNationalIdChecksum } from '../lib/biometricPatientIdentity'
import { validateIranianMobile, validateIranianNationalId, validateIranianPostalCode } from '../lib/iranianValidators'

const vipLevels: { value: number; label: string; color: string; icon: string }[] = [
  { value: 0, label: 'عادی', color: 'slate', icon: '' },
  { value: 1, label: 'نقره‌ای', color: 'secondary', icon: '' },
  { value: 2, label: 'طلایی', color: 'warning', icon: '' },
  { value: 3, label: 'پلاتین', color: 'accent', icon: '' },
]

const bloodTypes = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
const genderOptions = [
  { value: 'male', label: 'آقا' },
  { value: 'female', label: 'خانم' },
]

function getVipMeta(level: number | null) {
  return vipLevels.find((v) => v.value === (level ?? 0)) || vipLevels[0]
}

// Shared with Dashboard/Billing (src/lib/finance.ts) so this number can
// never silently diverge between pages again.

const emptyForm = {
  first_name: '',
  last_name: '',
  national_id: '',
  phone: '',
  phone2: '',
  email: '',
  birth_date: '',
  gender: '',
  blood_type: '',
  address: '',
  city: '',
  province: '',
  postal_code: '',
  medical_history: '',
  allergies: '',
  medications: '',
  medical_conditions: '',
  insurance_info: '',
  insurance_number: '',
  notes: '',
  vip_level: '0',
  file_number: '',
  file_number_manual: false,
  is_active: 'true',
  primary_doctor_id: '',
  tags: '',
  avatar_url: '',
  referral_source: '',
  anticoagulant_use: false,
  inr_value: '',
  bisphosphonate_use: false,
  bp_systolic: '',
  bp_diastolic: '',
  diabetes_hba1c: '',
  endocarditis_prophylaxis: false,
  pregnancy_trimester: '',
  family_head_id: '',
}

export default function Patients() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [installments, setInstallments] = useState<Installment[]>([])
  const [loading, setLoading] = useState(true)
  const initialLoadSettled = useRef(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState(emptyForm)

  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const loadData = useCallback(async () => {
    // Keep the patient workspace mounted during sync refreshes, so an active
    // search, expanded record or scroll position is not discarded.
    setLoading(!initialLoadSettled.current)
    try {
      const [pats, docs, pays, trts, implCases, chqs, plans, labs, insts] = await Promise.all([
        fetchPatients(),
        fetchDoctors(),
        fetchPayments(),
        fetchTreatments(),
        fetchImplantCases(),
        fetchCheques(),
        fetchPaymentPlans(),
        fetchLabOrders(),
        fetchAllInstallments(),
      ])
      setPatients(pats)
      setDoctors(docs)
      setPayments(pays)
      setTreatments(trts)
      setImplantCases(implCases)
      setCheques(chqs)
      setPaymentPlans(plans)
      setLabOrders(labs)
      setInstallments(insts)
    } catch {
      showToast('error', 'خطا در بارگذاری بیماران')
    } finally {
      initialLoadSettled.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useDataRefresh(
    ['patients', 'payments', 'treatments', 'implant_cases', 'cheques', 'payment_plans', 'installments', 'lab_orders'],
    loadData
  )

  const patientFinances = useMemo(() => {
    const map = new Map<string, { balance: number; paid: number; totalCost: number }>()
    const balances = calcAllPatientBalances(payments, treatments, implantCases).byPatient
    for (const p of patients) map.set(p.id, balances.get(p.id) || { balance: 0, paid: 0, totalCost: 0 })
    return map
  }, [patients, payments, treatments, implantCases])

  const patientChequesMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of cheques) {
      if (c.patient_id && (c.status === 'pending' || c.status === 'deposited')) {
        map.set(c.patient_id, (map.get(c.patient_id) || 0) + 1)
      }
    }
    return map
  }, [cheques])

  const patientPlansMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const pl of paymentPlans) {
      if (pl.patient_id && pl.status === 'active') {
        map.set(pl.patient_id, (map.get(pl.patient_id) || 0) + 1)
      }
    }
    return map
  }, [paymentPlans])

  const patientImplantsMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const ic of implantCases) {
      if (ic.patient_id && ic.stage !== 'completed' && ic.stage !== 'cancelled') {
        map.set(ic.patient_id, (map.get(ic.patient_id) || 0) + 1)
      }
    }
    return map
  }, [implantCases])

  const patientLabOrdersMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const lo of labOrders) {
      if (lo.patient_id && lo.status !== 'delivered' && lo.status !== 'cancelled') {
        map.set(lo.patient_id, (map.get(lo.patient_id) || 0) + 1)
      }
    }
    return map
  }, [labOrders])

  const openCreateModal = async () => {
    setEditingPatient(null)
    setFormData(emptyForm)
    try {
      const fn = await peekNextFileNumber()
      setFormData((p) => ({ ...p, file_number: fn, file_number_manual: false }))
    } catch (e) {
      // The next file number is a convenience. If it cannot be peeked, the
      // field is simply left empty for staff to fill in — which is why this
      // used to be safe to swallow. It still logs, because "file numbers stop
      // being assigned" is a support ticket nobody can otherwise explain.
      console.warn('[patients] could not pre-fill the next file number:', e)
    }
    setModalOpen(true)
    h.pop()
  }

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient)
    setFormData({
      first_name: patient.first_name || '',
      last_name: patient.last_name || '',
      national_id: patient.national_id || '',
      phone: patient.phone || '',
      phone2: patient.phone2 || '',
      email: patient.email || '',
      birth_date: patient.birth_date || '',
      gender: patient.gender || '',
      blood_type: patient.blood_type || '',
      address: patient.address || '',
      city: patient.city || '',
      province: patient.province || '',
      postal_code: patient.postal_code || '',
      medical_history: patient.medical_history || '',
      allergies: patient.allergies || '',
      medications: patient.medications || '',
      medical_conditions: patient.medical_conditions || '',
      insurance_info: patient.insurance_info || '',
      insurance_number: patient.insurance_number || '',
      notes: patient.notes || '',
      vip_level: String(patient.vip_level ?? 0),
      file_number: patient.file_number || '',
      file_number_manual: patient.file_number_manual ?? false,
      is_active: String(patient.is_active),
      primary_doctor_id: patient.primary_doctor_id || '',
      tags: (patient.tags || []).join(', '),
      avatar_url: patient.avatar_url || '',
      referral_source: patient.referral_source || '',
      anticoagulant_use: Boolean(patient.anticoagulant_use),
      inr_value: patient.inr_value != null ? String(patient.inr_value) : '',
      bisphosphonate_use: Boolean(patient.bisphosphonate_use),
      bp_systolic: patient.bp_systolic != null ? String(patient.bp_systolic) : '',
      bp_diastolic: patient.bp_diastolic != null ? String(patient.bp_diastolic) : '',
      diabetes_hba1c: patient.diabetes_hba1c != null ? String(patient.diabetes_hba1c) : '',
      endocarditis_prophylaxis: Boolean(patient.endocarditis_prophylaxis),
      pregnancy_trimester: patient.pregnancy_trimester != null ? String(patient.pregnancy_trimester) : '',
      family_head_id: patient.family_head_id || '',
    })
    setModalOpen(true)
    h.pop()
  }

  // ── Preview + Confirm for create/edit ──
  const handleSave = () => {
    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      chimes.playWarning()
      h.error()
      showToast('error', 'نام و نام خانوادگی الزامی است')
      return
    }
    // Phone is used everywhere downstream — SMS reminders, appointment
    // confirmations, the whole notification system assumes every
    // patient has one. Letting it be skipped meant some patients could
    // silently never receive any reminder/alarm the rest of the app
    // promises, with no visible sign anything was missing.
    if (!formData.phone.trim()) {
      chimes.playWarning()
      h.error()
      showToast('error', 'شماره تلفن الزامی است — پایه‌ی یادآوری‌ها و پیامک‌هاست')
      return
    }
    if (!formData.national_id.trim()) {
      chimes.playWarning()
      h.error()
      showToast('error', 'کد ملی الزامی است')
      return
    }

    const vipMeta = getVipMeta(Number(formData.vip_level) || 0)
    const genderLabel = formData.gender ? (formData.gender === 'male' ? 'آقا' : 'خانم') : '—'
    const age = calculateAge(formData.birth_date)

    // Strict clinic-wide duplicate-patient guard across national ID, file
    // number, name+phone, full name, and phone (unless linked as family member).
    const dupMatch = findDuplicatePatient(
      {
        first_name: formData.first_name,
        last_name: formData.last_name,
        national_id: formData.national_id,
        phone: formData.phone,
        file_number: !editingPatient ? formData.file_number : undefined,
        family_head_id: formData.family_head_id,
      },
      patients,
      {
        excludeId: editingPatient?.id,
        allowSharedFamilyPhone: Boolean(formData.family_head_id),
      }
    )

    if (dupMatch) {
      chimes.playWarning()
      h.error()
      showToast('error', dupMatch.message)
      return
    }

    const fields: ConfirmActionConfig['fields'] = [
      {
        label: 'نام کامل',
        value: `${formData.first_name} ${formData.last_name}`,
        icon: <User size={16} />,
        highlight: true,
      },
      { label: 'سطح VIP', value: `${vipMeta.icon} ${vipMeta.label}` },
      { label: 'جنسیت', value: genderLabel },
    ]
    if (age !== null) fields.push({ label: 'سن', value: `${toPersianDigits(age)} سال` })
    if (formData.phone)
      fields.push({ label: 'تلفن', value: toPersianDigits(formData.phone), icon: <Phone size={16} /> })
    if (formData.national_id) fields.push({ label: 'کد ملی', value: toPersianDigits(formData.national_id) })
    if (formData.blood_type) fields.push({ label: 'گروه خونی', value: formData.blood_type, icon: <Heart size={16} /> })
    if (formData.insurance_info)
      fields.push({ label: 'بیمه', value: formData.insurance_info, icon: <Shield size={16} /> })
    if (formData.allergies)
      fields.push({ label: 'حساسیت‌ها', value: formData.allergies, icon: <AlertCircle size={16} /> })
    if (formData.address)
      fields.push({
        label: 'آدرس',
        value: `${formData.city || ''} ${formData.address}`.trim(),
        icon: <MapPin size={16} />,
      })
    if (formData.notes) fields.push({ label: 'یادداشت', value: formData.notes })
    const cleanNationalId = formData.national_id.trim()
    const nationalIdChecksumOk = validateIranianNationalIdChecksum(cleanNationalId)
    if (/^\d{10}$/.test(cleanNationalId) && !nationalIdChecksumOk) {
      fields.push({
        label: 'کنترل ثبت احوال کدملی',
        value: 'رقم کنترلی کدملی با الگوریتم استاندارد ثبت احوال همخوانی ندارد (لطفاً صحت ارقام را بررسی کنید)',
        highlight: true,
      })
    }

    confirmAction({
      type: editingPatient ? 'edit' : 'create',
      title: editingPatient ? 'ویرایش بیمار' : 'ثبت بیمار جدید',
      fields,
      confirmLabel: editingPatient ? 'تایید ویرایش' : 'تایید و ثبت',
      onConfirm: async () => {
        const payload: PatientInput = {
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          national_id: formData.national_id || null,
          phone: formData.phone || null,
          phone2: formData.phone2 || null,
          email: formData.email || null,
          birth_date: formData.birth_date || null,
          gender: formData.gender || null,
          blood_type: formData.blood_type || null,
          address: formData.address || null,
          city: formData.city || null,
          province: formData.province || null,
          postal_code: formData.postal_code || null,
          medical_history: formData.medical_history || null,
          allergies: formData.allergies || null,
          medications: formData.medications || null,
          medical_conditions: formData.medical_conditions || null,
          insurance_info: formData.insurance_info || null,
          insurance_number: formData.insurance_number || null,
          notes: formData.notes || null,
          vip_level: Number(formData.vip_level) || 0,
          file_number: formData.file_number || undefined,
          file_number_manual: formData.file_number_manual,
          is_active: formData.is_active === 'true',
          primary_doctor_id: formData.primary_doctor_id || null,
          tags: formData.tags
            ? formData.tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
          avatar_url: formData.avatar_url || null,
          credit_limit: null,
          referral_source: formData.referral_source || null,
          anticoagulant_use: formData.anticoagulant_use || false,
          inr_value: (() => { const n = Number(toEnglishDigits(String(formData.inr_value || '')).replace(/[^\d.]/g, '')); return formData.inr_value && Number.isFinite(n) ? n : null })(),
          bisphosphonate_use: formData.bisphosphonate_use || false,
          bp_systolic: (() => { const n = Number(toEnglishDigits(String(formData.bp_systolic || '')).replace(/[^\d.]/g, '')); return formData.bp_systolic && Number.isFinite(n) ? n : null })(),
          bp_diastolic: (() => { const n = Number(toEnglishDigits(String(formData.bp_diastolic || '')).replace(/[^\d.]/g, '')); return formData.bp_diastolic && Number.isFinite(n) ? n : null })(),
          diabetes_hba1c: (() => { const n = Number(toEnglishDigits(String(formData.diabetes_hba1c || '')).replace(/[^\d.]/g, '')); return formData.diabetes_hba1c && Number.isFinite(n) ? n : null })(),
          endocarditis_prophylaxis: formData.endocarditis_prophylaxis || false,
          pregnancy_trimester: (() => { const n = Number(toEnglishDigits(String(formData.pregnancy_trimester || '')).replace(/[^\d]/g, '')); return formData.pregnancy_trimester && Number.isFinite(n) ? n : null })(),
          family_head_id: formData.family_head_id || null,
        }
        setSaving(true)
        try {
          if (editingPatient) {
            await updatePatient(editingPatient.id, payload)
            await recordAuditLog({
              table_name: 'patients',
              operation: 'update',
              record_id: editingPatient.id,
              summary: `به‌روزرسانی بیمار: ${payload.first_name} ${payload.last_name}`,
            })
            chimes.playSuccess()
            showToast('success', 'اطلاعات پرونده بیمار به‌روزرسانی شد')
          } else {
            const newPatient = await createPatient(payload)
            await recordAuditLog({
              table_name: 'patients',
              operation: 'insert',
              record_id: newPatient.id,
              summary: `ایجاد بیمار جدید: ${payload.first_name} ${payload.last_name}`,
            })
            chimes.playSuccess()
            showToast('success', 'پرونده بیمار جدید با موفقیت ثبت شد')
          }
          setModalOpen(false)
          await loadData()
        } catch (error) {
          chimes.playWarning()
          showToast('error', error instanceof Error ? error.message : 'خطا در ثبت اطلاعات بیمار')
          throw error
        } finally {
          setSaving(false)
        }
      },
    })
  }

  // ── Preview + Confirm for delete ──
  const handleDelete = (patient: Patient) => {
    // Per clinic policy: patient records are NEVER permanently deleted,
    // regardless of history. Deactivating (hidden from active lists,
    // fully restorable from Archive, every linked record untouched) is
    // the only path — even for a patient with zero recorded history yet,
    // since staff could still be mid-entry on their file.
    h.tap()
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن بیمار',
      warning: 'بیمار از لیست‌های فعال مخفی می‌شود، ولی هیچ داده‌ای پاک نمی‌شود — از بخش «بایگانی» قابل بازگردانی است.',
      fields: [
        {
          label: 'نام',
          value: `${patient.first_name} ${patient.last_name}`,
          icon: <User size={16} />,
          highlight: true,
        },
        { label: 'شماره پرونده', value: patient.file_number || '—', icon: <FileText size={16} /> },
      ],
      confirmLabel: 'غیرفعال کردن',
      onConfirm: async () => {
        try {
          await updatePatient(patient.id, { is_active: false })
          await recordAuditLog({
            table_name: 'patients',
            operation: 'update',
            record_id: patient.id,
            summary: `غیرفعال کردن بیمار: ${patient.first_name} ${patient.last_name}`,
          })
          chimes.playPop()
          showToast('success', 'بیمار غیرفعال شد — سوابق حفظ شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در غیرفعال‌سازی بیمار')
        }
      },
    })
  }

  const handleRestore = (patient: Patient) => {
    h.tap()
    confirmAction({
      type: 'status',
      title: 'بازیابی پرونده بیمار از بایگانی',
      warning: 'پرونده این بیمار دوباره به فهرست بیماران فعال بازمی‌گردد و تمام سوابق درمانی و مالی در دسترس خواهد بود.',
      fields: [
        {
          label: 'نام',
          value: `${patient.first_name} ${patient.last_name}`,
          icon: <User size={16} />,
          highlight: true,
        },
        { label: 'شماره پرونده', value: patient.file_number || '—', icon: <FileText size={16} /> },
      ],
      confirmLabel: 'بازیابی پرونده',
      onConfirm: async () => {
        try {
          await updatePatient(patient.id, { is_active: true })
          await recordAuditLog({
            table_name: 'patients',
            operation: 'update',
            record_id: patient.id,
            summary: `بازیابی بیمار از بایگانی: ${patient.first_name} ${patient.last_name}`,
          })
          chimes.playSuccess()
          showToast('success', 'پرونده بیمار از بایگانی بازیابی شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در بازیابی پرونده بیمار')
        }
      },
    })
  }

  const ptr = usePullToRefresh(async () => {
    await syncNow(true).catch(() => {})
    await loadData()
  })

  if (loading) {
    return (
      <div className="space-y-3 w-full py-1" aria-busy="true" aria-live="polite" aria-label="در حال بارگذاری فهرست بیماران...">
        <div className="skeleton h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-11 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col justify-start gap-2.5 pt-0 pb-0 select-text relative" {...ptr.handlers}>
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

      <MobilePatientsDemo
        patients={patients}
        patientFinances={patientFinances}
        patientChequesMap={patientChequesMap}
        patientPlansMap={patientPlansMap}
        patientImplantsMap={patientImplantsMap}
        patientLabOrdersMap={patientLabOrdersMap}
        cheques={cheques}
        installments={installments}
        paymentPlans={paymentPlans}
        labOrders={labOrders}
        treatments={treatments}
        payments={payments}
        onOpenCreate={openCreateModal}
        onOpenEdit={openEditModal}
        onDeactivate={handleDelete}
        onRestore={handleRestore}
      />

      {/* Modal — Progressive Disclosure Registration (Global Dental SaaS Standard) */}
      {modalOpen && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingPatient ? 'ویرایش پرونده بیمار' : 'بیمار جدید'}
          accentColor="#10b981"
          icon={<Users size={20} />}
          size="lg"
          footer={
            <div className="flex gap-2 justify-end">
              <Button
                variant="secondary"
                onClick={() => {
                  h.cancel()
                  setModalOpen(false)
                }}
              >
                انصراف
              </Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? <Spinner size={16} /> : 'پیش‌نمایش و تایید'}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            {/* ── Section 1 (Always Visible): Fast 15-Second Core Intake ── */}
            <div className="clinical-bento-card flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-br from-teal-50/90 to-sky-50/80 dark:from-teal-950/40 dark:to-sky-950/30 border border-teal-100 dark:border-teal-800/60">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                <FileText size={18} />
              </div>
              <div className="flex-1">
                <label className="block text-2xs font-bold text-teal-800 dark:text-teal-300 mb-1">
                  شماره پرونده
                </label>
                <input
                  value={formData.file_number}
                  onChange={(e) => {
                    h.tap()
                    setFormData((p) => ({ ...p, file_number: e.target.value, file_number_manual: true }))
                  }}
                  placeholder="شماره پرونده"
                  dir="ltr"
                  className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-700/70 bg-white dark:bg-slate-900 text-base font-extrabold text-teal-900 dark:text-teal-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              {!editingPatient && !formData.file_number_manual && (
                <span className="text-2xs text-teal-700 dark:text-teal-300 font-bold whitespace-nowrap">پیشنهاد خودکار</span>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-100">۱. هویت و تماس ضروری (الزامی برای پذیرش)</h3>
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <Input
                  label="نام *"
                  value={formData.first_name}
                  onChange={(v) => setFormData((p) => ({ ...p, first_name: v }))}
                  placeholder="نام"
                />
                <Input
                  label="نام خانوادگی *"
                  value={formData.last_name}
                  onChange={(v) => setFormData((p) => ({ ...p, last_name: v }))}
                  placeholder="نام خانوادگی"
                />
                <div>
                  <Input
                    label="تلفن همراه *"
                    value={formData.phone}
                    onChange={(v) => setFormData((p) => ({ ...p, phone: v }))}
                    placeholder="09xxxxxxxxx"
                    dir="ltr"
                  />
                  {formData.phone.trim() && (() => {
                    const m = validateIranianMobile(formData.phone)
                    return !m.isValid ? (
                      <p className="mt-1 text-2xs font-bold text-amber-600 dark:text-amber-400">{m.reasonFa}</p>
                    ) : null
                  })()}
                </div>
                <div>
                  <Input
                    label="کد ملی *"
                    value={formData.national_id}
                    onChange={(v) => setFormData((p) => ({ ...p, national_id: v }))}
                    placeholder="کد ملی ۱۰ رقمی"
                    dir="ltr"
                  />
                  {formData.national_id.trim() && (() => {
                    const nid = validateIranianNationalId(formData.national_id)
                    return (
                      <p
                        className={`mt-1 text-2xs font-bold ${
                          nid.isValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {nid.isValid ? 'کد ملی معتبر ✓' : nid.reasonFa}
                      </p>
                    )
                  })()}
                </div>
                <PersianDateInput
                  label="تاریخ تولد"
                  value={formData.birth_date}
                  onChange={(v) => setFormData((p) => ({ ...p, birth_date: v }))}
                />
                <Select
                  label="جنسیت"
                  value={formData.gender}
                  onChange={(v) => setFormData((p) => ({ ...p, gender: v }))}
                  options={genderOptions}
                  placeholder="انتخاب"
                />
                <Select
                  label="پزشک اصلی"
                  value={formData.primary_doctor_id}
                  onChange={(v) => setFormData((p) => ({ ...p, primary_doctor_id: v }))}
                  options={doctors.map((d) => ({ value: d.id, label: formatDoctorTitle(d.name || d.specialty, 'پزشک') }))}
                  placeholder="بدون پزشک اصلی"
                />
                <Select
                  label="گروه خونی"
                  value={formData.blood_type}
                  onChange={(v) => setFormData((p) => ({ ...p, blood_type: v }))}
                  options={bloodTypes.map((bt) => ({ value: bt, label: bt }))}
                  placeholder="انتخاب"
                />
              </div>
            </div>

            {/* ── Section 2 (Progressive Disclosure — collapsed by default for at-a-glance iOS 27 density) ── */}
            <details
              className="group rounded-2xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 overflow-hidden"
            >
              <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center justify-between gap-2 px-4 py-3 min-h-[48px] text-xs font-black text-rose-900 dark:text-rose-200 select-none">
                <span className="flex items-center gap-2">
                  <AlertCircle size={15} className="text-rose-600 shrink-0" />
                  <span>۲. سوابق پزشکی، حساسیت دارویی و غربالگری ADA</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-2xs font-bold">
                  باز / بسته ▾
                </span>
              </summary>
              <div className="p-3.5 pt-1 space-y-3 border-t border-rose-200/60 dark:border-rose-900/40">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Textarea
                    label="حساسیت‌ها (آلرژی دارویی / بی‌حسی)"
                    value={formData.allergies}
                    onChange={(v) => setFormData((p) => ({ ...p, allergies: v }))}
                    placeholder="حساسیت به پنی‌سیلین، لیدوکائین و..."
                    rows={2}
                  />
                  <Textarea
                    label="بیماری‌های زمینه‌ای"
                    value={formData.medical_conditions}
                    onChange={(v) => setFormData((p) => ({ ...p, medical_conditions: v }))}
                    placeholder="دیابت، فشار خون، قلبی و..."
                    rows={2}
                  />
                  <Textarea
                    label="داروهای مصرفی"
                    value={formData.medications}
                    onChange={(v) => setFormData((p) => ({ ...p, medications: v }))}
                    placeholder="داروهای فعلی..."
                    rows={2}
                  />
                  <Textarea
                    label="تاریخچه پزشکی"
                    value={formData.medical_history}
                    onChange={(v) => setFormData((p) => ({ ...p, medical_history: v }))}
                    placeholder="جراحی‌ها و سوابق قبلی..."
                    rows={2}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.anticoagulant_use)}
                        onChange={(e) => setFormData((p) => ({ ...p, anticoagulant_use: e.target.checked }))}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-400"
                      />
                      مصرف داروی ضد انعقاد
                    </label>
                    <Input
                      label="آخرین مقدار INR"
                      value={formData.inr_value}
                      onChange={(v) => setFormData((p) => ({ ...p, inr_value: v }))}
                      placeholder="مثال: ۲.۵"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.bisphosphonate_use)}
                        onChange={(e) => setFormData((p) => ({ ...p, bisphosphonate_use: e.target.checked }))}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-400"
                      />
                      مصرف بیس‌فسفونات‌ها
                    </label>
                    <p className="text-2xs text-slate-500">ریسک استئونکروز فک در جراحی و ایمپلنت</p>
                  </div>

                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.endocarditis_prophylaxis)}
                        onChange={(e) => setFormData((p) => ({ ...p, endocarditis_prophylaxis: e.target.checked }))}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-400"
                      />
                      ریسک اندوکاردیت
                    </label>
                    <p className="text-2xs text-slate-500">ضرورت پروفیلاکسی آنتی‌بیوتیک پیش از ویزیت</p>
                  </div>

                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        label="فشار سیستول"
                        value={formData.bp_systolic}
                        onChange={(v) => setFormData((p) => ({ ...p, bp_systolic: v }))}
                        placeholder="۱۲۰"
                        dir="ltr"
                      />
                      <Input
                        label="فشار دیاستول"
                        value={formData.bp_diastolic}
                        onChange={(v) => setFormData((p) => ({ ...p, bp_diastolic: v }))}
                        placeholder="۸۰"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <Input
                      label="دیابت: شاخص HbA1c (%)"
                      value={formData.diabetes_hba1c}
                      onChange={(v) => setFormData((p) => ({ ...p, diabetes_hba1c: v }))}
                      placeholder="مثال: ۷.۲"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-rose-100 dark:border-rose-900/40">
                    <Select
                      label="وضعیت بارداری"
                      value={formData.pregnancy_trimester}
                      onChange={(v) => setFormData((p) => ({ ...p, pregnancy_trimester: v }))}
                      options={[
                        { value: '', label: 'عدم بارداری / نامشخص' },
                        { value: '1', label: 'سه‌ماهه اول (ترایمستر ۱)' },
                        { value: '2', label: 'سه‌ماهه دوم (ترایمستر ۲)' },
                        { value: '3', label: 'سه‌ماهه سوم (ترایمستر ۳)' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            </details>

            {/* ── Section 3 (Progressive Disclosure): Insurance, Family, Address & Optional Metadata ── */}
            <details
              open={Boolean(editingPatient && (formData.insurance_info || formData.address || formData.family_head_id || formData.notes))}
              className="group rounded-2xl bg-slate-50/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 overflow-hidden"
            >
              <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center justify-between gap-2 px-4 py-3 min-h-[48px] text-xs font-black text-slate-800 dark:text-slate-100 select-none">
                <span className="flex items-center gap-2">
                  <Shield size={15} className="text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>۳. بیمه، سرپرست خانواده، آدرس و اطلاعات تکمیلی (اختیاری)</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-2xs font-bold">
                  باز / بسته ▾
                </span>
              </summary>
              <div className="p-3.5 pt-2 space-y-4 border-t border-slate-200/70 dark:border-slate-800">
                <PatientPhotoUpload
                  value={formData.avatar_url}
                  onChange={(url) => setFormData((p) => ({ ...p, avatar_url: url }))}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Input
                    label="نام بیمه"
                    value={formData.insurance_info}
                    onChange={(v) => setFormData((p) => ({ ...p, insurance_info: v }))}
                    placeholder="نام بیمه"
                  />
                  <Input
                    label="شماره بیمه"
                    value={formData.insurance_number}
                    onChange={(v) => setFormData((p) => ({ ...p, insurance_number: v }))}
                    placeholder="شماره بیمه"
                    dir="ltr"
                  />
                  <Select
                    label="سطح VIP"
                    value={formData.vip_level}
                    onChange={(v) => setFormData((p) => ({ ...p, vip_level: v }))}
                    options={vipLevels.map((v) => ({ value: String(v.value), label: v.label }))}
                  />
                  <Input
                    label="شماره منزل"
                    value={formData.phone2}
                    onChange={(v) => setFormData((p) => ({ ...p, phone2: v }))}
                    placeholder="تلفن ثابت منزل"
                    dir="ltr"
                  />
                  <Input
                    label="ایمیل"
                    type="email"
                    value={formData.email}
                    onChange={(v) => setFormData((p) => ({ ...p, email: v }))}
                    placeholder="email@example.com"
                    dir="ltr"
                  />
                  <Select
                    label="نحوه آشنایی"
                    value={formData.referral_source}
                    onChange={(v) => setFormData((p) => ({ ...p, referral_source: v }))}
                    options={[
                      { value: 'instagram', label: 'اینستاگرام' },
                      { value: 'google', label: 'جستجوی گوگل' },
                      { value: 'referral', label: 'معرفی توسط بیمار دیگر' },
                      { value: 'walk_in', label: 'مراجعه‌ی حضوری' },
                      { value: 'website', label: 'وب‌سایت' },
                      { value: 'other', label: 'سایر' },
                    ]}
                    placeholder="انتخاب..."
                  />
                  <Input
                    label="استان"
                    value={formData.province}
                    onChange={(v) => setFormData((p) => ({ ...p, province: v }))}
                    placeholder="استان"
                  />
                  <Input
                    label="شهر"
                    value={formData.city}
                    onChange={(v) => setFormData((p) => ({ ...p, city: v }))}
                    placeholder="شهر"
                  />
                  <div>
                    <Input
                      label="کد پستی"
                      value={formData.postal_code}
                      onChange={(v) => setFormData((p) => ({ ...p, postal_code: v }))}
                      placeholder="کد پستی ۱۰ رقمی"
                      dir="ltr"
                    />
                    {formData.postal_code.trim() && !validateIranianPostalCode(formData.postal_code).isValid && (
                      <p className="mt-1 text-2xs font-bold text-amber-600 dark:text-amber-400">
                        {validateIranianPostalCode(formData.postal_code).reasonFa}
                      </p>
                    )}
                  </div>
                  <Input
                    label="آدرس کامل"
                    value={formData.address}
                    onChange={(v) => setFormData((p) => ({ ...p, address: v }))}
                    placeholder="آدرس"
                    className="md:col-span-3"
                  />
                  <Input
                    label="برچسب‌ها"
                    value={formData.tags}
                    onChange={(v) => setFormData((p) => ({ ...p, tags: v }))}
                    placeholder="برچسب۱, برچسب۲"
                  />
                  <Select
                    label="وضعیت پرونده"
                    value={formData.is_active}
                    onChange={(v) => setFormData((p) => ({ ...p, is_active: v }))}
                    options={[
                      { value: 'true', label: 'فعال' },
                      { value: 'false', label: 'غیرفعال' },
                    ]}
                  />
                </div>
                <div>
                  <PatientSelect
                    label="سرپرست خانواده (جهت تجمیع حساب)"
                    value={formData.family_head_id || ''}
                    onChange={(v) => setFormData((p) => ({ ...p, family_head_id: v }))}
                    patients={patients.filter((p) => p.id !== editingPatient?.id)}
                    placeholder="بدون سرپرست (حساب مستقل)"
                  />
                </div>
                <Textarea
                  label="یادداشت"
                  value={formData.notes}
                  onChange={(v) => setFormData((p) => ({ ...p, notes: v }))}
                  placeholder="یادداشت‌های بیمار..."
                />
              </div>
            </details>
          </div>
        </Modal>
      )}

      {typeof ConfirmActionModal === 'function' ? (ConfirmActionModal as any)() : ConfirmActionModal}
    </div>
  )
}
