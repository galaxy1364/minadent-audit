// @vitest-environment node
import { it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

it('keeps Android updates above the shipped legacy version and stable across repeat builds', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'minadent-version-test-'))
  const resolved = path.resolve(root)
  if (!resolved.startsWith(path.resolve(os.tmpdir()) + path.sep + 'minadent-version-test-'))
    throw new Error('Unexpected temporary root')
  const app = path.join(root, 'artifacts/minadent')
  try {
    for (const directory of ['scripts', 'src/lib', 'public'])
      fs.mkdirSync(path.join(app, directory), { recursive: true })
    fs.mkdirSync(path.join(root, 'android/app'), { recursive: true })
    fs.copyFileSync(
      fileURLToPath(new URL('./sync-version.mjs', import.meta.url)),
      path.join(app, 'scripts/sync-version.mjs')
    )
    fs.writeFileSync(
      path.join(app, 'src/lib/appVersion.ts'),
      "export const APP_VERSION = '3.8.11'\nexport const BUILD_DATE = '2026-10-30'\nexport const RELEASE_NOTES = 'Audit release'\n"
    )
    fs.writeFileSync(path.join(app, 'public/version.json'), '{}')
    fs.writeFileSync(path.join(app, 'package.json'), '{"version":"3.8.11","type":"module"}')
    const gradle = path.join(root, 'android/app/build.gradle')
    fs.writeFileSync(gradle, 'versionCode 308000\nversionName "3.8.0"\n')
    const run = (bump) =>
      execFileSync(process.execPath, [path.join(app, 'scripts/sync-version.mjs')], {
        env: { ...process.env, MINADENT_BUMP: bump ? 'true' : 'false' },
      })
    const code = () => Number(fs.readFileSync(gradle, 'utf8').match(/versionCode (\d+)/)[1])
    run(false)
    const first = code()
    expect(first).toBeGreaterThan(308000)
    run(false)
    expect(code()).toBe(first)
    run(true)
    expect(code()).toBeGreaterThan(first)
    expect(fs.readFileSync(gradle, 'utf8')).toContain('versionName "3.8.12"')
  } finally {
    fs.rmSync(resolved, { recursive: true, force: true })
  }
})
