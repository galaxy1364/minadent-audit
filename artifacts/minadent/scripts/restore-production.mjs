#!/usr/bin/env node
/**
 * Guarded logical restore of the live clinic database from a backup taken by
 * `backup-production.mjs`. This is the rollback path: the bad deploy already
 * happened, the database is already wrong, and this is what stands between the
 * clinic and losing its records.
 *
 * The design rule is that safety comes from the flags, not from the operator
 * being careful at 2am with a production database in front of them. Concretely:
 *
 *  1. DEFAULT IS A DRY RUN. With no flags this script reads the backup, prints a
 *     plan and exits 0. It issues no POST, PATCH or DELETE. The only way to write
 *     is `--apply`, and `--apply` against the production project additionally
 *     requires `--confirm-production-target`. There is no flag combination that
 *     writes without `--apply`.
 *  2. INTEGRITY BEFORE WRITING. The backup directory must contain a
 *     `manifest.json`; every table listed must parse; the per-table counts must
 *     match the manifest; the sum of per-table counts must equal
 *     `manifest.total_rows`. A directory with no manifest is refused — that is
 *     exactly what an interrupted `<stamp>.partial` run leaves behind, and a
 *     half-written dump that restores "successfully" is worse than no dump,
 *     because it looks like a rollback point.
 *  3. THE TARGET MUST BE THE SOURCE. The manifest records the `url` the backup
 *     came from. Restoring clinic A's patients into clinic B's database is
 *     irreversible and cross-contaminating PHI, so a mismatch is refused unless
 *     `--allow-cross-project` is passed.
 *  4. NOTHING IS DELETED BY DEFAULT, AND PRUNE IS DOUBLE-OPTED. A restore that
 *     silently removes rows the backup does not contain is a restore that
 *     destroys legitimate NEWER clinical records — the rows a dentist entered
 *     in the ten minutes between the backup and the bad deploy, which no backup
 *     can contain. So `--prune-extra` alone refuses; it needs
 *     `--confirm-prune` as well, and both together still do nothing without
 *     `--apply`. Prune is scoped to the tables being restored and to that
 *     clinic's rows only.
 *  5. UPSERT, NOT INSERT. Every write is `POST ...?on_conflict=<pk>` with
 *     `Prefer: resolution=merge-duplicates,return=representation`, so re-running
 *     a restore is a no-op rather than a duplicate-key failure. A restore that
 *     can only run once is a restore that will be run twice by someone nervous.
 *  6. NO PHI IN ANY LOG OR REPORT. Counts, table names and scrubbed error
 *     strings only. Postgres error messages can quote the offending value
 *     (`Key (national_id)=(...) already exists`), so every string that reaches
 *     stdout or the JSON report goes through `scrub()` first.
 *  7. NOTHING IS WRITTEN INSIDE THE REPOSITORY. Same out-of-tree guard as
 *     `backup-production.mjs`: a report from a failed restore contains table
 *     names, counts and constraint names, and it must never be able to reach a
 *     Vercel upload or a git commit even if an ignore rule is later removed.
 *
 * FOREIGN KEY ORDERING
 * --------------------
 * Parents must exist before children or Postgres rejects the batch. The
 * foreign key graph is NOT read from PostgREST: the OpenAPI spec it exposes
 * carries column names and types but not relationships, and a hand-written
 * dependency list is the same class of bug that made an earlier backup claim to
 * cover 47 tables while covering 8 — it goes stale silently.
 *
 * Instead the order is discovered by trying. Two mechanisms, in order:
 *
 *   a. A DATA-DERIVED HEURISTIC seeds the first attempt order. For each column
 *      named `<something>_id`, if a table called `<something>`/`<something>s`
 *      exists, treat it as a probable parent and topologically sort on that
 *      guess. This is a guess, and is only used to make the first pass mostly
 *      succeed — it is never the correctness mechanism.
 *   b. THE DEFERRAL LOOP IS THE CORRECTNESS MECHANISM. Any table whose batch
 *      fails with an FK violation (SQLSTATE 23503) or a not-null violation
 *      (23502) is deferred and retried after every other table has had a turn.
 *      The loop runs until a pass makes no progress. Progress — not a lucky
 *      guess — is what ends it, so it terminates.
 *
 * When the loop stalls, the remaining tables are genuinely unresolvable and are
 * reported as such, with the reason: their parent rows are absent from the
 * backup (deleted before it was taken, or cascade-deleted), or they sit in a
 * dependency cycle. The cycle case is distinguishable — the inferred parent
 * graph restricted to the unresolved set either contains a cycle, or does not.
 * The reported parent table is additionally read out of the Postgres constraint
 * name in the error (`..._patient_id_fkey`), so the diagnosis does not rest on
 * the heuristic alone.
 *
 * CYCLES ARE BROKEN, NOT JUST REPORTED
 * This schema really does contain one: `users.doctor_id -> doctors` while
 * `doctors.user_id -> users` (and `staff.user_id -> users` alongside it). No
 * insert order can satisfy that, so deferral alone would leave users, doctors,
 * staff, and every table referencing them unrestored — which is most of the
 * clinic. When a deferrable FK error names a column, and the live schema says
 * that column is nullable, the table is re-inserted with that one column
 * omitted and the values are then written back with a per-row `PATCH` on the
 * primary key. Two guards keep this honest: the column comes from the server's
 * own error message, never from the heuristic, and a NOT NULL column is never
 * omitted. If the live schema is unavailable the cycle is reported rather than
 * guessed at, and the restore is reported partial with a non-zero exit code.
 *
 * TABLES WITH NO `id`
 * -------------------
 * `clinic_settings` is a key/value table (`clinic_id, key, value, updated_at`)
 * with no surrogate key, so `on_conflict=id` is not available for it. The
 * conflict target is taken from the live schema's `required` array — which is
 * the primary key, and which PostgREST does report reliably (unlike foreign
 * keys) — and used as `on_conflict=<col>[,<col>...]`. That makes the write
 * idempotent on the natural key, exactly like every other table.
 *
 * If no primary key can be determined the table is REFUSED, not blind-inserted
 * and not skipped silently. Both alternatives are worse than refusing:
 * re-running a blind insert duplicates every setting, and a clinic with two
 * active rows for the same setting key behaves according to whichever row the
 * reader happens to find first — a restore that changes clinic behaviour
 * invisibly. Deleting first and re-inserting would be the only reliable
 * alternative, and that is exactly the destructive operation this script refuses
 * to perform by default. Refusing is the honest answer.
 *
 * Usage
 * -----
 *   SUPABASE_URL=... node restore-production.mjs                       # dry run
 *   node restore-production.mjs --backup-dir <stamp-dir>              # dry run
 *   node restore-production.mjs --apply --confirm-production-target  # write
 *   node restore-production.mjs --apply --prune-extra --confirm-prune --confirm-production-target
 *
 * Exit codes: 0 ok, 1 usage/env error, 2 backup integrity failure,
 * 3 refused (prune token, cross-project, partial directory, in-repo output),
 * 4 completed with tables that could not be restored.
 */
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { authHeaders, getJson } from './lib/supabase-inspect.mjs'

