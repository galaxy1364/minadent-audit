// src/lib/auditLogger.ts — Clinical Audit Trail Engine for HIPAA & Legal Safety
import { db, AuditLogEntry } from './db'
import { currentActor } from './auditLog'
import { hasSupabaseCredentials, supabase } from './supabase'
export type { AuditLogEntry }

export interface RecordAuditParams {
  table_name: string
  operation: 'insert' | 'update' | 'delete'
  record_id: string
  summary: string
  actor_name?: string
  actor_role?: string | null
  ip_address?: string
  user_agent?: string
}

// Get client information (IP and User Agent)
export function getClientInfo(): { ip: string; userAgent: string } {
  if (typeof window !== 'undefined') {
    // Try to get IP from various sources — these properties may be injected
    // by an external script, so declare them on a typed extension.
    const w = window as Window & { ipAddress?: string; publicIp?: string }
    const ip = w.ipAddress || w.publicIp || localStorage.getItem('client_ip') || 'unknown'

    return {
      ip,
      userAgent: navigator.userAgent || 'unknown',
    }
  }
  return { ip: 'unknown', userAgent: 'unknown' }
}

export const OPERATION_LABELS: Record<string, { label: string; color: string }> = {
  insert: { label: 'ایجاد', color: 'success' },
  update: { label: 'ویرایش', color: 'primary' },
  delete: { label: 'حذف/لغو', color: 'error' },
}

export const TABLE_PERSIAN_LABELS: Record<string, string> = {
  patients: 'پرونده بیمار',
  appointments: 'نوبت‌دهی',
  treatments: 'طرح درمان',
  payments: 'امور مالی و دریافت',
  prescriptions: 'نسخه‌نویسی',
  radiology_images: 'رادیولوژی',
  lab_orders: 'لابراتوار',
  inventory_items: 'انبارداری',
  staff: 'پرسنل',
  implant_cases: 'ایمپلنت',
}

export function formatAuditActionTitle(operation: string, table_name: string): string {
  const op = OPERATION_LABELS[operation]?.label || operation
  const tbl = TABLE_PERSIAN_LABELS[table_name] || table_name
  return `${op} در ${tbl}`
}

export function buildAuditLogObject(params: RecordAuditParams): AuditLogEntry {
  const clientInfo = getClientInfo()

  return {
    table_name: params.table_name,
    operation: params.operation,
    record_id: params.record_id,
    summary: params.summary,
    actor_name: params.actor_name || currentActor.name || 'کاربر سیستم',
    actor_role: params.actor_role ?? currentActor.role ?? 'پرسنل',
    created_at: new Date().toISOString(),
    ip_address: params.ip_address ?? (clientInfo.ip !== 'unknown' ? clientInfo.ip : undefined),
    user_agent: params.user_agent ?? (clientInfo.userAgent !== 'unknown' ? clientInfo.userAgent : undefined),
    synced: false,
  }
}

/**
 * Persists an audit log entry to BOTH the local Dexie store (immediate,
 * for the in-app audit trail) and the server-side immutable
 * `server_audit_log` table (for legal/HIPAA retention). The server copy is
 * append-only — enforced by triggers, not by convention.
 *
 * The server write is fire-and-forget: if it fails (offline, table not yet
 * migrated), the local copy still exists and the entry is not lost.
 */
export async function recordAuditLog(entry: RecordAuditParams): Promise<void> {
  try {
    const log = buildAuditLogObject(entry)
    const entryId = await db.audit_log.add(log)

    // Server-side immutable copy (fire-and-forget, non-blocking).
    if (hasSupabaseCredentials && (typeof navigator === 'undefined' || navigator.onLine)) {
      supabase
        .rpc('write_audit_log', {
          p_table_name: log.table_name,
          p_operation: log.operation,
          p_record_id: log.record_id,
          p_summary: log.summary,
          p_actor_name: log.actor_name,
          p_actor_role: log.actor_role,
          p_ip_address: log.ip_address,
          p_user_agent: log.user_agent,
        })
        .then(
          async ({ error }) => {
            if (error) {
              console.warn('[auditLogger] server-side write failed (non-fatal, local copy retained):', error.message)
            } else if (entryId != null) {
              await db.audit_log.update(entryId, { synced: true }).catch(() => {})
            }
          },
          () => {}
        )
    }
  } catch (err) {
    console.warn('Failed to write audit log:', err)
  }
}

/**
 * Fetches recent audit trail entries sorted from newest to oldest.
 */
export async function fetchAuditLogs(limit = 150): Promise<AuditLogEntry[]> {
  try {
    const logs = await db.audit_log.orderBy('id').reverse().limit(limit).toArray()
    return logs
  } catch (err) {
    console.warn('Failed to fetch audit logs:', err)
    return []
  }
}

/**
 * Prunes historical audit logs while keeping the most recent entries.
 */
export async function clearOldAuditLogs(keepCount = 500): Promise<number> {
  try {
    const total = await db.audit_log.count()
    if (total <= keepCount) return 0
    const toDelete = total - keepCount
    const oldest = await db.audit_log.orderBy('id').limit(toDelete).toArray()
    const oldKeys = oldest.filter((o) => o.synced !== false && o.id != null).map((o) => o.id!)
    if (oldKeys.length > 0) {
      await db.audit_log.bulkDelete(oldKeys)
    }
    return oldKeys.length
  } catch {
    return 0
  }
}

// ============================================================================
// Cloud Sync Functions — push local entries to the server-side immutable log
// ============================================================================

/**
 * Pushes local audit logs that have not yet been synced to the server-side
 * immutable `server_audit_log` table.
 *
 * Each local entry is sent via the `write_audit_log` RPC, which is a
 * SECURITY DEFINER function that resolves clinic_id and actor_id from the
 * server session — the client cannot forge them.
 *
 * This is a catch-up for entries written while offline: the fire-and-forget
 * call in logAudit() handles the online path, and this sweeps the rest.
 */
export async function syncAuditLogsToCloud(): Promise<{ synced: number; failed: number }> {
  if (!hasSupabaseCredentials) return { synced: 0, failed: 0 }
  try {
    const logs = await db.audit_log.toArray()
    const unsynced = logs.filter((l) => !l.synced)
    let synced = 0
    let failed = 0

    for (const log of unsynced) {
      const { error } = await supabase.rpc('write_audit_log', {
        p_table_name: log.table_name,
        p_operation: log.operation,
        p_record_id: log.record_id,
        p_summary: log.summary,
        p_actor_name: log.actor_name,
        p_actor_role: log.actor_role,
        ...(log.ip_address ? { p_ip_address: log.ip_address } : {}),
        ...(log.user_agent ? { p_user_agent: log.user_agent } : {}),
      })
      if (error) {
        failed++
      } else {
        if (log.id != null) {
          await db.audit_log.update(log.id, { synced: true })
        }
        synced++
      }
    }

    return { synced, failed }
  } catch (err) {
    console.warn('Failed to sync audit logs to cloud:', err)
    return { synced: 0, failed: 0 }
  }
}

/**
 * Exports audit logs as JSON for manual backup
 */
export async function exportAuditLogsAsJson(): Promise<string> {
  try {
    const logs = await db.audit_log.toArray()
    return JSON.stringify(logs, null, 2)
  } catch (err) {
    console.warn('Failed to export audit logs:', err)
    return '[]'
  }
}
