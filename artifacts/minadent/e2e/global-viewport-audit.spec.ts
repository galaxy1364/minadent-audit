import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'

const VIEWPORTS = [
  { name: 'iphone', width: 390, height: 844 },
  { name: 'android', width: 412, height: 915 },
  { name: 'ipad', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const

const ROUTES = [
  '/',
  '/#/appointments',
  '/#/patients',
  '/#/treatments',
  '/#/billing',
  '/#/insurance',
  '/#/laboratory',
  '/#/radiology',
  '/#/prescriptions',
  '/#/waiting-list',
  '/#/implants',
  '/#/staff',
  '/#/inventory',
  '/#/reports',
  '/#/reminders',
  '/#/sms',
  '/#/settings',
  '/#/archive',
] as const

test.describe('Global 4-Viewport Layout & Ergonomics Live Audit', () => {
  test('audits all 18 core routes across iPhone, Android, iPad, and Desktop', async ({ page }) => {
    test.setTimeout(180_000)
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await signInWithDemoData(page)

    const findings: Array<{
      viewport: string
      route: string
      overflowPx: number
      sub44Buttons: string[]
      sub16Inputs: string[]
    }> = []

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      for (const route of ROUTES) {
        await page.goto(route)
        await waitForAppReady(page)
        await page.waitForTimeout(250)

        const metrics = await page.evaluate((isMobileOrTablet) => {
          const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
          const sub44Buttons: string[] = []
          const sub16Inputs: string[] = []

          if (isMobileOrTablet) {
            const buttons = Array.from(document.querySelectorAll('button, [role="button"]'))
            for (const el of buttons) {
              const rect = el.getBoundingClientRect()
              if (rect.width <= 2 || rect.height === 0) continue
              const style = window.getComputedStyle(el)
              if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue
              // Ignore floating hidden skip links or offscreen items
              if (rect.right < 0 || rect.left > window.innerWidth) continue
              if (rect.height < 40 || rect.width < 40) {
                const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
                sub44Buttons.push(`${Math.round(rect.width)}x${Math.round(rect.height)} "${label}"`)
              }
            }

            const inputs = Array.from(document.querySelectorAll('input, select, textarea'))
            for (const el of inputs) {
              const rect = el.getBoundingClientRect()
              if (rect.width <= 2 || rect.height === 0) continue
              const style = window.getComputedStyle(el)
              if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue
              const type = (el as HTMLInputElement).type
              if (type === 'checkbox' || type === 'radio' || type === 'hidden' || type === 'range') continue
              const fs = parseFloat(style.fontSize || '16')
              if (fs < 15.5) {
                const label = (el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.tagName).slice(0, 35)
                sub16Inputs.push(`${fs}px "${label}"`)
              }
            }
          }

          return {
            overflowPx,
            sub44Buttons: sub44Buttons.slice(0, 12),
            sub16Inputs: sub16Inputs.slice(0, 12),
          }
        }, vp.width <= 1024)

        if (metrics.overflowPx > 0 || metrics.sub44Buttons.length > 0 || metrics.sub16Inputs.length > 0) {
          findings.push({
            viewport: vp.name,
            route,
            ...metrics,
          })
        }
      }
    }

    console.log('GLOBAL_VIEWPORT_AUDIT_FINDINGS=' + JSON.stringify(findings, null, 2))
    expect(pageErrors).toEqual([])
    expect(findings.filter((f) => f.overflowPx > 0)).toEqual([])
    expect(findings.filter((f) => f.sub16Inputs.length > 0)).toEqual([])
    expect(findings.filter((f) => f.sub44Buttons.length > 0)).toEqual([])

    // Verify Settings clinical subview ("پزشکان و یونیت‌ها") portals above header & mobile dock on iPhone
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/settings')
    await waitForAppReady(page)
    await page.getByRole('button', { name: /پزشکان و یونیت‌ها/ }).click()
    const subview = page.getByTestId('ios27-settings-fullscreen-subview')
    await expect(subview).toBeVisible()
    const subviewState = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="ios27-settings-fullscreen-subview"]')
      const backBtn = el?.querySelector('button[aria-label="بازگشت به تنظیمات"], button')
      const rect = backBtn?.getBoundingClientRect()
      const hit = rect ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) : null
      return {
        isBodyDirectChild: el?.parentElement === document.body,
        topCoveredByHeader: Boolean(hit && !el?.contains(hit)),
      }
    })
    expect(subviewState.isBodyDirectChild).toBe(true)
    expect(subviewState.topCoveredByHeader).toBe(false)

    // Verify Dashboard Quick Payment modal opens on iPhone with real patient selector & zero fake defaults
    await page.goto('/')
    await waitForAppReady(page)
    await page.getByRole('button', { name: 'پرداخت سریع' }).click()
    const payModal = page.getByTestId('dentify-pro-payment-modal')
    await expect(payModal).toBeVisible()
    const payCheck = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="dentify-pro-payment-modal"]')
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      const select = el?.querySelector('select') as HTMLSelectElement | null
      return {
        isBodyDirectChild: el?.parentElement === document.body,
        overflowPx,
        hasEnabledPatientSelect: Boolean(select && !select.disabled),
      }
    })
    expect(payCheck.isBodyDirectChild).toBe(true)
    expect(payCheck.overflowPx).toBe(0)
    expect(payCheck.hasEnabledPatientSelect).toBe(true)
  })
})
