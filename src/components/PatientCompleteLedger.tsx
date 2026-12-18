/**
 * PatientCompleteLedger.tsx — کارنامه جامع و ریز کامل پرونده بیمار
 *
 * نمایش یکپارچه و تاریخ‌محور تمام فعالیت‌های بیمار در یک نگاه:
 *  - درمان‌ها (نام کار، پزشک معالج، شماره دندان، تاریخ، تعرفه، وضعیت)
 *  - ایمپلنت‌ها (برند، جراح/پروتز، شماره دندان، تاریخ، هزینه)
 *  - سفارش‌های لابراتوار (نوع کار، پزشک، شماره دندان، تاریخ، هزینه)
 *  - پرداخت‌های مالی (مبلغ، روش، پزشک، شماره دندان، تاریخ همان روز، کد پیگیری)
 * با دسترسی ویرایش منحصراً برای مدیر/مالک (canManagerEdit).
 */
import { useMemo, useState } from 'react'
import { Activity, Bone, FlaskConical, CreditCard, Edit2, Calendar } from 'lucide-react'
import type { Doctor, ImplantCase, LabOrder, Payment, Treatment } from '../types'
import { formatDoctorTitle } from '../lib/doctorName'
import { toothLabel } from '../lib/toothLabel'
import { resolveAttribution, stripToothTagFromNotes } from '../lib/paymentAttribution'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { CardFinanceBar, PriceDisplay } from './UnifiedCardSlots'
import { PalmerToothBadge } from './ui/PalmerToothBadge'

type EntryKind = 'all' | 'treatment' | 'implant' | 'lab' | 'payment'

export interface PatientCompleteLedgerProps {
  treatments: Treatment[]
  implantCases: ImplantCase[]
  labOrders: LabOrder[]
  payments: Payment[]
  doctors: Doctor[]
  encounters?: { id: string; doctor_id?: string | null; encounter_date?: string | null }[]
  canManagerEdit: boolean
  onEditTreatment?: (t: Treatment) => void
  onEditImplant?: (c: ImplantCase) => void
  onEditLabOrder?: (o: LabOrder) => void
  onEditPayment?: (p: Payment) => void
}

const COMPLETE_LEDGER_METHOD_LABELS: Record<string, string> = {
  card: 'کارتخوان',
  pos: 'کارتخوان',
  cash: 'نقدی',
  transfer: 'کارت‌به‌کارت',
  card_to_card: 'کارت‌به‌کارت',
  cheque: 'چک',
  cheque_endorsement: 'واگذاری چک',
  insurance: 'بیمه',
  installment: 'قسطی',
}

interface UnifiedRow {
  id: string
  kind: Exclude<EntryKind, 'all'>
  date: string
  title: string
  doctorName: string | null
  toothNumber: string | null
  amount: number | null
  isPayment: boolean
  badge: string
  notes: string | null
  onEdit?: () => void
}

