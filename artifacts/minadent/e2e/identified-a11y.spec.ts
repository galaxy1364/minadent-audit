import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'
import AxeBuilder from './support/axeBuilder'

test('MD-UX-003 service drawer category filters have valid group semantics', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await signInWithDemoData(page)
  await page.getByRole('button', { name: 'بخش‌های بیشتر', exact: true }).click()
  const result = await new AxeBuilder({ page })
    .withRules(['aria-required-parent', 'aria-required-children', 'aria-allowed-attr'])
    .analyze()
  expect(result.violations).toEqual([])
  await expect(page.getByRole('group', { name: 'فیلتر دسته‌بندی خدمات', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'جستجوی خدمات', exact: true })).toBeVisible()
})

test('MD-UX-001 filter controls expose native pressed buttons and valid ARIA hierarchy', async ({ page }) => {
  const fixture = await signInWithDemoData(page)
  for (const route of ['appointments', 'billing', 'laboratory', 'implants', `patients/${fixture.ids.patientId}`]) {
    await page.goto('/#/' + route)
    await waitForAppReady(page)
    const result = await new AxeBuilder({ page })
      .withRules(['aria-required-parent', 'aria-required-children', 'aria-allowed-attr'])
      .analyze()
    expect(result.violations, route).toEqual([])
  }
  await page.goto('/#/appointments')
  const today = page.getByRole('button', { name: 'امروز', exact: true })
  await expect(today).toHaveAttribute('aria-pressed', 'true')
  const tomorrow = page.getByRole('button', { name: 'فردا', exact: true })
  await tomorrow.focus()
  await page.keyboard.press('Enter')
  await expect(tomorrow).toHaveAttribute('aria-pressed', 'true')
  await expect(today).toHaveAttribute('aria-pressed', 'false')
})

test('MD-UX-002 seven module searches have explicit accessible labels', async ({ page }) => {
  await signInWithDemoData(page)
  for (const [route, name] of [
    ['insurance', 'جستجوی شرکت‌های بیمه'],
    ['inventory', 'جستجوی انبار'],
    ['prescriptions', 'جستجوی نسخه‌ها'],
    ['radiology', 'جستجوی رادیولوژی'],
    ['staff', 'جستجوی پرسنل'],
    ['waiting-list', 'جستجوی لیست انتظار'],
    ['personal-finance', 'جستجوی مالی شخصی'],
  ]) {
    await page.goto('/#/' + route)
    await waitForAppReady(page)
    await expect(page.getByRole('textbox', { name, exact: true })).toBeVisible()
  }
  await page.goto('/#/insurance')
  await waitForAppReady(page)
  await page.getByText('ادعاها و مطالبات مالی', { exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'جستجوی مطالبات بیمه', exact: true })).toBeVisible()
})
