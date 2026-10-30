import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'
import path from 'node:path'

async function invite({ active = true, bodyClinic = 'clinic-A', staffClinic = 'clinic-A', doctorClinic = 'clinic-A', staffId, doctorId } = {}) {
  let handler, created = 0, inserted
  const admin = {
    from(table) {
      let selected = ''
      const q = {
        select(columns) { selected = columns; return q }, eq() { return q },
        maybeSingle: async () => ({ data: table === 'staff' ? { id: staffId, clinic_id: staffClinic } : table === 'doctors' ? { id: doctorId, clinic_id: doctorClinic } : selected.includes('role') ? { role: 'owner', clinic_id: 'clinic-A', is_active: active } : null }),
        insert: async row => { inserted = row; return { error: null } },
      }
      return q
    },
    auth: { admin: { createUser: async () => { created++; return { data: { user: { id: 'new-user' } } } }, deleteUser: async () => ({}) } },
  }
  let source = readFileSync(path.resolve(import.meta.dirname, '../supabase/functions/invite-staff/index.ts'), 'utf8')
  source = source.replace(/^import.*;\r?\n/gm, '')
  vm.runInNewContext(stripTypeScriptTypes(source), {
    console, Response,
    Deno: { env: { get: key => key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'service-role' : 'test' }, serve: fn => { handler = fn } },
    createClient: (_url, key) => key === 'service-role' ? admin : { auth: { getUser: async () => ({ data: { user: { id: 'owner-A' } } }) } },
  })
  const response = await handler(new Request('http://local/invite', { method: 'POST', headers: { Authorization: 'Bearer local-test', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'audit@example.test', password: 'long-test-password', full_name: 'Audit', access_role: doctorId ? 'doctor' : 'owner', clinic_id: bodyClinic, staff_id: staffId, doctor_id: doctorId }) }))
  return { response, created, inserted }
}

describe('invite-staff privileged boundary', () => {
  it('rejects an owner requesting a different clinic before creating an Auth user', async () => {
    const result = await invite({ bodyClinic: 'clinic-B' })
    expect(result.response.status).toBe(403)
    expect(result.created).toBe(0)
  })
  it('rejects a suspended owner', async () => {
    const result = await invite({ active: false })
    expect(result.response.status).toBe(403)
    expect(result.created).toBe(0)
  })
  it('rejects staff and doctor references owned by another clinic', async () => {
    for (const options of [{ staffId: 'staff-B', staffClinic: 'clinic-B' }, { doctorId: 'doctor-B', doctorClinic: 'clinic-B' }]) {
      const result = await invite(options)
      expect(result.response.status).toBe(403)
      expect(result.created).toBe(0)
    }
  })
  it('creates the profile only within the authenticated active owner clinic', async () => {
    const result = await invite()
    expect(result.response.status).toBe(200)
    expect(result.inserted.clinic_id).toBe('clinic-A')
  })
})
