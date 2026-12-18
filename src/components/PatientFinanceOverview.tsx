import { useMemo, useState } from 'react'
import {
  CreditCard,
  ShieldAlert,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Printer,
  ArrowRightLeft,
  Undo2,
  Edit2,
} from 'lucide-react'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { calcPatientBalance, isPaymentCounted, isPaymentVoided, type PatientBalance } from '../lib/finance'
import { resolveAttribution, stripToothTagFromNotes } from '../lib/paymentAttribution'
import { formatDoctorTitle } from '../lib/doctorName'
import { toothLabelWithWord } from '../lib/toothLabel'
import { PalmerToothBadge } from './ui/PalmerToothBadge'
import { PriceDisplay } from './UnifiedCardSlots'
import { summariseCheques, type ChequeLike } from '../lib/chequeSummary'
import { PatientDebtBar } from './PatientDebtBar'
import { calculateHouseholdBalance, generateHouseholdStatementHtml } from '../lib/familyBilling'
import { openPrintHtml } from '../lib/printDocument'
import { showToast, FilterChip } from './ui'
import { h } from '../lib/haptics'
import { patientConcepts, conceptStyle } from './patientConcepts'
import { chimes } from '../lib/chimes'
import type { Payment, Treatment, Doctor, ImplantCase, PaymentPlan, Installment, Patient } from '../types'

export interface PatientFinanceOverviewProps {
  patientId: string
  patientName: string
  payments: Payment[]
  treatments: Treatment[]
  doctors: Doctor[]
  implantCases?: ImplantCase[]
  cheques?: ChequeLike[]
  paymentPlans?: PaymentPlan[]
  installments?: Installment[]
  userRole?: string | null
  onAddPayment?: () => void
  onAddCheque?: () => void
  onAddPlan?: () => void
  onPayInstallment?: (installment: Installment, plan: PaymentPlan) => void
  onClearCheque?: (cheque: ChequeLike) => void
  onBounceCheque?: (cheque: ChequeLike) => void
  onTransferCheque?: (cheque: ChequeLike) => void
  onReturnGuarantee?: (cheque: ChequeLike) => void
  canEditPayments?: boolean
  onEditPayment?: (payment: Payment) => void
  hasMedicalAlerts?: boolean
  balanceOverride?: PatientBalance
  currentPatient?: Patient
  allPatients?: Patient[]
  allPayments?: Payment[]
  allTreatments?: Treatment[]
}