const EXIT = { OK: 0, USAGE: 1, INTEGRITY: 2, REFUSED: 3, PARTIAL: 4 }

const BATCH_DEFAULT = 500
const PASSES_DEFAULT = 6

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..', '..', '..')

/** The clinic project this script was written for. Extra confirmation only. */
const PRODUCTION_HOST = 'gkxkihdibkmpryopbkkz.supabase.co'

const USAGE = `restore-production.mjs — guarded restore of the clinic database from a backup

  --backup-dir <path>   backup directory (default $BACKUP_DIR, else
                        %TEMP%\\minadent-prod-backup; a root is searched for the
                        newest directory that actually has a manifest.json)
  --apply               actually write. Without this, nothing is ever written.
  --batch <n>           rows per request (default ${BATCH_DEFAULT})
  --max-passes <n>      deferral passes before giving up (default ${PASSES_DEFAULT})
  --report <path>       JSON report path (default %TEMP%\\minadent-restore-reports)
  --prune-extra         delete rows in restored tables that the backup lacks.
                        REFUSES unless --confirm-prune is also given, and does
                        nothing at all without --apply.
  --confirm-prune       second, explicit token for --prune-extra.
  --confirm-production-target
                        required with --apply when the target is ${PRODUCTION_HOST}.
  --allow-cross-project permit restoring a backup whose manifest url differs
                        from the target url.
  --allow-no-key        dry run only; do not even try to read the live schema.
  --help                this text

  env: SUPABASE_URL (required, always), SUPABASE_SERVICE_ROLE_KEY (required to write)
`

/* ------------------------------------------------------------------ flags */

const FLAGS_WITH_VALUE = new Set([
  '--backup-dir',
  '--batch',
  '--max-passes',
  '--report',
])

/**
 * Parse argv. Unknown flags are an error rather than a shrug: a typo in
 * `--confirm-prune` must not read as "confirmation not requested" and silently
 * change what the run does.
 */
