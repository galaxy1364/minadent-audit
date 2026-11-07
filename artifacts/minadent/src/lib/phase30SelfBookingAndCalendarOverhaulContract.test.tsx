// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import {
  DentifyProSelfBookingModal,
  DENTAL_SERVICES,
  AVAILABLE_DOCTORS,
} from '../components/DentifyProSelfBookingModal'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
} from './appVersion'

afterEach(() => {
  cleanup()
})

describe('Phase 30 Contract — Self-Booking Portal, Calendar Overhaul & Unified Top Dock', () => {
  it('verifies app version 3.8.35+ and audit release ID MD-AUDIT-20261106-27+', () => {
    expect(APP_VERSION >= '3.8.35').toBe(true)
    expect(AUDIT_RELEASE_ID.startsWith('MD-AUDIT-20261106-')).toBe(true)
    expect(
      AUDIT_EXTENDED_LOOP_PHASES.includes('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-30')
    ).toBe(true)
  })

  it('renders DentifyProSelfBookingModal with 3-step wizard matching Image 4', () => {
    render(<DentifyProSelfBookingModal open={true} onClose={vi.fn()} />)

    // Modal dialog container
    const modal = screen.getByTestId('dentify-pro-self-booking-modal')
    expect(modal).toBeDefined()

    // Title and badge
    expect(screen.getByText('پورتال نوبت‌دهی آنلاین اختصاصی بیمار')).toBeDefined()
    expect(screen.getByText('Self-Booking')).toBeDefined()
    expect(screen.getByText(/کلینیک دندانپزشکی مینادنتال/)).toBeDefined()

    // 3 Steps
    expect(screen.getByText('خدمت و پزشک')).toBeDefined()
    expect(screen.getByText('زمان نوبت')).toBeDefined()
    expect(screen.getByText('سوابق سلامت و بیعانه')).toBeDefined()

    // Core Dental Services from Image 4
    expect(screen.getByText('معاینه و طرح درمان تخصصی')).toBeDefined()
    expect(screen.getByText('جرم‌گیری و بروساژ دو فک')).toBeDefined()
    expect(screen.getByText('ترمیم کامپوزیت همرنگ')).toBeDefined()
    expect(screen.getByText('مشاوره و ارزیابی ایمپلنت')).toBeDefined()
    expect(screen.getByText('درمان ریشه تخصصی (اندو)')).toBeDefined()

    // Next step button
    const nextBtn = screen.getByText(/مرحله بعد: انتخاب روز و ساعت/)
    expect(nextBtn).toBeDefined()
  })

  it('navigates through step 1 to step 2 and step 3 in Self-Booking wizard', () => {
    render(<DentifyProSelfBookingModal open={true} onClose={vi.fn()} />)

    // Select second service (جرم‌گیری و بروساژ دو فک)
    const scalingService = screen.getByText('جرم‌گیری و بروساژ دو فک')
    fireEvent.click(scalingService)

    // Click Next to Step 2
    const nextBtn1 = screen.getByText(/مرحله بعد: انتخاب روز و ساعت/)
    fireEvent.click(nextBtn1)

    // In Step 2: verify time slots & date selection
    expect(screen.getByText('۲. انتخاب روز و ساعت نوبت:')).toBeDefined()
    expect(screen.getByText('۱۰:۳۰')).toBeDefined()
    expect(screen.getByText('فردا (شنبه)')).toBeDefined()

    // Click Next to Step 3
    const nextBtn2 = screen.getByText(/مرحله بعد: سوابق سلامت و بیعانه/)
    fireEvent.click(nextBtn2)

    // In Step 3: verify health questionnaire & patient info
    expect(screen.getByText('۳. اطلاعات تماس و سوابق پزشکی:')).toBeDefined()
    expect(screen.getByText(/حساسیت دارویی \(پنی‌سیلین\)/)).toBeDefined()
    expect(screen.getByText(/مبلغ بیعانه جهت تثبیت نوبت:/)).toBeDefined()
  })

  it('verifies DENTAL_SERVICES constants conform to clinical requirements', () => {
    expect(DENTAL_SERVICES.length).toBe(5)
    expect(DENTAL_SERVICES.map((s) => s.id)).toEqual([
      'consultation',
      'scaling',
      'composite',
      'implant_consult',
      'endo',
    ])
    // All deposit amounts are positive numbers
    DENTAL_SERVICES.forEach((s) => {
      expect(s.depositAmount).toBeGreaterThan(0)
      expect(s.durationMinutes).toBeGreaterThan(0)
    })
    expect(AVAILABLE_DOCTORS.length).toBeGreaterThanOrEqual(2)
  })
})
