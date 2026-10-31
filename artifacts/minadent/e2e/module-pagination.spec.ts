import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'
import { buildClinicalCapacityBatch } from './support/clinicalCapacity'

test('linked clinical lists stay bounded and every page remains reachable', async ({ page }) => {
  test.setTimeout(180000)
  const fixture = await signInWithDemoData(page)
  await seed(page, buildClinicalCapacityBatch(fixture, 0, 1000, new Date().toISOString()))
  for (const [route, tab, label] of [
    ['billing', '', 'پرداخت‌ها'],
    ['billing', 'چک‌ها', 'چک‌ها'],
    ['billing', 'طرح‌های قسطی', 'طرح‌های قسطی'],
    ['laboratory', '', 'سفارش‌های لابراتوار'],
    ['implants', '', 'پرونده‌های ایمپلنت'],
    ['reminders', '', 'یادآوری‌ها'],
  ]) {
    await page.goto('/#/' + route)
    await waitForAppReady(page)
    if (tab) await page.getByRole('button', { name: tab, exact: true }).click()
    const pager = page.getByRole('navigation', { name: `صفحه‌بندی ${label}`, exact: true })
    await expect(pager).toBeVisible()
    const visibleNames = async () => [
      ...new Set((await page.getByRole('main').innerText()).match(/آزمون مرتبط\s+\d{5}/g) || []),
    ]
    const first = await visibleNames()
    expect(first.length).toBeGreaterThan(0)
    expect(first.length, label).toBeLessThanOrEqual(50)
    await pager.getByRole('button', { name: `صفحه بعدی ${label}`, exact: true }).click()
    await expect.poll(visibleNames).not.toEqual(first)
    expect((await visibleNames()).length, label).toBeLessThanOrEqual(50)
  }
})
