import { test, expect } from '@playwright/test'
import { signInWithDemoData } from './support/harness'

for (const width of [320, 390]) {
  test(`all mobile header actions remain inside the screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await signInWithDemoData(page)
    const header = page.getByRole('banner')
    await expect(header.getByRole('button', { name: 'خروج از حساب کاربری', exact: true })).toBeVisible()
    const clipped = await header.locator('button').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const box = button.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && (box.left < -0.5 || box.right > innerWidth + 0.5)
        })
        .map((button) => button.getAttribute('aria-label') || button.textContent?.trim())
    )
    expect(clipped, 'Header buttons must be reachable without clipping').toEqual([])
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const header = document.querySelector('header')!
          const measured = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue('--app-header-measured-h')
          )
          return Math.abs(measured - header.getBoundingClientRect().height)
        })
      )
      .toBeLessThan(1)
  })
}
