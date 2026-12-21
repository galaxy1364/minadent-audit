import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, beforeEach } from 'vitest'
import {
  V2AuthSheet,
  V2_ACCOUNTS_KEY,
  V2_SESSION_KEY,
  hashPassword,
} from '../v2/components/V2AuthSheet'

describe('Phase 69 — Hashed login & manager-controlled staff accounts (V2AuthSheet)', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('creates the first manager account with hashed password (never plaintext)', async () => {
    let latestSession = null as unknown
    render(
      <V2AuthSheet
        open
        onClose={() => {}}
        session={null}
        onSessionChange={(s) => {
          latestSession = s
        }}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText('نام مدیر'), { target: { value: 'دکتر امیری' } })
    fireEvent.change(screen.getByPlaceholderText('manager@gmail.com'), { target: { value: 'admin@gmail.com' } })
    fireEvent.change(screen.getByPlaceholderText(/رمز عبور/), { target: { value: 'StrongPass123' } })
    fireEvent.click(screen.getByRole('button', { name: 'ثبت اولین حساب مدیر' }))

    await waitFor(() => {
      expect(latestSession).toBeTruthy()
    })

    const stored = window.localStorage.getItem(V2_ACCOUNTS_KEY) || ''
    expect(stored).not.toContain('StrongPass123')
    expect(stored).toContain('admin@gmail.com')
    expect(window.localStorage.getItem(V2_SESSION_KEY)).toContain('manager')
  })

  it('allows signing in with valid hashed credentials and rejects wrong password', async () => {
    const hash = await hashPassword('DoctorPass99')
    window.localStorage.setItem(
      V2_ACCOUNTS_KEY,
      JSON.stringify([
        {
          id: 'acc-doc',
          name: 'دکتر کریمی',
          email: 'karimi@gmail.com',
          passwordHash: hash,
          role: 'doctor',
          active: true,
          createdAt: new Date().toISOString(),
        },
      ]),
    )

    let latestSession: { role?: string } | null = null
    render(
      <V2AuthSheet
        open
        onClose={() => {}}
        session={null}
        onSessionChange={(s) => {
          latestSession = s
        }}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText('your-email@gmail.com'), { target: { value: 'karimi@gmail.com' } })
    fireEvent.change(screen.getByPlaceholderText('رمز عبور'), { target: { value: 'WrongPass' } })
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }))

    await waitFor(() => {
      expect(screen.getByText('رمز عبور اشتباه است.')).toBeTruthy()
    })
    expect(latestSession).toBeNull()

    fireEvent.change(screen.getByPlaceholderText('رمز عبور'), { target: { value: 'DoctorPass99' } })
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }))

    await waitFor(() => {
      expect(latestSession?.role).toBe('doctor')
    })
  })
})
