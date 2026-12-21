import React, { useMemo, useState } from 'react'
import { Plus, Wallet, FileCheck2, Users, CalendarClock, CheckCircle2, ArrowLeftRight, MessageSquare, Printer, Download } from 'lucide-react'
import { createCheque, createPayment, updateCheque, updateInstallment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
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
  pending: { label: 'نزد صندوق', cls: 'bg-amber-50 text-amber-700' },
  deposited: { label: 'در جریان', cls: 'bg-sky-50 text-sky-700' },
  cleared: { label: 'وصول', cls: 'bg-teal-50 text-teal-800' },
  transferred: { label: 'خرج‌شده', cls: 'bg-violet-50 text-violet-700' },
  bounced: { label: 'برگشتی', cls: 'bg-rose-50 text-rose-700' },
  cancelled: { label: 'لغو', cls: 'bg-slate-100 text-slate-600' },
}

const TRANSFER_TYPE_LABEL: Record<string, string> = {
  supplier: 'تامین‌کننده',
  laboratory: 'لابراتوار',
  doctor: 'پزشک',
  expense: 'هزینه مطب',
  other: 'سایر / شخص ثالث',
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
  const [selectedChequeId, setSelectedChequeId] = useState<string | null>(null)
  const [createChequeOpen, setCreateChequeOpen] = useState(false)
  const [chqPatientId, setChqPatientId] = useState('')
  const [chqAmount, setChqAmount] = useState('')
  const [chqSayad, setChqSayad] = useState('')
  const [chqNumber, setChqNumber] = useState('')
  const [chqBank, setChqBank] = useState('')
  const [chqBranch, setChqBranch] = useState('')
  const [chqDueDate, setChqDueDate] = useState(todayIso)
  const [chqPurpose, setChqPurpose] = useState<'payment' | 'guarantee'>('payment')
  const [chqNotes, setChqNotes] = useState('')
  const [transferMode, setTransferMode] = useState(false)
  const [transferName, setTransferName] = useState('')
  const [transferType, setTransferType] = useState<'supplier' | 'laboratory' | 'doctor' | 'expense' | 'other'>('supplier')
  const [transferNotes, setTransferNotes] = useState('')
  const [payOpen, setPayOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('card')
  const [notes, setNotes] = useState('')
  const [receipt, setReceipt] = useState<{
    patientId: string
    amount: number
    method: string
    date: string
    notes?: string | null
  } | null>(null)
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

  const selectedCheque = useMemo(
    () => cheques.find((c) => c.id === selectedChequeId) || null,
    [cheques, selectedChequeId],
  )

  const handleCreateCheque = async (e: React.FormEvent) => {
    e.preventDefault()
    const numericAmount = Number(chqAmount.replace(/[^\d]/g, ''))
    const sayadDigits = chqSayad.replace(/[^\d]/g, '')
    if (!chqPatientId) {
      setError('انتخاب بیمار الزامی است.')
      return
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('مبلغ چک معتبر نیست.')
      return
    }
    if (sayadDigits && sayadDigits.length !== 16) {
      setError('شناسه صیادی باید دقیقاً ۱۶ رقم باشد.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await createCheque({
        patient_id: chqPatientId,
        amount: numericAmount,
        sayad_id: sayadDigits || null,
        cheque_number: chqNumber.trim() || null,
        bank_name: chqBank.trim() || null,
        branch: chqBranch.trim() || null,
        issue_date: todayIso,
        due_date: chqDueDate || todayIso,
        purpose: chqPurpose,
        status: 'pending',
        notes: chqNotes.trim() || null,
      })
      setChqAmount('')
      setChqSayad('')
      setChqNumber('')
      setChqBank('')
      setChqBranch('')
      setChqNotes('')
      setCreateChequeOpen(false)
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت چک با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  const handleChequeStatus = async (cheque: Cheque, status: 'deposited' | 'cleared' | 'bounced') => {
    setSaving(true)
    setError(null)
    try {
      await updateCheque(cheque.id, { status })
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر وضعیت چک ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleTransferCheque = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCheque) return
    if (!transferName.trim()) {
      setError('نام گیرنده (کسی که چک به او خرج شده) الزامی است.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateCheque(selectedCheque.id, {
        status: 'transferred',
        transferred_to_name: transferName.trim(),
        transferred_to_type: transferType,
        transferred_date: todayIso,
        transferred_notes: transferNotes.trim() || null,
      })
      setTransferMode(false)
      setTransferName('')
      setTransferNotes('')
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت خرج کردن چک ناموفق بود.')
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
      const savedAmount = numericAmount
      const savedPatientId = patientId
      const savedMethod = method
      const savedNotes = notes.trim() || null
      await createPayment({
        patient_id: savedPatientId,
        amount: savedAmount,
        payment_method: savedMethod,
        payment_date: todayIso,
        status: 'completed',
        notes: savedNotes,
      })
      setAmount('')
      setNotes('')
      setPayOpen(false)
      await onReload()
      setReceipt({
        patientId: savedPatientId,
        amount: savedAmount,
        method: savedMethod,
        date: todayIso,
        notes: savedNotes,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت پرداخت با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  const handleExportCsv = () => {
    const ptName = (pid?: string | null) => {
      if (!pid) return ''
      const p = patientMap.get(pid)
      return p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : ''
    }
    if (tab === 'payments') {
      downloadUtf8BomCsv(
        `minadent-payments-${todayIso}`,
        ['بیمار', 'تاریخ', 'روش پرداخت', 'مبلغ (تومان)', 'یادداشت'],
        sortedPayments.map((p) => [
          ptName(p.patient_id),
          (p.payment_date || '').slice(0, 10),
          METHOD_LABEL[p.payment_method] || p.payment_method,
          Number(p.amount) || 0,
          p.notes || '',
        ]),
      )
    } else if (tab === 'cheques') {
      downloadUtf8BomCsv(
        `minadent-cheques-${todayIso}`,
        ['بیمار', 'شناسه صیادی', 'شماره چک', 'بانک', 'سررسید', 'مبلغ (تومان)', 'بابت', 'وضعیت', 'خرج‌شده به'],
        cheques.map((c) => [
          ptName(c.patient_id),
          c.sayad_id || '',
          c.cheque_number || '',
          c.bank_name || '',
          (c.due_date || '').slice(0, 10),
          Number(c.amount) || 0,
          c.purpose === 'guarantee' ? 'ضمانت' : 'پرداخت',
          CHQ_BADGE[c.status]?.label || c.status,
          c.transferred_to_name || '',
        ]),
      )
    } else if (tab === 'installments') {
      const rows = paymentPlans.flatMap((plan) =>
        (plan.installments || []).map((inst) => [
          ptName(plan.patient_id),
          inst.installment_number,
          (inst.due_date || '').slice(0, 10),
          Number(inst.amount) || 0,
          INST_BADGE[inst.status]?.label || inst.status,
        ]),
      )
      downloadUtf8BomCsv(
        `minadent-installments-${todayIso}`,
        ['بیمار', 'شماره قسط', 'سررسید', 'مبلغ (تومان)', 'وضعیت'],
        rows,
      )
    } else {
      downloadUtf8BomCsv(
        `minadent-debtors-${todayIso}`,
        ['بیمار', 'موبایل', 'مانده بدهی (تومان)'],
        debtors.map(({ patient, balance }) => [
          `${patient.first_name || ''} ${patient.last_name || ''}`.trim(),
          patient.phone || '',
          balance,
        ]),
      )
    }
  }

  return (
    <div data-testid="v2-billing-view">
      <V2PageHeader
        title="مالی و چک"
        subtitle="دریافت‌ها، چک‌ها و بدهکاران"
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="خروجی اکسل فارسی"
              onClick={handleExportCsv}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Download size={18} />
            </button>
            <button
              type="button"
              aria-label={tab === 'cheques' ? 'ثبت چک صیادی' : 'دریافت وجه جدید'}
              onClick={() => {
                setError(null)
                if (tab === 'cheques') {
                  setChqPatientId(patients[0]?.id || '')
                  setCreateChequeOpen(true)
                } else {
                  setPatientId(patients[0]?.id || '')
                  setPayOpen(true)
                }
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Plus size={18} />
              <span>{tab === 'cheques' ? 'ثبت چک' : 'دریافت'}</span>
            </button>
          </div>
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
                    <button
                      key={pay.id}
                      type="button"
                      onClick={() =>
                        setReceipt({
                          patientId: pay.patient_id,
                          amount: Number(pay.amount) || 0,
                          method: pay.payment_method,
                          date: (pay.payment_date || '').slice(0, 10) || todayIso,
                          notes: pay.notes,
                        })
                      }
                      className="w-full px-4 py-3 min-h-[64px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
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
                    </button>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}

        {tab === 'cheques' && (
          <V2Card padding="p-0 overflow-hidden">
            {cheques.length === 0 ? (
              <V2EmptyState
                icon={<FileCheck2 size={24} />}
                title="چکی ثبت نشده است"
                actionLabel="ثبت چک صیادی"
                onAction={() => {
                  setError(null)
                  setChqPatientId(patients[0]?.id || '')
                  setCreateChequeOpen(true)
                }}
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {cheques.map((c) => {
                  const st = CHQ_BADGE[c.status] || { label: 'نزد صندوق', cls: 'bg-slate-100 text-slate-700' }
                  const pt = c.patient_id ? patientMap.get(c.patient_id) : undefined
                  const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'چک'
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setError(null)
                        setTransferMode(false)
                        setSelectedChequeId(c.id)
                      }}
                      className="w-full px-4 py-3 min-h-[68px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {name}
                          {c.bank_name ? ` • ${c.bank_name}` : ''}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                          {formatCurrency(Number(c.amount) || 0)} ت
                          {c.due_date ? ` • سررسید ${toJalaliStringPretty(c.due_date.slice(0, 10))}` : ''}
                          {c.status === 'transferred' && c.transferred_to_name
                            ? ` • به: ${c.transferred_to_name}`
                            : ''}
                        </p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </button>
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
                  const debtSms = `سلام ${name} عزیز، یادآوری مانده حساب شما به مبلغ ${formatCurrency(balance)} تومان در مطب دندانپزشکی مینادنت.`
                  return (
                    <div
                      key={patient.id}
                      className="w-full px-4 py-3 min-h-[64px] flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenPatient(patient)}
                        className="min-w-0 flex-1 text-right cursor-pointer touch-manipulation"
                      >
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        {patient.phone && (
                          <p dir="ltr" className="text-xs text-slate-500 mt-0.5 tabular-nums inline-block">
                            {toPersianDigits(patient.phone)}
                          </p>
                        )}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 tabular-nums">
                          {formatCurrency(balance)} ت
                        </span>
                        {patient.phone && (
                          <a
                            href={`sms:${patient.phone}?body=${encodeURIComponent(debtSms)}`}
                            aria-label="پیامک یادآوری بدهی"
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-teal-700 hover:bg-teal-50 flex items-center justify-center touch-manipulation"
                          >
                            <MessageSquare size={18} />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}
      </main>

      {/* Full Sayad Cheque Detail & Endorsement (خرج چک به غیر) Sheet */}
      <V2Sheet
        open={!!selectedCheque}
        onClose={() => {
          setSelectedChequeId(null)
          setTransferMode(false)
        }}
        title={transferMode ? 'خرج کردن چک به غیر' : 'جزئیات کامل چک صیادی'}
      >
        {selectedCheque && (
          transferMode ? (
            <form onSubmit={handleTransferCheque} className="space-y-4">
              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700">نام شخص / مجموعه گیرنده *</span>
                <input
                  type="text"
                  required
                  value={transferName}
                  onChange={(e) => setTransferName(e.target.value)}
                  placeholder="مثلاً لابراتوار پارس / آقای محمدی"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700">نوع دریافت‌کننده</span>
                <select
                  value={transferType}
                  onChange={(e) => setTransferType(e.target.value as typeof transferType)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
                >
                  <option value="supplier">تامین‌کننده مواد</option>
                  <option value="laboratory">لابراتوار</option>
                  <option value="doctor">پزشک</option>
                  <option value="expense">هزینه مطب</option>
                  <option value="other">سایر / شخص ثالث (خارج از سیستم)</option>
                </select>
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700">شماره تماس / توضیحات واگذاری</span>
                <textarea
                  rows={2}
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="شماره تماس، فاکتور یا علت خرج چک..."
                  className="w-full p-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
                />
              </label>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferMode(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  بازگشت
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 min-h-[44px] rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold cursor-pointer"
                >
                  {saving ? 'در حال ثبت...' : 'تأیید خرج کردن چک'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">مبلغ</span>
                  <span className="font-black text-slate-900 tabular-nums">
                    {formatCurrency(Number(selectedCheque.amount) || 0)} تومان
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">شناسه صیادی</span>
                  <span dir="ltr" className="font-mono font-bold text-slate-900">
                    {selectedCheque.sayad_id || '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">شماره چک</span>
                  <span dir="ltr" className="font-mono font-bold text-slate-900">
                    {selectedCheque.cheque_number || '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">بانک / شعبه</span>
                  <span className="font-bold text-slate-900">
                    {[selectedCheque.bank_name, selectedCheque.branch].filter(Boolean).join(' • ') || '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">سررسید</span>
                  <span className="font-bold text-slate-900">
                    {selectedCheque.due_date ? toJalaliStringPretty(selectedCheque.due_date.slice(0, 10)) : '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">بابت</span>
                  <span className="font-bold text-slate-900">
                    {selectedCheque.purpose === 'guarantee' ? 'ضمانت' : 'پرداخت'}
                  </span>
                </div>
                {selectedCheque.status === 'transferred' && (
                  <>
                    <div className="py-2.5 flex items-center justify-between bg-violet-50/70 px-2 rounded-lg">
                      <span className="text-violet-700">خرج‌شده به</span>
                      <span className="font-bold text-violet-900">
                        {selectedCheque.transferred_to_name || '—'} (
                        {TRANSFER_TYPE_LABEL[selectedCheque.transferred_to_type || 'other'] || 'سایر'})
                      </span>
                    </div>
                    {selectedCheque.transferred_notes && (
                      <div className="py-2.5">
                        <span className="text-xs text-slate-500 block">توضیحات واگذاری</span>
                        <p className="text-sm text-slate-800 mt-0.5">{selectedCheque.transferred_notes}</p>
                      </div>
                    )}
                  </>
                )}
              </div>

              {selectedCheque.status !== 'cleared' && selectedCheque.status !== 'cancelled' && (
                <div className="space-y-2 pt-2">
                  {(() => {
                    const chqPt = selectedCheque.patient_id ? patientMap.get(selectedCheque.patient_id) : undefined
                    if (!chqPt?.phone) return null
                    const chqName = `${chqPt.first_name || ''} ${chqPt.last_name || ''}`.trim() || 'مراجع'
                    const chqDue = selectedCheque.due_date ? toJalaliStringPretty(selectedCheque.due_date.slice(0, 10)) : ''
                    const chqBody = `سلام ${chqName} عزیز، یادآوری سررسید چک به مبلغ ${formatCurrency(Number(selectedCheque.amount) || 0)} تومان${chqDue ? ` در تاریخ ${chqDue}` : ''}. مطب دندانپزشکی مینادنت`
                    return (
                      <a
                        href={`sms:${chqPt.phone}?body=${encodeURIComponent(chqBody)}`}
                        className="w-full min-h-[44px] rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
                      >
                        <MessageSquare size={17} />
                        <span>پیامک یادآوری سررسید</span>
                      </a>
                    )
                  })()}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setTransferMode(true)}
                    className="w-full min-h-[46px] rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                  >
                    <ArrowLeftRight size={17} />
                    <span>خرج کردن چک به غیر</span>
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleChequeStatus(selectedCheque, 'deposited')}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      در جریان
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleChequeStatus(selectedCheque, 'cleared')}
                      className="min-h-[44px] rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      وصول شد
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleChequeStatus(selectedCheque, 'bounced')}
                      className="min-h-[44px] rounded-xl bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      برگشتی
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </V2Sheet>

      {/* Register Full Sayad Cheque Sheet */}
      <V2Sheet
        open={createChequeOpen}
        onClose={() => setCreateChequeOpen(false)}
        title="ثبت چک صیادی"
        footer={
          <button
            type="submit"
            form="v2-create-cheque-form"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer touch-manipulation"
          >
            {saving ? 'در حال ثبت...' : 'ثبت چک'}
          </button>
        }
      >
        <form id="v2-create-cheque-form" onSubmit={handleCreateCheque} className="space-y-3.5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-slate-700">بیمار / صادرکننده *</span>
            <select
              required
              value={chqPatientId}
              onChange={(e) => setChqPatientId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            >
              <option value="">انتخاب بیمار...</option>
              {patients.filter((p) => p.is_active !== false).map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.first_name || ''} ${p.last_name || ''}`.trim()}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">مبلغ (تومان) *</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                required
                value={chqAmount}
                onChange={(e) => setChqAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm text-left tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">تاریخ سررسید *</span>
              <input
                type="date"
                dir="ltr"
                required
                value={chqDueDate}
                onChange={(e) => setChqDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-slate-700">شناسه ۱۶ رقمی صیادی</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              maxLength={16}
              value={chqSayad}
              onChange={(e) => setChqSayad(e.target.value.replace(/[^\d]/g, '').slice(0, 16))}
              placeholder="1234567890123456"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 font-mono text-base sm:text-sm text-left"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">شماره چک</span>
              <input
                type="text"
                dir="ltr"
                value={chqNumber}
                onChange={(e) => setChqNumber(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 font-mono text-base sm:text-sm text-left"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">بابت</span>
              <select
                value={chqPurpose}
                onChange={(e) => setChqPurpose(e.target.value as 'payment' | 'guarantee')}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="payment">پرداخت</option>
                <option value="guarantee">ضمانت</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">نام بانک</span>
              <input
                type="text"
                value={chqBank}
                onChange={(e) => setChqBank(e.target.value)}
                placeholder="ملت / ملی / سامان"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">شعبه</span>
              <input
                type="text"
                value={chqBranch}
                onChange={(e) => setChqBranch(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-slate-700">یادداشت</span>
            <textarea
              rows={2}
              value={chqNotes}
              onChange={(e) => setChqNotes(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 text-base sm:text-sm"
            />
          </label>
        </form>
      </V2Sheet>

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
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(() => {
                            const instPt = patientMap.get(selectedPlan.patient_id)
                            if (!instPt?.phone) return null
                            const instName = `${instPt.first_name || ''} ${instPt.last_name || ''}`.trim() || 'مراجع'
                            const instDue = inst.due_date ? toJalaliStringPretty(inst.due_date.slice(0, 10)) : ''
                            const instBody = `سلام ${instName} عزیز، یادآوری قسط ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(Number(inst.amount) || 0)} تومان${instDue ? ` سررسید ${instDue}` : ''}. مطب دندانپزشکی مینادنت`
                            return (
                              <a
                                href={`sms:${instPt.phone}?body=${encodeURIComponent(instBody)}`}
                                aria-label="پیامک یادآوری قسط"
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-teal-200 bg-teal-50 text-teal-800 flex items-center justify-center touch-manipulation"
                              >
                                <MessageSquare size={17} />
                              </a>
                            )
                          })()}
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
                        </div>
                      )}
                    </div>
                  )
                })}
            </div>
          </div>
        )}
      </V2Sheet>

      <V2Sheet
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="رسید پرداخت"
      >
        {receipt && (() => {
          const rPt = patientMap.get(receipt.patientId)
          const rName = rPt ? `${rPt.first_name || ''} ${rPt.last_name || ''}`.trim() : 'بیمار'
          const rPays = payments.filter((p) => p.patient_id === receipt.patientId)
          const rTrts = treatments.filter((t) => t.patient_id === receipt.patientId)
          const rImpl = implantCases.filter((i) => i.patient_id === receipt.patientId)
          const rBal = calcPatientBalance(rPays, rTrts, rImpl).balance
          const rBalLabel = rBal > 0 ? 'بدهکار' : rBal < 0 ? 'بستانکار' : 'تسویه'
          const rBalCls = rBal > 0 ? 'text-rose-600' : rBal < 0 ? 'text-emerald-700' : 'text-teal-800'
          const rDateLabel = receipt.date ? toJalaliStringPretty(receipt.date) : '—'
          const smsBody = `سلام ${rName} عزیز، پرداخت شما به مبلغ ${formatCurrency(receipt.amount)} تومان (${METHOD_LABEL[receipt.method] || receipt.method}) در تاریخ ${rDateLabel} ثبت شد. وضعیت حساب: ${rBalLabel} ${formatCurrency(Math.abs(rBal))} تومان. مطب دندانپزشکی مینادنت`
          return (
            <div className="space-y-4">
              <div className="rounded-2xl bg-teal-50/70 border border-teal-100 p-4 text-center space-y-1">
                <p className="text-xs font-bold text-teal-800">مبلغ دریافت‌شده</p>
                <p className="text-2xl font-black text-teal-950 tabular-nums">
                  {formatCurrency(receipt.amount)} تومان
                </p>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">بیمار</span>
                  <span className="font-bold text-slate-900">{rName}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">تاریخ</span>
                  <span className="font-bold text-slate-900">{rDateLabel}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">روش پرداخت</span>
                  <span className="font-bold text-slate-900">{METHOD_LABEL[receipt.method] || receipt.method}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">مانده حساب</span>
                  <span className={`font-black tabular-nums ${rBalCls}`}>
                    {rBalLabel}: {formatCurrency(Math.abs(rBal))} تومان
                  </span>
                </div>
                {receipt.notes && (
                  <div className="py-2.5">
                    <span className="text-xs text-slate-500 block">یادداشت</span>
                    <p className="text-sm text-slate-800 mt-0.5">{receipt.notes}</p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {rPt?.phone ? (
                  <a
                    href={`sms:${rPt.phone}?body=${encodeURIComponent(smsBody)}`}
                    className="min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
                  >
                    <MessageSquare size={17} />
                    <span>پیامک رسید</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="min-h-[46px] rounded-xl bg-slate-100 text-slate-400 text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <MessageSquare size={17} />
                    <span>شماره ثبت نشده</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[46px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  <Printer size={17} />
                  <span>چاپ رسید</span>
                </button>
              </div>
            </div>
          )
        })()}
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
