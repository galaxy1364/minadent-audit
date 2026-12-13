import { test, expect } from '@playwright/test'
import { attachPageErrorCollector, bootDemoRoute, assertHealthyRtlRender } from './support/demoBoot'

const ALL_ROUTES = [
  '#/',
  '#/appointments',
  '#/patients',
  '#/treatments',
  '#/billing',
  '#/reminders',
  '#/laboratory',
  '#/implants',
  '#/doctor-shares',
  '#/reports',
  '#/staff',
  '#/insurance',
  '#/inventory',
  '#/prescriptions',
  '#/radiology',
  '#/waiting-list',
  '#/archive',
  '#/sms',
  '#/roadmap',
  '#/calendar',
  '#/personal-finance',
  '#/settings',
  '#/waiting-room',
  '#/book',
]

test.describe('All-Modules App Sweep (Desktop + Mobile RTL, Overflow, Crash-Free)', () => {
  test('renders every module cleanly without page errors, ErrorBoundary crashes, or severe overflow', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    await bootDemoRoute(page, '#/')

    for (const route of ALL_ROUTES) {
      await page.evaluate((r) => {
        window.location.hash = r
      }, route)
      await page.waitForTimeout(350)
      await assertHealthyRtlRender(page, errors, route)
    }

    // Verify upgraded Observability / Telemetry tab inside Settings
    await page.evaluate(() => {
      window.location.hash = '#/settings'
    })
    await page.waitForTimeout(400)
    const errLogTab = page.getByRole('button', { name: /گزارش خطاها/ }).first()
    await expect(errLogTab).toBeVisible()
    await errLogTab.click()
    await page.waitForTimeout(250)

    const settingsText = await page.evaluate(() => document.body.innerText)
    expect(settingsText).toContain('دانلود بسته عیب‌یابی')
    expect(settingsText).toContain('پاک‌سازی')
  })
})
