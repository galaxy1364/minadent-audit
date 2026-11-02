import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw new Error('Only the existing local test server is authorized')
const results = []
const stamp = new Date().toISOString().replaceAll(':', '-')
const output = `audit-output/local-volume-2026-11-01/local-patient-actions-${stamp}.json`
const expectedAccess = {
  owner: true,
  doctor: true,
  receptionist: true,
  assistant: true,
  lab_technician: false,
  accountant: false,
  inactive: false,
}
const tokens = new Map()
async function request(route, token, method = 'GET', body, service = false) {
  const key = service ? cfg.service : cfg.anon
  const r = await fetch(cfg.url + route, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token || key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  return { status: r.status, data: await r.json().catch(() => null) }
}
function check(action, actor, passed, observed) {
  results.push({ id: `MD-LOCAL-PAT-${action}`, actor, status: passed ? 'passed' : 'failed', observed })
}
try {
  for (const a of cfg.accounts) {
    const r = await request('/auth/v1/token?grant_type=password', null, 'POST', {
      email: a.email,
      password: a.password,
    })
    if (r.status !== 200 || !r.data.access_token) throw Error(`Independent login failed: ${a.case}`)
    tokens.set(a.case, r.data.access_token)
  }
  const owner = cfg.accounts.find((a) => a.case === 'owner')
  const foreign = cfg.accounts.find((a) => a.case === 'foreign_owner')
  for (const [actor, allowed] of Object.entries(expectedAccess)) {
    const id = crypto.randomUUID()
    const route = `/rest/v1/patients?id=eq.${id}`
    // Owner establishes an isolated record even for a denied actor; no existing record is touched.
    const seed = await request('/rest/v1/patients', tokens.get('owner'), 'POST', {
      id,
      clinic_id: owner.clinic_id,
      first_name: 'SYNTHETIC',
      last_name: 'ROLE ACTION TEST',
      file_number: `QA-ACT-${id}`,
    })
    if (seed.status !== 201) throw Error('Owner fixture could not be created')
    const readback = () => request(route + '&select=id,clinic_id,notes,is_active', null, 'GET', undefined, true)
    const read = await request(route + '&select=id', tokens.get(actor))
    check('READ-001', actor, read.status === 200 && read.data.length === (allowed ? 1 : 0), {
      http: read.status,
      rows: Array.isArray(read.data) ? read.data.length : null,
      expectedAllowed: allowed,
    })
    const insertId = crypto.randomUUID()
    const insert = await request('/rest/v1/patients', tokens.get(actor), 'POST', {
      id: insertId,
      clinic_id: owner.clinic_id,
      first_name: 'SYNTHETIC',
      last_name: 'INSERT TEST',
      file_number: `QA-ACT-${insertId}`,
    })
    const storedInsert = await request(`/rest/v1/patients?id=eq.${insertId}&select=id`, null, 'GET', undefined, true)
    check(
      'INSERT-001',
      actor,
      allowed
        ? insert.status === 201 && storedInsert.data.length === 1
        : insert.status === 403 && storedInsert.data.length === 0,
      { http: insert.status, independentlyStoredRows: storedInsert.data?.length, expectedAllowed: allowed }
    )
    const update = await request(route, tokens.get(actor), 'PATCH', { notes: 'SYNTHETIC ROLE EDIT' })
    let stored = await readback()
    check(
      'UPDATE-001',
      actor,
      update.status === 200 && stored.data?.[0]?.notes === (allowed ? 'SYNTHETIC ROLE EDIT' : null),
      {
        http: update.status,
        expectedAllowed: allowed,
        independentlyChanged: stored.data?.[0]?.notes === 'SYNTHETIC ROLE EDIT',
      }
    )
    const archive = await request(route, tokens.get(actor), 'PATCH', { is_active: false })
    stored = await readback()
    check('ARCHIVE-001', actor, archive.status === 200 && stored.data?.[0]?.is_active === !allowed, {
      http: archive.status,
      expectedAllowed: allowed,
      independentlyActive: stored.data?.[0]?.is_active,
    })
    const reassign = await request(route, tokens.get(actor), 'PATCH', { clinic_id: foreign.clinic_id })
    stored = await readback()
    check(
      'TENANT-001',
      actor,
      stored.data?.[0]?.clinic_id === owner.clinic_id &&
        (allowed ? reassign.status === 403 : reassign.status === 200 && reassign.data.length === 0),
      { http: reassign.status, clinicUnchanged: stored.data?.[0]?.clinic_id === owner.clinic_id }
    )
    const deletion = await request(route, tokens.get(actor), 'DELETE')
    stored = await readback()
    check('DELETE-001', actor, deletion.status === 200 && deletion.data.length === 0 && stored.data.length === 1, {
      http: deletion.status,
      independentlyPreserved: stored.data?.length === 1,
      expectation: 'No authenticated hard-delete policy; archive instead',
    })
    const beforeForeignEdit = stored
    const outsider = await request(route, tokens.get('foreign_owner'), 'PATCH', { notes: 'DENIED FOREIGN EDIT' })
    stored = await readback()
    const independentlyUnchanged =
      beforeForeignEdit.status === 200 &&
      stored.status === 200 &&
      Array.isArray(beforeForeignEdit.data) &&
      Array.isArray(stored.data) &&
      beforeForeignEdit.data.length === 1 &&
      stored.data.length === 1 &&
      beforeForeignEdit.data[0].id === id &&
      stored.data[0].id === id &&
      stored.data[0].notes === beforeForeignEdit.data[0].notes
    check(
      'FOREIGN-001',
      actor,
      outsider.status === 200 && Array.isArray(outsider.data) && outsider.data.length === 0 && independentlyUnchanged,
      { http: outsider.status, readbackHttp: stored.status, independentlyUnchanged }
    )
  }
} catch (e) {
  results.push({ id: 'MD-LOCAL-PAT-HARNESS-001', status: 'failed', observed: String(e).slice(0, 400) })
} finally {
  fs.writeFileSync(
    output,
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment: 'Actual local Auth/REST/Postgres, synthetic isolated records, no intercepted responses',
        expectation:
          'Explicit role fixture: four clinical roles allowed, lab/accountant/inactive denied; authenticated hard delete denied; tenant immutability enforced',
        limitations: 'One table; API authorization rather than all-role UI workflows; archive uses is_active',
        results,
      },
      null,
      2
    )
  )
  const counts = {
    passed: results.filter((r) => r.status === 'passed').length,
    failed: results.filter((r) => r.status === 'failed').length,
  }
  console.log({ output, ...counts, failures: results.filter((r) => r.status === 'failed') })
  if (counts.failed) process.exitCode = 1
}
