// WaitingList.tsx - Persian RTL Dental Clinic Waiting List Management
import { useState, useEffect, useCallback, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useViewMode } from '../hooks/useViewMode'
import { PatientSelect } from '../components/PatientSelect'
import { useNavigate } from 'react-router-dom'
import {
  Clock,
  Search,
  Plus,
  Phone,
  Bell,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Edit2,
  Ban,
  MessageSquare,
  LayoutGrid,
  List,
  X,
  ShieldCheck,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, Cell } from 'recharts'
import {
  fetchWaitingList,
  createWaitingEntry,
  updateWaitingEntry,
  cancelWaitingEntry,
  fetchPatients,
  fetchDoctors,
  createAppointment,
  fetchUnits,
  checkConflict,
} from '../lib/api'
import { toJalaliDisplay, toJalaliStringPretty, formatTime, formatNumber, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import { WaitingListEntryWithRelations, Patient, Doctor, Unit, WaitingListEntryInput } from '../types'
import { Wizard, Card, Button, Input, Select, Textarea, Badge, EmptyState, showToast } from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { supabase } from '../lib/supabase'
import { addMinutes } from '../lib/timeSlots'
import { tileThemes, getHashColor } from '../lib/colors'

// ============================================================================
// Constants
// ============================================================================

const waitStatuses: { value: string; label: string; color: string }[] = [
  { value: 'waiting', label: 'در انتظار', color: 'warning' },
  { value: 'notified', label: 'اطلاع داده شد', color: 'primary' },
  { value: 'scheduled', label: 'زمان‌بندی شد', color: 'success' },
  { value: 'cancelled', label: 'لغو شد', color: 'error' },
]

const priorityLabels: Record<number, string> = {
  1: 'کم',
  2: 'متوسط',
  3: 'بالا',
  4: 'فوری',
}

const priorityColors: Record<number, string> = {
  1: 'success',
  2: 'primary',
  3: 'warning',
  4: 'error',
}

const CHART_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#ef4444']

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

function getStatusMeta(status: string) {
  return waitStatuses.find((s) => s.value === status) || waitStatuses[0]
}

// ============================================================================
// Main Component
// ============================================================================

export default function WaitingList() {
  const navigate = useNavigate()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [entries, setEntries] = useState<WaitingListEntryWithRelations[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Mode: Grid (Cards) vs Table (Persisted in localStorage)
  const [viewMode, setViewMode] = useViewMode<'grid' | 'table'>('minadent-waiting-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Quick Filter Rail
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [wlWizardStep, setWlWizardStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [editingEntry, setEditingEntry] = useState<WaitingListEntryWithRelations | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    patient_id: '',
    doctor_id: '',
    preferred_date: '',
    preferred_time: '',
    reason: '',
    priority: '2',
    notes: '',
  })

  // Fast O(1) Lookups
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])
  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors])

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [wl, pats, docs, uts] = await Promise.all([
        fetchWaitingList(),
        fetchPatients(),
        fetchDoctors(),
        fetchUnits(),
      ])
      setEntries(wl)
      setPatients(pats)
      setDoctors(docs)
      setUnits(uts)
    } catch (err) {
      console.error('Error loading waiting list:', err)
      showToast('error', 'خطا در بارگذاری لیست انتظار')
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

  // ===========================================================================
  // Derived Data
  // ===========================================================================

  // Live count badges for quick filter rail
  const statusCounts = useMemo(() => {
    return {
      all: entries.length,
      waiting: entries.filter((e) => e.status === 'waiting').length,
      notified: entries.filter((e) => e.status === 'notified').length,
      scheduled: entries.filter((e) => e.status === 'scheduled').length,
      cancelled: entries.filter((e) => e.status === 'cancelled').length,
    }
  }, [entries])

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filterStatus !== 'all' && e.status !== filterStatus) return false

      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const pat = e.patient || patientMap.get(e.patient_id)
        const name = pat ? `${pat.first_name} ${pat.last_name}`.toLowerCase() : ''
        const fileNo = pat?.file_number ? String(pat.file_number).toLowerCase() : ''
        const phone = (pat?.phone || '').toLowerCase()
        const reason = (e.reason || '').toLowerCase()
        const notes = (e.notes || '').toLowerCase()
        const doc = e.doctor || (e.doctor_id ? doctorMap.get(e.doctor_id) : null)
        const docName = (doc?.name || '').toLowerCase()

        const cleanQ = q.replace(/^#/, '')
        const matchesFile = fileNo && (fileNo === cleanQ || fileNo.includes(cleanQ))
        const matchesName = name.includes(q)
        const matchesPhone = phone.includes(q)
        const matchesReason = reason.includes(q) || notes.includes(q)
        const matchesDoctor = docName.includes(q)

        if (!matchesFile && !matchesName && !matchesPhone && !matchesReason && !matchesDoctor) {
          return false
        }
      }
      return true
    })
  }, [entries, searchQuery, filterStatus, patientMap, doctorMap])

  const stats = useMemo(() => {
    const total = entries.length
    const waiting = entries.filter((e) => e.status === 'waiting').length
    const notified = entries.filter((e) => e.status === 'notified').length
    const scheduled = entries.filter((e) => e.status === 'scheduled').length
    const urgent = entries.filter((e) => (e.priority ?? 2) >= 3).length
    return { total, waiting, notified, scheduled, urgent }
  }, [entries])

  const priorityChartData = useMemo(() => {
    const counts: Record<string, number> = { کم: 0, متوسط: 0, بالا: 0, فوری: 0 }
    entries.forEach((e) => {
      const p = e.priority ?? 2
      const label = priorityLabels[p] || 'متوسط'
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [entries])

  const priorityOptions = [
    { value: '1', label: 'کم' },
    { value: '2', label: 'متوسط' },
    { value: '3', label: 'بالا' },
    { value: '4', label: 'فوری' },
  ]

  // ===========================================================================
  // Helpers
  // ===========================================================================

  const patientName = (e: WaitingListEntryWithRelations) => {
    const pat = e.patient || patientMap.get(e.patient_id)
    return pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
  }

  const patientPhone = (e: WaitingListEntryWithRelations) => {
    const pat = e.patient || patientMap.get(e.patient_id)
    return pat?.phone || null
  }

  const doctorName = (e: WaitingListEntryWithRelations) => {
    const doc = e.doctor || (e.doctor_id ? doctorMap.get(e.doctor_id) : null)
    if (!doc) return '-'
    return doc.name ? `دکتر ${doc.name}` : doc.specialty || 'پزشک'
  }

  // ===========================================================================
  // Status Quick Change
  // ===========================================================================

  const handleStatusChange = (e: WaitingListEntryWithRelations, newStatus: string) => {
    h.select()
    const meta = waitStatuses.find((s) => s.value === newStatus) || waitStatuses[0]
    confirmAction({
      type: 'status',
      title: 'تغییر وضعیت نوبت انتظار',
      fields: [
        { label: 'بیمار', value: patientName(e), highlight: true },
        { label: 'وضعیت فعلی', value: getStatusMeta(e.status).label },
        { label: 'وضعیت جدید', value: meta.label, highlight: true },
      ],
      confirmLabel: 'تایید و ذخیره',
      onConfirm: async () => {
        const updates: Partial<WaitingListEntryInput> = { status: newStatus }
        if (newStatus === 'notified') {
          updates.notified_at = new Date().toISOString()
          try {
            const pat = patientMap.get(e.patient_id) || patients.find((p) => p.id === e.patient_id)
            if (pat?.phone) {
              await supabase.functions.invoke('send-sms', {
                body: {
                  to: pat.phone,
                  message: `بیمار گرامی ${pat.first_name} ${pat.last_name}، نوبت خالی در کلینیک دندانپزشکی مینادنت برای شما فراهم شد. جهت هماهنگی نهایی لطفاً با کلینیک تماس حاصل فرمایید.`,
                  type: 'general',
                },
              })
            }
          } catch {
            // SMS failure is silent
          }
        }
        try {
          await updateWaitingEntry(e.id, updates)
          chimes.playSuccess()
          showToast('success', 'وضعیت به‌روزرسانی شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در تغییر وضعیت')
        }
      },
    })
  }

  const handleDelete = (e: WaitingListEntryWithRelations) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'لغو از لیست انتظار',
      warning: 'این عملیات این مورد را از لیست انتظار خارج می‌کند.',
      fields: [
        { label: 'بیمار', value: patientName(e), highlight: true },
        { label: 'دلیل انتظار', value: e.reason || '-' },
      ],
      confirmLabel: 'تایید لغو',
      onConfirm: async () => {
        try {
          await cancelWaitingEntry(e.id)
          chimes.playPop()
          showToast('success', 'از لیست انتظار لغو شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در لغو')
        }
      },
    })
  }

  // ===========================================================================
  // Convert to Appointment
  // ===========================================================================
  const handleConvertToAppointment = (e: WaitingListEntryWithRelations) => {
    h.tap()
    confirmAction({
      type: 'create',
      title: 'تبدیل به نوبت ویزیت',
      fields: [
        { label: 'بیمار', value: patientName(e), highlight: true },
        { label: 'تاریخ نوبت', value: e.preferred_date ? toJalaliDisplay(e.preferred_date) : 'امروز', highlight: true },
        { label: 'ساعت ترجیحی', value: e.preferred_time ? formatTime(e.preferred_time) : '۰۹:۰۰' },
        { label: 'پزشک معالج', value: doctorName(e) },
      ],
      confirmLabel: 'ایجاد نوبت در تقویم',
      onConfirm: async () => {
        try {
          const today = new Date().toISOString().split('T')[0]
          const startDate = e.preferred_date || today
          const startTime = e.preferred_time || '09:00'
          const endTime = addMinutes(startTime, 30)
          const unitId = units[0]?.id || null

          if (e.doctor_id) {
            const conflict = await checkConflict(e.doctor_id, startDate, startTime, endTime, undefined, unitId)
            if (conflict === 'doctor') {
              h.error()
              chimes.playWarning()
              showToast('error', 'این پزشک در این بازه‌ی زمانی نوبت دیگری دارد — تاریخ/ساعت را تغییر دهید')
              return
            }
            if (conflict === 'unit') {
              h.error()
              chimes.playWarning()
              showToast('error', 'یونیت/صندلی در این بازه‌ی زمانی رزرو شده است')
              return
            }
          }

          await createAppointment({
            patient_id: e.patient_id,
            doctor_id: e.doctor_id || null,
            unit_id: unitId,
            date: startDate,
            start_time: startTime,
            end_time: endTime,
            type: 'checkup',
            status: 'scheduled',
            notes: e.reason || '',
          })
          await updateWaitingEntry(e.id, { status: 'scheduled' })

          // Send confirmation SMS
          try {
            const patient = patientMap.get(e.patient_id) || patients.find((p) => p.id === e.patient_id)
            const doctor = e.doctor_id ? doctorMap.get(e.doctor_id) : null
            if (patient?.phone) {
              const doctorLabel = doctor?.name ? `دکتر ${doctor.name}` : 'پزشک'
              const dateLabel = toJalaliStringPretty(startDate)
              const timeLabel = formatTime(startTime)
              await supabase.functions.invoke('send-sms', {
                body: {
                  type: 'booking_confirmation',
                  to: patient.phone,
                  patientName: `${patient.first_name} ${patient.last_name}`,
                  doctorName: doctorLabel,
                  date: dateLabel,
                  time: timeLabel,
                },
              })
            }
          } catch {
            // SMS failure is silent
          }

          chimes.playSuccess()
          showToast('success', 'نوبت ایجاد شد، پیامک ارسال شد و از لیست انتظار خارج شد')
          await loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ایجاد نوبت')
        }
      },
    })
  }

  // ===========================================================================
  // Modal Handlers
  // ===========================================================================

  const openCreateModal = () => {
    h.tap()
    setEditingEntry(null)
    setWlWizardStep(0)
    setFormData({
      patient_id: '',
      doctor_id: '',
      preferred_date: '',
      preferred_time: '',
      reason: '',
      priority: '2',
      notes: '',
    })
    setModalOpen(true)
  }

  const openEditModal = (e: WaitingListEntryWithRelations) => {
    h.tap()
    setEditingEntry(e)
    setFormData({
      patient_id: e.patient_id,
      doctor_id: e.doctor_id || '',
      preferred_date: e.preferred_date || '',
      preferred_time: e.preferred_time || '',
      reason: e.reason || '',
      priority: String(e.priority ?? 2),
      notes: e.notes || '',
    })
    setWlWizardStep(0)
    setModalOpen(true)
  }

  const handleSave = () => {
    if (!formData.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    const patient = patientMap.get(formData.patient_id) || patients.find((p) => p.id === formData.patient_id)
    const payload: Partial<WaitingListEntryInput> = {
      patient_id: formData.patient_id,
      doctor_id: formData.doctor_id || null,
      preferred_date: formData.preferred_date || null,
      preferred_time: formData.preferred_time || null,
      reason: formData.reason || null,
      priority: Number(formData.priority),
      notes: formData.notes || null,
    }
    confirmAction({
      type: editingEntry ? 'edit' : 'create',
      title: editingEntry ? 'ویرایش نوبت انتظار' : 'افزودن به لیست انتظار',
      fields: [
        { label: 'بیمار', value: patient ? `${patient.first_name} ${patient.last_name}` : '-', highlight: true },
        { label: 'اولویت', value: priorityLabels[Number(formData.priority)] || 'متوسط' },
        { label: 'دلیل', value: formData.reason || '-' },
      ],
      confirmLabel: editingEntry ? 'ذخیره' : 'افزودن',
      onConfirm: async () => {
        setSaving(true)
        try {
          if (editingEntry) {
            await updateWaitingEntry(editingEntry.id, payload)
            chimes.playSuccess()
            showToast('success', 'نوبت انتظار ویرایش شد')
          } else {
            await createWaitingEntry({ ...payload, patient_id: formData.patient_id, status: 'waiting' })
            chimes.playSuccess()
            showToast('success', 'به لیست انتظار افزوده شد')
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

  // ===========================================================================
  // Table View
  // ===========================================================================
  const renderWaitingTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
            <th className="py-3 px-3 text-center">اولویت</th>
            <th className="py-3 px-3 text-right">بیمار و پرونده</th>
            <th className="py-3 px-3 text-right">پزشک معالج</th>
            <th className="py-3 px-3 text-center">تاریخ و ساعت ترجیحی</th>
            <th className="py-3 px-3 text-right">علت و توضیحات</th>
            <th className="py-3 px-3 text-center">وضعیت</th>
            <th className="py-3 px-3 text-center min-w-[150px]">عملیات بالینی</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {filteredEntries.map((e) => {
            const meta = getStatusMeta(e.status)
            const priority = e.priority ?? 2
            const pColor = priorityColors[priority] || 'slate'
            const pLabel = priorityLabels[priority] || 'متوسط'
            const pat = e.patient || patientMap.get(e.patient_id)
            const pName = patientName(e)
            const initials = getInitials(pName)
            const colorClass = getAvatarColor(pat?.id || e.patient_id || pName)
            const phone = patientPhone(e)

            return (
              <tr
                key={e.id}
                data-testid="floot-waitinglist-row"
                className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors group"
              >
                {/* Priority */}
                <td className="py-3 px-3 text-center">
                  <Badge color={pColor}>{pLabel}</Badge>
                </td>

                {/* Patient & File No */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                      className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center font-bold text-2xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                      title="مشاهده پرونده بیمار"
                      aria-label={pName}
                    >
                      {initials}
                    </button>
                    <div className="flex flex-col min-w-0">
                      <button
                        type="button"
                        onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-right truncate cursor-pointer"
                        title="مشاهده پرونده جامع بیمار"
                      >
                        {pName}
                      </button>
                      {pat?.file_number && (
                        <button
                          type="button"
                          onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-2xs font-bold w-fit mt-0.5 hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                          title="شماره پرونده بیمار"
                        >
                          #{toPersianDigits(pat.file_number)}
                        </button>
                      )}
                    </div>
                  </div>
                </td>

                {/* Doctor */}
                <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{doctorName(e)}</td>

                {/* Preferred Date & Time */}
                <td className="py-3 px-3 text-center whitespace-nowrap">
                  {e.preferred_date ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {toJalaliDisplay(e.preferred_date)}
                      </span>
                      {e.preferred_time && (
                        <span className="text-2xs text-slate-400 font-mono">ساعت {formatTime(e.preferred_time)}</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-2xs text-slate-400">بدون تاریخ معین</span>
                  )}
                </td>

                {/* Reason & Notes */}
                <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                  <p className="truncate font-medium">{e.reason || 'ویزیت عمومی'}</p>
                  {e.notes && <p className="text-2xs text-slate-400 truncate">{e.notes}</p>}
                </td>

                {/* Status */}
                <td className="py-3 px-3 text-center">
                  <Badge color={meta.color}>{meta.label}</Badge>
                </td>

                {/* Actions */}
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {/* Call */}
                    {phone && (
                      <a
                        href={`tel:${phone}`}
                        onClick={() => {
                          h.tap()
                          chimes.playPop()
                        }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="تماس تلفنی با بیمار"
                      >
                        <Phone size={15} />
                      </a>
                    )}

                    {/* WhatsApp */}
                    {phone && (
                      <a
                        href={`sms:+${phone.replace(/\D/g, '').replace(/^0/, '98')}?body=${encodeURIComponent(`سلام ${pName} عزیز، وقت خالی در کلینیک دندانپزشکی مینادنت برای شما فراهم شد. جهت تعیین و ثبت نوبت، لطفاً با کلینیک تماس حاصل فرمایید.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="پیام به پیامک بیمار"
                      >
                        <MessageSquare size={15} />
                      </a>
                    )}

                    {/* Convert to Appointment */}
                    {e.status !== 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => handleConvertToAppointment(e)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="تبدیل به نوبت تقویم"
                      >
                        <Calendar size={15} />
                      </button>
                    )}

                    {/* Quick Status: Notified */}
                    {e.status === 'waiting' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(e, 'notified')}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="علامت‌گذاری به عنوان اطلاع داده شد"
                      >
                        <Bell size={15} />
                      </button>
                    )}

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => openEditModal(e)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                      title="ویرایش"
                    >
                      <Edit2 size={15} />
                    </button>

                    {/* Cancel */}
                    {e.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(e)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-700/60 touch-manipulation"
                        title="لغو از لیست انتظار"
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
  // Grid View
  // ===========================================================================
  const renderWaitingGrid = () => (
    <div className="space-y-3">
      {filteredEntries.map((e) => {
        const meta = getStatusMeta(e.status)
        const priority = e.priority ?? 2
        const pColor = priorityColors[priority] || 'slate'
        const pLabel = priorityLabels[priority] || 'متوسط'
        const colorKey = getHashColor(e.patient_id || e.id)
        const theme = tileThemes[colorKey]
        const pName = patientName(e)
        const pat = e.patient || patientMap.get(e.patient_id)
        const initials = getInitials(pName)
        const colorClass = getAvatarColor(pat?.id || e.patient_id || pName)
        const phone = patientPhone(e)

        return (
          <div
            key={e.id}
            data-testid="floot-waitinglist-card"
            className="relative group/row rounded-2xl overflow-hidden card-shadow dark:card-shadow bg-white dark:bg-slate-800 transition-all duration-300 border border-slate-200/80 dark:border-slate-700"
          >
            <div
              className={`absolute inset-0 bg-gradient-to-br ${theme.bg} opacity-100 transition-opacity duration-500`}
            />
            <div
              className={`absolute -right-20 -top-20 w-64 h-64 bg-gradient-to-br ${theme.blob} rounded-full blur-3xl breathe-slow mix-blend-multiply dark:mix-blend-screen pointer-events-none opacity-40 group-hover/row:opacity-70 transition-opacity duration-700`}
            />

            <div className="relative z-10 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* Patient Avatar */}
                  <button
                    type="button"
                    onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                    title="مشاهده پرونده کامل بیمار"
                  >
                    {initials}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors cursor-pointer text-right"
                        title="مشاهده پرونده کامل بیمار"
                      >
                        {pName}
                      </button>

                      {pat?.file_number && (
                        <button
                          type="button"
                          onClick={() => e.patient_id && navigate(`/patients/${e.patient_id}`)}
                          title="شماره پرونده بیمار"
                          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-mono text-2xs font-bold hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                        >
                          #{toPersianDigits(pat.file_number)}
                        </button>
                      )}

                      <Badge color={pColor}>{pLabel}</Badge>
                      <Badge color={meta.color}>{meta.label}</Badge>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      پزشک معالج: <span className="font-bold text-slate-700 dark:text-slate-200">{doctorName(e)}</span>
                    </p>

                    {e.reason && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{e.reason}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Details & Sterile Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                  {e.preferred_date && (
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar size={13} className="text-teal-600" />
                      {toJalaliDisplay(e.preferred_date)}
                      {e.preferred_time && ` — ساعت ${formatTime(e.preferred_time)}`}
                    </span>
                  )}
                </div>

                {/* Sterile Action Buttons */}
                <div className="flex items-center gap-1.5">
                  {phone && (
                    <>
                      <a
                        href={`tel:${phone}`}
                        onClick={() => {
                          h.tap()
                          chimes.playPop()
                        }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/80 dark:bg-slate-700/80 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-600"
                        title="تماس تلفنی با بیمار"
                      >
                        <Phone size={14} />
                      </a>
                      <a
                        href={`sms:+${phone.replace(/\D/g, '').replace(/^0/, '98')}?body=${encodeURIComponent(`سلام ${pName} عزیز، وقت خالی در کلینیک دندانپزشکی مینادنت برای شما فراهم شد. جهت تعیین و ثبت نوبت، لطفاً با کلینیک تماس حاصل فرمایید.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/80 dark:bg-slate-700/80 text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-600"
                        title="پیام در پیامک"
                      >
                        <MessageSquare size={14} />
                      </a>
                    </>
                  )}

                  {e.status !== 'scheduled' && (
                    <button
                      type="button"
                      onClick={() => handleConvertToAppointment(e)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded-xl bg-teal-700 text-white hover:bg-teal-700 transition-colors text-xs font-bold press-scale cursor-pointer touch-manipulation"
                      title="ایجاد نوبت رسمی در تقویم"
                    >
                      <Calendar size={13} />
                      <span>ثبت نوبت</span>
                    </button>
                  )}

                  {e.status === 'waiting' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(e, 'notified')}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/80 dark:bg-slate-700/80 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-600"
                      title="ثبت اطلاع‌رسانی به بیمار"
                    >
                      <Bell size={14} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(e)}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/80 dark:bg-slate-700/80 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors press-scale border border-slate-200/60 dark:border-slate-600"
                    title="ویرایش نوبت انتظار"
                  >
                    <Edit2 size={14} />
                  </button>

                  {e.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(e)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/80 dark:bg-slate-700/80 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors press-scale border border-slate-200/60 dark:border-slate-600"
                      title="لغو از لیست انتظار"
                    >
                      <Ban size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })}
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

      {/* Obsidian & Ivory Pro WaitingList Hero */}
      <div
        data-testid="floot-waitinglist-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 shadow-inner border border-amber-300/30 flex items-center justify-center text-amber-200 shrink-0">
              <Clock size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-white tracking-tight">
                  لیست انتظار نوبت و زمان‌های شناور
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>سامانه تخصیص خودکار وقت کنسلی</span>
                </span>
              </div>
              <p className="text-xs text-stone-300/85 mt-0.5">
                پایش هوشمند بیماران در انتظار و تخصیص خودکار زمان‌های کنسلی کلینیک
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={openCreateModal}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
              aria-label="افزودن به لیست انتظار"
            >
              <Plus size={16} strokeWidth={2.6} />
              <span>+ نوبت انتظار جدید</span>
            </button>
          </div>
        </div>
      </div>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (Visible on Mobile & Desktop) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="waitinglist-quick-stats">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-teal-100/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-teal-800 dark:text-teal-300 mb-0.5">کل در انتظار</span>
          <span className="text-base sm:text-xl font-black text-teal-950 dark:text-teal-100 font-mono">
            {toPersianDigits(stats.total)} <span className="text-2xs font-medium">نفر</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-rose-100/90 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-rose-800 dark:text-rose-300 mb-0.5">فوری و اورژانسی</span>
          <span className="text-base sm:text-xl font-black text-rose-950 dark:text-rose-100 font-mono">
            {toPersianDigits(stats.urgent)} <span className="text-2xs font-medium">مورد</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">اطلاع داده شد</span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {toPersianDigits(stats.notified)} <span className="text-2xs font-medium">نفر</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-emerald-800 dark:text-emerald-300 mb-0.5">زمان‌بندی شد</span>
          <span className="text-base sm:text-xl font-black text-emerald-950 dark:text-emerald-100 font-mono">
            {toPersianDigits(stats.scheduled)} <span className="text-2xs font-medium">نفر</span>
          </span>
        </div>
      </div>

      {/* Horizontal Quick Filter Scroll Rail */}
      <div
        data-testid="floot-waitinglist-pills"
        className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1"
      >
        <button
          type="button"
          onClick={() => {
            h.select()
            setFilterStatus('all')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
            filterStatus === 'all'
              ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm font-black'
              : 'bg-[#FFFDF9] dark:bg-slate-900/90 text-stone-800 dark:text-slate-200 hover:text-stone-950 dark:hover:text-white border border-stone-200/90 dark:border-slate-700/80 font-bold shadow-2xs'
          }`}
        >
          <span>همه ({toPersianDigits(statusCounts.all)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setFilterStatus('waiting')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
            filterStatus === 'waiting'
              ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm font-black'
              : 'bg-[#FFFDF9] dark:bg-amber-950/40 text-stone-800 dark:text-amber-300 border border-stone-200/90 hover:bg-stone-50 font-bold'
          }`}
        >
          <Clock size={14} />
          <span>در انتظار ({toPersianDigits(statusCounts.waiting)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setFilterStatus('notified')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
            filterStatus === 'notified'
              ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm font-black'
              : 'bg-[#FFFDF9] dark:bg-blue-950/40 text-stone-800 dark:text-blue-300 border border-stone-200/90 hover:bg-stone-50 font-bold'
          }`}
        >
          <Bell size={14} />
          <span>اطلاع داده شد ({toPersianDigits(statusCounts.notified)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setFilterStatus('scheduled')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
            filterStatus === 'scheduled'
              ? 'bg-emerald-600 text-white shadow-xs font-black'
              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 hover:bg-emerald-100 font-bold'
          }`}
        >
          <CheckCircle2 size={14} />
          <span>زمان‌بندی شد ({toPersianDigits(statusCounts.scheduled)})</span>
        </button>

        {statusCounts.cancelled > 0 && (
          <button
            type="button"
            onClick={() => {
              h.select()
              setFilterStatus('cancelled')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
              filterStatus === 'cancelled'
                ? 'bg-rose-600 text-white shadow-xs font-black'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/80 hover:bg-rose-100 font-bold'
            }`}
          >
            <Ban size={14} />
            <span>لغو شد ({toPersianDigits(statusCounts.cancelled)})</span>
          </button>
        )}
      </div>

      {/* Main Filter & ViewMode Toolbar */}
      <Card className="p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی لیست انتظار"
              placeholder="جستجوی بیمار، پرونده #، علت یا پزشک..."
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Waiting List Grid or Table */}
        <div className="lg:col-span-2">
          {/* Section Subheader */}
          <div
            data-testid="floot-waitinglist-section-header"
            className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200/60 dark:border-slate-800"
          >
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">فهرست بیماران در انتظار</h2>
              <span className="px-2 py-0.5 rounded-full text-2xs font-black bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/60 dark:border-teal-800">
                {toPersianDigits(filteredEntries.length)} بیمار
              </span>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              data-testid="waitinglist-quick-add"
              className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:text-teal-700 flex items-center gap-1 cursor-pointer press-scale"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>+ نوبت انتظار</span>
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<Clock size={56} />}
                title="موردی در لیست انتظار نیست"
                description={
                  searchQuery
                    ? 'هیچ بیماری با این مشخصات در لیست انتظار یافت نشد'
                    : 'برای افزودن اولین بیمار به لیست انتظار کلیک کنید'
                }
                action={
                  <Button onClick={openCreateModal} variant="primary" size="sm" className="press-scale">
                    <Plus size={14} className="inline ml-1" /> افزودن
                  </Button>
                }
              />
            </Card>
          ) : viewMode === 'table' ? (
            renderWaitingTable()
          ) : (
            renderWaitingGrid()
          )}
        </div>

        {/* Priority Chart Side Card */}
        <div>
          <Card className="p-5 border border-slate-200/80 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Clock size={16} className="text-teal-600" />
              <span>توزیع اولویت‌های انتظار</span>
            </h2>

            {entries.length === 0 ? (
              <EmptyState icon={<Clock size={40} />} title="داده‌ای موجود نیست" />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={priorityChartData}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <RTooltip
                    formatter={(v: number) => [`${toPersianDigits(v)} بیمار`, 'تعداد']}
                    contentStyle={{
                      direction: 'rtl',
                      fontSize: 12,
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {priorityChartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}

            <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-2xs">
              {priorityChartData.map((p, idx) => (
                <div
                  key={p.name}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">اولویت {p.name}</span>
                  </div>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {toPersianDigits(p.count)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Waiting List Entry Wizard */}
      <Wizard
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntry ? 'ویرایش نوبت انتظار' : 'افزودن به لیست انتظار'}
        step={wlWizardStep}
        onStepChange={setWlWizardStep}
        onFinish={handleSave}
        finishLabel={editingEntry ? 'ذخیره' : 'افزودن'}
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
                  onChange={(v) => setFormData((p) => ({ ...p, patient_id: v }))}
                  patients={patients}
                />
                <Select
                  label="پزشک مورد نظر (اختیاری)"
                  value={formData.doctor_id}
                  onChange={(v) => setFormData((p) => ({ ...p, doctor_id: v }))}
                  options={[
                    { value: '', label: 'بدون اولویت پزشک (اولین وقت خالی)' },
                    ...doctors
                      .filter((d) => d.is_active)
                      .map((d) => ({
                        value: d.id,
                        label: d.name ? `دکتر ${d.name}` : d.specialty || 'پزشک',
                      })),
                  ]}
                />
                <Select
                  label="سطح اولویت *"
                  value={formData.priority}
                  onChange={(v) => setFormData((p) => ({ ...p, priority: v }))}
                  options={priorityOptions}
                />
              </>
            ),
          },
          {
            label: 'زمان ترجیحی و علت',
            content: (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <PersianDateInput
                    label="تاریخ ترجیحی"
                    value={formData.preferred_date}
                    onChange={(v) => setFormData((p) => ({ ...p, preferred_date: v }))}
                  />
                  <Input
                    label="ساعت ترجیحی"
                    type="time"
                    value={formData.preferred_time}
                    onChange={(v) => setFormData((p) => ({ ...p, preferred_time: v }))}
                  />
                </div>
                <Input
                  label="دلیل مراجعه یا نوع درمان"
                  value={formData.reason}
                  onChange={(v) => setFormData((p) => ({ ...p, reason: v }))}
                  placeholder="مثلاً: درد شدید دندان، پرکردن، ویزیت..."
                />
                <Textarea
                  label="یادداشت‌های داخلی (اختیاری)"
                  value={formData.notes}
                  onChange={(v) => setFormData((p) => ({ ...p, notes: v }))}
                  placeholder="توضیحات تکمیلی..."
                  rows={3}
                />
              </>
            ),
          },
        ]}
      />

      {ConfirmActionModal}
    </div>
  )
}
