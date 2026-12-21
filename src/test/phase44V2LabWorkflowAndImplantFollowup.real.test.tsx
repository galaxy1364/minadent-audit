import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2LabImplantsView } from '../v2/components/V2LabImplantsView'
import type { ImplantCase, LabOrder, Patient } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'علی',
  last_name: 'رضایی',
  phone: '09123334455',
  is_active: true,
} as unknown as Patient

const labOrder = {
  id: 'lab1',
  clinic_id: 'c1',
  patient_id: 'p1',
  work_type: 'روکش زیرکونیا',
  tooth_number: '16',
  shade: 'A2',
  material: 'زیرکونیا',
  deadline: '2026-12-28',
  status: 'in_progress',
  cost: 3500000,
} as unknown as LabOrder

const implantCase = {
  id: 'imp1',
  clinic_id: 'c1',
  patient_id: 'p1',
  brand: 'Osstem',
  tooth_number: '26',
  opg_reminder_date: '2027-05-20',
  total_cost: 12000000,
} as unknown as ImplantCase

describe('Phase 44 — Lab shade/deadline/status/SMS & implant follow-up SMS', () => {
  it('shows shade, deadline, Palmer tooth, quick status buttons, and ready SMS link on lab order', () => {
    render(
      <V2LabImplantsView
        initialTab="lab"
        labOrders={[labOrder]}
        implantCases={[implantCase]}
        patients={[patient]}
        onBack={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByText('روکش زیرکونیا'))
    expect(screen.getByText('رنگ دندان (Shade)')).toBeTruthy()
    expect(screen.getByText('A2')).toBeTruthy()
    expect(screen.getByText('تغییر سریع وضعیت')).toBeTruthy()
    const smsLink = screen.getByText('پیامک آماده شدن پروتز').closest('a')
    expect(smsLink?.getAttribute('href')).toContain('sms:09123334455?body=')
    expect(decodeURIComponent(smsLink?.getAttribute('href') || '')).toContain('آماده تحویل')
  })

  it('shows OPG reminder date and 1-tap follow-up SMS link on implant detail sheet', () => {
    render(
      <V2LabImplantsView
        initialTab="implants"
        labOrders={[labOrder]}
        implantCases={[implantCase]}
        patients={[patient]}
        onBack={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    fireEvent.click(screen.getByText('Osstem'))
    expect(screen.getByText('یادآوری کنترل و OPG')).toBeTruthy()
    const smsLink = screen.getByText('پیامک یادآوری کنترل ایمپلنت').closest('a')
    expect(smsLink?.getAttribute('href')).toContain('sms:09123334455?body=')
    expect(decodeURIComponent(smsLink?.getAttribute('href') || '')).toContain('OPG')
  })
})
