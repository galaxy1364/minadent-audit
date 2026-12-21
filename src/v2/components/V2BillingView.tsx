import React, { useMemo, useState } from 'react'
import { Plus, Wallet, FileCheck2, Users, CalendarClock, CheckCircle2 } from 'lucide-react'
import { createPayment, updateInstallment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { calcPatientBalance, isPaymentCounted } from '../../lib/finance'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { Cheque, ImplantCase, Installment, Patient, Payment, PaymentPlanWithRelations, Treatment } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
  V2StatCard,
} from './V2Primitives'

const CHQ_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: 'انتظار', cls: 'bg-amber-50 text-amber-700' },
  cleared: { label: 'وصول', cls: 'bg-teal-50 text-teal-800' },
  bounced: { label: 'برگشتی', cls: 'bg-rose-50 text-rose-700' },
  cancelled: { label: 'لغو', cls: 'bg-slate-100 text-slate-600' },
}

const METHOD_LABEL: Record<string, string> = {
  card: 'کارت‌خوان',
  cash: 'نقد',
  transfer: 'کارت‌به‌کارت',
  cheque: 'چک',
}

const INST_BADGE: Record<string, { label: string; cls: string }> = {
  paid: { label: 'پرداخت', cls: 'bg-teal-50 text-teal-800' },
  pending: { label: 'انتظار', cls: 'bg-amber-50 text-amber-700' },
  overdue: { label: 'معوق', cls: 'bg-rose-50 text-rose-700' },
  cancelled: { label: 'لغو', cls: 'bg-slate-100 text-slate-600' },
}

type BillingTab = 'payments' | 'cheques' | 'installments' | 'debtors'

