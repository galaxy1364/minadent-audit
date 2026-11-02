import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { chromium, webkit, devices, expect } = require('@playwright/test')
const fixture = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8')
)
const phase = process.argv[2] || 'red'
const baseURL = process.env.VOLUME_BASE_URL || 'http://127.0.0.1:4188'
if (new URL(baseURL).hostname !== '127.0.0.1') throw Error('Local target only')
const device = process.env.VOLUME_DEVICE || 'desktop'
if (!['desktop', 'iphone', 'android'].includes(device)) throw Error('Unexpected device profile')
const engine = device === 'iphone' ? webkit : chromium
const remote = process.env.VOLUME_BROWSER_WS
if (remote && remote !== 'ws://127.0.0.1:4194/')
  throw Error('Only the task-owned local browser container is authorized')
const browser = remote ? await engine.connect(remote) : await engine.launch()
const profile = device === 'iphone' ? devices['iPhone 13'] : device === 'android' ? devices['Pixel 7'] : {}
const context = await browser.newContext({ ...profile, baseURL, serviceWorkers: 'block' })
let blocked = 0
await context.route('**/*', (r: any) => {
  if (new URL(r.request().url()).hostname.endsWith('supabase.co')) {
    blocked++
    return r.abort()
  }
  return r.continue()
})
const page = await context.newPage()
const results: any[] = []
const errors: string[] = []
page.on('pageerror', (e: Error) => errors.push(e.message.replace(/[a-f0-9-]{36}/g, '[fixture UUID]').slice(0, 300)))
try {
  const a = fixture.accounts[0]
  await page.goto('/')
  await page.locator('input[type=email]').fill(a.email)
  await page.locator('input[type=password]').fill(a.password)
  await page.locator('button[type=submit]').click()
  // Login itself has a main landmark. Wait for the cache-owner transaction
  // to finish before opening IndexedDB from the test (especially WebKit).
  await expect
    .poll(
      () =>
        page.evaluate((expectedId: string) => {
          try {
            return JSON.parse(localStorage.getItem('minadent_cache_owner') || 'null')?.id === expectedId
          } catch {
            return false
          }
        }, a.id),
      { timeout: 30000 }
    )
    .toBe(true)
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.getByRole('main').waitFor({ timeout: 30000 })
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const d = await new Promise<IDBDatabase>((resolve, reject) => {
            const r = indexedDB.open('minadent')
            r.onsuccess = () => resolve(r.result)
            r.onerror = () => reject(r.error)
          })
          try {
            return await new Promise<number>((resolve, reject) => {
              const r = d.transaction('encounters').objectStore('encounters').count()
              r.onsuccess = () => resolve(r.result)
              r.onerror = () => reject(r.error)
            })
          } finally {
            d.close()
          }
        }),
      { timeout: 90000, intervals: [1000] }
    )
    .toBe(1000)
  await page.goto('/#/treatments')
  await expect(page.getByRole('toolbar', { name: 'اقدام‌ها و نماهای درمان' })).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('main').locator('[aria-busy=true]')).toHaveCount(0, { timeout: 30000 })
  const cards = page.getByRole('button', { name: /^مشاهده پرونده کامل بیمار / })
  await expect.poll(() => cards.count()).toBeGreaterThan(0)
  const metrics = await page.evaluate(() => ({ domNodes: document.querySelectorAll('*').length }))
  const count = await cards.count()
  results.push({
    id: 'MD-VOLUME-TREATMENT-DOM-001',
    status: count <= 50 && metrics.domNodes < 5000 ? 'passed' : 'failed',
    visiblePatientGroups: count,
    metrics,
    expected: 'At most 50 groups and under 5,000 DOM nodes for the 1,000-group fixture',
  })
  expect(count).toBeLessThanOrEqual(50)
  expect(metrics.domNodes).toBeLessThan(5000)
  const nav = page.getByRole('navigation', { name: 'صفحه‌بندی پرونده‌های درمان' })
  await expect(nav).toBeVisible()
  const seen = new Set<string>()
  for (let i = 1; i <= 20; i++) {
    await expect(nav.getByRole('status')).toContainText(
      `صفحه ${String(i).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])} از ۲۰`
    )
    if (i === 2) {
      const sameNavigation = await page.evaluate(async () => {
        const selector = 'nav[aria-label="صفحه‌بندی پرونده‌های درمان"]'
        const before = document.querySelector(selector)
        window.dispatchEvent(new CustomEvent('minadent:data_changed', { detail: { table: 'treatments' } }))
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
        return !!before?.isConnected && document.querySelector(selector) === before
      })
      results.push({
        id: 'MD-VOLUME-TREATMENT-REFRESH-001',
        status: sameNavigation ? 'passed' : 'failed',
        navigationPreservedDuringRefresh: sameNavigation,
        scope: 'Injected local app notification with real data read; not remote transport proof',
      })
      expect(sameNavigation).toBe(true)
      await expect(nav.getByRole('status')).toContainText('صفحه ۲ از ۲۰')
    }
    for (const name of await cards.evaluateAll((nodes: Element[]) =>
      nodes.map((n) => n.getAttribute('aria-label') || '')
    ))
      seen.add(name)
    if (i < 20) {
      const next = nav.getByRole('button', { name: 'صفحه بعدی پرونده‌های درمان', exact: true })
      if (device === 'desktop') await next.click()
      else await next.tap()
    }
  }
  results.push({
    id: 'MD-VOLUME-TREATMENT-PAGES-001',
    status: seen.size === 1000 ? 'passed' : 'failed',
    uniquePatientGroupsReached: seen.size,
    pages: 20,
  })
  expect(seen.size).toBe(1000)
  await expect(nav.getByRole('button', { name: 'صفحه بعدی پرونده‌های درمان', exact: true })).toBeDisabled()
  await page.getByRole('textbox', { name: 'جستجوی درمان‌ها', exact: true }).fill('VOL-00001')
  await expect(cards).toHaveCount(1)
  await expect(cards).toHaveAttribute('aria-label', 'مشاهده پرونده کامل بیمار SYNTHETIC Volume 00001')
  await expect(nav).toHaveCount(0)
  results.push({
    id: 'MD-VOLUME-TREATMENT-GLOBAL-SEARCH-001',
    status: 'passed',
    scope: 'Search over all groups after reaching page 20, then single-result pagination clamp',
  })
  await page.screenshot({ path: `audit-output/local-volume-2026-11-01/treatment-pagination-${phase}.png` })
} catch (e) {
  results.push({
    id: 'MD-VOLUME-TREATMENT-LOOP-001',
    status: 'failed',
    observed: String(e)
      .replace(/[a-f0-9-]{36}/g, '[fixture UUID]')
      .slice(0, 700),
  })
} finally {
  await context.close()
  await browser.close()
  fs.writeFileSync(
    `audit-output/local-volume-2026-11-01/treatment-pagination-${phase}.json`,
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Actual local Auth/API/compiled UI and real 1,000-group dataset, no API stubs',
        deviceProfile: device,
        browserEngine: device === 'iphone' ? 'webkit' : 'chromium',
        browserHost: remote ? 'Linux Docker on the same local computer' : 'Windows host',
        physicalDevice: false,
        productionRequestsBlocked: blocked,
        results,
        errors,
      },
      null,
      2
    )
  )
  console.log(results)
  if (results.some((r) => r.status !== 'passed') || errors.length) process.exitCode = 1
}
