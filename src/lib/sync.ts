import Dexie from 'dexie'
import { supabase, CLINIC_ID } from './supabase'
import { getActivePrincipal } from './tenantSession'
import { isDemoMode } from './demoMode'
import { sanitiseDates } from './dateSanitise'
import { isMissingTableError, isMissingColumnError } from './syncErrors'
import { db, TABLE_NAMES, TableName, SyncQueueEntry } from './db'
import { logAudit } from './auditLog'
import { reconnectGate } from './auth'

export type SyncStatus = 'idle' | 'syncing' | 'online' | 'offline' | 'error'

type SyncListener = (status: SyncStatus, pending: number, lastSync: string | null, failedCount: number) => void

const listeners: Set<SyncListener> = new Set()
let currentStatus: SyncStatus = typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline'
let pendingCount = 0
let failedCount = 0
let lastSyncAt: string | null = null
let syncTimer: ReturnType<typeof setTimeout> | null = null
let activeRun: Promise<SyncResult> | null = null
let followUpSyncRequested = false
let maintenanceCount = 0
let maintenanceTail: Promise<unknown> = Promise.resolve()
let syncClinicId = ''
const inFlightQueueIds = new Set<number>()

export function getLastSuccessfulSync(): string | null {
  return getActivePrincipal() && CLINIC_ID === syncClinicId ? lastSyncAt : null
}

/** Serialize destructive local maintenance after an in-flight sync has finished. */
export async function withSyncPaused<T>(task: () => Promise<T>): Promise<T> {
  maintenanceCount++
  const previous = maintenanceTail
  let release!: () => void
  maintenanceTail = new Promise<void>((resolve) => {
    release = resolve
  })
  try {
    await previous.catch(() => {})
    if (activeRun) await activeRun
    return await task()
  } finally {
    maintenanceCount--
    release()
  }
}

export function subscribeSync(listener: SyncListener): () => void {
  listeners.add(listener)
  listener(currentStatus, pendingCount, lastSyncAt, failedCount)
  return () => listeners.delete(listener)
}

function notify() {
  listeners.forEach((l) => l(currentStatus, pendingCount, lastSyncAt, failedCount))
}

function belongsToActiveClinic(entry: SyncQueueEntry): boolean {
  return Boolean(
    CLINIC_ID &&
    getActivePrincipal()?.clinic_id === CLINIC_ID &&
    (entry.clinic_id || entry.data?.clinic_id) === CLINIC_ID
  )
}

function requireOwnedEntry(entry: SyncQueueEntry | undefined): asserts entry is SyncQueueEntry {
  if (!entry || !belongsToActiveClinic(entry)) throw new Error('دسترسی به این عملیات همگام‌سازی مجاز نیست')
}

/** Only the established cache identity may review unattributable legacy work. */
function canReviewUnattributedEntry(entry: SyncQueueEntry): boolean {
  if (entry.clinic_id || entry.data?.clinic_id) return false
  const principal = getActivePrincipal()
  if (!principal || principal.clinic_id !== CLINIC_ID) return false
  try {
    const owner = JSON.parse(localStorage.getItem('minadent_cache_owner') || 'null')
    return owner?.id === principal.id && owner?.clinic_id === principal.clinic_id && owner?.role === principal.role
  } catch {
    return false
  }
}

async function refreshPendingCount() {
  const all = (await db.sync_queue.toArray()).filter(
    (entry) => belongsToActiveClinic(entry) || canReviewUnattributedEntry(entry)
  )
  pendingCount = all.filter((e) => !e.failed).length
  failedCount = all.filter((e) => e.failed).length
  notify()
}

import { broadcastDataChange, isRealtimeActive, notifyDataChanged } from './realtimeSync'

/**
 * Clock-skew & late-arrival safety window (5 minutes).
 * If Device A's clock is slightly behind Device B (or an insert was queued
 * offline and committed later), stepping the incremental pull cursor back by
 * 5 minutes guarantees `pullTable` never permanently skips it. `bulkPut` is
 * strictly idempotent by primary key.
 */
const PULL_LOOKBACK_MS = 5 * 60 * 1000

function getSafeLookbackCursor(lastSync: string | undefined): string {
  if (!lastSync) return ''
  const parsed = Date.parse(lastSync)
  if (Number.isNaN(parsed)) return lastSync
  return new Date(Math.max(0, parsed - PULL_LOOKBACK_MS)).toISOString()
}

export interface SyncResult {
  success: boolean
  pushed: number
  pulled: number
  errors: string[]
  /**
   * Writes that exist only in this device's IndexedDB because the server does
   * not have their table. They are held, not lost — but the user should know
   * they exist, so the "نیاز به بررسی همگام‌سازی" banner can say so.
   *
   * Derived from the real missing-table signal (`missingTableUntil`, fed by
   * `isMissingTableError`), never from a hardcoded list of table names.
   */
  heldLocallyOnly?: number
  /** Pushes the server rejected on permission grounds on the last tick. */
  blockedByRls?: number
  /** Concurrent edits from another device, detected and parked. */
  conflicts?: number
}

const BATCH_SIZE = 500
const REQUEST_TIMEOUT_MS = 12_000
const PULL_CONCURRENCY = 6

