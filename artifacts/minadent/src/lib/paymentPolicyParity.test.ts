import { describe, it, expect } from 'vitest'
import { isPaymentCounted, isPaymentVoided, PAYMENT_PENDING_COUNTS_TOWARD_BALANCE } from './finance'

/**
 * Pins the payment-status semantics that the production inspection scripts
 * re-implement, so the two cannot drift apart.
 *
 * artifacts/minadent/scripts/probe-production.mjs runs under bare node and
 * cannot import this TypeScript module, so it carries its own copies of the
 * `cancelled`/`failed` void set and the pending flag. When finance.ts changes
 * and that script does not, the script would keep reporting a financial
 * figure the app no longer produces — which is how a voided payment came to be
 * described as "money withheld by the pending policy".
 *
 * If any assertion here fails, finance.ts changed: update the sets in
 * probe-production.mjs to match, then re-run the script.
 */
describe('payment status policy — parity with the inspection scripts', () => {
  it('treats exactly cancelled and failed as voided', () => {
    expect(isPaymentVoided({ status: 'cancelled' })).toBe(true)
    expect(isPaymentVoided({ status: 'failed' })).toBe(true)

    for (const status of ['completed', 'pending', 'void', 'refunded', 'partially_refunded', '']) {
      expect(isPaymentVoided({ status })).toBe(false)
    }
    expect(isPaymentVoided({ status: null })).toBe(false)
    expect(isPaymentVoided({})).toBe(false)
  })

  it('counts completed, and counts pending only while the policy flag is set', () => {
    expect(isPaymentCounted({ status: 'completed' })).toBe(true)
    expect(isPaymentCounted({ status: 'pending' })).toBe(PAYMENT_PENDING_COUNTS_TOWARD_BALANCE)
  })

  it('never counts a voided payment, whatever the pending flag says', () => {
    expect(isPaymentCounted({ status: 'cancelled' })).toBe(false)
    expect(isPaymentCounted({ status: 'failed' })).toBe(false)
  })

  /**
   * The `void` case is the one the branch changed. The code stopped writing
   * `void` in favour of `cancelled`, but existing rows are not rewritten, and
   * isPaymentVoided does not recognise `void`. So a legacy row is excluded
   * from balances while still counting as an existing entry for duplicate
   * detection (duplicatePayment.ts:75 uses the same predicate). The scripts
   * report this explicitly; if this assertion ever starts failing, the
   * `legacyVoid` warning in probe-production.mjs can be removed.
   */
  it('leaves legacy void neither counted nor voided, which the scripts warn about', () => {
    expect(isPaymentVoided({ status: 'void' })).toBe(false)
    expect(isPaymentCounted({ status: 'void' })).toBe(false)
  })

  it('does not count an unrecognised status', () => {
    for (const status of ['refunded', 'partially_refunded', 'junk', '']) {
      expect(isPaymentCounted({ status })).toBe(false)
    }
  })
})
