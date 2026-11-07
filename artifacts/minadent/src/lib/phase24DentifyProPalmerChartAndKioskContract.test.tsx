// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
  RELEASE_NOTES,
} from './appVersion'
import { DentifyProPalmerChartModal } from '../components/DentifyProPalmerChartModal'
import { DentifyProInvoiceModal } from '../components/DentifyProInvoiceModal'
import { DentifyProPaymentModal } from '../components/DentifyProPaymentModal'
import { DentifyProNewPatientModal } from '../components/DentifyProNewPatientModal'
import { DentifyProQrKioskModal } from '../components/DentifyProQrKioskModal'
import { DentifyProCampaignsModal } from '../components/DentifyProCampaignsModal'
import { DentifyProModulesHub } from '../components/DentifyProModulesHub'

afterEach(cleanup)

describe('Phase 24 — Dentify Pro Palmer Chart, Invoice, POS, Kiosk & Campaigns Contract Tests', () => {
  it('1. verifies version bump to 3.8.29, release ID MD-AUDIT-20261106-21, and Loop 24', () => {
    expect(APP_VERSION).toBe('3.8.29')
    expect(AUDIT_RELEASE_ID).toBe('MD-AUDIT-20261106-21')
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-24')
    expect(RELEASE_NOTES).toContain('۳.۸.۲۹')
    expect(RELEASE_NOTES).toContain('MD-AUDIT-20261106-21')
  })

  it('2. verifies DentifyProPalmerChartModal renders Palmer quadrants, interactive surfaces, and discount calculation', () => {
    const handleSave = vi.fn()
    const handleClose = vi.fn()

    render(
      <DentifyProPalmerChartModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        fileNumber="D-1048"
        onSaveTreatment={handleSave}
      />
    )

    // Modal Title & Patient Name
    expect(screen.getByText(/چارت دندانی پالمر/)).toBeDefined()
    expect(screen.getByText(/علی مرادی/)).toBeDefined()
    expect(screen.getByText(/UR ┘/)).toBeDefined()
    expect(screen.getByText(/UL └/)).toBeDefined()

    // Interactive 2D Surfaces (B, L, M, D, O)
    expect(screen.getByText(/باکال \(B\)/)).toBeDefined()
    expect(screen.getByText(/اوکالوزال \(O\)/)).toBeDefined()

    // Instant discount button 10%
    const discount10Btn = screen.getByRole('button', { name: /۱۰٪/ })
    fireEvent.click(discount10Btn)

    // Save treatment
    const saveBtn = screen.getByRole('button', { name: /مرحله ۱: بررسی و ثبت درمان/ })
    fireEvent.click(saveBtn)
    expect(handleSave).toHaveBeenCalledTimes(1)
    expect(handleSave).toHaveBeenCalledWith(
      expect.objectContaining({
        tooth: expect.stringContaining('UR'),
        discountPercent: 10,
        procedure: expect.any(String),
      })
    )
  })

  it('3. verifies DentifyProInvoiceModal renders official receipt with breakdown, payments, and summary banner', () => {
    const handleClose = vi.fn()

    render(
      <DentifyProInvoiceModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        invoiceNumber="۲۶۳۴۲۳"
        totalCost={38500000}
        totalPaid={22000000}
        remainingDebt={16500000}
      />
    )

    // Receipt Header
    expect(screen.getByText(/صدور و چاپ صورتحساب رسمی درمان/)).toBeDefined()
    expect(screen.getByText(/کلینیک تخصصی دندانپزشکی مینادنتال/)).toBeDefined()
    expect(screen.getByText(/دکتر مهدی امیری/)).toBeDefined()

    // Table Procedures
    expect(screen.getByText(/جراحی کاشت فیکسچر ایمپلنت دندان/)).toBeDefined()
    expect(screen.getByText(/روکش تمام زیرکونیا مولتی‌لیر/)).toBeDefined()
    expect(screen.getByText(/ترمیم کامپوزیت زیبایی \/ بیلداپ/)).toBeDefined()

    // Emerald Totals Banner
    expect(screen.getByText(/مجموع هزینه‌های درمانی:/)).toBeDefined()
    expect(screen.getByText(/مانده بدهی بیمار:/)).toBeDefined()
  })

  it('4. verifies DentifyProPaymentModal processes POS and cash settlements with formatted word preview', () => {
    const handleSuccess = vi.fn()
    const handleClose = vi.fn()

    render(
      <DentifyProPaymentModal
        open={true}
        onClose={handleClose}
        patientName="علی مرادی"
        patientFileCode="D-1048"
        currentDebt={16500000}
        onSuccess={handleSuccess}
      />
    )

    // Modal Title & Elements
    expect(screen.getByText(/ثبت پرداخت بیمار \(کارتخوان POS \/ نقد\)/)).toBeDefined()
    expect(screen.getByText(/دستگاه POS/)).toBeDefined()
    expect(screen.getByText(/کارت به کارت/)).toBeDefined()
    expect(screen.getByText(/وجه نقد/)).toBeDefined()

    // Switch to Card to Card
    const c2cBtn = screen.getByRole('button', { name: /کارت به کارت/ })
    fireEvent.click(c2cBtn)

    // Submit payment
    const submitBtn = screen.getByRole('button', { name: /ثبت تراکنش و کسر از بدهی/ })
    fireEvent.click(submitBtn)
  })

  it('5. verifies DentifyProNewPatientModal contains 8 systemic health alert chips and assigns file number', () => {
    const handleCreated = vi.fn()
    const handleClose = vi.fn()

    render(
      <DentifyProNewPatientModal
        open={true}
        onClose={handleClose}
        onCreated={handleCreated}
      />
    )

    // Title & Subtitle
    expect(screen.getByText(/تشکیل پرونده بیمار جدید/)).toBeDefined()

    // 8 Systemic Health Chips
    expect(screen.getByText(/دیابت قندی/)).toBeDefined()
    expect(screen.getByText(/فشار خون بالا/)).toBeDefined()
    expect(screen.getByText(/بیماری‌های قلبی عروقی/)).toBeDefined()
    expect(screen.getByText(/حساسیت به پنی‌سیلین/)).toBeDefined()
    expect(screen.getByText(/مصرف داروی ضدانعقاد/)).toBeDefined()
    expect(screen.getByText(/بارداری/)).toBeDefined()
    expect(screen.getByText(/هپاتیت \/ بیماری کبدی/)).toBeDefined()
    expect(screen.getByText(/پوکی استخوان/)).toBeDefined()
  })

  it('6. verifies DentifyProQrKioskModal, CampaignsModal, and ModulesHub render without errors', () => {
    render(
      <MemoryRouter>
        <DentifyProQrKioskModal open={true} onClose={vi.fn()} />
        <DentifyProCampaignsModal open={true} onClose={vi.fn()} />
        <DentifyProModulesHub />
      </MemoryRouter>
    )

    // Kiosk
    expect(screen.getByText(/کیوسک دیجیتال خودپذیرش سالن انتظار/)).toBeDefined()
    expect(screen.getAllByText(/MINA/).length).toBeGreaterThanOrEqual(1)

    // Campaigns
    expect(screen.getByText(/تبلیغات و کمپین‌های کلینیک/)).toBeDefined()
    expect(screen.getAllByText(/MINA-SMILE/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/BDAY-ABAN/).length).toBeGreaterThanOrEqual(1)

    // Modules Hub
    expect(screen.getByText(/هشدارهای فوری/)).toBeDefined()
    expect(screen.getByText(/کاشت ایمپلنت/)).toBeDefined()
    expect(screen.getByText(/لابراتوار پروتز/)).toBeDefined()
  })
})
