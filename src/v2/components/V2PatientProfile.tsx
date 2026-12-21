import React, { useMemo, useState } from 'react'
import {
  ChevronRight,
  Phone,
  Calendar,
  Stethoscope,
  Wallet,
  FlaskConical,
  Anchor,
  FileText,
  ArrowUpRight,
  AlertTriangle,
  History,
  MessageSquare,
  Download,
} from 'lucide-react'
import { createPayment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
import { calcPatientBalance } from '../../lib/finance'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { Cheque, Doctor, ImplantCase, LabOrder, Patient, Payment, Treatment } from '../../types'
import {
  V2ActionMenu,
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
  type V2ActionMenuItem,
} from './V2Primitives'
import { V2PalmerTooth } from './V2PalmerTooth'
import { buildPatientRunningHistory } from './V2PatientHistory'

const TRT_STATUS: Record<string, { label: string; cls: string }> = {
  planned: { label: 'طرح', cls: 'bg-sky-50 text-sky-700' },
  in_progress: { label: 'جاری', cls: 'bg-amber-50 text-amber-700' },
  completed: { label: 'تکمیل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700' },
}

const LAB_STATUS: Record<string, { label: string; cls: string }> = {
  ordered: { label: 'ثبت', cls: 'bg-slate-100 text-slate-700' },
  sent: { label: 'ارسال', cls: 'bg-sky-50 text-sky-700' },
  in_progress: { label: 'جاری', cls: 'bg-amber-50 text-amber-700' },
  received: { label: 'آماده', cls: 'bg-emerald-50 text-emerald-700' },
  delivered: { label: 'تحویل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700' },
}

const CHQ_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'انتظار', cls: 'bg-amber-50 text-amber-700' },
  cleared: { label: 'وصول', cls: 'bg-teal-50 text-teal-800' },
  bounced: { label: 'برگشتی', cls: 'bg-rose-50 text-rose-700' },
  cancelled: { label: 'لغو', cls: 'bg-slate-100 text-slate-600' },
}

type ProfileTab = 'clinical' | 'history' | 'finance' | 'lab'

interface DetailSheetState {
  title: string
  rows: Array<{ label: string; value: string; ltr?: boolean }>
}

