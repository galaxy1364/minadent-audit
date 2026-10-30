import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { setActivePrincipal } from './tenantSession'
import { archivePatient, createAppointment, createPatient, fetchPatient, fetchTimeline, updatePatient } from './api'

vi.mock('./sync', () => ({ queueOperation: vi.fn(), enqueueSync: vi.fn() }))
beforeEach(async () => {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
  setActivePrincipal({ id: 'u-A', clinic_id: 'clinic-A', role: 'owner' })
  await db.patients.bulkPut([
    { id: 'p-A', clinic_id: 'clinic-A', first_name: 'A', last_name: 'A' },
    { id: 'p-B', clinic_id: 'clinic-B', first_name: 'B', last_name: 'B' },
  ] as any)
})

describe('local API tenant boundaries', () => {
  it('does not return a different tenant patient by a guessed id', async () => {
    await expect(fetchPatient('p-B')).resolves.toBeNull()
  })
  it('cannot update or archive a patient from another tenant', async () => {
    await expect(updatePatient('p-B', { first_name: 'forged' })).rejects.toThrow()
    await expect(archivePatient('p-B')).rejects.toThrow()
    expect((await db.patients.get('p-B'))?.first_name).toBe('B')
  })
  it('does not leak a foreign tenant timeline through a patient-id query', async () => {
    await db.patient_timeline.put({ id: 'timeline-B', clinic_id: 'clinic-B', patient_id: 'p-B' } as any)
    await expect(fetchTimeline('p-B')).resolves.toEqual([])
  })
  it('rejects linking a new local appointment to a foreign patient', async () => {
    await expect(
      createAppointment({ patient_id: 'p-B', date: '2026-10-29', start_time: '10:00', end_time: '10:30' } as any)
    ).rejects.toThrow()
    expect(await db.appointments.count()).toBe(0)
  })
  it('cannot create patient data after signout even if the cache is retained', async () => {
    setActivePrincipal(null)
    await expect(createPatient({ first_name: 'new', last_name: 'patient' } as any)).rejects.toThrow()
    expect(await db.patients.count()).toBe(2)
  })
})
