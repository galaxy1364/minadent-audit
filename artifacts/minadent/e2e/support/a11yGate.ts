import type { Page } from '@playwright/test'
import { freezeMotion } from './freezeMotion'
import { signInWithDemoData, stubNetwork, waitForAppReady } from './harness'

/**
 * MOD-TEST-A11Y-006 | One definition of the gate, shared by every scan spec.
 *
 * These three specs had their own copies of the rule list and their own copies
 * of the boot sequence, and that duplication had already cost something: the
 * two flakes found while building this gate were each fixed in one file. A fix
 * applied to a copy is a fix that is silently absent from the others, and the
 * next edit to the rule list would have changed what one gate asserts and not
 * the other. So the rule list and the setup live here, and the specs import
 * them.
 *
 * The rule list stays pinned rather than "everything axe knows": axe ships new
 * rules in minor releases, and a gate that starts failing because axe added a
 * check nobody reviewed is a gate people learn to ignore.
 */

export const GATED_RULES = [
  'color-contrast',
  'landmark-banner-is-top-level',
  'landmark-main-is-top-level',
  'nested-interactive',
  'page-has-heading-one',
  'heading-order',
  'scrollable-region-focusable',
]

/**
 * Boot the app for an accessibility scan in a known theme and prove the theme
 * is the one that got applied.
 *
 * The assertion is the point of the helper. A scan that silently measured the
 * wrong theme is worse than no scan, because it reports green for a theme
 * nobody uses — so a caller cannot opt out of it. That is exactly what the
 * dialogs spec was doing before this existed: it pinned light mode in
 * localStorage and never checked the class landed, so a broken theme boot would
 * have left it scanning dark and reporting success.
 */
export async function setupA11yScan(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((dark) => localStorage.setItem('minadent-dark', String(dark)), theme === 'dark')
  await stubNetwork(page)
  return signInWithDemoData(page)
}

/**
 * Verify the app is actually rendering in `theme` right now, and settle the
 * page for measurement. Call after navigating, not before — the class is
 * applied during boot of the current document.
 */
export async function settleAndAssertTheme(page: Page, theme: 'light' | 'dark', where: string): Promise<void> {
  await waitForAppReady(page)
  await page.waitForTimeout(700)
  await freezeMotion(page)

  const appliedDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
  if (appliedDark !== (theme === 'dark')) {
    throw new Error(
      `${where}: expected ${theme} mode, got ${appliedDark ? 'dark' : 'light'}. ` +
        `A scan of the wrong theme would report green for a theme nobody sees.`
    )
  }
}

/** Render one violation set as stable, readable text for a failure message. */
export function formatViolations(
  prefix: string,
  violations: Array<{ id: string; help: string; nodes: Array<{ target: unknown[]; failureSummary?: string | null }> }>
): string[] {
  return violations.map(
    (v) =>
      `${prefix} ${v.id} — ${v.help}\n` +
      v.nodes
        .map(
          (n) =>
            `    ${n.target.map(String).join(' ')}\n      ${String(n.failureSummary ?? '')
              .replace(/\s+/g, ' ')
              .trim()}`
        )
        .join('\n')
  )
}
