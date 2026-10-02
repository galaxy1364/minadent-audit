/**
 * Read-only row census against production Supabase.
 *
 * The point is to establish what is actually in the database before anyone
 * considers deploying over it, so every request is a GET and the service key
 * is read from the environment only. Nothing is written.
 *
 * The table list comes from the live schema, not from a hand-written array.
 * An earlier version carried a 16-name list that included `suppliers` — a table
 * this audit had already proven does not exist — while omitting 31 real
 * tables, so its `reachable: N/16` summary read as a census when it was a
 * 16-of-47 sample.
 *
 * Usage: SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node census.mjs
 */
import { requireEnv, fetchSchema, listTables, getJson, countFrom } from './lib/supabase-inspect.mjs'

const { url, key } = requireEnv()
const defs = await fetchSchema(url, key)
const TABLES = listTables(defs)

console.log(`discovered ${TABLES.length} tables from the live schema; querying all of them\n`)

const rows = []
for (const t of TABLES) {
  const r = await getJson(url, key, `${t}?select=*&limit=1`, { Prefer: 'count=exact' })
  if (r.error) {
    rows.push({ table: t, status: r.status, count: null, kind: 'unreadable' })
  } else if (r.count === null) {
    // A 200 with no parsable content-range means the count is UNKNOWN, not
    // zero. Folding this into the empty bucket understated real data silently.
    rows.push({ table: t, status: r.status, count: null, kind: 'unknown' })
  } else {
    rows.push({ table: t, status: r.status, count: r.count, kind: r.count > 0 ? 'non-empty' : 'empty' })
  }
}

const pad = (s, n) => String(s).padEnd(n)
console.log(pad('table', 30) + pad('http', 8) + 'rows')
console.log('-'.repeat(50))
for (const r of rows) {
  const shown = r.count === null ? `(${r.kind})` : r.count
  console.log(pad(r.table, 30) + pad(r.status, 8) + shown)
}

const reachable = rows.filter((r) => r.status === 200)
const populated = reachable.filter((r) => r.kind === 'non-empty')
const empty = reachable.filter((r) => r.kind === 'empty')
const unknown = reachable.filter((r) => r.kind === 'unknown')
const failed = rows.filter((r) => r.status !== 200)

console.log('-'.repeat(50))
console.log(
  `reachable ${reachable.length}/${rows.length}   non-empty ${populated.length}   empty ${empty.length}   count unknown ${unknown.length}   failed ${failed.length}`
)
for (const p of populated) console.log(`  ${p.table}: ${p.count}`)

if (unknown.length) {
  console.log(`\nWARNING: ${unknown.length} table(s) answered 200 without a readable count. Their row count is`)
  console.log('         unknown and is deliberately excluded from every total above.')
}
if (failed.length) {
  console.log(`\nWARNING: ${failed.length} table(s) were not readable. This is NOT a complete census.`)
  process.exitCode = 2
}
