import fs from 'node:fs'
import path from 'node:path'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local only')
const a = f.accounts[0]
const login = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
  method: 'POST',
  headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: a.email, password: a.password }),
})
const session = await login.json()
const ids = new Set(),
  pages = []
let cursor = null
for (let page = 0; page < 101; page++) {
  const q = new URLSearchParams({
    select: 'id,updated_at',
    clinic_id: 'eq.' + f.clinicId,
    order: 'updated_at.asc,id.asc',
    limit: '500',
  })
  if (cursor)
    q.set('or', `(updated_at.gt.${cursor.updated_at},and(updated_at.eq.${cursor.updated_at},id.gt.${cursor.id}))`)
  const start = performance.now()
  const r = await fetch(cfg.url + '/rest/v1/patients?' + q, {
    headers: { apikey: cfg.anon, Authorization: 'Bearer ' + session.access_token },
    signal: AbortSignal.timeout(15000),
  })
  const rows = await r.json()
  pages.push({
    page,
    http: r.status,
    count: Array.isArray(rows) ? rows.length : null,
    durationMs: Math.round(performance.now() - start),
    errorCode: rows?.code,
  })
  if (!r.ok || !Array.isArray(rows)) break
  for (const row of rows) ids.add(row.id)
  if (rows.length < 500) break
  cursor = rows.at(-1)
}
const report = {
  executedAt: new Date().toISOString(),
  id: 'MD-VOLUME-API-KEYSET-001',
  status: ids.size === 50000 && pages.every((p) => p.http === 200) ? 'passed' : 'failed',
  uniquePatients: ids.size,
  pages,
}
fs.writeFileSync('audit-output/local-volume-2026-11-01/patient-keyset.json', JSON.stringify(report, null, 2))
console.log({ status: report.status, uniquePatients: ids.size, pages: pages.length, lastPage: pages.at(-1) })
if (report.status !== 'passed') process.exitCode = 1