export function V2BillingView({
  patients,
  payments,
  treatments,
  implantCases,
  cheques,
  paymentPlans = [],
  outstanding,
  onReload,
  onOpenPatient,
}: {
  patients: Patient[]
  payments: Payment[]
  treatments: Treatment[]
  implantCases: ImplantCase[]
  cheques: Cheque[]
  paymentPlans?: PaymentPlanWithRelations[]
  outstanding: number
  onReload: () => Promise<void>
  onOpenPatient: (patient: Patient) => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [tab, setTab] = useState<BillingTab>('payments')
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('card')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const p of patients) map.set(p.id, p)
    return map
  }, [patients])

  const todayRevenue = useMemo(
    () =>
      payments
        .filter((p) => (p.payment_date || '').slice(0, 10) === todayIso && isPaymentCounted(p))
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments, todayIso],
  )

  const sortedPayments = useMemo(
    () => [...payments].sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || '')),
    [payments],
  )

  const debtors = useMemo(() => {
    const list: Array<{ patient: Patient; balance: number }> = []
    for (const patient of patients) {
      if (patient.is_active === false) continue
      const pPays = payments.filter((p) => p.patient_id === patient.id)
      const pTrts = treatments.filter((t) => t.patient_id === patient.id)
      const pImpl = implantCases.filter((i) => i.patient_id === patient.id)
      const bal = calcPatientBalance(pPays, pTrts, pImpl).balance
      if (bal > 0) list.push({ patient, balance: bal })
    }
    return list.sort((a, b) => b.balance - a.balance)
  }, [patients, payments, treatments, implantCases])

  const selectedPlan = useMemo(
    () => paymentPlans.find((p) => p.id === selectedPlanId) || null,
    [paymentPlans, selectedPlanId],
  )

  const handleMarkInstallmentPaid = async (inst: Installment) => {
    setSaving(true)
    setError(null)
    try {
      await updateInstallment(inst.id, { status: 'paid', payment_date: todayIso })
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت پرداخت قسط با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    const numericAmount = Number(amount.replace(/[^\d]/g, ''))
    if (!patientId) {
      setError('انتخاب بیمار الزامی است.')
      return
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('مبلغ معتبر وارد کنید.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await createPayment({
        patient_id: patientId,
        amount: numericAmount,
        payment_method: method,
        payment_date: todayIso,
        status: 'completed',
        notes: notes.trim() || null,
      })
      setAmount('')
      setNotes('')
      setPayOpen(false)
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت پرداخت با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div data-testid="v2-billing-view">
      <V2PageHeader
        title="مالی و چک"
        subtitle="دریافت‌ها، چک‌ها و بدهکاران"
        actions={
          <button
            type="button"
            aria-label="دریافت وجه جدید"
            onClick={() => {
              setError(null)
              setPatientId(patients[0]?.id || '')
              setPayOpen(true)
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Plus size={18} />
            <span>دریافت</span>
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <V2StatCard
            label="دریافتی امروز"
            value={formatCurrency(todayRevenue)}
            hint="تومان"
            icon={<Wallet size={18} />}
            tone="teal"
          />
          <V2StatCard
            label="مطالبات باز"
            value={formatCurrency(outstanding)}
            hint={`${toPersianDigits(debtors.length)} بدهکار`}
            icon={<FileCheck2 size={18} />}
            tone={outstanding > 0 ? 'rose' : 'teal'}
            onClick={() => setTab('debtors')}
          />
        </div>

        <V2SegmentedTabs<BillingTab>
          ariaLabel="بخش‌های مالی"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'payments', label: 'پرداخت‌ها', count: sortedPayments.length },
            { id: 'cheques', label: 'چک‌ها', count: cheques.length },
            { id: 'installments', label: 'اقساط', count: paymentPlans.length },
            { id: 'debtors', label: 'بدهکاران', count: debtors.length },
          ]}
        />

        {tab === 'payments' && (
          <V2Card padding="p-0 overflow-hidden">
            {sortedPayments.length === 0 ? (
              <V2EmptyState
                icon={<Wallet size={24} />}
                title="پرداختی ثبت نشده است"
                actionLabel="ثبت دریافت جدید"
                onAction={() => {
                  setError(null)
                  setPatientId(patients[0]?.id || '')
                  setPayOpen(true)
                }}
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {sortedPayments.slice(0, 50).map((pay) => {
                  const pt = patientMap.get(pay.patient_id)
                  const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
                  return (
                    <div key={pay.id} className="px-4 py-3 min-h-[64px] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {METHOD_LABEL[pay.payment_method] || pay.payment_method}
                          {pay.payment_date ? ` • ${toJalaliStringPretty(pay.payment_date.slice(0, 10))}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-black text-teal-800 tabular-nums">
                        {formatCurrency(Number(pay.amount) || 0)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}

        {tab === 'cheques' && (
          <V2Card padding="p-0 overflow-hidden">
            {cheques.length === 0 ? (
              <V2EmptyState icon={<FileCheck2 size={24} />} title="چکی ثبت نشده است" />
            ) : (
              <div className="divide-y divide-slate-100">
                {cheques.map((c) => {
                  const st = CHQ_BADGE[c.status] || { label: 'انتظار', cls: 'bg-slate-100 text-slate-700' }
                  const pt = c.patient_id ? patientMap.get(c.patient_id) : undefined
                  const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'چک'
                  return (
                    <div key={c.id} className="px-4 py-3 min-h-[64px] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {formatCurrency(Number(c.amount) || 0)} ت
                          {c.due_date ? ` • سررسید ${toJalaliStringPretty(c.due_date.slice(0, 10))}` : ''}
                        </p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}

        {tab === 'installments' && (
          <V2Card padding="p-0 overflow-hidden">
            {paymentPlans.length === 0 ? (
              <V2EmptyState icon={<CalendarClock size={24} />} title="برنامه اقساطی ثبت نشده است" />
            ) : (
              <div className="divide-y divide-slate-100">
                {paymentPlans.map((plan) => {
                  const pt = patientMap.get(plan.patient_id)
                  const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
                  const insts = plan.installments || []
                  const paidCount = insts.filter((i) => i.status === 'paid').length
                  const totalCount = insts.length || plan.installment_count || 0
                  const nextPending = insts
                    .filter((i) => i.status !== 'paid' && i.status !== 'cancelled')
                    .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))[0]

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className="w-full px-4 py-3 min-h-[68px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {formatCurrency(Number(plan.total_amount) || 0)} ت
                          {nextPending?.due_date
                            ? ` • قسط بعدی ${toJalaliStringPretty(nextPending.due_date.slice(0, 10))}`
                            : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          paidCount === totalCount && totalCount > 0
                            ? 'bg-teal-50 text-teal-800'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {toPersianDigits(paidCount)} از {toPersianDigits(totalCount)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}

        {tab === 'debtors' && (
          <V2Card padding="p-0 overflow-hidden">
            {debtors.length === 0 ? (
              <V2EmptyState icon={<Users size={24} />} title="بدهکاری وجود ندارد" />
            ) : (
              <div className="divide-y divide-slate-100">
                {debtors.map(({ patient, balance }) => {
                  const name = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'بیمار'
                  return (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => onOpenPatient(patient)}
                      className="w-full px-4 py-3 min-h-[64px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        {patient.phone && (
                          <p dir="ltr" className="text-xs text-slate-500 mt-0.5 tabular-nums inline-block">
                            {toPersianDigits(patient.phone)}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 tabular-nums">
                        {formatCurrency(balance)} ت
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}
      </main>

      <V2Sheet
        open={!!selectedPlan}
        onClose={() => setSelectedPlanId(null)}
        title="جزئیات اقساط"
      >
        {selectedPlan && (
          <div className="space-y-3">
            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-sm">
              <span className="text-slate-500">مبلغ کل طرح</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(Number(selectedPlan.total_amount) || 0)} تومان
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {(selectedPlan.installments || [])
                .slice()
                .sort((a, b) => (a.installment_number || 0) - (b.installment_number || 0))
                .map((inst) => {
                  const st = INST_BADGE[inst.status] || { label: 'انتظار', cls: 'bg-slate-100 text-slate-700' }
                  return (
                    <div key={inst.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          قسط {toPersianDigits(inst.installment_number)} • {formatCurrency(Number(inst.amount) || 0)} ت
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {inst.due_date ? `سررسید ${toJalaliStringPretty(inst.due_date.slice(0, 10))}` : 'بدون سررسید'}
                        </p>
                      </div>
                      {inst.status === 'paid' ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800">
                          <CheckCircle2 size={14} />
                          <span>پرداخت</span>
                        </span>
                      ) : inst.status === 'cancelled' ? (
                        <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleMarkInstallmentPaid(inst)}
                          className={`shrink-0 min-h-[44px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer touch-manipulation ${
                            inst.status === 'overdue'
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : 'bg-teal-700 text-white hover:bg-teal-800'
                          }`}
                        >
                          ثبت پرداخت
                        </button>
                      )}
                    </div>
                  )
                })}
            </div>
          </div>
        )}
      </V2Sheet>

      <V2Sheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="ثبت دریافت وجه"
        footer={
          <button
            type="submit"
            form="v2-create-payment-form"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
          >
            {saving ? 'در حال ثبت...' : 'ثبت پرداخت'}
          </button>
        }
      >
        <form id="v2-create-payment-form" onSubmit={handleCreatePayment} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">بیمار *</span>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            >
              <option value="">انتخاب بیمار...</option>
              {patients
                .filter((p) => p.is_active !== false)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {`${p.first_name || ''} ${p.last_name || ''}`.trim()}
                  </option>
                ))}
            </select>
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">مبلغ (تومان) *</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500000"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm text-left tabular-nums"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700 block">روش پرداخت</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'card', label: 'کارت‌خوان' },
                { id: 'cash', label: 'نقد' },
                { id: 'transfer', label: 'انتقال' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer touch-manipulation ${
                    method === m.id
                      ? 'bg-teal-900 text-white border-teal-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">یادداشت</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            />
          </label>
        </form>
      </V2Sheet>
    </div>
  )
}
