import { describe, expect, it } from 'vitest'
import { calculateDoctorShare, type ShareTreatment } from './doctorShare'
import { currentDoctorWorkMonth } from './doctorWorkPeriod'

const config = { doctorId: 'doctor-a', doctorName: 'پزشک آزمون', commissionPercent: 50 }
const period = { start: '2026-10-23', end: '2026-11-21' }
const treatment = (id: string, created_at?: string): ShareTreatment & { created_at?: string } => ({
  id,
  doctor_id: 'doctor-a',
  total_price: 1_000_000,
  status: 'completed',
  created_at,
})

describe('doctor work reporting period — separate from clinic collections', () => {
  it('uses the clinic Jalali month, not the Gregorian month', () => {
    expect(currentDoctorWorkMonth('2026-10-31')).toEqual(period)
  })
  it('uses inclusive Tehran dates at the beginning and end of the period', () => {
    const result = calculateDoctorShare(
      config,
      [
        treatment('before', '2026-10-22T20:29:59Z'),
        treatment('first', '2026-10-22T20:30:00Z'),
        treatment('last', '2026-11-21T20:29:59Z'),
        treatment('after', '2026-11-21T20:30:00Z'),
      ],
      [],
      period
    )
    expect(result.totalGrossWork).toBe(2_000_000)
    expect(result.finalDoctorShare).toBe(1_000_000)
  })
  it('reports undated work instead of silently assigning it to a month', () => {
    const result = calculateDoctorShare(config, [treatment('missing'), treatment('invalid', 'not-a-date')], [], period)
    expect(result.totalGrossWork).toBe(0)
    expect(result.undatedTreatmentCount).toBe(2)
  })
  it('deducts only this period’s own non-cancelled lab costs and reports undated ones', () => {
    const result = calculateDoctorShare(
      config,
      [treatment('t', '2026-10-31')],
      [
        { id: 'old', doctor_id: 'doctor-a', cost: 900_000, status: 'delivered', created_at: '2026-10-01' },
        { id: 'current', doctor_id: 'doctor-a', cost: 200_000, status: 'delivered', created_at: '2026-10-31' },
        { id: 'other', doctor_id: 'doctor-b', cost: 900_000, status: 'delivered', created_at: '2026-10-31' },
        { id: 'cancelled', doctor_id: 'doctor-a', cost: 900_000, status: 'cancelled', created_at: '2026-10-31' },
        { id: 'unknown', doctor_id: 'doctor-a', cost: 800_000, status: 'delivered' },
      ],
      period
    )
    expect(result.totalLabCost).toBe(200_000)
    expect(result.finalDoctorShare).toBe(400_000)
    expect(result.undatedLabCount).toBe(1)
  })
  it('rejects reversed or invalid ranges rather than returning a plausible payroll', () => {
    expect(() => calculateDoctorShare(config, [], [], { start: period.end, end: period.start })).toThrow()
    expect(() => calculateDoctorShare(config, [], [], { start: '2026-02-30', end: period.end })).toThrow()
  })
  it('keeps the legacy all-time calculation available explicitly', () => {
    const result = calculateDoctorShare(config, [treatment('historical')])
    expect(result.finalDoctorShare).toBe(500_000)
  })
})
