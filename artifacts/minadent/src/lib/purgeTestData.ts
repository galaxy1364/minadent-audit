import { db } from './db'
import { supabase, CLINIC_ID, hasSupabaseCredentials } from './supabase'

/**
 * Tables that contain transactional, patient, clinical and financial test data.
 * Ordered top-down: dependent child tables are purged BEFORE their parents
 * so that foreign key constraints on the database are never violated.
 */
export const PURGE_TRANSACTIONAL_TABLES = [
  // 1. Financial details & items
  'payments',
  'installments',
  'cheques',
  'payment_plans',
  'cash_register_sessions',
  'expenses',
  'personal_finance_items',

  // 2. Clinical details & charts
  'tooth_records',
  'perio_exams',
  'ortho_exams',
  'treatment_phases',
  'treatments',
  'encounters',

  // 3. Implants
  'implant_cost_items',
  'implant_components',
  'implant_cases',

  // 4. Lab orders & test laboratories & prescriptions & images
  'lab_orders',
  'laboratories',
  'prescriptions',
  'radiology_images',

  // 5. Patient linkages & policies & reminders
  'online_booking_requests',
  'manual_reminders',
  'waiting_list',
  'appointments',
  'insurance_claims',
  'consent_forms',
  'patient_policies',
  'patient_timeline',

  // 6. Core patient entity (parent of all clinical records)
  'patients',
] as const

/**
 * Master data tables that are NEVER purged during zero-state sanitization.
 * These contain clinic configuration, dental procedure definitions, permissions,
 * and system settings needed for real operations.
 */
export const PRESERVED_MASTER_TABLES = [
  'procedures',           // Standard CDT/ADA dental codes & prices
  'role_permissions',     // RBAC permission matrix
  'custom_roles',         // Defined user roles
  'units',                // Clinic dental chairs/units
  'sms_templates',        // Standard SMS message templates
  'insurance_companies',  // List of recognized insurance companies
  'inventory_categories', // Base categories for supplies
  'inventory_items',      // Inventory catalog items
  'treatment_packages',   // Pre-packaged treatment offerings
  'doctors',              // Doctor identities & credentials
  'doctor_schedules',     // Doctor work schedules
  'staff',                // Clinic personnel records
] as const

export interface PurgeResult {
  success: boolean
  purgedLocalTables: number
  purgedRemoteTables: number
  countsBefore: Record<string, number>
  remoteErrors: string[]
  error?: string
}

export const REQUIRED_CONFIRM_PHRASE = 'تایید پاکسازی'
export const REQUIRED_CONFIRM_PHRASE_EN = 'PURGE-CONFIRM'

/**
 * Purges all transactional test data from both local IndexedDB and remote Supabase,
 * while preserving master data (procedures, units, roles, templates, staff).
 *
 * Requirements:
 * - Requires explicit confirmation phrase to prevent accidental execution.
 * - Cleans dependent child tables before parent tables.
 * - Clears local audit_log, backup_snapshots, sync_queue, sync_meta.
 * - Resets demo flags in sessionStorage and localStorage.
 */
export async function purgeAllTestData(options: {
  confirmPhrase: string
  purgeRemote?: boolean
}): Promise<PurgeResult> {
  const { confirmPhrase, purgeRemote = true } = options

  if (
    confirmPhrase !== REQUIRED_CONFIRM_PHRASE &&
    confirmPhrase !== REQUIRED_CONFIRM_PHRASE_EN
  ) {
    throw new Error(
      `عبارت تایید نادرست است. برای ادامه باید دقیقا «${REQUIRED_CONFIRM_PHRASE}» یا «${REQUIRED_CONFIRM_PHRASE_EN}» را وارد کنید.`,
    )
  }

  const countsBefore: Record<string, number> = {}
  const remoteErrors: string[] = []
  let purgedLocalCount = 0
  let purgedRemoteCount = 0

  // 1. Measure row counts before purge
  for (const table of PURGE_TRANSACTIONAL_TABLES) {
    try {
      const tableRef = (db as any)[table]
      if (tableRef && typeof tableRef.count === 'function') {
        countsBefore[table] = await tableRef.count()
      } else {
        countsBefore[table] = 0
      }
    } catch {
      countsBefore[table] = 0
    }
  }

  // 2. Purge local IndexedDB tables inside a safe transaction
  try {
    const presentTables = PURGE_TRANSACTIONAL_TABLES.filter(
      (t) => (db as any)[t] != null,
    )

    await db.transaction(
      'rw',
      presentTables.map((t) => (db as any)[t]),
      async () => {
        for (const table of presentTables) {
          await (db as any)[table].clear()
          purgedLocalCount++
        }
      },
    )

    // Clear auxiliary local-only tables
    if (db.audit_log) await db.audit_log.clear()
    if (db.backup_snapshots) await db.backup_snapshots.clear()
    if (db.sync_queue) await db.sync_queue.clear()
    if (db.sync_meta) await db.sync_meta.clear()
  } catch (err: any) {
    return {
      success: false,
      purgedLocalTables: purgedLocalCount,
      purgedRemoteTables: purgedRemoteCount,
      countsBefore,
      remoteErrors,
      error: `خطا در پاک‌سازی دیتابیس محلی: ${err?.message || String(err)}`,
    }
  }

  // 3. Purge remote Supabase tables if online, configured, and requested
  if (purgeRemote && hasSupabaseCredentials) {
    for (const table of PURGE_TRANSACTIONAL_TABLES) {
      try {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq('clinic_id', CLINIC_ID)

        if (error) {
          // If table does not exist or has RLS policy that prevents delete, record error
          remoteErrors.push(`${table}: ${error.message}`)
        } else {
          purgedRemoteCount++
        }
      } catch (err: any) {
        remoteErrors.push(`${table}: ${err?.message || String(err)}`)
      }
    }
  }

  // 4. Clear temporary demo/test session markers
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('minadent-demo-mode')
      window.sessionStorage.removeItem('minadent_demo_active')
      window.localStorage.removeItem('minadent_demo_banner_dismissed')
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }

  return {
    success: remoteErrors.length === 0,
    purgedLocalTables: purgedLocalCount,
    purgedRemoteTables: purgedRemoteCount,
    countsBefore,
    remoteErrors,
  }
}
