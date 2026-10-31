import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

test('doctor work stays independent of clinic receipts, guarantee cheques and overdue installments', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const base = { clinic_id: fixture.rows.patients[0].clinic_id, created_at: now, updated_at: now, sync_version: 1 }
  await seed(page, {
    treatments: fixture.rows.treatments.map((row, index) =>
      index === 0
        ? { ...row, created_at: now, total_price: 10_000_000, patient_share: 10_000_000, status: 'completed' }
        : { ...row, status: 'cancelled' }
    ),
    lab_orders: [{ ...fixture.rows.lab_orders[0], created_at: now, doctor_id: fixture.ids.doctorId, cost: 2_000_000 }],
  })
  await page.goto('/#/billing')
  await freezeMotion(page)
  await page.getByRole('button', { name: 'سهم پزشکان', exact: true }).click()
  const work = page.getByRole('region', { name: `کارکرد ${fixture.rows.doctors[0].name}`, exact: true })
  const amount = work.getByText('سهم خالص محاسبه‌شده', { exact: true }).locator('..')
  const expected = '۴,۰۰۰,۰۰۰'
  for (const scenario of [
    { status: 'pending', amount: 10_000_000, cheque: 'pending', installment: 'overdue', patientShare: 10_000_000 },
    { status: 'completed', amount: 500_000, cheque: 'pending', installment: 'pending', patientShare: 2_000_000 },
    { status: 'completed', amount: 10_000_000, cheque: 'cleared', installment: 'paid', patientShare: 0 },
    { status: 'refunded', amount: 10_000_000, cheque: 'bounced', installment: 'overdue', patientShare: 5_000_000 },
  ]) {
    await seed(page, {
      treatments: fixture.rows.treatments.map((row, index) =>
        index === 0
          ? {
              ...row,
              created_at: now,
              total_price: 10_000_000,
              patient_share: scenario.patientShare,
              status: 'completed',
            }
          : { ...row, status: 'cancelled' }
      ),
      payments: [{ ...fixture.rows.payments[0], amount: scenario.amount, status: scenario.status }],
      cheques: [
        {
          ...base,
          id: 'PAYROLL-INDEPENDENCE-guarantee',
          patient_id: fixture.ids.patientId,
          amount: 20_000_000,
          purpose: 'payment',
          status: scenario.cheque,
          due_date: day,
          cheque_number: '123456',
          bank_name: 'آزمایشی',
          payment_plan_id: 'PAYROLL-INDEPENDENCE-plan',
        },
        {
          ...base,
          id: 'PAYROLL-INDEPENDENCE-security',
          patient_id: fixture.ids.patientId,
          amount: 20_000_000,
          purpose: 'guarantee',
          status: scenario.installment === 'paid' ? 'returned' : 'pending',
          due_date: day,
          cheque_number: '654321',
          bank_name: 'آزمایشی',
          payment_plan_id: 'PAYROLL-INDEPENDENCE-plan',
        },
      ],
      payment_plans: [
        {
          ...base,
          id: 'PAYROLL-INDEPENDENCE-plan',
          patient_id: fixture.ids.patientId,
          total_amount: 10_000_000,
          down_payment: 0,
          installment_count: 1,
          status: 'active',
        },
      ],
      installments: [
        {
          ...base,
          id: 'PAYROLL-INDEPENDENCE-installment',
          patient_id: fixture.ids.patientId,
          payment_plan_id: 'PAYROLL-INDEPENDENCE-plan',
          amount: 10_000_000,
          due_date: day,
          status: scenario.installment,
        },
      ],
    })
    // Remount Billing so every assertion reads the newly persisted scenario.
    await page.goto('/#/')
    await expect(work).toHaveCount(0)
    await page.goto('/#/billing')
    await page.getByRole('button', { name: 'سهم پزشکان', exact: true }).click()
    await freezeMotion(page)
    await expect(amount, JSON.stringify(scenario)).toContainText(`${expected} تومان`)
  }
  await expect(page.getByRole('status').filter({ hasText: 'بازه:' })).toContainText('تاریخ ثبت')
  await page.getByRole('button', { name: 'کل سوابق کارکرد', exact: true }).click()
  await expect(amount).toContainText(`${expected} تومان`)
})
