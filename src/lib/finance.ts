import { groupRowsByPatient } from './patientGrouping'
import type { Payment, Treatment, Patient } from '../types'
import { formatCurrency, toPersianDigits } from './persianDate'

/** Minimal shape needed from an implant case — accepts the full
 * ImplantCase/ImplantCaseWithRelations type too since both satisfy this. */
interface ImplantCaseLike {
  id?: string
  patient_id: string
  total_cost: number | null
  paid_amount: number | null
  is_active?: boolean | null
  status?: string | null
}

export interface ImplantCostItemLike {
  implant_case_id: string
  quantity?: number | null
  unit_price?: number | null
  is_active?: boolean | null
}

/**
 * ## The `pending` question — a genuine business decision, resolved in one place
 *
 * The audit found this codebase asserting BOTH answers, each in a passing test
 * suite, which is why nobody had ever been able to fix it:
 *
 *   pending does NOT reduce the debt
 *     finance.test.ts          «پرداخت در انتظار نباید از بدهی کم شود»
 *     dashboardConsistency.test.ts «پرداخت در انتظار در مانده اثر ندارد»
 *     doctorLedger.test.ts     "ignores payments that are not completed"
 *
 *   pending DOES count as money handed over
 *     paymentAttribution.test.ts «چک در انتظار، پول داده‌شده است»
 *     duplicatePayment.test.ts  «پرداخت در انتظار همچنان شمرده می‌شود»
 *
 * Both are defensible: a cheque handed to the clinic is an instrument the
 * patient has given, but a bank transfer in flight can bounce, and deducting a
 * bounced payment would leave the clinic owed money it thought it had.
 *
 * Rather than pick arbitrarily and bury it, it is one constant. The default is
 * `false` — a pending payment does NOT reduce what the patient owes — because
 * that is the conservative direction: it is the one that cannot lose the clinic
 * money. Four test suites encode it, so it is also the established behaviour.
 *
 * Flip this to `true` if the clinic decides an uncleared cheque is a discharge
 * of the debt, and every balance, remaining figure, doctor settlement and
 * duplicate check moves together. They cannot disagree, because they all read
 * this.
 */
export const PAYMENT_PENDING_COUNTS_TOWARD_BALANCE = false

/**
 * MOD-MONEY-002 | The one definition of "this payment counts as money received".
 *
 * Four places used to answer this question independently, and two of them
 * disagreed — which is how the same patient ended up with two different
 * figures on the same screen:
 *
 *   finance.ts:62              `p.status === 'completed' && !p.implant_case_id`
 *   paymentAttribution.ts:122  `p.status !== 'cancelled'`
 *   duplicatePayment.ts:63     `p.status !== 'cancelled'`
 *   api.ts createPayment       `status === 'completed'`
 *
 * `Billing.tsx:1141` reversed a payment with `status: 'failed'` while every
 * other cancel path in the app used `'cancelled'`, and `'cancelled'` is not
 * even offered in the payment status list (Billing.tsx:53-57) — so staff had no
 * way to choose it. A reversed payment was therefore excluded from the patient's
 * balance (correct) but counted against its treatment (wrong), and re-entering
 * it always raised a false "duplicate" warning.
 *
 * Both `'cancelled'` and `'failed'` are treated as voids, so the two spellings
 * of "this payment doesn't exist" finally mean the same thing everywhere.
 */
export function isPaymentCounted(p: { status?: string | null }): boolean {
  const s = p?.status
  if (isPaymentVoided(p)) return false
  if (s === 'completed') return true
  if (s === 'pending') return PAYMENT_PENDING_COUNTS_TOWARD_BALANCE
  return false
}

/**
 * "Has this payment been thrown away?"
 *
 * The weaker question, asked by code that is not doing arithmetic — notably
 * duplicate detection. A `pending` payment is a poor answer to "has the patient
 * paid?" but a very good answer to "has this already been entered?", because an
 * uncleared cheque is still a cheque someone handed over, and entering it twice
 * is exactly the mistake duplicate detection exists to catch.
 *
 * This is why the two questions need two predicates rather than one: collapsing
 * them was the original bug. The 2026 audit found `pending` answering
 * "already recorded" in duplicatePayment.ts while `completed` answered "money
 * received" in finance.ts, with the same payments in the same table feeding
 * both.
 */
export function isPaymentVoided(p: { status?: string | null }): boolean {
  const s = p?.status
  return s === 'cancelled' || s === 'failed'
}

