import React, { useMemo, useState } from 'react'
import { ChevronRight, Bell, MessageSquare, FileCheck2, CalendarClock, Anchor, FlaskConical } from 'lucide-react'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { Cheque, ImplantCase, LabOrder, Patient, PaymentPlanWithRelations } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
} from './V2Primitives'

type ReminderCategory = 'all' | 'cheque' | 'installment' | 'implant' | 'lab'

interface ReminderItem {
  id: string
  category: Exclude<ReminderCategory, 'all'>
  title: string
  subtitle: string
  dateIso: string
  badge: string
  badgeCls: string
  patient?: Patient
  smsBody: string
}

export function V2RemindersView({
  patients,
  cheques,
  paymentPlans = [],
  implantCases,
  labOrders,
  onBack,
  onOpenPatient,
}: {
  patients: Patient[]
  cheques: Cheque[]
  paymentPlans?: PaymentPlanWithRelations[]
  implantCases: ImplantCase[]
  labOrders: LabOrder[]
  onBack: () => void
  onOpenPatient: (patient: Patient) => void
}) {
  const [filter, setFilter] = useState<ReminderCategory>('all')

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const p of patients) map.set(p.id, p)
    return map
  }, [patients])

  const items = useMemo<ReminderItem[]>(() => {
    const list: ReminderItem[] = []

    for (const c of cheques) {
      if (c.status !== 'pending' && c.status !== 'bounced') continue
      const pt = c.patient_id ? patientMap.get(c.patient_id) : undefined
      const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
      const due = c.due_date ? c.due_date.slice(0, 10) : ''
      const dueLabel = due ? toJalaliStringPretty(due) : 'نامشخص'
      list.push({
        id: `chq-${c.id}`,
        category: 'cheque',
        title: `چک ${name}`,
        subtitle: `${formatCurrency(Number(c.amount) || 0)} ت • سررسید ${dueLabel}`,
        dateIso: due || '9999-12-31',
        badge: c.status === 'bounced' ? 'برگشتی' : 'چک',
        badgeCls: c.status === 'bounced' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700',
        patient: pt,
        smsBody: `سلام ${name} عزیز، یادآوری سررسید چک به مبلغ ${formatCurrency(Number(c.amount) || 0)} تومان در تاریخ ${dueLabel}. مطب دندانپزشکی مینادنت`,
      })
    }

    for (const plan of paymentPlans) {
      const pt = patientMap.get(plan.patient_id)
      const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
      for (const inst of plan.installments || []) {
        if (inst.status === 'paid' || inst.status === 'cancelled') continue
        const due = inst.due_date ? inst.due_date.slice(0, 10) : ''
        const dueLabel = due ? toJalaliStringPretty(due) : 'نامشخص'
        list.push({
          id: `inst-${inst.id}`,
          category: 'installment',
          title: `قسط ${toPersianDigits(inst.installment_number)} — ${name}`,
          subtitle: `${formatCurrency(Number(inst.amount) || 0)} ت • سررسید ${dueLabel}`,
          dateIso: due || '9999-12-31',
          badge: inst.status === 'overdue' ? 'معوق' : 'قسط',
          badgeCls: inst.status === 'overdue' ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-sky-700',
          patient: pt,
          smsBody: `سلام ${name} عزیز، یادآوری قسط ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(Number(inst.amount) || 0)} تومان در تاریخ ${dueLabel}. مطب دندانپزشکی مینادنت`,
        })
      }
    }

    for (const im of implantCases) {
      if (!im.opg_reminder_date) continue
      const pt = patientMap.get(im.patient_id)
      const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
      const rem = im.opg_reminder_date.slice(0, 10)
      const remLabel = toJalaliStringPretty(rem)
      list.push({
        id: `imp-${im.id}`,
        category: 'implant',
        title: `کنترل ایمپلنت — ${name}`,
        subtitle: `${im.brand || 'ایمپلنت'} • موعد OPG ${remLabel}`,
        dateIso: rem,
        badge: 'ایمپلنت',
        badgeCls: 'bg-cyan-50 text-cyan-800',
        patient: pt,
        smsBody: `سلام ${name} عزیز، یادآوری نوبت کنترل و عکس OPG ایمپلنت در تاریخ ${remLabel}. مطب دندانپزشکی مینادنت`,
      })
    }

    for (const lab of labOrders) {
      if (lab.status !== 'received') continue
      const pt = patientMap.get(lab.patient_id)
      const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
      const dt = (lab.deadline || lab.updated_at || '').slice(0, 10)
      list.push({
        id: `lab-${lab.id}`,
        category: 'lab',
        title: `پروتز آماده — ${name}`,
        subtitle: lab.work_type || 'سفارش لابراتوار',
        dateIso: dt || '0000-01-01',
        badge: 'آماده',
        badgeCls: 'bg-emerald-50 text-emerald-700',
        patient: pt,
        smsBody: `سلام ${name} عزیز، سفارش لابراتوار (${lab.work_type || 'پروتز'}) شما آماده تحویل است. مطب دندانپزشکی مینادنت`,
      })
    }

    return list.sort((a, b) => a.dateIso.localeCompare(b.dateIso))
  }, [cheques, paymentPlans, implantCases, labOrders, patientMap])

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.category === filter)),
    [items, filter],
  )

  const iconFor = (cat: ReminderItem['category']) => {
    if (cat === 'cheque') return <FileCheck2 size={18} className="text-amber-600" />
    if (cat === 'installment') return <CalendarClock size={18} className="text-sky-600" />
    if (cat === 'implant') return <Anchor size={18} className="text-cyan-700" />
    return <FlaskConical size={18} className="text-emerald-600" />
  }

  return (
    <div data-testid="v2-reminders-view">
      <V2PageHeader
        title="یادآوری‌ها"
        subtitle={`${toPersianDigits(items.length)} مورد فعال`}
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <V2SegmentedTabs<ReminderCategory>
          ariaLabel="فیلتر یادآوری‌ها"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'همه', count: items.length },
            { id: 'cheque', label: 'چک', count: items.filter((i) => i.category === 'cheque').length },
            { id: 'installment', label: 'اقساط', count: items.filter((i) => i.category === 'installment').length },
            { id: 'implant', label: 'ایمپلنت', count: items.filter((i) => i.category === 'implant').length },
            { id: 'lab', label: 'پروتز', count: items.filter((i) => i.category === 'lab').length },
          ]}
        />

        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState icon={<Bell size={24} />} title="یادآوری فعالی وجود ندارد" />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 min-h-[68px] flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                >
                  <button
                    type="button"
                    disabled={!item.patient}
                    onClick={() => item.patient && onOpenPatient(item.patient)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-right cursor-pointer touch-manipulation disabled:cursor-default"
                  >
                    <span className="shrink-0">{iconFor(item.category)}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">{item.subtitle}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${item.badgeCls}`}>
                      {item.badge}
                    </span>
                    {item.patient?.phone && (
                      <a
                        href={`sms:${item.patient.phone}?body=${encodeURIComponent(item.smsBody)}`}
                        aria-label={`پیامک یادآوری ${item.title}`}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-teal-700 hover:bg-teal-50 flex items-center justify-center touch-manipulation"
                      >
                        <MessageSquare size={18} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </V2Card>
      </main>
    </div>
  )
}
