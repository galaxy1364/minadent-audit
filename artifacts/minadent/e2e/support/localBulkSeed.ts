import type { Page } from '@playwright/test'

/** Serializable into the browser; a failed batch must leave every store unchanged. */
export async function writeLocalSeedBatch(database: IDBDatabase, rows: Record<string, any[]>): Promise<void> {
  const names = Object.keys(rows)
  if (names.some((name) => !database.objectStoreNames.contains(name) || !Array.isArray(rows[name])))
    throw new Error('Unknown or invalid local fixture store')
  if (!names.length) return
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(names, 'readwrite')
    let failure: unknown
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(failure || transaction.error || new Error('Local fixture transaction aborted'))
    try {
      for (const name of names) for (const row of rows[name]) transaction.objectStore(name).put(row)
    } catch (error) {
      failure = error
      transaction.abort()
    }
  })
}

/** Keep one local connection across bulk batches; preserve normal transaction durability. */
export async function openLocalBulkSeed(page: Page) {
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(page.url()).hostname))
    throw new Error('Bulk fixture seeding is local-only')
  const database = await page.evaluateHandle(
    () =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('minadent')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
  )
  return {
    run: (writer: (db: IDBDatabase, input: any) => Promise<void>, input: any) => database.evaluate(writer, input),
    put: (rows: Record<string, any[]>) => database.evaluate(writeLocalSeedBatch, rows),
    close: async () => {
      try {
        await database.evaluate((db) => db.close())
      } finally {
        await database.dispose()
      }
    },
  }
}
