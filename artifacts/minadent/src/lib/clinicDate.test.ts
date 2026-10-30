import { describe, it, expect } from 'vitest'
import { clinicLocalDate } from './clinicDate'

describe('clinic calendar day', () => {
  it('changes on Tehran midnight while UTC still has the previous day', () => {
    expect(clinicLocalDate(new Date('2026-10-29T20:29:59Z'))).toBe('2026-10-29')
    expect(clinicLocalDate(new Date('2026-10-29T20:30:00Z'))).toBe('2026-10-30')
  })
})
