import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const dir = 'audit-output/local-volume-2026-11-01/'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
const fixture = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
if (cfg.url !== 'http://127.0.0.1:54321' || !fixture.seeded)
  throw Error('Only the prepared local volume fixture is authorized')
const tokens = []
for (const a of fixture.accounts) {
  const r = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: a.email, password: a.password }),
    signal: AbortSignal.timeout(15000),
  })
  const data = await r.json()
  if (!r.ok || !data.access_token) throw Error('Independent local account login failed')
  tokens.push({ role: a.role, token: data.access_token })
}
const stages = []
function percentile(values, p) {
  return values[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)]
}
for (const concurrency of [1, 4, 8, 16, 32]) {
  const freeBeforeMB = Math.round(os.freemem() / 1024 ** 2)
  if (freeBeforeMB < 700) {
    stages.push({
      id: 'MD-VOLUME-API-CONCURRENCY-001',
      concurrency,
      status: 'blocked',
      reason: 'Machine free memory under 700 MB safety floor',
      freeBeforeMB,
    })
    break
  }
  const samples = []
  const started = performance.now()
  // Each worker has a different actual Auth account and sequential requests.
  await Promise.all(
    tokens.slice(0, concurrency).map(async (a, actor) => {
      for (let i = 0; i < 20; i++) {
        const reminders = i % 2 === 0
        const table = reminders ? 'manual_reminders' : 'patients'
        // Existing table policy: patients requires /patients; manual_reminders
        // requires /treatments. Lab/finance use generated reminders from their
        // own modules, not unrestricted manual clinical follow-up records.
        const canRead = ['owner', 'doctor', 'receptionist', 'assistant'].includes(a.role)
        const select = reminders ? 'id,clinic_id,title' : 'id,clinic_id,file_number'
        const route = `/rest/v1/${table}?select=${select}&order=id.asc&limit=20`
        const start = performance.now()
        try {
          const r = await fetch(cfg.url + route, {
            headers: { apikey: cfg.anon, Authorization: 'Bearer ' + a.token },
            signal: AbortSignal.timeout(10000),
          })
          const rows = await r.json()
          const good =
            r.status === 200 &&
            Array.isArray(rows) &&
            rows.length === (canRead ? 20 : 0) &&
            rows.every((row) => row.clinic_id === fixture.clinicId)
          samples.push({
            actor,
            role: a.role,
            table,
            http: r.status,
            durationMs: Math.round((performance.now() - start) * 10) / 10,
            status: good ? 'passed' : 'failed',
            rows: Array.isArray(rows) ? rows.length : null,
            foreignRowsExposed: Array.isArray(rows) && rows.some((row) => row.clinic_id !== fixture.clinicId),
          })
        } catch (e) {
          samples.push({
            actor,
            role: a.role,
            table,
            durationMs: Math.round(performance.now() - start),
            status: 'failed',
            error: e.name,
          })
        }
      }
    })
  )
  const times = samples.map((s) => s.durationMs).sort((a, b) => a - b)
  const failures = samples.filter((s) => s.status === 'failed').length
  const durationMs = Math.round(performance.now() - started)
  const stage = {
    id: 'MD-VOLUME-API-CONCURRENCY-001',
    concurrency,
    actualIndependentAccounts: concurrency,
    status: failures === 0 && percentile(times, 0.95) < 2000 ? 'passed' : 'failed',
    expected:
      'Zero wrong counts/foreign rows/request failures under existing table authorization (/patients and /treatments respectively); API p95 below 2 seconds for the two selected read routes',
    requests: samples.length,
    failures,
    p50Ms: percentile(times, 0.5),
    p95Ms: percentile(times, 0.95),
    p99Ms: percentile(times, 0.99),
    durationMs,
    requestsPerSecond: Math.round((samples.length * 1000) / durationMs),
    freeBeforeMB,
    freeAfterMB: Math.round(os.freemem() / 1024 ** 2),
    samples,
  }
  stages.push(stage)
  fs.writeFileSync(
    dir + 'authenticated-load.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment:
          'Actual local Auth/REST/Postgres with 50k patient SQL fixture and 5k reminders; independent account per worker',
        scope:
          'Two paginated read routes only; not full interactive browser sessions, writes, hosted load or sustained endurance',
        accountLogins: tokens.length,
        stages,
      },
      null,
      2
    )
  )
  console.log({
    concurrency,
    requests: stage.requests,
    status: stage.status,
    failures,
    p95Ms: stage.p95Ms,
    p99Ms: stage.p99Ms,
    freeAfterMB: stage.freeAfterMB,
  })
  if (failures > samples.length * 0.1 || stage.freeAfterMB < 700) break
}
if (stages.some((s) => s.status !== 'passed')) process.exitCode = 1
