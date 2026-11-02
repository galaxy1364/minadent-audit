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
  afterBulkPut: null as null | ((table: string) => Promise<void>),
  pullData: {} as Record<string, any[]>,
  pullError: {} as Record<string, any>,
  /** Overridden per-test to simulate an RLS rejection or a version conflict. */
  upsertImpl: null as null | ((payload: any, table: string) => any),
  updateImpl: null as null | ((payload: any, table: string) => any),
  updateCalls: [] as any[],
  pullRequests: [] as any[],
  syncMeta: {} as Record<string, any>,
  session: { user: { id: 'user-1' }, access_token: 'real-token' } as any,
  principal: { id: 'user-1', clinic_id: 'clinic-1', role: 'doctor' } as any,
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
    let pageLimit = 500
    let lowerBound = ''
    let after = ''
    let orderColumn = 'updated_at'

    const q: any = {
      select: () => q,
      eq: () => q,
      gt: () => q,
      gte: (_column: string, value: string) => {
        lowerBound = value
        return q
      },
      order: (column: string) => {
        if (column !== 'id') orderColumn = column
        return q
      },
      or: (value: string) => {
        after = value
        return q
      },
      limit: (value: number) => {
        pageLimit = value
        return q
      },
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
          return resolve(state.upsertImpl ? state.upsertImpl(payload, table) : { data: payload, error: null })
        }
        if (pending === 'update') {
          // Default: the version guard matched one row, i.e. the write landed.
          return resolve(state.updateImpl ? state.updateImpl(payload, table) : { data: [{ id: 'ok' }], error: null })
        }
        if (pending === 'delete') return resolve({ data: null, error: null })
        let rows = [...(state.pullData[table] ?? [])].sort(
          (a, b) => (a[orderColumn] || '').localeCompare(b[orderColumn] || '') || a.id.localeCompare(b.id)
        )
        if (lowerBound) rows = rows.filter((row) => (row[orderColumn] || '') >= lowerBound)
        if (after) {
          const match = after.match(/^[^.]+\.gt\.([^,]+),and\([^.]+\.eq\.[^,]+,id\.gt\.([^)]+)\)$/)
          if (match)
            rows = rows.filter(
              (row) => row[orderColumn] > match[1] || (row[orderColumn] === match[1] && row.id > match[2])
            )
        }
        state.pullRequests.push({ table, lowerBound, after, pageLimit })
        return resolve({
          data: rows.slice(0, pageLimit),
          error: state.pullError[table] ?? null,
        })
      },
    }
    return q
  }

  return {
    CLINIC_ID: state.CLINIC_ID,
    getActivePrincipal: () => ({ id: 'user-1', clinic_id: state.CLINIC_ID, role: 'doctor' }),
    supabase: {
      from: (table: string) => makeQuery(table),
      auth: { getSession: async () => ({ data: { session: state.session } }) },
    },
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
      return state.afterBulkPut ? state.afterBulkPut(table) : Promise.resolve()
    },
  })

  const db: any = {
    sync_queue: {
      // Both query shapes the engine uses have to exist:
      //   db.sync_queue.orderBy(...).toArray()                    (pushQueue)
      //   db.sync_queue.where(col).equals(val).toArray()          (pull)
      where: (col: string) => ({
        equals: (val: unknown) => ({
          toArray: () => Promise.resolve(state.queue.filter((e: any) => e[col] === val)),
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
    sync_meta: {
      get: (key: string) => Promise.resolve(state.syncMeta[key]),
      put: (row: any) => {
        state.syncMeta[row.table_name] = row
        return Promise.resolve()
      },
    },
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
vi.mock('./tenantSession', () => ({ getActivePrincipal: () => state.principal }))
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
  localStorage.removeItem('minadent_cache_owner')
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
  state.afterBulkPut = null
  state.updateImpl = null
  state.pullRequests.length = 0
  state.syncMeta = {}
  state.session = { user: { id: 'user-1' }, access_token: 'real-token' }
  state.principal = { id: 'user-1', clinic_id: state.CLINIC_ID, role: 'doctor' }
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

const entry = (over: Partial<FakeEntry> & { table_name: string }): FakeEntry => ({
  operation: 'insert',
  ...over,
  data: { clinic_id: CLINIC_ID, ...over.data },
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

it('MD-SYNC-068: an empty successful pull is distinguishable from not-yet-loaded without advancing its cursor', async () => {
  await (
    await isolatedSyncNow()
  )()
  expect(state.syncMeta['clinic-1:payments']).toEqual({ table_name: 'clinic-1:payments', last_sync_at: '' })
  expect(state.pullRequests.filter((r) => r.table === 'payments').every((r) => !r.lowerBound)).toBe(true)
})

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
    expect(
      queue.some((e) => e.record_id === 'rec-1'),
      'رکورد باید در صف بماند'
    ).toBe(true)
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
      entry({ id: 4, table_name: 'treatments', record_id: 't1' })
    )

    const result = await (await isolatedSyncNow())()

    expect(result.heldLocallyOnly).toBe(3)
    // `fullSync` drains the queue twice in a tick and the fake queue never
    // shrinks, so the healthy entry is pushed twice; the three held ones are
    // never pushed at all, which is the whole point.
    expect([...new Set(deleted)], 'فقط رکورد جدول سالم باید از صف خارج شود').toEqual([4])
    expect(
      ['p1', 'o1', 'm1'].map((id) => queue.some((e) => e.record_id === id)),
      'هر سه رکوردِ جدول‌های ناموجود باید در صف بمانند'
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

      expect(
        upserted.some((u) => u.table === table),
        'نوشتن باید واقعاً به سرور برود'
      ).toBe(true)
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
      })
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

describe('audit regressions: complete pulls and preserved edits', () => {
  it('does not touch the server when no authenticated tenant is active', async () => {
    state.principal = null
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1' }))
    const result = await (await isolatedSyncNow())()
    expect(result.success).toBe(false)
    expect(upserted).toEqual([])
    expect(state.pullRequests).toEqual([])
  })

  it('does not send a cached identity using another users server session', async () => {
    state.session = { user: { id: 'other-user' }, access_token: 'real-token' }
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1' }))
    await (
      await isolatedSyncNow()
    )()
    expect(upserted).toEqual([])
    expect(state.pullRequests).toEqual([])
  })

  it('holds another tenants queued writes on this device', async () => {
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1', data: { clinic_id: 'other-clinic' } }))
    await (
      await isolatedSyncNow()
    )()
    expect(upserted).toEqual([])
    expect(deleted).toEqual([])
  })

  it('never updates without a known comparison version', async () => {
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1', operation: 'update' }))
    const result = await (await isolatedSyncNow())()
    expect(updateCalls).toEqual([])
    expect(deleted).toEqual([])
    expect(result.conflicts).toBe(1)
  })

  it('pulls all 1201 rows even when 600 share the cursor timestamp', async () => {
    pullData.patients = Array.from({ length: 1201 }, (_, i) => ({
      id: String(1201 - i).padStart(5, '0'),
      clinic_id: CLINIC_ID,
      updated_at: i < 600 ? '2026-10-29T10:00:00Z' : '2026-10-29T11:00:00Z',
    }))
    await (
      await isolatedSyncNow()
    )()
    const ids = new Set(bulkPutCalls.filter((x) => x.table === 'patients').flatMap((x) => x.rows.map((r) => r.id)))
    expect(ids.size).toBe(1201)
  })

  it('does not acknowledge or auto-merge a stale edit when the server row exists', async () => {
    pullData.patients = [
      { id: 'p1', clinic_id: CLINIC_ID, allergies: 'penicillin', sync_version: 2, updated_at: '2026-10-29T11:00:00Z' },
    ]
    state.updateImpl = () => ({ data: [], error: null })
    queue.push(
      entry({
        id: 1,
        table_name: 'patients',
        record_id: 'p1',
        operation: 'update',
        base_sync_version: 1,
        data: { clinic_id: CLINIC_ID, allergies: 'none' },
      })
    )
    const result = await (await isolatedSyncNow())()
    expect(deleted).toEqual([])
    expect(result.conflicts).toBe(1)
    expect(bulkPutCalls.flatMap((x) => x.rows)).toEqual([])
  })

  it('does not overwrite locally parked failed writes on a server pull', async () => {
    pullData.patients = [
      { id: 'p1', clinic_id: CLINIC_ID, allergies: 'server-stale', updated_at: '2026-10-29T11:00:00Z' },
    ]
    queue.push(
      entry({
        id: 1,
        table_name: 'patients',
        record_id: 'p1',
        operation: 'update',
        failed: true,
        data: { clinic_id: CLINIC_ID, allergies: 'local-unsent' },
      })
    )
    await (
      await isolatedSyncNow()
    )()
    expect(bulkPutCalls.flatMap((x) => x.rows)).toEqual([])
  })

  it('rechecks the boundary timestamp so late rows with the same timestamp arrive', async () => {
    pullData.patients = [{ id: 'a', clinic_id: CLINIC_ID, updated_at: '2026-10-29T11:00:00Z' }]
    const tick = await isolatedSyncNow()
    await tick()
    pullData.patients.push({ id: 'b', clinic_id: CLINIC_ID, updated_at: '2026-10-29T11:00:00Z' })
    await tick()
    expect(bulkPutCalls.flatMap((x) => x.rows).some((r) => r.id === 'b')).toBe(true)
  })

  it('blocks new sync runs throughout serialized backup maintenance', async () => {
    vi.resetModules()
    const { withSyncPaused, syncNow: tick } = await import('./sync')
    let release!: () => void
    const barrier = new Promise<void>((resolve) => {
      release = resolve
    })
    const events: string[] = []
    const first = withSyncPaused(async () => {
      events.push('first')
      await barrier
      events.push('first-done')
    })
    const second = withSyncPaused(async () => {
      events.push('second')
    })
    await Promise.resolve()
    await Promise.resolve()
    expect((await tick()).success).toBe(false)
    expect(state.pullRequests).toEqual([])
    expect(events).toEqual(['first'])
    release()
    await Promise.all([first, second])
    expect(events).toEqual(['first', 'first-done', 'second'])
    expect((await tick()).success).toBe(true)
  })

  it('does not expose or discard another tenants failed queue entry', async () => {
    vi.resetModules()
    const { getFailedSyncEntries, discardFailedEntry } = await import('./sync')
    queue.push(entry({ id: 1, table_name: 'patients', failed: true, data: { clinic_id: 'other-clinic' } }))
    expect(await getFailedSyncEntries()).toEqual([])
    await expect(discardFailedEntry(1)).rejects.toThrow()
    expect(deleted).toEqual([])
  })
  it('lets only the original cache identity review unknown legacy entries, never retry or send them', async () => {
    vi.resetModules()
    const { getFailedSyncEntries, retryFailedEntry, retryAllFailedEntries, discardFailedEntry } = await import('./sync')
    const unknown = {
      id: 1,
      table_name: 'patients',
      record_id: 'missing',
      operation: 'delete',
      data: {},
      failed: true,
      created_at: 1,
      retry_count: 0,
    }
    queue.push(unknown)
    expect(await getFailedSyncEntries()).toEqual([])
    await expect(discardFailedEntry(1)).rejects.toThrow()
    localStorage.setItem('minadent_cache_owner', JSON.stringify(state.principal))
    expect(await getFailedSyncEntries()).toEqual([unknown])
    await expect(retryFailedEntry(1)).rejects.toThrow()
    await retryAllFailedEntries()
    expect(upserted).toEqual([])
    expect(updateCalls).toEqual([])
    expect(deleted).toEqual([])
    expect(unknown.failed).toBe(true)
    await discardFailedEntry(1)
    expect(deleted).toEqual([1])
  })
  it('re-reads a server row skipped behind a failed edit after that edit is discarded', async () => {
    vi.resetModules()
    const { syncNow: tick, discardFailedEntry } = await import('./sync')
    pullData.patients = [
      { id: 'p1', clinic_id: CLINIC_ID, updated_at: '2026-10-29T10:00:00Z', allergies: 'server-truth' },
      { id: 'p2', clinic_id: CLINIC_ID, updated_at: '2026-10-29T12:00:00Z' },
    ]
    queue.push(entry({ id: 1, table_name: 'patients', record_id: 'p1', failed: true }))
    await tick()
    expect(bulkPutCalls.flatMap((x) => x.rows).some((row) => row.id === 'p1')).toBe(false)
    await discardFailedEntry(1)
    expect(state.syncMeta[`${CLINIC_ID}:patients`].last_sync_at).toBe('')
    // This queue double records deletion without removing entries itself.
    queue.length = 0
    await tick()
    expect(bulkPutCalls.flatMap((x) => x.rows).some((row) => row.allergies === 'server-truth')).toBe(true)
  })
})

it('MD-SYNC-067 a refresh requested after a table was read must see a later server row', async () => {
  const refreshNow = await isolatedSyncNow()
  let release!: () => void
  let reached!: () => void
  const blocked = new Promise<void>((resolve) => {
    release = resolve
  })
  const read = new Promise<void>((resolve) => {
    reached = resolve
  })
  state.pullData.patients = [{ id: 'old', clinic_id: state.CLINIC_ID, updated_at: '2026-11-01T10:00:00Z' }]
  let first = true
  state.afterBulkPut = async (table) => {
    if (table === 'patients' && first) {
      first = false
      reached()
      await blocked
    }
  }
  const original = refreshNow()
  await read
  state.pullData.patients.push({ id: 'late', clinic_id: state.CLINIC_ID, updated_at: '2026-11-01T10:00:01Z' })
  const refresh = refreshNow()
  release()
  await Promise.all([original, refresh])
  expect(
    state.bulkPutCalls.some((call) => call.table === 'patients' && call.rows.some((row) => row.id === 'late'))
  ).toBe(true)
})
