import React from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth, CACHED_PROFILE_KEY } from './auth'

vi.mock('./supabase', () => ({
  setActivePrincipal: vi.fn(),
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn(),
  },
}))
vi.mock('./sync', () => ({ enqueueSync: vi.fn() }))
vi.mock('./auditLog', () => ({ currentActor: { name: null, role: null } }))
vi.mock('./errorLog', () => ({ logError: vi.fn() }))
let auth: ReturnType<typeof useAuth>
function Probe() {
  auth = useAuth()
  return <div>{auth.profile?.role}</div>
}

describe('offline login does not create or elevate an identity', () => {
  beforeEach(() => {
    localStorage.clear()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })
  afterEach(cleanup)
  it('rejects the owner email with an arbitrary password on a fresh device', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )
    let result: { error: string | null } | undefined
    await act(async () => {
      result = await auth.signIn('mostafa.hasanvand@gmail.com', 'wrong-password')
    })
    expect(result?.error).toBeTruthy()
    expect(auth.session).toBeNull()
    expect(auth.profile).toBeNull()
    expect(localStorage.getItem(CACHED_PROFILE_KEY)).toBeNull()
  })
  it('does not let a caller fabricate or elevate an offline profile', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )
    let accepted = true
    await act(async () => {
      accepted = auth.signInOffline('owner', 'Forged owner', 'forged@example.test')
    })
    expect(accepted).toBe(false)
    expect(auth.session).toBeNull()
    expect(auth.profile).toBeNull()
  })
})
