import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'

test('module searches and reminder settings have persistent accessible names', async ({ page }) => {
  await signInWithDemoData(page)
  for (const [route, name] of [
    ['treatments', 'جستجوی درمان‌ها'],
    ['laboratory', 'جستجوی سفارش‌های لابراتوار'],
    ['implants', 'جستجوی پرونده‌های ایمپلنت'],
    ['reminders', 'جستجوی یادآوری‌ها'],
  ]) {
    await page.goto('/#/' + route)
    await waitForAppReady(page)
    await expect(page.getByRole('textbox', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('combobox', { name: 'آستانهٔ هشدار فوری', exact: true })).toBeVisible()
  await page.goto('/#/settings')
  await waitForAppReady(page)
  const clinicName = page.getByLabel('نام کلینیک', { exact: true })
  await expect(clinicName).toBeVisible()
  await expect(clinicName).toHaveValue(/.+/)
  expect(await clinicName.evaluate((element: HTMLInputElement) => element.labels?.length)).toBe(1)
})
