import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
const maxActors = Number(process.env.VOLUME_ACTORS || 32)
if (![32, 64].includes(maxActors)) throw Error('Unexpected task concurrency ceiling')
const out = `audit-output/local-volume-2026-11-01/full-table-load${maxActors === 32 ? '' : '-' + maxActors}.json`
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
const fixture = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
if (cfg.url !== 'http://127.0.0.1:54321' || !/^[a-f0-9-]{36}$/.test(fixture.clinicId))
  throw Error('Prepared local clinic only')
const source = fs.readFileSync('artifacts/minadent/src/lib/db.ts', 'utf8')
const block = source.match(/export const TABLE_NAMES = \[([\s\S]*?)\]/)?.[1]
if (!block) throw Error('Cannot identify actual app sync table list')
const tables = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
if (tables.length < 40) throw Error('Unexpected sync table scope')
const accounts = fixture.accounts.slice(0, maxActors)
if (accounts.length !== maxActors) throw Error('Not enough distinct Auth accounts prepared')
const sessions = []
for (const a of accounts) {
  const r = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: a.email, password: a.password }),
    signal: AbortSignal.timeout(15000),
  })
  const data = await r.json()
  if (!r.ok || !data.access_token) throw Error('Local account login failed')
  sessions.push({ ...a, token: data.access_token })
}
const expectedByRole = {}
for (const role of new Set(accounts.map((a) => a.role))) {
  const a = accounts.find((a) => a.role === role)
  const claims = JSON.stringify({ sub: a.id, role: 'authenticated' })
  const terms = tables
    .map((t) => `select '${t}'::text as name,count(*) as n from public.${t} where clinic_id='${fixture.clinicId}'`)
    .join(' union all ')
  const sql = `begin;set local statement_timeout='90s';set local role authenticated;select set_config('request.jwt.claims','${claims}',true);select json_object_agg(name,n) from(${terms})x;rollback;`
  const text = execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_minadent',
      'psql',
      '-X',
      '-q',
      '-A',
      '-t',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: sql, encoding: 'utf8' }
  )
  expectedByRole[role] = JSON.parse(text.trim().split('\n').at(-1))
}
const stages = []
const percentile = (v, p) => v[Math.min(v.length - 1, Math.ceil(v.length * p) - 1)]
for (const concurrency of [1, 4, 8, 16, 32, 64].filter((n) => n <= maxActors)) {
  const freeBeforeMB = Math.round(os.freemem() / 1024 ** 2)
  if (freeBeforeMB < 900) {
    stages.push({ concurrency, status: 'blocked', reason: 'Under 900 MB free machine memory', freeBeforeMB })
    break
  }
  const samples = [],
    actors = []
  const started = performance.now()
  await Promise.all(
    sessions.slice(0, concurrency).map(async (a, actor) => {
      const actorStart = performance.now()
      const counts = {}
      let failures = 0
      try {
        for (const table of tables) {
          const ids = new Set()
          let cursor = null
          for (let page = 0; page < 150; page++) {
            if (os.freemem() < 600 * 1024 ** 2) throw Error('Memory safety floor reached')
            const query = new URLSearchParams({
              select: '*',
              clinic_id: 'eq.' + fixture.clinicId,
              order: 'id.asc',
              limit: '500',
            })
            if (cursor) query.set('id', 'gt.' + cursor)
            const start = performance.now()
            const r = await fetch(cfg.url + '/rest/v1/' + table + '?' + query, {
              headers: { apikey: cfg.anon, Authorization: 'Bearer ' + a.token },
              signal: AbortSignal.timeout(10000),
            })
            const rows = await r.json()
            const passed =
              r.status === 200 &&
              Array.isArray(rows) &&
              rows.every((row) => row.clinic_id === fixture.clinicId && !ids.has(row.id))
            samples.push({
              actor,
              role: a.role,
              table,
              http: r.status,
              durationMs: Math.round((performance.now() - start) * 10) / 10,
              rows: Array.isArray(rows) ? rows.length : null,
              status: passed ? 'passed' : 'failed',
              errorCode: rows?.code,
            })
            if (!passed) {
              failures++
              break
            }
            for (const row of rows) ids.add(row.id)
            if (rows.length < 500) break
            if (page === 149) throw Error('Unexpected page cap')
            cursor = rows.at(-1).id
          }
          counts[table] = ids.size
          if (ids.size !== expectedByRole[a.role][table]) failures++
        }
      } catch (e) {
        failures++
        samples.push({
          actor,
          role: a.role,
          status: 'failed',
          error: e.name,
          message: e.message.includes('Memory') ? 'Memory safety floor reached' : 'Request or read failed',
          durationMs: 0,
        })
      }
      actors.push({
        actor,
        role: a.role,
        status: failures ? 'failed' : 'passed',
        failures,
        counts,
        durationMs: Math.round(performance.now() - actorStart),
      })
    })
  )
  const times = samples
    .filter((s) => s.durationMs > 0)
    .map((s) => s.durationMs)
    .sort((a, b) => a - b)
  const errors = samples.filter((s) => s.status === 'failed').length
  const stage = {
    id: 'MD-VOLUME-FULL-TABLE-LOAD-001',
    concurrency,
    status:
      errors === 0 && actors.every((a) => a.status === 'passed') && percentile(times, 0.95) < 2000
        ? 'passed'
        : 'failed',
    requests: samples.length,
    errors,
    p50Ms: percentile(times, 0.5),
    p95Ms: percentile(times, 0.95),
    p99Ms: percentile(times, 0.99),
    stageDurationMs: Math.round(performance.now() - started),
    freeBeforeMB,
    freeAfterMB: Math.round(os.freemem() / 1024 ** 2),
    actors,
    samples,
  }
  stages.push(stage)
  fs.writeFileSync(
    out,
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment:
          'Real local Auth and complete SELECT * paginated reads of actual application sync tables, separate account per worker',
        scope:
          'API full-table read capacity, ID keyset order. Not browser rendering, exact app timestamp cursors, financial writes, WebSocket capacity, endurance or hosted-server acceptance',
        tables,
        expectedByRole,
        stages,
      },
      null,
      2
    )
  )
  console.log({
    concurrency,
    status: stage.status,
    requests: stage.requests,
    errors,
    actorsFailed: actors.filter((a) => a.status === 'failed').length,
    p95Ms: stage.p95Ms,
    p99Ms: stage.p99Ms,
    durationMs: stage.stageDurationMs,
    freeAfterMB: stage.freeAfterMB,
  })
  if (errors > samples.length * 0.05 || stage.freeAfterMB < 900) break
}
if (stages.some((s) => s.status !== 'passed')) process.exitCode = 1
