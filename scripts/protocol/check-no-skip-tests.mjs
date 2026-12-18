import fs from 'node:fs'
import path from 'node:path'

const FORBIDDEN = [
  { name: 'test.skip/it.skip/describe.skip', re: /\b(?:test|it|describe)\.skip\s*\(/ },
  { name: 'test.only/it.only/describe.only', re: /\b(?:test|it|describe)\.only\s*\(/ },
  { name: 'xit/xdescribe/fit/fdescribe', re: /\b(?:xit|xdescribe|fit|fdescribe)\s*\(/ },
  { name: 'test.fixme', re: /\btest\.fixme\s*\(/ },
]

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(test|spec)\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

const files = [...walk('src/test'), ...walk('e2e')]
const violations = []

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return
    for (const rule of FORBIDDEN) {
      if (rule.re.test(line)) {
        violations.push(`${file}:${idx + 1} [${rule.name}] ${trimmed}`)
      }
    }
  })
}

if (violations.length > 0) {
  console.error(`[T-ENV-002 FAIL] Found ${violations.length} forbidden test pattern(s):`)
  for (const v of violations) console.error(`  - ${v}`)
  process.exit(1)
}

console.log(`[T-ENV-002 PASS] Scanned ${files.length} test files — 0 skip/only/xit/fixme patterns found.`)
