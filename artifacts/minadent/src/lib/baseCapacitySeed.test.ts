import { afterEach, expect, it, vi } from 'vitest'
import { writeBaseCapacityFixture } from '../../e2e/support/baseCapacitySeed'

let database: IDBDatabase | undefined
const tables = ['patients', 'treatments', 'payments', 'lab_orders', 'implant_cases', 'manual_reminders']
const fixture = () => ({
  size: 120,
  doctorId: 'doctor',
  now: '2026-10-31T10:00:00.000Z',
  templates: {
    patients: [
      {
        id: 'original',
        clinic_id: 'clinic',
        first_name: 'original',
        national_id: 'not-copied',
        created_at: '2026-01-01',
      },
    ],
    treatments: [{ id: 'original-treatment', total_price: 123, status: 'completed' }],
    payments: [{ id: 'original-payment', amount: 45, status: 'completed' }],
    lab_orders: [{ id: 'original-lab', cost: 67 }],
  },
})
async function open() {
  database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(`capacity-seed-${crypto.randomUUID()}`, 1)
    request.onupgradeneeded = () => {
      for (const table of tables) request.result.createObjectStore(table, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}
async function read(table: string) {
  return new Promise<any[]>((resolve, reject) => {
    const request = database!.transaction(table).objectStore(table).getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
afterEach(async () => {
  if (!database) return
  const name = database.name
  database.close()
  database = undefined
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
})

it('generates the original capacity rows inside one normal atomic transaction without changing template data', async () => {
  const db = await open()
  const transaction = vi.spyOn(db, 'transaction')
  const input = fixture()
  const before = structuredClone(input)
  await writeBaseCapacityFixture(db, input)
  expect(transaction).toHaveBeenCalledTimes(1)
  expect(transaction).toHaveBeenCalledWith(tables, 'readwrite')
  for (const table of tables) expect(await read(table)).toHaveLength(120)
  const patients = await read('patients')
  expect(patients.find((p) => p.id === 'CAP-P-119')).toMatchObject({
    clinic_id: 'clinic',
    first_name: 'آزمون ظرفیت',
    last_name: 'CAP-00119',
    file_number: 'CAP-00119',
    national_id: null,
    phone: '09000000000',
  })
  expect((await read('treatments')).find((t) => t.id === 'CAP-treatments-119')).toMatchObject({
    patient_id: 'CAP-P-119',
    total_price: 123,
  })
  expect((await read('implant_cases')).find((c) => c.id === 'CAP-implant-119')).toMatchObject({
    doctor_id: 'doctor',
    total_cost: 2_000_000,
    paid_amount: 500_000,
  })
  expect((await read('manual_reminders'))[0]).toMatchObject({ due_date: '2026-10-31', status: 'pending' })
  expect(input).toEqual(before)
})

it('rolls back all tables if a later generated record cannot be cloned', async () => {
  const db = await open()
  const input = fixture()
  Object.assign(input.templates.payments[0], { invalid: () => undefined })
  await expect(writeBaseCapacityFixture(db, input)).rejects.toThrow()
  for (const table of tables) expect(await read(table)).toHaveLength(0)
})

it('preserves the original related-row caps and patient links above every cap', async () => {
  const db = await open()
  await writeBaseCapacityFixture(db, { ...fixture(), size: 5100 })
  const expected = {
    patients: 5100,
    treatments: 5000,
    payments: 2000,
    lab_orders: 1000,
    implant_cases: 1000,
    manual_reminders: 5000,
  }
  for (const [table, count] of Object.entries(expected)) {
    const rows = await read(table)
    expect(rows).toHaveLength(count)
    if (table !== 'patients')
      for (const row of rows) expect(Number(row.patient_id.slice('CAP-P-'.length))).toBeLessThan(5100)
  }
})
