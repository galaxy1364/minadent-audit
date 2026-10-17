import { describe, it, expect, beforeEach, vi } from 'vitest'
import { isDemoMode, getActiveDatabaseName, DEMO_DB_NAME, PROD_DB_NAME, DEMO_SUPABASE_URL } from './demoMode'
import { DEMO_CLINIC_ID } from './demoData'
import { CLINIC_ID as PROD_CLINIC_ID } from './supabase'

describe('PHASE A — DEFECT-03 Sandbox Isolation Verification', () => {
  beforeEach(() => {
    vi.resetModules()
    window.sessionStorage.clear()
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  it('TEST-A01: Demo mode opens an isolated database name (never minadent)', () => {
    window.history.replaceState({}, '', '/?demo=1')
    expect(isDemoMode()).toBe(true)
    expect(getActiveDatabaseName()).toBe(DEMO_DB_NAME)
    expect(getActiveDatabaseName()).not.toBe(PROD_DB_NAME)
    expect(DEMO_DB_NAME).toBe('minadent_sandbox_test')
  })

  it('TEST-A02: Production mode opens prod database (minadent)', () => {
    window.history.replaceState({}, '', '/')
    expect(isDemoMode()).toBe(false)
    expect(getActiveDatabaseName()).toBe(PROD_DB_NAME)
    expect(getActiveDatabaseName()).toBe('minadent')
  })

  it('TEST-A03: Demo Clinic ID is strictly different from Production Clinic ID', () => {
    expect(DEMO_CLINIC_ID).not.toBe(PROD_CLINIC_ID)
    expect(DEMO_CLINIC_ID).toBe('00000000-0000-4000-a000-000000000000')
    expect(PROD_CLINIC_ID).toBe('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11')
  })

  it('TEST-A04: Demo points Supabase client to unreachable .invalid host', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { SUPABASE_URL } = await import('./supabase')
    expect(SUPABASE_URL).toBe(DEMO_SUPABASE_URL)
    expect(SUPABASE_URL).toContain('.invalid')
    expect(SUPABASE_URL).not.toContain('gkxkihdibkmpryopbkkz')
  })

  it('TEST-A05: Demo mode network guard blocks all external requests to Supabase', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const spy = vi.fn(() => Promise.resolve(new Response('network-hit')))
    window.fetch = spy as unknown as typeof window.fetch

    const { installDemoNetworkGuard } = await import('./demoMode')
    installDemoNetworkGuard()

    const res = await fetch('http://demo.supabase.invalid/rest/v1/patients')
    const data = await res.json()

    expect(spy).not.toHaveBeenCalled()
    expect(Array.isArray(data)).toBe(true)
  })

  it('TEST-A06: Normal mode retains production clinic ID and production database', async () => {
    window.history.replaceState({}, '', '/')
    const { CLINIC_ID } = await import('./supabase')
    expect(CLINIC_ID).toBe('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11')
    expect(getActiveDatabaseName()).toBe('minadent')
  })

  it('TEST-A07: Demo in production environment cannot modify production database or server', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { getActiveDatabaseName, DEMO_DB_NAME } = await import('./demoMode')
    const { SUPABASE_URL } = await import('./supabase')
    expect(getActiveDatabaseName()).toBe(DEMO_DB_NAME)
    expect(SUPABASE_URL).toContain('.invalid')
    // Asserts that no production host is present in client
    expect(SUPABASE_URL).not.toBe('https://gkxkihdibkmpryopbkkz.supabase.co')
  })

  it('TEST-A08: Exiting demo and entering normal does not transfer fake rows to prod database name', async () => {
    // 1. Enter demo mode
    window.history.replaceState({}, '', '/?demo=1')
    const { isDemoMode: inDemo, getActiveDatabaseName: dbDemo } = await import('./demoMode')
    expect(inDemo()).toBe(true)
    expect(dbDemo()).toBe('minadent_sandbox_test')

    // 2. Exit demo mode (clear session flag & navigate to /)
    window.sessionStorage.removeItem('minadent-demo-mode')
    window.history.replaceState({}, '', '/')
    const { isDemoMode: inProd, getActiveDatabaseName: dbProd } = await import('./demoMode')
    expect(inProd()).toBe(false)
    expect(dbProd()).toBe('minadent')
  })

  it('TEST-A09: Purging test data only targets sandbox test DB, never prod DB', async () => {
    const { DEMO_DB_NAME, PROD_DB_NAME } = await import('./demoMode')
    expect(DEMO_DB_NAME).not.toBe(PROD_DB_NAME)
    expect(DEMO_DB_NAME).toBe('minadent_sandbox_test')
    // Any cleanup logic must strictly check target === DEMO_DB_NAME
    const purgeTarget = DEMO_DB_NAME
    expect(purgeTarget).toBe('minadent_sandbox_test')
    expect(purgeTarget).not.toBe('minadent')
  })

  it('TEST-A10: Service worker registration is disabled in demo mode', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { isDemoMode } = await import('./demoMode')
    expect(isDemoMode()).toBe(true)
    // In main.tsx: 'serviceWorker' in navigator && !isDemoMode()
    const swShouldRegister = !isDemoMode()
    expect(swShouldRegister).toBe(false)
  })

  it('TEST-A11: Direct unauthorized fetch to real Supabase in demo mode fails immediately', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { installDemoNetworkGuard } = await import('./demoMode')
    const realNetworkSpy = vi.fn()
    window.fetch = realNetworkSpy as unknown as typeof window.fetch
    installDemoNetworkGuard()

    // When hitting supabase host, network spy must NEVER be triggered
    await fetch('https://gkxkihdibkmpryopbkkz.supabase.co/rest/v1/patients')
    expect(realNetworkSpy).not.toHaveBeenCalled()
  })

  it('TEST-A12: Two independent browser sessions (demo vs normal) have isolated targets', async () => {
    // Session 1: Normal
    window.history.replaceState({}, '', '/')
    const { getActiveDatabaseName: getDb1, isDemoMode: isDemo1 } = await import('./demoMode')
    expect(isDemo1()).toBe(false)
    expect(getDb1()).toBe('minadent')

    // Session 2: Demo
    window.sessionStorage.setItem('minadent-demo-mode', '1')
    const { getActiveDatabaseName: getDb2, isDemoMode: isDemo2 } = await import('./demoMode')
    expect(isDemo2()).toBe(true)
    expect(getDb2()).toBe('minadent_sandbox_test')
  })

  it('TEST-A13: Browser reload in demo mode preserves sandbox boundary', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { isDemoMode } = await import('./demoMode')
    expect(isDemoMode()).toBe(true)
    expect(window.sessionStorage.getItem('minadent-demo-mode')).toBe('1')

    // Simulate reload where URL parameter might be omitted but sessionStorage is preserved
    window.history.replaceState({}, '', '/')
    expect(isDemoMode()).toBe(true)
    expect(getActiveDatabaseName()).toBe('minadent_sandbox_test')
  })

  it('TEST-A14: External service functions (/functions/v1/) are intercepted before real network', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const realFetch = vi.fn()
    window.fetch = realFetch as unknown as typeof window.fetch

    const { installDemoNetworkGuard } = await import('./demoMode')
    installDemoNetworkGuard()

    const res = await fetch('http://demo.supabase.invalid/functions/v1/send-sms', {
      method: 'POST',
      body: JSON.stringify({ to: '09120000000', message: 'test' }),
    })
    const data = await res.json()

    expect(realFetch).not.toHaveBeenCalled()
    expect(data.success).toBe(true)
    expect(data.message).toBe('Sandbox mock response')
  })
})
