import { describe, it, expect, vi } from 'vitest'

describe('demo seed on a fresh browser database', () => {
  it('provides lab and tooth records compatible with the current clinical forms', async () => {
    const { demoData } = await import('./demoData')
    const { rows } = demoData()
    expect(rows.lab_orders[0]).toMatchObject({
      work_type: 'روکش زیرکونیا',
      tooth_number: '46',
      stage: 'sent_to_courier',
    })
    expect(rows.lab_orders[0].sent_at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(rows.tooth_records.every((row) => typeof row.surfaces === 'string')).toBe(true)
  })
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