/** Bounds any async network/storage call so a stalled iOS Safari socket can never freeze sync forever. */
function withTimeout<T>(promise: PromiseLike<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

/** Core clinical tables pulled first so patients/appointments/treatments/payments appear in <1s. */
const PRIORITY_TABLES: TableName[] = [
  'patients',
  'appointments',
  'treatments',
  'payments',
  'doctors',
  'units',
]

// patient_timeline has no updated_at column server-side — it is append-only,
// so created_at is the correct (and only available) incremental cursor.
// Every other synced table is mutable and tracks updated_at.
const INCREMENTAL_COLUMN: Partial<Record<TableName, 'updated_at' | 'created_at'>> = {
  patient_timeline: 'created_at',
}

// Tables confirmed absent server-side get skipped for a cooldown window
// instead of being re-queried on every 30s sync tick. Without this, a
// table that genuinely doesn't exist yet produces a fresh 404 every tick
// for as long as the tab stays open.
const MISSING_TABLE_RECHECK_MS = 10 * 60 * 1000
const missingTableUntil = new Map<string, number>()

/**
 * MOD-SYNC-007 | Queued writes the server cannot accept, counted from the
 * real signal instead of a hardcoded table list.
 *
 * This used to be a `PENDING_SERVER_MIGRATION` set naming `perio_exams`,
 * `ortho_exams` and `manual_reminders`, on the stated premise that they had no
 * server-side table until migration `20260930_050_create_missing_sync_tables.sql`
 * was applied. **That premise was verified false against the live database:**
 * all three tables exist there, and all three have `sync_version`.
 *
 * The damage that caused was silent and permanent, in two directions:
 *
 *  1. `pullTable` returned before issuing any query for those three names, so
 *     they were never pulled — a chart recorded on one device never appeared on
 *     a second one.
 *  2. `pushQueue` filtered their queued writes out of every batch and never
 *     counted them as anything the user could see, so a periodontal chart,
 *     orthodontic chart or manual reminder recorded on a device never reached
 *     the server and simply parked forever.
 *
 * A name cannot be trusted for this. `isMissingTableError` can be: it fires
 * only when the server says the relation is absent, for any table, in any
 * environment, including a fresh one where a migration has not run yet. The
 * parking behaviour that protects the record is unchanged (see MOD-SYNC-002 in
 * `pushQueue`) — only the reason it applied no longer names three tables.
 *
 * So the count below is simply "queued, unpushed entries whose table is
 * currently in a missing-table cooldown". No table is skipped up front; a table
 * the server really lacks is discovered by asking, cooled down, and reported.
 */
async function countHeldForMissingTables(): Promise<number> {
  const now = Date.now()
  const all = await db.sync_queue.toArray()
  return all.filter((e) => belongsToActiveClinic(e) && !e.failed && (missingTableUntil.get(e.table_name) ?? 0) > now)
    .length
}

/**
 * MOD-SYNC-010 | Tables whose server copy has no `sync_version` column.
 *
 * Learned at runtime rather than hard-coded from the migration list, because
 * the server's actual schema is the only authority on which columns exist and
 * a hard-coded list would be stale the moment anyone adds the column.
 *
 * Lives for the session and is never removed once set — see the note at the
 * success path in `pushQueue` for why a per-entry clear was worse. The next app
 * start re-probes, so a migration applied in between is picked up then.
 */
const tablesWithoutSyncVersion = new Set<string>()

/** Copy of a payload with the version column removed, for unversioned tables. */
function withoutSyncVersion(payload: any): any {
  if (!payload || typeof payload !== 'object') return payload
  if (!('sync_version' in payload)) return payload
  const { sync_version: _dropped, ...rest } = payload
  return rest
}

/**
 * Pushes rejected by RLS on the most recent tick — surfaced to the user.
 *
 * MOD-SYNC-008 | Counted as a SET of queue-entry ids, not a bare number.
 *
 * `fullSync` calls `pushQueue()` twice in one tick — once before the pull, once
 * after it (sync.ts:425 and :438), "in case pull created new conflicts". A
 * counter therefore incremented twice for a single rejected record, and the
 * clinician was told "۲ رکورد به‌دلیل نداشتن دسترسی نوشتن ارسال نشد" when
 * exactly one record was being held. The same double-count affected
 * `conflicts`, which reported two lost edits where there was one.
 *
 * Keying by queue-entry id makes the number mean "how many records are
 * affected", which is what the message claims and what the user needs to act
 * on — and it stays correct no matter how many times the queue is drained
 * within a tick.
 */
const blockedByRlsIds = new Set<number | string>()

/** Concurrent edits detected on the most recent tick. */
const conflictIds = new Set<number | string>()

let blockedByRls = 0
let conflicts = 0

/** Record a rejected write, counting each queue entry at most once per tick. */
function noteBlockedByRls(entry: SyncQueueEntry): void {
  const key = entry.id ?? `${entry.table_name}:${entry.record_id}`
  blockedByRlsIds.add(key)
  blockedByRls = blockedByRlsIds.size
}

function noteConflict(entry: SyncQueueEntry): void {
  const key = entry.id ?? `${entry.table_name}:${entry.record_id}`
  conflictIds.add(key)
  conflicts = conflictIds.size
}

/** ISO timestamp helper. Local so sync.ts has no import cycle with api.ts. */
function nowISO(): string {
  return new Date().toISOString()
}

async function pullTable(tableName: TableName): Promise<number> {
  const skipUntil = missingTableUntil.get(tableName)
  if (skipUntil && Date.now() < skipUntil) return 0

  // Cursors belong to a tenant. Ignore legacy unscoped cursors for the first safe pull.
  const clinicId = CLINIC_ID
  const metaKey = `${clinicId}:${tableName}`
  const meta = await db.sync_meta.get(metaKey)
  const lastSync = meta?.last_sync_at
  const cursorColumn = INCREMENTAL_COLUMN[tableName] || 'updated_at'
  const table = (db as any)[tableName]
  // Self-healing empty-table recovery (especially for iOS Safari / iOS PWA where
  // IndexedDB may be empty while sync_meta holds a cursor): if this device has
  // zero local rows for the active clinic in a table, ignore the incremental
  // cursor and pull the full table from Supabase.
  let effectiveLastSync = lastSync
  if (effectiveLastSync && typeof table?.where === 'function') {
    try {
      const localCount = await table.where('clinic_id').equals(clinicId).count()
      if (localCount === 0) effectiveLastSync = ''
    } catch {
      /* index unavailable in mock/legacy store — keep incremental cursor */
    }
  }
  const queryCursor = getSafeLookbackCursor(effectiveLastSync)
  let pageCursor: { timestamp: string; id: string } | null = null
  let maxCursor = lastSync || ''
  let received = 0
  let completed = false

  while (!completed) {
    if (CLINIC_ID !== clinicId) throw new Error('نشست کلینیک هنگام همگام‌سازی تغییر کرد')
    let query = supabase
      .from(tableName)
      .select('*')
      .eq('clinic_id', clinicId)
      .order(cursorColumn, { ascending: true })
      .order('id', { ascending: true })
    // Re-read with a 5-minute clock-skew safety window so late arrivals or
    // slightly-skewed mobile/desktop clocks can never be permanently skipped.
    if (queryCursor) query = query.gte(cursorColumn, queryCursor)
    if (pageCursor) {
      const { timestamp, id } = pageCursor
      // Cursor values are server data; still reject query syntax rather than interpolate it.
      if (!/^[0-9T:.+Z-]+$/.test(timestamp) || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        throw new Error(`pull ${tableName}: invalid pagination cursor`)
      }
      query = query.or(`${cursorColumn}.gt.${timestamp},and(${cursorColumn}.eq.${timestamp},id.gt.${id})`)
    }
    const { data, error } = await withTimeout(
      query.limit(BATCH_SIZE),
      REQUEST_TIMEOUT_MS,
      `pull ${tableName}`
    )
    if (error) {
      if (isMissingTableError(error)) {
        missingTableUntil.set(tableName, Date.now() + MISSING_TABLE_RECHECK_MS)
        console.warn(`[sync] skipping ${tableName}: not present server-side yet`)
        return received
      }
      throw new Error(`pull ${tableName} failed: ${error.message || String(error)}`)
    }
    if (CLINIC_ID !== clinicId) throw new Error('نشست کلینیک هنگام همگام‌سازی تغییر کرد')
    if (!data?.length) break
    const pendingIds = await pendingRecordIdsFor(tableName)
    const safe = data.filter((row: any) => !pendingIds.has(String(row.id)))
    if (safe.length) {
      // Diff against local IndexedDB rows so unchanged rows returned by the
      // 5-minute clock-skew lookback window never trigger redundant Dexie
      // writes or UI refreshes ("screen flicker") on mobile/desktop.
      let changed = safe
      if (typeof table?.bulkGet === 'function') {
        try {
          const existingRows: any[] = await table.bulkGet(safe.map((row: any) => row.id))
          changed = safe.filter((row: any, idx: number) => {
            const existing = existingRows[idx]
            if (!existing) return true
            if (existing.updated_at !== row.updated_at) return true
            if (existing.sync_version !== row.sync_version) return true
            try {
              return JSON.stringify(existing) !== JSON.stringify(row)
            } catch {
              return true
            }
          })
        } catch {
          changed = safe
        }
      }
      if (changed.length) {
        await table.bulkPut(changed)
        received += changed.length
      }
    }
    const last = data[data.length - 1]
    const timestamp = last[cursorColumn] || last.created_at || ''
    if (timestamp > maxCursor) maxCursor = timestamp
    completed = data.length < BATCH_SIZE
    if (!completed) {
      if (!timestamp || !last.id || (pageCursor?.timestamp === timestamp && pageCursor?.id === last.id)) {
        throw new Error(`pull ${tableName}: pagination did not advance`)
      }
      pageCursor = { timestamp, id: String(last.id) }
    }
  }
  // Commit only after all pages succeed. A partial failure is safely re-read next tick.
  // Presence also records a successful empty pull. An empty cursor must stay
  // empty: advancing it to wall-clock time could skip older later arrivals.
  await db.sync_meta.put({ table_name: metaKey, last_sync_at: maxCursor || lastSync || '' })
  if (received > 0) notifyDataChanged(tableName, 'update')
  return received
}

/** Record ids in `table` that still have a queued, unpushed write. */
async function pendingRecordIdsFor(tableName: string): Promise<Set<string>> {
  const entries = await db.sync_queue.where('table_name').equals(tableName).toArray()
  const ids = new Set<string>()
  for (const e of entries) {
    const id = e.record_id ?? e.data?.id
    if (id) ids.add(String(id))
  }
  return ids
}

async function pushQueue(): Promise<number> {
  const allEntries = await db.sync_queue.orderBy('created_at').toArray()
  if (allEntries.length === 0) return 0

  // MOD-SYNC-001 | Take the batch AFTER filtering out entries we are not
  // going to attempt, not before.
  //
  // `allEntries.filter(!failed).slice(0, 50)` picked the window first, so when
  // 50 or more queued writes belonged to a table in its missing-table cooldown,
  // the entire window was consumed by entries that pushed nothing. Ordering is
  // stable on created_at, so no later entry was ever reached: one unavailable
  // table could stall every other write in the queue indefinitely. That is
  // head-of-line blocking, and it is what made "sync appears stuck" so hard to
  // diagnose.
  //
  // Now the batch is taken from entries that are actually eligible, so one
  // parked table can no longer consume the whole window.
  const candidates = allEntries.filter((e) => {
    if (e.failed) return false
    // Legacy entries without a tenant are held for review, never guessed into a new account.
    if ((e.clinic_id || e.data?.clinic_id) !== CLINIC_ID) return false
    const skipUntil = missingTableUntil.get(e.table_name)
    if (skipUntil && Date.now() < skipUntil) return false
    return true
  })

  const entries = candidates.slice(0, 50)
  if (entries.length === 0) return 0

  let pushedCount = 0
  for (const entry of entries) {
    if ((entry.clinic_id || entry.data?.clinic_id) !== CLINIC_ID) continue
    if (entry.id != null) inFlightQueueIds.add(entry.id)
    try {
      let payload = entry.data
      if (payload && typeof payload === 'object') {
        const { cleaned } = sanitiseDates(payload)
        payload = cleaned
      }

      if (entry.operation === 'insert') {
        // MOD-SYNC-010 | Write without the version column for tables whose
        // server copy does not have it yet.
        // Stamp fresh `updated_at` on push so offline-created records arrive
        // ahead of other devices' incremental pull cursors and are never skipped.
        const rawBody = tablesWithoutSyncVersion.has(entry.table_name) ? withoutSyncVersion(payload) : payload
        const freshUpdatedAt = nowISO()
        const body =
          rawBody &&
          typeof rawBody === 'object' &&
          INCREMENTAL_COLUMN[entry.table_name as TableName] !== 'created_at'
            ? { ...rawBody, updated_at: freshUpdatedAt }
            : rawBody
        const { error } = await supabase.from(entry.table_name).upsert(body, { onConflict: 'id' })
        if (error) throw error
        if (body && typeof body === 'object') {
          const localTable = (db as any)[entry.table_name]
          if (typeof localTable?.update === 'function') {
            const patch: Record<string, unknown> = { sync_version: 1 }
            if ('updated_at' in body) patch.updated_at = freshUpdatedAt
            await Promise.resolve(localTable.update(entry.record_id, patch)).catch(() => {})
          }
        }
      } else if (entry.operation === 'update') {
        // MOD-SYNC-009 | Optimistic concurrency on the update path.
        //
        // The write used to be a blind `.update(payload).eq('id', record_id)`:
        // whatever the server held was overwritten, and because `sync_version`
        // was always the constant 1, nothing downstream could even notice the
        // server's copy had been discarded. Two doctors on two devices editing
        // the same patient meant one edit vanished with no error, no log, and
        // no trace.
        //
        // Now the write carries the version the local edit was based on, and
        // asserts it. If the server has moved on, PostgREST matches zero rows
        // and we park the entry with a conflict message instead of losing the
        // edit. `select('id')` rather than `update()` alone is what tells us
        // the difference between "wrote it" and "was blocked" — an update that
        // matches nothing returns no error, which is exactly what made this
        // bug invisible.
        //
        // MOD-SYNC-010 | …unless the server column is not there. Asserting a
        // column the table does not have fails identically for every value, so
        // the guard is skipped for those tables and the write is recorded as
        // unguarded. See `tablesWithoutSyncVersion` below.
        const base = entry.base_sync_version
        const guarded = base != null && !tablesWithoutSyncVersion.has(entry.table_name)
        if (guarded) {
          const nextVersion = base + 1
          const body = { ...payload, sync_version: nextVersion, updated_at: nowISO() }
          const { data, error } = await supabase
            .from(entry.table_name)
            .update(body)
            .eq('id', entry.record_id)
            .eq('clinic_id', CLINIC_ID)
            .eq('sync_version', base)
            .select('id')

          if (error) throw error

          if (!data || data.length === 0) {
            // There is no genuine common-base snapshot for this edit.
            // Preserve the queued payload for explicit reconciliation.
            // Someone else wrote after our base version with conflicting field updates.
            // Keep our edit, mark the conflict, and let the user reconcile in Settings.
            if (entry.id) {
              await db.sync_queue.update(entry.id, {
                failed: true,
                last_error:
                  `تعارض ویرایش: نسخه‌ی ${base} از «${entry.table_name}» روی این دستگاه مبنا بود، ` +
                  `اما سرور نسخه‌ی جدیدتری دارد. ویرایش شما حذف نشده و برای بررسی نگه داشته شد.`,
              })
            }
            currentStatus = 'error'
            noteConflict(entry)
            continue
          }

          // Apply the version we just established locally too, so the next
          // queued edit on this row bases itself on the right number instead
          // of re-reading a stale local copy.
          const localTable = (db as any)[entry.table_name]
          await localTable?.update?.(entry.record_id, { sync_version: nextVersion })
        } else {
          // Updating without a comparison version can erase another device's
          // change. Keep this write until its baseline/schema can be reconciled.
          if (entry.id) {
            await db.sync_queue.update(entry.id, {
              failed: true,
              last_error: tablesWithoutSyncVersion.has(entry.table_name)
                ? 'جدول «' + entry.table_name + '» ستون نسخه ندارد؛ ویرایش برای بررسی نگه داشته شد.'
                : 'نسخه‌ی مبنای ویرایش مشخص نیست؛ ویرایش برای بررسی نگه داشته شد.',
            })
          }
          currentStatus = 'error'
          noteConflict(entry)
          continue
        }
      } else if (entry.operation === 'delete') {
        const { error } = await supabase
          .from(entry.table_name)
          .delete()
          .eq('id', entry.record_id)
          .eq('clinic_id', CLINIC_ID)
        if (error) throw error
      }
      if (entry.id) await db.sync_queue.delete(entry.id)
      pushedCount++
      // Broadcast invalidation AFTER the write is durably committed on Supabase
      // so peer devices (iPhone/Android/Doctor/Receptionist) pull the newly
      // landed row immediately instead of racing ahead of the push.
      try {
        if (typeof broadcastDataChange === 'function') {
          broadcastDataChange(entry.table_name, entry.operation, entry.record_id)
        }
      } catch {
        /* non-critical */
      }
      // MOD-SYNC-010 | `tablesWithoutSyncVersion` is deliberately NOT cleared
      // here, and there is no other removal path in the session.
      //
      // Clearing on any success looks like a cheap re-probe, but the entry that
      // succeeded on an unversioned table took the fallback path above, so it
      // proves nothing about the column: the server accepted the write
      // precisely *because* `sync_version` was dropped. Clearing there made the
      // set flip per entry on `perio_exams`/`ortho_exams` — fail, park, succeed,
      // clear, fail again — so every queued row cost two round trips and raised
      // a transient sync error for data that did land.
      //
      // Holding the set for the session is the cheap direction to be wrong in:
      // writes keep dropping the column and keep saying so via `last_error`,
      // and the guard returns on the next app start, which is when a freshly
      // applied migration would be noticed anyway.
    } catch (err: any) {
      if (isMissingTableError(err)) {
        // MOD-SYNC-002 | Park, never destroy.
        //
        // The previous code did `db.sync_queue.delete(entry.id)` here with the
        // comment "remove from push queue so it does not block sync". That
        // discarded the user's data permanently and silently: the record
        // existed only in Dexie, the queue entry was its only route to the
        // server, and deleting the entry deleted the last reference to it. The
        // ordinary error path a few lines below correctly *parks* the entry
        // for review; a missing table is not a reason to throw the work away.
        //
        // So the entry stays queued, the table goes into a cooldown so we stop
        // asking, and the pending count keeps it visible to the user instead
        // of it quietly vanishing.
        missingTableUntil.set(entry.table_name, Date.now() + MISSING_TABLE_RECHECK_MS)
        if (entry.id) {
          await db.sync_queue.update(entry.id, {
            last_error: `${entry.table_name} does not exist on the server yet — held, not lost. Apply the migration that creates it to sync this table.`,
          })
        }
        continue
      }
      if (isMissingColumnError(err, 'sync_version')) {
        // MOD-SYNC-010 | The table exists but predates the version column.
        //
        // The write above could not possibly have succeeded, so the entry is
        // parked — kept, never dropped — and the table is remembered as
        // unversioned. From the next tick on, its writes drop the column and
        // skip the version assertion, so the clinical data still reaches the
        // server instead of retrying a guaranteed failure until it is flagged
        // failed and forgotten.
        //
        // Not marked `failed`: unlike an RLS rejection this is expected to
        // clear itself, and the point of the branch is that the retry after
        // it *works*.
        tablesWithoutSyncVersion.add(entry.table_name)
        console.warn(
          `[sync] ${entry.table_name}: server copy has no sync_version column — ` +
            'falling back to unguarded writes until migration 20260930_053 is applied'
        )
        if (entry.id) {
          await db.sync_queue.update(entry.id, {
            last_error:
              `جدول «${entry.table_name}» روی سرور ستون sync_version را ندارد — نوشته نگه داشته شد. ` +
              `با اعمال migration 20260930_053 تشخیص تعارض روی این جدول فعال می‌شود.`,
          })
        }
        currentStatus = 'error'
        continue
      }
      if (err?.code === '42501' || err?.message?.includes('row-level security')) {
        // MOD-SYNC-007 | An RLS rejection is a permission problem, not a
        // transient one, so it must not share the retry path.
        //
        // The old code did a bare `continue`: no retry_count, no `failed` flag,
        // no user notice. The entry stayed in the queue forever, retried every
        // 30 seconds indefinitely, and the only user-facing signal — the
        // `failed` flag driving the pending/failed badge in Layout.tsx — was
        // set exclusively at the 10-retry threshold below, which this path
        // could never reach.
        //
        // The result was the worst combination: a permanently growing "pending"
        // count with no error anywhere, and every write living on exactly one
        // device. If that device went offline, was wiped, or was replaced, the
        // records were gone. Mesh broadcast only helps while another
        // authenticated device happens to be online, which is not a backup.
        //
        // So the entry is now marked failed immediately, with an explanation
        // the user can act on, and the sync status reports the problem. It is
        // not deleted — a queued write is the user's data.
        const msg =
          `دسترسی نوشتن روی «${entry.table_name}» رد شد (RLS). نشست کاربر با Supabase ` +
          `وارد نشده یا نقش این ماژول را ندارد — این رکورد روی این دستگاه نگه داشته شد.`
        if (entry.id) {
          await db.sync_queue.update(entry.id, {
            retry_count: entry.retry_count + 1,
            failed: true,
            last_error: msg,
          })
        }
        currentStatus = 'error'
        noteBlockedByRls(entry)
        continue
      }
      if (entry.id) {
        const newRetry = entry.retry_count + 1
        const errMsg = err?.message || String(err)
        if (newRetry >= 10) {
          await db.sync_queue.update(entry.id, { retry_count: newRetry, failed: true, last_error: errMsg })
          currentStatus = 'error'
        } else {
          await db.sync_queue.update(entry.id, { retry_count: newRetry, last_error: errMsg })
        }
      }
    } finally {
      if (entry.id != null) inFlightQueueIds.delete(entry.id)
    }
  }
  return pushedCount
}

async function fullSync(): Promise<SyncResult> {
  if (maintenanceCount > 0) {
    return { success: false, pushed: 0, pulled: 0, errors: ['بازیابی یا نگهداری داده در حال انجام است'] }
  }
  if (activeRun) {
    followUpSyncRequested = true
    return activeRun
  }
  const run = performFullSync()
  activeRun = run
  try {
    return await run
  } finally {
    if (activeRun === run) activeRun = null
    if (followUpSyncRequested && maintenanceCount === 0) {
      followUpSyncRequested = false
      if (typeof navigator === 'undefined' || navigator.onLine) {
        enqueueSync(150)
      }
    }
  }
}

async function performFullSync(): Promise<SyncResult> {
  if (currentStatus === 'syncing') {
    return { success: true, pushed: 0, pulled: 0, errors: [] }
  }
  currentStatus = 'syncing'
  notify()

  const result: SyncResult = { success: true, pushed: 0, pulled: 0, errors: [] }

  try {
    if (isDemoMode()) {
      currentStatus = 'online'
      notify()
      return { success: true, pushed: 0, pulled: 0, errors: [] }
    }

    const principal = getActivePrincipal()
    if (!principal || !CLINIC_ID || principal.clinic_id !== CLINIC_ID) {
      currentStatus = 'idle'
      notify()
      return { success: false, pushed: 0, pulled: 0, errors: ['نشست معتبر کلینیک برای همگام‌سازی لازم است'] }
    }
    let { data: authData, error: authError } = await withTimeout(
      supabase.auth.getSession(),
      REQUEST_TIMEOUT_MS,
      'auth.getSession'
    )
    const needsRefresh =
      !authData.session ||
      authData.session.access_token === 'offline-token' ||
      (typeof authData.session.expires_at === 'number' && authData.session.expires_at * 1000 < Date.now() + 60_000)

    // iOS Safari / iOS PWA suspends background JS timers when the phone sleeps,
    // which can leave an expired JWT or offline-token on wake. Explicitly revive
    // the Supabase session before giving up on sync.
    if (needsRefresh && typeof supabase.auth.refreshSession === 'function') {
      try {
        const storedRefresh =
          typeof localStorage !== 'undefined' ? localStorage.getItem('minadent_real_refresh_token') : null
        const refreshed = await withTimeout(
          storedRefresh
            ? supabase.auth.refreshSession({ refresh_token: storedRefresh })
            : supabase.auth.refreshSession(),
          REQUEST_TIMEOUT_MS,
          'auth.refreshSession'
        )
        if (refreshed.data?.session && !refreshed.error) {
          authData = { session: refreshed.data.session }
          authError = null
        }
      } catch {
        /* fall through to strict session guard below */
      }
    }

    if (
      authError ||
      !authData.session ||
      authData.session.user.id !== principal.id ||
      authData.session.access_token === 'offline-token'
    ) {
      currentStatus = 'idle'
      notify()
      return {
        success: false,
        pushed: 0,
        pulled: 0,
        errors: ['نشست سرور روی این دستگاه منقضی یا آفلاین است — لطفاً یک بار خروج و ورود مجدد انجام دهید'],
      }
    }
    if (getActivePrincipal()?.id !== principal.id || CLINIC_ID !== principal.clinic_id) {
      currentStatus = 'idle'
      return { success: false, pushed: 0, pulled: 0, errors: ['نشست هنگام همگام‌سازی تغییر کرد'] }
    }
    if (syncClinicId !== CLINIC_ID) {
      missingTableUntil.clear()
      tablesWithoutSyncVersion.clear()
      lastSyncAt = null
      syncClinicId = CLINIC_ID
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      currentStatus = 'offline'
      notify()
      return { success: false, pushed: 0, pulled: 0, errors: ['دستگاه در حالت آفلاین است'] }
    }

    // MOD-FIX-011: a reconnect is mid-retry — the active session is still
    // the synthetic offline one (no real Supabase Auth JWT), so any push
    // or pull here would go out as the unrestricted anon role instead of
    // the RBAC-scoped role. Wait for the real session to be restored (or
    // for the user to be sent back to the login screen) before syncing;
    // the reconnect flow re-triggers a sync itself once it resolves.
    if (reconnectGate.active) {
      currentStatus = 'online'
      notify()
      return { success: false, pushed: 0, pulled: 0, errors: ['در حال بازیابی نشست کاربر — همگام‌سازی به تعویق افتاد'] }
    }

    // Push local changes BEFORE pulling — prevents overwriting unpushed local edits
    // Reset per-tick, not per-push: `pushQueue` runs again after the pull, and
    // the sets must survive that second pass or the same rejected record would
    // be reported once for each pass (MOD-SYNC-008).
    blockedByRlsIds.clear()
    conflictIds.clear()
    blockedByRls = 0
    conflicts = 0
    result.pushed += await pushQueue()

    // Pull priority clinical tables first, then remaining tables in bounded
    // parallel batches (6 concurrent) so mobile sync finishes in ~1-2s instead
    // of 20-60s and one slow table never blocks patients from appearing.
    const orderedTables: TableName[] = [
      ...PRIORITY_TABLES.filter((t) => TABLE_NAMES.includes(t)),
      ...TABLE_NAMES.filter((t) => !PRIORITY_TABLES.includes(t)),
    ]
    for (let i = 0; i < orderedTables.length; i += PULL_CONCURRENCY) {
      const batch = orderedTables.slice(i, i + PULL_CONCURRENCY)
      await Promise.all(
        batch.map(async (table) => {
          try {
            const count = await pullTable(table)
            result.pulled += count
          } catch (err: any) {
            result.errors.push(`${table}: ${err?.message || err}`)
          }
        })
      )
    }

    // Push again after pull in case pull created new conflicts
    result.pushed += await pushQueue()

    // MOD-SYNC-003 | The status this line used to compute was
    //   result.errors.length > 0 ? 'online' : 'online'
    // — both branches identical. A sync in which every single table failed
    // still reported `online`, and `result.success` was initialised to `true`
    // above and never set to false for a per-table error, so a fully broken
    // sync reported complete success. The sync badge lies, which is how "the
    // numbers look wrong but the app says it synced" stayed untraceable.
    //
    // A partial failure is now 'error' rather than a silent 'online': some
    // tables failing is a real problem the user needs to see, and the error
    // list plus `last_error` on the parked entries say which ones.
    if (result.errors.length > 0) {
      currentStatus = 'error'
      result.success = false
    } else {
      currentStatus = 'online'
    }

    // Records that are safe on this device but not yet on the server. These are
    // the ones that matter: they look fine in the UI and would be lost on a
    // device wipe. Reported rather than hidden.
    //
    // Counted after the second push pass, from the missing-table cooldown the
    // pushes and pulls actually produced — see `countHeldForMissingTables`.
    result.heldLocallyOnly = await countHeldForMissingTables()
    result.blockedByRls = blockedByRls
    result.conflicts = conflicts
    if (conflicts > 0) {
      currentStatus = 'error'
      result.success = false
      result.errors.push(
        `${conflicts} ویرایش با نسخه‌ی جدیدتری روی سرور تعارض داشت و برای بررسی نگه داشته شد — هیچ ویرایشی حذف نشد.`
      )
    }
    if (blockedByRls > 0) {
      currentStatus = 'error'
      result.success = false
      result.errors.push(
        `${blockedByRls} رکورد به‌دلیل نداشتن دسترسی نوشتن روی سرور ارسال نشد و فقط روی این دستگاه نگه داشته شد.`
      )
    }
    const remaining = (await db.sync_queue.toArray()).filter(belongsToActiveClinic)
    if (result.success && remaining.length === 0 && !result.heldLocallyOnly) {
      lastSyncAt = new Date().toISOString()
    }
  } catch (err: any) {
    currentStatus = 'error'
    result.success = false
    result.errors.push(err?.message || String(err))
  }

  await refreshPendingCount()
  return result
}

export async function autoRepairPoisonedSyncQueue(): Promise<number> {
  try {
    const all = await db.sync_queue.toArray()
    let repaired = 0
    for (const entry of all) {
      if (!belongsToActiveClinic(entry)) continue
      const err = entry.last_error || ''
      const dataStr = JSON.stringify(entry.data || {})
      const isPoisoned = err.includes('2-00-02') || err.includes('out of range') || dataStr.includes('2-00-02')
      if (isPoisoned && entry.id) {
        if (entry.data && typeof entry.data === 'object') {
          const { cleaned } = sanitiseDates(entry.data)
          await db.sync_queue.update(entry.id, {
            data: cleaned,
            failed: false,
            retry_count: 0,
            last_error: undefined,
          })
          repaired++
        } else {
          await db.sync_queue.update(entry.id, {
            failed: true,
            last_error: 'داده‌ی صف قابل ترمیم خودکار نیست؛ برای بررسی نگه داشته شد.',
          })
        }
      }
    }
    if (repaired > 0) {
      await refreshPendingCount()
    }
    return repaired
  } catch (e) {
    console.warn('[sync] autoRepairPoisonedSyncQueue error:', e)
    return 0
  }
}

export async function initialSync(): Promise<SyncResult> {
  await autoRepairPoisonedSyncQueue()
  const metaCount = await db.sync_meta.count()
  if (metaCount === 0) {
    return await fullSync()
  } else {
    await refreshPendingCount()
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      return await fullSync()
    }
    return { success: true, pushed: 0, pulled: 0, errors: [] }
  }
}

