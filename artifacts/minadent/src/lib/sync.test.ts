import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// The sync engine is where the audit found the most expensive bugs in the app,
// and it had 4.66% coverage — the least-tested file in the repository, in the
// one module where a wrong answer deletes clinical records or double-bills a
// patient. These tests drive the real `syncNow()` against a fake queue and a
// fake server, and assert on what actually happened to the data rather than on
// that the function returned.

const CLINIC_ID = 'clinic-1'

// `vi.mock` factories are hoisted above every top-level `const`, so the shared
// mutable state they close over has to be hoisted with them. Declaring these
// normally throws "Cannot access 'queue' before initialization" at import time.
const state = vi.hoisted(() => ({
  CLINIC_ID: 'clinic-1',
  /** Tables that exist on the server, i.e. everything not awaiting migration. */
  serverTables: ['patients', 'treatments', 'payments', 'encounters'] as string[],
  queue: [] as any[],
  deleted: [] as number[],
  upserted: [] as Array<{ table: string; payload: any }>,
  pullData: {} as Record<string, any[]>,
  pullError: {} as Record<string, any>,
  /** Overridden per-test to simulate an RLS rejection or a version conflict. */
  upsertImpl: null as null | ((payload: any) => any),
  updateImpl: null as null | ((payload: any) => any),
  updateCalls: [] as any[],
}))

vi.mock('./supabase', () => {
  // Mirrors the real PostgREST builder: filters are chainable, mutations
  // (`upsert`/`update`/`delete`) live on the builder returned by `from()`, and
  // the whole object is awaitable. A mock missing the mutators makes the push
  // path throw on `q.upsert is not a function`, which the engine then reports
  // as "not blocked by RLS" — a test that passes for the wrong reason.
  const makeQuery = (table: string) => {
    // `pending` records which mutation the final `await` should resolve. A
    // PostgREST builder is chainable all the way through and only settles when
    // awaited, e.g. sync.ts's conflict check:
    //   .from(t).update(body).eq('id', id).eq('sync_version', base).select('id')
    // A mock whose `update()` resolves immediately cannot be chained onto.
    let pending: 'pull' | 'upsert' | 'update' | 'delete' = 'pull'
    let payload: any = null

    const q: any = {
      select: () => q,
      eq: () => q,
      gt: () => q,
      limit: () => q,
      upsert: (p: any) => {
        state.upserted.push({ table, payload: p })
        pending = 'upsert'
        payload = p
        return q
      },
      update: (p: any) => {
        state.updateCalls.push({ table, payload: p })
        pending = 'update'
        payload = p
        return q
      },
      delete: () => {
        pending = 'delete'
        return q
      },
      then: (resolve: (v: unknown) => void) => {
        if (pending === 'upsert') {
          return resolve(
            state.upsertImpl ? state.upsertImpl(payload) : { data: payload, error: null },
          )
        }
        if (pending === 'update') {
          // Default: the version guard matched one row, i.e. the write landed.
          return resolve(
            state.updateImpl ? state.updateImpl(payload) : { data: [{ id: 'ok' }], error: null },
          )
        }
        if (pending === 'delete') return resolve({ data: null, error: null })
        return resolve({
          data: state.pullData[table] ?? [],
          error: state.pullError[table] ?? null,
        })
      },
    }
    return q
  }

  return {
    CLINIC_ID: state.CLINIC_ID,
    supabase: { from: (table: string) => makeQuery(table) },
  }
})

