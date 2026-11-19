import { isPaymentCounted } from './finance'
import { formatDoctorTitle } from './doctorName'

import { toothLabel } from './toothLabel'

export interface TreatmentRef {
  id: string
  procedure_name: string | null
  tooth_number: string | null
  doctor_id: string | null
  total_price: number | null
  patient_share?: number | null
  status: string
}

export interface DoctorRef {
  id: string
  name: string | null
}

export interface PaymentRef {
  treatment_id?: string | null
  doctor_id?: string | null
}

export interface PaymentAttribution {
  /** «بیلدآپ» یا null اگر به درمانی وصل نباشد. */
  procedureName: string | null
  /** شماره‌ی دندان، اگر درمان دندان مشخصی داشته باشد. */
  toothNumber: string | null
  /** نام پزشک — از درمان، وگرنه از خود پرداخت. */
  doctorName: string | null
  /** یک خط آماده برای نمایش در فهرست و رسید. */
  label: string
}

/**
 * Treatments a payment may be attributed to.
 *
 * Cancelled treatments are excluded because attributing money to work
 * that was called off is how a refund gets quietly booked as revenue.
 * An already-linked treatment stays in the list so editing a payment
 * doesn't silently drop its own link.
 */
export function attributableTreatments(
  treatments: TreatmentRef[],
  patientTreatmentIds: string[],
  currentTreatmentId?: string | null
): TreatmentRef[] {
  const allowed = new Set(patientTreatmentIds)
  return treatments.filter((t) => allowed.has(t.id) && (t.status !== 'cancelled' || t.id === currentTreatmentId))
}

/** «بیلدآپ — دندان ۳۸ — دکتر مینا مازندارنی» */
export function resolveAttribution(
  payment: PaymentRef,
  treatments: TreatmentRef[],
  doctors: DoctorRef[]
): PaymentAttribution {
  const treatment = payment.treatment_id ? treatments.find((t) => t.id === payment.treatment_id) : undefined

  // The treatment's doctor wins when there is one: it is the record of who
  // actually did the work, while payment.doctor_id is only a fallback for
  // money that belongs to no single treatment.
  const doctorId = treatment?.doctor_id || payment.doctor_id || null
  const doctorName = doctorId ? (doctors.find((d) => d.id === doctorId)?.name ?? null) : null

  const procedureName = treatment?.procedure_name || null
  const toothNumber = treatment?.tooth_number || null

  const parts: string[] = []
  if (procedureName) parts.push(procedureName)
  // Persian digits, like every other number the app shows. A tooth
  // number rendered in Latin next to Persian prices is the kind of small
  // inconsistency that makes a clinic record look machine-generated.
  if (toothNumber) parts.push(`دندان ${toothLabel(toothNumber)}`)
  if (doctorName) parts.push(formatDoctorTitle(doctorName))

  return {
    procedureName,
    toothNumber,
    doctorName,
    label: parts.length ? parts.join(' — ') : 'بابت مشخص نشده',
  }
}

/**
 * How much of a treatment's price is still unpaid.
 *
 * MOD-MONEY-002 | This used to filter `p.status !== 'cancelled'` while
 * calcPatientBalance (finance.ts) filtered `p.status === 'completed'`, and
 * Billing.tsx reversed payments with `'failed'` rather than `'cancelled'`. A
 * reversed payment was therefore excluded from the patient's balance (correct)
 * but counted here, so the treatment showed as paid while the patient still
 * showed as owing it — two numbers for one patient on one screen.
 *
 * Both sides now call the same `isPaymentCounted()` predicate from finance.ts,
 * so they cannot drift apart again. Only a `completed` payment counts; a void
 * ('cancelled' or 'failed') and a not-yet-settled 'pending' one do not.
 */
export function treatmentRemaining(
  treatment: TreatmentRef,
  payments: { treatment_id?: string | null; amount: number | null; status: string }[]
): number {
  const paid = payments
    .filter((p) => p.treatment_id === treatment.id && isPaymentCounted(p))
    .reduce((sum, p) => sum + (p.amount || 0), 0)
  return (treatment.patient_share ?? (treatment.total_price || 0)) - paid
}
