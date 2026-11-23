import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'

test('module searches and reminder settings have persistent accessible names', async ({ page }) => {
  await signInWithDemoData(page)
  for (const [route, name] of [
    ['laboratory', 'جستجوی لابراتوار'],
    ['implants', 'جستجوی پرونده‌های ایمپلنت'],
    ['reminders', 'جستجوی یادآوری‌ها'],
  ]) {
    await page.goto('/#/' + route)
    await waitForAppReady(page)
    const trigger = page.getByTestId('unified-chip-controls-trigger').first()
    await trigger.waitFor({ state: 'visible', timeout: 5000 })
    await trigger.click()
    await expect(page.getByRole('textbox', { name }).first()).toBeVisible()
  }
  await expect(page.getByRole('combobox', { name: 'آستانهٔ هشدار فوری', exact: true })).toBeVisible()
  await page.goto('/#/settings')
  await waitForAppReady(page)
  const clinicTile = page.getByRole('button', { name: /مشخصات کلینیک/ }).first()
  if (await clinicTile.isVisible()) {
    await clinicTile.click()
  }
  const clinicName = page.getByLabel('نام کلینیک', { exact: true })
  await expect(clinicName).toBeVisible()
  await expect(clinicName).toHaveValue(/.+/)
  expect(await clinicName.evaluate((element: HTMLInputElement) => element.labels?.length)).toBe(1)
})
