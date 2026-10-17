import Dexie from 'dexie'
import { supabase, CLINIC_ID } from './supabase'
import { isDemoMode } from './demoMode'
import { sanitiseDates } from './dateSanitise'
import { isMissingTableError, isMissingColumnError } from './syncErrors'
import { db, TABLE_NAMES, TableName, SyncQueueEntry } from './db'
import * as auditLogModule from './auditLog'
import { reconnectGate } from './auth'

export type SyncStatus = 'idle' | 'syncing' | 'online' | 'offline' | 'error'

type SyncListener = (status: SyncStatus, pending: number, lastSync: string | null, failedCount: number) => void

const listeners: Set<SyncListener> = new Set()
let currentStatus: SyncStatus = typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline'
let pendingCount = 0
let failedCount = 0
let lastSyncAt: string | null = null
let syncTimer: ReturnType<typeof setTimeout> | null = null

export function subscribeSync(listener: SyncListener): () => void {
  listeners.add(listener)
  listener(currentStatus, pendingCount, lastSyncAt, failedCount)
  return () => listeners.delete(listener)
}

function notify() {
  listeners.forEach((l) => l(currentStatus, pendingCount, lastSyncAt, failedCount))
}

async function refreshPendingCount() {
  const all = await db.sync_queue.toArray()
  pendingCount = all.filter((e) => !e.failed).length
  failedCount = all.filter((e) => e.failed).length
  notify()
}

import { notifyDataChanged } from './realtimeSync'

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
  return all.filter((e) => !e.failed && (missingTableUntil.get(e.table_name) ?? 0) > now).length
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

  const meta = await db.sync_meta.get(tableName)
  const lastSync = meta?.last_sync_at
  const cursorColumn = INCREMENTAL_COLUMN[tableName] || 'updated_at'
  let query = supabase.from(tableName).select('*').eq('clinic_id', CLINIC_ID)
  if (lastSync) {
    query = query.gt(cursorColumn, lastSync)
  }
  const { data, error } = await query.limit(BATCH_SIZE)
  if (error) {
    if (isMissingTableError(error)) {
      // A cooldown, not an error: a table that genuinely does not exist yet is
      // a known state, and reporting it every tick would train everyone to
      // ignore the error list. This is the ONLY thing that skips a table's
      // pull, and it fires on the server's own answer rather than on a guess
      // made from the table's name.
      missingTableUntil.set(tableName, Date.now() + MISSING_TABLE_RECHECK_MS)
      console.warn(`[sync] skipping ${tableName}: not present server-side yet`)
      return 0
    }
    // MOD-SYNC-004 | A real failure — timeout, 5xx, RLS rejection, malformed
    // response — used to be logged to the console and turned into a silent
    // `return 0`, so fullSync's `result.errors` stayed empty and the status
    // line reported success. Throwing hands it to the per-table catch in
    // fullSync, which is what makes the new 'error' status reachable at all.
    throw new Error(`pull ${tableName} failed: ${error.message || String(error)}`)
  }
  if (!data || data.length === 0) return 0

  // MOD-SYNC-005 | Do not clobber a local edit that has not been pushed yet.
  //
  // `table.bulkPut(data)` overwrote local rows unconditionally, so a record
  // edited on this device but still sitting in the sync queue was replaced by
  // the server's older copy, and the edit was then lost for good — the queue
  // entry still held the new value, but nothing would push it again because
  // the row it targeted had been rolled back. Two doctors on two devices
  // could therefore lose an edit with no error anywhere.
  //
  // Conflict resolution proper needs a version vector, which is what
  // sync_version was supposed to be (see api.ts / MOD-SYNC-006). Until that
  // exists, the honest rule is: never silently discard a local row that has a
  // pending write, and count the skip so it is visible.
  const table = (db as any)[tableName]
  const pendingIds = await pendingRecordIdsFor(tableName)
  const conflicting = data.filter((row: any) => row?.id && pendingIds.has(row.id))
  const safe = conflicting.length === 0 ? data : data.filter((row: any) => !pendingIds.has(row.id))

  if (safe.length > 0) {
    await table.bulkPut(safe)
  }

  if (conflicting.length > 0) {
    const ids = conflicting
      .map((r: any) => r.id)
      .slice(0, 5)
      .join(', ')
    console.warn(
      `[sync] ${tableName}: kept ${conflicting.length} local row(s) with unsynced edits over the ` +
        `server copy (${ids}${conflicting.length > 5 ? ', …' : ''}) — local version will be pushed`
    )
  }

  // The cursor advances to the newest row we actually saw, including the ones
  // we deliberately skipped, so a permanently-conflicting row does not get
  // re-fetched every 30s.
  const maxCursor = data.reduce((max: string, row: any) => {
    const value = row[cursorColumn] || row.created_at || ''
    return value > max ? value : max
  }, lastSync || '')
  await db.sync_meta.put({ table_name: tableName, last_sync_at: maxCursor || new Date().toISOString() })

  // Trigger immediate UI refresh on this machine
  if (safe.length > 0) notifyDataChanged(tableName, 'update')
  return safe.length
}

