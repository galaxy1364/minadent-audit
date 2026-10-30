import { test, expect } from '@playwright/test'

/**
 * MOD-DEMO-003 | Demo mode has to actually work on a phone, and has to be
 * provably harmless.
 *
 * The unit tests in `demoMode.test.ts` check the guard in isolation. This
 * checks it through the real app: real React mount, real Dexie, real login
 * gate, real pages.
 *
 * The assertion that matters is the negative one — that not one request to the
 * real clinic project left the browser. A demo mode that quietly worked while
 * still syncing to production would be worse than no demo mode at all, because
 * it would look safe.
 */

const isBackendRequest = (url: string) => /^https:\/\/[^/]+\.supabase\.co\//.test(url)

test.describe('demo mode (?demo=1)', () => {
  test('shows the invented clinic without any credential prompt', async ({ page }) => {
    // No stubbing here at all: the point is that the app's own guard is what
    // keeps it off the network.
    const escaped: string[] = []
    page.on('request', (req) => {
      if (isBackendRequest(req.url())) escaped.push(req.url())
    })

    await page.goto('/?demo=1')

    // Seeding reloads the page once; wait past that before judging.
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1500)

    expect(escaped, 'no request may reach the real Supabase project').toEqual([])

    // The banner makes the mode unmistakable. Located by role rather than by
    // its text: the phrase also appears in the exit button, so a text locator
    // here matches two elements.
    await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toBeVisible({
      timeout: 20_000,
    })

    // And the fixture patient is actually on screen, which is the whole point
    // — an empty app would prove nothing about layout. The default landing
    // screen is the dashboard, which shows counters rather than names, so the
    // patient list is where the seeded row is visible.
    await page.goto('/?demo=1#/patients')
    await expect(page.getByText('محمدی').first()).toBeVisible({ timeout: 20_000 })
  })

  test('never contacts the real project while browsing several modules', async ({ page }) => {
    const escaped: string[] = []
    page.on('request', (req) => {
      if (isBackendRequest(req.url())) escaped.push(req.url())
    })

    await page.goto('/?demo=1')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1500)

    for (const route of ['patients', 'treatments', 'billing', 'lab']) {
      await page.goto(`/?demo=1#/${route}`)
      await page.waitForTimeout(900)
    }

    expect(escaped, 'browsing modules in demo mode must stay local').toEqual([])
  })

  test('is off by default, so a normal visit is unaffected', async ({ page }) => {
    const escaped: string[] = []
    page.on('request', (req) => {
      if (isBackendRequest(req.url())) escaped.push(req.url())
    })

    await page.goto('/')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1200)

    // Without ?demo=1 the app is a normal app and talks to the real backend.
    // A signed-out app makes no clinical requests. Normal mode is proven by
    // requiring real credentials rather than inventing a demo session.
    await expect(page.locator('input[type="password"]')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('minadent-demo-auth'))).toBeNull()
    await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toHaveCount(0)
  })
})
