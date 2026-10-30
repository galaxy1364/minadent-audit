// @vitest-environment node
import { describe, it, expect } from 'vitest'
import vm from 'node:vm'
import fs from 'node:fs'
import path from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import { webcrypto } from 'node:crypto'

function source(file: string): string {
  return fs
    .readFileSync(path.resolve(import.meta.dirname, '../../', file), 'utf8')
    .replace(/^import\s+[\s\S]*?\sfrom\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(?=(?:async\s+)?(?:function|const|let|class|interface|type)\b)/g, '')
}

async function invoke(
  fn: string,
  options: {
    token?: string
    inactive?: boolean
    allowed?: boolean
    rateAllowed?: boolean
    method?: string
    foreignAppointment?: boolean
    clinicId?: string
    body?: any
  } = {}
) {
  let handler: (req: Request) => Promise<Response>
  let providerCalls = 0
  let internalCalls = 0
  const pushes: Array<{ clinic: string; payload: any }> = []
  const inserts: Array<{ table: string; row: any }> = []
  const filters: Array<[string, unknown]> = []
  const rows: Record<string, any[]> = {
    users: [
      { id: 'user-A', clinic_id: options.clinicId || 'clinic-A', role: 'receptionist', is_active: !options.inactive },
    ],
    patients: [{ id: 'patient-A', clinic_id: 'clinic-A', phone: '09121234567' }],
    appointments: [
      {
        id: 'appt-A',
        clinic_id: options.foreignAppointment ? 'clinic-B' : 'clinic-A',
        patient_id: 'patient-A',
        date: '2026-10-29',
        start_time: '10:00',
        patient: { first_name: 'Audit', last_name: 'Patient', phone: '09121234567' },
      },
    ],
  }
  const query = (table: string) => {
    const ownFilters: Array<[string, unknown]> = []
    const data = () =>
      (rows[table] || []).filter((row) =>
        ownFilters.every(([key, value]) => (Array.isArray(value) ? value.includes(row[key]) : row[key] === value))
      )
    const q: any = {
      select: () => q,
      eq: (key: string, value: unknown) => {
        ownFilters.push([key, value])
        filters.push([key, value])
        return q
      },
      in: (key: string, value: unknown) => {
        ownFilters.push([key, value])
        return q
      },
      limit: () => q,
      maybeSingle: async () => ({ data: data()[0] || null, error: null }),
      single: async () => ({ data: data()[0] || null, error: null }),
      insert: async (row: any) => {
        inserts.push({ table, row })
        return { error: null }
      },
      update: () => q,
      then: (ok: any) => ok({ data: data(), error: null }),
    }
    return q
  }
  const admin = { from: query, rpc: async () => ({ data: options.rateAllowed !== false, error: null }) }
  const userClient = {
    from: query,
    auth: {
      getUser: async () => ({ data: { user: options.token === 'valid-user' ? { id: 'user-A' } : null }, error: null }),
    },
    rpc: async () => ({ data: options.allowed !== false, error: null }),
  }
  const globals: any = {
    Request,
    Response,
    URLSearchParams,
    URL,
    TextEncoder,
    crypto: webcrypto,
    console,
    btoa,
    Deno: {
      env: {
        get: (key: string) =>
          (
            ({
              SUPABASE_URL: 'https://audit.invalid',
              SUPABASE_ANON_KEY: 'anon-key',
              SUPABASE_SERVICE_ROLE_KEY: 'service-secret',
              KAVENEGAR_API_KEY: 'provider-secret',
            }) as any
          )[key],
      },
      serve: (fn: any) => {
        handler = fn
      },
    },
    createClient: (_url: string, key: string) => (key === 'service-secret' ? admin : userClient),
    sendPushToClinic: async (_client: unknown, clinic: string, payload: any) => {
      pushes.push({ clinic, payload })
      return { sent: 1, failed: 0 }
    },
    fetch: async (url: string) => {
      if (url.includes('/functions/v1/send-sms')) {
        internalCalls++
        return new Response(JSON.stringify({ success: true }))
      }
      providerCalls++
      return new Response(JSON.stringify({ return: { status: 200 }, entries: [{ messageid: 1 }] }))
    },
  }
  const context = vm.createContext(globals)
  const shared = path.resolve(import.meta.dirname, '../../supabase/functions/_shared/authorize.ts')
  if (fs.existsSync(shared))
    vm.runInContext(stripTypeScriptTypes(source('supabase/functions/_shared/authorize.ts')), context)
  vm.runInContext(stripTypeScriptTypes(source(`supabase/functions/${fn}/index.ts`)), context)
  const method = options.method || 'POST'
  const req = new Request('https://audit.invalid/' + fn, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}),
    },
    ...(method === 'POST'
      ? { body: JSON.stringify(options.body || { to: '09121234567', message: 'audit', appointmentId: 'appt-A' }) }
      : {}),
  })
  const response = await handler!(req)
  return {
    status: response.status,
    body: await response.json(),
    providerCalls,
    internalCalls,
    filters,
    inserts,
    pushes,
  }
}

