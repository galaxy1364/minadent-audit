/**
 * Shared plumbing for the read-only production inspection scripts.
 *
 * These four scripts all need the same things: credentials from the
 * environment, an authenticated GET, the schema read from PostgREST's OpenAPI
 * spec, and a column-existence probe. Keeping one copy of each means a fix to
 * the probe logic cannot land in one script and be missed by another — which is
 * exactly how the sync_version check came to disagree with itself.
 *
 * Nothing here writes. Every request is a GET, so a bug in a caller cannot turn
 * an inspection run into a mutation.
 */

export function requireEnv() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    process.exit(1)
  }
  return { url: url.replace(/\/+$/, ''), key }
}

export function authHeaders(key, extra = {}) {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

/**
 * GET a PostgREST resource. Returns `{ data }` or `{ error }` — never throws,
 * so a caller can decide whether a failure means "absent" or "unknown".
 * `count` is the exact total from `content-range` when the request asked for
 * `Prefer: count=exact`, and is null otherwise.
 */
export async function getJson(url, key, resource, extraHeaders) {
  let res
  try {
    res = await fetch(`${url}/rest/v1/${resource}`, { headers: authHeaders(key, extraHeaders) })
  } catch (e) {
    return { error: 'network', status: 0, detail: String(e?.cause ?? e?.message ?? e), count: null }
  }
  const count = countFrom(res.headers.get('content-range'))
  const body = await res.text()
  if (!res.ok) {
    let message = body
    try {
      message = JSON.parse(body)?.message ?? body
    } catch {
      /* keep the raw body */
    }
    return { error: 'http', status: res.status, detail: String(message).slice(0, 300), count }
  }
  try {
    return { data: JSON.parse(body), count }
  } catch {
    return { error: 'bad json', status: res.status, detail: body.slice(0, 200), count }
  }
}

/** Read the authoritative table list straight from the live schema. */
export async function fetchSchema(url, key) {
  const r = await getJson(url, key, '')
  if (r.error) {
    console.error(`could not read schema: ${r.status} ${r.detail ?? ''}`)
    process.exit(1)
  }
  return r.data?.definitions ?? {}
}

/**
 * Table names, derived from the schema rather than a hand-written list.
 * A hardcoded list is what made an earlier backup silently cover 8 of 47
 * tables while reporting success.
 */
export function listTables(defs) {
  return Object.keys(defs ?? {})
    .filter((n) => !n.startsWith('+'))
    .sort()
}

export function columnsOf(defs, table) {
  return Object.keys(defs?.[table]?.properties ?? {})
}

export function hasColumn(defs, table, column) {
  return columnsOf(defs, table).includes(column)
}

/**
 * Does `column` exist on `table`?
 *
 * Three outcomes, deliberately not two. Treating every non-400 as "present"
 * would turn an unreachable table or a transient 500 into a positive
 * compatibility result — the opposite of what a reader concludes from the word
 * "present". Only a 400 from PostgREST proves the column is missing.
 */
export function probeColumnVerdict(result) {
  if (!result.error) return 'present'
  if (result.status === 400) return 'absent'
  return 'unknown'
}

export async function probeColumn(url, key, table, column) {
  const r = await getJson(url, key, `${table}?select=${encodeURIComponent(column)}&limit=1`)
  return { verdict: probeColumnVerdict(r), status: r.status ?? null, detail: r.detail ?? null }
}

/** Read the exact row count from the `content-range` header of a count=exact response. */
export function countFrom(range) {
  if (!range) return null
  const m = /\/(\d+)$/.exec(range)
  return m ? Number(m[1]) : null
}