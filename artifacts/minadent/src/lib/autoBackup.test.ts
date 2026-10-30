import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { restoreFromSnapshot, runAutoBackupIfNeeded, listBackupSnapshots } from './autoBackup'
import { generateClinicBackupPayload, getTripleBackupStatus } from './backupService'

const auth = vi.hoisted(() => ({
  principal: { id: 'owner-1', clinic_id: 'clinic-A', role: 'owner' } as {
    id: string
    clinic_id: string
    role: string
  } | null,
}))

vi.mock('./sync', () => ({
  withSyncPaused: async <T>(task: () => Promise<T>) => task(),
  getLastSuccessfulSync: () => null,
}))
vi.mock('./supabase', () => ({ CLINIC_ID: 'clinic-A', getActivePrincipal: () => auth.principal }))
vi.mock('./db', async () => {
  const { default: Dexie } = await import('dexie')
  const database = new Dexie('audit-atomic-backup-test')
  database.version(1).stores({
    patients: 'id,clinic_id',
    payments: 'id,clinic_id',
    sync_queue: '++id,clinic_id',
    sync_meta: 'table_name',
    backup_snapshots: '++id,date',
  })
  return { db: database, TABLE_NAMES: ['patients', 'payments'] }
})

const snapshot = (data: unknown) => ({
  date: '2026-10-29',
  created_at: '2026-10-29T12:00:00Z',
  record_count: 2,
  data: JSON.stringify(data),
})
const restored = {
  patients: [{ id: 'patient-1', clinic_id: 'clinic-A', name: 'snapshot', sync_version: 2 }],
  payments: [{ id: 'payment-1', clinic_id: 'clinic-A', amount: 100, sync_version: 1 }],
}

beforeEach(async () => {
  auth.principal = { id: 'owner-1', clinic_id: 'clinic-A', role: 'owner' }
  localStorage.clear()
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.table('patients').put({ id: 'patient-1', clinic_id: 'clinic-A', name: 'current' })
  await db.table('payments').put({ id: 'payment-1', clinic_id: 'clinic-A', amount: 200 })
  await db.table('sync_meta').put({ table_name: 'clinic-A:patients', last_sync_at: '2026-10-29T00:00:00Z' })
})
afterAll(async () => {
  await db.delete()
})

describe('atomic snapshot recovery', () => {
  it('exports only this clinic and never invents a successful cloud sync time', async () => {
    await db.table('patients').put({ id: 'foreign-patient', clinic_id: 'clinic-B', name: 'foreign-secret' })
    const exported = await generateClinicBackupPayload()
    expect(exported.tables.patients.map((row) => (row as { id: string }).id)).toEqual(['patient-1'])
    expect((await getTripleBackupStatus()).lastCloudSync).toBeNull()
  })
  it('denies unauthenticated and non-owner export or restore access', async () => {
    auth.principal = null
    await expect(generateClinicBackupPayload()).rejects.toThrow(/دسترسی/)
    await expect(restoreFromSnapshot(snapshot(restored))).rejects.toThrow(/دسترسی/)
    auth.principal = { id: 'staff-1', clinic_id: 'clinic-A', role: 'doctor' }
    await expect(generateClinicBackupPayload()).rejects.toThrow(/دسترسی/)
    expect(await listBackupSnapshots()).toEqual([])
  })
  it('backs up only the active clinic and hides snapshots belonging to another clinic', async () => {
    await db.table('patients').put({ id: 'foreign-patient', clinic_id: 'clinic-B', name: 'foreign-secret' })
    await db
      .table('backup_snapshots')
      .add({ ...snapshot({ patients: [{ id: 'foreign-patient', clinic_id: 'clinic-B' }] }), clinic_id: 'clinic-B' })
    await runAutoBackupIfNeeded()
    const visible = await listBackupSnapshots()
    expect(visible).toHaveLength(1)
    expect(visible[0].clinic_id).toBe('clinic-A')
    expect(JSON.parse(visible[0].data).patients.map((row: { id: string }) => row.id)).toEqual(['patient-1'])
    expect(await db.table('backup_snapshots').count()).toBe(2)
  })
  it('refuses to replace current data while an unsent operation exists', async () => {
    await db.table('sync_queue').add({ table_name: 'patients', record_id: 'patient-1', failed: true })
    await expect(restoreFromSnapshot(snapshot(restored))).rejects.toThrow(/همگام/)
    expect((await db.table('patients').get('patient-1')).name).toBe('current')
  })

  it('rolls back every clear and write when a later table fails', async () => {
    const fail = () => {
      throw new Error('synthetic storage failure')
    }
    db.table('payments').hook('creating', fail)
    try {
      await expect(restoreFromSnapshot(snapshot(restored))).rejects.toThrow('synthetic storage failure')
    } finally {
      db.table('payments').hook('creating').unsubscribe(fail)
    }
    expect((await db.table('patients').get('patient-1')).name).toBe('current')
    expect((await db.table('payments').get('payment-1')).amount).toBe(200)
    expect(await db.table('sync_meta').count()).toBe(1)
    expect(await db.table('sync_queue').count()).toBe(0)
  })

  it('stages restored rows for review and invalidates the old pull cursor atomically', async () => {
    await restoreFromSnapshot(snapshot(restored))
    expect((await db.table('patients').get('patient-1')).name).toBe('snapshot')
    const queue = await db.table('sync_queue').toArray()
    expect(queue).toHaveLength(2)
    expect(queue.every((row) => row.failed && row.clinic_id === 'clinic-A')).toBe(true)
    expect(queue.find((row) => row.record_id === 'patient-1').base_sync_version).toBe(2)
    expect(await db.table('sync_meta').count()).toBe(0)
  })

  it('rejects a foreign-clinic or malformed snapshot before modifying any table', async () => {
    await expect(
      restoreFromSnapshot(snapshot({ ...restored, payments: [{ id: 'foreign', clinic_id: 'clinic-B' }] }))
    ).rejects.toThrow(/کلینیک/)
    await expect(restoreFromSnapshot(snapshot({ patients: [], payments: 'not-an-array' }))).rejects.toThrow(/نامعتبر/)
    expect((await db.table('patients').get('patient-1')).name).toBe('current')
  })
})
