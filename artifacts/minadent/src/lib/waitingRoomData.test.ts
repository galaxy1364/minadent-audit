import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { setActivePrincipal } from './tenantSession'
import { fetchWaitingRoomData } from './waitingRoomData'

beforeEach(async () => {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
  setActivePrincipal(null)
})

describe('waiting room projection', () => {
  it('does not read patient data without an authorized staff identity', async () => {
    await expect(fetchWaitingRoomData('2026-10-29')).rejects.toThrow('مجاز نیست')
    setActivePrincipal({ id: 'u', clinic_id: 'clinic-A', role: 'accountant' })
    await expect(fetchWaitingRoomData('2026-10-29')).rejects.toThrow('مجاز نیست')
  })
  it('returns only masked names and today queue fields, with no medical or finance data', async () => {
    setActivePrincipal({ id: 'u', clinic_id: 'clinic-A', role: 'receptionist' })
    await db.patients.put({
      id: 'p1',
      clinic_id: 'clinic-A',
      first_name: 'علی',
      last_name: 'رضایی',
      phone: 'SECRET_PHONE',
      national_id: 'SECRET_ID',
      medical_history: 'SECRET_HISTORY',
    } as any)
    await db.appointments.bulkPut([
      {
        id: 'a1',
        clinic_id: 'clinic-A',
        patient_id: 'p1',
        date: '2026-10-29',
        status: 'arrived',
        notes: 'SECRET_NOTES',
        start_time: '12:00',
      },
      { id: 'a2', clinic_id: 'clinic-A', patient_id: 'p1', date: '2026-10-30', status: 'arrived' },
    ] as any)
    const data = await fetchWaitingRoomData('2026-10-29')
    expect(data.appointments).toHaveLength(1)
    expect(JSON.stringify(data)).not.toContain('SECRET')
    expect(data.appointments[0].patient?.last_name).toBe('')
    expect(data.appointments[0].patient?.first_name).not.toBe('علی رضایی')
  })
})
