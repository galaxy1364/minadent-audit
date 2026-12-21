import React from 'react'
import { render, screen } from '@testing-library/react'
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

  it('hides clinic cash KPIs when signed in as پزشک account (no role switcher clutter)', () => {
    window.localStorage.setItem(
      'minadent_v2_active_session_v1',
      JSON.stringify({
        accountId: 'acc-doc',
        name: 'دکتر امیری',
        email: 'doc@gmail.com',
        role: 'doctor',
        signedInAt: new Date().toISOString(),
      }),
    )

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

    expect(screen.queryByRole('tablist', { name: 'نقش فعال داشبورد' })).toBeNull()
    expect(screen.queryByText('دریافتی امروز (تومان)')).toBeNull()
    expect(screen.queryByText('مطالبات باز (تومان)')).toBeNull()
    expect(screen.getByText('در انتظار ویزیت')).toBeTruthy()
    expect(screen.getByText('درمان‌های ثبت‌شده')).toBeTruthy()
    expect(screen.getByText('لابراتوار فعال')).toBeTruthy()
  })

  it('renders compact pulsing flag icons (چک ضمانت) and borderless تماس/پیامک links on debtor card', () => {
    render(
      <V2DashboardView
        todayLabel="۱ دی ۱۴۰۵"
        loading={false}
        patients={[patient]}
        todayAppointments={todayAppointments}
        treatments={treatments}
        payments={payments}
        implantCases={[]}
        cheques={[{ id: 'chq-1', patient_id: 'pt-1', status: 'pending', purpose: 'guarantee', due_date: today } as never]}
        paymentPlans={[{ id: 'pl-1', patient_id: 'pt-1', status: 'active', installments: [{ id: 'i-1', status: 'pending', due_date: today }] } as never]}
        doctors={[doctor]}
        todayRevenue={4000000}
        outstanding={6000000}
        pendingCheques={1}
        activeLabs={0}
        menuItems={[]}
        onRefresh={() => {}}
        onQuickAction={() => {}}
        onOpenPatient={() => {}}
      />,
    )

    expect(screen.getByLabelText('چک ضمانت')).toBeTruthy()
    expect(screen.getByLabelText('اقساط فعال')).toBeTruthy()
    expect(screen.getAllByText(/چک /).length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText(/بدهکار/).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'تماس' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'پیامک' })).toBeTruthy()
  })
})
