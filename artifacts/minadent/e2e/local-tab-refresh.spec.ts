import { test, expect } from '@playwright/test'
import { signInWithDemoData, stubNetwork } from './support/harness'
import { confirmHold } from './support/flow'
import { freezeMotion } from './support/freezeMotion'

for (const offline of [false, true])
  test(`a saved patient appears in another authenticated tab without reloading — ${offline ? 'offline' : 'online'}`, async ({
    page,
    context,
  }) => {
    await signInWithDemoData(page)
    await page.goto('/#/patients')
    const other = await context.newPage()
    await stubNetwork(other)
    await other.goto('/#/patients')
    await other.getByRole('button', { name: 'پذیرش', exact: true }).waitFor()
    await freezeMotion(page)
    await freezeMotion(other)
    // Opening another authenticated tab can revalidate the shared session.
    // Cut connectivity only after both user views are ready again.
    await page.getByRole('button', { name: 'پذیرش', exact: true }).waitFor()
    await other.getByRole('button', { name: 'پذیرش', exact: true }).waitFor()
    if (offline) await context.setOffline(true)
    await page.getByRole('button', { name: 'پذیرش', exact: true }).click()
    await page.getByPlaceholder('نام', { exact: true }).fill('آزمون دو تب')
    await page.getByPlaceholder('نام خانوادگی').fill('محلی')
    await page.getByPlaceholder('کد ملی').fill('0099999999')
    await page.getByPlaceholder('09xxxxxxxxx').fill('09000000000')
    await page.getByRole('button', { name: 'پیش‌نمایش و تایید', exact: true }).click()
    await confirmHold(page, 'patients')
    await expect(other.getByText('آزمون دو تب محلی', { exact: true }).first()).toBeVisible()
    await other.close()
  })

test('an offline preload error does not discard the already rendered app by reloading', async ({ page, context }) => {
  await page.goto('/')
  await page.locator('input[type=password]').waitFor()
  await context.setOffline(true)
  expect(await page.evaluate(() => navigator.onLine)).toBe(false)
  let navigations = 0
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations++
  })
  await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError')))
  // Observe the negative navigation condition, including the old asynchronous reload.
  await page.waitForTimeout(700)
  expect(navigations).toBe(0)
  await expect(page.locator('input[type=password]')).toBeVisible()
})
