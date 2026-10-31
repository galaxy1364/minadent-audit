import { test, expect } from '@playwright/test'
import AxeBuilder from './support/axeBuilder'
import { GATED_RULES, formatViolations, setupA11yScan, settleAndAssertTheme } from './support/a11yGate'

for (const theme of ['light', 'dark'] as const) {
  test(`doctor work and backup panels — ${theme}`, async ({ page }) => {
    await setupA11yScan(page, theme)
    const violations: string[] = []
    for (const [route, button] of [
      ['billing', 'سهم پزشکان'],
      ['settings', 'پشتیبان'],
    ]) {
      await page.goto('/#/' + route)
      await page.getByRole('button', { name: button, exact: true }).click()
      await settleAndAssertTheme(page, theme, route)
      const result = await new AxeBuilder({ page }).withRules(GATED_RULES).analyze()
      violations.push(...formatViolations(`${theme}/${route}`, result.violations))
    }
    expect(violations, violations.join('\n')).toEqual([])
  })
}
