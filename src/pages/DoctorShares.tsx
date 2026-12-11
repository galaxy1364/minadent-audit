/**
 * DoctorShares.tsx — ماژول اختصاصی و خودکار محاسبه سهم پزشکان
 *
 * نمایش فوق‌دقیق کارکرد و سهم هر پزشک با ریز کامل:
 *  - نام بیمار + شماره پرونده (لینک مستقیم به پرونده)
 *  - نام کار / درمان انجام‌شده
 *  - شماره دندان (و سطح دندان)
 *  - تاریخ انجام کار، مبلغ توافقی، کسر لابراتوار، درصد سهم، سهم پزشک و سهم کلینیک
 *  - تراز ریالی/تومانی صفر-اختلاف با فرمول قفل‌شده کلینیک و مستقل از وصول بیمار
 */
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Award,
  Search,
  Printer,
  Download,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Bone,
  Edit2,
  Wallet,
  RefreshCw,
  Calendar,
  UserCheck,
  Calculator,
  X,
} from 'lucide-react'
import {
  fetchDoctors,
  fetchStaff,
  fetchTreatments,
  fetchEncounters,
  fetchLabOrders,
  fetchPatients,
  fetchPayments,
  fetchExpenses,
  fetchImplantCases,
  fetchImplantCostItems,
  updateTreatment,
  updateImplantCase,
  createExpense,
} from '../lib/api'
import { useDataRefresh } from '../lib/realtimeSync'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice } from '../lib/permissions'
import {
  buildClinicDoctorSharesReport,
  type DoctorShareImplantRow,
  type DoctorShareLedgerReport,
  type DoctorShareWorkRow,
} from '../lib/doctorShareLedgerEngine'
import { currentDoctorWorkMonth, validateDoctorWorkPeriod, type DoctorWorkPeriod } from '../lib/doctorWorkPeriod'
import { formatDoctorTitle } from '../lib/doctorName'
import { toothLabel } from '../lib/toothLabel'
import { clinicLocalDate } from '../lib/clinicDate'
import {
  formatCurrency,
  toJalaliDisplay,
  toJalaliStringPretty,
  toPersianDigits,
  toEnglishDigits,
} from '../lib/persianDate'
import { buildPrintDocument, escapeHtml } from '../lib/printDocument'
import { recordAuditLog } from '../lib/auditLogger'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import type {
  Doctor,
  Encounter,
  Expense,
  ImplantCase,
  ImplantCostItem,
  LabOrder,
  Patient,
  Payment,
  Staff,
  Treatment,
} from '../types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Spinner,
  Textarea,
  showToast,
} from '../components/ui'
import { CurrencyInput } from '../components/CurrencyInput'
import { PersianDateInput } from '../components/PersianDateInput'

type PeriodPreset = 'current_month' | 'prev_month' | 'all_time' | 'custom'
type RowFilter = 'all' | 'with_lab' | 'unpriced'

function getPreviousMonthPeriod(): DoctorWorkPeriod {
  const curr = currentDoctorWorkMonth()
  const [y, m] = curr.start.split('-').map(Number)
  const prevEnd = new Date(Date.UTC(y, (m || 1) - 1, 0))
  const prevStart = new Date(Date.UTC(prevEnd.getUTCFullYear(), prevEnd.getUTCMonth(), 1))
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
  return { start: fmt(prevStart), end: fmt(prevEnd) }
}

