/**
 * Control test for the sync_version probe.
 *
 * A probe that only ever prints "present" proves nothing: if the API answered
 * 200 to a column that cannot exist, or answered 404 for a table that is
 * missing, the same word would come out. So this asserts the control first —
 * a column that cannot exist must be reported absent — and only then reports
 * on the real columns.
 *
 * The earlier version of this script printed raw statuses and exited 0 no
 * matter what, so a failing control still looked like a clean run, and it
 * covered only 4 of the 7 tables probe-production.mjs claims to check.
 *
 * Exits non-zero when any assertion fails, so it can gate a deploy decision.
 *
 * Read-only. Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node verify-probe.mjs
 */
import { requireEnv, probeColumn } from './lib/supabase-inspect.mjs'

const { url, key } = requireEnv()

// Must match probe-production.mjs exactly. A fourth divergent copy of this
// list is how the two scripts came to disagree.
const TABLES = ['patients', 'appointments', 'encounters', 'payments', 'perio_exams', 'ortho_exams', 'treatments']
const BOGUS = 'zz_definitely_not_a_column_zz'

const failures = []
const expect = (table, column, want, got) => {
  const ok = got.verdict === want
  if (!ok) failures.push(`${table}.${column}: expected ${want}, got ${got.verdict} (HTTP ${got.status})`)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${table.padEnd(14)} ${column.padEnd(32)} ${got.verdict}${got.status !== null ? ` (HTTP ${got.status})` : ''}`)
  return ok
}

console.log('control — a column that cannot exist must be reported absent:')
for (const t of TABLES) {
  expect(t, BOGUS, 'absent', await probeColumn(url, key, t, BOGUS))
}

console.log('\nreal column under the same code path:')
const syncVerdicts = new Map()
for (const t of TABLES) {
  const r = await probeColumn(url, key, t, 'sync_version')
  syncVerdicts.set(t, r.verdict)
  console.log(`  ${t.padEnd(14)} sync_version: ${r.verdict}${r.status !== null ? ` (HTTP ${r.status})` : ''}`)
}

// An inconclusive probe is a failure here, not a pass. Treating "I could not
// tell" as "the column is there" is the specific error this control exists to
// prevent.
for (const [t, v] of syncVerdicts) {
  if (v === 'unknown') failures.push(`${t}.sync_version: probe was inconclusive`)
}

console.log('\nknown-present column, to show 200 is reachable:')
for (const t of TABLES) {
  expect(t, 'id', 'present', await probeColumn(url, key, t, 'id'))
}

if (failures.length) {
  console.error(`\nCONTROL FAILED — ${failures.length} assertion(s):`)
  for (const f of failures) console.error(`  - ${f}`)
  console.error('\nDo not treat the sync_version result above as valid.')
  process.exit(1)
}
console.log('\nCONTROL PASSED — the probe can detect an absent column, so the sync_version verdicts above are real.')
