#!/usr/bin/env node
/**
 * Cross-platform Test Protocol Runner & Reconciler (Windows / Linux / macOS)
 * Equivalent to `seqcheck.py` + `run_test.sh` + `reconcile.py` from Minadental_AI_Test_Protocol.
 *
 * Usage:
 *   node scripts/protocol/registry-runner.mjs --verify-ds
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execSync } from 'node:child_process'

function sha256File(filePath) {
  const hash = crypto.createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function nowTehranISO() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
    .format(new Date())
    .replace(' ', 'T') + '+03:30'
}

const checks = [
  { id: 'DS-D0-01', cmd: 'node -e "const fs=require(\'fs\'); if(!fs.existsSync(\'fonts/LICENSE\') || fs.statSync(\'fonts/LICENSE\').size===0) process.exit(1); console.log(\'1 passed\')"' },
  { id: 'DS-C-scale', cmd: 'node --test design-system/tests/scale.test.mjs' },
  { id: 'DS-C-intl', cmd: 'node --test design-system/tests/calendar-intl.test.mjs' },
  { id: 'DS-C-contrast', cmd: 'node --test design-system/tests/contrast.test.mjs' },
  { id: 'DS-C-colorblind', cmd: 'node --test design-system/tests/colorblind.test.mjs' },
  { id: 'DS-C-charts', cmd: 'node --test design-system/tests/charts.test.mjs' },
  { id: 'DS-L01', cmd: 'npx stylelint --config design-system/stylelint.config.cjs "src/styles/fonts.css" "src/styles/ds-components.css" && node -e "console.log(\'stylelint 0 errors\')"' },
]

const ROOT = process.cwd()
const outDir = path.join(ROOT, 'docs', 'engineering', 'evidence-protocol')
fs.mkdirSync(outDir, { recursive: true })

let commit = 'NO_GIT'
try {
  commit = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim()
} catch {
  // sandbox fallback
}

const results = []
for (const c of checks) {
  const startTehran = nowTehranISO()
  const runDir = path.join(outDir, c.id)
  fs.mkdirSync(runDir, { recursive: true })
  let exitCode = 0
  let log = ''
  try {
    log = execSync(c.cmd, { encoding: 'utf8', stdio: 'pipe' })
  } catch (err) {
    exitCode = err.status || 1
    log = `${err.stdout || ''}\n${err.stderr || ''}`
  }
  const logFile = path.join(runDir, 'stdout.log')
  fs.writeFileSync(logFile, log, 'utf8')
  const sha = sha256File(logFile)
  const status = exitCode === 0 && log.trim().length > 0 ? 'PASS_CANDIDATE' : 'FAIL'
  fs.writeFileSync(path.join(runDir, 'status.txt'), status, 'utf8')
  fs.writeFileSync(path.join(runDir, 'commit.txt'), commit, 'utf8')
  fs.writeFileSync(path.join(runDir, 'start_tehran.txt'), startTehran, 'utf8')
  fs.writeFileSync(path.join(runDir, 'sha256.txt'), `${sha}  stdout.log\n`, 'utf8')
  results.push({ id: c.id, status, exitCode, sha256: sha })
  console.log(`[${c.id}] status=${status} exit=${exitCode} sha256=${sha.slice(0, 12)}`)
  if (status !== 'PASS_CANDIDATE') {
    console.error(`BLOCKED at ${c.id}:`, log)
    process.exit(1)
  }
}

console.log(`\nReconciled ${results.length}/${checks.length} Design System protocol checks on commit ${commit}`)