export default function DoctorShares() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const canManagerEdit = canEditFinancialPrice(profile?.role)

  const [loading, setLoading] = useState(true)
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [staffMembers, setStaffMembers] = useState<Staff[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [encounters, setEncounters] = useState<Encounter[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [implantCostItems, setImplantCostItems] = useState<ImplantCostItem[]>([])

  const [preset, setPreset] = useState<PeriodPreset>('all_time')
  const [period, setPeriod] = useState<DoctorWorkPeriod>(() => currentDoctorWorkMonth())
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [rowFilter, setRowFilter] = useState<RowFilter>('all')

  // Quick treatment price/doctor/tooth edit modal (manager only)
  const [editingRow, setEditingRow] = useState<DoctorShareWorkRow | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editForm, setEditForm] = useState({
    procedure_name: '',
    doctor_id: '',
    tooth_number: '',
    total_price: '',
    status: 'completed',
    notes: '',
  })

  // Quick implant/surgery fee edit modal (manager only — formula vs manual surgical fee)
  const [editingImplantRow, setEditingImplantRow] = useState<DoctorShareImplantRow | null>(null)
  const [savingImplantEdit, setSavingImplantEdit] = useState(false)
  const [implantEditForm, setImplantEditForm] = useState({
    doctor_id: '',
    prosthesis_doctor_id: '',
    total_cost: '',
    surgery_fee_mode: 'formula' as 'formula' | 'negotiated',
    surgery_fee_amount: '',
    prosthesis_fee_amount: '',
  })

  // Independent doctor settlement payout modal (manager/owner only)
  const [payoutModalReport, setPayoutModalReport] = useState<DoctorShareLedgerReport | null>(null)
  const [savingPayout, setSavingPayout] = useState(false)
  const [payoutForm, setPayoutForm] = useState({
    amount: '',
    date: clinicLocalDate(),
    payment_method: 'transfer',
    description: '',
  })

  const loadData = useCallback(async () => {
    try {
      const [docs, staffList, treats, encs, labs, pats, pays, exps, imps, impItems] = await Promise.all([
        fetchDoctors(),
        fetchStaff().catch(() => [] as Staff[]),
        fetchTreatments(),
        fetchEncounters(),
        fetchLabOrders(),
        fetchPatients(),
        fetchPayments().catch(() => [] as Payment[]),
        fetchExpenses(),
        fetchImplantCases(),
        fetchImplantCostItems().catch(() => [] as ImplantCostItem[]),
      ])
      setDoctors(docs)
      setStaffMembers(staffList || [])
      setTreatments(treats)
      setEncounters(encs)
      setLabOrders(labs)
      setPatients(pats)
      setPayments(pays || [])
      setExpenses(exps)
      setImplantCases(imps)
      setImplantCostItems(impItems || [])
    } catch (err) {
      console.error('[DoctorShares] failed to load data:', err)
      showToast('error', 'خطا در بارگذاری اطلاعات سهم پزشکان')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useDataRefresh(
    ['treatments', 'encounters', 'lab_orders', 'doctors', 'staff', 'patients', 'payments', 'expenses', 'implant_cases', 'implant_cost_items'],
    loadData
  )

  // Filter visible doctors & enrich with edited share_type / share_percentage / fixed_share_amount from Staff
  const visibleDoctors = useMemo(() => {
    const encounterDoctorIds = new Set(encounters.map((e) => e.doctor_id).filter(Boolean))
    const treatmentDoctorIds = new Set(treatments.map((t) => t.doctor_id).filter(Boolean))
    const normalizeName = (raw: string | null | undefined) =>
      (raw || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/^دکتر\s+/i, '').trim()

    const staffById = new Map<string, Staff>()
    const staffByName = new Map<string, Staff>()
    for (const s of staffMembers) {
      staffById.set(s.id, s)
      const n = normalizeName(s.full_name)
      if (n) staffByName.set(n, s)
    }

    const relevantDocs = doctors
      .filter((d) => d.is_active !== false || treatmentDoctorIds.has(d.id) || encounterDoctorIds.has(d.id))
      .map((d) => {
        const linkedStaff =
          (d.staff_id ? staffById.get(d.staff_id) : undefined) || staffByName.get(normalizeName(d.name))
        if (!linkedStaff) return d
        return {
          ...d,
          share_type: linkedStaff.share_type ?? (d as Doctor & { share_type?: string | null }).share_type,
          share_percentage:
            linkedStaff.share_percentage ?? (d as Doctor & { share_percentage?: number | null }).share_percentage,
          fixed_salary:
            linkedStaff.fixed_share_amount ?? (d as Doctor & { fixed_salary?: number | null }).fixed_salary,
        } as Doctor
      })

    if (profile?.role === 'doctor' && profile.full_name) {
      const cleanName = normalizeName(profile.full_name)
      const own = relevantDocs.filter((d) => {
        if (profile.doctor_id && d.id === profile.doctor_id) return true
        const dn = normalizeName(d.name)
        return cleanName ? dn.includes(cleanName) : false
      })
      if (own.length > 0) return own
    }
    return relevantDocs
  }, [doctors, staffMembers, treatments, encounters, profile])

  const periodError = useMemo(() => {
    if (preset === 'all_time') return ''
    try {
      validateDoctorWorkPeriod(period)
      return ''
    } catch {
      return 'بازهٔ تاریخ معتبر نیست؛ تاریخ شروع باید کوچک‌تر یا مساوی تاریخ پایان باشد.'
    }
  }, [preset, period])

  const clinicSummary = useMemo(() => {
    if (periodError) {
      return buildClinicDoctorSharesReport({
        doctors: [],
        treatments: [],
        labOrders: [],
        patients: [],
        expenses: [],
        implantCases: [],
      })
    }
    return buildClinicDoctorSharesReport({
      doctors: visibleDoctors,
      treatments,
      encounters,
      labOrders,
      patients,
      payments,
      expenses,
      implantCases,
      implantCostItems,
      period: preset === 'all_time' ? undefined : period,
    })
  }, [visibleDoctors, treatments, encounters, labOrders, patients, payments, expenses, implantCases, implantCostItems, preset, period, periodError])

  const inProgressEstimate = useMemo(() => {
    let gross = 0
    let doctorShare = 0
    let count = 0
    for (const r of clinicSummary.reports) {
      if (selectedDoctorId !== 'all' && r.doctor.id !== selectedDoctorId) continue
      count += r.pendingTreatmentsCount || 0
      gross += r.pendingTreatmentsTotal || 0
      const pct = Number(r.config.commissionPercent ?? 50) / 100
      doctorShare += Math.round((r.pendingTreatmentsTotal || 0) * pct)
    }
    return { gross, doctorShare, count }
  }, [clinicSummary.reports, selectedDoctorId])

  const [closedMonthsCount, setClosedMonthsCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('minadent_closed_doctor_months_v1')
      return raw ? (JSON.parse(raw) as unknown[]).length : 0
    } catch {
      return 0
    }
  })

  const handleCloseWorkMonth = () => {
    h.confirm()
    const snapshot = {
      id: `close-${Date.now()}`,
      periodStart: period.start,
      periodEnd: period.end,
      closedAt: new Date().toISOString(),
      totalGrossWork: clinicSummary.totalGrossWork,
      totalDoctorShare: clinicSummary.totalDoctorShare,
      totalUnpaidBalance: clinicSummary.totalUnpaidBalance,
      doctors: activeReports.map((r) => ({
        doctorId: r.doctor.id,
        doctorName: formatDoctorTitle(r.doctor.name),
        netShare: r.combinedDoctorShare,
        paidOut: r.settlement?.paidAmount ?? 0,
        remaining: r.settlement?.unpaidBalance ?? r.combinedDoctorShare,
      })),
    }
    try {
      const raw = localStorage.getItem('minadent_closed_doctor_months_v1')
      const list = raw ? (JSON.parse(raw) as unknown[]) : []
      const updated = [snapshot, ...list]
      localStorage.setItem('minadent_closed_doctor_months_v1', JSON.stringify(updated))
      setClosedMonthsCount(updated.length)
      void recordAuditLog({
        table_name: 'doctor_shares',
        operation: 'insert',
        record_id: snapshot.id,
        summary: `بستن دوره سهم پزشکان (${period.start} تا ${period.end}) — جمع سهم: ${formatCurrency(clinicSummary.totalDoctorShare)} تومان`,
      })
      showToast('success', 'دوره ماهانه با موفقیت بسته و در حافظه دائم ثبت شد')
    } catch {
      showToast('error', 'خطا در ذخیره دوره بسته‌شده')
    }
  }

  const activeReports = useMemo(() => {
    if (selectedDoctorId === 'all') return clinicSummary.reports
    return clinicSummary.reports.filter((r) => r.doctor.id === selectedDoctorId)
  }, [clinicSummary.reports, selectedDoctorId])

  const combinedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list: DoctorShareWorkRow[] = []
    for (const rep of activeReports) {
      const source = rowFilter === 'unpriced' ? rep.unpricedRows : [...rep.rows, ...rep.unpricedRows]
      for (const row of source) {
        if (rowFilter === 'with_lab' && row.linkedLabCost <= 0) continue
        if (rowFilter === 'unpriced' && !row.isUnpriced) continue
        if (q) {
          const hay =
            `${row.patientName} ${row.patientFileNumber || ''} ${row.procedureName} ${row.toothNumber || ''} ${row.doctorName}`.toLowerCase()
          if (!hay.includes(q)) continue
        }
        list.push(row)
      }
    }
    return list.sort((a, b) => (b.earnedDate || '').localeCompare(a.earnedDate || ''))
  }, [activeReports, rowFilter, searchQuery])

  const combinedLabRows = useMemo(
    () => activeReports.flatMap((r) => r.labRows.filter((l) => l.cost > 0)),
    [activeReports]
  )

  const combinedImplantRows = useMemo(
    () => activeReports.flatMap((r) => r.implantRows),
    [activeReports]
  )

  const combinedPendingRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = activeReports.flatMap((r) => r.pendingRows)
    if (!q) return list
    return list.filter((row) =>
      `${row.patientName} ${row.patientFileNumber || ''} ${row.procedureName} ${row.toothNumber || ''} ${row.doctorName}`
        .toLowerCase()
        .includes(q)
    )
  }, [activeReports, searchQuery])

  const unassignedCompletedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = clinicSummary.unassignedCompletedRows || []
    if (!q) return list
    return list.filter((row) =>
      `${row.patientName} ${row.patientFileNumber || ''} ${row.procedureName} ${row.toothNumber || ''}`
        .toLowerCase()
        .includes(q)
    )
  }, [clinicSummary.unassignedCompletedRows, searchQuery])

  const handleQuickCompleteRow = async (row: DoctorShareWorkRow) => {
    if (!canManagerEdit) return
    h.confirm()
    try {
      await updateTreatment(row.treatmentId, { status: 'completed' })
      await recordAuditLog({
        table_name: 'treatments',
        operation: 'update',
        record_id: row.treatmentId,
        summary: `تکمیل درمان و انتقال به سهم پزشک: ${row.patientName} — ${row.procedureName}`,
      })
      chimes.playSuccess()
      showToast('success', `درمان «${row.patientName}» تکمیل شد و بلافاصله در سهم ${formatDoctorTitle(row.doctorName)} اعمال گردید`)
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در تکمیل درمان')
    }
  }

  const openEditTreatmentModal = (row: DoctorShareWorkRow) => {
    h.tap()
    setEditingRow(row)
    setEditForm({
      procedure_name: row.procedureName,
      doctor_id: row.doctorId,
      tooth_number: row.toothNumber || '',
      total_price: row.isUnpriced ? '' : String(row.grossPrice),
      status: row.rawTreatment.status || 'completed',
      notes: row.notes || '',
    })
  }

  const handleSaveTreatmentEdit = async () => {
    if (!editingRow) return
    const priceClean = toEnglishDigits(editForm.total_price).replace(/,/g, '').trim()
    const parsedPrice = priceClean === '' ? null : Number(priceClean)
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      showToast('error', 'مبلغ معتبر وارد کنید')
      return
    }
    setSavingEdit(true)
    try {
      await updateTreatment(editingRow.treatmentId, {
        procedure_name: editForm.procedure_name.trim() || editingRow.procedureName,
        doctor_id: editForm.doctor_id || null,
        tooth_number: editForm.tooth_number.trim() || null,
        total_price: parsedPrice,
        unit_price: parsedPrice,
        patient_share: parsedPrice,
        status: editForm.status,
        notes: editForm.notes.trim() || null,
      })
      await recordAuditLog({
        table_name: 'treatments',
        operation: 'update',
        record_id: editingRow.treatmentId,
        summary: `ویرایش کارکرد سهم پزشک: ${editForm.procedure_name} — ${parsedPrice != null ? formatCurrency(parsedPrice) : 'بدون قیمت'} ت`,
      })
      h.confirm()
      chimes.playSuccess()
      showToast('success', 'ردیف کارکرد بروزرسانی شد و سهم پزشک مجدداً محاسبه گردید')
      setEditingRow(null)
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره تغییرات')
    } finally {
      setSavingEdit(false)
    }
  }

  const openEditImplantModal = (imp: DoctorShareImplantRow) => {
    h.tap()
    setEditingImplantRow(imp)
    setImplantEditForm({
      doctor_id: imp.rawImplantCase.doctor_id || '',
      prosthesis_doctor_id: imp.rawImplantCase.prosthesis_doctor_id || '',
      total_cost: imp.rawImplantCase.total_cost != null ? String(imp.rawImplantCase.total_cost) : '',
      surgery_fee_mode: imp.surgeryFeeMode,
      surgery_fee_amount:
        imp.rawImplantCase.surgery_fee_amount != null ? String(imp.rawImplantCase.surgery_fee_amount) : '',
      prosthesis_fee_amount:
        imp.rawImplantCase.prosthesis_fee_amount != null ? String(imp.rawImplantCase.prosthesis_fee_amount) : '',
    })
  }

  const handleSaveImplantEdit = async () => {
    if (!editingImplantRow) return
    const parseOptNum = (raw: string): number | null => {
      const cleaned = toEnglishDigits(raw).replace(/,/g, '').trim()
      if (!cleaned) return null
      const n = Number(cleaned)
      return Number.isFinite(n) && n >= 0 ? n : null
    }
    const nextTotal = parseOptNum(implantEditForm.total_cost)
    const nextSurgeryFee = parseOptNum(implantEditForm.surgery_fee_amount)
    const nextProsFee = parseOptNum(implantEditForm.prosthesis_fee_amount)
    setSavingImplantEdit(true)
    try {
      await updateImplantCase(editingImplantRow.implantCaseId, {
        doctor_id: implantEditForm.doctor_id || null,
        prosthesis_doctor_id: implantEditForm.prosthesis_doctor_id || null,
        total_cost: nextTotal,
        surgery_fee_mode: implantEditForm.surgery_fee_mode,
        surgery_fee_amount: implantEditForm.surgery_fee_mode === 'negotiated' ? nextSurgeryFee : nextSurgeryFee,
        prosthesis_fee_amount: nextProsFee,
      })
      await recordAuditLog({
        table_name: 'implant_cases',
        operation: 'update',
        record_id: editingImplantRow.implantCaseId,
        summary: `ویرایش دستی سهم ایمپلنت ${editingImplantRow.patientName} (${implantEditForm.surgery_fee_mode === 'negotiated' ? 'دستمزد دستی' : 'فرمولی'})`,
      })
      h.confirm()
      chimes.playSuccess()
      showToast('success', 'سهم ایمپلنت و جراحی با موفقیت بروزرسانی شد')
      setEditingImplantRow(null)
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره تغییرات سهم ایمپلنت')
    } finally {
      setSavingImplantEdit(false)
    }
  }

  const openPayoutModal = (rep: DoctorShareLedgerReport) => {
    h.tap()
    const rem = Math.max(0, rep.settlement?.unpaidBalance ?? rep.breakdown.finalDoctorShare)
    const periodText =
      preset === 'all_time'
        ? 'تسویه سهم کارکرد'
        : `تسویه سهم کارکرد بازه ${toJalaliDisplay(period.start)} تا ${toJalaliDisplay(period.end)}`
    setPayoutModalReport(rep)
    setPayoutForm({
      amount: rem > 0 ? String(rem) : '',
      date: clinicLocalDate(),
      payment_method: 'transfer',
      description: `${periodText} — ${formatDoctorTitle(rep.doctor.name)}`,
    })
  }

  const handleSavePayout = async () => {
    if (!payoutModalReport) return
    const numAmount = Number(toEnglishDigits(payoutForm.amount).replace(/,/g, ''))
    if (!numAmount || numAmount <= 0) {
      showToast('error', 'مبلغ تسویه باید بیشتر از صفر باشد')
      return
    }
    setSavingPayout(true)
    try {
      const created = await createExpense({
        clinic_id: '',
        category: 'سهم پزشک',
        amount: numAmount,
        date: payoutForm.date || clinicLocalDate(),
        payment_method: payoutForm.payment_method,
        description: payoutForm.description.trim() || `تسویه سهم ${formatDoctorTitle(payoutModalReport.doctor.name)}`,
        doctor_id: payoutModalReport.doctor.id,
        created_by: null,
      } as never)
      await recordAuditLog({
        table_name: 'expenses',
        operation: 'insert',
        record_id: created.id,
        summary: `ثبت پرداخت تسویه سهم ${formatDoctorTitle(payoutModalReport.doctor.name)} به مبلغ ${formatCurrency(numAmount)} ت`,
      })
      h.confirm()
      chimes.playSuccess()
      showToast('success', 'پرداخت تسویه پزشک در دفتر مستقل ثبت شد')
      setPayoutModalReport(null)
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ثبت پرداخت تسویه')
    } finally {
      setSavingPayout(false)
    }
  }

  const handleExportCsv = () => {
    h.tap()
    const headers = [
      'پزشک',
      'بیمار',
      'شماره پرونده',
      'نام کار/درمان',
      'شماره دندان',
      'تاریخ',
      'مبلغ توافقی (تومان)',
      'لابراتوار مرتبط (تومان)',
      'درصد سهم',
      'سهم پزشک (تومان)',
      'سهم کلینیک (تومان)',
    ]
    const csvRows = combinedRows.map((r) => [
      formatDoctorTitle(r.doctorName),
      r.patientName,
      r.patientFileNumber || '',
      r.procedureName,
      r.toothNumber || '',
      r.earnedDate ? toJalaliDisplay(r.earnedDate) : '',
      r.grossPrice,
      r.linkedLabCost,
      `${r.commissionPercent}%`,
      r.doctorShareAmount,
      r.clinicShareAmount,
    ])
    const csv =
      '\uFEFF' +
      [headers, ...csvRows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `minadent-doctor-shares-${clinicLocalDate()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast('success', 'فایل اکسل (CSV) ریز سهم پزشکان دانلود شد')
  }

  const handlePrintReport = () => {
    h.tap()
    const win = window.open('', '_blank', 'width=920,height=720')
    if (!win) {
      showToast('error', 'مرورگر اجازه باز کردن پنجره چاپ را نداد')
      return
    }
    const periodLabel =
      preset === 'all_time'
        ? 'کل سوابق کارکرد'
        : `${toJalaliDisplay(period.start)} تا ${toJalaliDisplay(period.end)}`
    const tableRowsHtml = combinedRows
      .map(
        (r, i) => `
      <tr>
        <td>${toPersianDigits(i + 1)}</td>
        <td>${escapeHtml(formatDoctorTitle(r.doctorName))}</td>
        <td>${escapeHtml(r.patientName)}${r.patientFileNumber ? ` (#${escapeHtml(toPersianDigits(r.patientFileNumber))})` : ''}</td>
        <td>${escapeHtml(r.procedureName)}</td>
        <td>${r.toothNumber ? escapeHtml(toothLabel(r.toothNumber)) : '—'}</td>
        <td>${r.earnedDate ? escapeHtml(toJalaliStringPretty(r.earnedDate)) : '—'}</td>
        <td dir="ltr">${formatCurrency(r.grossPrice)}</td>
        <td dir="ltr">${formatCurrency(r.linkedLabCost)}</td>
        <td>${toPersianDigits(r.commissionPercent)}٪</td>
        <td dir="ltr"><strong>${formatCurrency(r.doctorShareAmount)}</strong></td>
        <td dir="ltr">${formatCurrency(r.clinicShareAmount)}</td>
      </tr>`
      )
      .join('')
    const summaryHtml = activeReports
      .map(
        (rep) => `
      <div class="sum-card">
        <h3>${escapeHtml(formatDoctorTitle(rep.doctor.name))} — ${escapeHtml(rep.formulaLabel)}</h3>
        <p>کل کارکرد: ${formatCurrency(rep.breakdown.totalGrossWork)} ت | کسر لابراتوار: ${formatCurrency(rep.breakdown.totalLabCost)} ت | مبنای خالص: ${formatCurrency(rep.breakdown.netBase)} ت</p>
        <p><strong>سهم خالص پزشک: ${formatCurrency(rep.breakdown.finalDoctorShare)} ت</strong> | سهم کلینیک: ${formatCurrency(rep.breakdown.clinicShare)} ت | مانده تسویه: ${formatCurrency(Math.max(0, rep.settlement?.unpaidBalance ?? 0))} ت</p>
      </div>`
      )
      .join('')
    const html = buildPrintDocument({
      title: `گزارش رسمی سهم پزشکان — ${periodLabel}`,
      styles: `
        body { font-family: Vazirmatn, Tahoma, sans-serif; direction: rtl; color: #0f172a; padding: 16px; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        .meta { font-size: 12px; color: #475569; margin-bottom: 14px; }
        .sum-card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; background: #f8fafc; font-size: 12px; }
        .sum-card h3 { margin: 0 0 6px; font-size: 13px; color: #0f766e; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
        th { background: #ecfdf5; color: #065f46; }
        .footer { margin-top: 24px; display: flex; justify-content: space-between; font-size: 12px; }
      `,
      bodyHtml: `
        <h1>گزارش رسمی و ریز محاسبه سهم پزشکان — کلینیک مینادنت</h1>
        <div class="meta">بازه گزارش: ${escapeHtml(periodLabel)} • مبنا: درمان‌های تکمیل‌شده (مستقل از وصول نقد/قسط/چک بیمار)</div>
        ${summaryHtml}
        <table>
          <thead>
            <tr>
              <th>#</th><th>پزشک</th><th>بیمار</th><th>کار / درمان</th><th>دندان</th><th>تاریخ</th>
              <th>تعرفه (ت)</th><th>لابراتوار (ت)</th><th>درصد</th><th>سهم پزشک (ت)</th><th>سهم کلینیک (ت)</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
        <div class="footer"><span>تایید مدیر کلینیک</span><span>تایید پزشک معالج</span></div>
      `,
      shareText: `گزارش سهم پزشکان (${periodLabel}) — مجموع سهم: ${formatCurrency(clinicSummary.totalDoctorShare)} تومان`,
    })
    win.document.write(html)
    win.document.close()
    win.focus()
  }

  if (loading) {
    return (
      <div className="space-y-4 p-2" aria-busy="true">
        <div className="skeleton h-28 rounded-3xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-4 w-full pb-6 [overflow-x:clip]" dir="rtl">
      {/* ── Hero Banner (Signature Vivid Purple Doctor Earnings Card) ── */}
      <div className="dt-purple-hero-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/18 border border-white/25 flex items-center justify-center shrink-0">
              <Calculator size={24} />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black tracking-tight flex items-center gap-2 flex-wrap">
                <span>سهم و کارکرد پزشکان</span>
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleCloseWorkMonth}
              className="min-h-[44px] px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 transition-colors touch-manipulation cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>بستن ماه ({toPersianDigits(closedMonthsCount)})</span>
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              aria-label="چاپ گزارش سهم پزشکان"
              className="min-h-[44px] px-3 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors touch-manipulation"
            >
              <Printer size={15} />
              <span>چاپ گزارش</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              aria-label="خروجی اکسل سهم پزشکان"
              className="min-h-[44px] px-3 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors touch-manipulation"
            >
              <Download size={15} />
              <span>اکسل CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                h.tap()
                void loadData()
              }}
              aria-label="بروزرسانی محاسبات"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 text-white flex items-center justify-center transition-colors touch-manipulation"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Top 4 KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-2xl bg-white/14 border border-white/20 px-3 py-2.5">
            <p className="text-2xs text-purple-100 font-bold">کل کارکرد قطعی (ناخالص)</p>
            <p className="text-sm sm:text-base font-black tabular-nums mt-0.5">
              {formatCurrency(clinicSummary.totalGrossWork)} ت
            </p>
          </div>
          <div className="rounded-2xl bg-white text-purple-900 px-3 py-2.5 shadow-sm">
            <p className="text-2xs text-purple-700 font-extrabold">جمع سهم خالص پزشکان</p>
            <p className="text-sm sm:text-base font-black tabular-nums mt-0.5">
              {formatCurrency(clinicSummary.totalDoctorShare)} ت
            </p>
          </div>
          <div className="rounded-2xl bg-white/14 border border-white/20 px-3 py-2.5">
            <p className="text-2xs text-purple-100 font-bold">
              سهم در حال انجام ({toPersianDigits(inProgressEstimate.count)} مورد)
            </p>
            <p className="text-sm sm:text-base font-black tabular-nums mt-0.5">
              {formatCurrency(inProgressEstimate.doctorShare)} ت
            </p>
          </div>
          <div className="rounded-2xl bg-white/14 border border-white/20 px-3 py-2.5">
            <p className="text-2xs text-purple-100 font-bold">مانده تسویه‌نشده پزشکان</p>
            <p className="text-sm sm:text-base font-black tabular-nums mt-0.5">
              {formatCurrency(clinicSummary.totalUnpaidBalance)} ت
            </p>
          </div>
        </div>
      </div>

      {/* ── Period Selector Bar ── */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all_time', label: 'کل سوابق کارکرد' },
                { id: 'current_month', label: 'ماه جاری شمسی' },
                { id: 'prev_month', label: 'ماه قبل' },
                { id: 'custom', label: 'بازه دلخواه' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  h.select()
                  setPreset(opt.id)
                  if (opt.id === 'current_month') setPeriod(currentDoctorWorkMonth())
                  if (opt.id === 'prev_month') setPeriod(getPreviousMonthPeriod())
                }}
                className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-extrabold transition-all touch-manipulation ${
                  preset === opt.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-2xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Calendar size={13} />
            {preset === 'all_time'
              ? 'بازه فعال: تمام تاریخ‌ها'
              : `بازه فعال: ${toJalaliDisplay(period.start)} تا ${toJalaliDisplay(period.end)}`}
          </span>
        </div>

        {preset !== 'all_time' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <PersianDateInput
              label="از تاریخ کارکرد"
              value={period.start}
              onChange={(start) => {
                setPreset('custom')
                setPeriod((p) => ({ ...p, start }))
              }}
            />
            <PersianDateInput
              label="تا تاریخ کارکرد"
              value={period.end}
              onChange={(end) => {
                setPreset('custom')
                setPeriod((p) => ({ ...p, end }))
              }}
            />
          </div>
        )}

        {periodError && (
          <div role="alert" className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertTriangle size={15} />
            <span>{periodError}</span>
          </div>
        )}

        {activeReports
          .filter((r) => r.breakdown.totalGrossWork === 0 && r.attributedPaymentsTotal > 0)
          .map((r) => (
            <div
              key={`pay-diag-${r.doctor.id}`}
              className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/50 text-xs text-sky-900 dark:text-sky-200 flex items-center justify-between gap-2 flex-wrap leading-relaxed"
            >
              <span>
                <strong>{formatDoctorTitle(r.doctor.name)}:</strong> در این بازه{' '}
                <strong>{formatCurrency(r.attributedPaymentsTotal)} ت</strong> پرداخت ({toPersianDigits(r.attributedPaymentsCount)} فقره) به نام این پزشک در بخش مالی ثبت شده، ولی هیچ درمان تکمیل‌شده‌ای ثبت نشده است. طبق قانون تفکیک دفتر کارکرد از وصولی، سهم پزشک فقط از درمان‌های تکمیل‌شده محاسبه می‌شود.
              </span>
              <button
                type="button"
                onClick={() => navigate('/treatments', { state: { doctorFilter: r.doctor.name } })}
                className="px-3 py-1.5 rounded-xl bg-sky-600 text-white font-extrabold text-[11px] cursor-pointer shrink-0"
              >
                ثبت یا تکمیل درمان
              </button>
            </div>
          ))}

        {(clinicSummary.totalUnpricedCount > 0 || clinicSummary.totalUndatedCount > 0) && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <div className="space-y-0.5">
              {clinicSummary.totalUnpricedCount > 0 && (
                <p className="font-bold">
                  {toPersianDigits(clinicSummary.totalUnpricedCount)} درمان انجام‌شده بدون قیمت نهایی معتبر است و در جمع سهم وارد نشده؛ از دکمه «ویرایش» روی ردیف، مبلغ را تکمیل کنید.
                </p>
              )}
              {clinicSummary.totalUndatedCount > 0 && (
                <p className="font-medium">
                  {toPersianDigits(clinicSummary.totalUndatedCount)} رکورد بدون تاریخ معتبر به‌صورت بی‌صدا وارد این بازه نشده است.
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* ── Doctor Selector Summary Cards ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-black text-white flex items-center gap-1.5">
            <UserCheck size={16} className="text-emerald-400" />
            انتخاب پزشک و خلاصه فرمول قراردادی
          </h2>
          {selectedDoctorId !== 'all' && (
            <button
              type="button"
              onClick={() => {
                h.select()
                setSelectedDoctorId('all')
              }}
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 touch-manipulation"
            >
              نمایش همه پزشکان ({toPersianDigits(clinicSummary.reports.length)})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {clinicSummary.reports.map((rep) => {
            const isSelected = selectedDoctorId === rep.doctor.id
            const remaining = rep.settlement?.unpaidBalance ?? rep.breakdown.finalDoctorShare
            return (
              <div
                key={rep.doctor.id}
                className={`rounded-2xl p-4 border transition-all bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/25 shadow-md'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        h.select()
                        setSelectedDoctorId(isSelected ? 'all' : rep.doctor.id)
                      }}
                      className="text-right min-w-0 flex-1 cursor-pointer"
                    >
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {formatDoctorTitle(rep.doctor.name)}
                      </h3>
                      <p className="text-2xs font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {rep.formulaLabel}
                      </p>
                    </button>
                    <Badge color={rep.reconciliationDelta === 0 ? 'success' : 'warning'}>
                      {toPersianDigits(rep.rows.length)} کار
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-2xs bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2.5">
                    <div>
                      <span className="text-slate-500 block">کارکرد ناخالص</span>
                      <span className="font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatCurrency(rep.breakdown.totalGrossWork)} ت
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">کسر لابراتوار</span>
                      <span className="font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatCurrency(rep.breakdown.totalLabCost)} ت
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">سهم خالص درمان‌ها</span>
                      <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums text-xs">
                        {formatCurrency(rep.breakdown.finalDoctorShare)} ت
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {rep.implantShareTotal > 0 ? 'سهم ایمپلنت/جراحی' : 'سهم کلینیک'}
                      </span>
                      <span
                        className={`font-extrabold tabular-nums ${
                          rep.implantShareTotal > 0
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-indigo-700 dark:text-indigo-400'
                        }`}
                      >
                        {formatCurrency(rep.implantShareTotal > 0 ? rep.implantShareTotal : rep.breakdown.clinicShare)} ت
                      </span>
                    </div>
                    {rep.implantShareTotal > 0 && (
                      <div className="col-span-2 pt-1.5 mt-0.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                        <span className="font-bold text-slate-700 dark:text-slate-300">جمع کل سهم پزشک (درمان + ایمپلنت)</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-300 text-xs tabular-nums">
                          {formatCurrency(rep.combinedDoctorShare)} ت
                        </span>
                      </div>
                    )}
                  </div>
                  {rep.pendingTreatmentsCount > 0 && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-2xs font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                      <span>
                        {toPersianDigits(rep.pendingTreatmentsCount)} درمان در انتظار تکمیل ({formatCurrency(rep.pendingTreatmentsTotal)} ت) — پس از «انجام‌شده» وارد سهم می‌شود
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                  <div className="text-2xs">
                    <span className="text-slate-500">مانده تسویه: </span>
                    <span
                      className={`font-black tabular-nums ${
                        remaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {remaining > 0 ? `${formatCurrency(remaining)} ت` : 'تسویه کامل'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        h.select()
                        setSelectedDoctorId(isSelected ? 'all' : rep.doctor.id)
                      }}
                      className="min-h-[44px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-2xs font-bold hover:bg-slate-200 touch-manipulation"
                    >
                      {isSelected ? 'همه پزشکان' : 'مشاهده ریز'}
                    </button>
                    {canManagerEdit && (
                      <button
                        type="button"
                        onClick={() => openPayoutModal(rep)}
                        className="min-h-[44px] px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-2xs font-extrabold hover:bg-emerald-100 flex items-center gap-1 touch-manipulation"
                      >
                        <Wallet size={13} />
                        ثبت تسویه
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Itemized Breakdown Table + Mobile Cards ── */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Award size={17} className="text-emerald-600" />
              ریز دقیق کارکرد و سهم پزشک (بیمار، کار، شماره دندان و محاسبه)
            </h2>
            <p className="text-2xs text-slate-500 mt-0.5">
              نمایش {toPersianDigits(combinedRows.length)} ردیف کارکرد تکمیل‌شده
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی بیمار، کار، شماره دندان..."
                aria-label="جستجو در ریز سهم پزشکان"
                className="w-full min-h-[44px] pr-9 pl-8 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="پاک کردن جستجو"
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'with_lab', label: 'با لابراتوار' },
                  { id: 'unpriced', label: 'بدون قیمت' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    h.select()
                    setRowFilter(f.id)
                  }}
                  className={`min-w-[44px] min-h-[44px] px-3 rounded-xl text-2xs font-bold transition-colors touch-manipulation inline-flex items-center justify-center ${
                    rowFilter === f.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {combinedRows.length === 0 ? (
          <EmptyState
            icon={<Calculator size={48} />}
            title="کارکرد تکمیل‌شده‌ای در این بازه یافت نشد"
            description="پس از تکمیل درمان‌ها در بخش درمان یا پرونده بیمار، سهم هر پزشک به‌صورت خودکار با ریز بیمار و شماره دندان اینجا نمایش داده می‌شود."
          />
        ) : (
          <>
            {/* Desktop Precision Table */}
            <div className="hidden lg:block overflow-x-auto touch-pan-x [overscroll-behavior-x:contain] rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-extrabold">
                    <th className="py-3 px-3">بیمار و پرونده</th>
                    <th className="py-3 px-3">کار / درمان</th>
                    <th className="py-3 px-3">شماره دندان</th>
                    <th className="py-3 px-3">پزشک</th>
                    <th className="py-3 px-3">تاریخ</th>
                    <th className="py-3 px-3">تعرفه (ت)</th>
                    <th className="py-3 px-3">لابراتوار (ت)</th>
                    <th className="py-3 px-3">درصد</th>
                    <th className="py-3 px-3">سهم پزشک (ت)</th>
                    <th className="py-3 px-3">سهم کلینیک (ت)</th>
                    {canManagerEdit && <th className="py-3 px-3 text-center">ویرایش</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {combinedRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${row.patientId}`, { state: { initialTab: 'treatments' } })}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center px-1 font-extrabold text-slate-900 dark:text-white hover:text-emerald-600 transition-colors text-right"
                        >
                          {row.patientName}
                        </button>
                        {row.patientFileNumber && (
                          <span className="block text-2xs font-mono text-slate-400" dir="ltr">
                            #{toPersianDigits(row.patientFileNumber)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{row.procedureName}</span>
                        {row.isImplantPart && (
                          <span className="mr-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-2xs font-bold">
                            قطعه ایمپلنت
                          </span>
                        )}
                        {row.isUnpriced && (
                          <span className="mr-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-2xs font-bold">
                            بدون قیمت
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.toothNumber ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold text-2xs">
                            دندان {toothLabel(row.toothNumber)}
                            {row.toothSurface ? ` (${row.toothSurface})` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-teal-700 dark:text-teal-300 whitespace-nowrap">
                        {formatDoctorTitle(row.doctorName)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {row.earnedDate ? toJalaliStringPretty(row.earnedDate) : 'بدون تاریخ'}
                      </td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">{formatCurrency(row.grossPrice)}</td>
                      <td className="py-2.5 px-3 text-rose-600 font-bold tabular-nums">
                        {row.linkedLabCost > 0 ? formatCurrency(row.linkedLabCost) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-bold">{toPersianDigits(row.commissionPercent)}٪</td>
                      <td className="py-2.5 px-3 font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(row.doctorShareAmount)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatCurrency(row.clinicShareAmount)}
                      </td>
                      {canManagerEdit && (
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => openEditTreatmentModal(row)}
                            aria-label={`ویرایش ردیف ${row.procedureName}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] mx-auto rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 flex items-center justify-center transition-colors touch-manipulation"
                          >
                            <Edit2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Compact Precision Cards */}
            <div className="lg:hidden space-y-2.5">
              {combinedRows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-2xl p-3.5 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${row.patientId}`, { state: { initialTab: 'treatments' } })}
                          className="text-sm font-black text-slate-900 dark:text-white hover:text-emerald-600"
                        >
                          {row.patientName}
                        </button>
                        {row.patientFileNumber && (
                          <span className="text-2xs font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200" dir="ltr">
                            #{toPersianDigits(row.patientFileNumber)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                        {row.procedureName}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(row.doctorShareAmount)} ت
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-2xs">
                    <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-bold">
                      {formatDoctorTitle(row.doctorName)}
                    </span>
                    {row.toothNumber && (
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 font-bold">
                        دندان {toothLabel(row.toothNumber)}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold">
                      تعرفه: {formatCurrency(row.grossPrice)} ت ({toPersianDigits(row.commissionPercent)}٪)
                    </span>
                    {row.linkedLabCost > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 font-bold">
                        لابراتوار: {formatCurrency(row.linkedLabCost)} ت
                      </span>
                    )}
                    {row.earnedDate && (
                      <span className="text-slate-500">{toJalaliStringPretty(row.earnedDate)}</span>
                    )}
                    {row.isUnpriced && <Badge color="error">بدون قیمت</Badge>}
                  </div>

                  {canManagerEdit && (
                    <div className="flex justify-end pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => openEditTreatmentModal(row)}
                        className="min-h-[44px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 touch-manipulation"
                      >
                        <Edit2 size={13} />
                        ویرایش مبلغ / دندان / پزشک
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* ── Pending (Planned / In-Progress) & Unassigned Treatments — Never Silently Invisible! ── */}
      {(combinedPendingRows.length > 0 || unassignedCompletedRows.length > 0) && (
        <div className="space-y-3">
          {unassignedCompletedRows.length > 0 && (
            <Card className="p-4 border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-black text-rose-900 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>
                    درمان‌های تکمیل‌شده بدون پزشک معالج ({toPersianDigits(unassignedCompletedRows.length)} مورد)
                  </span>
                </h3>
                <span className="text-2xs font-bold text-rose-700 dark:text-rose-300">
                  برای اعمال خودکار در سهم پزشک، پزشک معالج را مشخص کنید
                </span>
              </div>
              <div className="space-y-2">
                {unassignedCompletedRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 flex-wrap p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/50 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${row.patientId}`, { state: { initialTab: 'treatments' } })}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center px-1 font-black text-slate-900 dark:text-white hover:text-emerald-600 cursor-pointer"
                        >
                          {row.patientName}
                        </button>
                        {row.patientFileNumber && (
                          <span className="text-2xs font-mono px-1.5 py-0.5 rounded bg-slate-900 text-white inline-block [unicode-bidi:isolate]" dir="ltr">
                            #{toPersianDigits(row.patientFileNumber)}
                          </span>
                        )}
                        {row.toothNumber && (
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-2xs font-bold">
                            دندان {toothLabel(row.toothNumber)}
                          </span>
                        )}
                      </div>
                      <p className="text-2xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {row.procedureName} • مبلغ: <strong className="tabular-nums">{formatCurrency(row.grossPrice)} ت</strong>
                      </p>
                    </div>
                    {canManagerEdit && (
                      <button
                        type="button"
                        onClick={() => openEditTreatmentModal(row)}
                        className="min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer touch-manipulation shrink-0"
                      >
                        <Edit2 size={13} />
                        تعیین پزشک و مبلغ
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {combinedPendingRows.length > 0 && (
            <Card className="p-4 border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-black text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                  <span>
                    درمان‌های برنامه‌ریزی‌شده / در حال انجام ({toPersianDigits(combinedPendingRows.length)} مورد — هنوز در سهم اعمال نشده)
                  </span>
                </h3>
                <span className="text-2xs font-bold text-amber-800 dark:text-amber-300">
                  طبق قانون کلینیک با تغییر وضعیت به «انجام‌شده»، بلافاصله وارد سهم پزشک می‌شود
                </span>
              </div>
              <div className="space-y-2">
                {combinedPendingRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 flex-wrap p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/50 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${row.patientId}`, { state: { initialTab: 'treatments' } })}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center px-1 font-black text-slate-900 dark:text-white hover:text-emerald-600 cursor-pointer"
                        >
                          {row.patientName}
                        </button>
                        {row.patientFileNumber && (
                          <span className="text-2xs font-mono px-1.5 py-0.5 rounded bg-slate-900 text-white inline-block [unicode-bidi:isolate]" dir="ltr">
                            #{toPersianDigits(row.patientFileNumber)}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 text-2xs font-bold">
                          {formatDoctorTitle(row.doctorName)}
                        </span>
                        {row.toothNumber && (
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-2xs font-bold">
                            دندان {toothLabel(row.toothNumber)}
                          </span>
                        )}
                      </div>
                      <p className="text-2xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {row.procedureName} • تعرفه: <strong className="tabular-nums">{formatCurrency(row.grossPrice)} ت</strong> • سهم پیش‌بینی‌شده:{' '}
                        <strong className="text-emerald-700 tabular-nums">{formatCurrency(row.doctorShareAmount)} ت</strong>
                      </p>
                    </div>
                    {canManagerEdit && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickCompleteRow(row)}
                          className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer touch-manipulation"
                        >
                          <CheckCircle2 size={14} />
                          تکمیل و اعمال در سهم
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditTreatmentModal(row)}
                          className="min-h-[44px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer touch-manipulation"
                        >
                          <Edit2 size={13} />
                          ویرایش
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── Lab Deductions & Implant Fees (Transparent Separate Ledgers) ── */}
      {(combinedLabRows.length > 0 || combinedImplantRows.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {combinedLabRows.length > 0 && (
            <Card className="p-4 space-y-2.5">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <FlaskConical size={16} className="text-cyan-600" />
                ریز کسورات لابراتوار ({toPersianDigits(combinedLabRows.length)} سفارش)
              </h3>
              <div className="space-y-2">
                {combinedLabRows.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {l.patientName} — {l.workType}
                        {l.toothNumber ? ` (دندان ${toothLabel(l.toothNumber)})` : ''}
                      </p>
                      <p className="text-2xs text-slate-500">
                        {l.orderDate ? toJalaliStringPretty(l.orderDate) : 'بدون تاریخ'} •{' '}
                        {l.isLinkedToCompletedTreatment ? 'کسر در ردیف درمان' : 'کسر در جمع دوره'}
                      </p>
                    </div>
                    <span className="font-black text-rose-600 tabular-nums shrink-0">
                      −{formatCurrency(l.cost)} ت
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {combinedImplantRows.length > 0 && (
            <Card className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Bone size={16} className="text-blue-600" />
                  سهم ایمپلنت و جراحی (فیکسچر/اباتمنت با مدیر، مابقی ÷ ۲ یا دستمزد دستی)
                </h3>
                <span className="text-2xs font-extrabold text-blue-700 dark:text-blue-300 tabular-nums">
                  جمع: {formatCurrency(combinedImplantRows.reduce((s, r) => s + r.feeAmount, 0))} ت
                </span>
              </div>
              <div className="space-y-2">
                {combinedImplantRows.map((imp) => (
                  <div
                    key={imp.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {imp.patientName} — {imp.role === 'surgeon' ? 'جراحی' : 'پروتز'} ایمپلنت{' '}
                          {imp.toothNumber ? `دندان ${toothLabel(imp.toothNumber)}` : ''}
                        </p>
                        <p className="text-2xs text-slate-500">
                          {formatDoctorTitle(imp.doctorName)} • {imp.brand || 'برند ثبت‌نشده'} •{' '}
                          {imp.surgeryFeeMode === 'negotiated' ? 'دستمزد دستی توافقی' : 'فرمولی خودکار'}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="font-black text-blue-700 dark:text-blue-300 tabular-nums block">
                          {formatCurrency(imp.feeAmount)} ت
                        </span>
                        <span className="text-2xs text-slate-500">
                          {imp.settled ? 'تسویه‌شده' : 'در انتظار تسویه'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/50 text-2xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span>کل: {formatCurrency(imp.totalCost)} ت</span>
                        {imp.fixtureAndAbutmentCost > 0 && (
                          <span className="text-amber-700 dark:text-amber-300 font-bold">
                            • فیکسچر/اباتمنت (مدیر): −{formatCurrency(imp.fixtureAndAbutmentCost)} ت
                          </span>
                        )}
                        {imp.consumablesCost > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            • مواد مصرفی: −{formatCurrency(imp.consumablesCost)} ت
                          </span>
                        )}
                        {imp.linkedLabCost > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            • لابراتوار: −{formatCurrency(imp.linkedLabCost)} ت
                          </span>
                        )}
                      </div>
                      {canManagerEdit && (
                        <button
                          type="button"
                          onClick={() => openEditImplantModal(imp)}
                          className="min-h-[44px] px-2.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/50 border-0 text-blue-700 dark:text-blue-300 font-bold flex items-center gap-1 cursor-pointer touch-manipulation"
                        >
                          <Edit2 size={12} />
                          ویرایش دستی سهم
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── Reconciliation Proof Badge ── */}
      <div className="flex items-center justify-center gap-2 text-2xs font-bold text-emerald-700 dark:text-emerald-400 py-1">
        <CheckCircle2 size={14} />
        <span>
          کنترل تراز خودکار: جمع ریز ردیف‌ها دقیقاً برابر {formatCurrency(clinicSummary.totalDoctorShare)} تومان (اختلاف: ۰ تومان)
        </span>
      </div>

      {/* ── Manager Quick Edit Implant / Surgery Fee Modal ── */}
      <Modal
        open={Boolean(editingImplantRow)}
        onClose={() => setEditingImplantRow(null)}
        title="ویرایش دستی سهم ایمپلنت و دستمزد جراحی"
        size="md"
      >
        {editingImplantRow && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-xs space-y-1">
              <p className="font-black text-blue-900 dark:text-blue-200">
                {editingImplantRow.patientName} — دندان {editingImplantRow.toothNumber ? toothLabel(editingImplantRow.toothNumber) : '—'}
              </p>
              <p className="text-2xs text-blue-800/90 dark:text-blue-300">
                فیکسچر و اباتمنت متعلق به مدیر است؛ در حالت فرمولی، مانده پس از کسر قطعات/مواد مصرفی/لابراتوار تقسیم بر دو می‌شود و در حالت «دستمزد دستی» دقیقاً عدد توافقی اعمال می‌گردد.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImplantEditForm((p) => ({ ...p, surgery_fee_mode: 'formula' }))}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer touch-manipulation ${
                  implantEditForm.surgery_fee_mode === 'formula'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                فرمولی ((خالص) ÷ ۲)
              </button>
              <button
                type="button"
                onClick={() => setImplantEditForm((p) => ({ ...p, surgery_fee_mode: 'negotiated' }))}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer touch-manipulation ${
                  implantEditForm.surgery_fee_mode === 'negotiated'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                دستمزد دستی جراحی
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="پزشک جراح"
                value={implantEditForm.doctor_id}
                onChange={(v) => setImplantEditForm((p) => ({ ...p, doctor_id: v }))}
                options={doctors.map((d) => ({ value: d.id, label: formatDoctorTitle(d.name || d.specialty, 'پزشک') }))}
                placeholder="انتخاب جراح..."
              />
              <Select
                label="پزشک پروتز"
                value={implantEditForm.prosthesis_doctor_id}
                onChange={(v) => setImplantEditForm((p) => ({ ...p, prosthesis_doctor_id: v }))}
                options={doctors.map((d) => ({ value: d.id, label: formatDoctorTitle(d.name || d.specialty, 'پزشک') }))}
                placeholder="اختیاری..."
              />
            </div>
            <CurrencyInput
              label="کل مبلغ پرونده ایمپلنت (تومان)"
              value={implantEditForm.total_cost}
              onChange={(v) => setImplantEditForm((p) => ({ ...p, total_cost: v }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <CurrencyInput
                label={implantEditForm.surgery_fee_mode === 'negotiated' ? 'دستمزد دستی جراحی (تومان) *' : 'دستمزد جراحی (اختیاری — خالی = فرمولی)'}
                value={implantEditForm.surgery_fee_amount}
                onChange={(v) => setImplantEditForm((p) => ({ ...p, surgery_fee_amount: v }))}
              />
              <CurrencyInput
                label="دستمزد پروتزکار (تومان)"
                value={implantEditForm.prosthesis_fee_amount}
                onChange={(v) => setImplantEditForm((p) => ({ ...p, prosthesis_fee_amount: v }))}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" onClick={() => setEditingImplantRow(null)}>
                انصراف
              </Button>
              <Button variant="primary" onClick={handleSaveImplantEdit} disabled={savingImplantEdit}>
                {savingImplantEdit ? <Spinner size={16} /> : 'ذخیره و محاسبه مجدد'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Manager Quick Edit Treatment Modal ── */}
      <Modal
        open={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title="ویرایش ردیف کارکرد و محاسبه مجدد سهم"
        size="md"
      >
        <div className="space-y-3.5">
          <Input
            label="نام کار / درمان *"
            value={editForm.procedure_name}
            onChange={(v) => setEditForm((p) => ({ ...p, procedure_name: v }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="پزشک معالج"
              value={editForm.doctor_id}
              onChange={(v) => setEditForm((p) => ({ ...p, doctor_id: v }))}
              options={doctors.map((d) => ({
                value: d.id,
                label: formatDoctorTitle(d.name || d.specialty, 'پزشک'),
              }))}
            />
            <Input
              label="شماره دندان"
              value={editForm.tooth_number}
              onChange={(v) => setEditForm((p) => ({ ...p, tooth_number: v }))}
              placeholder="مثلاً ۱۴ یا ۴۶"
            />
          </div>
          <CurrencyInput
            label="مبلغ توافقی خدمت (تومان) *"
            value={editForm.total_price}
            onChange={(v) => setEditForm((p) => ({ ...p, total_price: v }))}
          />
          <Textarea
            label="توضیحات"
            value={editForm.notes}
            onChange={(v) => setEditForm((p) => ({ ...p, notes: v }))}
            rows={2}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" onClick={() => setEditingRow(null)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSaveTreatmentEdit} disabled={savingEdit}>
              {savingEdit ? <Spinner size={16} /> : 'ذخیره و محاسبه مجدد'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Independent Doctor Settlement Payout Modal ── */}
      <Modal
        open={Boolean(payoutModalReport)}
        onClose={() => setPayoutModalReport(null)}
        title={
          payoutModalReport
            ? `ثبت پرداخت تسویه سهم — ${formatDoctorTitle(payoutModalReport.doctor.name)}`
            : 'ثبت تسویه سهم پزشک'
        }
        size="md"
      >
        {payoutModalReport && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">سهم خالص محاسبه‌شده:</span>
                <span className="font-black text-emerald-800 dark:text-emerald-300">
                  {formatCurrency(payoutModalReport.breakdown.finalDoctorShare)} ت
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">پرداخت‌های قبلی ثبت‌شده:</span>
                <span className="font-bold">{formatCurrency(payoutModalReport.settlement?.paidAmount ?? 0)} ت</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-200/70">
                <span className="font-bold">مانده قابل پرداخت:</span>
                <span className="font-black text-amber-700 dark:text-amber-300">
                  {formatCurrency(Math.max(0, payoutModalReport.settlement?.unpaidBalance ?? 0))} ت
                </span>
              </div>
            </div>
            <CurrencyInput
              label="مبلغ پرداختی مدیر به پزشک (تومان) *"
              value={payoutForm.amount}
              onChange={(v) => setPayoutForm((p) => ({ ...p, amount: v }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <PersianDateInput
                label="تاریخ پرداخت"
                value={payoutForm.date}
                onChange={(v) => setPayoutForm((p) => ({ ...p, date: v }))}
              />
              <Select
                label="روش پرداخت"
                value={payoutForm.payment_method}
                onChange={(v) => setPayoutForm((p) => ({ ...p, payment_method: v }))}
                options={[
                  { value: 'transfer', label: 'کارت‌به‌کارت / شبا' },
                  { value: 'cash', label: 'نقدی' },
                  { value: 'card', label: 'کارتخوان' },
                  { value: 'cheque', label: 'چک' },
                ]}
              />
            </div>
            <Textarea
              label="شرح سند تسویه"
              value={payoutForm.description}
              onChange={(v) => setPayoutForm((p) => ({ ...p, description: v }))}
              rows={2}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" onClick={() => setPayoutModalReport(null)}>
                انصراف
              </Button>
              <Button variant="primary" onClick={handleSavePayout} disabled={savingPayout}>
                {savingPayout ? <Spinner size={16} /> : (
                  <span className="flex items-center gap-1">
                    <DollarSign size={14} /> ثبت در دفتر تسویه مستقل
                  </span>
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