vi.mock('./db', () => {
  const db: any = {
    sync_queue: {
      // Both query shapes the engine uses have to exist:
      //   db.sync_queue.orderBy(...).toArray()                    (pushQueue)
      //   db.sync_queue.where(col).equals(val).toArray()          (pull)
      where: (col: string) => ({
        equals: (val: unknown) => ({
          toArray: () =>
            Promise.resolve(state.queue.filter((e: any) => e[col] === val && !e.failed)),
        }),
        toArray: () => Promise.resolve(state.queue.filter((e: any) => !e.failed)),
      }),
      // `pushQueue` reads through `db.sync_queue.orderBy(...)`, not `.toArray()`,
      // so a flat mock here makes the engine report a missing-method error
      // instead of exercising the push path at all.
      orderBy: () => ({ toArray: () => Promise.resolve(state.queue) }),
      toArray: () => Promise.resolve(state.queue),
      add: (e: any) => {
        e.id = state.queue.length + 1
        state.queue.push(e)
        return Promise.resolve(e.id)
      },
      get: (id: number) => Promise.resolve(state.queue.find((e: any) => e.id === id)),
      bulkDelete: (ids: number[]) => {
        state.deleted.push(...ids)
        return Promise.resolve()
      },
      delete: (id: number) => {
        state.deleted.push(id)
        return Promise.resolve()
      },
      update: () => Promise.resolve(1),
      count: () => Promise.resolve(state.queue.length),
    },
    sync_meta: { get: () => Promise.resolve(undefined), put: () => Promise.resolve() },
    // Per-table Dexie handles used to write server rows back into IndexedDB.
    perio_exams: { update: vi.fn() },
    ortho_exams: { update: vi.fn() },
    manual_reminders: { update: vi.fn() },
  }
  return {
    db,
    TABLE_NAMES: state.serverTables,
    CLINIC_ID: state.CLINIC_ID,
  }
})

vi.mock('./auditLog', () => ({ logAudit: vi.fn(() => Promise.resolve()) }))
vi.mock('./auth', () => ({ reconnectGate: vi.fn(() => Promise.resolve(true)) }))
vi.mock('./dateSanitise', () => ({
  sanitiseDates: (p: Record<string, unknown>) => ({ cleaned: p, changed: false }),
}))

import { syncNow } from './sync'

interface FakeEntry {
  id?: number
  table_name: string
  record_id?: string
  operation: 'insert' | 'update' | 'delete'
  data: Record<string, unknown>
  failed?: boolean
  base_sync_version?: number
  last_error?: string
}

const { queue, deleted, upserted, pullData, pullError, updateCalls } = state

