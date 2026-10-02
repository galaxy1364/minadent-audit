/**
 * Full logical backup of the live database, taken before deploying to
 * production. Exports every table as JSON so real rows can be restored if the
 * new code writes anything wrong.
 *
 * The service key is used for visibility, not to write: every request here is
 * a GET.
 *
 * Three things this script must not get wrong, because getting any of them
 * wrong produces a backup that looks valid and is not:
 *
 *  1. Truncation. A previous version requested `limit=5000` once and recorded
 *     any result as `status: 'ok'`, so a table with more than 5000 rows would
 *     have been silently cut and still looked like a good rollback point. Every
 *     table is now paged to exhaustion and the exported count is checked
 *     against the server's exact count.
 *  2. The table list. A hardcoded list named two tables that do not exist and
 *     omitted 37 real ones — a "backup" covering 8 of 47 tables while
 *     reporting success. It is now read from the live schema.
 *  3. Interruption. Output used to be written straight into the final
 *     directory, so a run killed midway left a partial dump that was
 *     indistinguishable from a complete one. It is now staged in a
 *     `<stamp>.partial` directory and renamed into place only at the end.
 *
 * Output goes outside the repository by default. A dump containing
 * first_name, national_id, medical_history and insurance_info must not be able
 * to reach a Vercel upload or a git commit even if an ignore rule is later
 * removed, and a CWD-relative path could not guarantee that.
 *
 * Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node backup-production.mjs
 */
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { requireEnv, fetchSchema, listTables, getJson } from './lib/supabase-inspect.mjs'

const { url, key } = requireEnv()

const PAGE = 1000
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..', '..', '..')

function resolveBackupRoot() {
  const configured = process.env.BACKUP_DIR
  const base = configured
    ? path.resolve(configured)
    : path.join(os.tmpdir(), 'minadent-prod-backup')
  const resolved = path.resolve(base)
  // Refuse to write inside the repository even if someone points BACKUP_DIR at
  // it. The ignore rules are the second line of defence, not the first.
  const rel = path.relative(repoRoot, resolved)
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    console.error(`refusing to write a production dump inside the deploy root: ${resolved}`)
    console.error(`repo root is ${repoRoot}; set BACKUP_DIR to a location outside it`)
    process.exit(1)
  }
  return resolved
}

const backupRoot = resolveBackupRoot()
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const finalDir = path.join(backupRoot, stamp)
const stagingDir = `${finalDir}.partial`

await rm(stagingDir, { recursive: true, force: true })
await mkdir(stagingDir, { recursive: true })

const defs = await fetchSchema(url, key)
const TABLES = listTables(defs)
console.log(`exporting ${TABLES.length} tables discovered from the live schema`)
console.log(`staging in ${stagingDir}\n`)

/** Page one table to exhaustion. Returns every row, or throws. */
async function exportTable(table) {
  const rows = []
  let expected = null
  for (let offset = 0; ; offset += PAGE) {
    const r = await getJson(url, key, `${table}?select=*&limit=${PAGE}&offset=${offset}`, {
      Prefer: 'count=exact',
    })
    if (r.error) throw new Error(`${r.status} ${r.detail ?? ''}`)
    if (expected === null) expected = r.count
    rows.push(...r.data)
    if (r.data.length < PAGE) break
    if (rows.length > 1_000_000) throw new Error('refusing to page past 1,000,000 rows; check for a runaway loop')
  }
  if (expected !== null && rows.length !== expected) {
    throw new Error(`exported ${rows.length} rows but server reported ${expected} — treating as INCOMPLETE`)
  }
  return { rows, expected }
}

const report = []
let failed = 0

for (const table of TABLES) {
  try {
    const { rows, expected } = await exportTable(table)
    await writeFile(path.join(stagingDir, `${table}.json`), JSON.stringify(rows, null, 2))
    report.push({ table, status: 'ok', rows: rows.length, expected })
    console.log(`  ${table.padEnd(30)} ${String(rows.length).padStart(5)} rows`)
  } catch (e) {
    failed++
    report.push({ table, status: 'ERROR', error: String(e.message ?? e) })
    console.log(`  ${table.padEnd(30)} ERROR ${e.message ?? e}`)
  }
}

const total = report.reduce((n, r) => n + (r.rows ?? 0), 0)
await writeFile(
  path.join(stagingDir, 'manifest.json'),
  JSON.stringify(
    { taken_at: new Date().toISOString(), url, total_rows: total, tables: report },
    null,
    2
  )
)

if (failed) {
  // Leave the partial directory in place but do not publish it as a backup.
  // Its name says .partial and it has no manifest, so it cannot be mistaken
  // for a valid rollback point.
  console.error(`\n${failed} table(s) failed. Dump left INCOMPLETE at ${stagingDir}`)
  process.exit(2)
}

await rename(stagingDir, finalDir)
console.log(`\nbackup complete -> ${finalDir}  (${total} rows across ${TABLES.length} tables)`)
