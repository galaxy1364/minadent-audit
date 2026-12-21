import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { downloadUtf8BomCsv } from '../lib/csvExport'
import { V2PatientProfile } from '../v2/components/V2PatientProfile'
import type { Doctor, Patient, Payment, Treatment } from '../types'

vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: vi.fn(),
}))

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  file_number: '1042',
  first_name: 'ندا',
  last_name: 'کریمی',
  is_active: true,
} as unknown as Patient

const doctor = { id: 'd1', name: 'دکتر مهدی امیری' } as unknown as Doctor

const treatment = {
  id: 't1',
  patient_id: 'p1',
  doctor_id: 'd1',
  procedure_name: 'عصب‌کشی',
  tooth_number: '16',
  total_price: 5000000,
  status: 'completed',
  created_at: '2026-12-01T10:00:00Z',
} as unknown as Treatment

const payment = {
  id: 'pay1',
  patient_id: 'p1',
  amount: 2000000,
  payment_method: 'card',
  payment_date: '2026-12-02',
  status: 'completed',
  created_at: '2026-12-02T10:00:00Z',
} as unknown as Payment

describe('Phase 59 — Safe UTF-8 BOM Excel/CSV export of patient running-balance history', () => {
  it('exports chronological running-balance history with doctor, tooth, and exact balance at each step', () => {
    render(
      <V2PatientProfile
        patient={patient}
        treatments={[treatment]}
        payments={[payment]}
        cheques={[]}
        labOrders={[]}
        implantCases={[]}
        doctors={[doctor]}
        onBack={vi.fn()}
        onOpenLegacyRoute={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: /تاریخچه/ }))
    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل تاریخچه بیمار' }))

    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(1)
    const [filename, headers, rows] = vi.mocked(downloadUtf8BomCsv).mock.calls[0]
    expect(filename).toBe('minadent-history-1042')
    expect(headers).toContain('مانده آن زمان')
    expect(rows).toHaveLength(2)
    // Newest first: payment leaving 3,000,000 بدهکار
    expect(rows[0][6]).toBe(3000000)
    expect(rows[0][7]).toBe('بدهکار')
  })
})
