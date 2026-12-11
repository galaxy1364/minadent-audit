import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import { createPatient, updatePatient, createEncounter, createTreatment, updateTreatment } from '../lib/api'

const TEST_CLINIC_ID = 'clinic-stress-sync-001'

describe('Phase 1 Stress & Concurrency: Sync Queue Coalescing & Multi-Edit Resilience', () => {
  beforeEach(async () => {
    setActivePrincipal({ id: 'owner-stress-1', clinic_id: TEST_CLINIC_ID, role: 'owner' })
    await Promise.all([
      db.patients.clear(),
      db.encounters.clear(),
      db.treatments.clear(),
      db.sync_queue.clear(),
      db.sync_meta.clear(),
    ])
  })

  it('MD-TST-G00-CAT38-0001: handles 200 rapid sequential & concurrent edits across patients/encounters/treatments without queue bloat or self-conflict', async () => {
    const start = performance.now()
    const patient = await createPatient({
      first_name: 'بیمار',
      last_name: 'استرس',
      phone: '09128889900',
      national_id: '0088997766',
    } as any)

    const enc = await createEncounter({
      patient_id: patient.id,
      doctor_id: null,
      appointment_id: null,
      encounter_date: '2026-12-11',
      status: 'in_progress',
      total_amount: 0,
      paid_amount: 0,
    } as any)

    // 100 rapid updates on the same patient + 50 treatments triggering encounter recomputation + 50 treatment updates
    for (let i = 1; i <= 100; i++) {
      await updatePatient(patient.id, { notes: `v-${i}` })
    }

    const treatmentIds: string[] = []
    for (let i = 1; i <= 50; i++) {
      const trt = await createTreatment({
        encounter_id: enc.id,
        patient_id: patient.id,
        doctor_id: null,
        procedure_name: `ترمیم ${i}`,
        total_price: 1_000_000,
        status: 'planned',
      } as any)
      treatmentIds.push(trt.id)
    }

    await Promise.all(
      treatmentIds.map((id, idx) =>
        updateTreatment(id, { total_price: 1_100_000 + idx * 1000, status: 'completed' })
      )
    )

    const elapsedMs = performance.now() - start
    const queue = await db.sync_queue.toArray()
    const failed = queue.filter((q) => q.failed)
    expect(failed).toHaveLength(0)

    // Coalescing collapses all 100 patient edits into the single pending insert,
    // all 50 encounter total recomputations into the single encounter insert,
    // and all 50 treatment updates into their 50 treatment inserts!
    const patientQueue = queue.filter((q) => q.table_name === 'patients' && q.record_id === patient.id)
    const encQueue = queue.filter((q) => q.table_name === 'encounters' && q.record_id === enc.id)
    expect(patientQueue).toHaveLength(1)
    expect(patientQueue[0].operation).toBe('insert')
    expect(patientQueue[0].data?.notes).toBe('v-100')
    expect(encQueue).toHaveLength(1)
    expect(encQueue[0].operation).toBe('insert')
    expect(queue.length).toBeLessThanOrEqual(110) // vs 200+ bloated entries before coalescing
    expect(elapsedMs).toBeLessThan(10_000)
  })
})
