import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import crypto from 'node:crypto'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { chromium, expect } = require('@playwright/test')
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8'))
const out = 'audit-output/local-volume-2026-11-01/'
const baseURL = process.env.VOLUME_BASE_URL || 'http://127.0.0.1:4184'
if (new URL(baseURL).hostname !== '127.0.0.1') throw Error('Local browser target only')
const buildDir = process.env.VOLUME_BUILD_DIR || 'dist/local-server-acceptance'
const results: any[] = []
const errors: any[] = []
let blocked = 0
const onlyRole = 'owner'
const refreshProbe = undefined
const outputName = 'browser-extended-owner'
const roles = ['owner']
const browser = await chromium.launch()
const tableCounts = async (page: any) =>
  page.evaluate(async () => {
    const d = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('minadent')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    try {
      const names = [
        'patients',
        'appointments',
        'treatments',
        'payments',
        'payment_plans',
        'installments',
        'cheques',
        'lab_orders',
        'implant_cases',
        'manual_reminders',
        'inventory_items',
        'prescriptions',
        'radiology_images',
        'insurance_claims',
        'patient_policies',
        'waiting_list',
        'treatment_phases',
        'expenses',
        'tooth_records',
        'patient_timeline',
      ].filter((t) => d.objectStoreNames.contains(t))
      const counts: Record<string, number> = {}
      const tx = d.transaction(names, 'readonly')
      await Promise.all(
        names.map(
          (t) =>
            new Promise<void>((resolve, reject) => {
              const r = tx.objectStore(t).count()
              r.onsuccess = () => {
                counts[t] = r.result
                resolve()
              }
              r.onerror = () => reject(r.error)
            })
        )
      )
      return counts
    } finally {
      d.close()
    }
  })
