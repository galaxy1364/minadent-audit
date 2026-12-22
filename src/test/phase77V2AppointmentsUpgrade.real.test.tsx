import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2AppointmentsView } from '../v2/components/V2AppointmentsView'
import { clinicLocalDate } from '../lib/clinicDate'
import type { AppointmentWithRelations, Patient } from '../types'

describe('Phase 77 — Upgraded V2AppointmentsView (smart duration, conflict guard, inline patient)', () => {
  const today = clinicLocalDate()
  const patient = {
    id: 'pt-1',
    first_name: 'سارا',
    last_name: 'کریمی',
    phone: '09121112233',
    is_active: true,
  } as Patient

  const appointments = [
    {
      id: 'apt-1',
      patient_id: 'pt-1',
      patient,
      date: today,
      start_time: '10:00',
      end_time: '10:45',
      duration_minutes: 45,
      status: 'confirmed',
      type: 'ترمیم',
    },
  ] as AppointmentWithRelations[]

  it('detects overlapping time conflict, applies smart procedure duration, and opens monthly calendar', () => {
    const onOpenCalendar = vi.fn()
    render(
      <V2AppointmentsView
        appointments={appointments}
        patients={[patient]}
        onReload={async () => {}}
        onOpenPatient={() => {}}
        onOpenCalendar={onOpenCalendar}
      />,
    )

    // Jump to monthly Jalali calendar
    fireEvent.click(screen.getByRole('button', { name: 'تقویم ماهانه ایرانی' }))
    expect(onOpenCalendar).toHaveBeenCalledTimes(1)

    // Open create sheet — default 10:00 overlaps 10:00–10:45!
    fireEvent.click(screen.getByRole('button', { name: 'ثبت نوبت جدید' }))
    expect(screen.getByTestId('v2-appt-conflict-warning')).toBeTruthy()
    expect(screen.getByText(/تداخل ساعت با نوبت سارا کریمی/)).toBeTruthy()

    // Select implant preset (smart 60m duration)
    fireEvent.click(screen.getByRole('button', { name: /ایمپلنت/ }))
    const durationSelect = screen.getByLabelText(/مدت/) as HTMLSelectElement
    expect(durationSelect.value).toBe('60')

    // Toggle inline new patient creation
    fireEvent.click(screen.getByRole('button', { name: 'ثبت بیمار جدید' }))
    expect(screen.getByPlaceholderText('نام و نام خانوادگی')).toBeTruthy()
    expect(screen.getByPlaceholderText('0912...')).toBeTruthy()
  })
})
