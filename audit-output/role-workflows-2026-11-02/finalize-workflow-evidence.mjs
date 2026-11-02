import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { spawnSync, execFileSync } from 'node:child_process'
import { computeE2EBuildFingerprint } from '../../artifacts/minadent/scripts/e2e-build-fingerprint.mjs'
import { fingerprintAcceptanceSource } from '../../artifacts/minadent/scripts/acceptance-gate.mjs'
const root = process.cwd()
const app = path.resolve('artifacts/minadent')
const dir = 'audit-output/role-workflows-2026-11-02/'
const require = createRequire(path.join(app, 'package.json'))
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const cfg = read(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
const fixture = read(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json'))
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local candidate only')
process.env.VITE_SUPABASE_URL = cfg.url
process.env.VITE_SUPABASE_ANON_KEY = cfg.anon
process.env.BASE_PATH = '/'
const runtime = read(path.join(app, 'dist/financial-directory-candidate/.minadent-e2e-build.json'))
if (computeE2EBuildFingerprint(app, root) !== runtime.sourceFingerprint) throw Error('Stale candidate build')
const sourceFiles = [
  'src/lib/billingPatientDirectory.ts',
  'src/lib/billingPatientDirectory.test.ts',
  'src/lib/apiFinancialIdentity.test.ts',
  'src/lib/api.ts',
  'src/lib/posTerminal.ts',
  'src/lib/sync.ts',
  'src/lib/sync.test.ts',
  'src/pages/Billing.tsx',
  'src/components/PatientSelect.tsx',
  'src/components/PatientSelect.test.tsx',
  'src/components/PatientFinanceOverview.tsx',
  'src/components/PatientFinanceOverview.projection.test.tsx',
]
const staticResults = []
for (const [id, bin, args] of [
  ['MD-FIN-STATIC-LINT', path.join(path.dirname(require.resolve('eslint/package.json')), 'bin/eslint.js'), ['.']],
  [
    'MD-FIN-STATIC-FORMAT',
    path.join(path.dirname(require.resolve('prettier/package.json')), 'bin/prettier.cjs'),
    ['--check', ...sourceFiles],
  ],
]) {
  const r = spawnSync(process.execPath, [bin, ...args], { cwd: app, encoding: 'utf8', maxBuffer: 5000000 })
  fs.writeFileSync(dir + id + '.log', (r.stdout || '') + (r.stderr || ''))
  staticResults.push({ id, status: r.status === 0 ? 'passed' : 'failed', exitCode: r.status })
  if (r.status !== 0) throw Error('Static check failed: ' + id)
}
fs.writeFileSync(
  dir + 'static-final.json',
  JSON.stringify({ executedAt: new Date().toISOString(), results: staticResults }, null, 2)
)
const unit = read(dir + 'full-unit-final.json')
if (
  !unit.success ||
  unit.numPassedTests !== 2089 ||
  unit.numFailedTests ||
  unit.numPendingTests ||
  unit.testResults.length !== 186
)
  throw Error('Unexpected final unit results')
const browser = read(dir + 'accountant-receipt-green.json')
if (
  browser.sourceRuntimeFingerprint !== runtime.sourceFingerprint ||
  browser.results.length !== 7 ||
  browser.errors.length ||
  browser.productionRequestsBlocked ||
  browser.results.some((r) => r.status !== 'passed')
)
  throw Error('Browser acceptance incomplete')
for (const [file, count] of [
  ['server-green.json', 10],
  ['write-boundary.json', 2],
  ['build-final.json', 3],
]) {
  const report = read(dir + file)
  if (report.results.length !== count || report.results.some((r) => r.status !== 'passed'))
    throw Error('Unexpected acceptance result: ' + file)
}
if (!fs.readFileSync(dir + 'root-rules-final.log', 'utf8').includes('ALL 303/303 TESTS PASSED'))
  throw Error('Missing internal rule result')
const gate = spawnSync(
  process.execPath,
  ['artifacts/minadent/scripts/acceptance-gate.mjs', 'docs/acceptance/next-release-results.json'],
  { encoding: 'utf8' }
)
if (gate.error || !gate.stdout) throw Error('Canonical decision unavailable')
const decision = JSON.parse(gate.stdout)
if (gate.status !== 1 || decision.allowed !== false) throw Error('Comprehensive decision changed')
fs.writeFileSync(dir + 'release-decision.json', gate.stdout)
const selected = [
  ...new Set([
    ...fs
      .readdirSync(dir)
      .filter((f) => /\.(json|mjs|mts|md|png|log)$/.test(f) && f !== 'workflow-evidence.json')
      .map((f) => dir + f),
    ...sourceFiles.map((f) => 'artifacts/minadent/' + f),
    'artifacts/minadent/supabase/migrations/20261102053927_billing_patient_directory.sql',
    'artifacts/minadent/supabase/local/README.md',
    'artifacts/minadent/docs/PERMANENT_MEMORY.md',
    'artifacts/minadent/docs/CHANGELOG.md',
    'docs/superpowers/plans/2026-11-02-role-workflow-repair.md',
    '.gitattributes',
  ]),
]
const secrets = [
  cfg.anon,
  cfg.service,
  ...cfg.accounts.flatMap((a) => [a.email, a.password]),
  ...fixture.accounts.flatMap((a) => [a.email, a.password]),
].filter((s) => typeof s === 'string' && s.length >= 12)
for (const p of selected)
  if (secrets.some((s) => fs.readFileSync(p).includes(Buffer.from(s))))
    throw Error('Sensitive credential in selected evidence: ' + p)
const baseline = JSON.parse(
  execFileSync('git', ['show', 'c02c74b:audit-output/local-volume-2026-11-01/volume-evidence.json'], {
    encoding: 'utf8',
  })
)
const result = {
  assessedAt: new Date().toISOString(),
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  baselineRuntimeSourceFingerprint: baseline.runtimeSourceFingerprint,
  runtimeSourceFingerprint: runtime.sourceFingerprint,
  repositorySourceFingerprint: await fingerprintAcceptanceSource(root),
  scope: 'Local accountant patient selection and ordinary synthetic cash receipt; production unchanged',
  passed: {
    unitTests: 2089,
    unitFiles: 186,
    browserChecks: 7,
    serverReadSecurityChecks: 10,
    serverWriteDenialChecks: 2,
    internalRepositoryRules: 303,
  },
  correctionId: 'MD-FIN-ROLE-PATIENT-001',
  migrationsApplied: { local: ['20261102053927_billing_patient_directory.sql'], hosted: [] },
  preservedFailures: [
    'Initial empty patient selector',
    'Cold-ledger readiness and modal refresh',
    'Nested installment patient reference',
    'Same-principal directory reference during background refresh',
  ],
  notAccepted: [
    'Comprehensive release',
    'All cheque/installment/implant UI lifecycles',
    'Interrupted/double-submit UI recovery',
    'Physical devices',
    'Hosted capacity',
    'Provider delivery',
    'Independent backup restore',
    'Monthly doctor settlement',
  ],
  canonicalDecision: { allowed: decision.allowed, exitCode: gate.status, problems: decision.problems.length },
  rufloNativeConnectorAvailable: false,
  selected: selected.map((p) => ({ path: p, sha256: hash(p) })),
}
fs.writeFileSync(dir + 'workflow-evidence.json', JSON.stringify(result, null, 2))
console.log({ selected: selected.length, unit: 2089, browser: 7, serverChecks: 12, canonicalAllowed: decision.allowed })
