import { describe, it, expect } from 'vitest'
import { isMissingTableError, isMissingColumnError } from './syncErrors'

// Regression guard for the incident on ۱۴۰۵/۰۶/۰۷: the app shipped with
// tooth_notes / patient_policies / lab_order columns before their
// migrations had been applied. pullTable threw on the first missing
// table, which broke the whole sync loop — every table after it was
// never pulled, so the app looked dead rather than merely out of date.

describe('isMissingTableError', () => {
  it('recognises the Postgres undefined_table code', () => {
    expect(isMissingTableError({ code: '42P01', message: 'relation does not exist' })).toBe(true)
  })

  it('recognises the PostgREST schema-cache code', () => {
    expect(isMissingTableError({ code: 'PGRST205', message: 'Could not find the table' })).toBe(true)
  })

  it('recognises the message even when no code is supplied', () => {
    expect(isMissingTableError({ message: 'relation "tooth_notes" does not exist' })).toBe(true)
    expect(isMissingTableError({ message: "Could not find the table 'public.patient_policies'" })).toBe(true)
  })

  it('is case-insensitive on the message', () => {
    expect(isMissingTableError({ message: 'RELATION DOES NOT EXIST' })).toBe(true)
  })

  it('does NOT swallow a permission error', () => {
    // An RLS denial means the policy is wrong. Silently skipping it
    // would hide a real security misconfiguration behind a warning.
    expect(isMissingTableError({ code: '42501', message: 'permission denied for table patients' })).toBe(false)
  })

  it('does NOT swallow a network failure', () => {
    expect(isMissingTableError({ message: 'Failed to fetch' })).toBe(false)
  })

  it('does NOT swallow a constraint violation', () => {
    expect(isMissingTableError({ code: '23505', message: 'duplicate key value' })).toBe(false)
  })

  it('tolerates a malformed error object rather than throwing', () => {
    expect(isMissingTableError(null)).toBe(false)
    expect(isMissingTableError(undefined)).toBe(false)
    expect(isMissingTableError({})).toBe(false)
    expect(isMissingTableError('boom')).toBe(false)
  })

  it('does not treat a missing *column* as a missing table', () => {
    // A missing column is a genuine schema mismatch that should surface,
    // not be skipped silently.
    expect(isMissingTableError({ code: '42703', message: 'column "shelf" does not exist' })).toBe(false)
  })
})

// MOD-SYNC-010. Before this rule existed, a table that is present on the server
// but missing `sync_version` produced a 42703 on every push. The entry retried
// ten times, was flagged failed, and stayed there for good, so a periodontal or
// orthodontic chart could never reach the server at all. Classifying that
// error is what lets pushQueue degrade to an unguarded write and say so.
describe('isMissingColumnError', () => {
  it('recognises the Postgres undefined_column code', () => {
    expect(isMissingColumnError({ code: '42703', message: 'column does not exist' })).toBe(true)
  })

  it('recognises the PostgREST schema-cache code', () => {
    expect(isMissingColumnError({ code: 'PGRST204', message: 'Could not find the column' })).toBe(true)
  })

  it('recognises the message forms when no code is supplied', () => {
    expect(isMissingColumnError({ message: 'column "sync_version" does not exist' })).toBe(true)
    expect(isMissingColumnError({ message: "Could not find column 'sync_version' in schema cache" })).toBe(true)
  })

  it('confirms the named column when one is given', () => {
    expect(isMissingColumnError({ message: 'column "sync_version" does not exist' }, 'sync_version')).toBe(true)
    // Same code, different column: must not degrade a table to unguarded writes
    // because of a column we do not actually depend on.
    expect(isMissingColumnError({ message: 'column "shelf" does not exist' }, 'sync_version')).toBe(false)
  })

  // The case that made the rule above unreachable in practice. 42703 and
  // PGRST204 carry the code but the *text* names the column, so the code alone
  // is not evidence about which column is missing. Accepting it unconditionally
  // meant a missing `amount` on payments put the payments table on the
  // versionless write path, which drops the optimistic-concurrency assertion —
  // silent last-write-wins on financial records — and parked the queue entry on
  // a branch that never increments retry_count, so it could never reach the
  // ten-attempt ceiling that makes an entry recoverable.
  it('does NOT trust a missing-column code that names a different column', () => {
    expect(isMissingColumnError({ code: '42703', message: 'column "amount" does not exist' }, 'sync_version')).toBe(
      false
    )
    expect(
      isMissingColumnError(
        { code: 'PGRST204', message: "Could not find the column 'amount' in schema cache" },
        'sync_version'
      )
    ).toBe(false)
    // …but the same code naming the column we asked about is still a match.
    expect(
      isMissingColumnError({ code: '42703', message: 'column "sync_version" does not exist' }, 'sync_version')
    ).toBe(true)
  })

  it('accepts a bare missing-column code only when no column was named', () => {
    expect(isMissingColumnError({ code: '42703', message: 'column "amount" does not exist' })).toBe(true)
  })

  it('reads the column name from details as well as message', () => {
    expect(
      isMissingColumnError(
        { code: '42703', message: 'schema error', details: 'column sync_version does not exist' },
        'sync_version'
      )
    ).toBe(true)
  })

  it('does NOT swallow a permission error', () => {
    expect(isMissingColumnError({ code: '42501', message: 'permission denied for table perio_exams' })).toBe(false)
  })

  it('does NOT swallow a missing table, which is the sibling rule', () => {
    expect(isMissingColumnError({ code: '42P01', message: 'relation does not exist' })).toBe(false)
    expect(isMissingColumnError({ code: 'PGRST205', message: 'Could not find the table' })).toBe(false)
  })

  it('does NOT swallow a network failure or a constraint violation', () => {
    expect(isMissingColumnError({ message: 'Failed to fetch' })).toBe(false)
    expect(isMissingColumnError({ code: '23505', message: 'duplicate key value' })).toBe(false)
  })

  it('tolerates a malformed error object rather than throwing', () => {
    expect(isMissingColumnError(null)).toBe(false)
    expect(isMissingColumnError(undefined)).toBe(false)
    expect(isMissingColumnError({})).toBe(false)
    expect(isMissingColumnError('boom')).toBe(false)
  })
})
