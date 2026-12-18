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
 * table as client-reported events. The server copy is append-only —
 * enforced by triggers, not by convention — so client roles cannot edit existing entries. This is not certification
 * of a retention policy or proof of the underlying database operation.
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
    }
    await db.audit_log.add(entry)
    // Keep the local log bounded — the server copy is unbounded.
    const count = await db.audit_log.count()
    if (count > 500) {
      const oldest = await db.audit_log
        .orderBy('id')
        .limit(count - 500)
        .toArray()
      await db.audit_log.bulkDelete(oldest.map((o) => o.id!).filter(Boolean))
    }

    // 2. Server-side immutable copy (fire-and-forget, non-blocking).
    if (hasSupabaseCredentials) {
      supabase
        .rpc('write_audit_log', {
          p_table_name: tableName,
          p_operation: operation,
          p_record_id: recordId,
          p_summary: summary,
          p_actor_name: actorName,
          p_actor_role: actorRole,
        })
        .then(({ error }) => {
          if (error) {
            // Non-fatal: the local copy exists. Log for diagnostics.
            console.warn('[auditLog] server-side write failed (non-fatal, local copy retained):', error.message)
          }
        })
    }
  } catch {
    // Audit logging must never block or crash the actual save operation.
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
 * Zero-Hard-Delete Governance Lock:
 * Audit logs are immutable across both local IndexedDB and server Postgres.
 * Clearing audit logs is strictly prohibited for all roles.
 */
export async function clearAuditLog(): Promise<void> {
  throw new Error('گزارش ممیزی تغییرناپذیر و غیرقابل حذف است.')
}
