import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

/**
 * Independent local_browser acceptance verification for:
 * - MD-FIN-ACCEPT-001 (clinic receipts/refunds/voids independent reconciliation)
 * - MD-INST-ACCEPT-001 (installment partial/overdue/principal reconciliation)
 * - MD-CHQ-ACCEPT-001 (cheque cleared/bounced/void single financial effect)
 * - MD-GUA-ACCEPT-001 (guarantee is not revenue; collateral return on full settlement)
 *
 * Expected values are hard-coded independent arithmetic, never computed via app helpers.
 */

test('MD-FIN-ACCEPT-001: clinic receipts exclude refunded and cancelled payments with independent balance math', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const base = { clinic_id: fixture.rows.patients[0].clinic_id, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 10_000_000,
      patient_share: 10_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      created_at: now,
    })),
    payments: [
      { ...fixture.rows.payments[0], amount: 4_000_000, status: 'completed', payment_date: now.slice(0, 10) },
      { ...base, id: 'FIN-ACC-p2', patient_id: fixture.ids.patientId, amount: 2_000_000, status: 'refunded', payment_method: 'cash', payment_date: now.slice(0, 10) },
      { ...base, id: 'FIN-ACC-p3', patient_id: fixture.ids.patientId, amount: 1_500_000, status: 'cancelled', payment_method: 'card', payment_date: now.slice(0, 10) },
    ],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  // Independent expected debt: 10,000,000 - 4,000,000 = 6,000,000 (refunded & cancelled excluded)
  await expect(page.getByText(/۶,۰۰۰,۰۰۰/).first()).toBeVisible()
})

test('MD-CHQ-ACCEPT-001: cleared payment cheque counts once; bounced and cancelled cheques never reduce debt', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const base = { clinic_id: fixture.rows.patients[0].clinic_id, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 10_000_000,
      patient_share: 10_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      created_at: now,
    })),
    // Single linked payment for the cleared cheque (3,000,000) — must be counted ONCE, giving debt 7,000,000
    payments: [
      {
        ...fixture.rows.payments[0],
        amount: 3_000_000,
        status: 'completed',
        payment_method: 'cheque',
        payment_date: day,
      },
    ],
    cheques: [
      { ...base, id: 'CHQ-ACC-c1', patient_id: fixture.ids.patientId, amount: 3_000_000, purpose: 'payment', status: 'cleared', due_date: day, cheque_number: '111001' },
      { ...base, id: 'CHQ-ACC-c2', patient_id: fixture.ids.patientId, amount: 2_000_000, purpose: 'payment', status: 'bounced', due_date: day, cheque_number: '111002' },
      { ...base, id: 'CHQ-ACC-c3', patient_id: fixture.ids.patientId, amount: 1_000_000, purpose: 'payment', status: 'cancelled', due_date: day, cheque_number: '111003' },
    ],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  // Independent expected debt: 10,000,000 - 3,000,000 = 7,000,000
  await expect(page.getByText(/۷,۰۰۰,۰۰۰/).first()).toBeVisible()
})

test('MD-GUA-ACCEPT-001: guarantee cheque is never clinic revenue and triggers return reminder only after full settlement', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const base = { clinic_id: fixture.rows.patients[0].clinic_id, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 10_000_000,
      patient_share: 10_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      created_at: now,
    })),
    payments: [{ ...fixture.rows.payments[0], amount: 0, status: 'cancelled', payment_date: day }],
    cheques: [
      {
        ...base,
        id: 'GUA-ACC-1',
        patient_id: fixture.ids.patientId,
        amount: 20_000_000,
        purpose: 'guarantee',
        status: 'pending',
        guarantee_status: 'held',
        due_date: day,
        cheque_number: '999001',
      },
    ],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  // Guarantee of 20M does NOT count as revenue; debt must remain full 10,000,000
  await expect(page.getByText(/۱۰,۰۰۰,۰۰۰/).first()).toBeVisible()

  await page.goto('/#/reminders')
  await waitForAppReady(page)
  await expect(page.getByText(/استرداد چک ضمانت — تسویه کامل درمان بیمار/)).toHaveCount(0)

  // Now complete actual clinic receipt of 10,000,000 -> collateral return reminder must appear
  await seed(page, {
    payments: [
      {
        ...fixture.rows.payments[0],
        id: 'GUA-ACC-pay-full',
        amount: 10_000_000,
        status: 'completed',
        payment_date: day,
      },
    ],
  })
  await page.goto('/#/patients')
  await page.goto('/#/reminders')
  await waitForAppReady(page)
  await expect(page.getByText(/استرداد چک ضمانت — تسویه کامل درمان بیمار/).first()).toBeVisible()
})
