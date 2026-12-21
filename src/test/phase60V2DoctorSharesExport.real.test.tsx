import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { downloadUtf8BomCsv } from '../lib/csvExport'
import { V2DoctorSharesView } from '../v2/components/V2DoctorSharesView'
import type { Doctor, Patient, Treatment } from '../types'

vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: vi.fn(),
}))

const doctor = { id: 'd1', name: 'دکتر مهدی امیری' } as unknown as Doctor
const patient = { id: 'p1', first_name: 'علی', last_name: 'علوی' } as unknown as Patient
const treatment = {
  id: 't1',
  doctor_id: 'd1',
  patient_id: 'p1',
  procedure_name: 'روکش',
  total_price: 10000000,
  status: 'completed',
  created_at: '2026-12-10T10:00:00Z',
} as unknown as Treatment

describe('Phase 60 — Safe UTF-8 BOM Excel export for Doctor Shares', () => {
  it('exports doctor gross production and share at current percentage', () => {
    render(
      <V2DoctorSharesView
        doctors={[doctor]}
        treatments={[treatment]}
        implantCases={[]}
        patients={[patient]}
        onBack={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل سهم پزشکان' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(1)
    const [filename, , rows] = vi.mocked(downloadUtf8BomCsv).mock.calls[0]
    expect(filename).toBe('minadent-doctor-shares')
    expect(rows[0]).toEqual(['دکتر مهدی امیری', 1, '40%', 10000000, 4000000])
  })
})