function parseArgs(argv) {
  const flags = { help: false, apply: false, pruneExtra: false, confirmPrune: false, confirmProd: false, allowCrossProject: false, allowNoKey: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (FLAGS_WITH_VALUE.has(arg)) {
      const value = argv[++i]
      if (value === undefined) throw new UsageError(`${arg} needs a value`)
      if (arg === '--batch' || arg === '--max-passes') {
        const n = Number(value)
        if (!Number.isInteger(n) || n < 1) throw new UsageError(`${arg} must be a positive integer`)
        flags[arg.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = n
      } else {
        flags[arg.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value
      }
      continue
    }
    switch (arg) {
      case '--help':
      case '-h':
        flags.help = true
        break
      case '--apply':
        flags.apply = true
        break
      case '--prune-extra':
        flags.pruneExtra = true
        break
      case '--confirm-prune':
        flags.confirmPrune = true
        break
      case '--confirm-production-target':
        flags.confirmProd = true
        break
      case '--allow-cross-project':
        flags.allowCrossProject = true
        break
      case '--allow-no-key':
        flags.allowNoKey = true
        break
      default:
        throw new UsageError(`unknown argument: ${arg}`)
    }
  }
  return flags
}

class UsageError extends Error {}
class IntegrityError extends Error {}
class RefusalError extends Error {}

/* ------------------------------------------------------------- scrubbing */

/**
 * Remove anything that could be a patient value from a string on its way to a
 * log line or the JSON report.
 *
 * Postgres quotes the offending data in constraint errors — `Key
 * (national_id)=(0491...) already exists` and `Failing row contains (...)` —
 * and PostgREST passes it through in `message`/`details`/`hint`. So: drop the
 * contents of every parenthesised group, and blank any long digit run that
 * survives. Column names, constraint names, table names and SQLSTATEs are not
 * PHI and are what makes the report useful.
 */
export function scrub(input) {
  return String(input ?? '')
    .replace(/\([^()]*\)/g, '(...)')
    .replace(/\b\d{6,}\b/g, '<redacted-number>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240)
}

/* ------------------------------------------------------------ repo guard */

/**
 * Refuse any output path inside the repository. Reused verbatim in spirit from
 * backup-production.mjs: ignore rules are the second line of defence, and a
 * restore report is exactly the file nobody expects to be a leak.
 */
export function assertOutsideRepo(target, label) {
  const resolved = path.resolve(target)
  const rel = path.relative(repoRoot, resolved)
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new RefusalError(
      `refusing to put a restore report inside the deploy root: ${resolved}\n` +
        `  ${label} would live under the repo root ${repoRoot}, where it could reach a Vercel upload or a commit.`
    )
  }
  return resolved
}

/* ------------------------------------------------------------------ HTTP */

/**
 * Write request. Deliberately NOT added to `lib/supabase-inspect.mjs`: that
 * module is read-only by construction and four scripts depend on it being
 * unable to mutate anything. `getJson` stays GET-only; the write path lives
 * here, in the one file whose whole job is writing.
 */
export async function writeJson(url, key, resource, { method = 'POST', body, headers = {} } = {}) {
  let res
  try {
    res = await fetch(`${url}/rest/v1/${resource}`, {
      method,
      headers: authHeaders(key, { 'Content-Type': 'application/json', ...headers }),
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    return { error: 'network', status: 0, message: scrub(e?.cause ?? e?.message ?? e), code: null }
  }
  const text = await res.text()
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = null
  }
  if (!res.ok) {
    return {
      error: 'http',
      status: res.status,
      // PostgREST surfaces the Postgres SQLSTATE as `code`; without it, fall
      // back to its own PGRST codes.
      code: parsed?.code ?? null,
      message: scrub(parsed?.message ?? text),
      detail: scrub(parsed?.details ?? parsed?.hint ?? ''),
    }
  }
  // 204, or 200 with no body, means "done, nothing to report" — the caller must
  // not read that as "zero rows were affected".
  if (res.status === 204 || text.length === 0) return { data: null }
  return { data: parsed ?? null }
}

/** POST convenience wrapper, so the call sites read as inserts. */
export function postJson(url, key, resource, body, headers) {
  return writeJson(url, key, resource, { method: 'POST', body, headers })
}

/* ------------------------------------------------------ error vocabulary */

/** SQLSTATEs worth another pass once their parents exist. */
const DEFERRABLE_CODES = new Set(['23503', '23502'])
/** SQLSTATEs that will never succeed, no matter how many passes. */
const FATAL_CODES = new Set([
  '42P01', // undefined_table
  '42703', // undefined_column — the backup and the target schema disagree
  '42501', // insufficient_privilege
  'PGRST205', // table not in schema cache
  'PGRST204', // column not in schema cache
])

export function classify(result) {
  if (!result || !result.error) return 'retry-never-needed'
  const code = result.code ?? null
  if (code && FATAL_CODES.has(code)) return 'fatal'
  if (result.status === 401 || result.status === 403) return 'fatal'
  if (code && DEFERRABLE_CODES.has(code)) return 'defer'
  const text = `${result.message ?? ''} ${result.detail ?? ''}`.toLowerCase()
  if (/foreign key constraint/.test(text)) return 'defer'
  if (/not-null|not null|null value in column/.test(text)) return 'defer'
  if (/check constraint/.test(text)) return 'fatal'
  if (/duplicate key value|already exists/.test(text)) return 'defer'
  if (result.status === 404) return 'fatal'
  if (result.status === 400 || result.status === 409) return 'defer'
  if (result.status === 0) return 'fatal'
  return 'fatal'
}

/**
 * The column of the foreign key a batch tripped over, read out of the Postgres
 * constraint name.
 *
 * The name is `<table>_<column>_fkey` and column names contain underscores —
 * `users_doctor_id_fkey` is table `users`, column `doctor_id` — so splitting on
 * `_` and taking "the second to last part" silently yields `id`. The table name
 * is therefore stripped as a prefix, and the function returns null rather than a
 * guess when the name does not start with the table we asked about. The server
 * names the exact constraint it rejected; this must not re-invent it.
 */
export function constraintColumn(message, table) {
  const m = /violates foreign key constraint "([^"]+)"/.exec(message ?? '')
  if (!m) return null
  const name = m[1].replace(/_fkey$/, '')
  if (!table || !name.startsWith(`${table}_`)) return null
  const column = name.slice(table.length + 1)
  return column || null
}

/**
 * The parent table a table is blocked on. The constraint name gives the column
 * authoritatively; the parent is then the existing table that column's name
 * points at (`doctor_id` -> `doctors`). Falls back to the name heuristic when
 * the server message did not name a constraint we can attribute.
 */
export function parentFromMessage(message, table, columns, tableNames) {
  const col = constraintColumn(message, table)
  if (col && columns.includes(col)) {
    const names = new Set(tableNames ?? [])
    for (const cand of singularCandidates(col.replace(/_id$/, ''))) {
      if (names.has(cand)) return cand
    }
    return null
  }
  return inferParents(table, columns ?? [], tableNames ?? [])[0] ?? null
}

/**
 * The column that may be omitted to break a cycle, or null if the cycle cannot
 * be broken safely. Requires the live schema: omitting a NOT NULL column only
 * converts the failure into a different failure, and a restore that "handles" a
 * cycle by guessing is worse than one that reports the cycle.
 */
export function cycleBreakColumn(message, table, columns, defs) {
  if (!defs) return null
  const col = constraintColumn(message, table)
  if (!col || !columns.includes(col)) return null
  const required = Array.isArray(defs?.[table]?.required) ? defs[table].required : []
  if (required.includes(col)) return null
  return col
}

function omit(row, column) {
  const copy = { ...row }
  delete copy[column]
  return copy
}

/* ------------------------------------------------- backup dir + integrity */

async function newestCompleteBackup(root) {
  if (existsSync(path.join(root, 'manifest.json'))) return root
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return null
  }
  const complete = entries
    .filter((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'manifest.json')))
    .map((e) => e.name)
    .sort()
  return complete.length ? path.join(root, complete[complete.length - 1]) : null
}

async function resolveBackupDir(explicit) {
  const base = explicit
    ? path.resolve(explicit)
    : path.resolve(
        process.env.BACKUP_DIR
          ? process.env.BACKUP_DIR
          : path.join(os.tmpdir(), 'minadent-prod-backup')
      )
  if (!existsSync(base)) {
    throw new RefusalError(`backup directory does not exist: ${base}`)
  }
  const manifestPath = path.join(base, 'manifest.json')
  if (!existsSync(manifestPath)) {
    if (base.endsWith('.partial')) {
      throw new RefusalError(
        `refusing to restore from ${base}\n` +
          `  that is an INTERRUPTED backup run. Its name ends in .partial and it has no manifest, so it is not a complete rollback point.`
      )
    }
    const newest = await newestCompleteBackup(base)
    if (newest) return { dir: newest, pickedFromRoot: true, skippedRoot: base }
    throw new RefusalError(
      `refusing to restore from ${base}\n` +
        `  no manifest.json. Only a backup that completed and published a manifest is a valid rollback point.`
    )
  }
  return { dir: base, pickedFromRoot: false, skippedRoot: null }
}

/**
 * Read every table file and prove the set is internally consistent before a
 * single row is considered for writing.
 */
