import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  purgeAllTestData,
  PURGE_TRANSACTIONAL_TABLES,
  PRESERVED_MASTER_TABLES,
  REQUIRED_CONFIRM_PHRASE,
  REQUIRED_CONFIRM_PHRASE_EN,
} from './purgeTestData'
import { db } from './db'

describe('purgeAllTestData — Zero-State Database Sanitization', () => {
  beforeEach(async () => {
    window.sessionStorage.clear()
    window.localStorage.clear()

    // Populate mock test data in transactional tables
    await (db as any).patients.put({
      id: 'patient-test-1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      first_name: 'تست',
      last_name: 'آزمایشی',
      phone: '09121111111',
    })
    await (db as any).payments.put({
      id: 'payment-test-1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 1000000,
      status: 'completed',
    })
    await (db as any).appointments.put({
      id: 'appointment-test-1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      date: '2026-10-17',
      status: 'scheduled',
    })

    // Populate Master data
    await (db as any).procedures.put({
      id: 'proc-master-1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      code: 'D2140',
      name: 'ترمیم یک سطحی',
      is_active: true,
    })
    await (db as any).units.put({
      id: 'unit-master-1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      name: 'یونیت ۱',
      number: 1,
      is_active: true,
    })

    // Populate auxiliary tables
    if (db.audit_log) {
      await db.audit_log.add({
        table_name: 'patients',
        operation: 'insert',
        record_id: 'test',
        summary: 'test entry',
        actor_name: 'test',
        actor_role: 'admin',
        created_at: new Date().toISOString(),
      })
    }
    if (db.sync_queue) {
      await db.sync_queue.add({
        table_name: 'patients',
        operation: 'insert',
        record_id: 'test',
        data: {},
        created_at: Date.now(),
        retry_count: 0,
      })
    }
  })

  it('throws an error if confirmation phrase does not match', async () => {
    await expect(
      purgeAllTestData({ confirmPhrase: 'wrong-phrase' }),
    ).rejects.toThrow('عبارت تایید نادرست است')
  })

  it('successfully purges transactional tables when given valid Persian phrase', async () => {
    // Check populated counts before purge
    expect(await db.patients.count()).toBeGreaterThan(0)
    expect(await db.payments.count()).toBeGreaterThan(0)
    expect(await db.appointments.count()).toBeGreaterThan(0)

    const result = await purgeAllTestData({
      confirmPhrase: REQUIRED_CONFIRM_PHRASE,
      purgeRemote: false, // Local-only test verification
    })

    expect(result.success).toBe(true)
    expect(result.purgedLocalTables).toBeGreaterThan(0)

    // Transactional tables must now be empty
    expect(await db.patients.count()).toBe(0)
    expect(await db.payments.count()).toBe(0)
    expect(await db.appointments.count()).toBe(0)

    // Master data MUST be preserved and intact
    expect(await db.procedures.count()).toBe(1)
    expect(await db.units.count()).toBe(1)

    // Auxiliary tables must be cleared
    if (db.audit_log) expect(await db.audit_log.count()).toBe(0)
    if (db.sync_queue) expect(await db.sync_queue.count()).toBe(0)
  })

  it('successfully purges when given valid English phrase', async () => {
    const result = await purgeAllTestData({
      confirmPhrase: REQUIRED_CONFIRM_PHRASE_EN,
      purgeRemote: false,
    })

    expect(result.success).toBe(true)
    expect(await db.patients.count()).toBe(0)
    expect(await db.procedures.count()).toBe(1)
  })

  it('guarantees master tables and transactional tables partition the database correctly', () => {
    const intersection = PURGE_TRANSACTIONAL_TABLES.filter((t) =>
      (PRESERVED_MASTER_TABLES as readonly string[]).includes(t),
    )
    expect(intersection).toEqual([])
  })
})
