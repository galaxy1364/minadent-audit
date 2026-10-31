export interface BaseCapacityInput {
  size: number
  doctorId: string
  now: string
  templates: Record<string, any[]>
}

/** Runs in the local browser: send templates once, keep normal durability and commit all fixture rows atomically. */
export async function writeBaseCapacityFixture(database: IDBDatabase, input: BaseCapacityInput): Promise<void> {
  if (!Number.isInteger(input.size) || input.size < 100 || input.size > 50000)
    throw new Error('Capacity must be 100..50000')
  const names = ['patients', 'treatments', 'payments', 'lab_orders', 'implant_cases', 'manual_reminders']
  if (names.some((name) => !database.objectStoreNames.contains(name))) throw new Error('Missing local fixture store')
  const patient = input.templates.patients?.[0]
  if (!patient) throw new Error('Missing local fixture patient')
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(names, 'readwrite')
    let failure: unknown
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(failure || transaction.error || new Error('Capacity transaction aborted'))
    try {
      const patients = transaction.objectStore('patients')
      for (let i = 0; i < input.size; i++) {
        const label = `CAP-${String(i).padStart(5, '0')}`
        patients.put({
          ...patient,
          id: `CAP-P-${i}`,
          first_name: 'آزمون ظرفیت',
          last_name: label,
          national_id: null,
          phone: '09000000000',
          file_number: label,
        })
      }
      for (const [table, limit] of [
        ['treatments', 5000],
        ['payments', 2000],
        ['lab_orders', 1000],
      ] as const) {
        const template = input.templates[table]?.[0]
        if (!template) throw new Error(`Missing local fixture ${table}`)
        const store = transaction.objectStore(table)
        for (let i = 0; i < Math.min(input.size, limit); i++)
          store.put({ ...template, id: `CAP-${table}-${i}`, patient_id: `CAP-P-${i}` })
      }
      const common = {
        clinic_id: patient.clinic_id,
        created_at: patient.created_at,
        updated_at: patient.updated_at,
        sync_version: 1,
      }
      const implants = transaction.objectStore('implant_cases')
      for (let i = 0; i < Math.min(input.size, 1000); i++)
        implants.put({
          ...common,
          id: `CAP-implant-${i}`,
          patient_id: `CAP-P-${i}`,
          doctor_id: input.doctorId,
          tooth_number: '11',
          total_cost: 2_000_000,
          paid_amount: 500_000,
          status: 'in_progress',
          stage: 'planning',
        })
      const reminders = transaction.objectStore('manual_reminders')
      for (let i = 0; i < Math.min(input.size, 5000); i++)
        reminders.put({
          ...common,
          id: `CAP-reminder-${i}`,
          patient_id: `CAP-P-${i}`,
          title: 'یادآوری مصنوعی ظرفیت؛ بدون ارسال',
          due_date: input.now.slice(0, 10),
          status: 'pending',
        })
    } catch (error) {
      failure = error
      transaction.abort()
    }
  })
}
