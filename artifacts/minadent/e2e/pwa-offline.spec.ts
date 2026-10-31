import { test, expect } from '@playwright/test'
import { probeWorkerOfflineCapability } from './support/workerCapability'

test.use({ serviceWorkers: 'allow' })

test('the actual service worker reopens the signed-out app after a real network disconnect', async ({
  page,
  context,
  browserName,
}) => {
  if (browserName === 'webkit') {
    const capability = await probeWorkerOfflineCapability(context)
    await test.info().attach('independent-worker-offline-capability', {
      body: JSON.stringify(capability),
      contentType: 'application/json',
    })
    test.skip(
      !capability.supported,
      'The engine fails offline reload even with an independent constant-response worker. This app scenario remains blocked; actual Safari/device verification is required.'
    )
  }
  await page.goto('/')
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        const controlled = () => {
          if (!navigator.serviceWorker.controller) return
          navigator.serviceWorker.removeEventListener('controllerchange', controlled)
          resolve()
        }
        navigator.serviceWorker.addEventListener('controllerchange', controlled)
        controlled()
      })
    }
  })
  // Warm the versioned application chunks under the controlling worker.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match('/index.html')))).toBe(true)
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('input[type="password"]')).toBeVisible({ timeout: 15000 })
  expect(await page.evaluate(() => navigator.onLine)).toBe(false)
  expect(await page.evaluate(() => localStorage.getItem('minadent_cached_profile'))).toBeNull()
})
