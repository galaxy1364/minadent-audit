import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { computeE2EBuildFingerprint } from '../../artifacts/minadent/scripts/e2e-build-fingerprint.mjs'
const app = path.resolve('artifacts/minadent')
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local only')
process.env.VITE_SUPABASE_URL = cfg.url
process.env.VITE_SUPABASE_ANON_KEY = cfg.anon
process.env.PORT = '4196'
process.env.BASE_PATH = '/'
const sourceFingerprint = computeE2EBuildFingerprint(app, process.cwd())
const results = []
for (const [id, bin, args] of [
  ['MD-FIN-BUILD-SOURCE', 'typescript/bin/tsc', ['-p', 'tsconfig.json', '--noEmit']],
  ['MD-FIN-BUILD-TESTS', 'typescript/bin/tsc', ['-p', 'tsconfig.test.json', '--noEmit']],
  [
    'MD-FIN-BUILD-BUNDLE',
    'vite/bin/vite.js',
    ['build', '--config', 'vite.config.ts', '--outDir', 'dist/financial-directory-candidate'],
  ],
]) {
  const r = spawnSync(process.execPath, [path.join(app, 'node_modules', bin), ...args], {
    cwd: app,
    env: process.env,
    encoding: 'utf8',
    maxBuffer: 5000000,
  })
  fs.writeFileSync(`audit-output/role-workflows-2026-11-02/${id}.log`, (r.stdout || '') + (r.stderr || ''))
  results.push({ id, status: r.status === 0 ? 'passed' : 'failed', exitCode: r.status })
  if (r.status !== 0) throw Error('Candidate build failed: ' + id)
}
if (sourceFingerprint !== computeE2EBuildFingerprint(app, process.cwd())) throw Error('Source changed during build')
fs.writeFileSync(
  path.join(app, 'dist/financial-directory-candidate/.minadent-e2e-build.json'),
  JSON.stringify({ sourceFingerprint })
)
fs.writeFileSync(
  'audit-output/role-workflows-2026-11-02/build-final.json',
  JSON.stringify({ executedAt: new Date().toISOString(), sourceFingerprint, results }, null, 2)
)
console.log(results)
