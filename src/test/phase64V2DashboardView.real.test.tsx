import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2DashboardView } from '../v2/components/V2DashboardView'
import { clinicLocalDate } from '../lib/clinicDate'
import type {
  AppointmentWithRelations,
  Doctor,
  Patient,
  Payment,
  Treatment,
} from '../types'

describe('Phase 64 — Professional card-based V2DashboardView', () => {
  const today = clinicLocalDate()

  const patient = {
    id: 'pt-1',
    first_name: 'امیرحسین',
    last_name: 'مرادی',
    phone: '09123334455',
    file_number: 'MN-1041',
    is_active: true,
  } as Patient

  const doctor = {
    id: 'doc-1',
    name: 'دکتر مهدی امیری',
    is_active: true,
  } as unknown as Doctor

  const treatments = [
    {
      id: 'trt-1',
      patient_id: 'pt-1',
      doctor_id: 'doc-1',
      tooth_number: 16,
      procedure_name: 'روکش زیرکونیا',
      total_price: 8000000,
      treatment_date: today,
      status: 'completed',
    },
  ] as unknown as Treatment[]

  const payments = [
    {
      id: 'pay-1',
      patient_id: 'pt-1',
      amount: 5000000,
      payment_date: today,
      payment_method: 'card',
      status: 'completed',
    },
  ] as unknown as Payment[]

  const todayAppointments = [
    {
      id: 'apt-1',
      patient_id: 'pt-1',
      doctor_id: 'doc-1',
      patient,
      date: today,
      start_time: '11:00',
      status: 'confirmed',
      type: 'روکش زیرکونیا',
    },
  ] as AppointmentWithRelations[]

  it('renders all 6 urgent 1-tap actions and triggers callbacks', () => {
    const onQuickAction = vi.fn()
    render(
      <V2DashboardView
        todayLabel="۱ دی ۱۴۰۵"
        loading={false}
        patients={[patient]}
        todayAppointments={todayAppointments}
        treatments={treatments}
        payments={payments}
        implantCases={[]}
        doctors={[doctor]}
        todayRevenue={5000000}
        outstanding={3000000}
        pendingCheques={2}
        activeLabs={1}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={onQuickAction}
        onOpenPatient={() => {}}
      />,
    )

    for (const label of [
      'نوبت جدید',
      'ثبت پرونده',
      'ثبت درمان',
      'ثبت مالی',
      'مراحل ایمپلنت',
      'ثبت آزمایشگاه',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy()
    }

    fireEvent.click(screen.getByRole('button', { name: 'ثبت درمان' }))
    expect(onQuickAction).toHaveBeenCalledWith('treatments')
    fireEvent.click(screen.getByRole('button', { name: 'مراحل ایمپلنت' }))
    expect(onQuickAction).toHaveBeenCalledWith('implants')
    fireEvent.click(screen.getByRole('button', { name: 'ثبت آزمایشگاه' }))
    expect(onQuickAction).toHaveBeenCalledWith('lab')
  })

  it('displays fixed-slot clinical & financial fields on each dashboard card at first glance', () => {
    const onOpenPatient = vi.fn()
    render(
      <V2DashboardView
        todayLabel="۱ دی ۱۴۰۵"
        loading={false}
        patients={[patient]}
        todayAppointments={todayAppointments}
        treatments={treatments}
        payments={payments}
        implantCases={[]}
        doctors={[doctor]}
        todayRevenue={5000000}
        outstanding={3000000}
        pendingCheques={0}
        activeLabs={0}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={() => {}}
        onOpenPatient={onOpenPatient}
      />,
    )

    expect(screen.getByText('امیرحسین مرادی')).toBeTruthy()
    expect(screen.getByTestId('v2-palmer-tooth')).toBeTruthy()
    expect(screen.getByText(/روکش زیرکونیا/)).toBeTruthy()
    expect(screen.getByText(/دکتر مهدی امیری/)).toBeTruthy()
    expect(screen.getByText(/مبلغ/)).toBeTruthy()
    expect(screen.getByText(/پرداخت/)).toBeTruthy()
    expect(screen.getAllByText(/بدهکار/).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'تماس' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'پیامک' })).toBeTruthy()

    fireEvent.click(screen.getByText('امیرحسین مرادی'))
    expect(onOpenPatient).toHaveBeenCalledWith(patient)
  })

  it('opens fullscreen quick search sheet and selects a matching patient', () => {
    const onOpenPatient = vi.fn()
    render(
      <V2DashboardView
        todayLabel="۱ دی ۱۴۰۵"
        loading={false}
        patients={[patient]}
        todayAppointments={[]}
        treatments={treatments}
        payments={payments}
        implantCases={[]}
        doctors={[doctor]}
        todayRevenue={0}
        outstanding={3000000}
        pendingCheques={0}
        activeLabs={0}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={() => {}}
        onOpenPatient={onOpenPatient}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'جستجوی سریع' }))
    const input = screen.getByPlaceholderText(/نام، موبایل/i)
    fireEvent.change(input, { target: { value: '0912333' } })
    expect(screen.getAllByText('امیرحسین مرادی').length).toBeGreaterThanOrEqual(1)
    fireEvent.click(screen.getAllByText('امیرحسین مرادی')[screen.getAllByText('امیرحسین مرادی').length - 1])
    expect(onOpenPatient).toHaveBeenCalledWith(patient)
  })
})
