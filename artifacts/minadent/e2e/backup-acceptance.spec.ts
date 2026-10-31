import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { signInWithDemoData } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

test.beforeEach(async ({ page }) => {
  await signInWithDemoData(page)
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'پشتیبان', exact: true }).click()
  await freezeMotion(page)
})

test('backup controls distinguish independent backup, sync and unencrypted manual Drive export', async ({ page }) => {
  await expect(
    page.getByRole('heading', { name: 'همگام‌سازی با سرور؛ بدون نسخهٔ پشتیبان مستقل', exact: true })
  ).toBeVisible()
  await expect(
    page.getByText('این فایل JSON رمزگذاری نشده است؛ بارگذاری در Google Drive باید توسط شما انجام شود.', {
      exact: true,
    })
  ).toBeVisible()
})

test('downloaded local backup restores actual patient and financial records after local loss', async ({
  page,
}, testInfo) => {
  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'دانلود فایل پشتیبان (JSON)', exact: true }).click()
  const download = await pendingDownload
  const path = testInfo.outputPath('synthetic-clinic-backup.json')
  await download.saveAs(path)
  const backup = JSON.parse(await readFile(path, 'utf8'))
  expect(backup.tables.patients.length).toBeGreaterThan(0)
  expect(backup.tables.payments.length).toBeGreaterThan(0)
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('minadent')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(['patients', 'payments', 'treatments'], 'readwrite')
      for (const name of ['patients', 'payments', 'treatments']) transaction.objectStore(name).clear()
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
    database.close()
  })
  await page.locator('input[type=file][accept=".json"]').setInputFiles(path)
  await page.getByRole('button', { name: 'ادامه و تایید', exact: true }).click()
  await page.getByRole('button', { name: /نگه دارید/ }).focus()
  await page.keyboard.down('Enter')
  try {
    await expect(
      page.getByText('بازیابی محلی انجام شد؛ پیش از ارسال به سرور، موارد بخش همگام‌سازی را بررسی کنید', { exact: true })
    ).toBeVisible()
  } finally {
    await page.keyboard.up('Enter')
  }
  const restored = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('minadent')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      const entries = await Promise.all(
        ['patients', 'payments', 'treatments'].map(
          (name) =>
            new Promise<[string, any[]]>((resolve, reject) => {
              const request = database.transaction(name).objectStore(name).getAll()
              request.onsuccess = () => resolve([name, request.result])
              request.onerror = () => reject(request.error)
            })
        )
      )
      return Object.fromEntries(entries)
    } finally {
      database.close()
    }
  })
  for (const table of ['patients', 'payments', 'treatments']) {
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
    expect(restored[table].sort(byId)).toEqual([...backup.tables[table]].sort(byId))
  }
})

test('invalid restore stays retryable without a success announcement', async ({ page }) => {
  await page
    .locator('input[type=file][accept=".json"]')
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{invalid json') })
  await page.getByRole('button', { name: 'ادامه و تایید', exact: true }).click()
  await page.getByRole('button', { name: /نگه دارید/ }).focus()
  await page.keyboard.down('Enter')
  try {
    await expect(page.getByText('فایل پشتیبان نامعتبر است', { exact: true })).toBeVisible()
  } finally {
    await page.keyboard.up('Enter')
  }
  await expect(page.getByRole('button', { name: 'ادامه و تایید', exact: true })).toBeVisible()
  await expect(page.getByText('با موفقیت انجام شد', { exact: true })).toHaveCount(0)
})