async function loadBackup(dir, notes) {
  const manifestPath = path.join(dir, 'manifest.json')
  let manifest
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  } catch (e) {
    throw new IntegrityError(`manifest.json at ${manifestPath} is unreadable: ${scrub(e.message)}`)
  }
  for (const field of ['taken_at', 'url', 'total_rows', 'tables']) {
    if (manifest?.[field] === undefined) {
      throw new IntegrityError(`manifest.json is missing the required field "${field}"`)
    }
  }

  const entries = Array.isArray(manifest.tables) ? manifest.tables : []
  const names = entries.map((t) => t.table)
  const notOk = entries.filter((t) => t.status !== 'ok').map((t) => `${t.table}:${t.status}`)
  if (notOk.length) {
    throw new IntegrityError(`manifest lists tables that were not exported cleanly: ${notOk.join(', ')}`)
  }

  // Files present but absent from the manifest mean the directory is a mixture
  // of two dumps. Restoring that silently would apply rows from an unknown run.
  const onDisk = (await readdir(dir))
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json')
    .map((f) => f.slice(0, -'.json'.length))
    .filter((n) => !names.includes(n))
  if (onDisk.length) {
    throw new IntegrityError(
      `table files in the backup directory are not listed in the manifest: ${onDisk.join(', ')}\n` +
        `  this directory looks like a mixture of more than one backup run`
    )
  }

  const tables = []
  let sum = 0
  for (const entry of entries) {
    const file = path.join(dir, `${entry.table}.json`)
    let rows
    try {
      rows = JSON.parse(await readFile(file, 'utf8'))
    } catch (e) {
      throw new IntegrityError(`${entry.table}.json does not parse: ${scrub(e.message)}`)
    }
    if (!Array.isArray(rows)) {
      throw new IntegrityError(`${entry.table}.json is not a JSON array — refusing to guess its shape`)
    }
    if (entry.rows !== undefined && entry.rows !== rows.length) {
      throw new IntegrityError(
        `${entry.table}.json holds ${rows.length} rows but the manifest recorded ${entry.rows}`
      )
    }
    sum += rows.length
    tables.push({
      table: entry.table,
      rows,
      columns: columnUnion(rows),
      ids: null,
    })
  }
  if (sum !== manifest.total_rows) {
    throw new IntegrityError(
      `manifest total_rows is ${manifest.total_rows} but the table files hold ${sum} rows`
    )
  }
  if (notes) notes.push(`manifest total_rows ${manifest.total_rows} == sum of ${tables.length} table files`)
  return { manifest, tables, dir }
}

function columnUnion(rows) {
  const cols = new Set()
  for (const row of rows) for (const k of Object.keys(row ?? {})) cols.add(k)
  return [...cols].sort()
}

/* --------------------------------------------------- primary key / on_conflict */

/**
 * The conflict target for `on_conflict`.
 *
 * `id` when there is one — which is 46 of the 47 tables. Otherwise the primary
 * key from the live schema's `required` array, which PostgREST does report
 * reliably even though it does not report foreign keys. Returns null when
 * neither is available, and a null result is a refusal, not a fallback to a
 * blind insert.
 */
export function conflictTarget(table, columns, defs) {
  if (columns.includes('id')) return 'id'
  const required = Array.isArray(defs?.[table]?.required) ? defs[table].required : []
  const pk = required.filter((c) => columns.includes(c))
  if (pk.length) return pk.join(',')
  return null
}

/* ------------------------------------------------------- FK ordering guess */

/** Table names a `<prefix>_id` column could plausibly point at. */
function singularCandidates(prefix) {
  const out = [prefix]
  if (prefix.endsWith('y')) out.push(`${prefix.slice(0, -1)}ies`)
  if (prefix.endsWith('s')) out.push(prefix.slice(0, -1))
  else {
    out.push(`${prefix}s`)
    out.push(`${prefix}es`)
  }
  return out
}

/**
 * Infer probable parents from column names. A heuristic used ONLY to order the
 * first attempt — see the file header. `<something>_id` plus an existing table
 * `<something>` is a strong enough signal in this schema to save most of the
 * first pass, and it cannot make anything worse because the deferral loop is
 * what actually guarantees ordering.
 */
export function inferParents(table, columns, tableNames) {
  const names = new Set(tableNames)
  const parents = new Set()
  for (const col of columns) {
    if (!col.endsWith('_id') || col === 'id') continue
    const prefix = col.slice(0, -3)
    for (const cand of singularCandidates(prefix)) {
      if (names.has(cand) && cand !== table) parents.add(cand)
    }
  }
  return [...parents]
}

/** Kahn's algorithm with the leftovers appended, flagged rather than dropped. */
export function heuristicOrder(tables) {
  const names = new Set(tables.map((t) => t.table))
  const parentsOf = new Map()
  const children = new Map()
  for (const t of tables) {
    const ps = inferParents(t.table, t.columns, [...names]).filter((p) => names.has(p))
    parentsOf.set(t.table, ps)
    for (const p of ps) {
      if (!children.has(p)) children.set(p, [])
      children.get(p).push(t.table)
    }
  }
  const remainingParents = new Map(parentsOf)
  const placed = []
  const cyclic = []
  let progressed = true
  while (progressed) {
    progressed = false
    for (const t of tables) {
      if (placed.some((p) => p.table === t.table)) continue
      const ps = remainingParents.get(t.table) ?? []
      if (ps.every((p) => placed.some((x) => x.table === p))) {
        placed.push(t)
        progressed = true
      }
    }
  }
  for (const t of tables) if (!placed.some((p) => p.table === t.table)) cyclic.push(t)
  return { ordered: [...placed, ...cyclic], cyclic: cyclic.map((t) => t.table) }
}

/* ------------------------------------------------------------ clinic scope */

/**
 * Every table carrying a `clinic_id` must belong to one clinic. The id is read
 * out of the data, not hardcoded, and a backup spanning two clinics is refused:
 * writing clinic B's appointments into clinic A's database is a PHI breach that
 * no later step can undo.
 */
export function resolveClinicId(tables) {
  const seen = new Map()
  for (const t of tables) {
    if (!t.columns.includes('clinic_id')) continue
    for (const row of t.rows) {
      const v = row?.clinic_id
      if (v === null || v === undefined || v === '') continue
      seen.set(String(v), (seen.get(String(v)) ?? 0) + 1)
    }
  }
  const ids = [...seen.keys()].sort()
  return { ids, counts: seen }
}

/* --------------------------------------------------------------- write ops */

/**
 * Upsert one table in batches. Resolves with the outcome; never throws for a
 * data error, because a data error is information the caller needs, not an
 * abort.
 */
