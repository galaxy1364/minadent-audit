import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { CACHE_OWNER_KEY, preparePrincipalCache } from './cacheBoundary'

const owner = { id: 'user-A', clinic_id: 'clinic-A', role: 'owner' }
beforeEach(async () => {
  localStorage.clear()
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
})

describe('cache identity boundary', () => {
  it('MD-AUTH-002 overlapping profile loads clear a new principal cache only once', async () => {
    const clear = vi.spyOn(Object.getPrototypeOf(db.patients), 'clear')
    try {
      await Promise.all([preparePrincipalCache(owner), preparePrincipalCache(owner)])
      expect(clear.mock.contexts.filter((table) => table.name === 'patients')).toHaveLength(1)
      expect(JSON.parse(localStorage.getItem(CACHE_OWNER_KEY)!)).toEqual(owner)
    } finally {
      clear.mockRestore()
    }
  })
  it('keeps queued work and denies a different user even in the same clinic', async () => {
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(owner))
    await db.patients.put({ id: 'patient-A', clinic_id: 'clinic-A' } as any)
    await db.sync_queue.add({
      table_name: 'patients',
      operation: 'update',
      record_id: 'patient-A',
      data: {},
      created_at: 1,
      retry_count: 0,
    })
    await expect(preparePrincipalCache({ ...owner, id: 'user-B' })).rejects.toThrow('همگام‌نشده')
    expect(await db.sync_queue.count()).toBe(1)
    expect(await db.patients.get('patient-A')).toBeDefined()
    expect(JSON.parse(localStorage.getItem(CACHE_OWNER_KEY)!)).toEqual(owner)
  })
  it('clears all cached clinical and local-only data atomically on a permitted identity change', async () => {
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(owner))
    await db.patients.put({ id: 'patient-A', clinic_id: 'clinic-A' } as any)
    await db.sync_meta.put({ table_name: 'patients', last_sync_at: '2026-10-29' })
    await db.backup_snapshots.add({ date: '2026-10-29', created_at: '', record_count: 1, data: '{}' })
    await preparePrincipalCache({ id: 'user-B', clinic_id: 'clinic-B', role: 'doctor' })
    expect(await db.patients.count()).toBe(0)
    expect(await db.sync_meta.count()).toBe(0)
    expect(await db.backup_snapshots.count()).toBe(0)
    expect(JSON.parse(localStorage.getItem(CACHE_OWNER_KEY)!)).toMatchObject({ id: 'user-B', clinic_id: 'clinic-B' })
  })
  it('preserves the same user cache across reconnects', async () => {
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(owner))
    await db.patients.put({ id: 'patient-A', clinic_id: 'clinic-A' } as any)
    await preparePrincipalCache(owner)
    expect(await db.patients.count()).toBe(1)
  })
  it('recovers old partial updates only from the original identity and a matching local row', async () => {
    await db.patients.put({ id: 'patient-A', clinic_id: owner.clinic_id } as any)
    const id = await db.sync_queue.add({
      table_name: 'patients',
      operation: 'update',
      record_id: 'patient-A',
      data: { allergies: 'penicillin' },
      created_at: 1,
      retry_count: 0,
      base_sync_version: 3,
    })
    await preparePrincipalCache(owner, owner)
    expect(await db.sync_queue.get(id)).toMatchObject({
      clinic_id: owner.clinic_id,
      data: { allergies: 'penicillin' },
      base_sync_version: 3,
    })
  })
  it('parks missing rows and rows from another clinic without inventing a tenant', async () => {
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(owner))
    await db.patients.put({ id: 'foreign', clinic_id: 'clinic-B' } as any)
    for (const record_id of ['missing', 'foreign']) {
      await db.sync_queue.add({
        table_name: 'patients',
        operation: 'delete',
        record_id,
        data: {},
        created_at: 1,
        retry_count: 0,
      })
    }
    await preparePrincipalCache(owner)
    const entries = await db.sync_queue.toArray()
    expect(entries).toHaveLength(2)
    for (const entry of entries) {
      expect(entry.clinic_id).toBeUndefined()
      expect(entry.failed).toBe(true)
      expect(entry.last_error).toContain('قابل تأیید نیست')
    }
  })
})
