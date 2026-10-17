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
  /**
   * The server-side schema. It doubles as `TABLE_NAMES`, so a test can add a
   * table to make `fullSync` pull it, and every table not listed here simply
   * has no rows to return — which is what "the server has this table" means.
   */
  serverTables: ['patients', 'treatments', 'payments', 'encounters'] as string[],
  queue: [] as any[],
  deleted: [] as number[],
  upserted: [] as Array<{ table: string; payload: any }>,
  /** Rows `pullTable` wrote back into IndexedDB, per table. */
  bulkPutCalls: [] as Array<{ table: string; rows: any[] }>,
  pullData: {} as Record<string, any[]>,
  pullError: {} as Record<string, any>,
  /** Overridden per-test to simulate an RLS rejection or a version conflict. */
  upsertImpl: null as null | ((payload: any, table: string) => any),
  updateImpl: null as null | ((payload: any, table: string) => any),
  updateCalls: [] as any[],
}))

/** The schema every test starts from; see the `serverTables` reset in `beforeEach`. */
const BASE_SERVER_TABLES = ['patients', 'treatments', 'payments', 'encounters']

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
          // The table is passed to the override as well, because a fake server
          // has to be able to reject one table and accept another in the same
          // tick — which is exactly the situation a missing-table guard has to
          // survive: three tables absent, one perfectly healthy.
          return resolve(
            state.upsertImpl ? state.upsertImpl(payload, table) : { data: payload, error: null },
          )
        }
        if (pending === 'update') {
          // Default: the version guard matched one row, i.e. the write landed.
          return resolve(
            state.updateImpl ? state.updateImpl(payload, table) : { data: [{ id: 'ok' }], error: null },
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
  /**
   * A stand-in for one Dexie table. `bulkPut` records the rows a pull wrote
   * locally, which is the only way a test can tell "the pull was attempted and
   * applied" apart from "the pull returned early and pretended there was
   * nothing to do".
   */
  const localHandle = (table: string) => ({
    update: vi.fn(),
    bulkPut: (rows: any[]) => {
      state.bulkPutCalls.push({ table, rows })
      return Promise.resolve()
    },
  })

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
    // `bulkPut` is how a pulled row lands locally; `update` is how an
    // established `sync_version` is written back after a guarded push.
    perio_exams: localHandle('perio_exams'),
    ortho_exams: localHandle('ortho_exams'),
    manual_reminders: localHandle('manual_reminders'),
    patients: localHandle('patients'),
  }
  return {
    db,
    TABLE_NAMES: state.serverTables,
    CLINIC_ID: state.CLINIC_ID,
  }
})

vi.mock('./auditLog', () => ({ logAudit: vi.fn(() => Promise.resolve()) }))
vi.mock('./auth', () => ({ reconnectGate: vi.fn(() => Promise.resolve(true)) }))
// `pullTable` calls `notifyDataChanged` after writing pulled rows, and the real
// one opens a Supabase Realtime channel — which the `./supabase` mock has no
// `channel` for, so the call throws and the row that *was* written locally is
// swallowed by `fullSync`'s per-table catch. Mocked so the tests can assert on
// the pull itself.
vi.mock('./realtimeSync', () => ({ notifyDataChanged: vi.fn() }))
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

const { queue, deleted, upserted, pullData, pullError, updateCalls, bulkPutCalls } = state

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
  bulkPutCalls.length = 0
  // `serverTables` is the same array object the mocked `db` module handed to
  // `sync.ts` as its `TABLE_NAMES`, so a test that adds a table to model one the
  // server has would otherwise leak that table into every test after it.
  state.serverTables.splice(0, state.serverTables.length, ...BASE_SERVER_TABLES)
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

/**
 * A `syncNow` from a module instance with no missing-table cooldown memory.
 *
 * `missingTableUntil` is module state that lives for the whole file, so a test
 * that parks a table on purpose would otherwise leave that table skipped for
 * the next ten minutes of test time — including for the tests that must prove
 * the same table now syncs normally. Reloading the module gives the
 * missing-table tests their own state without exporting a reset purely for
 * tests. Everything they observe still goes through the shared `state`, so
 * their assertions read exactly like every other test's.
 */
const isolatedSyncNow = async (): Promise<typeof syncNow> => {
  vi.resetModules()
  const mod = await import('./sync')
  return mod.syncNow
}

/** What the server answers for a table that genuinely does not exist. */
const MISSING_TABLE_ERROR = { code: '42P01', message: 'relation "perio_exams" does not exist' }

