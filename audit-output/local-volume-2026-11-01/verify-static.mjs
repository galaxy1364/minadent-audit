import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
const root = process.cwd()
const app = path.join(root, 'artifacts/minadent')
const require = createRequire(path.join(app, 'package.json'))
const tsc = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin/tsc')
const eslint = path.join(path.dirname(require.resolve('eslint/package.json')), 'bin/eslint.js')
const prettier = path.join(path.dirname(require.resolve('prettier/package.json')), 'bin/prettier.cjs')
const changed = [
  'src/pages/Patients.tsx',
  'src/pages/Patients.test.tsx',
  'src/pages/Treatments.tsx',
  'src/components/ListPagination.tsx',
  'src/components/ListPagination.test.tsx',
]
const jobs = [
  { id: 'MD-VOLUME-STATIC-SOURCE-001', args: [tsc, '-p', 'tsconfig.json', '--noEmit'], cwd: app },
  { id: 'MD-VOLUME-STATIC-TESTS-001', args: [tsc, '-p', 'tsconfig.test.json', '--noEmit'], cwd: app },
  { id: 'MD-VOLUME-STATIC-LINT-001', args: [eslint, '.'], cwd: app },
  { id: 'MD-VOLUME-STATIC-FORMAT-001', args: [prettier, '--check', ...changed], cwd: app },
  { id: 'MD-VOLUME-ROOT-RULES-001', args: ['--import', 'tsx', 'scripts/verify-suite.mjs'], cwd: root },
]
const results = []
for (const job of jobs) {
  const r = spawnSync(process.execPath, job.args, { cwd: job.cwd, encoding: 'utf8', maxBuffer: 5_000_000 })
  fs.writeFileSync(`audit-output/local-volume-2026-11-01/${job.id}.log`, (r.stdout || '') + (r.stderr || ''))
  const rules = job.id === 'MD-VOLUME-ROOT-RULES-001' ? r.stdout.match(/ALL (\d+)\/(\d+) TESTS PASSED/) : null
  results.push({
    id: job.id,
    status: r.status === 0 ? 'passed' : 'failed',
    exitCode: r.status,
    ...(rules ? { internalAssertionsPassed: Number(rules[1]), internalAssertionsTotal: Number(rules[2]) } : {}),
  })
  console.log(results.at(-1))
}
fs.writeFileSync(
  'audit-output/local-volume-2026-11-01/static-checks.json',
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      results,
      limitations:
        'Static/compiler/internal-rule checks, not clinical validation, bank transactions or provider delivery',
    },
    null,
    2
  )
)
if (results.some((r) => r.status !== 'passed')) process.exitCode = 1