export function PatientFinanceOverview({
  patientId,
  payments,
  treatments,
  doctors,
  implantCases = [],
  cheques = [],
  paymentPlans = [],
  installments = [],
  onAddPayment,
  onAddCheque,
  onAddPlan,
  onPayInstallment,
  onClearCheque,
  onBounceCheque,
  onTransferCheque,
  onReturnGuarantee,
  canEditPayments = false,
  onEditPayment,
  currentPatient,
  balanceOverride,
  allPatients = [],
  allPayments,
  allTreatments,
}: PatientFinanceOverviewProps) {
  const [activeChip, setActiveChip] = useState<'all' | 'cheques' | 'installments' | 'payments' | 'treatments'>('all')
  const todayStr = useMemo(() => clinicLocalDate(), [])

  const householdProfile = useMemo(() => {
    if (!allPatients || allPatients.length === 0) return null
    return calculateHouseholdBalance(
      currentPatient || patientId,
      allPatients,
      allPayments || payments,
      allTreatments || treatments,
      implantCases
    )
  }, [currentPatient, patientId, allPatients, allPayments, payments, allTreatments, treatments, implantCases])

  const handlePrintHouseholdStatement = () => {
    if (!householdProfile) return
    h.tap()
    chimes.playPop()
    const html = generateHouseholdStatementHtml(householdProfile)
    const win = openPrintHtml(html)
    if (!win) {
      showToast('error', 'اجازه‌ی باز کردن پنجره چاپ داده نشد')
    }
  }

  const mine = useMemo(
    () =>
      payments
        .filter((p) => p.patient_id === patientId)
        .sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date))),
    [payments, patientId]
  )

  const balance = useMemo(
    () =>
      balanceOverride ??
      calcPatientBalance(
        payments.filter((p) => p.patient_id === patientId),
        treatments.filter((t) => t.patient_id === patientId),
        implantCases.filter((c) => c.patient_id === patientId)
      ),
    [payments, treatments, implantCases, patientId, balanceOverride]
  )

  const chq = useMemo(() => summariseCheques(cheques, patientId), [cheques, patientId])
  const myCheques = useMemo(() => cheques.filter((c) => c.patient_id === patientId), [cheques, patientId])

  const myPlans = useMemo(() => paymentPlans.filter((p) => p.patient_id === patientId), [paymentPlans, patientId])

  const myInstallments = useMemo(
    () =>
      installments
        .filter((i) => i.patient_id === patientId)
        .sort((a, b) => a.installment_number - b.installment_number),
    [installments, patientId]
  )

  return (
    <div className="space-y-4" dir="rtl">
      {/* ── Household Master Account (حساب مالی خانوادگی) ──────────── */}
      {householdProfile && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-teal-50/80 via-emerald-50/50 to-slate-50 dark:from-teal-950/30 dark:via-emerald-950/20 dark:to-slate-900/40 border border-teal-200/80 dark:border-teal-800/60 shadow-xs">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-teal-600 text-white shadow-xs">
                <Users size={16} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    حساب مالی خانوادگی (سرپرست: {householdProfile.head.first_name} {householdProfile.head.last_name})
                  </span>
                  <span className="text-3xs px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 font-bold">
                    {toPersianDigits(householdProfile.members.length)} عضو
                  </span>
                </div>
                <p className="text-2xs text-slate-500 dark:text-slate-400">
                  مانده تجمیعی کل اعضای خانواده:{' '}
                  <b className={householdProfile.netRemaining > 0 ? 'text-error-600' : 'text-emerald-600'}>
                    {householdProfile.netRemaining > 0
                      ? `${formatCurrency(householdProfile.netRemaining)} تومان بدهکار`
                      : householdProfile.netRemaining < 0
                        ? `${formatCurrency(Math.abs(householdProfile.netRemaining))} تومان بستانکار`
                        : 'تسویه کامل'}
                  </b>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePrintHouseholdStatement}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800 transition-all shadow-xs press-scale"
              title="چاپ صورت‌حساب رسمی تجمیعی خانوار"
            >
              <Printer size={14} />
              <span>صورت‌حساب خانوار</span>
            </button>
          </div>

          {/* Quick Member Badges */}
          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-teal-100 dark:border-teal-900/40">
            {householdProfile.members.map((m) => {
              const isCurrent = m.patient.id === patientId
              return (
                <div
                  key={m.patient.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs ${
                    isCurrent
                      ? 'bg-teal-600 text-white font-bold'
                      : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span>
                    {m.patient.first_name} {m.patient.last_name}
                  </span>
                  <span className={`text-3xs ${isCurrent ? 'text-teal-100' : 'text-slate-400'}`}>
                    ({m.relationshipLabel})
                  </span>
                  <span
                    className={`font-mono text-2xs ${
                      isCurrent
                        ? 'text-white'
                        : m.balance.balance > 0
                          ? 'text-error-600 dark:text-error-400 font-bold'
                          : 'text-emerald-600 dark:text-emerald-400 font-bold'
                    }`}
                  >
                    {m.balance.balance > 0 ? `${formatCurrency(m.balance.balance)} بدهکار` : 'تسویه'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Balance / Debt Bar ──────────────────────────────────── */}
      <div id="section-settlement">
        <PatientDebtBar patientId={patientId} balance={balance} />
      </div>

      {/* ── Quick Action Buttons (Single-Row Scrollable Rail) ─── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar touch-pan-x [overscroll-behavior-x:contain]">
        {onAddPayment && (
          <button
            onClick={() => {
              chimes.playPop()
              h.tap()
              onAddPayment()
            }}
            className="shrink-0 min-h-[44px] flex justify-center items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-200 active:bg-emerald-300 text-xs font-bold whitespace-nowrap transition-all shadow-2xs cursor-pointer touch-manipulation"
          >
            <Plus size={15} />
            <span>ثبت پرداخت</span>
          </button>
        )}
        {onAddCheque && (
          <button
            onClick={() => {
              chimes.playPop()
              h.tap()
              onAddCheque()
            }}
            style={conceptStyle('plans')}
            className="shrink-0 min-h-[44px] flex justify-center items-center gap-1.5 px-3.5 py-2 rounded-full text-amber-800 text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation"
          >
            <patientConcepts.plans.icon size={15} />
            <span>ثبت چک</span>
          </button>
        )}
        {onAddPlan && (
          <button
            onClick={() => {
              chimes.playPop()
              h.tap()
              onAddPlan()
            }}
            style={conceptStyle('plans')}
            className="shrink-0 min-h-[44px] flex justify-center items-center gap-1.5 px-3.5 py-2 rounded-full text-amber-800 text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation"
          >
            <patientConcepts.plans.icon size={15} />
            <span>ایجاد طرح اقساط</span>
          </button>
        )}
      </div>

      {/* ── Chip Navigation ─────────────────────────────────────── */}
      <div
        className="flex items-center gap-2 overflow-x-auto py-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar scroll-smooth"
        role="group"
        aria-label="فیلتر تراکنش‌های مالی"
      >
        <FilterChip
          id="chip-fin-all"
          label="همه تراکنش‌ها"
          active={activeChip === 'all'}
          onClick={() => setActiveChip('all')}
          count={mine.length + myCheques.length + myPlans.length + treatments.length}
        />
        <FilterChip
          id="chip-fin-payments"
          label="پرداخت‌ها"
          active={activeChip === 'payments'}
          onClick={() => setActiveChip('payments')}
          count={mine.length}
          color="emerald"
        />
        <FilterChip
          id="chip-fin-cheques"
          label="چک‌ها"
          active={activeChip === 'cheques'}
          onClick={() => setActiveChip('cheques')}
          count={myCheques.length}
          color="amber"
        />
        <FilterChip
          id="chip-fin-installments"
          label="اقساط"
          active={activeChip === 'installments'}
          onClick={() => setActiveChip('installments')}
          count={myPlans.length}
          color="indigo"
        />
        <FilterChip
          id="chip-fin-treatments"
          label="درمان‌ها"
          active={activeChip === 'treatments'}
          onClick={() => setActiveChip('treatments')}
          count={treatments.length}
          color="teal"
        />
      </div>

      <div className="space-y-4">
        {activeChip === 'installments' && myPlans.length === 0 && (
          <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
            طرح اقساطی برای این بیمار ثبت نشده است.
          </div>
        )}
        {activeChip === 'cheques' && myCheques.length === 0 && (
          <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
            چکی برای این بیمار ثبت نشده است.
          </div>
        )}
        {/* ── طرح‌های اقساط بیمار (Installment Plans) ────────────────── */}
        {(activeChip === 'all' || activeChip === 'installments') && myPlans.length > 0 && (
          <section id="section-payment-plans" className="space-y-2.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <patientConcepts.plans.icon size={18} className="text-amber-700" />
              <span>طرح‌های اقساط فعال ({toPersianDigits(myPlans.length)})</span>
            </h4>

            {myPlans.map((plan) => {
              const planInsts = myInstallments.filter((i) => i.payment_plan_id === plan.id)
              const paidCount = planInsts.filter((i) => i.status === 'paid').length
              const totalCount = planInsts.length || plan.installment_count
              const percentPaid = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0
              const isAllPaid = paidCount === totalCount && totalCount > 0

              return (
                <div key={plan.id} style={conceptStyle('plans')} className="patient-tile p-4 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          مبلغ کل: {formatCurrency(plan.total_amount)} ت
                        </span>
                        <span
                          className={`text-3xs px-2 py-0.5 rounded-full font-bold ${
                            isAllPaid
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}
                        >
                          {isAllPaid ? 'تسویه کامل' : 'در حال پرداخت'}
                        </span>
                      </div>
                      <p className="text-3xs text-slate-500 mt-0.5">
                        شروع: {toJalaliStringPretty(plan.start_date)} · {toPersianDigits(totalCount)} قسط
                      </p>
                    </div>

                    <div className="text-left">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        {toPersianDigits(paidCount)} از {toPersianDigits(totalCount)} قسط
                      </span>
                      <p className="text-3xs text-slate-400">({toPersianDigits(percentPaid)}٪ پرداخت شده)</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-amber-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percentPaid}%` }}
                    />
                  </div>

                  {/* Installments Table / List */}
                  <div className="space-y-1.5 pt-1">
                    {planInsts.map((inst) => {
                      const isPaid = inst.status === 'paid'
                      const isOverdue = !isPaid && inst.due_date < todayStr
                      const isDueToday = !isPaid && inst.due_date === todayStr

                      return (
                        <div
                          key={inst.id}
                          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                            isPaid
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 text-slate-600 dark:text-slate-300'
                              : isOverdue
                                ? 'bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200 border border-red-200 dark:border-red-900/40'
                                : isDueToday
                                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-900/40'
                                  : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-2xs shrink-0">
                              قسط {toPersianDigits(inst.installment_number)}:
                            </span>
                            <span className="font-bold">{formatCurrency(inst.amount)} ت</span>
                            <span className="text-3xs text-slate-400 shrink-0">
                              (سررسید: {toJalaliStringPretty(inst.due_date)})
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isPaid ? (
                              <span className="flex items-center gap-1 text-3xs font-bold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={12} />
                                پرداخت شده
                              </span>
                            ) : (
                              <>
                                <span
                                  className={`text-3xs px-2 py-0.5 rounded-full font-bold ${
                                    isOverdue
                                      ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                                      : isDueToday
                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {isOverdue ? 'معوق' : isDueToday ? 'سررسید امروز' : 'در انتظار'}
                                </span>

                                {onPayInstallment && (
                                  <button
                                    onClick={() => {
                                      chimes.playSuccess()
                                      h.tap()
                                      onPayInstallment(inst, plan)
                                    }}
                                    aria-label={`ثبت پرداخت قسط ${formatCurrency(inst.amount)} تومانی با سررسید ${toJalaliStringPretty(inst.due_date)}`}
                                    className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 active:scale-95 text-white transition-all-smooth shadow-sm press-scale cursor-pointer flex items-center gap-1.5 touch-manipulation"
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>ثبت پرداخت</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </section>
        )}

        {/* ── چک‌ها (Cheques) ─────────────────────────────────────── */}
        {(activeChip === 'all' || activeChip === 'cheques') && myCheques.length > 0 && (
          <section id="section-cheques" className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <patientConcepts.plans.icon size={18} className="text-amber-700" />
              <span>چک‌های بیمار ({toPersianDigits(myCheques.length)})</span>
            </h4>

            <div className="space-y-1.5">
              {myCheques.map((c) => {
                const isBounced = c.status === 'bounced'
                const isCleared = c.status === 'cleared'
                const isTransferred = c.status === 'transferred'
                const isGuaranteeReturned = c.purpose === 'guarantee' && c.guarantee_status === 'returned'
                const isOverdue =
                  !isCleared && !isBounced && !isTransferred && !isGuaranteeReturned && c.due_date < todayStr
                const isDueToday =
                  !isCleared && !isBounced && !isTransferred && !isGuaranteeReturned && c.due_date === todayStr

                return (
                  <div
                    key={c.id}
                    style={conceptStyle('plans')}
                    className={`patient-tile flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4 rounded-2xl ${
                      isBounced
                        ? 'bg-red-50/50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
                        : isCleared
                          ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/60 dark:border-slate-700/60'
                          : isTransferred
                            ? 'bg-sky-50/50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/50'
                            : isGuaranteeReturned
                              ? 'bg-teal-50/50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900/50'
                              : isOverdue
                                ? 'bg-amber-50/40 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {formatCurrency(c.amount)} ت
                        </p>
                        {c.purpose === 'guarantee' && (
                          <span className="text-3xs px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 font-medium">
                            ضمانت
                          </span>
                        )}
                        <span
                          className={`text-3xs px-2 py-0.5 rounded-full font-bold ${
                            isBounced
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300'
                              : isCleared
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                : isTransferred
                                  ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300'
                                  : isGuaranteeReturned
                                    ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300'
                                    : isOverdue
                                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                                      : 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300'
                          }`}
                        >
                          {isBounced
                            ? 'برگشتی'
                            : isCleared
                              ? 'وصول شد'
                              : isTransferred
                                ? `خرج شده (واگذار به ${c.transferred_to_name || 'غیر'})`
                                : isGuaranteeReturned
                                  ? 'مسترد شده به بیمار'
                                  : isOverdue
                                    ? 'سررسید گذشته'
                                    : isDueToday
                                      ? 'سررسید امروز'
                                      : c.purpose === 'guarantee'
                                        ? 'ضمانت فعال'
                                        : 'در انتظار وصول'}
                        </span>
                      </div>

                      <p className="text-3xs text-slate-500 dark:text-slate-400 mt-1">
                        {c.bank_name ? `${c.bank_name} · ` : ''}
                        {c.cheque_number ? `شماره ${c.cheque_number} · ` : ''}
                        سررسید: {toJalaliStringPretty(c.due_date)}
                        {c.purpose === 'guarantee' && !c.payment_plan_id && ' · بدون طرح قسطی'}
                      </p>

                      {isTransferred && (
                        <p className="text-3xs text-sky-700 dark:text-sky-300 mt-1 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-lg border border-sky-100 dark:border-sky-900/40">
                          واگذار شده به {c.transferred_to_name}
                          {c.transferred_date ? ` در تاریخ ${toJalaliStringPretty(c.transferred_date)}` : ''}
                          {c.transferred_notes ? ` (${c.transferred_notes})` : ''}
                        </p>
                      )}

                      {isGuaranteeReturned && (
                        <p className="text-3xs text-teal-700 dark:text-teal-300 mt-1 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded-lg border border-teal-100 dark:border-teal-900/40">
                          تحویل داده شده به بیمار
                          {c.guarantee_returned_at ? ` در تاریخ ${toJalaliStringPretty(c.guarantee_returned_at)}` : ''}
                          {c.guarantee_return_notes ? ` (${c.guarantee_return_notes})` : ''}
                        </p>
                      )}
                    </div>

                    {/* Actions on Cheque */}
                    {!isCleared && (
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto flex-wrap">
                        {onClearCheque && (
                          <button
                            onClick={() => {
                              chimes.playSuccess()
                              h.confirm()
                              onClearCheque(c)
                            }}
                            aria-label={`ثبت وصول چک ${formatCurrency(c.amount)} تومانی با سررسید ${toJalaliStringPretty(c.due_date)}`}
                            className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all-smooth shadow-sm press-scale cursor-pointer flex items-center gap-1.5 touch-manipulation"
                          >
                            <CheckCircle2 size={13} />
                            <span>ثبت وصول</span>
                          </button>
                        )}

                        {c.status === 'pending' && c.purpose !== 'guarantee' && onTransferCheque && (
                          <button
                            onClick={() => {
                              h.tap()
                              onTransferCheque(c)
                            }}
                            aria-label={`خرج کردن و واگذاری چک ${formatCurrency(c.amount)} تومانی به غیر`}
                            className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-100 hover:bg-sky-200 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 transition-all-smooth press-scale cursor-pointer flex items-center gap-1.5 border border-sky-200 dark:border-sky-800 touch-manipulation"
                          >
                            <ArrowRightLeft size={13} />
                            <span>خرج چک</span>
                          </button>
                        )}

                        {c.purpose === 'guarantee' && c.guarantee_status !== 'returned' && onReturnGuarantee && (
                          <button
                            onClick={() => {
                              h.tap()
                              onReturnGuarantee(c)
                            }}
                            aria-label={`استرداد لاشه چک ضمانت ${formatCurrency(c.amount)} تومانی به بیمار`}
                            className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-100 hover:bg-teal-200 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 transition-all-smooth press-scale cursor-pointer flex items-center gap-1.5 border border-teal-200 dark:border-teal-800 touch-manipulation"
                          >
                            <Undo2 size={13} />
                            <span>عودت به بیمار</span>
                          </button>
                        )}

                        {!isBounced && onBounceCheque && (
                          <button
                            onClick={() => {
                              chimes.playAlarm()
                              h.error()
                              onBounceCheque(c)
                            }}
                            aria-label={`ثبت برگشت چک ${formatCurrency(c.amount)} تومانی با سررسید ${toJalaliStringPretty(c.due_date)}`}
                            className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/40 dark:text-red-300 transition-all-smooth press-scale cursor-pointer flex items-center gap-1 border border-red-200 dark:border-red-800 touch-manipulation"
                          >
                            <AlertTriangle size={13} />
                            <span>برگشت</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* ── تاریخچه‌ی پرداخت (Payments History) ──────────────────── */}
        {(activeChip === 'all' || activeChip === 'payments') && (
          <section id="section-payments-ledger" className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <CreditCard size={14} className="text-emerald-500" />
              <span>تاریخچه‌ی پرداخت‌ها ({toPersianDigits(mine.length)})</span>
            </h4>

            {mine.length === 0 ? (
              <p className="text-xs text-slate-500 px-3 py-4 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                هنوز پرداختی ثبت نشده
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-0.5">
                {mine.map((p) => {
                  const a = resolveAttribution(p as never, treatments as never, doctors as never, implantCases as never)
                  const linkedTreat = p.treatment_id ? treatments.find((t) => t.id === p.treatment_id) : undefined
                  return (
                    <div key={p.id} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700/70">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <PriceDisplay
                            amount={p.amount}
                            unit="ت"
                            tone={isPaymentVoided(p) ? 'neutral' : p.status === 'completed' ? 'success' : 'warning'}
                            size="sm"
                          />
                          <span
                            className={`text-3xs px-2 py-0.5 rounded-full shrink-0 font-bold ${
                              isPaymentVoided(p)
                                ? 'bg-slate-200 text-slate-500'
                                : p.status === 'completed'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {isPaymentVoided(p)
                              ? p.status === 'failed'
                                ? 'ناموفق'
                                : 'لغو شده'
                              : p.status === 'completed'
                                ? 'تکمیل شده'
                                : 'در انتظار'}
                          </span>
                        </div>
                        {canEditPayments && onEditPayment && (
                          <button
                            type="button"
                            onClick={() => {
                              h.tap()
                              onEditPayment(p)
                            }}
                            title="ویرایش مبلغ، پزشک یا دندان پرداخت"
                            aria-label="ویرایش پرداخت"
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-700/60 flex items-center justify-center hover:bg-indigo-50 transition-colors cursor-pointer shrink-0 touch-manipulation"
                          >
                            <Edit2 size={15} />
                          </button>
                        )}
                      </div>
                      <p className="text-3xs text-slate-500 mt-0.5">
                        {toJalaliStringPretty(p.payment_date)}
                        {p.payment_method &&
                          ` · ${
                            (
                              {
                                cash: 'نقدی',
                                card: 'کارتخوان',
                                pos: 'کارتخوان',
                                transfer: 'کارت‌به‌کارت',
                                card_to_card: 'کارت‌به‌کارت',
                                cheque: 'چک',
                                cheque_endorsement: 'واگذاری چک',
                                insurance: 'بیمه',
                                installment: 'قسطی',
                              } as Record<string, string>
                            )[p.payment_method] || p.payment_method
                          }`}
                        {p.pos_rrn ? ` · RRN ${toPersianDigits(p.pos_rrn)}` : ''}
                        {p.reference ? ` · مرجع ${p.reference}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-3xs font-bold">
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/50">
                          پزشک: {a.doctorName ? formatDoctorTitle(a.doctorName) : 'ثبت‌نشده'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/50 inline-flex items-center gap-1">
                          {a.toothNumber ? (
                            <PalmerToothBadge value={a.toothNumber} prefix="دندان" />
                          ) : (
                            'دندان: عمومی'
                          )}
                        </span>
                        {a.procedureName ? (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300">
                            بابت: {a.procedureName}
                          </span>
                        ) : (
                          !p.treatment_id && !p.implant_case_id && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                              بیعانه / پیش‌پرداخت (بدون کار ثبت‌شده)
                            </span>
                          )
                        )}
                        {linkedTreat?.total_price != null && (
                          <span className="text-slate-500 dark:text-slate-400">
                            (تعرفه کار: {formatCurrency(linkedTreat.total_price)} ت)
                          </span>
                        )}
                      </div>
                      {stripToothTagFromNotes(p.notes) && (
                        <p className="text-3xs text-slate-500 dark:text-slate-400 mt-1">
                          {stripToothTagFromNotes(p.notes)}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* ── تاریخچه‌ی درمان‌ها (Treatments History) ──────────────────── */}
        {(activeChip === 'all' || activeChip === 'treatments') && (
          <section className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <ShieldAlert size={14} className="text-blue-500" />
              <span>
                تاریخچه‌ی درمان‌ها ({toPersianDigits(treatments.filter((t) => t.patient_id === patientId).length)})
              </span>
            </h4>

            {treatments.filter((t) => t.patient_id === patientId).length === 0 ? (
              <p className="text-xs text-slate-500 px-3 py-4 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                درمانی ثبت نشده
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5">
                {treatments
                  .filter((t) => t.patient_id === patientId)
                  .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
                  .map((t) => {
                    const tooth = t.tooth_number ? ` — ${toothLabelWithWord(t.tooth_number)}` : ''
                    const total = t.total_price || 0
                    const insShare = t.insurance_share || 0
                    const patShare = t.patient_share ?? total
                    const doc = t.doctor_id ? doctors.find((d) => d.id === t.doctor_id) : undefined
                    const docName = doc ? formatDoctorTitle(doc.name) : null
                    const workDate = String(t.completed_at || t.created_at || '').slice(0, 10)
                    const paidForWork = payments
                      .filter((p) => isPaymentCounted(p) && p.treatment_id === t.id)
                      .reduce((s, p) => s + (Number(p.amount) || 0), 0)
                    const remForWork = Math.max(0, patShare - paidForWork)

                    return (
                      <div
                        key={t.id}
                        className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            {t.procedure_name || 'رویه'}
                            {tooth}
                          </p>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 shrink-0">
                            {formatCurrency(total)} ت
                          </span>
                        </div>

                        {insShare > 0 ? (
                          <div className="flex items-center justify-between text-2xs bg-blue-50 dark:bg-blue-900/20 px-2 py-1.5 rounded-lg border border-blue-100 dark:border-blue-900/50">
                            <span className="text-blue-700 dark:text-blue-300">
                              سهم بیمه: {formatCurrency(insShare)} ت
                            </span>
                            <span className="text-slate-700 dark:text-slate-300 font-bold">
                              سهم بیمار: {formatCurrency(patShare)} ت
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-3xs">
                            <span className="text-slate-500">
                              {t.discount && t.discount > 0 ? `تخفیف: ${formatCurrency(t.discount)} ت` : 'سهم بیمار (آزاد)'}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 font-bold">
                              {formatCurrency(patShare)} ت
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 flex-wrap text-3xs text-slate-500">
                          <span>
                            {toJalaliStringPretty(workDate)}
                            {docName ? ` · ${docName}` : ''}
                          </span>
                          <span className="font-bold tabular-nums">
                            پرداختی: {formatCurrency(paidForWork)} ت
                            {remForWork > 0 ? ` · مانده: ${formatCurrency(remForWork)} ت` : ''}
                          </span>
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* ── Warnings & Notes ──────────────────────────────────── */}
      {mine.some((p) => p.status === 'pending') && (
        <p className="flex items-start gap-1.5 text-2xs text-amber-800 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50">
          <Clock size={14} className="shrink-0 mt-0.5" />
          <span>پرداخت «در انتظار» هنوز تکمیل نشده و در مانده‌حساب بیمار اثر دارد.</span>
        </p>
      )}

      {chq.guaranteeWithoutPlan > 0 && (
        <p className="flex items-start gap-1.5 text-2xs text-slate-700 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
          <ShieldAlert size={14} className="shrink-0 mt-0.5 text-amber-500" />
          <span>
            {toPersianDigits(chq.guaranteeWithoutPlan)} چک ضمانت بدون طرح قسطی ثبت شده است — تا اقساط تعریف نشود،
            برنامه‌ی وصولی ندارد.
          </span>
        </p>
      )}
    </div>
  )
}

export default PatientFinanceOverview