beforeEach(() => {
  // `fullSync` bails out early when `!navigator.onLine`. Node ≥21 defines a
  // global `navigator` but not `onLine`, so `typeof navigator !== 'undefined'`
  // is true while `onLine` is `undefined` — every tick took the offline branch
  // and returned `{success: false}` with none of the counters set. The app is
  // right to check this; the test just has to say it is online.
  Object.defineProperty(globalThis.navigator, 'onLine', {
    value: true,
    configurable: true,
  })

  queue.length = 0
  deleted.length = 0
  upserted.length = 0
  updateCalls.length = 0
  for (const k of Object.keys(pullData)) delete pullData[k]
  for (const k of Object.keys(pullError)) delete pullError[k]
  state.upsertImpl = null
  state.updateImpl = null
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

const entry = (over: Partial<FakeEntry> & { table_name: string }): FakeEntry => ({
  operation: 'insert',
  data: {},
  ...over,
})

describe('🔴 پرونده‌ای که سرور ندارد، هرگز نباید حذف شود', () => {
  // The original defect: `perio_exams`, `ortho_exams` and `manual_reminders`
  // have no server-side table until migration 050 is deployed. The push tick
  // used to DELETE their queued writes — destroying a periodontal record at the
  // moment it was queued, silently, with no error and no warning.

  for (const table of ['perio_exams', 'ortho_exams', 'manual_reminders']) {
    it(`${table} در صف می‌ماند و حذف نمی‌شود`, async () => {
      queue.push(entry({ table_name: table, record_id: 'rec-1', data: { pocket_depth: 6 } }))

      const result = await syncNow()

      expect(deleted, `${table} نباید از صف حذف شود`).toEqual([])
      expect(queue.some((e) => e.record_id === 'rec-1'), 'رکورد باید در صف بماند').toBe(true)
      expect(result.heldLocallyOnly).toBe(1)
    })
  }

  it('شمارنده، تعداد رکوردهای نگه‌داشته‌شده را گزارش می‌کند', async () => {
    queue.push(
      entry({ table_name: 'perio_exams', record_id: 'p1' }),
      entry({ table_name: 'ortho_exams', record_id: 'o1' }),
      entry({ table_name: 'manual_reminders', record_id: 'm1' }),
      entry({ table_name: 'treatments', record_id: 't1' }),
    )

    const result = await syncNow()

    expect(result.heldLocallyOnly).toBe(3)
  })

  it('جدول ناموجودِ سرور، کشیدن داده را هم متوقف می‌کند', async () => {
    pullData['perio_exams'] = [{ id: 'x' }]

    await syncNow()

    // A pull against a table the server does not have would either throw or
    // come back empty forever; either way it must not be treated as data.
    expect(upserted.some((u) => u.table === 'perio_exams')).toBe(false)
  })
})

describe('🔴 خطای واقعی نباید قایم شود', () => {
  it('اجازه‌نوشتنِ ردشده توسط RLS به‌جای حذف، گزارش می‌شود', async () => {
    state.upsertImpl = () => ({ data: null, error: { code: '42501', message: 'permission denied' } })

    queue.push(entry({ table_name: 'encounters', record_id: 'e-1', data: { total_amount: 100 } }))

    const result = await syncNow()

    expect(deleted, 'نباید داده را دور بریزد تا خطا ناپدید شود').toEqual([])
    expect(result.blockedByRls).toBe(1)
    expect(result.success).toBe(false)
  })

  it('جدول ناموجود واقعی، خطا نیست (migration هنوز نرفته)', async () => {
    // `patients` is the only table cooled down by a missing-table error, so
    // that cooldown stays contained to this one test.
    pullError['patients'] = { code: '42P01', message: 'relation does not exist' }

    const result = await syncNow()

    expect(result.success).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('خطای شبکه واقعاً گزارش می‌شود', async () => {
    // A different table from the one above, because `missingTableUntil` is
    // module state that survives between tests in this file: reusing
    // `patients` here would be answered from its 10-minute cooldown and the
    // network error would never be attempted.
    pullError['payments'] = { message: 'Failed to fetch' }

    const result = await syncNow()

    expect(result.success).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })
})

describe('خوش‌بینی در نوشتن: تعارض هم‌زمان', () => {
  // `sync_version` exists so two devices editing the same record cannot
  // silently overwrite each other. The update is conditional on the version the
  // device last saw; if the server moved on, the write is rejected and the
  // local edit is parked rather than clobbering the newer value.

  it('ویرایشی که نسخه‌اش کهنه است، تعارض گزارش می‌شود و حذف نمی‌شود', async () => {
    // A conditional UPDATE matching zero rows returns no error and no data:
    // that IS the conflict signal, so the fake server has to reproduce it.
    state.updateImpl = () => ({ data: [], error: null })

    queue.push(
      entry({
        table_name: 'treatments',
        record_id: 't-9',
        operation: 'update',
        base_sync_version: 3,
        data: { total_price: 999 },
      }),
    )

    const result = await syncNow()
    expect(result.conflicts).toBe(1)
    expect(deleted, 'ویرایش تعارض‌دار نباید حذف شود').toEqual([])
  })
})

describe('تابع پایه، متغیرهای ماژول را نشت نمی‌دهد', () => {
  it('syncNow دوبار پشت‌سرهم، شمارنده‌ها را از صفر شروع می‌کند', async () => {
    queue.push(entry({ table_name: 'perio_exams', record_id: 'p1' }))

    const first = await syncNow()
    const second = await syncNow()

    expect(first.heldLocallyOnly).toBe(1)
    // A second tick must not double-count the same parked entry.
    expect(second.heldLocallyOnly).toBe(1)
  })
})
