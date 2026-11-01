import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'

const prefix = 'audit-output/acceptance-2026-11-01/'
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const gate = spawnSync(
  process.execPath,
  ['artifacts/minadent/scripts/acceptance-gate.mjs', 'docs/acceptance/next-release-results.json'],
  { encoding: 'utf8' }
)
if (gate.error || !gate.stdout) throw gate.error || Error('No canonical decision')
const decision = JSON.parse(gate.stdout)
if (gate.status !== 1 || decision.allowed !== false)
  throw Error('Unexpected comprehensive acceptance decision; review explicitly')
fs.writeFileSync(prefix + 'continuation-release-decision.json', gate.stdout)
const names = [
  'RUFLO-CONTINUATION-FA.md',
  'ruflo-installation.json',
  'ruflo-mcp-discovery.json',
  'ruflo-mcp-exercise.json',
  'ruflo-mcp-registered.json',
  'local-patient-actions-2026-11-01T20-28-01.783Z.json',
  'local-patient-actions-2026-11-01T20-44-15.719Z.json',
  'continuation-two-browser-results.json',
  'continuation-toolchain.json',
  'continuation-release-decision.json',
  'test-local-patient-actions.mjs',
  'verify-ruflo-mcp.mjs',
  'verify-test-toolchain.mjs',
  'test-continuation-two-browser.mts',
  'build-continuation-evidence.mjs',
].map((f) => prefix + f)
names.push('task_plan.md', 'progress.md', 'findings.md', 'docs/superpowers/plans/2026-11-01-local-server-acceptance.md')
const cfg = json(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
const secrets = [cfg.anon, cfg.service, ...cfg.accounts.map((a) => a.password)].filter(
  (s) => typeof s === 'string' && s.length >= 12
)
for (const f of names) {
  const bytes = fs.readFileSync(f)
  if (secrets.some((s) => bytes.includes(Buffer.from(s)))) throw Error('Credential match in selected evidence: ' + f)
}
const previous = json(prefix + 'local-server-evidence.json')
for (const artifact of [previous.manifest, ...previous.selectedSources]) {
  if (sha(artifact.path) !== artifact.sha256) throw Error('Previous evidence bytes changed: ' + artifact.path)
}
const patient = json(prefix + 'local-patient-actions-2026-11-01T20-44-15.719Z.json')
const ui = json(prefix + 'continuation-two-browser-results.json')
const ruflo = json(prefix + 'ruflo-mcp-registered.json')
for (const [expected, result] of [
  [49, patient],
  [8, ui],
  [4, ruflo],
]) {
  if (result.results.length !== expected || result.results.some((r) => r.status !== 'passed'))
    throw Error('Selected run is not the expected passing scope')
}
const manifest = {
  executedAt: new Date().toISOString(),
  sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  scope: 'Tooling and additional local synthetic evidence; no production changes or comprehensive approval',
  newPatientApiChecksPassed: 49,
  existingUiChecksRerunPassed: 8,
  rufloProtocolChecksPassed: 4,
  semanticMemory: 'not_accepted_after_timeout',
  canonicalGate: { exitCode: gate.status, allowed: decision.allowed, problems: decision.problems.length },
  priorSelectedEvidenceHashesVerified: previous.selectedSources.length + 1,
  selected: names.map((file) => ({ path: file, sha256: sha(file) })),
}
fs.writeFileSync(prefix + 'continuation-evidence.json', JSON.stringify(manifest, null, 2))
console.log({
  patient: 49,
  uiRerun: 8,
  ruflo: 4,
  allowed: decision.allowed,
  priorHashesVerified: manifest.priorSelectedEvidenceHashesVerified,
  selectedFiles: names.length,
})
