import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'
import { openLocalBulkSeed } from './support/localBulkSeed'
import { buildClinicalCapacityBatch } from './support/clinicalCapacity'
import { freezeMotion } from './support/freezeMotion'
import { formatCurrency } from '../src/lib/persianDate'

test.use({ trace: 'off' })

test('local linked capacity reconciles all clinical and clinic financial records', async ({ page }, testInfo) => {
  test.skip(process.env.E2E_RICH_CAPACITY !== '1', 'Explicit local linked data run; never writes to the clinic server')
  test.setTimeout(600000)
  const size = Number(process.env.E2E_CAPACITY_COUNT || 1000)
  if (!Number.isInteger(size) || size < 100 || size > 50000) throw new Error('Expected 100..50000 patients')
  const fixture = await signInWithDemoData(page)
  // Never spend minutes bulk-seeding a fixture whose principal setup erased
  // its reference doctor. This is a prerequisite, not a replacement doctor.
  const referenceDoctorCount = await page.evaluate(async (doctorId) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('minadent')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<number>((resolve, reject) => {
        const request = database.transaction('doctors', 'readonly').objectStore('doctors').count(doctorId)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    } finally {
      database.close()
    }
  }, fixture.ids.doctorId)
  expect(referenceDoctorCount, 'reference doctor survives authenticated cache setup').toBe(1)
  const now = new Date().toISOString()
  const metrics: Record<string, any> = {
    patients: size,
    project: testInfo.project.name,
    stage: 'seed',
    environment: 'Local IndexedDB, synthetic linked data, intercepted server calls; not server/device capacity',
  }
  const started = Date.now()
  try {
    const seeder = await openLocalBulkSeed(page)
    try {
      for (let start = 0; start < size; start += 1000) {
        const rows = buildClinicalCapacityBatch(fixture, start, Math.min(1000, size - start), now)
        for (const [table, records] of Object.entries(rows))
          for (let offset = 0; offset < records.length; offset += 1000)
            await seeder.put({ [table]: records.slice(offset, offset + 1000) })
      }
    } finally {
      await seeder.close()
    }
    metrics.seedMs = Date.now() - started
    metrics.stage = 'readback-and-reconciliation'
    const summary = await page.evaluate(async (doctorId) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('minadent')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const read = (table: string, richOnly = true) =>
        new Promise<any[]>((resolve, reject) => {
          const request = database.transaction(table, 'readonly').objectStore(table).getAll()
          request.onsuccess = () =>
            resolve(richOnly ? request.result.filter((row) => String(row.id).startsWith('RICH-')) : request.result)
          request.onerror = () => reject(request.error)
        })
      const counts: Record<string, number> = {}
      const totals = {
        treatmentCost: 0,
        doctorGross: 0,
        clinicReceipts: 0,
        implantCost: 0,
        implantPaid: 0,
        labCost: 0,
        plans: 0,
        installments: 0,
        paymentCheques: 0,
        guarantees: 0,
      }
      let orphanCount = 0
      try {
        const patients = new Set((await read('patients')).map((row) => row.id))
        counts.patients = patients.size
        const planPatients = new Map<string, string>()
        const installmentPatients = new Map<string, string>()
        const implantPatients = new Map<string, string>()
        const treatmentPatients = new Map<string, string>()
        for (const table of [
          'appointments',
          'treatments',
          'implant_cases',
          'payment_plans',
          'installments',
          'payments',
          'lab_orders',
          'cheques',
          'manual_reminders',
        ]) {
          const records = await read(table)
          counts[table] = records.length
          for (const row of records) {
            if (!patients.has(row.patient_id)) orphanCount++
            if (table === 'treatments') {
              treatmentPatients.set(row.id, row.patient_id)
              if (row.status !== 'cancelled') totals.treatmentCost += row.patient_share ?? row.total_price
              if (row.status === 'completed') totals.doctorGross += row.total_price
            }
            if (table === 'implant_cases') {
              implantPatients.set(row.id, row.patient_id)
              totals.implantCost += row.total_cost
              totals.implantPaid += row.paid_amount
            }
            if (table === 'payment_plans') {
              planPatients.set(row.id, row.patient_id)
              totals.plans += row.total_amount
            }
            if (table === 'installments') {
              installmentPatients.set(row.id, row.patient_id)
              if (planPatients.get(row.payment_plan_id) !== row.patient_id) orphanCount++
              totals.installments += row.amount
            }
            if (table === 'payments') {
              if (row.implant_case_id && implantPatients.get(row.implant_case_id) !== row.patient_id) orphanCount++
              if (row.treatment_id && treatmentPatients.get(row.treatment_id) !== row.patient_id) orphanCount++
              if (row.status === 'completed' && !row.implant_case_id) totals.clinicReceipts += row.amount
            }
            if (table === 'lab_orders') {
              if (treatmentPatients.get(row.treatment_id) !== row.patient_id) orphanCount++
              totals.labCost += row.cost
            }
            if (table === 'cheques') {
              if (planPatients.get(row.payment_plan_id) !== row.patient_id) orphanCount++
              if (row.installment_id && installmentPatients.get(row.installment_id) !== row.patient_id) orphanCount++
              if (row.purpose === 'guarantee') totals.guarantees += row.amount
              else totals.paymentCheques += row.amount
            }
          }
        }
        const allDoctorGross = (await read('treatments', false))
          .filter((row) => row.doctor_id === doctorId && row.status === 'completed')
          .reduce((sum, row) => sum + row.total_price, 0)
        const allDoctorLabs = (await read('lab_orders', false))
          .filter((row) => row.doctor_id === doctorId && row.status !== 'cancelled')
          .reduce((sum, row) => sum + (row.cost || 0), 0)
        return {
          counts,
          totals,
          referenceDoctorCount: (await read('doctors', false)).filter((row) => row.id === doctorId).length,
          orphanCount,
          clinicOutstanding: totals.treatmentCost - totals.clinicReceipts + totals.implantCost - totals.implantPaid,
          calculatedDoctorShare: (totals.doctorGross - totals.labCost) / 2,
          expectedDoctorUiShare: (allDoctorGross - allDoctorLabs) / 2,
        }
      } finally {
        database.close()
      }
    }, fixture.ids.doctorId)
    metrics.readback = summary
    const evens = Math.ceil(size / 2),
      fifths = Math.ceil(size / 5),
      tenths = Math.ceil(size / 10)
    expect(summary.counts).toEqual({
      patients: size,
      appointments: size,
      treatments: size + fifths,
      payments: evens + tenths,
      lab_orders: tenths,
      implant_cases: tenths,
      payment_plans: fifths,
      installments: fifths * 4,
      cheques: fifths * 2,
      manual_reminders: size,
    })
    expect(summary.orphanCount).toBe(0)
    expect(summary.referenceDoctorCount).toBe(1)
    expect(summary.clinicOutstanding).toBe(size * 8_000_000 - evens * 2_000_000 + tenths * 5_000_000)
    expect(summary.calculatedDoctorShare).toBe((size * 10_000_000 - tenths * 1_000_000) / 2)
    expect(summary.totals.plans).toBe(tenths * 11_000_000 + (fifths - tenths) * 8_000_000)
    expect(summary.totals.installments).toBe(summary.totals.plans)
    expect(summary.totals.guarantees).toBe(summary.totals.plans)
    expect(summary.totals.paymentCheques).toBe(summary.totals.plans / 4)
    metrics.stage = 'user-interface'
    for (const route of ['patients', 'billing', 'laboratory', 'implants', 'reminders']) {
      metrics.route = route
      const began = Date.now()
      await page.goto('/#/' + route)
      await waitForAppReady(page)
      await freezeMotion(page)
      if (route === 'patients') await page.getByRole('button', { name: 'جستجوی پرونده', exact: true }).click()
      await expect(page.getByRole('main')).toBeVisible()
      await expect(page.getByRole('navigation', { name: /^صفحه‌بندی/ }).first()).toBeVisible({ timeout: 15000 })
      metrics[`${route}OpenMs`] = Date.now() - began
      if (route === 'billing') {
        await page.getByRole('button', { name: 'سهم پزشکان', exact: true }).click()
        await page.getByRole('button', { name: 'کل سوابق کارکرد', exact: true }).click()
        const work = page.getByRole('region', { name: `کارکرد ${fixture.rows.doctors[0].name}`, exact: true })
        await expect(work.getByText('سهم خالص محاسبه‌شده', { exact: true }).locator('..')).toContainText(
          `${formatCurrency(summary.expectedDoctorUiShare)} تومان`
        )
        metrics.doctorUiReconciled = true
        for (const tab of ['چک‌ها', 'طرح‌های قسطی']) {
          await page.getByRole('button', { name: tab, exact: true }).click()
          const pagination = page.getByRole('navigation', { name: `صفحه‌بندی ${tab}`, exact: true })
          await expect(pagination).toBeVisible()
          await pagination.getByRole('button', { name: `صفحه بعدی ${tab}`, exact: true }).click()
        }
        metrics.chequeAndPlanPagesReachable = true
      }
    }
    metrics.stage = 'complete'
  } finally {
    await testInfo.attach('linked-capacity-metrics', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    })
  }
})
