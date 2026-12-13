import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import {
  attachPageErrorCollector,
  bootDemoRoute,
  assertHealthyRtlRender,
  DEMO_PATIENT_ID,
} from './support/demoBoot'

const AXE_SCRIPT_PATH = path.resolve(process.cwd(), 'node_modules/axe-core/axe.min.js')

test.describe('Daily Clinical Workflow E2E (Appointments -> PatientDetail -> Payment -> Reminder)', () => {
  test('executes live clinic flow from Dashboard through PatientDetail history, payment collection, and reminder creation', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)

    // 1. Dashboard loads cleanly in RTL demo mode
    await bootDemoRoute(page, '#/')
    await assertHealthyRtlRender(page, errors, 'Dashboard (#/)')

    // 2. Navigate to Appointments and verify live appointment workflow
    await page.evaluate(() => {
      window.location.hash = '#/appointments'
    })
    await page.waitForTimeout(450)
    await assertHealthyRtlRender(page, errors, 'Appointments (#/appointments)')

    // Open New Appointment wizard & confirm it renders without errors, then close cleanly
    const newApptBtn = page.getByRole('button', { name: /ثبت نوبت جدید|نوبت جدید/ }).first()
    if (await newApptBtn.isVisible().catch(() => false)) {
      await newApptBtn.click()
      await page.waitForTimeout(350)
      const overlay = page.locator('.app-modal-overlay').first()
      await expect(overlay).toBeVisible()
      const closeBtn = overlay.locator('button[aria-label*="بستن"], button:has(svg)').first()
      await closeBtn.click()
      await expect(page.locator('.app-modal-overlay')).toHaveCount(0)
    }

    // 3. Navigate to Patients & open seeded PatientDetail ("علی محمدی")
    await page.evaluate((pid) => {
      window.location.hash = `#/patients/${pid}`
    }, DEMO_PATIENT_ID)
    await page.waitForTimeout(550)
    await assertHealthyRtlRender(page, errors, `PatientDetail (#/patients/${DEMO_PATIENT_ID})`)

    const main = page.locator('main')
    await expect(main).toContainText('علی محمدی')
    const detailBody = await main.innerText()
    expect(detailBody).not.toContain('دکتر مهدی امیری')

    // 4. Switch across key PatientDetail tabs using scoped tablist (never hitting desktop sidebar)
    const patientTabs = page.getByTestId('bolt-patient-tabs')
    await expect(patientTabs).toBeVisible()
    for (const tabLabel of ['نوبت', 'پرداخت', 'سفته', 'یادآوری', 'درمان']) {
      const tabBtn = patientTabs.getByRole('button', { name: tabLabel }).first()
      await tabBtn.scrollIntoViewIfNeeded()
      await tabBtn.click()
      await page.waitForTimeout(250)
    }

    // 5. On Treatments tab, click 1-tap "دریافت وجه" button inside main
    const collectBtn = main.getByRole('button', { name: /دریافت وجه/ }).first()
    await expect(collectBtn).toBeVisible()
    await collectBtn.scrollIntoViewIfNeeded()
    await collectBtn.click()
    await page.waitForTimeout(400)

    const paymentModal = page.locator('.app-modal-overlay').last()
    await expect(paymentModal).toBeVisible()

    // Enter amount & activate inline follow-up reminder preset
    const amountInput = paymentModal.locator('input[inputmode="numeric"], input[placeholder*="مبلغ"]').first()
    if (await amountInput.isVisible().catch(() => false)) {
      await amountInput.fill('250000')
    }

    const reminderToggle = paymentModal.getByText(/تنظیم یادآوری پیگیری/).first()
    if (await reminderToggle.isVisible().catch(() => false)) {
      await reminderToggle.scrollIntoViewIfNeeded()
      await reminderToggle.click()
      await page.waitForTimeout(200)
      const plus7Btn = paymentModal.getByRole('button', { name: /\+۷ روز|\+7/ }).first()
      if (await plus7Btn.isVisible().catch(() => false)) {
        await plus7Btn.click()
      }
    }

    const submitPayBtn = paymentModal.locator('button[type="submit"]').first()
    await expect(submitPayBtn).toBeVisible()
    await submitPayBtn.scrollIntoViewIfNeeded()
    await submitPayBtn.click()
    await page.waitForTimeout(600)

    // 6. Visit Reminders page & verify clean rendering
    await page.evaluate(() => {
      window.location.hash = '#/reminders'
    })
    await page.waitForTimeout(450)
    await assertHealthyRtlRender(page, errors, 'Reminders (#/reminders)')
  })

  test('passes automated axe-core WCAG accessibility check with 0 critical violations across core routes', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    const axeSource = fs.readFileSync(AXE_SCRIPT_PATH, 'utf8')
    await bootDemoRoute(page, '#/')

    const routesToAudit = ['#/', '#/appointments', '#/patients', '#/billing', '#/reminders']
    for (const route of routesToAudit) {
      await page.evaluate((r) => {
        window.location.hash = r
      }, route)
      await page.waitForTimeout(450)
      await assertHealthyRtlRender(page, errors, `axe:${route}`)

      await page.addScriptTag({ content: axeSource })
      const results = await page.evaluate(async () => {
        const w = window as unknown as {
          axe: {
            run: (
              doc: Document,
              opts: Record<string, unknown>
            ) => Promise<{ violations: Array<{ id: string; impact?: string; description: string }> }>
          }
        }
        return w.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
        })
      })

      const critical = results.violations.filter((v) => v.impact === 'critical')
      expect(
        critical,
        `Critical axe-core violations on ${route}: ${JSON.stringify(critical.map((c) => c.id))}`
      ).toEqual([])
    }
  })
})
