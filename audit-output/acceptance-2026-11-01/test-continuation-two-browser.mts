import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { confirmHold } from '../../artifacts/minadent/e2e/support/flow.ts'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { chromium, expect } = require('@playwright/test')
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit', 'local-acceptance-accounts.json'))
)
const browser = await chromium.launch()
const results = []
const contexts = []
let blocked = 0
const diagnostics = []
const errors = []
const realtimeFrames = []
const surname = 'محلی ' + Date.now()
try {
  const pages = {}
  for (const who of ['owner', 'receptionist']) {
    const ctx = await browser.newContext({ baseURL: 'http://127.0.0.1:4184', serviceWorkers: 'block' })
    contexts.push(ctx)
    await ctx.route('**/*', (route) => {
      const u = new URL(route.request().url())
      if (u.hostname.endsWith('supabase.co')) {
        blocked++
        return route.abort()
      }
      return route.continue()
    })
    await ctx.addInitScript(() => {
      Reflect.set(window, '__qaNetworkEvents', [])
      for (const type of ['online', 'offline'])
        window.addEventListener(type, () =>
          Reflect.get(window, '__qaNetworkEvents').push({ type, online: navigator.onLine, at: Date.now() })
        )
    })
    const p = await ctx.newPage()
    p.on('websocket', (socket) =>
      socket.on('framereceived', (frame) => {
        try {
          const m = JSON.parse(String(frame.payload))
          const event = Array.isArray(m) ? m[3] : m.event
          const payload = Array.isArray(m) ? m[4] : m.payload
          if (['phx_reply', 'system', 'broadcast', 'postgres_changes'].includes(event))
            realtimeFrames.push({
              actor: who,
              event,
              status: payload?.status || payload?.response?.status,
              message: payload?.message || payload?.response?.error,
              broadcastEvent: payload?.event,
              table: payload?.data?.table,
              postgresBindings: payload?.response?.postgres_changes?.length,
            })
        } catch {}
      })
    )
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push({ actor: who, path: new URL(r.url()).pathname, status: r.status() })
    })
    const a = cfg.accounts.find((a) => a.case === who)
    await p.goto('/')
    await p.locator('input[type=email]').fill(a.email)
    await p.locator('input[type=password]').fill(a.password)
    await p.locator('button[type=submit]').click()
    await p.getByRole('main').waitFor({ timeout: 30000 })
    await p.goto('/#/patients')
    await p.getByRole('button', { name: 'پذیرش', exact: true }).waitFor({ timeout: 30000 })
    pages[who] = p
    results.push({ id: 'MD-LOCAL-UI-AUTH-001', variant: who, status: 'passed' })
  }
  const p = pages.owner
  await p.getByRole('button', { name: 'پذیرش', exact: true }).click()
  await p.getByPlaceholder('نام', { exact: true }).fill('آزمون زنده')
  await p.getByPlaceholder('نام خانوادگی', { exact: true }).fill(surname)
  await p.getByPlaceholder('09xxxxxxxxx').fill('09000000000')
  await p.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
  await expect(p.getByText('کد ملی الزامی است', { exact: true })).toBeVisible()
  results.push({
    id: 'MD-LOCAL-UI-VALIDATION-001',
    status: 'passed',
    observed: 'Missing required national identifier rejected before confirmation',
  })
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  const sum = digits.reduce((n, d, i) => n + d * (10 - i), 0) % 11
  await p.getByPlaceholder('کد ملی', { exact: true }).fill(digits.join('') + String(sum < 2 ? sum : 11 - sum))
  await p.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
  await confirmHold(p, 'patients')
  await expect(p.getByText('آزمون زنده ' + surname, { exact: true }).first()).toBeVisible({ timeout: 15000 })
  results.push({
    id: 'MD-LOCAL-UI-PAT-001',
    status: 'passed',
    observed: 'Created via actual app form and confirmation',
  })
  const start = Date.now()
  await expect(pages.receptionist.getByText('آزمون زنده ' + surname, { exact: true }).first()).toBeVisible({
    timeout: 15000,
  })
  results.push({
    id: 'MD-LOCAL-UI-SYNC-001',
    status: 'passed',
    observed: { remoteAccountUiUpdatedWithoutReload: true, observedLatencyMs: Date.now() - start },
  })
  await pages.receptionist.context().setOffline(true)
  await expect.poll(() => pages.receptionist.evaluate(() => navigator.onLine)).toBe(false)
  await p.getByRole('button', { name: 'پذیرش', exact: true }).click()
  await p.getByPlaceholder('نام', { exact: true }).fill('آزمون بازیابی')
  await p.getByPlaceholder('نام خانوادگی', { exact: true }).fill(surname)
  await p.getByPlaceholder('09xxxxxxxxx').fill('09000000000')
  const recoverDigits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  const recoverSum = recoverDigits.reduce((n, d, i) => n + d * (10 - i), 0) % 11
  await p
    .getByPlaceholder('کد ملی', { exact: true })
    .fill(recoverDigits.join('') + String(recoverSum < 2 ? recoverSum : 11 - recoverSum))
  await p.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
  await confirmHold(p, 'patients')
  await expect(p.getByText('آزمون بازیابی ' + surname, { exact: true }).first()).toBeVisible({ timeout: 15000 })
  await expect(pages.receptionist.getByText('آزمون بازیابی ' + surname, { exact: true })).toHaveCount(0)
  results.push({
    id: 'MD-LOCAL-UI-OFFLINE-001',
    status: 'passed',
    observed: 'Offline peer did not fabricate the newly created server record',
  })
  const reconnectStart = Date.now()
  await pages.receptionist.context().setOffline(false)
  await expect.poll(() => pages.receptionist.evaluate(() => navigator.onLine)).toBe(true)
  await expect(pages.receptionist.getByText('آزمون بازیابی ' + surname, { exact: true }).first()).toBeVisible({
    timeout: 15000,
  })
  results.push({
    id: 'MD-LOCAL-UI-RECONNECT-001',
    status: 'passed',
    observed: { caughtUpWithoutReload: true, observedLatencyMs: Date.now() - reconnectStart },
  })
  const verification = await fetch(
    cfg.url +
      '/rest/v1/patients?select=id&first_name=eq.' +
      encodeURIComponent('آزمون بازیابی') +
      '&last_name=eq.' +
      encodeURIComponent(surname),
    { headers: { apikey: cfg.service, Authorization: 'Bearer ' + cfg.service } }
  )
  const persisted = await verification.json()
  results.push({
    id: 'MD-LOCAL-UI-PERSIST-001',
    status: verification.status === 200 && Array.isArray(persisted) && persisted.length === 1 ? 'passed' : 'failed',
    observed: { http: verification.status, independentServerRows: Array.isArray(persisted) ? persisted.length : null },
  })
} catch (e) {
  results.push({
    id: 'MD-LOCAL-UI-LOOP-FAIL',
    status: 'failed',
    observed: String(e).replaceAll(surname, '[synthetic surname]').slice(0, 1200),
  })
} finally {
  for (const c of contexts) {
    const p = c.pages()[0]
    if (p) {
      const state = await p
        .evaluate(async (surname) => {
          const database = await new Promise((resolve, reject) => {
            const r = indexedDB.open('minadent')
            r.onsuccess = () => resolve(r.result)
            r.onerror = () => reject(r.error)
          })
          try {
            return await new Promise((resolve, reject) => {
              const r = database.transaction('patients', 'readonly').objectStore('patients').getAll()
              r.onsuccess = () =>
                resolve({
                  networkEvents: Reflect.get(window, '__qaNetworkEvents'),
                  online: navigator.onLine,
                  visibility: document.visibilityState,
                  patients: r.result.length,
                  newPatientRows: r.result.filter((x) => x.last_name === surname).length,
                  textPresent: document.body.innerText.includes(surname),
                })
              r.onerror = () => reject(r.error)
            })
          } finally {
            database.close()
          }
        }, surname)
        .catch(() => ({ diagnosticUnavailable: true }))
      diagnostics.push(state)
    }
  }
  fs.writeFileSync(
    'audit-output/acceptance-2026-11-01/continuation-two-browser-diagnostics.json',
    JSON.stringify({ diagnostics, errors, realtimeFrames }, null, 2)
  )
  for (const c of contexts) await c.close()
  await browser.close()
  fs.writeFileSync(
    'audit-output/acceptance-2026-11-01/continuation-two-browser-results.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        runtimeBuildFingerprint: JSON.parse(
          fs.readFileSync('artifacts/minadent/dist/local-server-acceptance/.minadent-e2e-build.json')
        ).sourceFingerprint,
        environment:
          'Actual local compiled app, two independent browser contexts, actual Auth/REST/Realtime; no intercepted API responses',
        productionRequestsBlocked: blocked,
        results,
      },
      null,
      2
    )
  )
  console.log(results)
  if (results.some((r) => r.status === 'failed')) process.exitCode = 1
}