export async function syncNow(forceReconcile = false): Promise<SyncResult> {
  // An invalidation may arrive after the active pass already read its table.
  // Wait for that pass, then request a fresh one instead of returning stale work.
  if (activeRun) await activeRun
  if (forceReconcile && CLINIC_ID) {
    // Full cloud reconcile: clear incremental cursors for the active clinic so
    // any record created on another device (even offline hours ago) is pulled.
    for (const table of TABLE_NAMES) {
      await db.sync_meta.put({ table_name: `${CLINIC_ID}:${table}`, last_sync_at: '' })
    }
  }
  return await fullSync()
}

export function enqueueSync(delay = 150): void {
  if (activeRun) {
    followUpSyncRequested = true
    return
  }
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => fullSync(), delay)
}

export async function queueOperation(
  tableName: TableName,
  operation: 'insert' | 'update' | 'delete',
  recordId: string,
  data?: any
): Promise<void> {
  if (!CLINIC_ID || !getActivePrincipal() || getActivePrincipal()?.clinic_id !== CLINIC_ID) {
    throw new Error('برای ثبت عملیات، نشست معتبر کلینیک لازم است')
  }
  if (data?.clinic_id && data.clinic_id !== CLINIC_ID) throw new Error('رکورد متعلق به کلینیک فعال نیست')
  // MOD-SYNC-008 | Record which version of the row this edit was based on.
  //
  // Without this there is no way to tell "the server moved on and I overwrote
  // it" apart from "my write landed", because `sync_version` was only ever
  // written as a constant 1 by the inserts in api.ts and never incremented.
  // Storing the base version lets the push assert "apply this only if the row
  // is still at version N", which is what turns last-write-wins into a
  // detectable conflict (see the update branch of pushQueue).
  let baseSyncVersion: number | null = null
  if (operation === 'update') {
    try {
      const table = (db as any)[tableName]
      const existing = await table?.get?.(recordId)
      if (existing?.sync_version != null) {
        const parsedVer = Number(existing.sync_version)
        baseSyncVersion = Number.isFinite(parsedVer) && parsedVer >= 0 ? parsedVer : 1
      }
    } catch {
      baseSyncVersion = null
    }
  }

  // Coalesce sequential offline edits to the same record before sync so
  // multiple local updates never create competing base_sync_version entries.
  if (operation === 'update') {
    const existingEntries = await db.sync_queue
      .where('table_name')
      .equals(tableName)
      .and(
        (e) =>
          !e.failed &&
          e.record_id === recordId &&
          (e.clinic_id || e.data?.clinic_id) === CLINIC_ID &&
          (e.id == null || !inFlightQueueIds.has(e.id))
      )
      .toArray()

    const pendingInsert = existingEntries.find((e) => e.operation === 'insert')
    if (pendingInsert?.id != null) {
      const mergedData = { ...(pendingInsert.data || {}), ...(data || {}), sync_version: pendingInsert.data?.sync_version ?? 1 }
      await db.sync_queue.update(pendingInsert.id, { data: mergedData })
      const publishCoalescedInsert = () =>
        Dexie.ignoreTransaction(async () => {
          await refreshPendingCount()
          void logAudit(tableName, operation, recordId)
          notifyDataChanged(tableName, operation, recordId, data)
          if (typeof navigator !== 'undefined' && navigator.onLine) enqueueSync(150)
        })
      let tx = Dexie.currentTransaction
      while (tx?.parent) tx = tx.parent
      if (tx) {
        tx.on('complete', () => {
          void publishCoalescedInsert().catch((error) => console.warn('[sync] committed-write notification failed:', error))
        })
      } else {
        await publishCoalescedInsert()
      }
      return
    }

    const pendingUpdate = existingEntries.find((e) => e.operation === 'update')
    if (pendingUpdate?.id != null) {
      const mergedUpdateData = { ...(pendingUpdate.data || {}), ...(data || {}) }
      await db.sync_queue.update(pendingUpdate.id, {
        data: mergedUpdateData,
        base_sync_version: pendingUpdate.base_sync_version ?? baseSyncVersion ?? undefined,
      })
      const publishCoalescedUpdate = () =>
        Dexie.ignoreTransaction(async () => {
          await refreshPendingCount()
          void logAudit(tableName, operation, recordId)
          notifyDataChanged(tableName, operation, recordId, data)
          if (typeof navigator !== 'undefined' && navigator.onLine) enqueueSync(150)
        })
      let tx = Dexie.currentTransaction
      while (tx?.parent) tx = tx.parent
      if (tx) {
        tx.on('complete', () => {
          void publishCoalescedUpdate().catch((error) => console.warn('[sync] committed-write notification failed:', error))
        })
      } else {
        await publishCoalescedUpdate()
      }
      return
    }
  }

  const entry: SyncQueueEntry = {
    clinic_id: CLINIC_ID,
    table_name: tableName,
    operation,
    record_id: recordId,
    data: data || {},
    created_at: Date.now(),
    retry_count: 0,
    ...(baseSyncVersion !== null ? { base_sync_version: baseSyncVersion } : {}),
  }
  await db.sync_queue.add(entry)
  const publishCommittedWrite = () =>
    Dexie.ignoreTransaction(async () => {
      await refreshPendingCount()
      void logAudit(tableName, operation, recordId)
      notifyDataChanged(tableName, operation, recordId, data)
      if (typeof navigator !== 'undefined' && navigator.onLine) enqueueSync(150)
    })
  // A caller may be composing a larger atomic ledger write. Observers and
  // audit logging must neither see a rollback nor inherit its limited stores.
  let transaction = Dexie.currentTransaction
  while (transaction?.parent) transaction = transaction.parent
  if (transaction) {
    transaction.on('complete', () => {
      void publishCommittedWrite().catch((error) => console.warn('[sync] committed-write notification failed:', error))
    })
  } else {
    await publishCommittedWrite()
  }
}

