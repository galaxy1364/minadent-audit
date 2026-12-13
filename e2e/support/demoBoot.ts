import { expect, type Page } from '@playwright/test'

export const DEMO_SEED_VERSION = '2026-11-19-standard-cards-v2'
export const DEMO_PATIENT_ID = '33333333-3333-4333-8333-333333333333'

const CRASH_TEXTS = ['خطا در بارگذاری این بخش', 'بازیابی و پایداری سامانه مینادنت']

export function attachPageErrorCollector(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (err) => {
    errors.push(err?.message || String(err))
  })
  return errors
}

/**
 * Boots the app in sandboxed Demo Mode (`/?demo=1`), waits for initial IndexedDB
 * seeding + single reload to complete, then navigates to the target hash route.
 */
export async function bootDemoRoute(page: Page, hashRoute = '#/'): Promise<void> {
  const normalized = hashRoute.startsWith('#') ? hashRoute : `#${hashRoute}`
  await page.goto(`/?demo=1${normalized}`, { waitUntil: 'domcontentloaded' })

  await page.waitForFunction(
    (expectedVersion) => window.sessionStorage.getItem('minadent-demo-seeded') === expectedVersion,
    DEMO_SEED_VERSION,
    { timeout: 30_000 }
  )

  // Wait for post-seed reload or SPA render to settle cleanly
  await page.waitForLoadState('load')
  if (normalized !== '#/' && page.url().includes('#/') && !page.url().includes(normalized)) {
    await page.evaluate((targetHash) => {
      window.location.hash = targetHash
    }, normalized)
  }

  await page.waitForFunction(
    () => {
      const bodyText = document.body?.innerText?.trim() || ''
      return bodyText.length > 20
    },
    { timeout: 25_000 }
  )
  await page.waitForTimeout(350)
}

export async function assertHealthyRtlRender(page: Page, collectedErrors: string[], routeLabel: string): Promise<void> {
  expect(collectedErrors, `Uncaught pageerror on ${routeLabel}`).toEqual([])

  const bodyText = await page.evaluate(() => document.body?.innerText || '')
  expect(bodyText.trim().length, `Empty page on ${routeLabel}`).toBeGreaterThan(15)

  for (const crash of CRASH_TEXTS) {
    expect(bodyText, `ErrorBoundary triggered on ${routeLabel}`).not.toContain(crash)
  }

  const metrics = await page.evaluate(() => ({
    dir: document.documentElement.dir || document.body.dir || '',
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))

  expect(metrics.dir, `Expected RTL document direction on ${routeLabel}`).toBe('rtl')
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected on ${routeLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth + 4)
}
