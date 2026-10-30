import { describe, it, expect } from 'vitest'
import { db, TABLE_NAMES } from './db'

describe('IndexedDB Dexie v16 Schema & Studio Tables Persistence', () => {
  it('registers all clinical studio tables in the central TABLE_NAMES catalog', () => {
    expect(TABLE_NAMES).toContain('smile_design_cases')
    expect(TABLE_NAMES).toContain('perio_plastic_cases')
    expect(TABLE_NAMES).toContain('tscan_recordings')
  })

  it('defines Dexie table instances with proper schema on the db object', () => {
    expect(db.smile_design_cases).toBeDefined()
    expect(db.perio_plastic_cases).toBeDefined()
    expect(db.tscan_recordings).toBeDefined()

    expect(db.smile_design_cases.name).toBe('smile_design_cases')
    expect(db.perio_plastic_cases.name).toBe('perio_plastic_cases')
    expect(db.tscan_recordings.name).toBe('tscan_recordings')
  })

  it('contains expected primary key (id) and indexed query properties', () => {
    // Primary key for each studio table is `id`
    expect(db.smile_design_cases.schema.primKey.name).toBe('id')
    expect(db.perio_plastic_cases.schema.primKey.name).toBe('id')
    expect(db.tscan_recordings.schema.primKey.name).toBe('id')

    // Check indices for smile_design_cases
    const smileIdxNames = db.smile_design_cases.schema.indexes.map((idx) => idx.name)
    expect(smileIdxNames).toContain('patient_id')
    expect(smileIdxNames).toContain('clinic_id')

    // Check indices for perio_plastic_cases
    const perioIdxNames = db.perio_plastic_cases.schema.indexes.map((idx) => idx.name)
    expect(perioIdxNames).toContain('patient_id')
    expect(perioIdxNames).toContain('tooth_fdi')

    // Check indices for tscan_recordings
    const tscanIdxNames = db.tscan_recordings.schema.indexes.map((idx) => idx.name)
    expect(tscanIdxNames).toContain('patient_id')
    expect(tscanIdxNames).toContain('recording_date')
  })
})
