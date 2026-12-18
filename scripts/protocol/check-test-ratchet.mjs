import fs from 'node:fs'
import path from 'node:path'

const BASELINE_PATH = path.resolve(process.cwd(), 'docs/engineering/evidence-protocol/test-baseline.json')
const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) out.push(full)
  }
  return out
}

const vitestFiles = walk('src/test')
const vitestCases = vitestFiles.reduce((sum, file) => {
  const text = fs.readFileSync(file, 'utf8')
  const matches = text.match(/\b(?:it|test)\s*\(/g)
  return sum + (matches ? matches.length : 0)
}, 0)

const e2eFiles = walk('e2e')
const errors = []
if (vitestFiles.length < baseline.minVitestFiles) {
  errors.push(`Vitest files dropped: ${vitestFiles.length} < ${baseline.minVitestFiles}`)
}
if (vitestCases < baseline.minVitestCases) {
  errors.push(`Vitest cases dropped: ${vitestCases} < ${baseline.minVitestCases}`)
}
if (e2eFiles.length < baseline.minE2eFiles) {
  errors.push(`Playwright spec files dropped: ${e2eFiles.length} < ${baseline.minE2eFiles}`)
}

if (errors.length > 0) {
  console.error('[T-ENV-003 FAIL] Test ratchet regression detected:')
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}

console.log(
  `[T-ENV-003 PASS] Ratchet intact: vitestFiles=${vitestFiles.length} (>=${baseline.minVitestFiles}), vitestCases=${vitestCases} (>=${baseline.minVitestCases}), e2eFiles=${e2eFiles.length} (>=${baseline.minE2eFiles})`
)
