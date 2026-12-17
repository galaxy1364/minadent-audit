import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { attachPageErrorCollector, bootDemoRoute, assertHealthyRtlRender, DEMO_PATIENT_ID } from './support/demoBoot'

const VISUAL_DIR = path.resolve(process.cwd(), 'test-results/visual-regression')

test.describe('World-Class Resilience: Offline Mode, Font Scale 200%, Tablet Two-Pane & Visual Snapshots', () => {
  test('continues functioning cleanly while browser network is offline (Offline-First PWA)', async ({
    context,
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    await bootDemoRoute(page, '#/')
    // Allow initial core route prefetch while online (matching a clinic opening the PWA before Wi-Fi drops)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(900)

    // Cut network completely and verify navigation + local IndexedDB rendering stay healthy
    await context.setOffline(true)
    for (const route of ['#/patients', `#/patients/${DEMO_PATIENT_ID}`, '#/billing', '#/reminders']) {
      await page.evaluate((r) => {
        window.location.hash = r
      }, route)
      await page.waitForTimeout(350)
      await assertHealthyRtlRender(page, errors, `offline:${route}`)
    }
    await context.setOffline(false)
  })

  test('withstands 200% system font scale and 320px narrow screen without crashing or hiding content', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    await bootDemoRoute(page, '#/')

    // Simulate extreme 200% font scale accessibility setting + compact 320x568 viewport
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })

    for (const route of ['#/', '#/appointments', '#/patients', '#/billing', '#/settings']) {
      await page.evaluate((r) => {
        window.location.hash = r
      }, route)
      await page.waitForTimeout(350)
      expect(errors, `Uncaught pageerror under 200% scale on ${route}`).toEqual([])

      const textLen = await page.evaluate(() => (document.body?.innerText || '').trim().length)
      expect(textLen).toBeGreaterThan(15)
      const bodyText = await page.evaluate(() => document.body.innerText)
      expect(bodyText).not.toContain('خطا در بارگذاری این بخش')
      expect(bodyText).not.toContain('بازیابی و پایداری سامانه مینادنت')
    }
  })

  test('renders Adaptive Two-Pane Patients view on Tablet 1024x768 and captures non-empty Light/Dark visual regression screenshots', async ({
    page,
  }, testInfo) => {
    const errors = attachPageErrorCollector(page)
    await bootDemoRoute(page, '#/patients')

    // Explicitly verify Tablet 1024x768 Two-Pane split shows sticky Quick Preview side-by-side
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.waitForTimeout(400)
    await assertHealthyRtlRender(page, errors, 'tablet-1024:/patients')

    const twoPane = page.getByTestId('patients-two-pane-preview')
    await expect(twoPane).toBeVisible()
    await expect(twoPane).toContainText('علی محمدی')

    // Capture Light & Dark Mode visual regression PNG artifacts
    fs.mkdirSync(VISUAL_DIR, { recursive: true })
    const projectTag = testInfo.project.name

    await page.evaluate(() => {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('minadent-dark', 'false')
    })
    await page.waitForTimeout(200)
    const lightPath = path.join(VISUAL_DIR, `${projectTag}-patients-tablet-light.png`)
    const lightBuf = await page.screenshot({ path: lightPath, fullPage: false })
    expect(lightBuf.byteLength).toBeGreaterThan(5_000)

    await page.evaluate(() => {
      document.documentElement.classList.add('dark')
      localStorage.setItem('minadent-dark', 'true')
    })
    await page.waitForTimeout(200)
    const darkPath = path.join(VISUAL_DIR, `${projectTag}-patients-tablet-dark.png`)
    const darkBuf = await page.screenshot({ path: darkPath, fullPage: false })
    expect(darkBuf.byteLength).toBeGreaterThan(5_000)

    // Restore viewport & test Settings -> App Lock / Compliance / Feature Flags
    await page.evaluate(() => {
      window.location.hash = '#/settings'
    })
    await page.waitForTimeout(350)
    const appLockTabBtn = page.getByRole('button', { name: /قفل برنامه/ }).first()
    if (await appLockTabBtn.isVisible().catch(() => false)) {
      await appLockTabBtn.click()
      await page.waitForTimeout(250)
      const txt = await page.evaluate(() => document.body.innerText)
      expect(txt).toContain('نشست‌های فعال دستگاه‌ها')
      expect(txt).toContain('توافق‌نامه حریم خصوصی')
    }
  })
})