/** Record ids in `table` that still have a queued, unpushed write. */
async function pendingRecordIdsFor(tableName: string): Promise<Set<string>> {
  const entries = await db.sync_queue.where('table_name').equals(tableName).toArray()
  const ids = new Set<string>()
  for (const e of entries) {
    if (e.failed) continue
    const id = e.record_id ?? e.data?.id
    if (id) ids.add(String(id))
  }
  return ids
}

/**
 * DEFECT-04 | Pulls cross-device deletion tombstones so records deleted on one
 * device are also removed from other devices' local IndexedDB stores instead
 * of surviving as zombie rows.
 */
async function pullTombstones(): Promise<number> {
  const skipUntil = missingTableUntil.get('tombstones')
  if (skipUntil && Date.now() < skipUntil) return 0

  const meta = await db.sync_meta.get('tombstones')
  const lastSync = meta?.last_sync_at
  let query = supabase.from('tombstones').select('*').eq('clinic_id', CLINIC_ID)
  if (lastSync) {
    query = query.gt('deleted_at', lastSync)
  }
  const { data, error } = await query.limit(BATCH_SIZE)
  if (error) {
    if (isMissingTableError(error)) {
      missingTableUntil.set('tombstones', Date.now() + MISSING_TABLE_RECHECK_MS)
      return 0
    }
    return 0
  }
  if (!data || data.length === 0) return 0

  let removed = 0
  for (const row of data) {
    const tName = row?.table_name as TableName | undefined
    const recId = row?.record_id ? String(row.record_id) : undefined
    if (!tName || !recId) continue
    const pendingIds = await pendingRecordIdsFor(tName)
    if (pendingIds.has(recId)) continue
    const localTable = (db as any)[tName]
    if (localTable?.delete) {
      await localTable.delete(recId)
      removed++
      notifyDataChanged(tName, 'delete', recId)
    }
  }

  const maxCursor = data.reduce((max: string, row: any) => {
    const value = row.deleted_at || row.created_at || ''
    return value > max ? value : max
  }, lastSync || '')
  await db.sync_meta.put({ table_name: 'tombstones', last_sync_at: maxCursor || nowISO() })
  return removed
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
    const skipUntil = missingTableUntil.get(e.table_name)
    if (skipUntil && Date.now() < skipUntil) return false
    return true
  })

  const entries = candidates.slice(0, 50)
  if (entries.length === 0) return 0

  let pushedCount = 0
  for (const entry of entries) {
    try {
      let payload = entry.data
      if (payload && typeof payload === 'object') {
        const { cleaned } = sanitiseDates(payload)
        payload = cleaned
      }

      if (entry.operation === 'insert') {
        // MOD-SYNC-010 | Write without the version column for tables whose
        // server copy does not have it yet.
        //
        // Sending `sync_version` to a table without that column is a hard
        // 42703, so the write can never succeed no matter how often it is
        // retried. Dropping the field costs the conflict check on those tables
        // — but it is the difference between "this record reaches the server
        // and we say we lost the check" and "this record never leaves the
        // device". The entry still goes through the park-and-report path the
        // first time, so the missing protection is stated out loud rather than
        // assumed.
        const body = tablesWithoutSyncVersion.has(entry.table_name) ? withoutSyncVersion(payload) : payload
        const { error } = await supabase.from(entry.table_name).upsert(body, { onConflict: 'id' })
        if (error) throw error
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
            .eq('sync_version', base)
            .select('id')

          if (error) throw error

          if (!data || data.length === 0) {
            // Someone else wrote after our base version. Keep our edit, mark
            // the conflict, and let the user reconcile in Settings.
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
          // No base version recorded — either the row could not be read when
          // the edit was made, or (MOD-SYNC-010) the server table has no
          // version column to assert against. Write unguarded, but say so,
          // because this is the one case that can still overwrite someone.
          const { error } = await supabase
            .from(entry.table_name)
            .update({ ...withoutSyncVersion(payload), updated_at: nowISO() })
            .eq('id', entry.record_id)
          if (error) throw error
          if (entry.id) {
            await db.sync_queue.update(entry.id, {
              last_error: tablesWithoutSyncVersion.has(entry.table_name)
                ? 'بدون نسخه‌ی مبنا نوشته شد — جدول «' +
                  entry.table_name +
                  '» روی سرور هنوز ستون sync_version را ندارد (migration 20260930_053). ' +
                  'داده رسید، اما تشخیص تعارض روی این جدول فعال نیست.'
                : 'بدون نسخه‌ی مبنا نوشته شد — تشخیص تعارض ممکن نبود.',
            })
          }
        }
      } else if (entry.operation === 'delete') {
        const { error } = await supabase.from(entry.table_name).delete().eq('id', entry.record_id)
        if (error) throw error
        // DEFECT-04 | Record deletion tombstone so other devices remove their local row on pull.
        try {
          const skipTomb = missingTableUntil.get('tombstones')
          if (!skipTomb || Date.now() >= skipTomb) {
            const { error: tombErr } = await supabase.from('tombstones').upsert(
              {
                id: `${entry.table_name}:${entry.record_id}`,
                clinic_id: CLINIC_ID,
                table_name: entry.table_name,
                record_id: String(entry.record_id),
                deleted_at: nowISO(),
              },
              { onConflict: 'id' }
            )
            if (tombErr && isMissingTableError(tombErr)) {
              missingTableUntil.set('tombstones', Date.now() + MISSING_TABLE_RECHECK_MS)
            }
          }
        } catch {
          // Best-effort if tombstones table is not migrated yet
        }
      }
      if (entry.id) await db.sync_queue.delete(entry.id)
      pushedCount++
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
    }
  }
  return pushedCount
}

