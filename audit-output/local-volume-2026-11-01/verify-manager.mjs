import fs from 'node:fs'
import path from 'node:path'
import { allowedPaths, getAllModulePaths } from '../../artifacts/minadent/src/lib/permissions.ts'
const dir = 'audit-output/local-volume-2026-11-01/'
const file = path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')
const f = JSON.parse(fs.readFileSync(file))
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local only')
const a = f.managerProbe
const headers = {
  apikey: cfg.service,
  Authorization: 'Bearer ' + cfg.service,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
}
const results = []
if (!f.managerReady) {
  const r = await fetch(cfg.url + '/rest/v1/users', {
    method: 'POST',
    headers,
    body: JSON.stringify({ id: a.id, clinic_id: f.clinicId, full_name: 'SYNTHETIC MANAGER PROBE', role: 'manager' }),
  })
  results.push({
    id: 'MD-ROLE-MANAGER-CREATE-001',
    status: r.status === 201 ? 'passed' : 'failed',
    observed: { http: r.status },
  })
  if (r.status !== 201) throw Error('Manager profile still rejected')
  f.managerReady = true
  f.accounts.push({ ...a, role: 'manager' })
  fs.writeFileSync(file, JSON.stringify(f))
}
const owner = f.accounts.find((a) => a.role === 'owner')
const ownerLogin = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
  method: 'POST',
  headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: owner.email, password: owner.password }),
})
const ownerSession = await ownerLogin.json()
if (!ownerLogin.ok || !ownerSession.access_token) throw Error('Test owner login failed')
const permissions = getAllModulePaths().map((module_path) => ({
  clinic_id: f.clinicId,
  role_key: 'manager',
  module_path,
  allowed: allowedPaths('manager').includes(module_path),
}))
const permissionSetup = await fetch(cfg.url + '/rest/v1/role_permissions?on_conflict=clinic_id,role_key,module_path', {
  method: 'POST',
  headers: {
    apikey: cfg.anon,
    Authorization: 'Bearer ' + ownerSession.access_token,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  },
  body: JSON.stringify(permissions),
})
if (!permissionSetup.ok) throw Error('Explicit test-owner manager permissions setup failed')
const login = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
  method: 'POST',
  headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: a.email, password: a.password }),
})
const session = await login.json()
results.push({
  id: 'MD-ROLE-MANAGER-AUTH-001',
  status: login.status === 200 && !!session.access_token ? 'passed' : 'failed',
  observed: { http: login.status },
})
for (const [module, expected] of [
  ['/staff', true],
  ['/personal-finance', false],
]) {
  const r = await fetch(cfg.url + '/rest/v1/rpc/has_module_permission', {
    method: 'POST',
    headers: { apikey: cfg.anon, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_module: module }),
  })
  const observed = await r.json()
  results.push({
    id: 'MD-ROLE-MANAGER-PERMISSION-001',
    module,
    status: r.status === 200 && observed === expected ? 'passed' : 'failed',
    expected,
    observed,
  })
}
const invalid = await fetch(cfg.url + '/rest/v1/users?id=eq.' + a.id, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ role: 'INVALID_TEST_ROLE' }),
})
const invalidBody = await invalid.json()
const read = await fetch(cfg.url + '/rest/v1/users?id=eq.' + a.id + '&select=role', { headers })
const stored = await read.json()
results.push({
  id: 'MD-ROLE-UNKNOWN-DENIED-001',
  status:
    invalid.status === 400 &&
    invalidBody.code === '23514' &&
    read.status === 200 &&
    stored.length === 1 &&
    stored[0].role === 'manager'
      ? 'passed'
      : 'failed',
  observed: { http: invalid.status, code: invalidBody.code, rolePreserved: stored?.[0]?.role === 'manager' },
})
if (stored?.[0]?.role !== 'manager')
  await fetch(cfg.url + '/rest/v1/users?id=eq.' + a.id, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ role: 'manager' }),
  })
fs.writeFileSync(
  dir + 'manager-profile-green.json',
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      environment:
        'Actual local Auth/API profile and module permission checks; synthetic manager; manager defaults explicitly configured by actual test owner',
      results,
      limitations:
        'Admin fixture provisioning, not invite-staff Edge Function acceptance. Original missing-manager-grants fixture failure retained separately.',
    },
    null,
    2
  )
)
console.log(results)
if (results.some((r) => r.status !== 'passed')) process.exitCode = 1
