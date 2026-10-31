import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'

test('collateral return reminder follows completed clinic receipts, not pending money', async ({ page }) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 1000,
      patient_share: 1000,
      status: i === 0 ? 'completed' : 'cancelled',
    })),
    cheques: [
      {
        id: 'GUARANTEE-UI-collateral',
        clinic_id: fixture.rows.patients[0].clinic_id,
        patient_id: fixture.ids.patientId,
        amount: 1000,
        purpose: 'guarantee',
        status: 'pending',
        guarantee_status: 'held',
        due_date: now.slice(0, 10),
        created_at: now,
        updated_at: now,
      },
    ],
    payments: [{ ...fixture.rows.payments[0], amount: 1000, status: 'pending' }],
  })
  await page.goto('/#/reminders')
  await waitForAppReady(page)
  await expect(page.getByText(/چک ضمانت نزد صندوق/).first()).toBeVisible()
  await expect(page.getByText(/استرداد چک ضمانت — تسویه کامل درمان بیمار/)).toHaveCount(0)
  await seed(page, { payments: [{ ...fixture.rows.payments[0], amount: 1000, status: 'completed' }] })
  await page.goto('/#/patients')
  await page.goto('/#/reminders')
  await waitForAppReady(page)
  await expect(page.getByText(/استرداد چک ضمانت — تسویه کامل درمان بیمار/).first()).toBeVisible()
})
