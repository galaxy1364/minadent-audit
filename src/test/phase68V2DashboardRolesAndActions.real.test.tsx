import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { V2DashboardView } from '../v2/components/V2DashboardView'
import { clinicLocalDate } from '../lib/clinicDate'
import type {
  AppointmentWithRelations,
  Doctor,
  Patient,
  Payment,
  Treatment,
} from '../types'

describe('Phase 68 — Role-aware dashboard KPIs and 1-tap quick actions', () => {
  const today = clinicLocalDate()

  const patient = {
    id: 'pt-1',
    first_name: 'محمدرضا',
    last_name: 'سومالی',
    phone: '09121112233',
    is_active: true,
  } as Patient

  const doctor = { id: 'doc-1', name: 'دکتر امیری', is_active: true } as unknown as Doctor

  const treatments = [
    {
      id: 't-1',
      patient_id: 'pt-1',
      doctor_id: 'doc-1',
      tooth_number: 16,
      procedure_name: 'ایمپلنت',
      total_price: 10000000,
      date: today,
      status: 'completed',
    },
  ] as unknown as Treatment[]

  const payments = [
    {
      id: 'p-1',
      patient_id: 'pt-1',
      amount: 4000000,
      payment_date: today,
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
      start_time: '12:00',
      status: 'confirmed',
      type: 'جراحی',
    },
  ] as AppointmentWithRelations[]

  beforeEach(() => {
    window.localStorage.clear()
  })

  it('hides clinic cash KPIs when switched to پزشک role and shows clinical KPIs instead', () => {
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
        todayRevenue={4000000}
        outstanding={6000000}
        pendingCheques={1}
        activeLabs={2}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={() => {}}
        onOpenPatient={() => {}}
      />,
    )

    // Default manager sees clinic revenue
    expect(screen.getByText('دریافتی امروز (تومان)')).toBeTruthy()
    expect(screen.getByText('مطالبات باز (تومان)')).toBeTruthy()

    // Switch to Doctor role
    fireEvent.click(screen.getByRole('tab', { name: 'پزشک' }))
    expect(screen.queryByText('دریافتی امروز (تومان)')).toBeNull()
    expect(screen.queryByText('مطالبات باز (تومان)')).toBeNull()
    expect(screen.getByText('در انتظار ویزیت')).toBeTruthy()
    expect(screen.getByText('درمان‌های ثبت‌شده')).toBeTruthy()
    expect(screen.getByText('لابراتوار فعال')).toBeTruthy()
  })

  it('triggers 1-tap روی صندلی status update and تسویه quick pay on debtor card', () => {
    const onUpdateApptStatus = vi.fn()
    const onQuickPay = vi.fn()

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
        todayRevenue={4000000}
        outstanding={6000000}
        pendingCheques={0}
        activeLabs={0}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={() => {}}
        onOpenPatient={() => {}}
        onQuickPay={onQuickPay}
        onUpdateApptStatus={onUpdateApptStatus}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'روی صندلی' }))
    expect(onUpdateApptStatus).toHaveBeenCalledWith('apt-1', 'in_progress')

    fireEvent.click(screen.getByRole('button', { name: 'تسویه' }))
    expect(onQuickPay).toHaveBeenCalledWith(patient)
  })
})
