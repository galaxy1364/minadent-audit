import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

for (const linkedIdentity of [false, true]) {
  test(`staff share uses completed agreed work and preserves the staff contract (linked identity: ${linkedIdentity})`, async ({
    page,
  }) => {
    const fixture = await signInWithDemoData(page)
    const now = new Date().toISOString()
    const doctor = fixture.rows.staff[0]
    const doctorName = 'پزشک آزمون کارکرد قطعی'
    await seed(page, {
      staff: [
        {
          ...doctor,
          id: linkedIdentity ? doctor.id : fixture.ids.doctorId,
          full_name: doctorName,
          share_type: 'percentage',
          share_percentage: 40,
        },
      ],
      doctors: [{ ...fixture.rows.doctors[0], staff_id: linkedIdentity ? doctor.id : null }],
      lab_orders: [
        { ...fixture.rows.lab_orders[0], doctor_id: fixture.ids.doctorId, created_at: now, cost: 2_000_000 },
      ],
      treatments: [
        {
          ...fixture.rows.treatments[0],
          created_at: now,
          total_price: 10_000_000,
          patient_share: 0,
          status: 'completed',
        },
        { ...fixture.rows.treatments[1], created_at: now, total_price: 90_000_000, status: 'planned' },
      ],
      payments: [{ ...fixture.rows.payments[0], amount: 0, status: 'pending' }],
    })
    await page.goto('/#/staff')
    await freezeMotion(page)
    await page.getByRole('button', { name: 'باز کردن', exact: true }).click()
    await page.getByRole('button', { name: 'محاسبه سهم', exact: true }).click()
    const row = page.getByRole('row').filter({ has: page.getByRole('button', { name: doctorName, exact: true }) })
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('cell').nth(1)).toHaveText('۱۰,۰۰۰,۰۰۰ ت')
    await expect(row.getByRole('cell').nth(5)).toHaveText('۴,۰۰۰,۰۰۰ ت')
    await expect(row.getByRole('cell').nth(2)).toHaveText('۲,۰۰۰,۰۰۰ ت')
  })
}
