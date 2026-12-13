import { db, TABLE_NAMES, BackupSnapshot } from './db'
import { CLINIC_ID, getActivePrincipal } from './supabase'
import { withSyncPaused } from './sync'
import { clinicLocalDate } from './clinicDate'

/**
 * Automatic daily backup — runs once per day when the app is opened
 * (there's no server-side cron job available for this project, so this
 * is the honest client-side equivalent: a real clinic app gets opened
 * every working day, and that's when the snapshot is taken).
 *
 * Each snapshot is a full local copy of every table, stored in IndexedDB
 * itself (not downloaded as a file) so it can be restored from within
 * Settings without the user needing to manage backup files. The last 7
 * daily snapshots are kept; older ones are pruned automatically.
 */

const LAST_RUN_KEY = 'minadent-last-auto-backup'
const KEEP_DAYS = 7

export function requireBackupOwner(): string {
  const principal = getActivePrincipal()
  if (!principal || principal.role !== 'owner' || !CLINIC_ID || principal.clinic_id !== CLINIC_ID) {
    throw new Error('دسترسی پشتیبان‌گیری فقط برای مالک واردشده کلینیک فعال مجاز است')
  }
  return CLINIC_ID
}

function todayStr(): string {
  return clinicLocalDate()
}

export async function runAutoBackupIfNeeded(): Promise<void> {
  try {
    if (getActivePrincipal()?.role !== 'owner') return
    const clinicId = requireBackupOwner()
    const today = todayStr()
    const lastRunKey = `${LAST_RUN_KEY}:${clinicId}`
    if (localStorage.getItem(lastRunKey) === today) return // already ran today

    const data: Record<string, any[]> = {}
    let recordCount = 0
    await db.transaction(
      'r',
      TABLE_NAMES.map((name) => db.table(name)),
      async () => {
        for (const t of TABLE_NAMES) {
          const rows = await db.table(t).where('clinic_id').equals(clinicId).toArray()
          data[t] = rows
          recordCount += rows.length
        }
      }
    )

    const snapshot: BackupSnapshot = {
      clinic_id: clinicId,
      date: today,
      created_at: new Date().toISOString(),
      record_count: recordCount,
      data: JSON.stringify(data),
    }

    // Replace today's snapshot if one somehow already exists (shouldn't,
    // given the localStorage guard above, but keeps this idempotent).
    const existing = await db.backup_snapshots
      .where('date')
      .equals(today)
      .filter((row) => row.clinic_id === clinicId)
      .first()
    if (existing?.id) await db.backup_snapshots.delete(existing.id)
    await db.backup_snapshots.add(snapshot)

    // Prune snapshots older than KEEP_DAYS.
    const all = await db.backup_snapshots
      .orderBy('date')
      .filter((row) => row.clinic_id === clinicId)
      .toArray()
    if (all.length > KEEP_DAYS) {
      const toDelete = all.slice(0, all.length - KEEP_DAYS)
      await db.backup_snapshots.bulkDelete(toDelete.map((s) => s.id!).filter(Boolean))
    }

    localStorage.setItem(lastRunKey, today)
  } catch (error) {
    // A failed backup attempt should never crash the app; it'll simply
    // retry the next time the app loads (the localStorage key wasn't set).
    console.warn('[backup] daily snapshot failed; no successful-backup marker was written', error)
  }
}

export async function listBackupSnapshots(): Promise<BackupSnapshot[]> {
  try {
    requireBackupOwner()
  } catch {
    return []
  }
  return db.backup_snapshots
    .orderBy('date')
    .reverse()
    .filter((snapshot) => {
      if (snapshot.clinic_id) return snapshot.clinic_id === CLINIC_ID
      // Older snapshots predate tenant metadata. Show them only when every
      // actual row proves that the snapshot belongs to this clinic.
      try {
        const data = JSON.parse(snapshot.data)
        const rows = Object.values(data).flat()
        return (
          rows.length > 0 &&
          rows.every((row) => row && typeof row === 'object' && 'clinic_id' in row && row.clinic_id === CLINIC_ID)
        )
      } catch {
        return false
      }
    })
    .toArray()
}

/** Recover this clinic's local rows atomically; cloud reconciliation requires review. */
export async function restoreFromSnapshot(snapshot: BackupSnapshot): Promise<void> {
  const clinicId = requireBackupOwner()
  if (snapshot.clinic_id && snapshot.clinic_id !== clinicId) throw new Error('نسخه پشتیبان متعلق به کلینیک فعال نیست')
  const data: unknown = JSON.parse(snapshot.data)
  if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error('ساختار نسخه پشتیبان نامعتبر است')
  const entries = Object.entries(data)
  if (entries.length === 0) throw new Error('نسخه پشتیبان خالی است')
  for (const [name, rows] of entries) {
    if (!(TABLE_NAMES as readonly string[]).includes(name) || !Array.isArray(rows)) {
      throw new Error(`جدول نامعتبر در نسخه پشتیبان: ${name}`)
    }
    const ids = new Set<string>()
    for (const row of rows) {
      if (
        !row ||
        typeof row !== 'object' ||
        Array.isArray(row) ||
        typeof row.id !== 'string' ||
        !row.id ||
        ids.has(row.id)
      ) {
        throw new Error(`رکورد نامعتبر در نسخه پشتیبان: ${name}`)
      }
      if (row.clinic_id !== clinicId) throw new Error('نسخه پشتیبان متعلق به کلینیک فعال نیست')
      ids.add(row.id)
    }
  }

  await withSyncPaused(async () => {
    if (requireBackupOwner() !== clinicId) throw new Error('کلینیک فعال تغییر کرده است؛ بازیابی را دوباره آغاز کنید')
    const tables = entries.map(([name]) => db.table(name))
    await db.transaction('rw', [...tables, db.sync_queue, db.sync_meta], async () => {
      // Include failed entries: they still contain the user's unsent work.
      if (await db.sync_queue.count()) throw new Error('ابتدا نوشته‌های همگام‌نشده را بررسی کنید؛ بازیابی انجام نشد')
      const now = Date.now()
      for (const [name, rows] of entries as [string, Record<string, any>[]][]) {
        const table = db.table(name)
        await table.where('clinic_id').equals(clinicId).delete()
        if (rows.length > 0) await table.bulkPut(rows)
        for (const row of rows) {
          await db.sync_queue.add({
            table_name: name,
            clinic_id: clinicId,
            operation: 'update',
            record_id: row.id,
            data: row,
            base_sync_version: Number(row.sync_version) || 0,
            created_at: now,
            retry_count: 0,
            failed: true,
            last_error:
              'بازیابی نسخه پشتیبان: داده روی این دستگاه بازیابی شد؛ پیش از ارسال به سرور در بخش همگام‌سازی بررسی کنید.',
          })
        }
      }
      const metadata = await db.sync_meta.toArray()
      const keys = metadata
        .filter(
          (meta) =>
            meta.table_name.startsWith(`${clinicId}:`) || (TABLE_NAMES as readonly string[]).includes(meta.table_name)
        )
        .map((meta) => meta.table_name)
      await db.sync_meta.bulkDelete(keys)
    })
  })
}