describe('SMS server authorization and abuse boundaries', () => {
  it('rejects anonymous SMS before reaching a provider', async () => {
    const r = await invoke('send-sms')
    expect(r.status).toBe(401)
    expect(r.providerCalls).toBe(0)
  })
  it('rejects an inactive staff account', async () => {
    const r = await invoke('send-sms', { token: 'valid-user', inactive: true })
    expect(r.status).toBe(403)
    expect(r.providerCalls).toBe(0)
  })
  it('rejects a staff member without SMS module permission', async () => {
    const r = await invoke('send-sms', { token: 'valid-user', allowed: false })
    expect(r.status).toBe(403)
    expect(r.providerCalls).toBe(0)
  })
  it('sends for an authorized staff member only to a patient in their clinic', async () => {
    const r = await invoke('send-sms', { token: 'valid-user' })
    expect(r.status).toBe(200)
    expect(r.providerCalls).toBe(1)
    expect(r.filters).toContainEqual(['clinic_id', 'clinic-A'])
    expect(r.inserts.find((x) => x.table === 'sms_logs')?.row.clinic_id).toBe('clinic-A')
  })
  it('does not send to a recipient outside the authorized clinic', async () => {
    const r = await invoke('send-sms', { token: 'valid-user', body: { to: '09129999999', message: 'audit' } })
    expect(r.status).toBe(403)
    expect(r.providerCalls).toBe(0)
  })
  it('stops a rate-limited request before a provider call', async () => {
    const r = await invoke('send-sms', { token: 'valid-user', rateAllowed: false })
    expect(r.status).toBe(429)
    expect(r.providerCalls).toBe(0)
  })
  it('allows explicit trusted internal service calls with a clinic', async () => {
    const r = await invoke('send-sms', {
      token: 'service-secret',
      body: { clinic_id: 'clinic-A', to: '09121234567', message: 'audit' },
    })
    expect(r.status).toBe(200)
    expect(r.providerCalls).toBe(1)
    expect(JSON.stringify(r.body)).not.toContain('service-secret')
  })
  it('rejects anonymous appointment reminders before reading clinical data', async () => {
    const r = await invoke('send-appointment-reminder')
    expect(r.status).toBe(401)
    expect(r.internalCalls).toBe(0)
  })
  it('cannot trigger another clinics appointment reminder', async () => {
    const r = await invoke('send-appointment-reminder', { token: 'valid-user', foreignAppointment: true })
    expect(r.status).toBe(404)
    expect(r.internalCalls).toBe(0)
  })
  it('attributes reminder logs to the authorized clinic', async () => {
    const r = await invoke('send-appointment-reminder', { token: 'valid-user' })
    expect(r.status).toBe(200)
    expect(r.inserts.find((x) => x.table === 'notification_logs')?.row.clinic_id).toBe('clinic-A')
  })
  it('rejects non-POST dispatch methods', async () => {
    expect((await invoke('send-sms', { method: 'GET' })).status).toBe(405)
  })
  it('targets on-demand push to the active callers clinic', async () => {
    const result = await invoke('send-push', {
      token: 'valid-user',
      clinicId: 'clinic-B',
      body: { title: 'Audit', body: 'Fixture', url: '/#/reminders' },
    })
    expect(result.status).toBe(200)
    expect(result.pushes[0]?.clinic).toBe('clinic-B')
  })
  it('rejects inactive push callers before sending', async () => {
    const result = await invoke('send-push', {
      token: 'valid-user',
      inactive: true,
      body: { title: 'Audit', body: 'Fixture' },
    })
    expect(result.status).toBe(403)
    expect(result.pushes).toHaveLength(0)
  })
  it('bounds multilingual push payloads by UTF-8 bytes before sending', async () => {
    const result = await invoke('send-push', { token: 'valid-user', body: { title: 'Audit', body: 'ب'.repeat(1600) } })
    expect(result.status).toBe(400)
    expect(result.pushes).toHaveLength(0)
  })
  it.each(['https://audit.invalid', '//audit.invalid', '/\\audit.invalid'])(
    'rejects an external push navigation target %s',
    async (url) => {
      const result = await invoke('send-push', { token: 'valid-user', body: { title: 'Audit', body: 'Fixture', url } })
      expect(result.status).toBe(400)
      expect(result.pushes).toHaveLength(0)
    }
  )
})
