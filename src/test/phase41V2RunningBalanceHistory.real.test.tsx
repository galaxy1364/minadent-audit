import { describe, expect, it } from 'vitest'
import { buildPatientRunningHistory } from '../v2/components/V2PatientHistory'
import type { Doctor, ImplantCase, Payment, Treatment } from '../types'

describe('Phase 41 — Complete Chronological Running-Balance History', () => {
  it('computes exact running balance at each historical step (بدهکار -> پرداخت جزئی -> بستانکار)', () => {
    const doctors = [{ id: 'd1', name: 'دکتر امیری' }] as Doctor[]
    const treatments = [
      {
        id: 't1',
        patient_id: 'p1',
        doctor_id: 'd1',
        tooth_number: '16',
        procedure_name: 'عصب‌کشی',
        total_price: 5_000_000,
        status: 'completed',
        created_at: '2026-12-01T10:00:00Z',
        completed_at: '2026-12-01T10:00:00Z',
      },
      {
        id: 't2',
        patient_id: 'p1',
        doctor_id: 'd1',
        tooth_number: '26',
        procedure_name: 'روکش',
        total_price: 3_000_000,
        status: 'completed',
        created_at: '2026-12-05T10:00:00Z',
        completed_at: '2026-12-05T10:00:00Z',
      },
    ] as Treatment[]

    const payments = [
      {
        id: 'pay1',
        patient_id: 'p1',
        doctor_id: 'd1',
        amount: 2_000_000,
        status: 'completed',
        payment_date: '2026-12-02',
        created_at: '2026-12-02T12:00:00Z',
      },
      {
        id: 'pay2',
        patient_id: 'p1',
        doctor_id: 'd1',
        amount: 7_000_000,
        status: 'completed',
        payment_date: '2026-12-10',
        created_at: '2026-12-10T12:00:00Z',
      },
    ] as Payment[]

    const implants = [
      {
        id: 'im1',
        patient_id: 'p1',
        doctor_id: 'd1',
        brand: 'Osstem',
        tooth_number: '36',
        surgery_date: '2026-12-08',
        extraction_needed: true,
        bone_graft: true,
        total_cost: 0,
        created_at: '2026-12-08T10:00:00Z',
      },
    ] as ImplantCase[]

    // Returned newest -> oldest
    const rows = buildPatientRunningHistory(treatments, payments, implants, doctors)
    expect(rows.length).toBe(5)

    // Newest: pay2 (overpaid by 1,000,000 => runningBalance = -1,000,000)
    expect(rows[0].id).toBe('pay-pay2')
    expect(rows[0].runningBalance).toBe(-1_000_000)

    // Implant entry includes surgical flags
    const impRow = rows.find((r) => r.kind === 'implant')
    expect(impRow?.title).toContain('کشیدن')
    expect(impRow?.title).toContain('پودر استخوان')
    expect(impRow?.doctorName).toBe('دکتر امیری')

    // Oldest: t1 (owed 5,000,000 at that exact time)
    expect(rows[rows.length - 1].id).toBe('trt-t1')
    expect(rows[rows.length - 1].runningBalance).toBe(5_000_000)
    expect(rows[rows.length - 1].toothNumber).toBe('16')
    expect(rows[rows.length - 1].doctorName).toBe('دکتر امیری')
  })
})
