import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { db } from './db'
import { setActivePrincipal } from './tenantSession'
import { initSyncEngine, queueOperation } from './sync'

vi.mock('./auth', () => ({ reconnectGate: { active: false } }))
vi.mock('./supabase', async () => {
  const tenant = await import('./tenantSession')
  return {
    get CLINIC_ID() {
      return tenant.CLINIC_ID
    },
    hasSupabaseCredentials: false,
    supabase: {},
  }
})
vi.mock('./realtimeSync', () => ({
  notifyDataChanged: (table: string) => window.dispatchEvent(new CustomEvent('committed-data', { detail: table })),
}))

beforeEach(async () => {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((table) => table.clear())))
  setActivePrincipal({ id: 'owner-A', clinic_id: 'clinic-A', role: 'owner' })
})
afterEach(() => {
  initSyncEngine()() // Clear the deferred sync timer installed by a successful write.
  vi.restoreAllMocks()
})

describe('sync queue transaction commit effects', () => {
  it('runs audit and change listeners after commit, outside the writers table scope', async () => {
    const listenerReads: Promise<unknown>[] = []
    const listener = vi.fn(() => {
      expect(Dexie.currentTransaction).toBeNull()
      // A Billing refresh reads this store even when the writer only needs payments.
      listenerReads.push(db.inventory_categories.count())
    })
    window.addEventListener('committed-data', listener)
    try {
      await db.transaction('rw', db.payments, db.sync_queue, async () => {
        await db.payments.put({ id: 'payment-A', clinic_id: 'clinic-A', amount: 100 } as any)
        await queueOperation('payments', 'insert', 'payment-A', { id: 'payment-A', clinic_id: 'clinic-A', amount: 100 })
        expect(listener).not.toHaveBeenCalled()
      })
      await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce())
      await expect(Promise.all(listenerReads)).resolves.toEqual([0])
      await vi.waitFor(async () => expect(await db.audit_log.count()).toBe(1))
      expect(await db.sync_queue.count()).toBe(1)
    } finally {
      window.removeEventListener('committed-data', listener)
    }
  })

  it('does not publish, audit or schedule sync for a rolled-back payment', async () => {
    const listener = vi.fn()
    window.addEventListener('committed-data', listener)
    const timer = vi.spyOn(globalThis, 'setTimeout')
    try {
      await expect(
        db.transaction('rw', db.payments, db.sync_queue, async () => {
          await db.payments.put({ id: 'payment-A', clinic_id: 'clinic-A', amount: 100 } as any)
          await queueOperation('payments', 'insert', 'payment-A', {
            id: 'payment-A',
            clinic_id: 'clinic-A',
            amount: 100,
          })
          throw new Error('ledger update failed')
        })
      ).rejects.toThrow('ledger update failed')
      expect(await db.payments.count()).toBe(0)
      expect(await db.sync_queue.count()).toBe(0)
      expect(await db.audit_log.count()).toBe(0)
      expect(listener).not.toHaveBeenCalled()
      expect(timer.mock.calls.filter(([, delay]) => delay === 1000)).toHaveLength(0)
    } finally {
      window.removeEventListener('committed-data', listener)
    }
  })
})
