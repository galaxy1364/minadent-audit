import { db, AuditLogEntry } from './db'
import { supabase, hasSupabaseCredentials } from './supabase'

/**
 * Tracks the signed-in user's name/role so non-React modules (like
 * sync.ts) can attribute an audit-log entry without needing React
 * context. AuthProvider updates this whenever the session/profile
 * changes; it stays null while login is disabled (REQUIRE_LOGIN=false),
 * in which case entries are attributed to 'کاربر سیستم'.
 */
export const currentActor: { name: string | null; role: string | null } = { name: null, role: null }

const TABLE_LABELS: Record<string, string> = {
  patients: 'بیمار',
  doctors: 'پزشک',
  units: 'یونیت',
  appointments: 'نوبت',
  encounters: 'ویزیت',
  treatments: 'درمان',
  payments: 'پرداخت',
  procedures: 'رویه درمانی',
  laboratories: 'لابراتوار',
  lab_orders: 'سفارش لابراتوار',
  insurance_companies: 'شرکت بیمه',
  insurance_claims: 'ادعای بیمه',
  prescriptions: 'نسخه',
  radiology_images: 'تصویر رادیولوژی',
  treatment_phases: 'فاز درمان',
  waiting_list: 'لیست انتظار',
  staff: 'پرسنل',
  expenses: 'هزینه',
  treatment_packages: 'پکیج درمان',
  consent_forms: 'فرم رضایت',
  tooth_records: 'رکورد دندان',
  inventory_items: 'قلم انبار',
  inventory_categories: 'دسته‌بندی انبار',
  payment_plans: 'طرح قسطی',
  installments: 'قسط',
  cheques: 'چک',
  doctor_schedules: 'برنامه پزشک',
  implant_cases: 'مورد ایمپلنت',
  implant_components: 'کامپوننت ایمپلنت',
  sms_templates: 'قالب پیامک',
}

const OPERATION_LABELS: Record<'insert' | 'update' | 'delete', string> = {
  insert: 'ثبت',
  update: 'ویرایش',
  delete: 'حذف',
}

/**
 * Writes an audit entry to BOTH the local Dexie store (immediate, for the
 * in-app audit trail) and the server-side immutable `server_audit_log`
 * table (for legal/HIPAA retention). The server copy is append-only —
 * enforced by triggers, not by convention — so it cannot be tampered with.
 *
 * The server write is fire-and-forget: if it fails (offline, table not
 * yet migrated), the local copy still exists and the entry is not lost.
 */
export async function logAudit(
  tableName: string,
  operation: 'insert' | 'update' | 'delete',
  recordId: string
): Promise<void> {
  try {
    const tableLabel = TABLE_LABELS[tableName] || tableName
    const summary = `${OPERATION_LABELS[operation]} ${tableLabel}`
    const actorName = currentActor.name || 'کاربر سیستم'
    const actorRole = currentActor.role
    const createdAt = new Date().toISOString()

    // 1. Local Dexie entry (immediate, always works offline).
    const entry: AuditLogEntry = {
      table_name: tableName,
      operation,
      record_id: recordId,
      summary,
      actor_name: actorName,
      actor_role: actorRole,
      created_at: createdAt,
      synced: false,
    }
    const entryId = await db.audit_log.add(entry)
    // Keep the local log bounded — the server copy is unbounded.
    // Never prune unsynced offline entries before they have been pushed to the server.
    const count = await db.audit_log.count()
    if (count > 500) {
      const oldest = await db.audit_log
        .orderBy('id')
        .limit(count - 500)
        .toArray()
      const pruneIds = oldest.filter((o) => o.synced !== false && o.id != null).map((o) => o.id!)
      if (pruneIds.length > 0) {
        await db.audit_log.bulkDelete(pruneIds)
      }
    }

    // 2. Server-side immutable copy (fire-and-forget, non-blocking).
    if (hasSupabaseCredentials && (typeof navigator === 'undefined' || navigator.onLine)) {
      supabase
        .rpc('write_audit_log', {
          p_table_name: tableName,
          p_operation: operation,
          p_record_id: recordId,
          p_summary: summary,
          p_actor_name: actorName,
          p_actor_role: actorRole,
        })
        .then(
          async ({ error }) => {
            if (error) {
              // Non-fatal: the local copy exists with synced=false and will be replayed on next sync.
              console.warn(
                '[auditLog] server-side write failed (non-fatal, local copy retained for sync):',
                error.message
              )
            } else if (entryId != null) {
              await db.audit_log.update(entryId, { synced: true }).catch(() => {})
            }
          },
          () => {}
        )
    }
  } catch {
    // Audit logging must never block or crash the actual save operation.
  }
}

/**
 * Replays any audit log entries recorded while offline (`synced !== true`)
 * to the immutable server-side `server_audit_log` via `write_audit_log` RPC (DEFECT-05).
 */
export async function syncPendingAuditLogs(): Promise<number> {
  if (!hasSupabaseCredentials) return 0
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0
  try {
    const all = await db.audit_log.toArray()
    const unsynced = all.filter((e) => !e.synced)
    if (unsynced.length === 0) return 0
    let syncedCount = 0
    for (const entry of unsynced) {
      const { error } = await supabase.rpc('write_audit_log', {
        p_table_name: entry.table_name,
        p_operation: entry.operation,
        p_record_id: entry.record_id,
        p_summary: entry.summary,
        p_actor_name: entry.actor_name,
        p_actor_role: entry.actor_role,
        ...(entry.ip_address ? { p_ip_address: entry.ip_address } : {}),
        ...(entry.user_agent ? { p_user_agent: entry.user_agent } : {}),
      })
      if (!error) {
        if (entry.id != null) {
          await db.audit_log.update(entry.id, { synced: true })
        }
        syncedCount++
      }
    }
    return syncedCount
  } catch {
    return 0
  }
}

export async function fetchAuditLog(limit = 100): Promise<AuditLogEntry[]> {
  return db.audit_log.orderBy('id').reverse().limit(limit).toArray()
}

/**
 * Fetches audit entries from the server-side immutable table. Falls back
 * to the local Dexie store if the server table is unavailable.
 */
export async function fetchServerAuditLog(limit = 100): Promise<AuditLogEntry[]> {
  if (!hasSupabaseCredentials) return fetchAuditLog(limit)
  try {
    const { data, error } = await supabase
      .from('server_audit_log')
      .select('table_name, operation, record_id, summary, actor_name, actor_role, created_at, ip_address, user_agent')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    if (!data || data.length === 0) return fetchAuditLog(limit)
    return data.map((row: Record<string, unknown>) => ({
      table_name: row.table_name as string,
      operation: row.operation as 'insert' | 'update' | 'delete',
      record_id: row.record_id as string,
      summary: row.summary as string,
      actor_name: row.actor_name as string,
      actor_role: row.actor_role as string | null,
      created_at: row.created_at as string,
      ip_address: row.ip_address as string | undefined,
      user_agent: row.user_agent as string | undefined,
    }))
  } catch {
    return fetchAuditLog(limit)
  }
}

/**
 * Clears the LOCAL audit log only. The server-side copy is immutable
 * and cannot be cleared — by design, via database triggers.
 */
export async function clearAuditLog(): Promise<void> {
  await db.audit_log.clear()
}
