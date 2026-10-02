import { describe, it, expect } from 'vitest'
import path from 'node:path'
import os from 'node:os'
import {
  scrub,
  classify,
  constraintColumn,
  parentFromMessage,
  cycleBreakColumn,
  conflictTarget,
  inferParents,
  heuristicOrder,
  assertOutsideRepo,
} from './restore-production.mjs'

// These are the pure decision functions of the rollback path. Every case below
// is one that was wrong at least once during development, or that a rollback at
// 2am cannot afford to be wrong about.

describe('scrub', () => {
  it('removes the parenthesised values Postgres quotes in constraint errors', () => {
    const message =
      'duplicate key value violates unique constraint "patients_national_id_key" ' +
      'Key (national_id)=(0491234567) already exists.'
    const out = scrub(message)
    expect(out).not.toContain('0491234567')
    expect(out).toContain('patients_national_id_key')
    expect(out).toContain('national_id')
  })

  it('blanks long digit runs even outside parentheses', () => {
    expect(scrub('phone 09121234567 rejected')).toContain('<redacted-number>')
  })

  it('keeps SQLSTATEs, table names and constraint names, which are not PHI', () => {
    expect(scrub('23503 on public.appointments')).toContain('23503')
    expect(scrub('23503 on public.appointments')).toContain('appointments')
  })

  it('is bounded, so a huge driver message cannot flood a report', () => {
    expect(scrub('x'.repeat(5000)).length).toBeLessThanOrEqual(240)
  })
})

describe('classify', () => {
  it('defers a foreign key violation and a not-null violation', () => {
    expect(classify({ error: 'http', status: 409, code: '23503', message: 'fk' })).toBe('defer')
    expect(classify({ error: 'http', status: 400, code: '23502', message: 'not null' })).toBe('defer')
  })

  it('treats schema drift and missing tables as fatal — a retry cannot fix them', () => {
    expect(classify({ error: 'http', status: 404, code: '42P01', message: 'no table' })).toBe('fatal')
    expect(classify({ error: 'http', status: 400, code: '42703', message: 'no column' })).toBe('fatal')
    expect(classify({ error: 'http', status: 401, message: 'bad key' })).toBe('fatal')
  })

  it('falls back to the message when the server sends no SQLSTATE', () => {
    expect(classify({ error: 'http', status: 400, message: 'violates foreign key constraint "x"' })).toBe('defer')
  })
})

describe('constraintColumn', () => {
  // The bug this guards: column names contain underscores, so splitting
  // `users_doctor_id_fkey` on "_" and taking the second-to-last part yields
  // "id", and every cycle break silently targeted the wrong column.
  it('strips the table prefix rather than splitting on underscores', () => {
    expect(constraintColumn('insert or update on table "users" violates foreign key constraint "users_doctor_id_fkey"', 'users')).toBe('doctor_id')
    expect(constraintColumn('insert or update on table "appointments" violates foreign key constraint "appointments_patient_id_fkey"', 'appointments')).toBe('patient_id')
    expect(constraintColumn('insert or update on table "doctor_schedules" violates foreign key constraint "doctor_schedules_clinic_id_fkey"', 'doctor_schedules')).toBe('clinic_id')
  })

  it('returns null rather than guessing when the name does not match the table', () => {
    expect(constraintColumn('insert or update on table "users" violates foreign key constraint "users_doctor_id_fkey"', 'doctors')).toBeNull()
    expect(constraintColumn('no constraint here', 'users')).toBeNull()
  })
})

describe('parentFromMessage', () => {
  const names = ['users', 'doctors', 'staff', 'appointments', 'patients']

  it('derives the parent from the column the server named', () => {
    expect(parentFromMessage('insert or update on table "users" violates foreign key constraint "users_doctor_id_fkey"', 'users', ['doctor_id', 'clinic_id'], names)).toBe('doctors')
    expect(parentFromMessage('... "appointments_patient_id_fkey"', 'appointments', ['patient_id'], names)).toBe('patients')
  })

  it('falls back to the name heuristic when there is no constraint in the message', () => {
    expect(parentFromMessage('something else', 'appointments', ['doctor_id', 'patient_id'], names)).toBe('doctors')
  })
})

describe('cycleBreakColumn', () => {
  const defs = { users: { required: ['id'] }, locked: { required: ['id', 'doctor_id'] } }

  it('allows a nullable column to be dropped to break a cycle', () => {
    expect(cycleBreakColumn('insert or update on table "users" violates foreign key constraint "users_doctor_id_fkey"', 'users', ['id', 'doctor_id'], defs)).toBe('doctor_id')
  })

  it('refuses to drop a NOT NULL column, which would only fail differently', () => {
    expect(cycleBreakColumn('insert or update on table "locked" violates foreign key constraint "locked_doctor_id_fkey"', 'locked', ['id', 'doctor_id'], defs)).toBeNull()
  })

  it('refuses to guess at all without the live schema', () => {
    expect(cycleBreakColumn('insert or update on table "users" violates foreign key constraint "users_doctor_id_fkey"', 'users', ['id', 'doctor_id'], null)).toBeNull()
  })
})

describe('conflictTarget', () => {
  it('uses id where there is one', () => {
    expect(conflictTarget('patients', ['id', 'clinic_id'], null)).toBe('id')
  })

  it('uses the live primary key for a key/value table with no id', () => {
    const defs = { clinic_settings: { required: ['clinic_id', 'key'] } }
    expect(conflictTarget('clinic_settings', ['clinic_id', 'key', 'value'], defs)).toBe('clinic_id,key')
  })

  it('returns null when no primary key can be determined, so the caller refuses', () => {
    expect(conflictTarget('clinic_settings', ['clinic_id', 'key'], null)).toBeNull()
  })
})

describe('inferParents and heuristicOrder', () => {
  it('maps <x>_id onto the table it points at', () => {
    expect(inferParents('appointments', ['patient_id', 'doctor_id', 'unit_id'], ['patients', 'doctors', 'units'])).toEqual(
      expect.arrayContaining(['patients', 'doctors', 'units'])
    )
  })

  it('ignores columns with no matching table instead of inventing one', () => {
    expect(inferParents('appointments', ['created_by'], ['patients'])).toEqual([])
  })

  it('puts parents before children', () => {
    const tables = [
      { table: 'appointments', columns: ['patient_id'] },
      { table: 'patients', columns: ['clinic_id'] },
    ]
    const { ordered, cyclic } = heuristicOrder(tables)
    expect(cyclic).toEqual([])
    expect(ordered.map((t) => t.table)).toEqual(['patients', 'appointments'])
  })

  it('flags a real cycle instead of dropping the tables from the order', () => {
    // The live schema has exactly this: users.doctor_id -> doctors and
    // doctors.user_id -> users.
    const tables = [
      { table: 'users', columns: ['doctor_id'] },
      { table: 'doctors', columns: ['user_id'] },
    ]
    const { ordered, cyclic } = heuristicOrder(tables)
    expect(cyclic.sort()).toEqual(['doctors', 'users'])
    expect(ordered).toHaveLength(2)
  })
})

describe('assertOutsideRepo', () => {
  it('refuses a path inside the repository', () => {
    expect(() => assertOutsideRepo(path.join(process.cwd(), 'report.json'), 'report')).toThrow(/deploy root/)
  })

  it('allows a path in the temp directory', () => {
    const target = path.join(os.tmpdir(), 'minadent-restore-reports', 'x.json')
    expect(assertOutsideRepo(target, 'report')).toBe(path.resolve(target))
  })
})