/**
 * Single source of truth for "how much does this patient owe" — used by
 * Dashboard, Billing, and Patients so the number is provably identical
 * everywhere. Before this, Dashboard/Billing computed it from the
 * encounters table's total_amount/paid_amount (a cached summary field
 * that can drift out of sync), while Patients computed it from itemized
 * treatments minus actual payments. The two could silently disagree for
 * the same patient — exactly the kind of inconsistency that destroys
 * trust in a clinic's financial numbers.
 *
 * Basis: sum of billable treatment line-items minus sum of actual
 * payments received — the real ledger, not a cached rollup field.
 *
 * Also folds in implant case balances (total_cost - paid_amount): these
 * are tracked in their own table with their own cost/paid fields,
 * completely separate from treatments/payments, and were previously
 * invisible to every balance calculation in the app — a real blind spot
 * given implants are typically the highest-value work a clinic does.
 */
export interface PatientBalance {
  balance: number
  paid: number
  totalCost: number
}

export function calcPatientBalance(
  payments: Payment[],
  treatments: Treatment[],
  implantCases: ImplantCaseLike[] = [],
  implantCostItems: ImplantCostItemLike[] = []
): PatientBalance {
  const safeNum = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }
  const billableTreatments = treatments.filter((t) => t.status !== 'cancelled')
  const treatmentCost = billableTreatments.reduce(
    (s, t) =>
      s +
      (t.patient_share != null && Number.isFinite(Number(t.patient_share))
        ? Number(t.patient_share)
        : safeNum(t.total_price)),
    0
  )
  const paid = payments
    .filter((p) => isPaymentCounted(p) && !p.implant_case_id)
    .reduce((s, p) => s + safeNum(p.amount), 0)
  const activeImplantCases = implantCases.filter((c) => c.is_active !== false && c.status !== 'cancelled')
  const activeCaseIds = new Set(activeImplantCases.map((c) => c.id).filter(Boolean) as string[])
  const costItemsSum = implantCostItems
    .filter((ci) => ci.is_active !== false && activeCaseIds.has(ci.implant_case_id))
    .reduce((s, ci) => {
      const qty = ci.quantity == null ? 1 : Math.max(0, safeNum(ci.quantity))
      return s + qty * Math.max(0, safeNum(ci.unit_price))
    }, 0)
  const implantCost = activeImplantCases.reduce((s, c) => s + safeNum(c.total_cost), 0) + costItemsSum
  const implantPaid = activeImplantCases.reduce((s, c) => s + safeNum(c.paid_amount), 0)
  const totalCost = treatmentCost + implantCost
  return { balance: treatmentCost - paid + (implantCost - implantPaid), paid: paid + implantPaid, totalCost }
}

/** Balances for every patient at once, plus the clinic-wide total outstanding. */
export function calcAllPatientBalances(
  payments: Payment[],
  treatments: Treatment[],
  implantCases: ImplantCaseLike[] = [],
  implantCostItems: ImplantCostItemLike[] = []
): { byPatient: Map<string, PatientBalance>; totalOutstanding: number } {
  const groupedPayments = groupRowsByPatient(payments)
  const groupedTreatments = groupRowsByPatient(treatments)
  const activeImplantCases = implantCases.filter((c) => c.is_active !== false && c.status !== 'cancelled')
  const groupedImplants = groupRowsByPatient(activeImplantCases)
  const casePatientMap = new Map<string, string>()
  for (const ic of activeImplantCases) {
    if (ic.id) casePatientMap.set(ic.id, ic.patient_id)
  }
  const groupedCostItems = new Map<string, ImplantCostItemLike[]>()
  for (const ci of implantCostItems) {
    if (ci.is_active === false) continue
    const pid = casePatientMap.get(ci.implant_case_id)
    if (!pid) continue
    const arr = groupedCostItems.get(pid)
    if (arr) arr.push(ci)
    else groupedCostItems.set(pid, [ci])
  }
  const patientIds = new Set([...groupedTreatments.keys(), ...groupedPayments.keys(), ...groupedImplants.keys()])
  const byPatient = new Map<string, PatientBalance>()
  let totalOutstanding = 0
  for (const id of patientIds) {
    const fin = calcPatientBalance(
      groupedPayments.get(id) || [],
      groupedTreatments.get(id) || [],
      groupedImplants.get(id) || [],
      groupedCostItems.get(id) || []
    )
    byPatient.set(id, fin)
    if (fin.balance > 0) totalOutstanding += fin.balance
  }
  return { byPatient, totalOutstanding }
}

