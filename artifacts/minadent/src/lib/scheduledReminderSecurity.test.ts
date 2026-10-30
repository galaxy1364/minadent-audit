// @vitest-environment node
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import { webcrypto } from 'node:crypto'

const clinicA = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const clinicB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
function read(file: string) {
  return fs
    .readFileSync(path.resolve(import.meta.dirname, '../../supabase/functions', file), 'utf8')
    .replace(/^import\s+[\s\S]*?\sfrom\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(?=(?:async\s+)?(?:function|const|let|class|interface|type)\b)/g, '')
}
async function invoke(slug: string, options: { token?: string; allowed?: boolean } = { token: 'service' }) {
  const pushes: string[] = []
  const inserts: Array<{ table: string; row: any }> = []
  const budgets: any[] = []
  let providerCalls = 0
  let handler!: (request: Request) => Promise<Response>
  const rows: Record<string, any[]> = {
    appointments: [clinicA, clinicB].map((clinic_id, index) => ({
      id: `appointment-${index}`,
      clinic_id,
      start_time: '10:00',
      reminder_sent: false,
      patient: { id: `patient-${index}`, first_name: 'Audit', last_name: 'Fixture', phone: '09121234567' },
    })),
    manual_reminders: [
      {
        id: 'manual-A',
        clinic_id: clinicA,
        title: 'Audit',
        due_date: new Date().toISOString().slice(0, 10),
        status: 'pending',
        patient: { phone: '09121234567' },
      },
    ],
  }
  function query(table: string) {
    const filters: Array<[string, unknown]> = []
    const data = () =>
      (rows[table] || []).filter((row) => filters.every(([key, value]) => !(key in row) || row[key] === value))
    const q: any = {
      select: () => q,
      eq: (key: string, value: unknown) => {
        filters.push([key, value])
        return q
      },
      not: () => q,
      in: () => q,
      is: () => q,
      gte: () => q,
      lte: () => q,
      lt: () => q,
      or: () => q,
      update: () => q,
      insert: async (row: any) => {
        inserts.push({ table, row })
        return { error: null }
      },
      maybeSingle: async () => ({ data: null, error: null }),
      then: (resolve: any) => resolve({ data: data(), error: null }),
    }
    return q
  }
  const client = {
    from: query,
    rpc: async (_name: string, args: any) => {
      budgets.push(args)
      return { data: options.allowed !== false, error: null }
    },
  }
  const context = vm.createContext({
    Request,
    Response,
    URLSearchParams,
    crypto: webcrypto,
    console,
    Deno: {
      env: {
        get: (key: string) =>
          (
            ({
              SUPABASE_SERVICE_ROLE_KEY: 'service',
              SUPABASE_URL: 'https://audit.invalid',
              KAVENEGAR_API_KEY: 'fixture-provider',
            }) as Record<string, string>
          )[key],
      },
      serve: (fn: typeof handler) => {
        handler = fn
      },
    },
    createClient: () => client,
    sendPushToClinic: async (_client: unknown, clinic: string) => {
      pushes.push(clinic)
      return { sent: 1, failed: 0 }
    },
    fetch: async () => {
      providerCalls++
      return new Response(JSON.stringify({ return: { status: 200 }, entries: [{ messageid: 1 }] }))
    },
  })
  vm.runInContext(stripTypeScriptTypes(read('_shared/authorize.ts')), context)
  vm.runInContext(stripTypeScriptTypes(read(`${slug}/index.ts`)), context)
  const response = await handler(
    new Request('https://audit.invalid', {
      method: 'POST',
      headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
    })
  )
  return { status: response.status, body: await response.json(), pushes, inserts, budgets, providerCalls }
}
describe('scheduled reminder tenant and dispatch boundaries', () => {
  it('targets staff pushes and SMS logs to each appointments own clinic', async () => {
    const result = await invoke('send-daily-reminders')
    expect(result.status).toBe(200)
    expect(result.pushes).toEqual([clinicA, clinicB])
    expect(result.inserts.map((entry) => entry.row.clinic_id)).toEqual([clinicA, clinicB])
    expect(result.budgets.map((entry) => entry.p_clinic_id)).toEqual([clinicA, clinicB])
  })
  it('never reaches the SMS provider after a scheduled dispatch budget is denied', async () => {
    const result = await invoke('send-daily-reminders', { token: 'service', allowed: false })
    expect(result.providerCalls).toBe(0)
    expect(result.inserts.every((entry) => entry.row.status === 'failed')).toBe(true)
  })
  it('attributes clinical reminder logs and budgets to the scoped clinic', async () => {
    const result = await invoke('send-clinical-reminders')
    expect(result.status).toBe(200)
    expect(result.providerCalls).toBe(1)
    expect(result.inserts[0]?.row.clinic_id).toBe(clinicA)
    expect(result.budgets[0]?.p_clinic_id).toBe(clinicA)
  })
  it('rejects an untrusted caller before reading or sending', async () => {
    const result = await invoke('send-daily-reminders', {})
    expect(result.status).toBe(401)
    expect(result.providerCalls).toBe(0)
    expect(result.pushes).toEqual([])
  })
})
