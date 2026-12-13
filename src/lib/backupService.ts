import { db, TABLE_NAMES } from './db'
import { toJalaliStringPretty } from './persianDate'
import { clinicLocalDate } from './clinicDate'
import { listBackupSnapshots, restoreFromSnapshot, requireBackupOwner } from './autoBackup'
import { getLastSuccessfulSync } from './sync'
import { encryptClinicBackup, decryptClinicBackup, type EncryptedBackupContainer } from './encryptedBackup'

export interface TripleBackupStatus {
  lastLocalBackup: string | null
  lastCloudSync: string | null
  lastGoogleDriveExport: string | null
  totalRecords: number
  tableCount: number
}

export interface ClinicBackupPayload {
  version: number
  app: string
  clinicId: string
  exportedAt: string
  jalaliDate: string
  totalRecords: number
  tables: Record<string, unknown[]>
  checksum?: string
}

const GDRIVE_EXPORT_KEY = 'minadent-last-gdrive-export'

/**
 * Computes a deterministic SHA-256 checksum (`sha256:<hex>`) over the backup tables map
 * so corrupted or tampered backup files are rejected prior to database restore.
 */
export async function computeBackupChecksum(tables: Record<string, unknown[]>): Promise<string> {
  const orderedKeys = Object.keys(tables).sort()
  const canonical: Record<string, unknown[]> = {}
  for (const k of orderedKeys) {
    canonical[k] = tables[k]
  }
  const serialized = JSON.stringify(canonical)
  const bytes = new TextEncoder().encode(serialized)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `sha256:${hex}`
}

/**
 * Generate full clinic JSON payload for local, Google Drive, or cold storage backup.
 */
export async function generateClinicBackupPayload(): Promise<ClinicBackupPayload> {
  const clinicId = requireBackupOwner()
  const tables: Record<string, unknown[]> = {}
  let totalRecords = 0

  await db.transaction(
    'r',
    TABLE_NAMES.map((name) => db.table(name)),
    async () => {
      for (const t of TABLE_NAMES) {
        const rows = await db.table(t).where('clinic_id').equals(clinicId).toArray()
        tables[t] = rows
        totalRecords += rows.length
      }
    }
  )
  if (requireBackupOwner() !== clinicId) throw new Error('کلینیک فعال هنگام تهیه پشتیبان تغییر کرد')

  const checksum = await computeBackupChecksum(tables)
  const now = new Date()
  const payload: ClinicBackupPayload = {
    version: 2,
    app: 'Minadent Dental Clinic OS',
    clinicId,
    exportedAt: now.toISOString(),
    jalaliDate: toJalaliStringPretty(now.toISOString()),
    totalRecords,
    tables,
    checksum,
  }

  return payload
}

/**
 * Download or trigger Google Drive compatible JSON backup file.
 */
export async function exportToGoogleDriveFile(): Promise<{ filename: string; sizeBytes: number }> {
  const payload = await generateClinicBackupPayload()
  const jsonStr = JSON.stringify(payload, null, 2)
  const blob = new Blob([jsonStr], { type: 'application/json' })
  const dateStr = clinicLocalDate()
  const filename = `minadent-backup-gdrive-${dateStr}.json`

  // Browser download
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)

  localStorage.setItem(`${GDRIVE_EXPORT_KEY}:${payload.clinicId}`, new Date().toISOString())

  return {
    filename,
    sizeBytes: blob.size,
  }
}

/**
 * Returns summary stats for the 3-tier backup system.
 */
export async function getTripleBackupStatus(): Promise<TripleBackupStatus> {
  const clinicId = requireBackupOwner()
  let totalRecords = 0
  for (const t of TABLE_NAMES) {
    try {
      totalRecords += await db.table(t).where('clinic_id').equals(clinicId).count()
    } catch {
      // ignore table count error
    }
  }

  const snapshots = await listBackupSnapshots()
  const lastLocalBackup = snapshots.length > 0 ? snapshots[0].created_at : null
  const lastGoogleDriveExport = localStorage.getItem(`${GDRIVE_EXPORT_KEY}:${clinicId}`)

  return {
    lastLocalBackup,
    lastCloudSync: getLastSuccessfulSync(),
    lastGoogleDriveExport,
    totalRecords,
    tableCount: TABLE_NAMES.length,
  }
}

/** All file formats use the same validated, paused, atomic recovery path. */
export async function restoreClinicBackupPayload(payload: unknown): Promise<void> {
  const clinicId = requireBackupOwner()
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new Error('ساختار فایل پشتیبان نامعتبر است')
  const file = payload as Record<string, unknown>
  const statedClinic = file.clinicId ?? file.clinic_id
  if (statedClinic && statedClinic !== clinicId) throw new Error('فایل پشتیبان متعلق به کلینیک فعال نیست')
  const data = file.data ?? file.tables
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('داده‌های فایل پشتیبان نامعتبر است')

  const tablesMap = data as Record<string, unknown[]>
  if (typeof file.totalRecords === 'number' && Number.isFinite(file.totalRecords)) {
    const actualCount = Object.values(tablesMap).reduce(
      (sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0),
      0
    )
    if (actualCount !== file.totalRecords) {
      throw new Error('تعداد رکوردهای داخل فایل با هدر پشتیبان همخوانی ندارد — فایل ناقص یا دستکاری شده است')
    }
  }

  if (typeof file.checksum === 'string' && file.checksum.trim()) {
    const expectedChecksum = await computeBackupChecksum(tablesMap)
    if (file.checksum !== expectedChecksum) {
      throw new Error('کنترل سلامت فایل پشتیبان ناموفق بود (Checksum Mismatch) — فایل دستکاری یا ناقص شده است')
    }
  }

  await restoreFromSnapshot({
    clinic_id: clinicId,
    date: '',
    created_at: '',
    record_count: 0,
    data: JSON.stringify(data),
  })
}

/**
 * Generates a full SHA-256-checksummed clinic backup payload and encrypts it
 * into a tamper-evident AES-256-GCM / PBKDF2-SHA256 `.minasafe` container.
 */
export async function generateEncryptedClinicBackupContainer(password: string): Promise<EncryptedBackupContainer> {
  const payload = await generateClinicBackupPayload()
  return encryptClinicBackup(payload, password)
}

/**
 * Decrypts an AES-256-GCM `.minasafe` container using `password`, verifies both
 * the container SHA-256 checksum and the inner `ClinicBackupPayload` SHA-256
 * checksum + record counts + tenant ownership, and atomically restores into IndexedDB.
 */
export async function restoreEncryptedClinicBackupContainer(
  container: EncryptedBackupContainer,
  password: string
): Promise<ClinicBackupPayload> {
  requireBackupOwner()
  const decrypted = await decryptClinicBackup<ClinicBackupPayload>(container, password)
  await restoreClinicBackupPayload(decrypted)
  return decrypted
}
