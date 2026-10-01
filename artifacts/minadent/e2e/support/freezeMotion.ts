import type { Page } from '@playwright/test'

/**
 * Freeze motion so axe measures settled colours, not mid-transition ones.
 *
 * MOD-TEST-A11Y-002 surfaces only intermittently: the full-scan gate samples
 * `getComputedStyle` on every visible node, and this app puts
 * `transition-all-smooth` on nearly every interactive element. When a scan
 * lands inside a theme-change or hover transition it reads the *interpolated*
 * colour — a value the user never sees at rest. That produced a one-run-only
 * dark-theme contrast failure that three consecutive clean runs could not
 * reproduce, which is exactly the kind of gate people stop trusting.
 *
 * Disabling transitions for the duration of the scan does not weaken the
 * assertion: contrast is still measured against the element's final resting
 * colour, which is what a user reads. Reduced motion is *not* used for this,
 * because `prefers-reduced-motion` only switches off keyframe animations in
 * this app and leaves transitions running — and it would also change the
 * surface being audited away from what light/dark users actually get.
 */
export async function freezeMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `*, *::before, *::after {
      transition: none !important;
      animation: none !important;
      caret-color: transparent !important;
    }`,
  })
  // One rAF so the style flush has been committed to computed style before
  // axe walks the tree.
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
}