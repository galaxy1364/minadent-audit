// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { DentalRadiologyViewer, calculateCalibratedMillimeters } from '../components/DentalRadiologyViewer'
import { processPcPosTransaction, prepareLivePcPosDispatch } from './pcPosEngine'
import { submitElectronicPrescription, DENTAL_FORMULARY } from './electronicPrescriptionGateway'
import { evaluateSayadCreditRisk } from './sayadLiveEngine'

afterEach(cleanup)

describe('PHASE 2 CLINICAL LOOP — MD-RAD-CALIB-001: کالیبراسیون میلی‌متری رادیولوژی با شاخص مرجع', () => {
  it('بدون شاخص مرجع، مقدار میلی‌متری برنمی‌گرداند (null) و پس از کالیبراسیون با مرجع مشخص، طول واقعی را به میلی‌متر محاسبه می‌کند', () => {
    expect(calculateCalibratedMillimeters(120, null, 10)).toBeNull()
    expect(calculateCalibratedMillimeters(120, 60, null)).toBeNull()
    // مرجع ۱۰ میلی‌متر = ۵۰ پیکسل -> فاصله ۷۵ پیکسل = ۱۵.۰ میلی‌متر
    expect(calculateCalibratedMillimeters(75, 50, 10)).toBeCloseTo(15.0, 2)
  })

  it('در رابط کاربری نمایشگر رادیولوژی، ابزار کالیبراسیون مرجع (mm) در کنار خط‌کش پیکسلی قابل استفاده است', () => {
    render(<DentalRadiologyViewer imageUrl="/test-xray.png" title="گرافی پری‌اپیکال" />)
    fireEvent.click(screen.getByTitle(/کالیپر/i))

    // به صورت پیش‌فرض هشدار کالیبره‌نشدن نمایش داده می‌شود
    expect(screen.getByText(/کالیبره نشده/)).toBeTruthy()

    // فیلد ورود طول مرجع کالیبراسیون (بر حسب میلی‌متر) موجود است
    const refInput = screen.getByLabelText(/طول مرجع کالیبراسیون/i) as HTMLInputElement
    expect(refInput).toBeTruthy()
    fireEvent.change(refInput, { target: { value: '10' } })
    expect(refInput.value).toBe('10')
  })
})

describe('PHASE 2 CLINICAL LOOP — MD-GATEWAY-HONESTY-002: حذف Math.random و قرارداد صادقانه درگاه‌های سخت‌افزاری/ملی', () => {
  it('درگاه PC-POS بدون Math.random کار می‌کند و صراحتاً نیاز به پل سخت‌افزاری زنده را اعلام می‌نماید', () => {
    const cfg = {
      provider: 'behpardakht' as const,
      connectionType: 'LAN' as const,
      ipAddress: '192.168.1.120',
      port: 8888,
      terminalId: 'TRM-987654',
      merchantId: 'MRC-123456',
      timeoutMs: 30000,
    }
    const req = {
      invoiceId: 'inv-401',
      patientId: 'pat-100',
      amountRials: 18_000_000,
    }

    const r1 = processPcPosTransaction(cfg, req, 'success')
    const r2 = processPcPosTransaction(cfg, req, 'success')
    expect(r1.rrn).toBe(r2.rrn)
    expect(r1.requiresLiveHardwareBridge).toBe(true)

    const liveCheck = prepareLivePcPosDispatch(cfg, req)
    expect(liveCheck.readyForBridge).toBe(true)
    expect(liveCheck.requiresLiveHardwareBridge).toBe(true)
  })

  it('درگاه نسخه‌نویسی الکترونیک کد رهگیری قطعی بدون Math.random تولید کرده و پرچم requiresLiveGateway دارد', () => {
    const doc = {
      doctorId: 'doc-1',
      doctorName: 'دکتر کاظمی',
      medicalCouncilNumber: '98765',
      specialtyFa: 'جراح دندانپزشک',
    }
    const items = [
      {
        genericCode: DENTAL_FORMULARY.AMOXICILLIN_500.code,
        drugNameFa: DENTAL_FORMULARY.AMOXICILLIN_500.nameFa,
        dosage: '500mg',
        frequencyFa: 'هر ۸ ساعت',
        instructionsFa: 'با آب فراوان',
        quantity: 21,
      },
    ]

    const sub1 = submitElectronicPrescription(doc, '0012345678', items)
    const sub2 = submitElectronicPrescription(doc, '0012345678', items)
    expect(sub1.trackingCode).toBe(sub2.trackingCode)
    expect(sub1.requiresLiveGateway).toBe(true)
  })

  it('موتور صیاد بانک مرکزی صراحتاً پرچم requiresLiveCbiInquiry را برمی‌گرداند', () => {
    const inq = evaluateSayadCreditRisk('1234567890123456', '0011223344', 0, 0)
    expect(inq.requiresLiveCbiInquiry).toBe(true)
  })
})
