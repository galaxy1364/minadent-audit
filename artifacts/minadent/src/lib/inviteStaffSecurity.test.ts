// @vitest-environment node
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import { stripTypeScriptTypes } from 'node:module'

interface InviteOptions {
  active?: boolean
  authenticated?: boolean
  role?: string
  bodyClinic?: string | null
  staffId?: string
  doctorId?: string
  staffClinic?: string
  doctorClinic?: string
  insertFails?: boolean
}

async function invokeInvite(options: InviteOptions = {}, handlerSource?: string) {
  let handler!: (request: Request) => Promise<Response>
  const created: unknown[] = []
  const inserted: Record<string, unknown>[] = []
  const deleted: string[] = []
  const caller = {
    id: 'owner-A',
    role: options.role ?? 'owner',
    clinic_id: 'clinic-A',
    is_active: options.active !== false,
  }
  const rows: Record<string, Record<string, unknown>[]> = {
    users: [caller],
    staff: [{ id: 'staff-A', clinic_id: options.staffClinic ?? 'clinic-A' }],
    doctors: [{ id: 'doctor-A', clinic_id: options.doctorClinic ?? 'clinic-A' }],
  }
  const admin = {
    from(table: string) {
      const filters: [string, unknown][] = []
      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => {
          filters.push([key, value])
          return query
        },
        maybeSingle: async () => ({
          data: (rows[table] ?? []).find((row) => filters.every(([key, value]) => row[key] === value)) ?? null,
          error: null,
        }),
        insert: async (row: Record<string, unknown>) => {
          inserted.push(row)
          return { error: options.insertFails ? { message: 'profile unavailable' } : null }
        },
      }
      return query
    },
    auth: {
      admin: {
        createUser: async (input: unknown) => {
          created.push(input)
          return { data: { user: { id: 'created-user' } }, error: null }
        },
        deleteUser: async (id: string) => {
          deleted.push(id)
          return { error: null }
        },
      },
    },
  }
  const source =
    handlerSource ??
    fs.readFileSync(path.resolve(import.meta.dirname, '../../supabase/functions/invite-staff/index.ts'), 'utf8')
  vm.runInNewContext(stripTypeScriptTypes(source.replace(/^import.*;\r?\n/gm, '')), {
    console,
    Request,
    Response,
    Deno: {
      env: { get: (key: string) => (key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'service-role' : 'test') },
      serve: (callback: typeof handler) => {
        handler = callback
      },
    },
    createClient: (_url: string, key: string) =>
      key === 'service-role'
        ? admin
        : {
            auth: {
              getUser: async () => ({
                data: { user: options.authenticated === false ? null : { id: caller.id } },
                error: null,
              }),
            },
          },
  })
  const body: Record<string, unknown> = {
    email: 'staff@example.test',
    password: 'test-password-long',
    full_name: 'Audit Staff',
    access_role: options.doctorId ? 'doctor' : 'assistant',
    staff_id: options.staffId,
    doctor_id: options.doctorId,
  }
  if (options.bodyClinic !== null) body.clinic_id = options.bodyClinic ?? 'clinic-A'
  const response = await handler(
    new Request('https://audit.invalid/invite-staff', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-user', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  )
  return { status: response.status, body: await response.json(), created, inserted, deleted }
}

describe('invite-staff privileged server boundary', () => {
  it('rejects a body clinic different from the authenticated owner before account creation', async () => {
    const result = await invokeInvite({ bodyClinic: 'clinic-B' })
    expect(result.status).toBe(403)
    expect(result.created).toEqual([])
    expect(result.inserted).toEqual([])
  })
  it('rejects an inactive owner before account creation', async () => {
    const result = await invokeInvite({ active: false })
    expect(result.status).toBe(403)
    expect(result.created).toEqual([])
    expect(result.inserted).toEqual([])
  })
  it.each([
    { staffId: 'staff-A', staffClinic: 'clinic-B' },
    { doctorId: 'doctor-A', doctorClinic: 'clinic-B' },
    { staffId: 'missing-staff' },
    { doctorId: 'missing-doctor' },
  ])('rejects foreign or missing linked identity %j', async (options) => {
    const result = await invokeInvite(options)
    expect(result.status).toBe(403)
    expect(result.created).toEqual([])
    expect(result.inserted).toEqual([])
  })
  it.each([
    { authenticated: false, expected: 401 },
    { role: 'receptionist', expected: 403 },
  ])('refuses an unauthorized caller %j', async ({ expected, ...options }) => {
    const result = await invokeInvite(options)
    expect(result.status).toBe(expected)
    expect(result.created).toEqual([])
  })
  it.each([{ bodyClinic: 'clinic-A' }, { bodyClinic: null }])(
    'uses the active owners own clinic with validated staff and doctor links %j',
    async (options) => {
      const result = await invokeInvite({ ...options, staffId: 'staff-A', doctorId: 'doctor-A' })
      expect(result.status).toBe(200)
      expect(result.created).toHaveLength(1)
      expect(result.inserted).toEqual([
        expect.objectContaining({
          id: 'created-user',
          clinic_id: 'clinic-A',
          staff_id: 'staff-A',
          doctor_id: 'doctor-A',
          role: 'doctor',
          is_active: true,
        }),
      ])
      expect(result.deleted).toEqual([])
    }
  )
  it('removes the newly created auth identity if profile persistence fails', async () => {
    const result = await invokeInvite({ insertFails: true })
    expect(result.status).toBe(400)
    expect(result.created).toHaveLength(1)
    expect(result.deleted).toEqual(['created-user'])
  })
})