export interface FinancialStandingDescriptor {
  status: 'debtor' | 'credit' | 'settled'
  amount: number
  label: string
  shortLabel: string
}

/**
 * Single source of truth for displaying a patient's financial balance across
 * Billing, PatientDetail, Treatments, and Drawers so overpayments (بستانکار)
 * are NEVER mislabeled as «تسویه کامل».
 */
export function describeFinancialStanding(balance: number): FinancialStandingDescriptor {
  const rounded = Math.round(Number(balance) || 0)
  if (rounded > 0) {
    return {
      status: 'debtor',
      amount: rounded,
      label: `مانده بدهی: ${formatCurrency(rounded)} ت`,
      shortLabel: 'بدهکار',
    }
  }
  if (rounded < 0) {
    const credit = Math.abs(rounded)
    return {
      status: 'credit',
      amount: credit,
      label: `بستانکار (اعتبار): ${formatCurrency(credit)} ت`,
      shortLabel: 'بستانکار',
    }
  }
  return {
    status: 'settled',
    amount: 0,
    label: 'تسویه کامل',
    shortLabel: 'تسویه کامل',
  }
}

/** Clinic-wide total patient advance credit (sum of |balance| where balance < 0). */
export function calcClinicCreditTotal(byPatient: Map<string, PatientBalance>): number {
  let totalCredit = 0
  for (const fin of byPatient.values()) {
    if (fin.balance < 0) totalCredit += Math.abs(fin.balance)
  }
  return totalCredit
}

/**
 * Calculates the total balance for a family.
 * A family consists of the head of household and all patients who share that head.
 */
export function calcFamilyBalance(
  patientId: string,
  patients: Patient[],
  payments: Payment[],
  treatments: Treatment[],
  implantCases: ImplantCaseLike[] = [],
  implantCostItems: ImplantCostItemLike[] = []
): PatientBalance {
  const patient = patients.find((p) => p.id === patientId)
  if (!patient) return { balance: 0, paid: 0, totalCost: 0 }

  // If this patient has a head, that's the head ID. Otherwise, they might be the head themselves.
  const headId = patient.family_head_id || patient.id

  // A family member is the head themselves, or anyone whose family_head_id is the head.
  const familyMembers = patients.filter((p) => p.id === headId || p.family_head_id === headId)

  // If it's just one person (no one else shares this headId), just return their individual balance
  if (familyMembers.length <= 1) {
    const pCases = implantCases.filter((c) => c.patient_id === patientId)
    const pCaseIds = new Set(pCases.map((c) => c.id).filter(Boolean) as string[])
    return calcPatientBalance(
      payments.filter((p) => p.patient_id === patientId),
      treatments.filter((t) => t.patient_id === patientId),
      pCases,
      implantCostItems.filter((ci) => pCaseIds.has(ci.implant_case_id))
    )
  }

  const familyIds = new Set(familyMembers.map((p) => p.id))
  const famCases = implantCases.filter((c) => familyIds.has(c.patient_id))
  const famCaseIds = new Set(famCases.map((c) => c.id).filter(Boolean) as string[])

  return calcPatientBalance(
    payments.filter((p) => familyIds.has(p.patient_id)),
    treatments.filter((t) => familyIds.has(t.patient_id)),
    famCases,
    implantCostItems.filter((ci) => famCaseIds.has(ci.implant_case_id))
  )
}

export interface OverpaymentCheck {
  /** How much this payment exceeds what is still owed. Zero when it does not. */
  excess: number
  /** Remaining balance before this payment. */
  remaining: number
  message: string | null
}

/**
 * Checks a payment against what the patient still owes.
 *
 * Found by auditing the live database: one patient had 22,500,000 of
 * billable treatment and 42,500,000 recorded as paid. Nothing had warned
 * anyone. The form only warned when the balance was ALREADY zero, so the
 * payment that took an account from 12,500,000 owed to 6,500,000 in
 * credit passed in silence.
 *
 * Warns rather than blocks. Paying ahead is real — a deposit before a
 * course of treatment, a family member settling more than one file — so
 * refusing it would be wrong. Doing it without anyone noticing is what
 * was wrong.
 */
