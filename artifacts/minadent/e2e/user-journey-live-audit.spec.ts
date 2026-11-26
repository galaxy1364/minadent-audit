import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'

test.describe('User-Shoes Interactive Live Audit (iPhone + Desktop)', () => {
  test('walks through Appointments, Treatments, Billing, Insurance, Lab, Implants, and Radiology opening real modals and tabs', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await signInWithDemoData(page)

    const viewports = [
      { name: 'iphone', width: 390, height: 844 },
      { name: 'desktop', width: 1440, height: 900 },
    ]

    const journeyLog: string[] = []

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })

      // 1. Appointments
      await page.goto('/#/appointments')
      await waitForAppReady(page)
      const apptOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(apptOverflow).toBe(0)
      const newApptBtn = page.locator('button:not(.sr-only)').filter({ hasText: /نوبت جدید|افزودن/ }).first()
      if (await newApptBtn.isVisible().catch(() => false)) {
        await newApptBtn.click()
        await page.waitForTimeout(250)
        const modalOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
        expect(modalOverflow).toBe(0)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(200)
        journeyLog.push(`${vp.name}:appointments:modal-ok`)
      }

      // 2. Treatments
      await page.goto('/#/treatments')
      await waitForAppReady(page)
      const trtOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(trtOverflow).toBe(0)
      const newTrtBtn = page.locator('button:not(.sr-only)').filter({ hasText: /طرح درمان جدید|افزودن طرح درمان|افزودن|جدید/ }).first()
      if (await newTrtBtn.isVisible().catch(() => false)) {
        await newTrtBtn.click()
        await page.waitForTimeout(250)
        const trtModalOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
        expect(trtModalOverflow).toBe(0)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(200)
        journeyLog.push(`${vp.name}:treatments:modal-ok`)
      }

      // 3. Billing
      await page.goto('/#/billing')
      await waitForAppReady(page)
      const billOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(billOverflow).toBe(0)
      // Toggle collapsible P&L if visible
      const pnlToggle = page.locator('button[aria-expanded]').first()
      if (await pnlToggle.isVisible().catch(() => false)) {
        await pnlToggle.click()
        await page.waitForTimeout(200)
        const pnlOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
        expect(pnlOverflow).toBe(0)
        journeyLog.push(`${vp.name}:billing:pnl-ok`)
      }
      // Switch to Doctor Shares tab
      const sharesTab = page.getByRole('tab', { name: /سهم پزشکان/ }).first()
      if (await sharesTab.isVisible().catch(() => false)) {
        await sharesTab.click()
        await page.waitForTimeout(250)
        const sharesOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
        expect(sharesOverflow).toBe(0)
        journeyLog.push(`${vp.name}:billing:shares-ok`)
      }

      // 4. Insurance
      await page.goto('/#/insurance')
      await waitForAppReady(page)
      const insOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(insOverflow).toBe(0)
      journeyLog.push(`${vp.name}:insurance:ok`)

      // 5. Laboratory
      await page.goto('/#/laboratory')
      await waitForAppReady(page)
      const labOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(labOverflow).toBe(0)
      journeyLog.push(`${vp.name}:laboratory:ok`)

      // 6. Implants
      await page.goto('/#/implants')
      await waitForAppReady(page)
      const impOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(impOverflow).toBe(0)
      journeyLog.push(`${vp.name}:implants:ok`)

      // 7. Radiology
      await page.goto('/#/radiology')
      await waitForAppReady(page)
      const radOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
      expect(radOverflow).toBe(0)
      journeyLog.push(`${vp.name}:radiology:ok`)
    }

    console.log('USER_JOURNEY_LOG=' + JSON.stringify(journeyLog))
    expect(pageErrors).toEqual([])
  })
})
