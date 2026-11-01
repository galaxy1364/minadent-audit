import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {
  evaluateAcceptance,
  hashAcceptanceFiles,
  verifyLocalArtifact,
  collectAcceptanceSourceFiles,
  hashPublicBuildInputs,
} from './acceptance-gate.mjs'

const fingerprint = 'a'.repeat(64)
const policy = {
  required: [{ id: 'MD-AUTH-001', expected: 'Other clinic rows denied', environments: ['live_test_backend'] }],
}
const accepted = () => ({
  fingerprint,
  cases: [
    {
      id: 'MD-AUTH-001',
      status: 'passed',
      environment: 'live_test_backend',
      fingerprint,
      expected: 'Other clinic rows denied',
      observed: 'Denied',
      evidence: [{ path: 'audit-output/evidence.json', sha256: 'b'.repeat(64) }],
    },
  ],
})
describe('fail-closed acceptance decision', () => {
  it('includes HTML and styling build inputs and distinguishes public configuration from private secrets', () => {
    const files = collectAcceptanceSourceFiles(path.resolve(import.meta.dirname, '../../..'))
    for (const name of [
      'artifacts/minadent/index.html',
      'artifacts/minadent/tailwind.config.js',
      'artifacts/minadent/postcss.config.js',
      'tsconfig.base.json',
      'artifacts/minadent/vercel.json',
      'artifacts/minadent/supabase/functions/invite-staff/index.ts',
    ])
      expect(files.some((file) => file.name === name)).toBe(true)
    expect(
      files.some(
        (file) => file.name.startsWith('artifacts/minadent/supabase/migrations/') && file.name.endsWith('.sql')
      )
    ).toBe(true)
    expect(hashPublicBuildInputs({ VITE_API_URL: 'a', PRIVATE_KEY: 'private-a' })).toBe(
      hashPublicBuildInputs({ VITE_API_URL: 'a', PRIVATE_KEY: 'private-b' })
    )
    expect(hashPublicBuildInputs({ VITE_API_URL: 'a' })).not.toBe(hashPublicBuildInputs({ VITE_API_URL: 'b' }))
  })
  it('rejects a narrower expected outcome under a comprehensive mandatory requirement ID', () => {
    const report = accepted()
    report.cases[0].expected = 'Login page opens'
    expect(evaluateAcceptance(policy, report, fingerprint, () => true).allowed).toBe(false)
  })
  it('verifies real file contents and rejects missing, changed and outside-workspace artifacts', () => {
    const root = path.resolve(import.meta.dirname, '../../..')
    const artifact = {
      path: 'artifacts/minadent/package.json',
      sha256: crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(root, 'artifacts/minadent/package.json')))
        .digest('hex'),
    }
    expect(verifyLocalArtifact(root, artifact)).toBe(true)
    expect(verifyLocalArtifact(root, { ...artifact, sha256: '0'.repeat(64) })).toBe(false)
    expect(verifyLocalArtifact(root, { ...artifact, path: 'missing-evidence.json' })).toBe(false)
    expect(verifyLocalArtifact(root, { ...artifact, path: process.execPath })).toBe(false)
  })
  it('binds evidence to content and file names independently of directory traversal order', () => {
    const files = [
      { name: 'src/a.ts', content: 'a' },
      { name: 'src/b.ts', content: 'b' },
    ]
    expect(hashAcceptanceFiles(files)).toBe(hashAcceptanceFiles([...files].reverse()))
    expect(hashAcceptanceFiles(files)).not.toBe(hashAcceptanceFiles([{ ...files[0], content: 'changed' }, files[1]]))
    expect(hashAcceptanceFiles(files)).not.toBe(hashAcceptanceFiles([{ ...files[0], name: 'src/c.ts' }, files[1]]))
  })
  it('rejects missing, duplicate and unexecuted mandatory controls instead of accepting a large pass count', () => {
    expect(evaluateAcceptance(policy, { fingerprint, cases: [] }, fingerprint, () => true).allowed).toBe(false)
    for (const status of ['not_run', 'blocked', 'failed', 'skipped']) {
      const report = accepted()
      report.cases[0].status = status
      expect(evaluateAcceptance(policy, report, fingerprint, () => true).allowed).toBe(false)
    }
    const report = accepted()
    report.cases.push({ ...report.cases[0] })
    expect(evaluateAcceptance(policy, report, fingerprint, () => true).allowed).toBe(false)
  })
  it('does not accept local simulation as independent live authentication or stale code as current evidence', () => {
    const report = accepted()
    report.cases[0].environment = 'local_browser'
    expect(evaluateAcceptance(policy, report, fingerprint, () => true).allowed).toBe(false)
    expect(evaluateAcceptance(policy, accepted(), 'c'.repeat(64), () => true).allowed).toBe(false)
  })
  it('requires intact artifacts and independent expectations, and rejects an empty policy', () => {
    expect(evaluateAcceptance(policy, accepted(), fingerprint, () => false).allowed).toBe(false)
    const report = accepted()
    report.cases[0].expected = ''
    expect(evaluateAcceptance(policy, report, fingerprint, () => true).allowed).toBe(false)
    expect(evaluateAcceptance({ required: [] }, accepted(), fingerprint, () => true).allowed).toBe(false)
  })
  it('accepts a matching, complete decision only with verified artifacts in the required environment', () => {
    expect(evaluateAcceptance(policy, accepted(), fingerprint, () => true)).toEqual({ allowed: true, problems: [] })
  })
})
