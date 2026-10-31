import { afterEach, expect, it } from 'vitest'
import { writeLocalSeedBatch } from '../../e2e/support/localBulkSeed'

const databases: IDBDatabase[] = []
async function open(name: string, create = false) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    if (create)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('patients', { keyPath: 'id' })
        request.result.createObjectStore('payments', { keyPath: 'id' })
      }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      databases.push(request.result)
      resolve(request.result)
    }
  })
}
const count = (database: IDBDatabase, table: string) =>
  new Promise<number>((resolve, reject) => {
    const request = database.transaction(table).objectStore(table).count()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
afterEach(async () => {
  const opened = databases.splice(0)
  for (const database of opened) database.close()
  for (const name of new Set(opened.map((database) => database.name)))
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
})

it('rolls back every table after an invalid fixture row and remains usable for a valid batch', async () => {
  const database = await open(`seed-atomic-${crypto.randomUUID()}`, true)
  await expect(
    writeLocalSeedBatch(database, { patients: [{ id: 'patient' }], payments: [{ amount: 100 }] })
  ).rejects.toThrow()
  expect(await count(database, 'patients')).toBe(0)
  expect(await count(database, 'payments')).toBe(0)
  await writeLocalSeedBatch(database, { patients: [{ id: 'patient' }], payments: [{ id: 'payment', amount: 100 }] })
  expect(await count(database, 'patients')).toBe(1)
  expect(await count(database, 'payments')).toBe(1)
})

it('rejects unknown stores before mutating data and commits records readable after reconnecting', async () => {
  const name = `seed-reopen-${crypto.randomUUID()}`
  const database = await open(name, true)
  await expect(writeLocalSeedBatch(database, { patients: [{ id: 'patient' }], missing: [] })).rejects.toThrow()
  expect(await count(database, 'patients')).toBe(0)
  await writeLocalSeedBatch(database, { patients: [{ id: 'patient' }] })
  database.close()
  const reopened = await open(name)
  expect(await count(reopened, 'patients')).toBe(1)
})
