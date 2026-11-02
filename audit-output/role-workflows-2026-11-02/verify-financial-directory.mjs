import fs from 'node:fs'
import path from 'node:path'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
const fixture = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local server only')
const phase = process.argv[2] || 'red'
const results = []
const login = async (a) => {
  const r = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: a.email, password: a.password }),
  })
  const body = await r.json()
  if (!r.ok || !body.access_token) throw Error('Fixture login failed')
  return body.access_token
}
const request = async (token, body) => {
  const r = await fetch(cfg.url + '/rest/v1/rpc/billing_patient_directory', {
    method: 'POST',
    headers: {
      apikey: cfg.anon,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  return { http: r.status, body: await r.json() }
}
const record = (id, ok, observed) => results.push({ id, status: ok ? 'passed' : 'failed', observed })
try {
  const token = await login(fixture.accounts.find((a) => a.role === 'accountant'))
  const first = await request(token, { p_after: null, p_limit: 500 })
  record('MD-FIN-DIR-SERVER-001', first.http === 200 && first.body.length === 500, {
    http: first.http,
    rows: Array.isArray(first.body) ? first.body.length : 0,
  })
  if (first.http !== 200) throw Error('Financial directory unavailable')
  const fields = [
    'id',
    'clinic_id',
    'first_name',
    'last_name',
    'file_number',
    'is_active',
    'treatment_cost',
    'implant_cost',
    'implant_paid',
  ].sort()
  record(
    'MD-FIN-DIR-SERVER-002',
    first.body.every(
      (r) => JSON.stringify(Object.keys(r).sort()) === JSON.stringify(fields) && r.clinic_id === fixture.clinicId
    ),
    { allowedFieldsOnly: true, checkedRows: first.body.length }
  )
  const ids = new Set(first.body.map((r) => r.id))
  const next = await request(token, { p_after: first.body.at(-1).id, p_limit: 500 })
  record(
    'MD-FIN-DIR-SERVER-003',
    next.http === 200 && next.body.length === 500 && next.body.every((r) => !ids.has(r.id)),
    { http: next.http, rows: next.body.length }
  )
  const clamp = await request(token, { p_limit: 100000 })
  record('MD-FIN-DIR-SERVER-004', clamp.http === 200 && clamp.body.length === 500, {
    requested: 100000,
    returned: clamp.body.length,
  })
  const anon = await request(null, {})
  record('MD-FIN-DIR-SERVER-005', [401, 403].includes(anon.http), { http: anon.http })
  for (const role of ['doctor', 'lab_technician']) {
    const denied = await request(await login(fixture.accounts.find((a) => a.role === role)), {})
    record('MD-FIN-DIR-SERVER-' + role.toUpperCase(), denied.http === 403, { http: denied.http })
  }
  const inactive = cfg.accounts.find((a) => a.is_active === false)
  if (!inactive) throw Error('Inactive fixture missing')
  const disabled = await request(await login(inactive), {})
  record('MD-FIN-DIR-SERVER-008', disabled.http === 403, { http: disabled.http })
  const foreign = cfg.accounts.find(
    (a) => a.role === 'owner' && a.is_active !== false && a.clinic_id !== fixture.clinicId
  )
  const other = await request(await login(foreign), {})
  record(
    'MD-FIN-DIR-SERVER-009',
    other.http === 200 && other.body.every((r) => r.clinic_id === foreign.clinic_id && !ids.has(r.id)),
    {
      http: other.http,
      onlyOwnClinic: other.http === 200 && other.body.every((r) => r.clinic_id === foreign.clinic_id),
    }
  )
  const direct = await fetch(cfg.url + '/rest/v1/patients?select=id&limit=1', {
    headers: { apikey: cfg.anon, Authorization: 'Bearer ' + token },
  })
  const directRows = await direct.json()
  record('MD-FIN-DIR-SERVER-010', direct.ok && Array.isArray(directRows) && directRows.length === 0, {
    http: direct.status,
    clinicalRowsVisible: Array.isArray(directRows) ? directRows.length : -1,
  })
} catch (e) {
  results.push({ id: 'MD-FIN-DIR-SERVER-LOOP', status: 'failed', observed: e.message })
} finally {
  fs.writeFileSync(
    `audit-output/role-workflows-2026-11-02/server-${phase}.json`,
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Actual local Auth/PostgREST; synthetic fixtures; no API stubs or clinic-data writes',
        results,
      },
      null,
      2
    )
  )
  console.log(results)
  if (results.some((r) => r.status !== 'passed')) process.exitCode = 1
}
