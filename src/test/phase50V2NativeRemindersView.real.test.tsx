import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2RemindersView } from '../v2/components/V2RemindersView'
import type { Cheque, ImplantCase, LabOrder, Patient, PaymentPlanWithRelations } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'زهرا',
  last_name: 'کاظمی',
  phone: '09124445566',
  is_active: true,
} as unknown as Patient

const cheque = {
  id: 'c1',
  patient_id: 'p1',
  amount: 3000000,
  due_date: '2026-12-25',
  status: 'pending',
} as unknown as Cheque

const plan = {
  id: 'pl1',
  patient_id: 'p1',
  installments: [
    { id: 'i1', installment_number: 2, amount: 1500000, due_date: '2026-12-20', status: 'overdue' },
  ],
} as unknown as PaymentPlanWithRelations

const implant = {
  id: 'im1',
  patient_id: 'p1',
  brand: 'Straumann',
  opg_reminder_date: '2027-04-01',
} as unknown as ImplantCase

const lab = {
  id: 'l1',
  patient_id: 'p1',
  work_type: 'روکش زیرکونیا',
  status: 'received',
} as unknown as LabOrder

describe('Phase 50 — Native unified V2RemindersView', () => {
  it('aggregates cheque, overdue installment, implant OPG, and ready lab reminders with SMS links', () => {
    render(
      <V2RemindersView
        patients={[patient]}
        cheques={[cheque]}
        paymentPlans={[plan]}
        implantCases={[implant]}
        labOrders={[lab]}
        onBack={vi.fn()}
        onOpenPatient={vi.fn()}
      />
    )

    expect(screen.getByText('چک زهرا کاظمی')).toBeTruthy()
    expect(screen.getByText('قسط ۲ — زهرا کاظمی')).toBeTruthy()
    expect(screen.getByText('کنترل ایمپلنت — زهرا کاظمی')).toBeTruthy()
    expect(screen.getByText('پروتز آماده — زهرا کاظمی')).toBeTruthy()

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(4)
    expect(links[0].getAttribute('href')).toContain('sms:09124445566?body=')

    fireEvent.click(screen.getByRole('tab', { name: /ایمپلنت/ }))
    expect(screen.getByText('کنترل ایمپلنت — زهرا کاظمی')).toBeTruthy()
    expect(screen.queryByText('چک زهرا کاظمی')).toBeNull()
  })
})