describe('🔴 پرونده‌ای که سرور ندارد، هرگز نباید حذف شود', () => {
  // The genuine earlier defect: when a table is absent server-side, the push
  // tick used to DELETE that table's queued writes, destroying a clinical
  // record at the moment it was queued — silently, no error, no warning.
  //
  // What is guarded here is that behaviour itself, reached the way it is
  // reached in production: the *server* says the relation is absent
  // (`isMissingTableError`), and the engine must park, report and keep the
  // record. The table's name is deliberately irrelevant — an earlier version of
  // these tests passed only because three names were hardcoded in the engine.

  it('جدولی که سرور واقعاً ندارد، در صف می‌ماند و حذف نمی‌شود', async () => {
    state.upsertImpl = () => ({ data: null, error: MISSING_TABLE_ERROR })
    queue.push(entry({ id: 1, table_name: 'perio_exams', record_id: 'rec-1', data: { pocket_depth: 6 } }))

    const result = await (await isolatedSyncNow())()

    expect(deleted, 'رکورد نباید از صف حذف شود').toEqual([])
    expect(queue.some((e) => e.record_id === 'rec-1'), 'رکورد باید در صف بماند').toBe(true)
    // Parked, not silently dropped: a table the server lacks is a known state
    // and must not turn the tick into an error.
    expect(result.success).toBe(true)
    expect(result.errors).toEqual([])
    expect(result.heldLocallyOnly, 'کاربر باید بداند این رکورد فقط روی این دستگاه است').toBe(1)
  })

  it('شمارنده، فقط رکوردهای نگه‌داشته‌شده را گزارش می‌کند', async () => {
    // Three absent tables, one healthy table, in the same tick — the healthy
    // one must push while the other three are held and counted.
    state.upsertImpl = (_payload: any, table: string) =>
      table === 'treatments'
        ? { data: {}, error: null }
        : { data: null, error: { code: '42P01', message: `relation "${table}" does not exist` } }
    queue.push(
      entry({ id: 1, table_name: 'perio_exams', record_id: 'p1' }),
      entry({ id: 2, table_name: 'ortho_exams', record_id: 'o1' }),
      entry({ id: 3, table_name: 'manual_reminders', record_id: 'm1' }),
      entry({ id: 4, table_name: 'treatments', record_id: 't1' }),
    )

    const result = await (await isolatedSyncNow())()

    expect(result.heldLocallyOnly).toBe(3)
    // `fullSync` drains the queue twice in a tick and the fake queue never
    // shrinks, so the healthy entry is pushed twice; the three held ones are
    // never pushed at all, which is the whole point.
    expect([...new Set(deleted)], 'فقط رکورد جدول سالم باید از صف خارج شود').toEqual([4])
    expect(
      ['p1', 'o1', 'm1'].map((id) => queue.some((e) => e.record_id === id)),
      'هر سه رکوردِ جدول‌های ناموجود باید در صف بمانند',
    ).toEqual([true, true, true])
  })

  it('جدول ناموجود، نه داده‌ای می‌سازد و نه خطایی گزارش می‌دهد', async () => {
    state.serverTables.push('perio_exams')
    pullData['perio_exams'] = [{ id: 'x' }]
    pullError['perio_exams'] = { code: '42P01', message: 'relation "perio_exams" does not exist' }

    const result = await (await isolatedSyncNow())()

    // Rows for a table that is not there must not be written to IndexedDB, and
    // the absent table must not turn the whole tick red.
    expect(bulkPutCalls.some((b) => b.table === 'perio_exams')).toBe(false)
    expect(result.success).toBe(true)
    expect(result.errors).toEqual([])
  })
})

describe('✅ جدولی که سرور دارد، باید واقعاً سینک شود', () => {
  // The regression guard. `perio_exams`, `ortho_exams` and `manual_reminders`
  // were once hardcoded as "not on the server yet", which meant `pullTable`
  // returned before querying them and `pushQueue` dropped their queued writes
  // from every batch. A periodontal chart recorded on a device therefore never
  // reached the server and never appeared on a second device — silent, and
  // permanent. Verified against the live database: all three tables exist there
  // and all three have `sync_version`.

  for (const table of ['perio_exams', 'ortho_exams', 'manual_reminders']) {
    it(`${table} دیگر بی‌دلیل از push کنار گذاشته نمی‌شود`, async () => {
      queue.push(entry({ id: 1, table_name: table, record_id: 'r-1', data: { pocket_depth: 6 } }))

      const result = await syncNow()

      expect(upserted.some((u) => u.table === table), 'نوشتن باید واقعاً به سرور برود').toBe(true)
      expect(deleted, 'ورودیِ push موفق از صف خارج می‌شود').toContain(1)
      expect(result.heldLocallyOnly, 'سرور جدول را دارد، پس چیزی نگه داشته نشده').toBe(0)
      expect(result.errors).toEqual([])
    })
  }

  it('کشیدن داده‌ی این جدول‌ها، ردیف را در IndexedDB می‌نوشاند', async () => {
    state.serverTables.push('manual_reminders')
    pullData['manual_reminders'] = [{ id: 'rm-1', patient_id: 'p-1' }]

    const result = await syncNow()

    // Before the fix `pullTable` returned 0 for this table name before issuing
    // any query, so nothing ever arrived from the server.
    expect(bulkPutCalls.some((b) => b.table === 'manual_reminders')).toBe(true)
    expect(result.pulled).toBeGreaterThan(0)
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
    // The counter is now derived from the missing-table cooldown, so the
    // vehicle is a table that genuinely fails that way — not a hardcoded name.
    state.upsertImpl = (_payload: any, table: string) => ({
      data: null,
      error: { code: '42P01', message: `relation "${table}" does not exist` },
    })
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1' }))

    const tick = await isolatedSyncNow()
    const first = await tick()
    const second = await tick()

    expect(first.heldLocallyOnly).toBe(1)
    // A second tick must not double-count the same parked entry.
    expect(second.heldLocallyOnly).toBe(1)
  })
})
