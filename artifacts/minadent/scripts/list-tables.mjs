/**
 * Enumerate the real public schema from the live database.
 *
 * The audit's table list turned out to contain two tables that do not exist
 * (suppliers, materials), so a hand-written list cannot be trusted as a
 * description of production. This reads the authoritative list from the
 * OpenAPI spec that PostgREST serves, which also tells us which columns each
 * table has.
 *
 * Read-only. Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node list-tables.mjs
 */
import { requireEnv, fetchSchema, listTables, columnsOf } from './lib/supabase-inspect.mjs'

const { url, key } = requireEnv()
const defs = await fetchSchema(url, key)
const names = listTables(defs)

console.log(`tables visible to the service role: ${names.length}\n`)

const withSync = []
const withoutSync = []
for (const name of names) {
  const props = columnsOf(defs, name)
  const required = defs[name].required ?? []
  const hasId = props.includes('id')
  const hasSync = props.includes('sync_version')
  if (hasSync) withSync.push(name)
  else withoutSync.push(name)
  console.log(
    `${name}  (${props.length} cols, required ${required.length}${hasId ? ', has id' : ''}${hasSync ? ', has sync_version' : ''})`
  )
}

console.log(`\n-- tables WITH sync_version: ${withSync.length}/${names.length} --`)
console.log(withSync.join(', '))
console.log(`\n-- tables WITHOUT sync_version: ${withoutSync.length}/${names.length} --`)
console.log(withoutSync.length ? withoutSync.join(', ') : '(none)')

// Both lists are printed with their own count so a reader can tell the
// complement is real. An earlier version computed this with an
// always-true predicate and printed all 47 tables under "WITHOUT", directly
// contradicting the per-table lines above it in the same output.
if (withSync.length + withoutSync.length !== names.length) {
  console.error('\nINTERNAL ERROR: the WITH and WITHOUT lists do not partition the table set')
  process.exit(1)
}
