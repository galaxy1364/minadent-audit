import { describe, it, expect, vi } from 'vitest'

describe('demo seed on a fresh browser database', () => {
  it('creates the schema before recording fixture rows', async () => {
    window.history.replaceState(null, '', '/?demo=1')
    vi.resetModules()
    const { db } = await import('./db')
    const { seedDemoData } = await import('./demoMode')
    await db.delete()
    await seedDemoData()
    await db.open()
    expect(await db.patients.count()).toBeGreaterThan(0)
    db.close()
    window.history.replaceState(null, '', '/')
    sessionStorage.clear()
  })
})