export function initSyncEngine(): () => void {
  const handleOnline = () => {
    currentStatus = 'online'
    notify()
    fullSync()
  }
  const handleOffline = () => {
    currentStatus = 'offline'
    notify()
  }
  const handleVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && navigator.onLine) {
      currentStatus = 'online'
      notify()
      fullSync()
    }
  }
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  window.addEventListener('focus', handleVisibility)
  document.addEventListener('visibilitychange', handleVisibility)

  let lastPollAt = 0
  const interval = setInterval(() => {
    // Event-driven sync handles mutations & visibility; keep idle fallback gentle
    // so mobile devices never overheat or drain battery.
    if (typeof document !== 'undefined' && document.hidden) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    const now = Date.now()
    const cadenceMs = isRealtimeActive() ? 180000 : 60000
    if (now - lastPollAt >= cadenceMs) {
      lastPollAt = now
      fullSync()
    }
  }, 30000)

  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
    window.removeEventListener('focus', handleVisibility)
    document.removeEventListener('visibilitychange', handleVisibility)
    clearInterval(interval)
    if (syncTimer) clearTimeout(syncTimer)
  }
}

// ── Failed sync entries — manual review & recovery ──────────────────────
// These are operations that failed 10 times in a row (e.g. a real
// validation error, not a transient network blip) and were parked
// instead of being silently discarded. They stay in sync_queue forever
// until someone deliberately retries or discards them from Settings.

