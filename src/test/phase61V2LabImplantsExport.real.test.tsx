import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { downloadUtf8BomCsv } from '../lib/csvExport'
import { V2LabImplantsView } from '../v2/components/V2LabImplantsView'
import type { ImplantCase, LabOrder, Patient } from '../types'

vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: vi.fn(),
}))

const patient = { id: 'p1', first_name: 'رضا', last_name: 'سعیدی', is_active: true } as unknown as Patient
const lab = { id: 'l1', patient_id: 'p1', work_type: 'روکش', tooth_number: '16', shade: 'A2', status: 'received', cost: 4000000 } as unknown as LabOrder
const implant = { id: 'im1', patient_id: 'p1', brand: 'Osstem', tooth_number: '26', lot_number: 'LOT-9', warranty_years: 10, total_cost: 12000000 } as unknown as ImplantCase

describe('Phase 61 — Safe UTF-8 BOM Excel export for Lab & Implants', () => {
  it('exports lab orders and implant passport records via downloadUtf8BomCsv', () => {
    render(
      <V2LabImplantsView
        initialTab="lab"
        labOrders={[lab]}
        implantCases={[implant]}
        patients={[patient]}
        onBack={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل لابراتوار' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(1)
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[0][0]).toContain('minadent-lab-')

    fireEvent.click(screen.getByRole('tab', { name: /ایمپلنت/ }))
    fireEvent.click(screen.getByRole('button', { name: 'خروجی اکسل ایمپلنت' }))
    expect(downloadUtf8BomCsv).toHaveBeenCalledTimes(2)
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[1][0]).toContain('minadent-implants-')
    expect(vi.mocked(downloadUtf8BomCsv).mock.calls[1][2][0]).toContain('LOT-9')
  })
})