export function PatientCompleteLedger({
  treatments,
  implantCases,
  labOrders,
  payments,
  doctors,
  encounters = [],
  canManagerEdit,
  onEditTreatment,
  onEditImplant,
  onEditLabOrder,
  onEditPayment,
}: PatientCompleteLedgerProps) {
  const [filter, setFilter] = useState<EntryKind>('all')
  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const [toothFilter, setToothFilter] = useState<string>('all')
  const [dateWindow, setDateWindow] = useState<'all' | '30d' | 'month'>('all')

  const doctorNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const d of doctors) {
      map.set(d.id, formatDoctorTitle(d.name || d.specialty, 'پزشک'))
    }
    return map
  }, [doctors])

  const encounterById = useMemo(
    () => new Map(encounters.map((e) => [e.id, e])),
    [encounters]
  )

  const rows = useMemo<UnifiedRow[]>(() => {
    const list: UnifiedRow[] = []

    for (const t of treatments) {
      if (t.status === 'cancelled') continue
      const statusLabel =
        t.status === 'completed' ? 'انجام‌شده' : t.status === 'in_progress' ? 'در حال انجام' : 'برنامه‌ریزی‌شده'
      const enc = t.encounter_id ? encounterById.get(t.encounter_id) : undefined
      const effDocId = t.doctor_id || enc?.doctor_id || null
      const workDate = String(t.completed_at || enc?.encounter_date || t.created_at || '').slice(0, 10)
      list.push({
        id: `t-${t.id}`,
        kind: 'treatment',
        date: workDate,
        title: t.procedure_name || t.description || 'درمان',
        doctorName: effDocId ? doctorNameById.get(effDocId) ?? null : null,
        toothNumber: t.tooth_number ?? null,
        amount: t.total_price ?? null,
        isPayment: false,
        badge: statusLabel,
        notes: [t.discount && t.discount > 0 ? `تخفیف: ${formatCurrency(t.discount)} ت` : null, t.notes]
          .filter(Boolean)
          .join(' · ') || null,
        onEdit: canManagerEdit && onEditTreatment ? () => onEditTreatment(t) : undefined,
      })
    }

    for (const c of implantCases) {
      if (c.is_active === false) continue
      list.push({
        id: `i-${c.id}`,
        kind: 'implant',
        date: String(c.surgery_date || c.created_at || '').slice(0, 10),
        title: `ایمپلنت ${c.brand || 'ثبت‌شده'}`,
        doctorName: c.doctor_id ? doctorNameById.get(c.doctor_id) ?? null : null,
        toothNumber: c.tooth_number ?? null,
        amount: c.total_cost ?? null,
        isPayment: false,
        badge: 'ایمپلنت',
        notes: c.notes ?? null,
        onEdit: canManagerEdit && onEditImplant ? () => onEditImplant(c) : undefined,
      })
    }

    for (const o of labOrders) {
      if (o.status === 'cancelled') continue
      list.push({
        id: `l-${o.id}`,
        kind: 'lab',
        date: String(o.created_at || '').slice(0, 10),
        title: `لابراتوار: ${o.work_type || 'سفارش'}`,
        doctorName: o.doctor_id ? doctorNameById.get(o.doctor_id) ?? null : null,
        toothNumber: o.tooth_number ?? null,
        amount: o.cost ?? null,
        isPayment: false,
        badge: o.status === 'delivered' ? 'تحویل‌شده' : 'لابراتوار',
        notes: o.notes ?? null,
        onEdit: canManagerEdit && onEditLabOrder ? () => onEditLabOrder(o) : undefined,
      })
    }

    for (const p of payments) {
      if (p.status === 'cancelled' || p.status === 'failed') continue
      const attr = resolveAttribution(p, treatments as never, doctors as never, implantCases as never)
      const enc = p.encounter_id ? encounterById.get(p.encounter_id) : undefined
      const fallbackDocName =
        attr.doctorName || (enc?.doctor_id ? doctorNameById.get(enc.doctor_id) ?? null : null)
      const methodLabel =
        (p.payment_method && COMPLETE_LEDGER_METHOD_LABELS[p.payment_method]) || p.payment_method || 'پرداخت'
      list.push({
        id: `p-${p.id}`,
        kind: 'payment',
        date: String(p.payment_date || p.created_at || '').slice(0, 10),
        title: attr.procedureName ? `پرداخت بابت ${attr.procedureName}` : `دریافت وجه (${methodLabel})`,
        doctorName: fallbackDocName ? formatDoctorTitle(fallbackDocName) : null,
        toothNumber: attr.toothNumber,
        amount: p.amount ?? 0,
        isPayment: true,
        badge: methodLabel,
        notes: stripToothTagFromNotes(p.notes) || null,
        onEdit: canManagerEdit && onEditPayment ? () => onEditPayment(p) : undefined,
      })
    }

    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  }, [treatments, implantCases, labOrders, payments, doctors, doctorNameById, encounterById, canManagerEdit, onEditTreatment, onEditImplant, onEditLabOrder, onEditPayment])

  const filterOptions = useMemo(() => {
    const docNames = Array.from(new Set(rows.map((r) => r.doctorName).filter((x): x is string => Boolean(x))))
    const teeth = Array.from(new Set(rows.map((r) => r.toothNumber).filter((x): x is string => Boolean(x))))
    return { docNames, teeth }
  }, [rows])

  const filtered = useMemo(() => {
    const today = clinicLocalDate()
    const d30 = new Date()
    d30.setDate(d30.getDate() - 30)
    const min30 = clinicLocalDate(d30)
    const monthPrefix = today.slice(0, 7)

    return rows.filter((r) => {
      if (filter !== 'all' && r.kind !== filter) return false
      if (doctorFilter !== 'all' && r.doctorName !== doctorFilter) return false
      if (toothFilter !== 'all' && r.toothNumber !== toothFilter) return false
      if (dateWindow === '30d' && (!r.date || r.date < min30)) return false
      if (dateWindow === 'month' && (!r.date || !r.date.startsWith(monthPrefix))) return false
      return true
    })
  }, [rows, filter, doctorFilter, toothFilter, dateWindow])

  const ledgerTotals = useMemo(() => {
    let totalCost = 0
    let paid = 0
    for (const r of filtered) {
      if (r.isPayment) {
        paid += r.amount || 0
      } else if (r.kind === 'treatment' || r.kind === 'implant') {
        totalCost += r.amount || 0
      }
    }
    return { totalCost, paid, balance: totalCost - paid }
  }, [filtered])

  if (rows.length === 0) return null

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            کارنامه جامع و ریز کامل پرونده ({toPersianDigits(rows.length)} رویداد)
          </h3>
          <p className="text-2xs text-slate-500 mt-0.5">
            تمام درمان‌ها، ایمپلنت‌ها، لابراتوار و پرداخت‌های روزانه به تفکیک پزشک، دندان و تاریخ
          </p>
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'treatment', label: 'درمان' },
              { id: 'payment', label: 'پرداخت' },
              { id: 'implant', label: 'ایمپلنت' },
              { id: 'lab', label: 'لابراتوار' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] px-3 rounded-xl text-2xs font-bold transition-colors cursor-pointer touch-manipulation ${
                filter === tab.id
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          aria-label="فیلتر پزشک در کارنامه"
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          <option value="all">همه پزشکان ({toPersianDigits(filterOptions.docNames.length)})</option>
          {filterOptions.docNames.map((doc) => (
            <option key={doc} value={doc}>
              {doc}
            </option>
          ))}
        </select>

        <select
          aria-label="فیلتر شماره دندان در کارنامه"
          value={toothFilter}
          onChange={(e) => setToothFilter(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          <option value="all">همه دندان‌ها ({toPersianDigits(filterOptions.teeth.length)})</option>
          {filterOptions.teeth.map((tooth) => (
            <option key={tooth} value={tooth}>
              دندان {toothLabel(tooth)}
            </option>
          ))}
        </select>

        <select
          aria-label="بازه زمانی کارنامه"
          value={dateWindow}
          onChange={(e) => setDateWindow(e.target.value as 'all' | '30d' | 'month')}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          <option value="all">همه تاریخ‌ها</option>
          <option value="30d">۳۰ روز اخیر</option>
          <option value="month">ماه جاری</option>
        </select>
      </div>

      <CardFinanceBar
        totalCost={ledgerTotals.totalCost}
        paid={ledgerTotals.paid}
        balance={ledgerTotals.balance}
      />

      <div className="space-y-2 pr-0.5">
        {filtered.map((row) => {
          const Icon =
            row.kind === 'treatment'
              ? Activity
              : row.kind === 'implant'
                ? Bone
                : row.kind === 'lab'
                  ? FlaskConical
                  : CreditCard
          const iconBg =
            row.kind === 'payment'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : row.kind === 'implant'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : row.kind === 'lab'
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'

          return (
            <div
              key={row.id}
              className="flex items-start justify-between gap-2.5 p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                  <Icon size={16} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      {row.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-2xs font-bold border border-slate-200/70 dark:border-slate-700">
                      {row.badge}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-2xs">
                    {row.date && (
                      <span className="inline-flex items-center gap-1 text-slate-500 font-bold">
                        <Calendar size={11} /> {toJalaliStringPretty(row.date)}
                      </span>
                    )}
                    {row.doctorName && (
                      <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-bold">
                        {row.doctorName}
                      </span>
                    )}
                    {row.toothNumber && (
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 font-bold">
                        <PalmerToothBadge value={row.toothNumber} prefix="دندان" />
                      </span>
                    )}
                  </div>
                  {row.notes && <p className="text-2xs text-slate-500 truncate">{row.notes}</p>}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {row.amount != null && (
                  <PriceDisplay
                    amount={row.amount}
                    prefix={row.isPayment ? '+' : ''}
                    tone={row.isPayment ? 'success' : 'neutral'}
                    size="sm"
                  />
                )}
                {row.onEdit && (
                  <button
                    type="button"
                    onClick={row.onEdit}
                    aria-label={`ویرایش ${row.title}`}
                    className="min-h-[44px] px-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-2xs font-bold flex items-center gap-1 cursor-pointer touch-manipulation"
                  >
                    <Edit2 size={12} /> ویرایش
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
