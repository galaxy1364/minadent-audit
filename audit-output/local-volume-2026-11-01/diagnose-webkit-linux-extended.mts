import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { webkit, devices } = require('@playwright/test')
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8'))
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/local-acceptance-accounts.json'), 'utf8')
)
const browser = await webkit.connect('ws://127.0.0.1:4194/')
const context = await browser.newContext({
  ...devices['iPhone 13'],
  baseURL: 'http://127.0.0.1:4191',
  serviceWorkers: 'block',
})
await context.route('**/*', (r: any) =>
  new URL(r.request().url()).hostname.endsWith('supabase.co') ? r.abort() : r.continue()
)
const page = await context.newPage()
const responses: Record<string, number> = {}
const failures: any[] = []
const consoleMessages: any[] = []
const scrub = (s: string) => {
  for (const secret of [cfg.anon, cfg.service, ...f.accounts.flatMap((a: any) => [a.email, a.password, a.id])])
    if (secret) s = s.replaceAll(secret, '[test credential]')
  return s.replace(/[a-f0-9]{8}-[a-f0-9-]{27}/gi, '[fixture UUID]').slice(0, 700)
}
page.on('console', (m: any) => {
  if (['error', 'warning'].includes(m.type())) consoleMessages.push({ level: m.type(), message: scrub(m.text()) })
})
page.on('pageerror', (e: Error) => failures.push({ type: 'pageerror', message: scrub(e.message) }))
page.on('requestfailed', (r: any) =>
  failures.push({
    type: 'requestfailed',
    path: new URL(r.url()).pathname,
    message: scrub(r.failure()?.errorText || ''),
  })
)
page.on('response', (r: any) => {
  const u = new URL(r.url())
  if (u.port === '54321') {
    const key = u.pathname.split('/').pop() + ':' + r.status()
    responses[key] = (responses[key] || 0) + 1
  }
})
const samples: any[] = []
try {
  await page.goto('/')
  await page.locator('input[type=email]').fill(f.accounts[0].email)
  await page.locator('input[type=password]').fill(f.accounts[0].password)
  await page.locator('button[type=submit]').click()
  const start = Date.now()
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(10000)
    const state = await page
      .evaluate(async () => {
        const d = await new Promise<IDBDatabase>((resolve, reject) => {
          const r = indexedDB.open('minadent')
          r.onsuccess = () => resolve(r.result)
          r.onerror = () => reject(r.error)
        })
        const names = ['patients', 'encounters', 'manual_reminders', 'sync_meta', 'sync_queue'].filter((t) =>
          d.objectStoreNames.contains(t)
        )
        const counts: Record<string, number> = {}
        try {
          const tx = d.transaction(names)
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
          return {
            counts,
            ownerPresent: !!localStorage.getItem('minadent_cache_owner'),
            sessionPresent: !!localStorage.getItem('minadent-auth'),
            online: navigator.onLine,
            visibility: document.visibilityState,
            hash: location.hash,
          }
        } finally {
          d.close()
        }
      })
      .catch((e: Error) => ({ probeError: scrub(String(e)) }))
    samples.push({ elapsedMs: Date.now() - start, state, responses: { ...responses } })
    console.log(samples.at(-1))
    if (state.counts?.encounters === 1000 && state.counts?.manual_reminders === 5000) break
  }
  await page.screenshot({ path: 'audit-output/local-volume-2026-11-01/webkit-diagnostic-linux-extended.png' })
} finally {
  fs.writeFileSync(
    'audit-output/local-volume-2026-11-01/webkit-diagnostic-linux-extended.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Local Linux Docker WebKit iPhone emulation diagnostics, no API stubs; no physical phone',
        samples,
        failures,
        consoleMessages,
      },
      null,
      2
    )
  )
  await context.close()
  await browser.close()
}