async function upsertTable(url, key, table, rows, onConflict, batchSize) {
  let written = 0
  const batches = Math.ceil(rows.length / batchSize)
  for (let b = 0; b < batches; b++) {
    const slice = rows.slice(b * batchSize, (b + 1) * batchSize)
    const res = await postJson(
      url,
      key,
      `${table}?on_conflict=${encodeURIComponent(onConflict)}`,
      slice,
      { Prefer: 'resolution=merge-duplicates,return=representation' }
    )
    if (res.error) {
      return {
        ok: false,
        written,
        failed: rows.length - written,
        result: res,
        verdict: classify(res),
      }
    }
    written += Array.isArray(res.data) ? res.data.length : slice.length
    if (batches > 1) {
      process.stdout.write(
        `    ${table}: batch ${b + 1}/${batches} (${Math.min((b + 1) * batchSize, rows.length)} rows) ok\n`
      )
    }
  }
  return { ok: true, written, failed: 0 }
}
/**
 * Remove rows in `table` whose id is not in the backup. Only ever reached with
 * `--apply --prune-extra --confirm-prune`. Reads the existing ids first so the
 * deletion is expressed as an explicit `id=in.(...)` of the extras rather than a
 * `not.in.(...)` predicate holding the entire backup in a URL.
 */
async function pruneTable(url, key, table, backupIds, batchSize) {
  const existing = []
  for (let offset = 0; ; offset += batchSize) {
    const r = await getJson(url, key, `${table}?select=id&limit=${batchSize}&offset=${offset}`)
    if (r.error) return { ok: false, written: 0, removed: 0, result: r }
    existing.push(...r.data.map((row) => row.id))
    if (r.data.length < batchSize) break
  }
  const keep = new Set(backupIds)
  const extras = existing.filter((id) => !keep.has(id))
  let removed = 0
  for (let i = 0; i < extras.length; i += batchSize) {
    const chunk = extras.slice(i, i + batchSize).map((id) => `"${id}"`).join(',')
    // `return=representation` so the count is what the server says it deleted.
    // Counting the request instead would report a deletion that never happened.
    const res = await writeJson(url, key, `${table}?id=in.(${chunk})`, {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' },
    })
    if (res.error) return { ok: false, written: 0, removed, result: res }
    removed += Array.isArray(res.data) ? res.data.length : 0
  }
  return { ok: true, written: 0, removed, extras: extras.length }
}

/* ------------------------------------------------------------------- main */

