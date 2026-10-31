import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({
  localBus: null as any,
  localBusName: '',
  principal: { id: 'user-1', clinic_id: 'clinic-1', role: 'doctor' } as any,
  session: { user: { id: 'user-1' }, access_token: 'real-token' } as any,
  callbacks: new Map<string, (event: any) => void>(),
  send: vi.fn(async () => 'ok'),
  join: vi.fn(),
  put: vi.fn(),
  pull: vi.fn(async () => ({ success: true })),
}))
vi.mock('./tenantSession', () => ({
  getActivePrincipal: () => fake.principal,
  hasActiveTenant: () => !!fake.principal,
}))
vi.mock('./supabase', () => ({
  CLINIC_ID: 'clinic-1',
  hasSupabaseCredentials: true,
  DEFAULT_SUPABASE_ANON_KEY: 'test-anon-key',
  getActivePrincipal: () => fake.principal,
  supabase: {
    auth: { getSession: async () => ({ data: { session: fake.session } }) },
    channel: (topic: string, options: any) => {
      fake.join(topic, options)
      const c: any = {
        on: (type: string, filter: any, fn: any) => {
          fake.callbacks.set(type + ':' + (filter.event || filter.table), fn)
          return c
        },
        subscribe: (fn: any) => {
          void fn('SUBSCRIBED')
          return c
        },
        send: fake.send,
      }
      return c
    },
    removeChannel: vi.fn(async () => 'ok'),
  },
}))
vi.mock('./db', () => ({
  TABLE_NAMES: ['patients'],
  db: {
    table: () => ({
      get: async () => ({ id: 'p1', allergies: 'local-unsent' }),
      put: fake.put,
      bulkPut: fake.put,
      where: () => ({ equals: () => ({ toArray: async () => [{ id: 'p1', medical_history: 'secret' }] }) }),
    }),
  },
}))
vi.mock('./sync', () => ({ syncNow: fake.pull }))
vi.mock('./demoMode', () => ({ isDemoMode: () => false }))

import { initRealtimeSync, stopRealtimeSync, broadcastDataChange } from './realtimeSync'

const settle = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  fake.callbacks.clear()
  fake.principal = { id: 'user-1', clinic_id: 'clinic-1', role: 'doctor' }
  fake.session = { user: { id: 'user-1' }, access_token: 'real-token' }
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      onmessage: any
      constructor(name: string) {
        fake.localBus = this
        fake.localBusName = name
      }
      postMessage() {}
      close() {}
    }
  )
})
afterEach(() => {
  stopRealtimeSync()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('authorized realtime invalidation', () => {
  it('scopes the shared-cache invalidation bus to the current principal', async () => {
    initRealtimeSync()
    await settle()
    expect(fake.localBusName).toBe('minadent:clinic-1:user-1:invalidations')
  })
  it('refreshes the shared local cache without trusting peer rows or waiting for server changes', async () => {
    initRealtimeSync()
    await settle()
    await vi.advanceTimersByTimeAsync(1000)
    fake.pull.mockClear()
    const listener = vi.fn()
    window.addEventListener('minadent:data_changed', listener)
    try {
      fake.localBus.onmessage({
        data: {
          table: 'patients',
          action: 'update',
          recordId: 'p1',
          clinicId: 'clinic-1',
          senderId: 'another-tab',
          timestamp: 123,
          data: { medical_history: 'must not be copied' },
        },
      })
      expect(listener).toHaveBeenCalledTimes(1)
      expect(listener.mock.calls[0][0].detail).toMatchObject({ table: 'patients', clinicId: 'clinic-1' })
      expect(listener.mock.calls[0][0].detail.data).toBeUndefined()
      expect(fake.put).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1000)
      expect(fake.pull).toHaveBeenCalled()
    } finally {
      window.removeEventListener('minadent:data_changed', listener)
    }
  })
  it('ignores local invalidations belonging to another clinic', async () => {
    initRealtimeSync()
    await settle()
    await vi.advanceTimersByTimeAsync(1000)
    fake.pull.mockClear()
    fake.localBus.onmessage({
      data: { table: 'patients', action: 'update', clinicId: 'clinic-other', senderId: 'another-tab' },
    })
    await vi.advanceTimersByTimeAsync(1000)
    expect(fake.pull).not.toHaveBeenCalled()
  })
  it('does not use a stale local bus after the active principal changes', async () => {
    initRealtimeSync()
    await settle()
    await vi.advanceTimersByTimeAsync(1000)
    fake.pull.mockClear()
    fake.principal = { ...fake.principal, id: 'different-user' }
    fake.localBus.onmessage({
      data: { table: 'patients', action: 'update', clinicId: 'clinic-1', senderId: 'another-tab' },
    })
    await vi.advanceTimersByTimeAsync(1000)
    expect(fake.pull).not.toHaveBeenCalled()
  })
  it('does not join any channel without an active authenticated principal', async () => {
    fake.principal = null
    initRealtimeSync()
    await settle()
    expect(fake.join).not.toHaveBeenCalled()
  })
  it('requires the real server session to match the active local principal', async () => {
    fake.session = { user: { id: 'other-user' }, access_token: 'real-token' }
    initRealtimeSync()
    await settle()
    expect(fake.join).not.toHaveBeenCalled()
  })
  it('joins the tenant private topic instead of a global public patient channel', async () => {
    initRealtimeSync()
    await settle()
    expect(fake.join).toHaveBeenCalledWith(
      'clinic:clinic-1:changes',
      expect.objectContaining({ config: expect.objectContaining({ private: true }) })
    )
  })
  it('broadcasts invalidation metadata without patient fields', async () => {
    initRealtimeSync()
    await settle()
    broadcastDataChange('patients', 'update', 'p1', { national_id: 'SECRET-ID', medical_history: 'SECRET-HISTORY' })
    expect(JSON.stringify(fake.send.mock.calls)).not.toContain('SECRET')
  })
  it('never writes received peer payloads over an unsent local row', async () => {
    initRealtimeSync()
    await settle()
    fake.pull.mockClear()
    await fake.callbacks.get('broadcast:data_changed')?.({
      payload: {
        table: 'patients',
        action: 'update',
        clinicId: 'clinic-1',
        recordId: 'p1',
        data: { allergies: 'remote-stale' },
        senderId: 'peer',
      },
    })
    await vi.advanceTimersByTimeAsync(1000)
    expect(fake.put).not.toHaveBeenCalled()
    expect(fake.pull).toHaveBeenCalled()
  })
  it('does not serve clinical records to a mesh request', async () => {
    initRealtimeSync()
    await settle()
    fake.send.mockClear()
    await fake.callbacks.get('broadcast:mesh_sync_request')?.({
      payload: { requesterId: 'peer', clinicId: 'clinic-1', sinceTimestamp: 0 },
    })
    expect(JSON.stringify(fake.send.mock.calls)).not.toContain('secret')
    expect(fake.put).not.toHaveBeenCalled()
  })
})
