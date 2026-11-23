import { test, expect } from '@playwright/test'
import { signInWithDemoData } from './support/harness'
import { openLocalBulkSeed } from './support/localBulkSeed'
import { writeBaseCapacityFixture } from './support/baseCapacitySeed'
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
  const expectedCounts = {
    patients: size,
    treatments: Math.min(size, 5000),
    payments: Math.min(size, 2000),
    lab_orders: Math.min(size, 1000),
    implant_cases: Math.min(size, 1000),
    manual_reminders: Math.min(size, 5000),
  }
  const seedStart = Date.now()
  const metrics: Record<string, unknown> = {
    patients: size,
    rows: expectedCounts,
    project: testInfo.project.name,
    environment: 'local IndexedDB and intercepted HTTP; not a server load test',
    stage: 'seeding',
  }
  try {
    // Send only fixture templates; generate the unchanged 64k rows in the local
    // browser and commit once, without weakening normal IndexedDB durability.
    const seeder = await openLocalBulkSeed(page)
    try {
      await seeder.run(writeBaseCapacityFixture, {
        size,
        doctorId: fixture.ids.doctorId,
        now: new Date().toISOString(),
        templates: fixture.rows,
      })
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
    }, Object.keys(expectedCounts))
    expect(Object.fromEntries(persisted)).toEqual(expectedCounts)
    metrics.stage = 'list-and-search'
    const start = Date.now()
    await page.goto('/#/patients')
    const openDirectory = page.getByRole('button', { name: 'نمای کامل' }).first()
    await expect(openDirectory).toBeVisible({ timeout: 20_000 })
    await openDirectory.click()
    await freezeMotion(page)
    const overlay = page.locator('.app-modal-overlay').last()
    const cards = overlay.locator('.patient-tile')
    await expect(cards.first()).toBeVisible({ timeout: 20_000 })
    metrics.listOpenMs = Date.now() - start
    metrics.persistedCounts = Object.fromEntries(persisted)
    metrics.renderedPatientCards = await cards.count()
    expect(metrics.renderedPatientCards).toBeLessThanOrEqual(50)
    const searchInput = overlay.getByPlaceholder('جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن...')
    const searchStart = Date.now()
    const query = `CAP-${String(size - 1).padStart(5, '0')}`
    await searchInput.fill(query)
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText(query)
    metrics.searchMs = Date.now() - searchStart
    expect(metrics.searchMs).toBeLessThan(2000)
    const samples: number[] = []
    for (const fraction of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      const name = `CAP-${String(Math.floor((size - 1) * fraction)).padStart(5, '0')}`
      const began = Date.now()
      await searchInput.fill(name)
      await expect(cards).toHaveCount(1)
      await expect(cards.first()).toContainText(name)
      samples.push(Date.now() - began)
    }
    const sortedSamples = [...samples].sort((a, b) => a - b)
    metrics.searchSamplesMs = samples
    metrics.searchP95Ms = sortedSamples[Math.ceil(sortedSamples.length * 0.95) - 1]
    metrics.searchP99Ms = sortedSamples[Math.ceil(sortedSamples.length * 0.99) - 1]
    expect(metrics.searchP95Ms).toBeLessThan(2000)
    await searchInput.fill('')
    const nextBtn = overlay.getByRole('button', { name: 'صفحه بعدی بیماران' })
    await expect(nextBtn).toBeVisible()
    const first = await cards.first().textContent()
    await nextBtn.click()
    await expect(cards.first()).not.toHaveText(first || '')
    expect(await cards.count()).toBeLessThanOrEqual(50)
    console.log('LOCAL_50K_METRICS=' + JSON.stringify(metrics))
  } finally {
    await testInfo.attach('capacity-metrics', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    })
  }
})
