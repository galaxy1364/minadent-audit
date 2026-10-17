import { test, expect } from '@playwright/test'
import { installStrictNetworkGuard, AUDIT_ORIGIN, type NetworkGuardSession } from './network-guard'

function assertQuiet(session: NetworkGuardSession): void {
  expect(session.violations, 'No network escape attempts / unknown local resources').toEqual([])
  expect(session.unhandledMockRequests, 'No unhandled Supabase mock endpoints').toEqual([])
}

async function getDatabaseNames(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(async () => {
    if (typeof indexedDB.databases !== 'function') {
      throw new Error('indexedDB.databases is unavailable: cannot attest DB isolation')
    }
    return (await indexedDB.databases()).map(db => db.name).filter((n): n is string => !!n)
  })
}

async function assertDemoDbOnly(page: import('@playwright/test').Page): Promise<void> {
  await expect.poll(async () => await getDatabaseNames(page)).toContain('minadent_sandbox_test')
  const names = await getDatabaseNames(page)
  expect(names).not.toContain('minadent')
}

test.describe('Phase A — audit-only demo browser verification', () => {
  test('fresh demo loads synthetic patient and uses only the sandbox database', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/?demo=1`)
    await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toBeVisible()
    await page.goto(`${AUDIT_ORIGIN}/?demo=1#/patients`)
    await expect(page.getByText('محمدی').first()).toBeVisible()
    await assertDemoDbOnly(page)
    assertQuiet(session)
  })

  test('reload does not switch to the production IndexedDB', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/?demo=1#/patients`)
    await expect(page.getByText('محمدی').first()).toBeVisible()
    await assertDemoDbOnly(page)
    await page.reload()
    await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toBeVisible()
    await assertDemoDbOnly(page)
    assertQuiet(session)
  })

  test('navigating clinical modules retains sandbox data and no egress attempts', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/?demo=1`)
    await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toBeVisible()
    const modules = [
      { route: 'patients', marker: 'پرونده' },
      { route: 'treatments', marker: 'درمان' },
      { route: 'billing', marker: 'مالی' },
      { route: 'laboratory', marker: 'لابراتوار' },
    ]
    for (const mod of modules) {
      await page.goto(`${AUDIT_ORIGIN}/?demo=1#/${mod.route}`)
      await expect(page).toHaveURL(new RegExp(`#/${mod.route}$`))
      // Only the main content is considered; a sidebar/menu match is insufficient.
      await expect(page.locator('main').getByText(mod.marker).first()).toBeVisible()
      assertQuiet(session)
    }
    await assertDemoDbOnly(page)
    assertQuiet(session)
  })

  test('leaving demo clears its flag and does not initiate production egress', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/?demo=1`)
    const banner = page.getByRole('status').filter({ hasText: 'حالت نمایشی' })
    await expect(banner).toBeVisible()
    const exit = page.getByRole('button', { name: 'خروج از حالت نمایشی' })
    await expect(exit).toBeVisible()
    await exit.click()
    await expect(banner).toHaveCount(0)
    // This key is taken from the reported implementation; independently
    // verify it against the actual demoMode.ts before executing.
    const flag = await page.evaluate(() => sessionStorage.getItem('minadent-demo-mode'))
    expect(flag).toBeNull()
    // A non-demo bootstrap may attempt production traffic; this is a test
    // FAILURE, not something the guard should silently mark as permitted.
    assertQuiet(session)
  })
})
