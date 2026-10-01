import { test, expect } from '@playwright/test'
import AxeBuilder from './support/axeBuilder'
import { signInWithDemoData, stubNetwork, waitForAppReady } from './support/harness'

/**
 * MOD-TEST-A11Y-005 | Can this harness actually fail?
 *
 * A green accessibility gate is only worth anything if the harness is capable
 * of reporting red. Two things can silently break that: the injected axe
 * script failing to load, and the forced dark class not landing. Either one
 * turns every a11y test into a no-op that passes forever.
 *
 * So: break the page on purpose and require the gate to notice.
 */

test('dark mode actually applies on boot, and axe can still see', async ({ page }) => {
  test.setTimeout(180_000)
  // Only the stored preference — no manual class manipulation. The app is
  // responsible for honouring this on load; before MOD-FIX-020 it did not.
  await page.addInitScript(() => localStorage.setItem('minadent-dark', 'true'))
  await stubNetwork(page)
  await signInWithDemoData(page)
  await page.goto('/#/settings')
  await waitForAppReady(page)
  await page.waitForTimeout(500)

  expect(
    await page.evaluate(() => document.documentElement.classList.contains('dark')),
    'saved dark preference was not applied to <html> during boot',
  ).toBe(true)

  // Prove the app is already clean under the rule we are about to break.
  const before = await new AxeBuilder({ page }).withRules(['button-name']).analyze()
  expect(before.violations, 'baseline should be clean before we sabotage it').toEqual([])

  // Now sabotage it and require detection. The control has to carry no
  // accessible name at all — an earlier version of this test used a "×"
  // glyph, which axe correctly accepted as the name, and the test failed for
  // the right reason: the sabotage was too weak, not the gate being inert.
  await page.evaluate(() => {
    const bad = document.createElement('button')
    bad.className = 'a11y-selftest-sabotage'
    document.getElementById('main-content')?.prepend(bad)
  })

  const after = await new AxeBuilder({ page }).withRules(['button-name']).analyze()
  expect(
    after.violations.map((v) => v.id),
    'axe failed to notice a button with no accessible name — the a11y gate is inert',
  ).toContain('button-name')
})