let pendingReSyncRequested = false

async function fullSync(): Promise<SyncResult> {
  if (currentStatus === 'syncing') {
    pendingReSyncRequested = true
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

    // Pull each table independently so one failure does not halt remaining tables
    for (const table of TABLE_NAMES) {
      try {
        const count = await pullTable(table)
        result.pulled += count
      } catch (err: any) {
        result.errors.push(`${table}: ${err?.message || err}`)
      }
    }

    // DEFECT-04 | Pull cross-device deletion tombstones
    await pullTombstones().catch(() => 0)

    // DEFECT-05 | Replay any audit log entries written while offline
    try {
      await auditLogModule.syncPendingAuditLogs?.()
    } catch {
      // Non-fatal or unmocked in isolated unit tests
    }

    // Push again after pull in case pull created new conflicts
    result.pushed += await pushQueue()
    lastSyncAt = new Date().toISOString()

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
  } catch (err: any) {
    currentStatus = 'error'
    result.success = false
    result.errors.push(err?.message || String(err))
  } finally {
    await refreshPendingCount()
    if (pendingReSyncRequested) {
      pendingReSyncRequested = false
      setTimeout(() => fullSync().catch(() => {}), 50)
    }
  }

  return result
}

export async function autoRepairPoisonedSyncQueue(): Promise<number> {
  try {
    const all = await db.sync_queue.toArray()
    let repaired = 0
    for (const entry of all) {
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
          await db.sync_queue.delete(entry.id)
          repaired++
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

/**
 * Purges legacy seeded demo rows and default procedure catalog prices from IndexedDB and cloud queue
 * so the clinic database is 100% clean, raw, and production-ready without dummy fixtures.
 */
export async function purgeLegacySeedAndDefaultData(): Promise<number> {
  try {
    let purged = 0
    const legacySeedPatientIds = [
      'c0000001-0000-0000-0000-000000000007',
      'c0000001-0000-0000-0000-000000000008',
      'a1eebc99-9c0b-4ef8-bb6d-6bb9bd380a01',
      'a2eebc99-9c0b-4ef8-bb6d-6bb9bd380a02',
      'a3eebc99-9c0b-4ef8-bb6d-6bb9bd380a03',
      'a4eebc99-9c0b-4ef8-bb6d-6bb9bd380a04',
      'a5eebc99-9c0b-4ef8-bb6d-6bb9bd380a05',
      'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    ]

    for (const patId of legacySeedPatientIds) {
      const exists = await db.patients.get(patId)
      if (exists) {
        await db.patients.delete(patId)
        purged++
        notifyDataChanged('patients', 'delete', patId)
      }
    }

    // Purge seeded procedure catalog so the clinic starts with 0 default procedures / 0 default prices
    const legacySeedProcedureCodes = [
      'D001', 'D002', 'D003', 'D004',
      'P001', 'P002', 'P003',
      'R001', 'R002', 'R003', 'R004', 'R005', 'R006',
      'E001', 'E002', 'E003', 'E004', 'E005', 'E006', 'E007',
      'PR01', 'PR02', 'PR03', 'PR04', 'PR05', 'PR06', 'PR07', 'PR08', 'PR09', 'PR10', 'PR11', 'PR12', 'PR13',
      'C001', 'C002', 'C003', 'C004', 'C005',
      'S001', 'S002', 'S003', 'S004', 'S005', 'S006', 'S007',
      'I001', 'I002', 'I003', 'I004',
      'PE01', 'PE02', 'PE03',
      'K001', 'K002', 'K003', 'K004',
      'O001', 'O002', 'O003', 'O004', 'O005',
      'X001', 'X002', 'X003',
    ]

    const allProcs = await db.procedures.toArray()
    for (const proc of allProcs) {
      if (legacySeedProcedureCodes.includes(proc.code)) {
        await db.procedures.delete(proc.id)
        purged++
        notifyDataChanged('procedures', 'delete', proc.id)
      }
    }

    // Purge legacy seeded staff / cheques / packages / inventory / claims
    const legacyPrefixes = ['e0000001-', 'e0000002-', 'f0000001-', 'f0000002-', 'f0000003-', 'f0000004-', 'f0000005-', 'f0000006-', 'f0000007-', 'f0000008-', 'f0000009-', 'f000000a-']
    const tablesToCheck: TableName[] = [
      'staff',
      'inventory_categories',
      'inventory_items',
      'prescriptions',
      'radiology_images',
      'cheques',
      'waiting_list',
      'expenses',
      'treatment_packages',
      'payment_plans',
      'installments',
      'insurance_claims',
    ]

    for (const tbl of tablesToCheck) {
      const table = (db as any)[tbl]
      if (!table) continue
      const rows = await table.toArray()
      for (const row of rows) {
        if (row.id && legacyPrefixes.some((pfx) => String(row.id).startsWith(pfx))) {
          await table.delete(row.id)
          purged++
          notifyDataChanged(tbl, 'delete', row.id)
        }
      }
    }

    return purged
  } catch (e) {
    console.warn('[sync] purgeLegacySeedAndDefaultData error:', e)
    return 0
  }
}

/**
 * Complete database reset to 100% clean / raw state (0 records) for production release or fresh test.
 */
export async function wipeClinicDatabaseToRaw(): Promise<void> {
  for (const t of TABLE_NAMES) {
    const table = (db as any)[t]
    if (table && typeof table.clear === 'function') {
      await table.clear()
      notifyDataChanged(t, 'delete')
    }
  }
  await db.sync_queue.clear()
  await db.sync_meta.clear()
  await db.audit_log.clear()
  await db.backup_snapshots.clear()
  await refreshPendingCount()
}

export async function initialSync(): Promise<SyncResult> {
  await autoRepairPoisonedSyncQueue()
  await purgeLegacySeedAndDefaultData()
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

export async function syncNow(): Promise<SyncResult> {
  return await fullSync()
}

export function enqueueSync(delay = 150): void {
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => fullSync(), delay)
}

export async function queueOperation(
  tableName: TableName,
  operation: 'insert' | 'update' | 'delete',
  recordId: string,
  data?: any
): Promise<void> {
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
        baseSyncVersion = Number(existing.sync_version) || 1
      }
    } catch {
      // A row we cannot read cannot give us a base version. Leave it null and
      // let the push fall back to an unguarded write — but record that we did,
      // so the conflict check knows it had nothing to compare against.
      baseSyncVersion = null
    }
  }

  const entry: SyncQueueEntry = {
    table_name: tableName,
    operation,
    record_id: recordId,
    data: data || {},
    created_at: Date.now(),
    retry_count: 0,
    ...(baseSyncVersion !== null ? { base_sync_version: baseSyncVersion } : {}),
  }
  await db.sync_queue.add(entry)
  await refreshPendingCount()
  auditLogModule.logAudit?.(tableName, operation, recordId)

  // Broadcast change immediately across all connected devices (<50ms) and local tabs.
  // Run outside any active withAtomicSync transaction so useDataRefresh listeners
  // that read other Dexie tables do not fail with NotFoundError.
  Dexie.ignoreTransaction(() => {
    notifyDataChanged(tableName, operation, recordId, data)
  })

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    enqueueSync(150)
  }
}

