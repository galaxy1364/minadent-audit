import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const playwright = require('@playwright/test')
const tools = {}
for (const name of ['@playwright/test', 'vitest', 'axe-core', 'typescript', 'eslint', '@supabase/supabase-js']) {
  tools[name] = require(`${name}/package.json`).version
}
const results = []
for (const name of ['chromium', 'firefox', 'webkit']) {
  let browser
  try {
    browser = await playwright[name].launch()
    const page = await browser.newPage()
    await page.setContent('<main><h1>Local toolchain probe</h1></main>')
    const visible = await page.getByRole('heading', { name: 'Local toolchain probe' }).isVisible()
    results.push({
      id: 'MD-TOOL-BROWSER-001',
      engine: name,
      status: visible ? 'passed' : 'failed',
      version: browser.version(),
    })
  } catch (e) {
    results.push({ id: 'MD-TOOL-BROWSER-001', engine: name, status: 'failed', observed: String(e).slice(0, 300) })
  } finally {
    await browser?.close()
  }
}
const containers = execFileSync(
  'docker',
  ['ps', '--filter', 'label=com.supabase.cli.project=minadent', '--format', '{{json .}}'],
  { encoding: 'utf8' }
)
  .trim()
  .split('\n')
  .map((s) => JSON.parse(s))
  .map((c) => ({ name: c.Names, status: c.Status }))
const report = {
  executedAt: new Date().toISOString(),
  node: process.version,
  tools,
  results,
  containers,
  limitations:
    'Browser-engine launch check only, not physical-device or full application acceptance. Docker logging collector restart is reported separately.',
}
fs.writeFileSync('audit-output/acceptance-2026-11-01/continuation-toolchain.json', JSON.stringify(report, null, 2))
console.log({ tools, results, containers })
if (results.some((r) => r.status === 'failed')) process.exitCode = 1
