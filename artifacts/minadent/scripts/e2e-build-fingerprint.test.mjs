import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { computeE2EBuildFingerprint } from './e2e-build-fingerprint.mjs'

const roots = []
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'minadent-e2e-fingerprint-'))
  roots.push(root)
  mkdirSync(join(root, 'src'))
  mkdirSync(join(root, 'public'))
  writeFileSync(join(root, 'src', 'main.ts'), 'export const value = 1')
  writeFileSync(join(root, 'public', 'sw.js'), '/* worker v1 */')
  writeFileSync(join(root, 'package.json'), '{"version":"3.8.13"}')
  return root
}
afterEach(() => {
  for (const root of roots.splice(0)) {
    const absolute = resolve(root)
    if (!absolute.startsWith(resolve(tmpdir()) + sep) || !absolute.includes('minadent-e2e-fingerprint-'))
      throw new Error('Unexpected test cleanup path')
    rmSync(absolute, { recursive: true, force: true })
  }
})
it('detects a source change even when the application version is unchanged', () => {
  const root = fixture()
  const before = computeE2EBuildFingerprint(root)
  writeFileSync(join(root, 'src', 'main.ts'), 'export const value = 2')
  expect(computeE2EBuildFingerprint(root)).not.toBe(before)
})
it('detects a changed worker while ignoring test-only source edits', () => {
  const root = fixture()
  const before = computeE2EBuildFingerprint(root)
  writeFileSync(join(root, 'src', 'main.test.ts'), 'test fixture only')
  expect(computeE2EBuildFingerprint(root)).toBe(before)
  writeFileSync(join(root, 'public', 'sw.js'), '/* worker v2 */')
  expect(computeE2EBuildFingerprint(root)).not.toBe(before)
})
it('keeps private environment values out of the build identity', () => {
  const root = fixture()
  writeFileSync(join(root, '.env.local'), 'VITE_SUPABASE_URL=https://fixture.invalid\nPRIVATE_TEST_SECRET=first')
  const before = computeE2EBuildFingerprint(root)
  writeFileSync(join(root, '.env.local'), 'VITE_SUPABASE_URL=https://fixture.invalid\nPRIVATE_TEST_SECRET=second')
  expect(computeE2EBuildFingerprint(root)).toBe(before)
  writeFileSync(join(root, '.env.local'), 'VITE_SUPABASE_URL=https://different.invalid\nPRIVATE_TEST_SECRET=second')
  expect(computeE2EBuildFingerprint(root)).not.toBe(before)
})