export async function getFailedSyncEntries(): Promise<SyncQueueEntry[]> {
  const all = await db.sync_queue.toArray()
  return all
    .filter((e) => (belongsToActiveClinic(e) || canReviewUnattributedEntry(e)) && e.failed)
    .sort((a, b) => b.created_at - a.created_at)
}

/** Resets the entry, sanitizes dates, and immediately pushes to cloud. */
export async function retryFailedEntry(id: number): Promise<SyncResult> {
  const entry = await db.sync_queue.get(id)
  requireOwnedEntry(entry)
  if (entry && entry.data && typeof entry.data === 'object') {
    const { cleaned } = sanitiseDates(entry.data)
    await db.sync_queue.update(id, { data: cleaned, failed: false, retry_count: 0, last_error: undefined })
  } else if (entry) {
    await db.sync_queue.update(id, { failed: false, retry_count: 0, last_error: undefined })
  }
  await refreshPendingCount()
  return await fullSync()
}

/**
 * MOD-FIX-015 | اصلاح و ارسال دوباره
 * Clears invalid date fields and triggers immediate push.
 */
export async function repairAndRetryEntry(id: number): Promise<{ clearedFields: string[]; syncResult: SyncResult }> {
  const entry = await db.sync_queue.get(id)
  requireOwnedEntry(entry)

  const payload = entry.data as Record<string, unknown> | null
  let clearedFields: string[] = []
  if (payload && typeof payload === 'object') {
    const res = sanitiseDates(payload)
    clearedFields = res.clearedFields
    await db.sync_queue.update(id, {
      data: res.cleaned,
      failed: false,
      retry_count: 0,
      last_error: undefined,
    })
  } else {
    await db.sync_queue.update(id, { failed: false, retry_count: 0, last_error: undefined })
  }
  await refreshPendingCount()
  const syncResult = await fullSync()
  return { clearedFields, syncResult }
}

export async function retryAllFailedEntries(): Promise<SyncResult> {
  const failed = await getFailedSyncEntries()
  for (const e of failed) {
    if (!belongsToActiveClinic(e)) continue // Review does not authorize tenant attribution or sending.
    if (e.id) {
      const data = e.data && typeof e.data === 'object' ? sanitiseDates(e.data).cleaned : e.data
      await db.sync_queue.update(e.id, { data, failed: false, retry_count: 0, last_error: undefined })
    }
  }
  await refreshPendingCount()
  return await fullSync()
}

/** Explicit, deliberate discard — only ever called by a human clicking a
 * confirm button in Settings, never automatically. */
export async function discardFailedEntry(id: number): Promise<void> {
  const entry = await db.sync_queue.get(id)
  if (!entry || !canReviewUnattributedEntry(entry)) requireOwnedEntry(entry)
  // Pull may have skipped this pending row while advancing beyond its server
  // timestamp. Rewind before discarding so the next sync restores server truth.
  if (belongsToActiveClinic(entry)) {
    await db.sync_meta.put({ table_name: `${CLINIC_ID}:${entry.table_name}`, last_sync_at: '' })
  }
  await db.sync_queue.delete(id)
  await refreshPendingCount()
}
