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

for (const contract of [
  { type: 'percentage', expected: '۴,۰۰۰,۰۰۰ ت' },
  { type: 'net_split', expected: '۳,۲۰۰,۰۰۰ ت' },
  { type: 'fixed', expected: '۱,۵۰۰,۰۰۰ ت' },
]) {
  test(`staff contract ${contract.type} excludes invalid fees and cancelled laboratory work`, async ({ page }) => {
    const fixture = await signInWithDemoData(page)
    const now = new Date().toISOString()
    const doctor = fixture.rows.staff[0]
    const name = 'پزشک آزمون قرارداد'
    const treatment = { ...fixture.rows.treatments[0], created_at: now, status: 'completed', patient_share: 0 }
    const lab = { ...fixture.rows.lab_orders[0], doctor_id: fixture.ids.doctorId, created_at: now }
    await seed(page, {
      staff: [
        { ...doctor, full_name: name, share_type: contract.type, share_percentage: 40, fixed_share_amount: 1_500_000 },
      ],
      doctors: [{ ...fixture.rows.doctors[0], staff_id: doctor.id }],
      treatments: [
        { ...treatment, total_price: 10_000_000 },
        { ...fixture.rows.treatments[1], status: 'cancelled' },
        { ...treatment, id: 'STAFF-INVALID-NEGATIVE', total_price: -7_000_000 },
        { ...treatment, id: 'STAFF-INVALID-MISSING', total_price: null },
        { ...treatment, id: 'STAFF-FREE', total_price: 0 },
      ],
      lab_orders: [
        { ...lab, cost: 2_000_000, status: 'completed' },
        { ...lab, id: 'STAFF-CANCELLED-LAB', cost: 100_000_000, status: 'cancelled' },
      ],
    })
    await page.goto('/#/staff')
    await freezeMotion(page)
    await page.getByRole('button', { name: 'باز کردن', exact: true }).click()
    await page.getByRole('button', { name: 'محاسبه سهم', exact: true }).click()
    const row = page.getByRole('row').filter({ has: page.getByRole('button', { name, exact: true }) })
    await expect(row.getByRole('cell').nth(1)).toHaveText('۱۰,۰۰۰,۰۰۰ ت')
    await expect(row.getByRole('cell').nth(2)).toHaveText('۲,۰۰۰,۰۰۰ ت')
    await expect(row.getByRole('cell').nth(5)).toHaveText(contract.expected)
    await expect(page.getByRole('alert').filter({ hasText: 'قیمت معتبر' })).toContainText('۲')
  })
}
