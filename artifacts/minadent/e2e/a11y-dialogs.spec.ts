import { test, expect } from '@playwright/test'
import AxeBuilder from './support/axeBuilder'
import { freezeMotion } from './support/freezeMotion'
import { signInWithDemoData, stubNetwork, waitForAppReady } from './support/harness'

/**
 * MOD-TEST-A11Y-006 | Accessibility inside opened dialogs.
 *
 * a11y-full-scan.spec.ts only ever sees each page's resting state. Every modal
 * in this app is mounted on demand, so a wizard with a nested interactive
 * control would pass that gate and still be a real bug the moment a clinician
 * opened it — and the wizards are where the density is: payment entry, the
 * new-patient form, the appointment flow.
 *
 * The gate below opens the dialogs it can reach by accessible name and runs
 * the same rules on whatever came up. It asserts a minimum number of dialogs
 * were actually opened, so renaming one button cannot quietly turn this file
 * into a no-op that passes forever.
 */

const GATED_RULES = [
  'color-contrast',
  'landmark-banner-is-top-level',
  'landmark-main-is-top-level',
  'nested-interactive',
  'page-has-heading-one',
  'heading-order',
  'scrollable-region-focusable',
]

/** Each entry names a control to press and the dialog it should produce. */
const OPENERS: Array<{ screen: string; path: string; opener: RegExp; expectDialog: boolean }> = [
  { screen: 'appointments', path: '/appointments', opener: /نوبت جدید|ثبت نوبت|نوبت‌دهی جدید/, expectDialog: true },
  { screen: 'appointments', path: '/appointments', opener: /^نوبت /, expectDialog: true },
  { screen: 'patients', path: '/patients', opener: /بیمار جدید|ثبت بیمار|افزودن بیمار/, expectDialog: true },
  { screen: 'billing', path: '/billing', opener: /پرداخت|ثبت پرداخت/, expectDialog: true },
  { screen: 'billing', path: '/billing', opener: /طرح قسطی جدید/, expectDialog: true },
  { screen: 'staff', path: '/staff', opener: /کارمند جدید|افزودن|ثبت/, expectDialog: true },
  { screen: 'inventory', path: '/inventory', opener: /افزودن|ثبت|جدید/, expectDialog: true },
  { screen: 'laboratory', path: '/laboratory', opener: /سفارش|لابراتوار جدید/, expectDialog: true },
]

test.describe('WCAG — dialogs and wizards', () => {
  test('opened dialogs stay accessible', async ({ page }) => {
    test.setTimeout(600_000)
    await page.addInitScript(() => localStorage.setItem('minadent-dark', 'false'))
    await stubNetwork(page)
    await signInWithDemoData(page)

    const failures: string[] = []
    let opened = 0
    const skipped: string[] = []

    for (const { screen, path, opener, expectDialog } of OPENERS) {
      await page.goto('/#' + path)
      await waitForAppReady(page)

      // `count()` resolves immediately, so the previous version of this loop
      // read it right after navigation and reported "no button matching …"
      // whenever a screen needed a beat longer to hydrate its demo data. That
      // made the whole gate depend on machine speed: one cold run opened 2
      // dialogs and failed the >= 3 assertion, while the next two passed.
      // Waiting for the control itself is the honest condition to assert.
      const button = page.getByRole('button', { name: opener }).first()
      const isVisible = await button
        .waitFor({ state: 'visible', timeout: 20_000 })
        .then(() => true)
        .catch(() => false)
      if (!isVisible) {
        skipped.push(`${screen}: no visible button matching ${opener}`)
        continue
      }
      await button.click()

      const dialog = page.getByRole('dialog').first()
      const hasDialog = await dialog
        .waitFor({ state: 'visible', timeout: 15_000 })
        .then(() => true)
        .catch(() => false)
      if (!hasDialog && expectDialog) {
        skipped.push(`${screen}: pressed ${opener} but no dialog appeared`)
        continue
      }
      opened++

      await freezeMotion(page)
      const results = await new AxeBuilder({ page }).withRules(GATED_RULES).analyze()
      for (const v of results.violations) {
        failures.push(
          `[${screen} after ${opener}] ${v.id} — ${v.help}\n` +
            v.nodes
              .map((n) => `    ${n.target.map(String).join(' ')}\n      ${String(n.failureSummary ?? '').replace(/\s+/g, ' ').trim()}`)
              .join('\n'),
        )
      }
    }

    // A gate that quietly stopped opening anything is worse than no gate.
    expect(opened, `no dialog was opened at all. skipped:\n${skipped.join('\n')}`).toBeGreaterThanOrEqual(3)
    expect(
      failures,
      `${failures.length} نقض دسترس‌پذیری در مودال‌ها:\n${failures.join('\n')}`,
    ).toEqual([])
  })
})