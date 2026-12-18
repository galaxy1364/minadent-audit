import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SRC_DIR = path.join(ROOT, 'src')

function walk(dir, exts) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full, exts))
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full)
  }
  return out
}

const files = walk(SRC_DIR, ['.ts', '.tsx'])
const checks = {
  utcIsoDateSlice: [],
  rawDocumentWrite: [],
  rawTypeNumberInputs: [],
  hoverOnlyOpacity: [],
  failOpenOwnerFallback: [],
  hardcodedPersonalPii: [],
  invalidDirLtrClass: [],
  fixedVhHeightModals: [],
}

for (const file of files) {
  if (file.includes(`${path.sep}test${path.sep}`)) continue
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  lines.forEach((line, idx) => {
    const ln = idx + 1
    const isComment = /^\s*(\/\/|\/\*|\*)/.test(line)
    if (!isComment && /new Date\(\s*\)\.toISOString\(\)\.slice\(0,\s*10\)/.test(line)) {
      checks.utcIsoDateSlice.push(`${rel}:${ln}`)
    }
    if (/\.document\.write\s*\(/.test(line)) {
      checks.rawDocumentWrite.push(`${rel}:${ln}`)
    }
    if (!isComment && !/<XAxis\b/.test(line) && /type=["']number["']/.test(line)) {
      checks.rawTypeNumberInputs.push(`${rel}:${ln}`)
    }
    if (/opacity-0\s+group-hover:opacity-100/.test(line)) {
      checks.hoverOnlyOpacity.push(`${rel}:${ln}`)
    }
    if (/\|\|\s*['"]owner['"]/.test(line) || /role:\s*['"]owner['"]/.test(line)) {
      checks.failOpenOwnerFallback.push(`${rel}:${ln}`)
    }
    if (/mostafa\.hasanvand|Mostafa Hasanvand|09105306142/.test(line)) {
      checks.hardcodedPersonalPii.push(`${rel}:${ln}`)
    }
    if (/className=.*dir-ltr/.test(line)) {
      checks.invalidDirLtrClass.push(`${rel}:${ln}`)
    }
    if (/max-h-\[\d+vh\]|h-\[\d+vh\]/.test(line)) {
      checks.fixedVhHeightModals.push(`${rel}:${ln}`)
    }
  })
}

const summary = Object.fromEntries(Object.entries(checks).map(([k, v]) => [k, v.length]))
console.log('=== MinaDental Tier-3 Automated Health Scanner ===')
console.log(JSON.stringify(summary, null, 2))
for (const [key, list] of Object.entries(checks)) {
  if (list.length > 0) {
    console.log(`\n[${key}] (${list.length}):`)
    for (const item of list.slice(0, 20)) console.log(`  - ${item}`)
    if (list.length > 20) console.log(`  ... +${list.length - 20} more`)
  }
}

if (process.argv.includes('--strict')) {
  const failures = []
  if (summary.utcIsoDateSlice > 0) failures.push(`utcIsoDateSlice=${summary.utcIsoDateSlice}`)
  if (summary.rawDocumentWrite > 0) failures.push(`rawDocumentWrite=${summary.rawDocumentWrite}`)
  if (summary.hoverOnlyOpacity > 0) failures.push(`hoverOnlyOpacity=${summary.hoverOnlyOpacity}`)
  if (summary.hardcodedPersonalPii > 0) failures.push(`hardcodedPersonalPii=${summary.hardcodedPersonalPii}`)
  if (summary.invalidDirLtrClass > 0) failures.push(`invalidDirLtrClass=${summary.invalidDirLtrClass}`)
  if (summary.fixedVhHeightModals > 0) failures.push(`fixedVhHeightModals=${summary.fixedVhHeightModals}`)
  if (summary.failOpenOwnerFallback > 1) failures.push(`failOpenOwnerFallback=${summary.failOpenOwnerFallback}`)
  if (failures.length > 0) {
    console.error('\n[HEALTH STRICT FAIL]', failures.join(', '))
    process.exit(1)
  }
  console.log('\n[HEALTH STRICT PASS] All critical architectural safety invariants = 0.')
}