/**
 * DEFECT-06 | Atomically writes a record to its local Dexie table AND appends
 * its sync_queue entry inside a single IndexedDB `rw` transaction so a tab close
 * or crash mid-write can never leave local data diverged from the sync queue.
 */
export async function atomicPutAndQueue<T>(
  tableName: TableName,
  record: T,
  operation: 'insert' | 'update',
  recordId: string,
  queuePayload?: any
): Promise<void> {
  const table = (db as any)[tableName]
  const payload = queuePayload !== undefined ? queuePayload : record
  const runWrite = async () => {
    let baseSyncVersion: number | null = null
    if (operation === 'update') {
      try {
        const existing = await table?.get?.(recordId)
        if (existing?.sync_version != null) {
          baseSyncVersion = Number(existing.sync_version) || 1
        }
      } catch {
        baseSyncVersion = null
      }
    }
    await table.put(record)
    const entry: SyncQueueEntry = {
      table_name: tableName,
      operation,
      record_id: recordId,
      data: payload || {},
      created_at: Date.now(),
      retry_count: 0,
      ...(baseSyncVersion !== null ? { base_sync_version: baseSyncVersion } : {}),
    }
    await db.sync_queue.add(entry)
  }

  if (typeof (db as any).transaction === 'function' && table && db.sync_queue) {
    await db.transaction('rw', [table, db.sync_queue], runWrite)
  } else {
    await runWrite()
  }

  await refreshPendingCount()
  auditLogModule.logAudit?.(tableName, operation, recordId)
  notifyDataChanged(tableName, operation, recordId, payload)
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    enqueueSync(150)
  }
}

