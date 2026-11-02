import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { chromium, expect } = require('@playwright/test')
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/local-acceptance-accounts.json'), 'utf8')
)
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8'))
if (cfg.url !== 'http://127.0.0.1:54321' || !/^[a-f0-9-]{36}$/i.test(f.clinicId)) throw Error('Local fixture only')
const baseURL = process.env.FINANCIAL_TEST_BASE || 'http://127.0.0.1:4195'
if (!['http://127.0.0.1:4195', 'http://127.0.0.1:4196'].includes(baseURL)) throw Error('Only task candidate allowed')
const out = 'audit-output/role-workflows-2026-11-02/'
const tag = 'SYNTHETIC-DIR-' + crypto.randomUUID()
const amount = 123456
const displayedMoney = (n: number) =>
  new Intl.NumberFormat('en-US').format(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
const results: any[] = []
const errors: string[] = []
const read = async (query: string) => {
  const r = await fetch(cfg.url + '/rest/v1/' + query, {
    headers: { apikey: cfg.service, Authorization: 'Bearer ' + cfg.service },
  })
  if (!r.ok) throw Error('Independent fixture read failed: ' + r.status)
  return r.json()
}
const patients = await read(`patients?clinic_id=eq.${f.clinicId}&file_number=eq.VOL-00001&select=id`)
if (patients.length !== 1) throw Error('Fixture target ambiguous')
const patientId = patients[0].id
if (!/^[a-f0-9-]{36}$/i.test(patientId)) throw Error('Invalid fixture id')
const ledger = () =>
  JSON.parse(
    execFileSync(
      'docker',
      [
        'exec',
        'supabase_db_minadent',
        'psql',
        '-X',
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-t',
        '-A',
        '-c',
        `select json_build_object('cost', (select coalesce(sum(coalesce(patient_share,total_price,0)),0) from treatments where clinic_id='${f.clinicId}' and patient_id='${patientId}' and status is distinct from 'cancelled') + (select coalesce(sum(total_cost),0) from implant_cases where clinic_id='${f.clinicId}' and patient_id='${patientId}'), 'paid', (select coalesce(sum(amount),0) from payments where clinic_id='${f.clinicId}' and patient_id='${patientId}' and status='completed' and implant_case_id is null) + (select coalesce(sum(paid_amount),0) from implant_cases where clinic_id='${f.clinicId}' and patient_id='${patientId}'));`,
      ],
      { encoding: 'utf8' }
    )
  )
const before = ledger()
const browser = await chromium.launch()
const context = await browser.newContext({ baseURL, serviceWorkers: 'block' })
let blocked = 0
await context.route('**/*', (r: any) => {
  if (new URL(r.request().url()).hostname.endsWith('supabase.co')) {
    blocked++
    return r.abort()
  }
  return r.continue()
})
const page = await context.newPage()
page.on('pageerror', (e: Error) => errors.push(e.message.replace(/[a-f0-9-]{36}/gi, '[fixture UUID]').slice(0, 300)))
try {
  const a = f.accounts.find((a: any) => a.role === 'accountant')
  await page.goto('/')
  await page.locator('input[type=email]').fill(a.email)
  await page.locator('input[type=password]').fill(a.password)
  await page.locator('button[type=submit]').click()
  await expect(page.locator('input[type=password]')).toHaveCount(0, { timeout: 30000 })
  await page.goto('/#/billing')
  const open = async () => {
    await page.getByRole('button', { name: 'ثبت پرداخت', exact: true }).click({ timeout: 90000 })
    const dialog = page.getByRole('dialog', { name: 'ثبت پرداخت جدید' })
    await expect(dialog).toBeVisible()
    return dialog
  }
  let dialog = await open()
  const options = await dialog.getByRole('combobox').first().locator('option').count()
  expect(options).toBeGreaterThan(1)
  expect(options).toBeLessThanOrEqual(52)
  results.push({
    id: 'MD-FIN-ROLE-PATIENT-001',
    status: 'passed',
    visibleOptionsIncludingPlaceholder: options,
    clinicalPermissionGranted: false,
  })
  const search = dialog.getByRole('textbox', { name: 'جستجوی بیمار', exact: true })
  await search.fill('VOL-50000')
  await expect(dialog.getByRole('option', { name: /VOL-50000/ })).toHaveCount(1)
  results.push({
    id: 'MD-FIN-ROLE-PATIENT-002',
    status: 'passed',
    scope: 'Search reaches the last of 50000 local patients',
  })
  await search.fill('VOL-00001')
  await dialog.getByRole('combobox').first().selectOption(patientId)
  const expectedBefore = displayedMoney(before.cost - before.paid)
  await expect(dialog).toContainText(expectedBefore)
  results.push({
    id: 'MD-FIN-ROLE-BALANCE-001',
    status: 'passed',
    expectedIndependentSqlBalance: before.cost - before.paid,
  })
  const preserved = await dialog.evaluate(async (node: Element) => {
    window.dispatchEvent(new CustomEvent('minadent:data_changed', { detail: { table: 'payments' } }))
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    return node.isConnected
  })
  expect(preserved).toBe(true)
  await expect(dialog.getByRole('combobox').first()).toHaveValue(patientId)
  results.push({
    id: 'MD-FIN-ROLE-REFRESH-001',
    status: 'passed',
    scope: 'Injected local refresh with actual data read; not remote transport proof',
  })
  await dialog.getByLabel('مبلغ (تومان)', { exact: true }).fill(String(amount))
  await dialog.getByRole('button', { name: 'بعدی', exact: true }).click()
  await dialog.getByLabel('روش پرداخت *', { exact: true }).selectOption('cash')
  await dialog.getByRole('button', { name: 'بعدی', exact: true }).click()
  await dialog.getByLabel('یادداشت', { exact: true }).fill(tag)
  await dialog.getByRole('button', { name: 'ثبت', exact: true }).click()
  const confirmation = page.getByRole('dialog', { name: 'تأیید ثبت پرداخت', exact: true })
  await expect(confirmation).toBeVisible()
  await confirmation.getByRole('button', { name: 'ادامه و تایید', exact: true }).click()
  const hold = confirmation.getByRole('button', { name: /ثبت — نگه دارید/ })
  await hold.focus()
  await page.keyboard.down('Space')
  await page.waitForTimeout(1800)
  await page.keyboard.up('Space')
  await expect
    .poll(
      async () =>
        (await read(`payments?clinic_id=eq.${f.clinicId}&notes=eq.${tag}&select=amount,status,patient_id,clinic_id`))
          .length,
      { timeout: 90000, intervals: [1500] }
    )
    .toBe(1)
  const saved = await read(
    `payments?clinic_id=eq.${f.clinicId}&notes=eq.${tag}&select=amount,status,patient_id,clinic_id`
  )
  expect(Number(saved[0].amount)).toBe(amount)
  expect(saved[0].status).toBe('completed')
  expect(saved[0].patient_id).toBe(patientId)
  expect(saved[0].clinic_id).toBe(f.clinicId)
  const after = ledger()
  expect(after.cost).toBe(before.cost)
  expect(after.paid - before.paid).toBe(amount)
  results.push({
    id: 'MD-FIN-ROLE-RECEIPT-001',
    status: 'passed',
    persistedRows: 1,
    amount,
    paymentMethod: 'cash',
    expectedBalanceAfter: after.cost - after.paid,
    scope: 'Synthetic receipt in real local clinic ledger; not a bank transaction',
  })
  await page.reload()
  dialog = await open()
  await dialog.getByRole('textbox', { name: 'جستجوی بیمار', exact: true }).fill('VOL-00001')
  await dialog.getByRole('combobox').first().selectOption(patientId)
  await expect(dialog).toContainText(displayedMoney(after.cost - after.paid))
  results.push({
    id: 'MD-FIN-ROLE-RELOAD-001',
    status: 'passed',
    scope: 'Reloaded authenticated form matches independent persisted ledger',
  })
  const clinicalRows = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('minadent')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    try {
      return await new Promise<number>((resolve, reject) => {
        const r = db.transaction('patients').objectStore('patients').count()
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    } finally {
      db.close()
    }
  })
  expect(clinicalRows).toBe(0)
  results.push({ id: 'MD-FIN-ROLE-CLINICAL-001', status: 'passed', clinicalRowsInLocalCache: clinicalRows })
  await page.screenshot({ path: out + 'accountant-payment-green.png' })
} catch (e) {
  results.push({
    id: 'MD-FIN-ROLE-LOOP-001',
    status: 'failed',
    observed: String(e)
      .replace(/[a-f0-9-]{36}/gi, '[fixture UUID]')
      .slice(0, 900),
  })
  await page.screenshot({ path: out + 'accountant-payment-current-failure.png' }).catch(() => {})
} finally {
  fs.writeFileSync(
    out + 'accountant-receipt-green.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Actual local Auth/API/browser; no API stubs; synthetic fixture',
        sourceRuntimeFingerprint: JSON.parse(
          fs.readFileSync('artifacts/minadent/dist/financial-directory-candidate/.minadent-e2e-build.json', 'utf8')
        ).sourceFingerprint,
        productionRequestsBlocked: blocked,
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
  if (results.some((r) => r.status !== 'passed') || errors.length || blocked) process.exitCode = 1
}
