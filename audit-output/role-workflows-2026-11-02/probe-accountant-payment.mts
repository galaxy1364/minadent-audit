import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { chromium, expect } = require('@playwright/test')
const fixture = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8')
)
const account = fixture.accounts.find((a: any) => a.role === 'accountant')
const browser = await chromium.launch()
const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4191', serviceWorkers: 'block' })
await context.route('**/*', (r: any) =>
  new URL(r.request().url()).hostname.endsWith('supabase.co') ? r.abort() : r.continue()
)
const page = await context.newPage()
const results: any[] = []
const errors: string[] = []
page.on('pageerror', (e: Error) => errors.push(e.message.replace(/[a-f0-9-]{36}/g, '[fixture UUID]').slice(0, 250)))
try {
  await page.goto('/')
  await page.locator('input[type=email]').fill(account.email)
  await page.locator('input[type=password]').fill(account.password)
  await page.locator('button[type=submit]').click()
  await expect(page.locator('input[type=password]')).toHaveCount(0, { timeout: 30000 })
  await page.goto('/#/billing')
  const add = page.getByRole('button', { name: 'ثبت پرداخت', exact: true })
  await expect(add).toBeVisible({ timeout: 60000 })
  await add.click()
  const dialog = page.getByRole('dialog', { name: 'ثبت پرداخت جدید' })
  await expect(dialog).toBeVisible()
  const patient = dialog.getByRole('combobox').first()
  const options = await patient
    .locator('option')
    .evaluateAll((nodes: HTMLOptionElement[]) => nodes.filter((n) => n.value).length)
  results.push({
    id: 'MD-FIN-ROLE-PATIENT-001',
    status: options > 0 ? 'passed' : 'failed',
    expected:
      'Authorized accountant can select a patient in the actual new-payment form without full clinical-file permission',
    observedSelectablePatients: options,
    writesPerformed: false,
  })
  await page.screenshot({ path: 'audit-output/role-workflows-2026-11-02/accountant-payment.png' })
} catch (e) {
  results.push({
    id: 'MD-FIN-ROLE-PATIENT-001',
    status: 'failed',
    observed: String(e)
      .replace(/[a-f0-9-]{36}/g, '[fixture UUID]')
      .slice(0, 600),
  })
} finally {
  fs.writeFileSync(
    'audit-output/role-workflows-2026-11-02/accountant-payment.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Actual local Auth/API and compiled app; synthetic clinic; no API stubs',
        role: 'accountant',
        results,
        errors,
      },
      null,
      2
    )
  )
  await context.close()
  await browser.close()
  console.log(results)
  if (results.some((r) => r.status !== 'passed') || errors.length) process.exitCode = 1
}
