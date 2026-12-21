import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { downloadUtf8BomCsv } from '../lib/csvExport'
import { V2BillingView } from '../v2/components/V2BillingView'
import type { Patient, Payment, Treatment } from '../types'

vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: vi.fn(),
}))

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'امیر',
  last_name: 'رحیمی',
  phone: '09120001122',
  is_active: true,
} as unknown as Patient

const payment = {
  id: 'pay1',
  patient_id: 'p1',
  amount: 2500000,
  payment_method: 'card',
  payment_date: '2026-12-20',
  status: 'completed',
  notes: 'قسط اول',
} as unknown as Payment

const treatment = {
  id: 't1',
  patient_id: 'p1',
  total_price: 5000000,
  status: 'completed',
} as unknown as Treatment

describe('Phase 58 — Safe UTF-8 BOM Persian Excel/CSV export in V2BillingView', () => {
  it('exports active tab rows via downloadUtf8BomCsv (CWE-1236 protected helper)', () => {
    render(
      <V2BillingView
        patients={[patient]}
        payments={[payment]}
        treatments={[treatment]}
        implantCases={[]}
        cheques={[]}
        outstanding={2500000}
        onReload={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل فارسی' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(1)
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[0][0]).toContain('minadent-payments-')
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[0][2][0]).toContain('امیر رحیمی')

    fireEvent.click(screen.getByRole('tab', { name: /بدهکاران/ }))
    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل فارسی' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(2)
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[1][0]).toContain('minadent-debtors-')
  })
})
