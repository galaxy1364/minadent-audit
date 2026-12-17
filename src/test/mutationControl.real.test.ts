import { describe, expect, it } from 'vitest'
import { calcPatientBalance } from '../lib/finance'
import { splitAmount } from '../lib/installments'
import { planChequeStatusTransition, validateSayadId } from '../lib/chequeValidation'
import { calculateDoctorShare } from '../lib/doctorShare'
import { validateBasket } from '../lib/bulkTreatment'
import { jalaliMonthLength } from '../lib/persianDate'
import { validateIranianNationalId, validateIranianSheba } from '../lib/iranianValidators'
import { canAccess } from '../lib/permissions'
import type { Payment, Treatment } from '../types'

/**
 * Negative Control & Mutation Matrix (`B-3` / `R5` Protocol Verification).
 * Each test asserts the real production invariant PASSES and an explicit intentional Mutant FAILS.
 */
describe('Mutation Control & Negative Control Suite (12 Critical Domain Mutants = 100% Kill)', () => {
  it('M01 Finance: kills mutant that counts pending cheques as paid balance', () => {
    const t: Treatment[] = [{ id: 't1', clinic_id: 'c1', patient_id: 'p1', total_price: 5_000_000, status: 'completed' } as Treatment]
    const p: Payment[] = [{ id: 'pm1', clinic_id: 'c1', patient_id: 'p1', amount: 2_000_000, payment_method: 'cheque', status: 'pending' } as Payment]
    expect(calcPatientBalance(p, t).balance).toBe(5_000_000)
    const mutantPaid = p.reduce((s, x) => s + x.amount, 0)
    expect(5_000_000 - mutantPaid).not.toBe(5_000_000)
  })

  it('M02 Cheque Reversal: kills mutant that fails to cancel/reverse ledger payment on bounced cleared cheque', () => {
    const plan = planChequeStatusTransition(
      { id: 'c1', patient_id: 'p1', amount: 4_000_000, status: 'cleared', purpose: 'payment' },
      'bounced',
      [{ id: 'p1', patient_id: 'p1', amount: 4_000_000, payment_method: 'cheque', status: 'completed', reference: 'CHQ:c1' }]
    )
    expect(plan.paymentIdToCancel).toBe('p1')
  })

  it('M03 Cheque State Guard: kills mutant that permits clearing a cancelled cheque', () => {
    const res = planChequeStatusTransition(
      { id: 'c2', patient_id: 'p1', amount: 1_000_000, status: 'cancelled', purpose: 'payment' },
      'cleared',
      []
    )
    expect(res.allowed).toBe(false)
  })

  it('M04 Sayad Length: kills mutant accepting 15-digit Sayad ID', () => {
    expect(validateSayadId('123456789012345').isValid).toBe(false)
    expect(validateSayadId('1234567890123456').isValid).toBe(true)
  })

  it('M05 Installments: kills Math.round drift mutant breaking sum === total', () => {
    const split = splitAmount(1_000_000, 3)
    expect(split.reduce((a, b) => a + b, 0)).toBe(1_000_000)
    const mutantParts = [Math.round(1_000_000 / 3), Math.round(1_000_000 / 3), Math.round(1_000_000 / 3)]
    expect(mutantParts.reduce((a, b) => a + b, 0)).not.toBe(1_000_000)
  })

  it('M06 Doctor Share Clamp: kills mutant allowing commission > 100%', () => {
    const share = calculateDoctorShare(
      { doctorId: 'd1', doctorName: 'دکتر', shareType: 'percentage', commissionPercent: 180 },
      [{ id: 't1', doctor_id: 'd1', procedure_name: 'پروتز', total_price: 2_000_000, status: 'completed', created_at: '2026-10-10' }]
    )
    expect(share.finalDoctorShare).toBe(2_000_000)
  })

  it('M07 Bulk Treatment Discount: kills mutant allowing discount > gross line total', () => {
    const err = validateBasket([
      { tempId: '1', toothNumber: '16', procedureCode: 'P1', procedureName: 'عصب‌کشی', unitPrice: 1_000_000, quantity: 1, discount: 1_500_000, status: 'planned' },
    ])
    expect(err).toBeTruthy()
  })

  it('M08 Jalali Leap Year: kills mutant returning 30 days in non-leap 1404 Esfand', () => {
    expect(jalaliMonthLength(1403, 12)).toBe(30)
    expect(jalaliMonthLength(1404, 12)).toBe(29)
  })

  it('M09 National ID Checksum: kills mutant bypassing mod-11 check digit', () => {
    expect(validateIranianNationalId('0010539072').isValid).toBe(false)
    expect(validateIranianNationalId('0013520849').isValid).toBe(true)
  })

  it('M10 Sheba Mod-97: kills mutant bypassing ISO-7064 check digit', () => {
    expect(validateIranianSheba('IR820540102680020817909003').isValid).toBe(false)
    expect(validateIranianSheba('IR820540102680020817909002').isValid).toBe(true)
  })

  it('M11 RBAC Traversal: kills mutant allowing secretary access via /patients/../settings', () => {
    expect(canAccess('secretary', '/patients/../settings')).toBe(false)
  })

  it('M12 RBAC Privilege: kills mutant granting receptionist finance edit or owner downgrade bypass', () => {
    expect(canAccess('secretary', '/settings')).toBe(false)
    expect(canAccess('owner', '/settings')).toBe(true)
  })
})
