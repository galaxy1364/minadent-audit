import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync, execFileSync } from 'node:child_process'
import { fingerprintAcceptanceSource } from '../../artifacts/minadent/scripts/acceptance-gate.mjs'
import { computeE2EBuildFingerprint } from '../../artifacts/minadent/scripts/e2e-build-fingerprint.mjs'

const dir = 'audit-output/local-volume-2026-11-01/'
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const cfg = read(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
const fixture = read(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json'))
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Only local fixture evidence')
process.env.VITE_SUPABASE_URL = cfg.url
process.env.VITE_SUPABASE_ANON_KEY = cfg.anon
const runtime = read('artifacts/minadent/dist/local-volume-final/.minadent-e2e-build.json')
if (computeE2EBuildFingerprint(path.resolve('artifacts/minadent'), process.cwd()) !== runtime.sourceFingerprint)
  throw Error('Final served build no longer matches source')
const unit = read(dir + 'full-unit-refresh-final.json')
if (unit.numPassedTests !== 2079 || unit.numFailedTests || unit.numPendingTests || !unit.success)
  throw Error('Unexpected final unit result')
const ui = read(dir + 'browser-roles-all.json'),
  extended = read(dir + 'browser-extended-owner.json')
for (const [report, count] of [
  [ui, 66],
  [extended, 20],
])
  if (
    report.sourceRuntimeFingerprint !== runtime.sourceFingerprint ||
    report.results.length !== count ||
    report.results.some((r) => r.status !== 'passed') ||
    report.errors.length ||
    report.productionRequestsBlocked
  )
    throw Error('Final browser scope does not match source or expected outcome')
const load = read(dir + 'full-table-load-64.json')
if (
  load.tables.length !== 43 ||
  load.stages.at(-1).concurrency !== 64 ||
  load.stages.some((s) => s.status !== 'passed')
)
  throw Error('Unexpected full-read capacity result')
const pagination = read(dir + 'treatment-pagination-green.json')
const android = read(dir + 'treatment-pagination-green-android.json')
for (const report of [pagination, android])
  if (report.results.length !== 4 || report.results.some((r) => r.status !== 'passed') || report.errors.length)
    throw Error('Unaccepted pagination result')
const gate = spawnSync(
  process.execPath,
  ['artifacts/minadent/scripts/acceptance-gate.mjs', 'docs/acceptance/next-release-results.json'],
  { encoding: 'utf8' }
)
if (gate.error || !gate.stdout) throw gate.error || Error('Missing canonical decision')
const decision = JSON.parse(gate.stdout)
if (gate.status !== 1 || decision.allowed !== false) throw Error('Comprehensive decision changed; review explicitly')
fs.writeFileSync(dir + 'release-decision.json', gate.stdout)
const rawNames = [
  'sql-volume-fixture-initial.json',
  'sql-volume-fixture.json',
  'sql-volume-extended.json',
  'volume-integrity.json',
  'manager-profile-probe.json',
  'manager-before-permission-fixture.json',
  'manager-profile-green.json',
  'implant-fixture-correction.json',
  'patient-rls-plan-red.json',
  'patient-rls-plan-before-apply-probe.json',
  'patient-rls-plan-green.json',
  'patient-keyset.json',
  'authenticated-load-red.json',
  'authenticated-load-after-patient-fix-before-oracle-correction.json',
  'authenticated-load.json',
  'full-table-load.json',
  'full-table-load-64.json',
  'local-patient-actions-2026-11-02T03-58-39.071Z.json',
  'browser-roles-owner-red.json',
  'browser-roles-owner-route-harness-invalid.json',
  'browser-roles-owner-search-harness-invalid.json',
  'browser-roles-all-before-search-oracle-correction.json',
  'browser-roles-all-before-treatment-pagination.json',
  'browser-roles-all.json',
  'browser-extended-owner.json',
  'browser-refresh-red.json',
  'browser-refresh-green.json',
  'patient-refresh-unit-red.json',
  'patient-refresh-unit-final.json',
  'pagination-refresh-unit-red.json',
  'pagination-refresh-unit-green.json',
  'full-unit-refresh-final.json',
  'treatment-pagination-red.json',
  'treatment-pagination-after-bounds-before-refresh-fix.json',
  'treatment-pagination-refresh-red.json',
  'treatment-pagination-green.json',
  'treatment-pagination-green-android.json',
  'treatment-pagination-green-iphone.json',
  'static-checks.json',
  'MD-VOLUME-ROOT-RULES-001.log',
  'ruflo-phase-check.json',
  'webkit-diagnostic.json',
  'webkit-isolated-storage.json',
  'webkit-observer-normal.json',
  'webkit-timing-normal-invalid.json',
  'webkit-timing-normal-invalid-2.json',
  'webkit-timing-normal.json',
  'linux-browser-toolchain.json',
  'webkit-diagnostic-linux.json',
  'webkit-diagnostic-linux-extended.json',
  'webkit-resource-stop.json',
  'treatment-pagination-iphone-linux-before-login-precondition.json',
  'treatment-pagination-green-iphone-linux.json',
  'release-decision.json',
  'owner-patients.png',
  'owner-calendar.png',
  'extended-owner-patient-detail.png',
  'treatment-pagination-green-android.png',
  'LIVE-VOLUME-FA.md',
]
const scripts = fs
  .readdirSync(dir)
  .filter((f) => /\.(mjs|mts)$/.test(f))
  .map((f) => dir + f)
const selected = [
  ...rawNames.map((f) => dir + f),
  ...scripts,
  '.gitattributes',
  'artifacts/minadent/src/pages/Patients.tsx',
  'artifacts/minadent/src/pages/Patients.test.tsx',
  'artifacts/minadent/src/pages/Treatments.tsx',
  'artifacts/minadent/src/components/ListPagination.tsx',
  'artifacts/minadent/src/components/ListPagination.test.tsx',
  'artifacts/minadent/supabase/migrations/20261101210203_optimize_patient_rls_initplans.sql',
  'artifacts/minadent/supabase/migrations/20261101210320_support_existing_manager_login_role.sql',
  'artifacts/minadent/supabase/local/README.md',
  'artifacts/minadent/docs/PERMANENT_MEMORY.md',
  'artifacts/minadent/docs/CHANGELOG.md',
  'docs/superpowers/plans/2026-11-01-real-local-volume.md',
]
const secrets = [
  cfg.anon,
  cfg.service,
  ...cfg.accounts.flatMap((a) => [a.password, a.email]),
  ...fixture.accounts.flatMap((a) => [a.password, a.email]),
].filter((s) => typeof s === 'string' && s.length >= 12)
for (const file of selected) {
  const bytes = fs.readFileSync(file)
  if (secrets.some((s) => bytes.includes(Buffer.from(s))))
    throw Error('Credential match in selected task file: ' + file)
}
const manifest = {
  assessedAt: new Date().toISOString(),
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  candidate: 'Unpublished local volume candidate; comprehensive acceptance denied',
  repositorySourceFingerprint: await fingerprintAcceptanceSource(process.cwd()),
  runtimeSourceFingerprint: runtime.sourceFingerprint,
  passed: {
    unitTests: unit.numPassedTests,
    unitFiles: unit.testResults.length,
    roleUiExecutions: 66,
    extendedUiExecutions: 20,
    independentSqlChecks: 29,
    patientActionReruns: 49,
    paginationExecutions: { desktop: 4, androidEmulation: 4 },
    maxIndependentReadAccounts: 64,
    readTables: 43,
  },
  fullReadStage64: {
    requests: load.stages.at(-1).requests,
    p95Ms: load.stages.at(-1).p95Ms,
    p99Ms: load.stages.at(-1).p99Ms,
    errors: load.stages.at(-1).errors,
  },
  failedUnaccepted: [
    {
      scope: 'Windows WebKit iPhone emulation cold import',
      evidence: dir + 'treatment-pagination-green-iphone.json',
      reason: 'Native isolated engine also takes about 7.55s per 500 writes; not physical-device evidence',
    },
    {
      scope: 'Linux WebKit iPhone emulation cold import',
      evidence: dir + 'treatment-pagination-green-iphone-linux.json',
      reason:
        '90-second functional deadline failed; extended diagnostic reached 42000 patients at 158449ms. Dedicated 2GiB/2CPU browser hit cgroup memory limits; stopped to preserve host headroom. No physical-device acceptance.',
    },
  ],
  invalidInitialEvidence: [
    'non-hash navigation',
    'unopened search surface',
    'incorrect Persian-digit expectation',
    'unconfigured test manager permissions',
    'unsupported synthetic implant stage',
    'tsx observer serialization helper',
  ],
  notRunOrIncomplete: [
    'All role CRUD/lifecycles',
    'All concurrent financial writes/conflicts',
    'Physical iPhone/Android',
    'Provider delivery',
    'Independent cloud restore',
    'Contract-effective monthly doctor settlement',
    'Hosted capacity and endurance',
  ],
  canonicalDecision: { allowed: decision.allowed, exitCode: gate.status, problems: decision.problems.length },
  selected: [...new Set(selected)].map((file) => ({ path: file, sha256: hash(file) })),
}
fs.writeFileSync(dir + 'volume-evidence.json', JSON.stringify(manifest, null, 2))
console.log({
  selected: manifest.selected.length,
  unit: unit.numPassedTests,
  roles: 66,
  extended: 20,
  maxReadAccounts: 64,
  canonicalAllowed: decision.allowed,
  bytes: manifest.selected.reduce((n, a) => n + fs.statSync(a.path).size, 0),
})
