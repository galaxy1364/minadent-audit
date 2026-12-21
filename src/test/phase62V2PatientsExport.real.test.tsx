import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { downloadUtf8BomCsv } from '../lib/csvExport'
import { V2PatientsView } from '../v2/components/V2PatientsView'
import type { Patient, Treatment } from '../types'

vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: vi.fn(),
}))

const patient = {
  id: 'p1',
  file_number: '1090',
  first_name: 'لیلا',
  last_name: 'موسوی',
  phone: '09123339988',
  insurance_info: 'سلامت',
  allergies: 'پنی‌سیلین',
  anticoagulant_use: true,
  is_active: true,
} as unknown as Patient

const treatment = {
  id: 't1',
  patient_id: 'p1',
  total_price: 4500000,
  status: 'completed',
} as unknown as Treatment

describe('Phase 62 — Safe UTF-8 BOM Excel export for Patient Directory', () => {
  it('exports filtered patient directory with safety flags and exact balance', () => {
    render(
      <V2PatientsView
        patients={[patient]}
        treatments={[treatment]}
        payments={[]}
        implantCases={[]}
        onSelectPatient={vi.fn()}
        onPatientCreated={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل بیماران' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(1)
    const [filename, , rows] = vi.mocked(downloadUtf8BomCsv).mock.calls[0]
    expect(filename).toBe('minadent-patients')
    expect(rows[0]).toEqual(['1090', 'لیلا موسوی', '09123339988', 'سلامت', 'پنی‌سیلین', 'بله', 4500000])
  })
})
