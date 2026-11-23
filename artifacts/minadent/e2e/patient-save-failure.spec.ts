import { test, expect } from '@playwright/test'
import { signInWithDemoData } from './support/harness'

test('a failed patient write stays retryable and never announces success', async ({ page }) => {
  await signInWithDemoData(page)
  await page.goto('/#/patients')
  await page.getByRole('button', { name: /افزودن بیمار جدید|پذیرش بیمار جدید/ }).first().click()
  await page.getByPlaceholder('نام', { exact: true }).fill('آزمون خطای ذخیره')
  await page.getByPlaceholder('نام خانوادگی', { exact: true }).fill('آزمایشی')
  await page.getByPlaceholder('کد ملی', { exact: true }).fill('0099999999')
  await page.getByPlaceholder('09xxxxxxxxx').fill('09000000000')
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'patients' && value?.first_name === 'آزمون خطای ذخیره') {
        throw new DOMException('Audit storage failure', 'QuotaExceededError')
      }
      return key === undefined ? original.call(this, value) : original.call(this, value, key)
    }
  })
  await page.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
  await page.getByRole('button', { name: 'ادامه و تایید' }).click()
  const commit = page.getByRole('button', { name: /نگه دارید/ })
  await commit.focus()
  await page.keyboard.down('Enter')
  try {
    await expect(page.getByText('خطا در ثبت اطلاعات بیمار', { exact: true })).toBeVisible()
  } finally {
    await page.keyboard.up('Enter')
  }
  await expect(page.getByRole('button', { name: 'ادامه و تایید' })).toBeVisible({ timeout: 3000 })
  await expect(page.getByText('با موفقیت انجام شد', { exact: true })).toHaveCount(0)
})
