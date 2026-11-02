import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { webkit, devices } = require('@playwright/test')
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json'), 'utf8'))
const mode = process.argv[2] || 'normal'
const browser = await webkit.launch()
const context = await browser.newContext({
  ...devices['iPhone 13'],
  ...(mode === 'low-raster' ? { deviceScaleFactor: 1, reducedMotion: 'reduce' } : {}),
  baseURL: 'http://127.0.0.1:4191',
  serviceWorkers: 'block',
})
await context.route('**/*', (r: any) =>
  new URL(r.request().url()).hostname.endsWith('supabase.co') ? r.abort() : r.continue()
)
const observer = () => {
  const timings: unknown[] = []
  Reflect.set(window, '__volumeTimings', timings)
  const record = (x: unknown) => {
    timings.push(x)
    if (timings.length > 300) timings.shift()
  }
  const nativeFetch = window.fetch.bind(window)
  window.fetch = async (...args) => {
    const start = performance.now()
    const r = await nativeFetch(...args)
    try {
      const u = new URL(typeof args[0] === 'string' ? args[0] : (args[0] as Request).url, location.href)
      if (u.port === '54321')
        record({ kind: 'fetch-headers', table: u.pathname.split('/').pop(), ms: Math.round(performance.now() - start) })
    } catch {}
    return r
  }
  const nativeJson = Response.prototype.json
  Response.prototype.json = async function () {
    const start = performance.now()
    const value = await nativeJson.call(this)
    try {
      const u = new URL(this.url, location.href)
      if (u.port === '54321')
        record({
          kind: 'json',
          table: u.pathname.split('/').pop(),
          rows: Array.isArray(value) ? value.length : null,
          ms: Math.round(performance.now() - start),
        })
    } catch {}
    return value
  }
  const nativeTransaction = IDBDatabase.prototype.transaction
  IDBDatabase.prototype.transaction = function (...args) {
    const start = performance.now()
    const tx = nativeTransaction.apply(this, args)
    try {
      const names = Array.from(tx.objectStoreNames)
      tx.addEventListener(
        'complete',
        () => record({ kind: 'idb', stores: names, mode: tx.mode, ms: Math.round(performance.now() - start) }),
        { once: true }
      )
    } catch {}
    return tx
  }
}
const serialized = observer.toString()
fs.writeFileSync(
  `audit-output/local-volume-2026-11-01/webkit-observer-${mode}.json`,
  JSON.stringify(
    {
      containsExternalNameHelper: serialized.includes('__name'),
      scope: 'Observer serialization diagnostic, no application behavior claim',
    },
    null,
    2
  )
)
// tsx may add __name calls to nested named functions. Supply the identity
// helper inside the raw browser script instead of relying on the host scope.
await context.addInitScript({ content: `(()=>{const __name=(fn)=>fn;(${serialized})();})()` })
const page = await context.newPage()
const errors: string[] = []
page.on('pageerror', (e: Error) => errors.push(e.message.slice(0, 200)))
try {
  await page.goto('/')
  await page.locator('input[type=email]').fill(f.accounts[0].email)
  await page.locator('input[type=password]').fill(f.accounts[0].password)
  await page.locator('button[type=submit]').click()
  await page.waitForTimeout(35000)
  const timings = await page.evaluate(() => Reflect.get(window, '__volumeTimings'))
  const report = {
    executedAt: new Date().toISOString(),
    mode,
    environment:
      'Diagnostic WebKit iPhone-layout emulation with native fetch/JSON/IDB timing observers; low-raster mode changes DPR and reduced-motion preference, not an acceptance pass',
    timings,
    errors,
  }
  fs.writeFileSync(`audit-output/local-volume-2026-11-01/webkit-timing-${mode}.json`, JSON.stringify(report, null, 2))
  console.log(report)
} finally {
  await context.close()
  await browser.close()
}
