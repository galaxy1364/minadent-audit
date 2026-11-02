import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
const dir = 'audit-output/role-workflows-2026-11-02/'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
const fixture = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local only')
const adminHeaders = { apikey: cfg.service, Authorization: 'Bearer ' + cfg.service }
const foreign = cfg.accounts.find(
  (a) => a.role === 'owner' && a.is_active !== false && a.clinic_id !== fixture.clinicId
)
const targetResponse = await fetch(cfg.url + `/rest/v1/patients?clinic_id=eq.${foreign.clinic_id}&select=id&limit=1`, {
  headers: adminHeaders,
})
const targets = await targetResponse.json()
if (!targetResponse.ok || targets.length !== 1) throw Error('Foreign synthetic fixture required')
const a = fixture.accounts.find((a) => a.role === 'accountant')
const login = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
  method: 'POST',
  headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: a.email, password: a.password }),
})
const session = await login.json()
if (!login.ok || !session.access_token) throw Error('Accountant login failed')
const results = []
for (const [id, clinicId] of [
  ['MD-FIN-WRITE-BOUNDARY-001', fixture.clinicId],
  ['MD-FIN-WRITE-BOUNDARY-002', foreign.clinic_id],
]) {
  const recordId = crypto.randomUUID()
  const r = await fetch(cfg.url + '/rest/v1/payments', {
    method: 'POST',
    headers: { apikey: cfg.anon, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: recordId,
      clinic_id: clinicId,
      patient_id: targets[0].id,
      amount: 1,
      status: 'completed',
      payment_method: 'cash',
      payment_date: '2026-11-02',
      notes: 'SYNTHETIC denied foreign-reference probe',
    }),
  })
  const rejection = await r.json()
  const check = await fetch(cfg.url + '/rest/v1/payments?id=eq.' + recordId + '&select=id', { headers: adminHeaders })
  const saved = await check.json()
  const expectedRejection =
    clinicId === fixture.clinicId
      ? r.status === 400 && rejection.code === '23514' && /another clinic/.test(rejection.message)
      : r.status === 403 && rejection.code === '42501'
  results.push({
    id,
    status: expectedRejection && check.ok && saved.length === 0 ? 'passed' : 'failed',
    observed: { http: r.status, databaseCode: rejection.code, persistedRows: saved.length },
    scope:
      clinicId === fixture.clinicId
        ? 'Own-clinic receipt referencing foreign-clinic patient'
        : 'Spoofed foreign clinic on receipt',
  })
}
fs.writeFileSync(
  dir + 'write-boundary.json',
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      environment: 'Actual local accountant Auth/API, synthetic fixtures; independent administrator readback',
      results,
    },
    null,
    2
  )
)
console.log(results)
if (results.some((r) => r.status !== 'passed')) process.exitCode = 1