export function V2PatientProfile({
  patient,
  treatments,
  payments,
  cheques,
  labOrders,
  implantCases,
  doctors = [],
  onBack,
  onOpenLegacyRoute,
  onOpenV2Target,
  onReload,
}: {
  patient: Patient
  treatments: Treatment[]
  payments: Payment[]
  cheques: Cheque[]
  labOrders: LabOrder[]
  implantCases: ImplantCase[]
  doctors?: Doctor[]
  onBack: () => void
  onOpenLegacyRoute: (route: string) => void
  onOpenV2Target?: (target: 'appointments' | 'treatments' | 'lab' | 'implants') => void
  onReload?: () => Promise<void>
}) {
  const [tab, setTab] = useState<ProfileTab>('clinical')
  const [detail, setDetail] = useState<DetailSheetState | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('card')
  const [payNotes, setPayNotes] = useState('')
  const [savingPay, setSavingPay] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(payAmount.replace(/[^\d]/g, ''))
    if (!Number.isFinite(num) || num <= 0) {
      setPayError('مبلغ معتبر وارد کنید.')
      return
    }
    setSavingPay(true)
    setPayError(null)
    try {
      await createPayment({
        patient_id: patient.id,
        amount: num,
        payment_method: payMethod,
        payment_date: clinicLocalDate(),
        status: 'completed',
        notes: payNotes.trim() || null,
      })
      setPayAmount('')
      setPayNotes('')
      setPayOpen(false)
      if (onReload) await onReload()
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'ثبت پرداخت ناموفق بود.')
    } finally {
      setSavingPay(false)
    }
  }

  const fullName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'بیمار'

  const pTreatments = useMemo(
    () => treatments.filter((t) => t.patient_id === patient.id),
    [treatments, patient.id],
  )
  const pPayments = useMemo(
    () => payments.filter((p) => p.patient_id === patient.id),
    [payments, patient.id],
  )
  const pCheques = useMemo(
    () => cheques.filter((c) => c.patient_id === patient.id),
    [cheques, patient.id],
  )
  const pLabs = useMemo(
    () => labOrders.filter((l) => l.patient_id === patient.id),
    [labOrders, patient.id],
  )
  const pImplants = useMemo(
    () => implantCases.filter((i) => i.patient_id === patient.id),
    [implantCases, patient.id],
  )

  const balance = useMemo(
    () => calcPatientBalance(pPayments, pTreatments, pImplants),
    [pPayments, pTreatments, pImplants],
  )

  const runningHistory = useMemo(
    () => buildPatientRunningHistory(pTreatments, pPayments, pImplants, doctors),
    [pTreatments, pPayments, pImplants, doctors],
  )

  // Manus-style calm overflow menu — core actions stay natively inside V2!
  const menuItems: V2ActionMenuItem[] = useMemo(
    () => [
      {
        id: 'appt',
        label: 'ثبت نوبت',
        icon: <Calendar size={18} />,
        onSelect: () => (onOpenV2Target ? onOpenV2Target('appointments') : onOpenLegacyRoute('/appointments')),
      },
      {
        id: 'trt',
        label: 'ثبت درمان',
        icon: <Stethoscope size={18} />,
        onSelect: () => (onOpenV2Target ? onOpenV2Target('treatments') : onOpenLegacyRoute('/treatments')),
      },
      {
        id: 'pay',
        label: 'دریافت وجه',
        icon: <Wallet size={18} />,
        onSelect: () => {
          setPayError(null)
          setPayAmount(balance.balance > 0 ? String(balance.balance) : '')
          setPayOpen(true)
        },
      },
      { id: 'rx', label: 'نسخه', icon: <FileText size={18} />, onSelect: () => onOpenLegacyRoute('/prescriptions') },
      {
        id: 'legacy',
        label: 'پرونده تخصصی و چارت',
        icon: <ArrowUpRight size={18} />,
        onSelect: () => onOpenLegacyRoute(`/patients/${patient.id}`),
        dividerBefore: true,
      },
    ],
    [onOpenLegacyRoute, onOpenV2Target, patient.id, balance.balance],
  )

  return (
    <div data-testid="v2-patient-profile">
      <V2PageHeader
        title={fullName}
        subtitle={patient.file_number ? `پرونده ${patient.file_number}` : undefined}
        leading={
          <button
            type="button"
            aria-label="بازگشت به فهرست بیماران"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
        actions={<V2ActionMenu items={menuItems} ariaLabel="اقدامات پرونده" testId="v2-patient-menu" />}
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        {/* Compact Stacked Vertical Balance Summary (بدهکار قرمز / بستانکار سبز) */}
        <V2Card className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span>جمع کارکرد:</span>
                <span className="text-slate-900 font-bold tabular-nums">{formatCurrency(balance.totalCost)} ت</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span>پرداخت‌شده:</span>
                <span className="text-emerald-700 font-bold tabular-nums">{formatCurrency(balance.paid)} ت</span>
              </div>
              <div className="flex items-center gap-2 text-sm font-extrabold pt-0.5">
                <span
                  className={
                    balance.balance > 0
                      ? 'text-rose-600'
                      : balance.balance < 0
                        ? 'text-emerald-700'
                        : 'text-teal-800'
                  }
                >
                  {balance.balance > 0
                    ? 'بدهکار:'
                    : balance.balance < 0
                      ? 'بستانکار:'
                      : 'تسویه:'}
                </span>
                <span
                  className={`tabular-nums ${
                    balance.balance > 0
                      ? 'text-rose-600'
                      : balance.balance < 0
                        ? 'text-emerald-700'
                        : 'text-teal-800'
                  }`}
                >
                  {formatCurrency(Math.abs(balance.balance))} تومان
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {patient.phone && (
                <>
                  <a
                    href={`tel:${patient.phone}`}
                    aria-label="تماس با بیمار"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-emerald-600 hover:bg-emerald-50 flex items-center justify-center transition-colors touch-manipulation"
                  >
                    <Phone size={20} />
                  </a>
                  <a
                    href={`sms:${patient.phone}?body=${encodeURIComponent(
                      `سلام ${fullName} عزیز، وضعیت حساب شما در مطب دندانپزشکی مینادنت: ${
                        balance.balance > 0
                          ? `بدهکار ${formatCurrency(balance.balance)} تومان`
                          : balance.balance < 0
                            ? `بستانکار ${formatCurrency(Math.abs(balance.balance))} تومان`
                            : 'تسویه کامل'
                      }.`
                    )}`}
                    aria-label="پیامک وضعیت حساب"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-teal-700 hover:bg-teal-50 flex items-center justify-center transition-colors touch-manipulation"
                  >
                    <MessageSquare size={20} />
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setPayError(null)
                  setPayAmount(balance.balance > 0 ? String(balance.balance) : '')
                  setPayOpen(true)
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
              >
                دریافت وجه
              </button>
            </div>
          </div>
        </V2Card>

        {/* Medical & Allergy Safety Alert Banner (prominent like top Iranian dental apps) */}
        {(patient.allergies || patient.anticoagulant_use || patient.medical_history) && (
          <div
            role="alert"
            className={`border rounded-2xl p-3.5 flex items-start gap-2.5 ${
              patient.allergies
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <AlertTriangle
              size={18}
              className={`shrink-0 mt-0.5 ${patient.allergies ? 'text-rose-600' : 'text-amber-600'}`}
            />
            <div className="text-xs font-bold space-y-0.5">
              {patient.allergies && <p>هشدار حساسیت دارویی: {patient.allergies}</p>}
              {patient.anticoagulant_use && <p>مصرف داروی ضدانعقاد</p>}
              {patient.medical_history && <p className="font-semibold">سابقه پزشکی: {patient.medical_history}</p>}
            </div>
          </div>
        )}

        {/* Single Unified Tab Bar */}
        <V2SegmentedTabs<ProfileTab>
          ariaLabel="بخش‌های پرونده"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'clinical', label: 'پرونده', count: pTreatments.length },
            { id: 'history', label: 'تاریخچه', count: runningHistory.length },
            { id: 'finance', label: 'مالی', count: pPayments.length + pCheques.length },
            { id: 'lab', label: 'لابراتوار', count: pLabs.length + pImplants.length },
          ]}
        />

        {/* Tab 1: Clinical */}
        {tab === 'clinical' && (
          <div className="space-y-3">
            <V2Card className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block">موبایل</span>
                <span dir="ltr" className="font-bold text-slate-900 tabular-nums inline-block mt-0.5">
                  {patient.phone ? toPersianDigits(patient.phone) : '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">کد ملی</span>
                <span dir="ltr" className="font-bold text-slate-900 tabular-nums inline-block mt-0.5">
                  {patient.national_id ? toPersianDigits(patient.national_id) : '—'}
                </span>
              </div>
              {patient.insurance_info && (
                <div className="col-span-2">
                  <span className="text-slate-400 block">بیمه</span>
                  <span className="font-bold text-slate-900">{patient.insurance_info}</span>
                </div>
              )}
            </V2Card>

            <V2Card padding="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">درمان‌ها</h2>
              </div>
              {pTreatments.length === 0 ? (
                <V2EmptyState
                  icon={<Stethoscope size={22} />}
                  title="درمانی ثبت نشده است"
                  actionLabel="ثبت درمان"
                  onAction={() => (onOpenV2Target ? onOpenV2Target('treatments') : onOpenLegacyRoute('/treatments'))}
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {pTreatments.map((t) => {
                    const st = TRT_STATUS[t.status] || { label: 'طرح', cls: 'bg-slate-100 text-slate-700' }
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setDetail({
                            title: t.procedure_name || t.description || 'جزئیات درمان',
                            rows: [
                              { label: 'وضعیت', value: st.label },
                              { label: 'دندان', value: t.tooth_number != null ? toPersianDigits(t.tooth_number) : '—' },
                              { label: 'مبلغ کل', value: `${formatCurrency(Number(t.total_price) || 0)} تومان` },
                              { label: 'تاریخ', value: t.created_at ? toJalaliStringPretty(t.created_at.slice(0, 10)) : '—' },
                            ],
                          })
                        }
                        className="w-full min-h-[68px] px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {t.tooth_number && <V2PalmerTooth tooth={t.tooth_number} />}
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {t.procedure_name || t.description || 'درمان'}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {t.created_at ? toJalaliStringPretty(t.created_at.slice(0, 10)) : '—'}
                            </p>
                            <p className="text-xs font-extrabold text-teal-800 tabular-nums">
                              {formatCurrency(Number(t.total_price) || 0)} تومان
                            </p>
                          </div>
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
          </div>
        )}

        {/* Tab 2: Complete Chronological Running-Balance History */}
        {tab === 'history' && (
          <V2Card padding="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">تاریخچه کامل کارها و مالی</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {toPersianDigits(runningHistory.length)} مورد
                </span>
                {runningHistory.length > 0 && (
                  <button
                    type="button"
                    aria-label="خروجی اکسل تاریخچه بیمار"
                    onClick={() =>
                      downloadUtf8BomCsv(
                        `minadent-history-${patient.file_number || patient.id}`,
                        ['تاریخ', 'نوع', 'شرح', 'دندان', 'پزشک', 'مبلغ (تومان)', 'مانده آن زمان', 'وضعیت آن زمان'],
                        runningHistory.map((row) => [
                          row.dateIso,
                          row.kind === 'payment' ? 'پرداخت' : row.kind === 'implant' ? 'ایمپلنت' : 'درمان',
                          row.title,
                          row.toothNumber || '',
                          row.doctorName,
                          row.kind === 'payment' ? -row.amount : row.amount,
                          row.runningBalance,
                          row.runningBalance > 0 ? 'بدهکار' : row.runningBalance < 0 ? 'بستانکار' : 'تسویه',
                        ]),
                      )
                    }
                    className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-teal-800 flex items-center justify-center cursor-pointer touch-manipulation"
                  >
                    <Download size={17} />
                  </button>
                )}
              </div>
            </div>
            {runningHistory.length === 0 ? (
              <V2EmptyState icon={<History size={22} />} title="سابقه‌ای ثبت نشده است" />
            ) : (
              <div className="divide-y divide-slate-100">
                {runningHistory.map((row) => {
                  const isPay = row.kind === 'payment'
                  const rb = row.runningBalance
                  const rbLabel = rb > 0 ? 'بدهکار' : rb < 0 ? 'بستانکار' : 'تسویه'
                  const rbCls = rb > 0 ? 'text-rose-600' : rb < 0 ? 'text-emerald-700' : 'text-teal-800'
                  return (
                    <div key={row.id} className="px-3.5 py-3 space-y-1.5" data-testid="v2-history-row">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {row.toothNumber && <V2PalmerTooth tooth={row.toothNumber} />}
                          <p className="text-sm font-bold text-slate-900 truncate">{row.title}</p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-extrabold tabular-nums ${
                            isPay ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isPay ? '−' : '+'} {formatCurrency(row.amount)} ت
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 space-y-0.5">
                        <p>پزشک: {row.doctorName}</p>
                        <p>{row.dateIso ? toJalaliStringPretty(row.dateIso) : 'بدون تاریخ'}</p>
                        <p className={`font-bold tabular-nums ${rbCls}`}>
                          مانده آن زمان ({rbLabel}): {formatCurrency(Math.abs(rb))} تومان
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </V2Card>
        )}

        {/* Tab 3: Finance */}
        {tab === 'finance' && (
          <div className="space-y-3">
            <V2Card padding="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">پرداخت‌ها</h2>
              </div>
              {pPayments.length === 0 ? (
                <V2EmptyState icon={<Wallet size={22} />} title="پرداختی ثبت نشده است" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {pPayments.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setDetail({
                          title: 'جزئیات پرداخت',
                          rows: [
                            { label: 'مبلغ', value: `${formatCurrency(Number(p.amount) || 0)} تومان` },
                            { label: 'روش', value: p.payment_method || '—' },
                            { label: 'تاریخ', value: p.payment_date ? toJalaliStringPretty(p.payment_date.slice(0, 10)) : '—' },
                            { label: 'یادداشت', value: p.notes || '—' },
                          ],
                        })
                      }
                      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-teal-800 tabular-nums">
                          {formatCurrency(Number(p.amount) || 0)} تومان
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {p.payment_date ? toJalaliStringPretty(p.payment_date.slice(0, 10)) : '—'}
                        </p>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800">
                        ثبت
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </V2Card>

            {pCheques.length > 0 && (
              <V2Card padding="p-0 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h2 className="text-sm font-extrabold text-slate-900">چک‌ها</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {pCheques.map((c) => {
                    const st = CHQ_STATUS[c.status] || { label: 'انتظار', cls: 'bg-slate-100 text-slate-700' }
                    return (
                      <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatCurrency(Number(c.amount) || 0)} تومان
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {c.due_date ? `سررسید ${toJalaliStringPretty(c.due_date.slice(0, 10))}` : 'بدون سررسید'}
                          </p>
                        </div>
                        <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </V2Card>
            )}
          </div>
        )}

        {/* Tab 3: Lab & Implants */}
        {tab === 'lab' && (
          <div className="space-y-3">
            <V2Card padding="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">لابراتوار</h2>
              </div>
              {pLabs.length === 0 ? (
                <V2EmptyState icon={<FlaskConical size={22} />} title="سفارش لابراتواری ثبت نشده" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {pLabs.map((l) => {
                    const st = LAB_STATUS[l.status] || { label: 'ثبت', cls: 'bg-slate-100 text-slate-700' }
                    return (
                      <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{l.work_type || 'سفارش'}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {l.sent_at ? toJalaliStringPretty(l.sent_at.slice(0, 10)) : '—'}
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

            <V2Card padding="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">ایمپلنت</h2>
              </div>
              {pImplants.length === 0 ? (
                <V2EmptyState icon={<Anchor size={22} />} title="کیس ایمپلنتی ثبت نشده" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {pImplants.map((im) => (
                    <div key={im.id} className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {im.brand || 'ایمپلنت'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {im.tooth_number ? `دندان ${toPersianDigits(im.tooth_number)}` : '—'}
                        </p>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800">
                        {im.stage === 'completed' ? 'تکمیل' : 'جاری'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </V2Card>
          </div>
        )}
      </main>

      <V2Sheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`دریافت وجه — ${fullName}`}
        footer={
          <button
            type="submit"
            form="v2-profile-payment-form"
            disabled={savingPay}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer touch-manipulation"
          >
            {savingPay ? 'در حال ثبت...' : 'ثبت پرداخت'}
          </button>
        }
      >
        <form id="v2-profile-payment-form" onSubmit={handleSavePayment} className="space-y-4">
          {payError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {payError}
            </div>
          )}
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">مبلغ دریافتی (تومان) *</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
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
                  onClick={() => setPayMethod(m.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer touch-manipulation ${
                    payMethod === m.id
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
            <span className="text-xs font-bold text-slate-700">یادداشت (مثلاً شماره دندان یا بابت)</span>
            <textarea
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            />
          </label>
        </form>
      </V2Sheet>

      <V2Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.title || ''}>
        {detail && (
          <div className="divide-y divide-slate-100 text-sm">
            {detail.rows.map((r) => (
              <div key={r.label} className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500">{r.label}</span>
                <span dir={r.ltr ? 'ltr' : undefined} className="font-bold text-slate-900 text-left tabular-nums">
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
