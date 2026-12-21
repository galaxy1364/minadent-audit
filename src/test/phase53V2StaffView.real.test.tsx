import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { V2StaffView } from '../v2/components/V2StaffView'
import type { Doctor, Staff } from '../types'

const staff = [
  { id: 's1', full_name: 'دکتر مهدی امیری', role: 'owner', phone: '09121110000', is_active: true },
  { id: 's2', full_name: 'زهرا منشی', role: 'receptionist', phone: '09122220000', is_active: true },
] as unknown as Staff[]

const doctors = [
  { id: 'd1', name: 'دکتر مهدی امیری', specialty: 'جراح و ایمپلنتولوژیست', medical_council_number: '123456', is_active: true },
] as unknown as Doctor[]

describe('Phase 53 — Native V2StaffView with strict RBAC permission summary', () => {
  it('distinguishes manager vs restricted staff permissions clearly and blocks hard delete', () => {
    render(<V2StaffView staff={staff} doctors={doctors} onBack={vi.fn()} />)

    expect(screen.getByText('ویرایش کامل')).toBeTruthy()
    expect(screen.getByText('محدود')).toBeTruthy()

    fireEvent.click(screen.getByText('زهرا منشی'))
    expect(screen.getByText('فقط مدیر')).toBeTruthy()
    expect(screen.getByText('مسدود (فقط بایگانی)')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /پزشکان/ }))
    expect(screen.getByText('جراح و ایمپلنتولوژیست • نظام‌پزشکی ۱۲۳۴۵۶')).toBeTruthy()
  })
})