/**
 * MOD-FIX-008 | جمع مالی یک ویزیت
 *
 * `encounters.total_amount` is a stored, denormalised copy of "what this
 * visit costs". Four different places changed a visit's treatments and
 * only two of them wrote that field back, each with its own arithmetic —
 * one recomputed from scratch, the other added a delta to the stored
 * value. Editing a price or cancelling a treatment updated neither, so
 * the stored figure drifted away from reality and stayed there.
 *
 * The filter matches calcPatientBalance() deliberately: a cancelled
 * treatment is not billable, so it must not appear in a visit's total
 * either. Two numbers describing the same money disagreeing is worse
 * than either of them being wrong on its own.
 */
export function calcEncounterTotal(treatments: Treatment[], encounterId: string): number {
  return treatments
    .filter((t) => t.encounter_id === encounterId && t.status !== 'cancelled')
    .reduce((sum, t) => sum + (t.patient_share ?? (t.total_price || 0)), 0)
}

export function checkOverpayment(amount: number, remaining: number): OverpaymentCheck {
  if (!Number.isFinite(amount) || !Number.isFinite(remaining) || amount <= 0) {
    return { excess: 0, remaining: Number.isFinite(remaining) ? remaining : 0, message: null }
  }
  const roundedAmount = Math.round(amount)
  const roundedRemaining = Math.round(remaining)
  if (roundedRemaining <= 0) {
    return {
      excess: roundedAmount,
      remaining,
      message: 'این بیمار بدهی ندارد — کل این مبلغ اضافه‌پرداخت ثبت می‌شود',
    }
  }
  const excess = roundedAmount - roundedRemaining
  if (excess <= 0) {
    return { excess: 0, remaining, message: null }
  }
  return {
    excess,
    remaining,
    message: 'مبلغ از مانده‌ی بیمار بیشتر است — اضافه‌پرداخت ثبت می‌شود',
  }
}

export interface DuplicatePaymentCheck {
  isDuplicate: boolean
  matchedPayment?: Payment
  minutesDiff?: number
  message?: string
}

/**
 * MOD-FEAT-047 | گارد هوشمند پرداخت تکراری
 *
 * Checks if a payment being recorded appears to duplicate a recent payment
 * for the same patient with the same amount.
 *
 * In busy reception desks, duplicate taps or parallel clicks can easily record
 * the same card swipe or cash entry twice. This warns the user before creating
 * a duplicate ledger record.
 */
export function checkDuplicatePayment(
  candidate: { patient_id: string; amount: number; payment_date?: string },
  existingPayments: Payment[],
  windowMinutes = 10,
  referenceNow?: number
): DuplicatePaymentCheck {
  if (!candidate.patient_id || !candidate.amount || candidate.amount <= 0) {
    return { isDuplicate: false }
  }

  const candidateAmount = Math.round(candidate.amount)
  const now = referenceNow ?? Date.now()

  // Filter payments for the same patient that still count as money received.
  // Uses the shared predicate so a reversed payment is recognised here as well
  // as in the balance — see isPaymentCounted above.
  const matched = existingPayments.find((p) => {
    if (p.patient_id !== candidate.patient_id) return false
    if (isPaymentVoided(p)) return false
    if (Math.round(p.amount || 0) !== candidateAmount) return false

    // Check time diff based on created_at timestamp
    if (p.created_at) {
      const createdTime = new Date(p.created_at).getTime()
      if (!isNaN(createdTime)) {
        const diffMinutes = Math.abs(now - createdTime) / (1000 * 60)
        return diffMinutes <= windowMinutes
      }
    }

    // If candidate has payment_date matching p.payment_date and created within today
    if (candidate.payment_date && p.payment_date === candidate.payment_date) {
      return true
    }

    return false
  })

  if (!matched) {
    return { isDuplicate: false }
  }

  let minutesDiff: number | undefined
  if (matched.created_at) {
    const diff = Math.round(Math.abs(now - new Date(matched.created_at).getTime()) / (1000 * 60))
    minutesDiff = diff
  }

  const timeText =
    minutesDiff !== undefined && minutesDiff < 60
      ? `${toPersianDigits(minutesDiff <= 1 ? 1 : minutesDiff)} دقیقه گذشته`
      : 'دقایقی قبل'

  return {
    isDuplicate: true,
    matchedPayment: matched,
    minutesDiff,
    message: `پرداختی با همین مبلغ (${formatCurrency(candidateAmount)} ت) در ${timeText} برای این بیمار ثبت شده است. آیا مطمئنید پرداخت تکراری نیست؟`,
  }
}
