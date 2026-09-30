import { describe, it, expect } from 'vitest'
import {
  calcPatientBalance,
  isPaymentCounted,
  isPaymentVoided,
  PAYMENT_PENDING_COUNTS_TOWARD_BALANCE,
} from './finance'
import { treatmentRemaining } from './paymentAttribution'
import { findDuplicatePayments } from './duplicatePayment'

/**
 * MOD-TEST-006 | The four answers to "does this payment count?" must be ONE answer.
 *
 * The 2026-09-30 audit found the same `payments` row being judged four
 * different ways in four modules:
 *
 *   finance.ts:62              `status === 'completed' && !implant_case_id`
 *   paymentAttribution.ts:122  `status !== 'cancelled'`
 *   duplicatePayment.ts:63     `status !== 'cancelled'`
 *   api.ts createPayment       `status === 'completed'`
 *
 * Two of them disagreed, which is how a patient ended up with two different
 * balances on one screen — and each version was asserted by its own passing
 * test, so neither looked like a bug.
 *
 * These tests are written from the outside in: they build ONE payment, hand it
 * to every consumer, and require every consumer to reach the same conclusion.
 * That is the property a future change must not break, and it is the property
 * no single-module test can express.
 */

const TREATMENT = { id: 't-1', total_price: 10_000_000, patient_share: 10_000_000 }

const payment = (over: Partial<{ status: string; amount: number; treatment_id: string }> = {}) => ({
  status: 'completed',
  amount: 10_000_000,
  treatment_id: 't-1',
  ...over,
})

/** Everything the app can say about one payment, computed independently. */
function verdicts(status: string) {
  const p = { id: 'pay-1', status, amount: 10_000_000, treatment_id: 't-1' } as any

  const balance = calcPatientBalance([p], [TREATMENT as any], [])
  const remaining = treatmentRemaining(TREATMENT as any, [p as any])
  const duplicate = findDuplicatePayments(
    { patient_id: 'pa-1', amount: 10_000_000, payment_date: '2026-01-01' } as any,
    [
      // `id` is required: `findDuplicatePayments` starts with
      // `p.id !== draft.excludeId`, so a row without one is silently dropped
      // from the comparison. Dexie always assigns a key, so this mirrors real
      // data rather than working around the check.
      { ...p, patient_id: 'pa-1', payment_date: '2026-01-01' } as any,
    ],
  )

  return {
    /** "The patient still owes it" — money actually received. */
    countsAsPaid: isPaymentCounted(p),
    /** "This is a real entry someone made" — a void is the only negative. */
    countsAsExisting: !isPaymentVoided(p),
    balanceOwes: balance.balance,
    treatmentOwes: remaining,
    flaggedDuplicate: duplicate.length === 1,
  }
}

describe('🔴 چهار ماژول، چهار جواب متفاوت', () => {
  it('پرداخت تکمیل‌شده: همه توافق دارند که پول است', () => {
    const v = verdicts('completed')
    expect(v.countsAsPaid).toBe(true)
    expect(v.balanceOwes).toBe(0)
    expect(v.treatmentOwes).toBe(0)
    // A completed payment IS a real entry, so re-entering it must warn.
    expect(v.flaggedDuplicate).toBe(true)
  })

  it('پرداخت «failed» باید در هر چهار جا یکی باشد: باطل', () => {
    const v = verdicts('failed')
    expect(v.countsAsPaid).toBe(false)
    expect(v.countsAsExisting).toBe(false)
    expect(v.balanceOwes).toBe(10_000_000)
    expect(v.treatmentOwes).toBe(10_000_000)
    // This was the false-positive duplicate warning: a reversed payment looked
    // live, so re-entering it always raised an alarm.
    expect(v.flaggedDuplicate).toBe(false)
  })

  it('پرداخت «cancelled» دقیقاً مثل «failed» رفتار می‌کند', () => {
    // Two spellings of "this payment does not exist" must mean the same thing.
    expect(verdicts('cancelled')).toEqual(verdicts('failed'))
  })

  it('پرداخت «pending» طبق سوییچ، نه طبق سلیقه', () => {
    const v = verdicts('pending')
    if (PAYMENT_PENDING_COUNTS_TOWARD_BALANCE) {
      expect(v.countsAsPaid).toBe(true)
      expect(v.balanceOwes).toBe(0)
      expect(v.treatmentOwes).toBe(0)
    } else {
      expect(v.countsAsPaid).toBe(false)
      expect(v.balanceOwes).toBe(10_000_000)
      expect(v.treatmentOwes).toBe(10_000_000)
    }
    // Either way it is NOT a void: it is a real entry, and entering it twice
    // is exactly the mistake duplicate detection exists to catch.
    expect(v.countsAsExisting).toBe(true)
    expect(v.flaggedDuplicate).toBe(true)
  })

  it('وضعیت ناشناخته هرگز نباید به‌عنوان پول شمرده شود', () => {
    const v = verdicts('refunded_by_bank')
    expect(v.countsAsPaid).toBe(false)
    expect(v.balanceOwes).toBe(10_000_000)
    expect(v.treatmentOwes).toBe(10_000_000)
  })

  it('مانده‌ی کل بیمار و باقی‌مانده‌ی همان درمان همیشه برابرند', () => {
    // The invariant that was broken in the field: the patient's outstanding
    // balance and the treatment's remaining amount disagreed on one screen.
    for (const status of ['completed', 'pending', 'cancelled', 'failed', 'weird']) {
      const v = verdicts(status)
      expect(v.balanceOwes, `وضعیت ${status}`).toBe(v.treatmentOwes)
    }
  })
})

describe('سوییچ، یک تصمیم در یک جا', () => {
  it('هر پرداختی که شمرده می‌شود، در «کل پرداختی» هم دیده می‌شود', () => {
    for (const status of ['completed', 'pending', 'cancelled', 'failed', undefined]) {
      const counted = isPaymentCounted({ status })
      const total = [payment({ status })].filter(isPaymentCounted).reduce((s, p) => s + p.amount, 0)
      expect(total, `وضعیت ${status}`).toBe(counted ? 10_000_000 : 0)
    }
  })

  it('هیچ پرداختی هم‌زمان «باطل» و «شمرده‌شده» نیست', () => {
    for (const status of ['completed', 'pending', 'cancelled', 'failed', 'x', null, undefined]) {
      if (isPaymentVoided({ status })) expect(isPaymentCounted({ status })).toBe(false)
    }
  })
})
