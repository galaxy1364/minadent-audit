// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import React from 'react'
import { DentifyProLabWorkOrderModal } from '../components/DentifyProLabWorkOrderModal'
import { DentifyProInvoiceModal } from '../components/DentifyProInvoiceModal'
import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    pop: vi.fn(),
    error: vi.fn(),
    swipe: vi.fn(),
    success: vi.fn(),
    cancel: vi.fn(),
  },
  stopContinuousHaptic: vi.fn(),
  startContinuousHaptic: vi.fn(),
}))

afterEach(() => {
  cleanup()
})

describe('Phase 34 Prosthetics Lab Work Order & Official Invoice Contract', () => {
  it('CONTRACT-PHASE34-METADATA: verifies release 3.8.39+, MD-AUDIT-20261106-31+, and Phase 34 loop registration', () => {
    expect(APP_VERSION >= '3.8.39').toBe(true)
    expect(AUDIT_RELEASE_ID >= 'MD-AUDIT-20261106-31').toBe(true)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-34')
  })

  it('CONTRACT-PHASE34-LAB-MODAL-PHOTO4: verifies DentifyProLabWorkOrderModal matches Photo 4 fields and buttons', () => {
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    render(
      <DentifyProLabWorkOrderModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        toothCode="UR6"
        workType="روکش تمام زیرکونیا"
        shade="A2"
        cost={2500000}
        dueDate="۱۴۰۳/۰۸/۲۲"
        labName="لابراتوار دیجیتال پیشرو"
        onSuccess={handleSuccess}
      />
    )

    // Modal root
    const modal = screen.getByTestId('dentify-pro-lab-modal')
    expect(modal).toBeTruthy()

    // Title and Subtitle matching Photo 4
    expect(screen.getByText('ثبت سفارش لابراتوار پروتز')).toBeTruthy()
    expect(screen.getByText('پروتزهای دندانی و دیجیتال')).toBeTruthy()

    // Form Labels matching Photo 4
    expect(screen.getByText('انتخاب بیمار')).toBeTruthy()
    expect(screen.getByText('نوع کار پروتزی')).toBeTruthy()
    expect(screen.getByText(/شید و رنگ/i)).toBeTruthy()
    expect(screen.getByText(/دندان \/ موقعیت/i)).toBeTruthy()
    expect(screen.getByText('لابراتوار همکار')).toBeTruthy()
    expect(screen.getByText('تاریخ مقرر تحویل')).toBeTruthy()
    expect(screen.getByText(/هزینه لابراتوار/i)).toBeTruthy()

    // Values in fields
    expect(screen.getByDisplayValue('علی مرادی (D-1048)')).toBeTruthy()
    expect(screen.getByDisplayValue('روکش تمام زیرکونیا')).toBeTruthy()
    expect(screen.getByDisplayValue('A2')).toBeTruthy()
    expect(screen.getByDisplayValue('دندان ۶ بالا راست (UR6)')).toBeTruthy()
    expect(screen.getByDisplayValue('لابراتوار دیجیتال پیشرو')).toBeTruthy()
    expect(screen.getByDisplayValue('۱۴۰۳/۰۸/۲۲')).toBeTruthy()
    expect(screen.getByDisplayValue('2500000')).toBeTruthy()

    // Formatted currency subtext in purple
    expect(screen.getByText(/معادل:.*۲.*۵۰۰.*۰۰۰.*تومان/i)).toBeTruthy()

    // Buttons matching Photo 4
    const submitBtn = screen.getByTestId('lab-save-order-button')
    expect(submitBtn).toBeTruthy()
    expect(submitBtn.textContent).toContain('ثبت و ارسال به لابراتوار')

    const cancelBtn = screen.getByText('انصراف')
    expect(cancelBtn).toBeTruthy()

    // Print slip button
    expect(screen.getByTestId('lab-slip-print-button')).toBeTruthy()

    // Submit action triggers success
    fireEvent.click(submitBtn)
    expect(handleSuccess).toHaveBeenCalled()
  })

  it('CONTRACT-PHASE34-INVOICE-MODAL-PHOTO1: verifies DentifyProInvoiceModal matches Photo 1 official receipt', () => {
    const handleClose = vi.fn()

    render(
      <DentifyProInvoiceModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        nationalId="۰۰۱۲۸۴۷۵۹۱"
        phone="۰۹۱۲۳۴۵۶۷۸۹"
        invoiceNumber="۲۶۳۴۲۳"
        issueDate="۱۴۰۳/۰۸/۱۵"
        totalCost={38500000}
        totalPaid={22000000}
        remainingDebt={16500000}
      />
    )

    const modal = screen.getByTestId('dentify-pro-invoice-modal')
    expect(modal).toBeTruthy()

    // Header Title & Print Button matching Photo 1
    expect(screen.getByText('صدور و چاپ صورتحساب رسمی درمان')).toBeTruthy()
    expect(screen.getByText('جهت ارائه به بیمار و بیمه‌های تکمیلی')).toBeTruthy()
    expect(screen.getByText(/چاپ فیش \(Print\)/i)).toBeTruthy()

    // Patient credentials matching Photo 1
    expect(screen.getByText('علی مرادی')).toBeTruthy()
    expect(screen.getByText('D-1048')).toBeTruthy()
    expect(screen.getByText('۰۰۱۲۸۴۷۵۹۱')).toBeTruthy()
    expect(screen.getByText('۰۹۱۲۳۴۵۶۷۸۹')).toBeTruthy()

    // Treatments table with UR6, UR5, LL6
    expect(screen.getByText('UR6')).toBeTruthy()
    expect(screen.getByText('جراحی کاشت فیکسچر ایمپلنت دندان')).toBeTruthy()
    expect(screen.getByText('UR5')).toBeTruthy()
    expect(screen.getByText('روکش تمام زیرکونیا مولتی‌لیر')).toBeTruthy()
    expect(screen.getByText('LL6')).toBeTruthy()
    expect(screen.getByText('ترمیم کامپوزیت زیبایی / بیلداپ')).toBeTruthy()

    // Payments & Sayad cheques subtext
    expect(screen.getByText(/پرداختی‌ها و رسید کارتخوان:/i)).toBeTruthy()
    expect(screen.getByText(/پیش‌پرداخت جراحی ایمپلنت/i)).toBeTruthy()
    expect(screen.getByText(/قسط اول درمانی/i)).toBeTruthy()
    expect(screen.getByText(/۲ فقره چک صیادی به مبلغ ۴٬۱۵۰٬۰۰۰ تومان نزد کلینیک/i)).toBeTruthy()

    // Grand totals emerald banner with golden remaining debt
    expect(screen.getByText('مجموع هزینه‌های درمانی:')).toBeTruthy()
    expect(screen.getByText('مجموع دریافتی کلینیک:')).toBeTruthy()
    expect(screen.getByText('مانده بدهی بیمار:')).toBeTruthy()
    expect(screen.getByText(/۱۶.*۵۰۰.*۰۰۰.*تومان/i)).toBeTruthy()

    // Signature stamp box
    expect(screen.getByText('محل امضا و مهر پزشک')).toBeTruthy()
  })
})
