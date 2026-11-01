import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

for (const theme of ['light', 'dark'] as const)
  for (const width of [320, 390, 1280])
    test(`MD-UX-007 complete financial summary values: ${theme} ${width}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 })
      await page.addInitScript((dark) => localStorage.setItem('minadent-dark', String(dark)), theme === 'dark')
      const fixture = await signInWithDemoData(page)
      await seed(page, {
        payments: [{ ...fixture.rows.payments[0], amount: 987654321000, status: 'completed' }],
      })
      await page.goto('/#/billing')
      await freezeMotion(page)
      const rail = page.getByRole('region', { name: /^ردیف کارت‌های خلاصه/ }).first()
      const value = rail.getByText('۹۸۷,۶۵۴,۳۲۱,۰۰۰ ت', { exact: true }).first()
      await expect(value).toBeVisible()
      await value.scrollIntoViewIfNeeded()
      const bounds = await value.evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        documentWidth: document.documentElement.scrollWidth,
        viewport: innerWidth,
      }))
      await testInfo.attach('financial-value-bounds', { body: JSON.stringify(bounds), contentType: 'application/json' })
      expect(bounds.clientWidth).toBeGreaterThan(0)
      expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.clientWidth + 1)
      expect(bounds.documentWidth).toBeLessThanOrEqual(bounds.viewport + 1)
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
    })
