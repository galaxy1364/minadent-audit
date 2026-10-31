import { test, expect } from '@playwright/test'
import { signInWithDemoData } from './support/harness'
import { openLocalBulkSeed } from './support/localBulkSeed'
import { freezeMotion } from './support/freezeMotion'

// Tracing serializes every bulk evaluate payload again. Capacity measurement
// keeps count/timing attachments and failure screenshots, without that I/O.
test.use({ trace: 'off' })

test('local capacity: bounded patient list and search across the entire dataset', async ({ page }, testInfo) => {
  test.skip(process.env.E2E_CAPACITY !== '1', 'Explicit local synthetic capacity run; never seeds the clinic server')
  test.setTimeout(180_000)
  const size = Number(process.env.E2E_CAPACITY_COUNT || 1000)
  if (!Number.isInteger(size) || size < 100 || size > 50_000) throw new Error('Capacity must be 100..50000')
  const fixture = await signInWithDemoData(page)
  const patient = fixture.rows.patients[0]
  const patients = Array.from({ length: size }, (_, i) => ({
    ...patient,
    id: `CAP-P-${i}`,
    first_name: 'آزمون ظرفیت',
    last_name: `CAP-${String(i).padStart(5, '0')}`,
    national_id: null,
    phone: '09000000000',
    file_number: `CAP-${String(i).padStart(5, '0')}`,
  }))
  const rows: Record<string, any[]> = { patients }
  for (const [table, count] of [
    ['treatments', Math.min(size, 5000)],
    ['payments', Math.min(size, 2000)],
    ['lab_orders', Math.min(size, 1000)],
    ['implant_cases', Math.min(size, 1000)],
  ] as const) {
    const template = fixture.rows[table]?.[0]
    if (template)
      rows[table] = Array.from({ length: count }, (_, i) => ({
        ...template,
        id: `CAP-${table}-${i}`,
        patient_id: patients[i].id,
      }))
  }
  const common = {
    clinic_id: patient.clinic_id,
    created_at: patient.created_at,
    updated_at: patient.updated_at,
    sync_version: 1,
  }
  rows.implant_cases = Array.from({ length: Math.min(size, 1000) }, (_, i) => ({
    ...common,
    id: `CAP-implant-${i}`,
    patient_id: patients[i].id,
    doctor_id: fixture.ids.doctorId,
    tooth_number: '11',
    total_cost: 2_000_000,
    paid_amount: 500_000,
    status: 'in_progress',
    stage: 'planning',
  }))
  rows.manual_reminders = Array.from({ length: Math.min(size, 5000) }, (_, i) => ({
    ...common,
    id: `CAP-reminder-${i}`,
    patient_id: patients[i].id,
    title: 'یادآوری مصنوعی ظرفیت؛ بدون ارسال',
    due_date: new Date().toISOString().slice(0, 10),
    status: 'pending',
  }))
  const seedStart = Date.now()
  const metrics: Record<string, unknown> = {
    patients: size,
    rows: Object.fromEntries(Object.entries(rows).map(([key, value]) => [key, value.length])),
    project: testInfo.project.name,
    environment: 'local IndexedDB and intercepted HTTP; not a server load test',
    stage: 'seeding',
  }
  try {
    // Keep the browser automation bridge bounded as well as the rendered DOM.
    // One 64k-record evaluate payload timed out in Firefox before UI measurement.
    const seeder = await openLocalBulkSeed(page)
    try {
      for (const [name, records] of Object.entries(rows)) {
        for (let offset = 0; offset < records.length; offset += 1000) {
          await seeder.put({ [name]: records.slice(offset, offset + 1000) })
        }
      }
    } finally {
      await seeder.close()
    }
    metrics.seedMs = Date.now() - seedStart
    metrics.stage = 'readback'
    const persisted = await page.evaluate(async (names) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('minadent')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      try {
        return await Promise.all(
          names.map(
            (name) =>
              new Promise<[string, number]>((resolve, reject) => {
                const transaction = database.transaction(name, 'readonly')
                const keys = transaction.objectStore(name).getAllKeys()
                keys.onsuccess = () =>
                  resolve([name, keys.result.filter((key) => String(key).startsWith('CAP-')).length])
                keys.onerror = () => reject(keys.error)
              })
          )
        )
      } finally {
        database.close()
      }
    }, Object.keys(rows))
    expect(Object.fromEntries(persisted)).toEqual(
      Object.fromEntries(Object.entries(rows).map(([name, records]) => [name, records.length]))
    )
    metrics.stage = 'list-and-search'
    const cards = page.getByRole('button', { name: /^جزئیات مالی و درمانی / }).locator('..')
    const start = Date.now()
    await page.goto('/#/patients')
    await page.getByRole('button', { name: 'جستجوی پرونده', exact: true }).click()
    await freezeMotion(page)
    await expect(cards.first()).toBeVisible()
    metrics.listOpenMs = Date.now() - start
    metrics.persistedCounts = Object.fromEntries(persisted)
    metrics.renderedPatientCards = await cards.count()
    expect(metrics.renderedPatientCards).toBeLessThanOrEqual(50)
    const searchStart = Date.now()
    const query = `CAP-${String(size - 1).padStart(5, '0')}`
    await page.getByPlaceholder('جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن...').fill(query)
    await expect(cards).toHaveCount(1)
    await expect(cards).toContainText(query)
    metrics.searchMs = Date.now() - searchStart
    expect(metrics.searchMs).toBeLessThan(2000)
    const samples: number[] = []
    for (const fraction of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      const name = `CAP-${String(Math.floor((size - 1) * fraction)).padStart(5, '0')}`
      const began = Date.now()
      await page.getByPlaceholder('جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن...').fill(name)
      await expect(cards).toHaveCount(1)
      await expect(cards).toContainText(name)
      samples.push(Date.now() - began)
    }
    metrics.searchSamplesMs = samples
    metrics.searchP95Ms = [...samples].sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1]
    expect(metrics.searchP95Ms).toBeLessThan(2000)
    await page.getByPlaceholder('جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن...').fill('')
    await expect(page.getByRole('button', { name: 'صفحه بعدی بیماران' })).toBeVisible()
    const first = await cards.first().textContent()
    await page.getByRole('button', { name: 'صفحه بعدی بیماران' }).click()
    await expect(cards.first()).not.toHaveText(first || '')
    expect(await cards.count()).toBeLessThanOrEqual(50)
  } finally {
    await testInfo.attach('capacity-metrics', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    })
  }
})