/**
 * DEFECT-06 | Atomically deletes a record from its local Dexie table AND appends
 * its delete operation to `db.sync_queue` inside a single IndexedDB `rw` transaction.
 */
export async function atomicDeleteAndQueue(tableName: TableName, recordId: string): Promise<void> {
  const table = (db as any)[tableName]
  const runDelete = async () => {
    await table.delete(recordId)
    const entry: SyncQueueEntry = {
      table_name: tableName,
      operation: 'delete',
      record_id: recordId,
      data: {},
      created_at: Date.now(),
      retry_count: 0,
    }
    await db.sync_queue.add(entry)
  }

  if (typeof (db as any).transaction === 'function' && table && db.sync_queue) {
    await db.transaction('rw', [table, db.sync_queue], runDelete)
  } else {
    await runDelete()
  }

  await refreshPendingCount()
  auditLogModule.logAudit?.(tableName, 'delete', recordId)
  notifyDataChanged(tableName, 'delete', recordId)
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    enqueueSync(150)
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

  const interval = setInterval(() => {
    // Prevent mobile battery drain & overheating: pause periodic polling when app is in the background.
    // When foregrounded, visibilitychange/focus instantly triggers fullSync().
    if (typeof document !== 'undefined' && document.hidden) return
    if (typeof navigator !== 'undefined' && navigator.onLine) {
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
  return all.filter((e) => e.failed).sort((a, b) => b.created_at - a.created_at)
}

/** Resets the entry, sanitizes dates, and immediately pushes to cloud. */
export async function retryFailedEntry(id: number): Promise<SyncResult> {
  const entry = await db.sync_queue.get(id)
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
  if (!entry)
    return { clearedFields: [], syncResult: { success: false, pushed: 0, pulled: 0, errors: ['مورد یافت نشد'] } }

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
  await db.sync_queue.delete(id)
  await refreshPendingCount()
}