for (const role of roles) {
  const account = f.accounts.find((a: any) => a.role === role)
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'block',
    viewport: { width: 1440, height: 1000 },
  })
  await context.route('**/*', (route: any) => {
    const u = new URL(route.request().url())
    if (u.hostname.endsWith('supabase.co')) {
      blocked++
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage()
  page.on('pageerror', (e: Error) =>
    errors.push({ role, message: e.message.replace(/[a-f0-9-]{36}/g, '[fixture UUID]').slice(0, 300) })
  )
  const failures: any[] = []
  page.on('response', (r: any) => {
    const u = new URL(r.url())
    if (u.hostname === '127.0.0.1' && r.status() >= 400)
      failures.push({ table: u.pathname.split('/').pop(), status: r.status() })
  })
  const started = Date.now()
  try {
    await page.goto('/')
    await page.locator('input[type=email]').fill(account.email)
    await page.locator('input[type=password]').fill(account.password)
    await page.locator('button[type=submit]').click()
    await expect
      .poll(() => page.evaluate(() => !!localStorage.getItem('minadent_cache_owner')), { timeout: 30000 })
      .toBe(true)
    await page.getByRole('main').waitFor({ timeout: 30000 })
    results.push({ id: 'MD-VOLUME-UI-LOGIN-001', role, status: 'passed', durationMs: Date.now() - started })
    if (['owner', 'manager', 'doctor', 'receptionist', 'assistant'].includes(role)) {
      await expect
        .poll(async () => (await tableCounts(page)).patients || 0, { timeout: 180000, intervals: [2000] })
        .toBe(50000)
      results.push({
        id: 'MD-VOLUME-UI-COLD-PATIENTS-001',
        role,
        status: 'passed',
        count: 50000,
        durationMs: Date.now() - started,
      })
    }
    if (role === 'owner') {
      await expect
        .poll(async () => (await tableCounts(page)).manual_reminders || 0, { timeout: 120000, intervals: [2000] })
        .toBe(5000)
      const counts = await tableCounts(page)
      const expected = {
        patients: 50000,
        appointments: 1000,
        treatments: 1000,
        payments: 1000,
        payment_plans: 1000,
        installments: 5000,
        cheques: 1000,
        lab_orders: 1000,
        implant_cases: 1000,
        manual_reminders: 5000,
      }
      results.push({
        id: 'MD-VOLUME-UI-CACHE-COUNTS-001',
        role,
        status: Object.entries(expected).every(([t, n]) => counts[t] === n) ? 'passed' : 'failed',
        expected,
        observed: counts,
      })
    }
    await expect
      .poll(async () => (await tableCounts(page)).patient_policies || 0, { timeout: 30000, intervals: [1000] })
      .toBe(1000)
    const extraCounts = await tableCounts(page)
    const extraTables = [
      'inventory_items',
      'prescriptions',
      'radiology_images',
      'insurance_claims',
      'patient_policies',
      'waiting_list',
      'treatment_phases',
      'expenses',
      'tooth_records',
      'patient_timeline',
    ]
    results.push({
      id: 'MD-VOLUME-UI-EXTENDED-CACHE-001',
      role,
      status: extraTables.every((t) => extraCounts[t] === 1000) ? 'passed' : 'failed',
      observed: Object.fromEntries(extraTables.map((t) => [t, extraCounts[t]])),
    })
    await page.goto('/#/patients')
    await expect(page.getByRole('button', { name: 'پذیرش', exact: true })).toBeVisible({ timeout: 30000 })
    const balanceVisible = await page.getByRole('main').evaluate((element: Element) => {
      const text = (element.textContent || '')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[,٬]/g, '')
      return text.includes('بدهکاران مالی') && text.includes('28000000000')
    })
    results.push({
      id: 'MD-VOLUME-UI-FIN-BALANCE-001',
      role,
      status: balanceVisible ? 'passed' : 'failed',
      expectedClinicBalance: 28000000000,
    })
    const hex = crypto
      .createHash('md5')
      .update(f.runId + ':patients:1')
      .digest('hex')
    const patientId = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
    const routes: Record<string, string[]> = {
      owner: [
        '/',
        '/insurance',
        '/inventory',
        '/prescriptions',
        '/radiology',
        '/staff',
        '/reports',
        '/waiting-list',
        '/settings',
        '/archive',
        '/personal-finance',
        '/sms',
        '/roadmap',
        '/patients/' + patientId,
      ],
    }
    routes.manager = routes.owner
    if (refreshProbe) routes[role] = ['/patients']
    for (const route of routes[role] || []) {
      const before = Date.now()
      await page.goto('/#' + route)
      await page.getByRole('main').waitFor({ timeout: 30000 })
      await expect(page.locator('input[type=password]')).toHaveCount(0)
      await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000 }).toBe('#' + route)
      const main = page.getByRole('main')
      await expect(main.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30000 })
      if (route === '/')
        await expect(page.getByRole('heading', { name: 'نوبت‌های امروز', exact: true })).toBeVisible({ timeout: 30000 })
      else if (route.startsWith('/patients/'))
        await expect(page.getByText(/SYNTHETIC Volume/).first()).toBeVisible({ timeout: 30000 })
      else if (route === '/patients')
        await expect(page.getByRole('button', { name: 'پذیرش', exact: true })).toBeVisible({ timeout: 30000 })
      else if (route === '/treatments')
        await expect(page.getByRole('toolbar', { name: 'اقدام‌ها و نماهای درمان' })).toBeVisible({ timeout: 30000 })
      else if (route === '/billing')
        await expect(page.getByRole('button', { name: 'پرداخت‌ها', exact: true })).toBeVisible({ timeout: 30000 })
      else {
        const headings: Record<string, string> = {
          '/insurance': 'بیمه و مطالبات',
          '/inventory': 'انبار',
          '/prescriptions': 'نسخه‌ها',
          '/radiology': 'رادیولوژی',
          '/staff': 'پرسنل',
          '/reports': 'گزارش‌ها و هوش مدیریتی',
          '/waiting-list': 'لیست انتظار نوبت',
          '/settings': 'تنظیمات',
          '/archive': 'بایگانی کلینیک',
          '/personal-finance': 'مالی شخصی',
          '/sms': 'پیامک',
          '/roadmap': 'نقشه راه و مرکز هوشمندی مینادنت',
        }
        await expect(page.getByRole('heading', { name: headings[route], exact: true })).toBeVisible({ timeout: 30000 })
      }
      if (route === '/patients') {
        await page.getByRole('button', { name: 'جستجوی پرونده', exact: true }).click()
        const search = page.getByPlaceholder('جستجوی نام بیمار، کدملی، شماره پرونده یا تلفن...')
        const startSearch = Date.now()
        await search.fill('VOL-50000')
        await expect(page.getByText('SYNTHETIC Volume 50000', { exact: true }).first()).toBeVisible({ timeout: 10000 })
        results.push({
          id: 'MD-VOLUME-UI-SEARCH-001',
          role,
          status: 'passed',
          fixtureFileNumberOrdinal: 50000,
          durationMs: Date.now() - startSearch,
        })
        if (refreshProbe) {
          await page.evaluate(async () => {
            window.dispatchEvent(new CustomEvent('minadent:data_changed', { detail: { table: 'patients' } }))
            await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
          })
          await expect(search).toHaveValue('VOL-50000', { timeout: 5000 })
          await expect(page.getByText('SYNTHETIC Volume 50000', { exact: true }).first()).toBeVisible({ timeout: 5000 })
          results.push({
            id: 'MD-VOLUME-UI-SEARCH-REFRESH-001',
            role,
            status: 'passed',
            scope: 'Real data read after app notification; event injected locally, not proof of remote transport',
          })
        }
        await search.fill('')
        await page.keyboard.press('Escape')
      }
      if (route === '/billing' && role === 'owner') {
        await page.getByRole('button', { name: 'طرح‌های قسطی', exact: true }).click()
        await expect(page.getByRole('heading', { name: 'طرح‌های قسطی', exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'چک‌ها', exact: true }).click()
        await expect(page.getByRole('textbox', { name: 'جستجوی چک', exact: true })).toBeVisible()
        results.push({
          id: 'MD-VOLUME-UI-FINANCIAL-TABS-001',
          role,
          status: 'passed',
          scope: 'Opened actual plans and cheques tabs with 1,000 related records each; not all state transitions',
        })
      }
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        domNodes: document.querySelectorAll('*').length,
        mainTextLength: document.querySelector('main')?.textContent?.length || 0,
      }))
      const routeKey = route.startsWith('/patients/') ? 'patient-detail' : route.slice(1) || 'dashboard'
      await page.screenshot({ path: out + `extended-${role}-${routeKey}.png` })
      results.push({
        id: 'MD-VOLUME-UI-ROUTE-001',
        role,
        route: route.startsWith('/patients/') ? '/patients/[fixture]' : route,
        status: metrics.overflow ? 'failed' : 'passed',
        durationMs: Date.now() - before,
        metrics,
        scope: 'Actual role route render with large server-synchronized cache, not full lifecycle interaction',
      })
    }
    if (['lab_technician', 'accountant'].includes(role)) {
      const counts = await tableCounts(page)
      results.push({
        id: 'MD-VOLUME-UI-PATIENT-DENIAL-001',
        role,
        status: (counts.patients || 0) === 0 ? 'passed' : 'failed',
        observedPatientsInCache: counts.patients || 0,
      })
    }
    if (role !== 'owner' && role !== 'receptionist' && role !== 'accountant') {
      const denied =
        role === 'manager' ? '/personal-finance' : role === 'doctor' || role === 'assistant' ? '/billing' : '/patients'
      await page.goto('/#' + denied)
      await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000 }).toBe('#/')
      results.push({ id: 'MD-VOLUME-UI-ROUTE-DENIAL-001', role, route: denied, status: 'passed' })
    }
    results.push({
      id: 'MD-VOLUME-UI-HTTP-001',
      role,
      status: failures.length ? 'failed' : 'passed',
      failedRequests: failures,
    })
  } catch (e) {
    results.push({
      id: 'MD-VOLUME-UI-FAIL-001',
      role,
      status: 'failed',
      observed: String(e)
        .replace(/[a-f0-9-]{36}/g, '[fixture UUID]')
        .slice(0, 700),
      failedRequests: failures,
      counts: await tableCounts(page).catch(() => null),
    })
    await page.screenshot({ path: out + `${role}-failure.png` }).catch(() => {})
  } finally {
    await context.close()
    fs.writeFileSync(
      out + `${outputName}.json`,
      JSON.stringify(
        {
          executedAt: new Date().toISOString(),
          sourceRuntimeFingerprint: JSON.parse(
            fs.readFileSync(path.join('artifacts/minadent', buildDir, '.minadent-e2e-build.json'), 'utf8')
          ).sourceFingerprint,
          environment:
            'Actual local compiled app, real role login and network APIs; no API stubs; desktop Chromium, sequential contexts',
          productionRequestsBlocked: blocked,
          results,
          errors,
        },
        null,
        2
      )
    )
    console.log({
      completedRole: role,
      passed: results.filter((r) => r.status === 'passed').length,
      failed: results.filter((r) => r.status === 'failed').length,
    })
  }
}
await browser.close()
if (results.some((r) => r.status === 'failed') || errors.length) process.exitCode = 1
