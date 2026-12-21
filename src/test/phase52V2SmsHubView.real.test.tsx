import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2SmsHubView } from '../v2/components/V2SmsHubView'
import type { Patient, Treatment } from '../types'

const patient = {
  id: 'p1',
  clinic_id: 'c1',
  first_name: 'فاطمه',
  last_name: 'احمدی',
  phone: '09126667788',
  is_active: true,
} as unknown as Patient

const treatment = {
  id: 't1',
  patient_id: 'p1',
  total_price: 6000000,
  status: 'completed',
} as unknown as Treatment

describe('Phase 52 — Native V2SmsHubView with ready Persian templates', () => {
  it('switches templates and auto-fills exact owed balance in sms link', () => {
    render(
      <V2SmsHubView
        patients={[patient]}
        payments={[]}
        treatments={[treatment]}
        implantCases={[]}
        onBack={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'یادآوری بدهی' }))
    const sendLink = screen.getByRole('link', { name: /ارسال پیامک به فاطمه احمدی/ })
    const href = decodeURIComponent(sendLink.getAttribute('href') || '')
    expect(href).toContain('sms:09126667788?body=')
    expect(href).toContain('۶,۰۰۰,۰۰۰')
  })
})
