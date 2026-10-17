import { describe, it, expect, beforeEach, vi } from 'vitest'

/**
 * MOD-DEMO-001 | The promise demo mode makes is absolute: it cannot reach the
 * real clinic database.
 *
 * That is the only property worth testing here. Whether the demo screens look
 * right is covered by the e2e suite; whether demo mode is *harmless* is not
 * covered anywhere else, and a regression would be silent — the app would keep
 * working perfectly against production records while claiming to be a demo.
 */

describe('demo mode cannot reach the real database', () => {
  beforeEach(() => {
    vi.resetModules()
    window.sessionStorage.clear()
    window.localStorage.clear()
    // Default to "not demo" so a leaked ?demo=1 from a previous test cannot
    // silently flip the assertions below.
    window.history.replaceState({}, '', '/')
  })

  it('is off unless explicitly requested', async () => {
    const { isDemoMode } = await import('./demoMode')
    expect(isDemoMode()).toBe(false)
  })

  it('is on for ?demo=1 and survives the reload that seeding triggers', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { isDemoMode } = await import('./demoMode')
    expect(isDemoMode()).toBe(true)

    // sessionStorage is what carries it across `window.location.reload()`.
    window.history.replaceState({}, '', '/')
    expect(isDemoMode()).toBe(true)
  })

  it('is session-scoped, so it cannot quietly persist on a shared clinic tablet', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { isDemoMode } = await import('./demoMode')
    expect(isDemoMode()).toBe(true)
    // sessionStorage is per-tab by definition; this documents the intent so a
    // later change to localStorage is caught here rather than on a clinic iPad.
    expect(window.localStorage.getItem('minadent-demo-mode')).toBeNull()
  })

  it('points the Supabase client at a host that cannot resolve', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { DEMO_SUPABASE_URL } = await import('./demoMode')
    const { SUPABASE_URL } = await import('./supabase')

    expect(SUPABASE_URL).toBe(DEMO_SUPABASE_URL)
    expect(DEMO_SUPABASE_URL).toContain('.invalid')
    // The real project must not appear anywhere in the client's URL.
    expect(SUPABASE_URL).not.toContain('gkxkihdibkmpryopbkkz')
  })

  it('keeps the real URL in normal mode', async () => {
    const { SUPABASE_URL, DEFAULT_SUPABASE_URL } = await import('./supabase')
    expect(SUPABASE_URL).toBe(DEFAULT_SUPABASE_URL)
  })

  it('answers auth locally instead of letting the request leave', async () => {
    window.history.replaceState({}, '', '/?demo=1')

    // Spy on the real fetch BEFORE arming the guard, because the guard wraps
    // whatever window.fetch is at the moment it installs. Stubbing it
    // afterwards would replace the guard and prove nothing.
    const spy = vi.fn(() => new Response('from-the-network'))
    window.fetch = spy as unknown as typeof window.fetch

    const { installDemoNetworkGuard } = await import('./demoMode')
    installDemoNetworkGuard()

    const res = await fetch('http://demo.supabase.invalid/auth/v1/token?grant_type=password', {
      method: 'POST',
    })
    const body = await res.json()

    expect(spy).not.toHaveBeenCalled()
    expect(body.access_token).toBeTruthy()
    expect(body.user.email).toBe('owner@minadent.test')
  })

  it('allows static same-origin fetch only and rejects CDN and live API calls', async () => {
    window.history.replaceState({}, '', '/?demo=1')

    const spy = vi.fn(() => Promise.resolve(new Response('from-the-network')))
    window.fetch = spy as unknown as typeof window.fetch

    const { installDemoNetworkGuard } = await import('./demoMode')
    installDemoNetworkGuard()

    await fetch('/some-asset.js')
    await expect(fetch('https://cdn.jsdelivr.net/font.css')).rejects.toThrow('Blocked')
    await expect(fetch('/api/patients')).rejects.toThrow('Blocked')
    await expect(fetch('/api/patients', { method: 'POST' })).rejects.toThrow('Blocked')

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('keeps Demo auth storage distinct from the clinic session key', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const { DEMO_AUTH_STORAGE_KEY } = await import('./demoMode')
    const { SUPABASE_AUTH_STORAGE_KEY } = await import('./supabase')
    expect(SUPABASE_AUTH_STORAGE_KEY).toBe(DEMO_AUTH_STORAGE_KEY)
    expect(SUPABASE_AUTH_STORAGE_KEY).not.toBe('minadent-auth')
  })

  it('retains the clinic auth storage key in non-demo mode', async () => {
    const { SUPABASE_AUTH_STORAGE_KEY } = await import('./supabase')
    expect(SUPABASE_AUTH_STORAGE_KEY).toBe('minadent-auth')
  })

  it('returns an empty HTTP 204 without constructing an illegal response body', async () => {
    window.history.replaceState({}, '', '/?demo=1')
    const spy = vi.fn(() => Promise.resolve(new Response('network-hit')))
    window.fetch = spy as unknown as typeof window.fetch
    const { installDemoNetworkGuard } = await import('./demoMode')
    installDemoNetworkGuard()
    const res = await fetch('http://demo.supabase.invalid/auth/v1/logout', { method: 'POST' })
    expect(res.status).toBe(204)
    expect(await res.text()).toBe('')
    expect(spy).not.toHaveBeenCalled()
  })
})
