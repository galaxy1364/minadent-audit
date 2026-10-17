import { test, expect } from '@playwright/test'
import AxeBuilder from './support/axeBuilder'
import { GATED_RULES, formatViolations, settleAndAssertTheme, setupA11yScan } from './support/a11yGate'

/**
 * MOD-TEST-A11Y-002 | Full WCAG gate, light and dark, across every module.
 *
 * accessibility.spec.ts deliberately runs 11 naming rules only, because it was
 * written when headless Chromium produced contrast false positives. A later
 * scan showed what that scoping had hidden: seven rules failing on all eleven
 * screens — real contrast problems, and interactive controls nested inside
 * other interactive controls. Those are fixed, so the wider rule set is
 * asserted here instead of merely being printed.
 *
 * Both themes are in this gate because `dark:` utilities are *different*
 * colours, not restyled ones: light mode passing says nothing about them. And
 * dark mode only became measurable at all once MOD-FIX-020 made the app honour
 * the saved preference during boot — before that the theme a dark-mode user
 * received had never been rendered by a test.
 *
 * a11y-harness-selftest.spec.ts guards this file: it proves the theme is
 * really applied and that axe really reports violations. Without it, a broken
 * injector or a lost theme would leave this gate green forever.
 *
 * The rule list is pinned rather than "every rule axe knows", on purpose: axe
 * ships new rules in minor releases, and a gate that starts failing because
 * axe added a check nobody reviewed is a gate people learn to ignore.
 */

const SCREENS: Array<{ name: string; path: string }> = [
  { name: 'dashboard', path: '/' },
  { name: 'patients', path: '/patients' },
  { name: 'appointments', path: '/appointments' },
  { name: 'calendar', path: '/calendar' },
  { name: 'treatments', path: '/treatments' },
  { name: 'billing', path: '/billing' },
  { name: 'laboratory', path: '/laboratory' },
  { name: 'implants', path: '/implants' },
  { name: 'reports', path: '/reports' },
  { name: 'settings', path: '/settings' },
  // Every remaining module route in Layout.tsx's routeImports. Auditing only
  // the popular ten left eleven screens unchecked, which is how `role="button"`
  // wrappers survived in Archive, Radiology and Reports in the first place.
  { name: 'insurance', path: '/insurance' },
  { name: 'inventory', path: '/inventory' },
  { name: 'prescriptions', path: '/prescriptions' },
  { name: 'radiology', path: '/radiology' },
  { name: 'staff', path: '/staff' },
  { name: 'waiting-list', path: '/waiting-list' },
  { name: 'archive', path: '/archive' },
  { name: 'personal-finance', path: '/personal-finance' },
  { name: 'sms', path: '/sms' },
  { name: 'reminders', path: '/reminders' },
  { name: 'roadmap', path: '/roadmap' },
]

async function scanAllScreens(page: import('@playwright/test').Page, theme: 'light' | 'dark') {
  const demo = await setupA11yScan(page, theme)
  const targets = [...SCREENS, { name: 'patient-detail', path: '/patients/' + demo.ids.patientId }]
  const failures: string[] = []

  for (const { name, path } of targets) {
    await page.goto('/#' + path)
    await settleAndAssertTheme(page, theme, name)

    const results = await new AxeBuilder({ page }).withRules(GATED_RULES).analyze()
    failures.push(...formatViolations(`[${name}]`, results.violations))
  }

  expect(
    failures,
    `${failures.length} دسترس‌پذیری در حالت ${theme} نقض شد:\n${failures.join('\n')}`,
  ).toEqual([])
}

test.describe('WCAG — full rule set across every module', () => {
  test('light theme', async ({ page }) => {
    test.setTimeout(600_000)
    await scanAllScreens(page, 'light')
  })

  test('dark theme', async ({ page }) => {
    test.setTimeout(600_000)
    await scanAllScreens(page, 'dark')
  })
})