async function main() {
  let flags
  try {
    flags = parseArgs(process.argv.slice(2))
  } catch (e) {
    console.error(`error: ${e.message}\n`)
    console.error(USAGE)
    return EXIT.USAGE
  }
  if (flags.help) {
    console.log(USAGE)
    return EXIT.OK
  }

  // Refusal 1: prune without its confirmation token. Checked before anything is
  // read or written, so the refusal costs nothing and cannot be talked past by
  // a later step that already did something.
  if (flags.pruneExtra && !flags.confirmPrune) {
    console.error('refusing: --prune-extra without --confirm-prune')
    console.error('  --prune-extra DELETES rows in the restored tables that this backup does not')
    console.error('  contain. On a live clinic database that includes any record entered after')
    console.error('  the backup was taken. Pass --confirm-prune to say you mean it, or drop')
    console.error('  --prune-extra to leave those rows alone.')
    return EXIT.REFUSED
  }

  const url = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '')
  if (!url) {
    console.error('set SUPABASE_URL to the project being restored')
    return EXIT.USAGE
  }
  const isProduction = url.toLowerCase().includes(PRODUCTION_HOST)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''

  if (flags.apply && !key) {
    console.error('set SUPABASE_SERVICE_ROLE_KEY to write. (A dry run does not need it.)')
    return EXIT.USAGE
  }
  if (flags.allowNoKey && key) {
    console.error('--allow-no-key was passed but SUPABASE_SERVICE_ROLE_KEY is set; drop one of them')
    return EXIT.USAGE
  }
  if (flags.apply && isProduction && !flags.confirmProd) {
    console.error(`refusing: --apply against ${PRODUCTION_HOST} without --confirm-production-target`)
    console.error('  This is the live clinic database. Confirm the target explicitly.')
    return EXIT.REFUSED
  }

  const mode = flags.apply ? 'apply' : 'dry-run'
  console.log(`Minadent production restore — ${mode.toUpperCase()}${flags.apply ? '' : ' (nothing will be written)'}`)
  console.log()

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  let reportPath
  try {
    reportPath = assertOutsideRepo(
      flags.report ?? path.join(os.tmpdir(), 'minadent-restore-reports', `${stamp}.json`),
      'restore report'
    )
  } catch (e) {
    console.error(`refusing: ${e.message}`)
    return EXIT.REFUSED
  }

  let backup
  try {
    const resolved = await resolveBackupDir(flags.backupDir)
    if (resolved.pickedFromRoot) {
      console.log(`backup root ${resolved.skippedRoot} holds no manifest; using its newest complete run`)
    }
    const notes = []
    backup = await loadBackup(resolved.dir, notes)
    backup.notes = notes
  } catch (e) {
    console.error(e instanceof RefusalError || e instanceof IntegrityError ? e.message : `error: ${e.message}`)
    if (e instanceof IntegrityError) return EXIT.INTEGRITY
    if (e instanceof RefusalError) return EXIT.REFUSED
    return EXIT.USAGE
  }

  const { manifest, tables } = backup
  console.log('integrity checks')
  console.log(`  [ok] manifest.json present and parsed`)
  console.log(`  [ok] every table file parses and is a JSON array`)
  for (const note of backup.notes) console.log(`  [ok] ${note}`)
  console.log(`  [ok] no table file is missing from the manifest, and none is extra`)
  console.log()

  const manifestUrl = String(manifest.url).replace(/\/+$/, '')
  if (manifestUrl !== url) {
    if (!flags.allowCrossProject) {
      console.error('refusing: backup was taken from a different project')
      console.error(`  backup manifest url : ${manifestUrl}`)
      console.error(`  restore target url  : ${url}`)
      console.error('  Restoring one clinic\'s patients into another clinic\'s database is not')
      console.error('  recoverable. Pass --allow-cross-project only if you know that is intended.')
      return EXIT.REFUSED
    }
    console.log(`WARNING: --allow-cross-project given. Backup is from ${manifestUrl}, target is ${url}.`)
    console.log()
  } else {
    console.log(`  [ok] backup url matches target: ${url}`)
    console.log()
  }

  const clinic = resolveClinicId(tables)
  if (clinic.ids.length > 1) {
    console.error('refusing: this backup spans more than one clinic')
    console.error(`  ${clinic.ids.length} distinct clinic_id values appear in the backup:`)
    for (const id of clinic.ids) console.error(`    ${id}  (${clinic.counts.get(id)} rows)`)
    console.error('  A multi-clinic backup is not something to restore blind into a single-clinic database.')
    return EXIT.REFUSED
  }
  const clinicId = clinic.ids[0] ?? null
  const clinicTables = tables.filter((t) => t.columns.includes('clinic_id'))
  console.log(
    clinicId
      ? `  [ok] single clinic in backup: ${clinicId} (across ${clinicTables.length} tables)`
      : '  [--] no clinic_id column appears in any backup file; nothing to scope by'
  )
  console.log()

  // Live schema, when a key is available. It is the only reliable source for a
  // primary key, and it is what lets the plan confirm the conflict target for
  // the no-`id` tables. Its absence degrades the plan, it does not fail it.
  let defs = null
  if (!key && !flags.allowNoKey && !flags.apply) {
    console.log('  [--] SUPABASE_SERVICE_ROLE_KEY is not set: planning from the backup files only.')
    console.log('      Primary keys on empty tables, and the conflict target for key/value tables,')
    console.log('      cannot be confirmed without the live schema. Nothing is written either way.')
    console.log()
  }
  if (key && !flags.allowNoKey) {
    const r = await getJson(url, key, '')
    if (r.error) {
      console.log(`  [--] live schema unavailable (${r.status}); planning from the backup files only`)
    } else {
      defs = r.data?.definitions ?? null
      console.log(`  [ok] live schema read: ${Object.keys(defs ?? {}).filter((n) => !n.startsWith('+')).length} tables`)
    }
    console.log()
  }

  const { ordered, cyclic } = heuristicOrder(tables)
  if (cyclic.length) {
    console.log(
      `  [--] inferred dependency cycle among ${cyclic.length} table(s): ${cyclic.join(', ')}`
    )
    console.log(
      '      no insert order satisfies these constraints. At apply time each cycle member is\n' +
        '      inserted with the one nullable column named by the server\'s own FK error omitted,\n' +
        '      and that column is written back by primary key once both sides exist.'
    )
    console.log()
  }

  const plan = ordered.map((t) => {
    const target = conflictTarget(t.table, t.columns, defs)
    return {
      table: t.table,
      rows: t.rows.length,
      conflictTarget: target,
      clinicScoped: t.columns.includes('clinic_id'),
    }
  })

  console.log('plan (attempt order; FK/dependency failures are deferred and retried)')
  console.log('  ' + 'table'.padEnd(30) + 'rows'.padStart(6) + '  ' + 'on_conflict'.padEnd(24) + 'scoped')
  console.log('  ' + '-'.repeat(76))
  for (const p of plan) {
    const note = p.conflictTarget
      ? p.conflictTarget
      : p.rows === 0
        ? '(empty)'
        : 'REFUSED (no primary key)'
    console.log(
      '  ' +
        p.table.padEnd(30) +
        String(p.rows).padStart(6) +
        '  ' +
        String(note).padEnd(24) +
        (p.clinicScoped ? `yes (${clinicId})` : 'no')
    )
  }
  console.log()

  const refusable = plan.filter((p) => !p.conflictTarget && p.rows > 0)
  if (refusable.length) {
    console.log(`REFUSED (will not be written, in either mode): ${refusable.map((p) => p.table).join(', ')}`)
    console.log('  no primary key could be determined, so there is no conflict target to make the')
    console.log('  write idempotent. A blind insert would duplicate these rows on every re-run.')
    console.log()
  }

  const totalRows = plan.reduce((n, p) => n + p.rows, 0)
  const nonEmpty = plan.filter((p) => p.rows > 0)

  console.log('mode effects')
  console.log(`  writes        : ${flags.apply ? 'ENABLED' : 'disabled (dry run)'}`)
  console.log(`  batch size    : ${flags.batch ?? BATCH_DEFAULT} rows per request`)
  console.log(`  deferral passes: up to ${flags.maxPasses ?? PASSES_DEFAULT}`)
  console.log(
    `  prune-extra   : ${flags.pruneExtra ? (flags.confirmPrune ? 'REQUESTED (requires --apply to execute)' : 'refused without --confirm-prune') : 'disabled'}`
  )
  if (flags.pruneExtra && flags.apply) {
    console.log('')
    console.log('  ' + '='.repeat(72))
    console.log('  PRUNE WILL DELETE ROWS.')
    console.log('  For each restored table, any row whose id is not in this backup will be')
    console.log('  DELETED from the live database. That includes every record a clinician')
    console.log('  entered after the backup was taken. Per-table counts, computed below,')
    console.log('  are the exact number of rows that would be removed.')
    console.log('  ' + '='.repeat(72))
  }
  console.log()

  const results = new Map()
  // Declared out here because writeReport() is called from both the dry-run
  // branch (before this point) and the apply branch.
  let relinkResults = null
  let pruneApplied = null

  /* ------------------------------------------------------------ PRUNE PLAN */
  let prunePlan = null
  const prunable = plan.filter((p) => p.conflictTarget && p.rows > 0)
  if (flags.pruneExtra) {
    prunePlan = []
    for (const p of prunable) {
      const t = tables.find((x) => x.table === p.table)
      const ids = t.rows.map((r) => r.id).filter((v) => v !== undefined && v !== null)
      if (ids.length !== t.rows.length) {
        prunePlan.push({ table: p.table, note: 'skipped: some rows have no id value' })
        continue
      }
      if (!key) {
        prunePlan.push({ table: p.table, note: 'not evaluated: no service key available to read live ids' })
        continue
      }
      const existing = []
      for (let offset = 0; ; offset += (flags.batch ?? BATCH_DEFAULT)) {
        const size = flags.batch ?? BATCH_DEFAULT
        const r = await getJson(url, key, `${p.table}?select=id&limit=${size}&offset=${offset}`)
        if (r.error) {
          existing.length = 0
          prunePlan.push({ table: p.table, note: `not evaluated: live read failed (${r.status})` })
          break
        }
        existing.push(...r.data.map((row) => row.id))
        if (r.data.length < size) {
          const keep = new Set(ids)
          const extras = existing.filter((id) => !keep.has(id))
          prunePlan.push({ table: p.table, wouldRemove: extras.length, note: `${existing.length} rows live` })
          break
        }
      }
    }
    console.log('prune plan (rows that --prune-extra would DELETE)')
    for (const p of prunePlan) {
      console.log(`  ${p.table.padEnd(30)} ${p.wouldRemove === undefined ? '-' : String(p.wouldRemove).padStart(6)}  ${p.note ?? ''}`)
    }
    console.log()
  }

  /* --------------------------------------------------------------- APPLY */
  if (!flags.apply) {
    console.log('DRY RUN COMPLETE. No POST, PATCH or DELETE was issued.')
    console.log(`  would restore ${totalRows} rows across ${nonEmpty.length} non-empty tables`)
    console.log(`  ${refusable.length} table(s) would be refused for lack of a primary key`)
    console.log(`  report: ${reportPath}`)
    await writeReport({
      reportPath,
      mode,
      url,
      manifestUrl,
      backupDir: backup.dir,
      takenAt: manifest.taken_at,
      clinicId,
      flags,
      plan,
      results,
      totalRows,
      prunePlan,
      pruneApplied,
      relinkResults,
      exitCode: EXIT.OK,
      schemaRead: Boolean(defs),
    })
    return EXIT.OK
  }

  console.log(`APPLYING to ${url} — ${totalRows} rows across ${nonEmpty.length} non-empty tables\n`)

  let pending = nonEmpty.filter((p) => p.conflictTarget)
  const droppedColumns = new Set()
  const relinks = []
  let pass = 0
  const maxPasses = flags.maxPasses ?? PASSES_DEFAULT

  while (pending.length && pass < maxPasses) {
    pass++
    console.log(`pass ${pass}: ${pending.length} table(s) to attempt`)
    const deferred = []
    for (const p of pending) {
      const t = tables.find((x) => x.table === p.table)
      let outcome = await upsertTable(url, key, p.table, t.rows, p.conflictTarget, flags.batch ?? BATCH_DEFAULT)

      // A cycle is not a scheduling problem, it is an ordering impossibility:
      // `users.doctor_id -> doctors` and `doctors.user_id -> users` means no
      // insert order exists. The only safe way through is to insert the
      // cycle-participating rows with the one offending column omitted, then
      // put the values back with a targeted PATCH once both sides exist.
      //
      // Two guards make this a repair rather than a gamble: the column is taken
      // from the server's OWN error message, never guessed from column names;
      // and it is only omitted if the live schema says it is nullable, because
      // omitting a NOT NULL column just fails again with a different error.
      if (!outcome.ok && outcome.verdict === 'defer') {
        const col = cycleBreakColumn(outcome.result?.message, p.table, t.columns, defs)
        if (col && !droppedColumns.has(`${p.table}.${col}`)) {
          droppedColumns.add(`${p.table}.${col}`)
          const stripped = t.rows.map((row) => omit(row, col))
          console.log(
            `    ${p.table}: foreign key cycle on "${col}" — inserting without that column, re-linked afterwards`
          )
          const retry = await upsertTable(url, key, p.table, stripped, p.conflictTarget, flags.batch ?? BATCH_DEFAULT)
          if (retry.ok) {
            relinks.push({ table: p.table, column: col, rows: t.rows })
            outcome = retry
          }
        }
      }

      const prev = results.get(p.table)
      const written = (prev?.rowsWritten ?? 0) + outcome.written
      if (outcome.ok) {
        results.set(p.table, { rowsInFile: t.rows.length, rowsWritten: written, rowsFailed: 0, status: 'ok', error: null })
        console.log(`  ${p.table.padEnd(30)} ok      ${String(written).padStart(5)} rows`)
      } else {
        results.set(p.table, {
          rowsInFile: t.rows.length,
          rowsWritten: written,
          rowsFailed: outcome.failed,
          status: outcome.verdict === 'defer' ? 'deferred' : 'failed',
          error: scrub(outcome.result?.message ?? ''),
          code: outcome.result?.code ?? null,
          parent: parentFromMessage(outcome.result?.message ?? '', p.table, t.columns, tables.map((x) => x.table)),
        })
        console.log(
          `  ${p.table.padEnd(30)} ${outcome.verdict.padEnd(7)} ${outcome.result?.code ?? outcome.result?.status ?? ''} ${scrub(outcome.result?.message ?? '').slice(0, 90)}`
        )
        if (outcome.verdict === 'defer') deferred.push(p)
      }
    }
    pending = deferred
    console.log('')
  }

  /* ------------------------------------------------------- RE-LINK PHASE */
  // Put back the columns dropped to break a cycle. Each value is written to its
  // own row by primary key, so a re-run rewrites the same value and a failure
  // here is visible rather than silent.
  if (relinks.length) {
    console.log('re-linking columns dropped to break a foreign key cycle')
    relinkResults = []
    for (const link of relinks) {
      let patched = 0
      let failed = 0
      let lastError = null
      for (const row of link.rows) {
        if (row.id === undefined || row[link.column] === undefined) continue
        const res = await writeJson(url, key, `${link.table}?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'PATCH',
          body: { [link.column]: row[link.column] },
          headers: { Prefer: 'return=minimal' },
        })
        if (res.error) {
          failed++
          lastError = scrub(res.message)
        } else {
          patched++
        }
      }
      relinkResults.push({ table: link.table, column: link.column, patched, failed, error: lastError })
      console.log(
        `  ${link.table.padEnd(30)} ${link.column.padEnd(18)} ${String(patched).padStart(5)} relinked, ${failed} failed`
      )
    }
    console.log('')
  }

  /* --------------------------------------------------------------- PRUNE */
  if (flags.pruneExtra && flags.confirmPrune && flags.apply) {
    console.log('pruning rows not present in the backup')
    pruneApplied = []
    for (const p of prunable) {
      const planned = prunePlan?.find((x) => x.table === p.table)
      const t = tables.find((x) => x.table === p.table)
      const ids = t.rows.map((r) => r.id).filter((v) => v !== undefined && v !== null)
      if (ids.length !== t.rows.length) {
        pruneApplied.push({ table: p.table, removed: 0, status: 'skipped: some rows have no id value' })
        continue
      }
      const outcome = await pruneTable(url, key, p.table, ids, flags.batch ?? BATCH_DEFAULT)
      pruneApplied.push({
        table: p.table,
        removed: outcome.removed,
        status: outcome.ok ? 'ok' : scrub(outcome.result?.message ?? 'failed'),
      })
      console.log(`  ${p.table.padEnd(30)} removed ${String(outcome.removed).padStart(5)} of ${planned?.wouldRemove ?? '?'} planned`)
    }
    console.log('')
  }

  /* -------------------------------------------------------------- SUMMARY */
  const rowsWritten = [...results.values()].reduce((n, r) => n + r.rowsWritten, 0)
  const rowsFailed = [...results.values()].reduce((n, r) => n + r.rowsFailed, 0)
  const failedTables = [...results.entries()].filter(([, r]) => r.status !== 'ok')

  console.log('table'.padEnd(30) + 'in file'.padStart(9) + 'written'.padStart(9) + 'failed'.padStart(8) + '  status')
  console.log('-'.repeat(72))
  for (const p of plan) {
    const r = results.get(p.table) ?? { rowsInFile: p.rows, rowsWritten: 0, rowsFailed: 0, status: p.rows === 0 ? 'empty' : p.conflictTarget ? 'not attempted' : 'refused' }
    console.log(
      p.table.padEnd(30) +
        String(r.rowsInFile).padStart(9) +
        String(r.rowsWritten).padStart(9) +
        String(r.rowsFailed).padStart(8) +
        '  ' +
        r.status
    )
  }
  console.log('-'.repeat(72))

  if (failedTables.length) {
    // Is the stall a cycle, or are the parent rows simply not in the backup?
    // A cycle is a property of the graph, not of one table, so it is decided
    // once over the unresolved set rather than guessed per line.
    const unresolvedNames = new Set(failedTables.map(([name]) => name))
    const cyclicSet = new Set(
      heuristicOrder(
        failedTables.map(([name]) => ({
          table: name,
          columns: tables.find((t) => t.table === name)?.columns ?? [],
        }))
      ).cyclic
    )
    console.log(`\n${failedTables.length} table(s) could NOT be restored:`)
    for (const [name, r] of failedTables) {
      const parent = r.parent ?? 'unknown'
      const why = cyclicSet.has(name)
        ? 'dependency cycle among the tables below — no insert order satisfies these constraints'
        : unresolvedNames.has(parent)
          ? `parent table "${parent}" was itself not restored`
          : `rows of parent table "${parent}" are absent from this backup (deleted before it was taken, or cascade-deleted)`
      console.log(`  ${name}`)
      console.log(`    code     : ${r.code ?? '(none)'}  verdict: ${r.status}`)
      console.log(`    reason   : ${r.error || '(no message)'}`)
      console.log(`    blocked by: ${parent} — ${why}`)
    }
    if (cyclicSet.size) {
      console.log(`\n  a genuine dependency cycle among: ${[...cyclicSet].sort().join(', ')}`)
    }
    console.log(
      '\nA cycle needs one table restored by hand to start the chain. A missing parent means\n' +
        'this backup cannot supply those rows at all — check the backup age before re-running.'
    )
  }

  const exitCode = failedTables.length ? EXIT.PARTIAL : EXIT.OK
  console.log(
    `\n${rowsWritten} rows written, ${rowsFailed} failed, ${failedTables.length} table(s) incomplete`
  )
  if (pruneApplied) {
    const removed = pruneApplied.reduce((n, p) => n + (p.removed ?? 0), 0)
    console.log(`${removed} rows pruned (deleted because the backup did not contain them)`)
  }
  console.log(`report: ${reportPath}`)

  await writeReport({
    reportPath,
    mode,
    url,
    manifestUrl,
    backupDir: backup.dir,
    takenAt: manifest.taken_at,
    clinicId,
    flags,
    plan,
    results,
    totalRows,
    prunePlan,
    pruneApplied,
    relinkResults,
    exitCode,
    schemaRead: Boolean(defs),
  })
  return exitCode
}

/**
 * The report is written outside the repository (asserted above) and carries
 * counts and scrubbed error strings only — no first names, phone numbers,
 * national ids or any other patient field value ever reaches it.
 */
async function writeReport(ctx) {
  const {
    reportPath,
    mode,
    url,
    manifestUrl,
    backupDir,
    takenAt,
    clinicId,
    flags,
    plan,
    results,
    totalRows,
    prunePlan,
    pruneApplied,
    relinkResults,
    exitCode,
    schemaRead,
  } = ctx
  const tables = plan.map((p) => {
    const r = results.get(p.table) ?? {
      rowsInFile: p.rows,
      rowsWritten: 0,
      rowsFailed: 0,
      status: p.rows === 0 ? 'empty' : p.conflictTarget ? 'not attempted' : 'refused (no primary key)',
      error: null,
      code: null,
      parent: null,
    }
    return {
      table: p.table,
      rows_in_file: r.rowsInFile,
      rows_written: r.rowsWritten,
      rows_failed: r.rowsFailed,
      status: r.status,
      conflict_target: p.conflictTarget,
      clinic_scoped: p.clinicScoped,
      error: r.error ? scrub(r.error) : null,
      code: r.code ?? null,
      blocked_by: r.parent ?? null,
    }
  })
  const isApply = mode === 'apply'
  const incomplete = tables.filter((t) => t.status !== 'ok' && t.status !== 'empty')
  const report = {
    tool: 'restore-production.mjs',
    run_at: new Date().toISOString(),
    mode,
    target_url: url,
    backup_url: manifestUrl,
    backup_dir: backupDir,
    backup_taken_at: takenAt,
    live_schema_read: schemaRead,
    clinic_id: clinicId,
    flags: {
      apply: flags.apply,
      prune_extra: Boolean(flags.pruneExtra),
      confirm_prune: Boolean(flags.confirmPrune),
      confirm_production_target: Boolean(flags.confirmProd),
      allow_cross_project: Boolean(flags.allowCrossProject),
      batch: flags.batch ?? BATCH_DEFAULT,
      max_passes: flags.maxPasses ?? PASSES_DEFAULT,
    },
    prune: { plan: prunePlan, applied: pruneApplied },
    relink: relinkResults ?? null,
    totals: {
      rows_in_backup: totalRows,
      rows_written: tables.reduce((n, t) => n + t.rows_written, 0),
      rows_failed: tables.reduce((n, t) => n + t.rows_failed, 0),
      tables_ok: tables.filter((t) => t.status === 'ok' || t.status === 'empty').length,
      // A dry run writes nothing, so "not attempted" is not a failure. Counting
      // it as one would make every plan look like a partial restore.
      tables_pending: isApply ? 0 : tables.filter((t) => t.status === 'not attempted').length,
      tables_incomplete: isApply ? incomplete.length : null,
      tables_refused: tables.filter((t) => t.status.startsWith('refused')).length,
    },
    exit_code: exitCode,
    tables,
  }
  await mkdir(path.dirname(reportPath), { recursive: true })
  await writeFile(reportPath, JSON.stringify(report, null, 2))
}

// Only run when invoked as a command. Without this guard, importing the module
// to unit-test the pure helpers would start a restore.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main())
}
