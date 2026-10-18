/**
 * chequeLifecycle.test.ts — Unit tests for Iranian Cheque Lifecycle:
 * Transfers (خرج چک / واگذاری به غیر), Guarantee Collateral Returns (استرداد چک ضمانت),
 * and Cheque Accounting Summaries.
 */
import { describe, it, expect } from 'vitest'
import { validateChequeTransfer, validateGuaranteeReturn } from './chequeValidation'
import { summariseCheques, chequeHeadline } from './chequeSummary'
import type { Cheque } from '../types'

describe('Cheque Transfer Validation (اعتبارسنجی واگذاری و خرج چک)', () => {
  const basePendingCheque = {
    id: 'chq-101',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    patient_id: 'pat-1',
    cheque_number: '12345678',
    bank_name: 'بانک ملت',
    amount: 15_000_000,
    due_date: '2026-11-20',
    status: 'pending',
    purpose: 'payment',
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
  } as unknown as Cheque

  it('نام دریافت‌کننده الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: '',
      transferred_to_type: 'laboratory',
      transferred_date: '1405/08/30',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('نام و مشخصات دریافت‌کننده')
  })

  it('نوع دریافت‌کننده الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'لابراتوار تهران دنت',
      transferred_to_type: '' as any,
      transferred_date: '1405/08/30',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('نوع طرف حساب')
  })

  it('تاریخ واگذاری الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'لابراتوار تهران دنت',
      transferred_to_type: 'laboratory',
      transferred_date: '',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('تاریخ واگذاری')
  })

  it('چک با وضعیت نامعتبر (وصول‌شده یا لغوشده) قابل خرج کردن نیست', () => {
    const clearedCheque: Cheque = { ...basePendingCheque, status: 'cleared' }
    const res = validateChequeTransfer(clearedCheque, {
      transferred_to_name: 'دکتر محمدی',
      transferred_to_type: 'doctor',
      transferred_date: '1405/08/30',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('تنها چک‌های موجود نزد صندوق')
  })

  it('چک معتبر با موفقیت اعتبارسنجی می‌شود', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'شرکت سینا مدیکال (تامین‌کننده کامپوزیت)',
      transferred_to_type: 'supplier',
      transferred_date: '1405/08/30',
      transferred_notes: 'بابت فاکتور خرید مواد شماره ۷۸۴',
    })
    expect(res.valid).toBe(true)
    expect(res.error).toBeUndefined()
  })
})

describe('Guarantee Cheque Return Validation (اعتبارسنجی استرداد چک ضمانت)', () => {
  const baseGuaranteeCheque = {
    id: 'chq-202',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    patient_id: 'pat-1',
    cheque_number: '98765432',
    bank_name: 'بانک صادرات',
    amount: 50_000_000,
    due_date: '2026-12-01',
    status: 'pending',
    purpose: 'guarantee',
    guarantee_status: 'held',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
  } as unknown as Cheque

  it('تنها چک‌های با ماهیت ضمانت قابل استرداد به عنوان ضمانت هستند', () => {
    const regularCheque = { ...baseGuaranteeCheque, purpose: 'payment' } as unknown as Cheque
    const res = validateGuaranteeReturn(regularCheque, {
      returned_at: '1405/08/26',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('ماهیت ضمانت')
  })

  it('چک ضمانتی که قبلاً مسترد شده است مجدداً قابل عودت نیست', () => {
    const returnedCheque = { ...baseGuaranteeCheque, guarantee_status: 'returned' } as unknown as Cheque
    const res = validateGuaranteeReturn(returnedCheque, {
      returned_at: '1405/08/26',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('قبلاً به بیمار عودت داده شده است')
  })

  it('تاریخ تحویل و استرداد لاشه چک الزامی است', () => {
    const res = validateGuaranteeReturn(baseGuaranteeCheque, {
      returned_at: '',
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('تاریخ تحویل لاشه چک')
  })

  it('استرداد چک ضمانت با مقادیر معتبر موفق است', () => {
    const res = validateGuaranteeReturn(baseGuaranteeCheque, {
      returned_at: '1405/08/26',
      notes: 'تسویه کامل انجام شد و لاشه چک با امضای رسید به بیمار تحویل گردید.',
    })
    expect(res.valid).toBe(true)
    expect(res.error).toBeUndefined()
  })
})

describe('Cheque Accounting Summary (خلاصه جامع کاردکس چک‌های کلینیک)', () => {
  const sampleCheques = [
    {
      id: 'c1',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 10_000_000,
      status: 'pending',
      purpose: 'payment',
    },
    {
      id: 'c2',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 20_000_000,
      status: 'deposited',
      purpose: 'payment',
    },
    {
      id: 'c3',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 5_000_000,
      status: 'bounced',
      purpose: 'payment',
    },
    {
      id: 'c4',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 12_000_000,
      status: 'transferred',
      transferred_to_name: 'لابراتوار آریا',
      transferred_to_type: 'laboratory',
      purpose: 'payment',
    },
    {
      id: 'c5',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 40_000_000,
      status: 'pending',
      purpose: 'guarantee',
      guarantee_status: 'held',
    },
    {
      id: 'c6',
      clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      amount: 30_000_000,
      status: 'pending',
      purpose: 'guarantee',
      guarantee_status: 'returned',
    },
  ] as unknown as Cheque[]

  it('محاسبه صحیح تعداد و مجموع مبالغ بر اساس وضعیت', () => {
    const summary = summariseCheques(sampleCheques)

    expect(summary.totalCount).toBe(6)
    expect(summary.pendingCount).toBe(1)
    expect(summary.pendingTotal).toBe(10_000_000)

    expect(summary.depositedCount).toBe(1)
    expect(summary.depositedTotal).toBe(20_000_000)

    expect(summary.bouncedCount).toBe(1)
    expect(summary.bouncedTotal).toBe(5_000_000)

    expect(summary.transferredCount).toBe(1)
    expect(summary.transferredTotal).toBe(12_000_000)

    expect(summary.guaranteeCount).toBe(1)
    expect(summary.guaranteeTotal).toBe(40_000_000)

    expect(summary.guaranteeReturnedCount).toBe(1)
    expect(summary.guaranteeReturnedTotal).toBe(30_000_000)
  })

  it('متن سربرگ هدلاین شامل چک‌های واگذار شده و ضمانت است', () => {
    const summary = summariseCheques(sampleCheques)
    const headline = chequeHeadline(summary, { detailed: true })

    expect(headline).toContain('واگذار به غیر')
    expect(headline).toContain('امانی ضمانت')
    expect(headline).toContain('نزد صندوق')
  })
})
