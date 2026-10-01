// syncErrors.ts — error classification for the sync loop.
//
// Kept in its own module, free of the Supabase client, so the rules can
// be unit-tested without constructing a real connection.

/**
 * Whether an error means "this table does not exist server-side yet".
 *
 * Both pull and push consult this, so the rule lives in exactly one
 * place — two copies would inevitably drift apart.
 *
 * Deliberately narrow. A permission error or a missing *column* is a
 * real problem that must surface; only a wholly absent table is treated
 * as "the app is simply ahead of its migrations".
 */
export function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; message?: string }
  if (e.code === '42P01' || e.code === 'PGRST205') return true
  // 42703 is undefined_column — a genuine schema mismatch, not this case.
  if (e.code === '42703') return false
  const msg = e.message || ''
  return /relation .*does not exist|could not find the table/i.test(msg)
}

/**
 * Whether an error means "this table exists but is missing `column`".
 *
 * MOD-SYNC-010. A sibling of `isMissingTableError`, and deliberately kept
 * separate: an absent table and an absent column are different operational
 * states and need different responses.
 *
 * The concrete case this exists for: `perio_exams` and `ortho_exams` are
 * present on the server but do not yet carry `sync_version`, because
 * migration 20260930_053 stops on them. Every push for those tables was
 * therefore guaranteed to fail with `42703`/`PGRST204` — the entry retried
 * ten times, was marked failed, and stayed there forever. A periodontal chart
 * entered by a clinician could never reach the server at all.
 *
 * PostgREST reports a missing column either through a Postgres code
 * (42703) or its own schema-cache code (PGRST204); both are matched, along
 * with the message forms, because a Supabase proxy or version bump can
 * surface only the text.
 *
 * @param column narrow the match to one column when the caller knows which.
 *               Omit to match any missing column. Narrowing applies to the
 *               `code` path too, because those codes name no column at all —
 *               see the branch below.
 */
export function isMissingColumnError(err: unknown, column?: string): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; message?: string; details?: string }
  const text = `${e.message || ''} ${e.details || ''}`
  const namesColumn = (name: string) => new RegExp(`\\b${name}\\b`, 'i').test(text)

  // 42703 is undefined_column and PGRST204 is PostgREST's schema-cache miss.
  // Neither names *which* column, so a bare match would also accept a missing
  // `amount` or `total_price` — and the caller reacts by putting that table on
  // the versionless write path, which silently turns off conflict detection on
  // financial records. So when the caller named a column, it has to be the
  // column the error actually talks about.
  if (e.code === '42703' || e.code === 'PGRST204') {
    return column ? namesColumn(column) : true
  }
  if (!/column .*does not exist|could not find column|is not in the schema cache/i.test(text)) {
    return false
  }
  return column ? namesColumn(column) : true
}
