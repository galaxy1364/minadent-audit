import { describe, it, expect } from 'vitest'
import { calculateDoctorShare, type ShareTreatment, type ShareLabOrder } from './doctorShare'
import {
  buildDoctorSettlementSummary,
  validateDoctorPayout,
  validatePeriodClose,
  validateClosedPeriodAdjustment,
  type DoctorSettlementEntry,
  type DoctorPeriodCloseRecord,
} from './doctorSettlementLedger'
import {
  planChequeStatusTransition,
  separateCashAndEndorsementFlows,
  type ChequeLedgerPayment,
} from './chequeValidation'
import { calcPatientBalance } from './finance'

describe('PHASE 1 FINANCIAL LOOP — MD-TRT-EARNED-002: تاریخ قطعی تکمیل درمان (completed_at)', () => {
  const mehrPeriod = { start: '2026-09-23', end: '2026-10-22' }
  const abanPeriod = { start: '2026-10-23', end: '2026-11-21' }

  it('درمانی که در مهر برنامه‌ریزی شده ولی در آبان تکمیل شده، فقط در کارکرد آبان محاسبه می‌شود', () => {
    const treatments: ShareTreatment[] = [
      {
        id: 'trt-planned-mehr-done-aban',
        doctor_id: 'doc-1',
        total_price: 12_000_000,
        status: 'completed',
        created_at: '2026-10-10T09:00:00Z', // مهر
        completed_at: '2026-11-02T14:30:00Z', // آبان
      },
    ]

    const mehrResult = calculateDoctorShare(
      { doctorId: 'doc-1', doctorName: 'دکتر رضایی', commissionPercent: 50 },
      treatments,
      [],
      mehrPeriod
    )
    const abanResult = calculateDoctorShare(
      { doctorId: 'doc-1', doctorName: 'دکتر رضایی', commissionPercent: 50 },
      treatments,
      [],
      abanPeriod
    )

    expect(mehrResult.totalGrossWork).toBe(0)
    expect(mehrResult.finalDoctorShare).toBe(0)
    expect(abanResult.totalGrossWork).toBe(12_000_000)
    expect(abanResult.finalDoctorShare).toBe(6_000_000)
  })
})

describe('PHASE 1 FINANCIAL LOOP — MD-DOC-UNIFY-003: یکپارچگی فرمول قراردادها و تاریخ اثر', () => {
  it('پشتیبانی از سه نوع قرارداد (net_split, percentage, fixed) و کسر قطعات ایمپلنت در موتور واحد', () => {
    const treatments: ShareTreatment[] = [
      { id: 't1', doctor_id: 'doc-1', total_price: 16_000_000, status: 'completed' },
      { id: 't2', doctor_id: 'doc-1', total_price: 4_000_000, status: 'completed', is_implant_part: true },
    ]
    const labs: ShareLabOrder[] = [{ id: 'l1', doctor_id: 'doc-1', cost: 2_000_000, status: 'delivered' }]

    // 1. net_split (40%): (20m - 4m قطعه = 16m؛ منهای 2m لابراتوار = 14m) * 40% = 5.6m
    const netSplit = calculateDoctorShare(
      { doctorId: 'doc-1', doctorName: 'دکتر الف', shareType: 'net_split', commissionPercent: 40 },
      treatments,
      labs
    )
    expect(netSplit.billableWork).toBe(16_000_000)
    expect(netSplit.netBase).toBe(14_000_000)
    expect(netSplit.finalDoctorShare).toBe(5_600_000)

    // 2. percentage (40% از کارکرد بدون کسر لابراتوار، با حفظ کسر قطعات متعلق به کلینیک): 16m * 40% = 6.4m
    const grossPct = calculateDoctorShare(
      { doctorId: 'doc-1', doctorName: 'دکتر الف', shareType: 'percentage', commissionPercent: 40 },
      treatments,
      labs
    )
    expect(grossPct.finalDoctorShare).toBe(6_400_000)

    // 3. fixed (مبلغ ثابت ماهانه): 15m
    const fixed = calculateDoctorShare(
      { doctorId: 'doc-1', doctorName: 'دکتر الف', shareType: 'fixed', fixedAmount: 15_000_000 },
      treatments,
      labs
    )
    expect(fixed.finalDoctorShare).toBe(15_000_000)
  })

  it('تغییر قرارداد پزشک با تاریخ اثر (effectiveFrom) فقط روی درمان‌های پس از تاریخ اثر اعمال می‌شود', () => {
    const treatments: ShareTreatment[] = [
      {
        id: 't-before',
        doctor_id: 'doc-1',
        total_price: 10_000_000,
        status: 'completed',
        completed_at: '2026-11-01T10:00:00Z',
      },
      {
        id: 't-after',
        doctor_id: 'doc-1',
        total_price: 10_000_000,
        status: 'completed',
        completed_at: '2026-11-15T10:00:00Z',
      },
    ]

    const result = calculateDoctorShare(
      {
        doctorId: 'doc-1',
        doctorName: 'دکتر الف',
        commissionPercent: 40,
        agreements: [
          { effectiveFrom: '2026-01-01', shareType: 'net_split', commissionPercent: 40 },
          { effectiveFrom: '2026-11-10', shareType: 'net_split', commissionPercent: 50 },
        ],
      },
      treatments,
      []
    )

    // 10m * 40% (4m) + 10m * 50% (5m) = 9m
    expect(result.totalGrossWork).toBe(20_000_000)
    expect(result.finalDoctorShare).toBe(9_000_000)
  })
})

describe('PHASE 1 FINANCIAL LOOP — MD-DOC-SETTLE-001: دفتر مستقل تسویه پزشک، ضدتکرار و بستن دوره', () => {
  const period = { start: '2026-10-23', end: '2026-11-21' }

  it('پرداخت مدیر به پزشک، کارکرد کسب‌شده را کم نمی‌کند بلکه فقط مانده پرداخت‌نشده پزشک را کاهش می‌دهد', () => {
    const entries: DoctorSettlementEntry[] = [
      {
        id: 'settle-1',
        clinic_id: 'clinic-1',
        doctor_id: 'doc-1',
        period_start: period.start,
        period_end: period.end,
        entry_type: 'payout',
        amount: 3_500_000,
        payment_date: '2026-11-20',
        status: 'completed',
      },
    ]

    const summary = buildDoctorSettlementSummary({
      doctorId: 'doc-1',
      period,
      earnedShare: 6_000_000,
      entries,
      closedPeriods: [],
    })

    expect(summary.earnedShare).toBe(6_000_000)
    expect(summary.paidAmount).toBe(3_500_000)
    expect(summary.unpaidBalance).toBe(2_500_000)
    expect(summary.isFullySettled).toBe(false)
  })

  it('جلوگیری از پرداخت تکراری (Duplicate Payout) وقتی دوره تسویه شده یا کلید یکتا تکراری است', () => {
    const entries: DoctorSettlementEntry[] = [
      {
        id: 'settle-full',
        clinic_id: 'clinic-1',
        doctor_id: 'doc-1',
        period_start: period.start,
        period_end: period.end,
        entry_type: 'payout',
        amount: 6_000_000,
        payment_date: '2026-11-21',
        status: 'completed',
        idempotency_key: 'doc-1:2026-10-23:2026-11-21:6000000',
      },
    ]

    const summary = buildDoctorSettlementSummary({
      doctorId: 'doc-1',
      period,
      earnedShare: 6_000_000,
      entries,
      closedPeriods: [],
    })

    const dupAttempt = validateDoctorPayout({
      summary,
      amount: 6_000_000,
      idempotencyKey: 'doc-1:2026-10-23:2026-11-21:6000000',
      existingEntries: entries,
    })

    expect(dupAttempt.valid).toBe(false)
    expect(dupAttempt.error).toContain('تکراری')
  })

  it('بستن دوره ماهانه پرداخت عادی را قفل می‌کند و هرگونه تغییر نیازمند سند اصلاحی (Adjustment) با علت صریح است', () => {
    const closedPeriods: DoctorPeriodCloseRecord[] = [
      {
        id: 'close-1',
        clinic_id: 'clinic-1',
        doctor_id: 'doc-1',
        period_start: period.start,
        period_end: period.end,
        closed_at: '2026-11-22T08:00:00Z',
        closed_by: 'owner-1',
        locked_earned_share: 6_000_000,
        locked_paid_amount: 6_000_000,
      },
    ]

    const summary = buildDoctorSettlementSummary({
      doctorId: 'doc-1',
      period,
      earnedShare: 6_500_000, // ۵۰۰ هزار تومان درمان جاافتاده بعد از بستن ماه
      entries: [
        {
          id: 'settle-1',
          clinic_id: 'clinic-1',
          doctor_id: 'doc-1',
          period_start: period.start,
          period_end: period.end,
          entry_type: 'payout',
          amount: 6_000_000,
          payment_date: '2026-11-21',
          status: 'completed',
        },
      ],
      closedPeriods,
    })

    expect(summary.isPeriodClosed).toBe(true)

    // پرداخت عادی روی دوره بسته رد می‌شود
    const normalPayout = validateDoctorPayout({
      summary,
      amount: 500_000,
      existingEntries: [],
    })
    expect(normalPayout.valid).toBe(false)
    expect(normalPayout.error).toContain('بسته شده')

    // سند اصلاحی بدون توضیح رد می‌شود
    const invalidAdj = validateClosedPeriodAdjustment({
      summary,
      deltaAmount: 500_000,
      reason: '',
    })
    expect(invalidAdj.valid).toBe(false)

    // سند اصلاحی با توضیح معتبر پذیرفته می‌شود
    const validAdj = validateClosedPeriodAdjustment({
      summary,
      deltaAmount: 500_000,
      reason: 'ثبت سند اصلاحی بابت درمان تکمیل‌شده شماره T-902 پس از بستن دوره آبان',
    })
    expect(validAdj.valid).toBe(true)
  })
})

describe('PHASE 1 FINANCIAL LOOP — MD-CHQ-REVERSE-004: وصول/واگذاری یک‌باره چک، تفکیک غیرنقدی و سند معکوس برگشت چک', () => {
  const baseCheque = {
    id: 'chq-500',
    clinic_id: 'clinic-1',
    patient_id: 'pat-1',
    cheque_number: '88776655',
    bank_name: 'ملت',
    amount: 10_000_000,
    due_date: '2026-11-25',
    status: 'pending',
    purpose: 'payment' as const,
    payment_plan_id: null,
  }

  it('واگذاری چک پرداخت یک بار اعتبار حساب بیمار ایجاد می‌کند اما در گزارش از ورودی نقد و بانک جداست', () => {
    const step1 = planChequeStatusTransition(baseCheque, 'transferred', [], {
      transferred_to_name: 'لابراتوار پارس',
      transferred_to_type: 'laboratory',
      transferred_date: '1405/08/14',
    })

    expect(step1.allowed).toBe(true)
    expect(step1.creditPaymentToCreate).not.toBeNull()
    expect(step1.creditPaymentToCreate?.payment_method).toBe('cheque_endorsement')
    expect(step1.creditPaymentToCreate?.amount).toBe(10_000_000)

    const existingPayments: ChequeLedgerPayment[] = [
      {
        id: 'pay-endorse-1',
        patient_id: 'pat-1',
        amount: 10_000_000,
        payment_method: 'cheque_endorsement',
        reference: 'CHQ:chq-500',
        status: 'completed',
      },
      {
        id: 'pay-cash-1',
        patient_id: 'pat-1',
        amount: 5_000_000,
        payment_method: 'cash',
        reference: null,
        status: 'completed',
      },
    ]

    // اگر همان چک واگذارشده بعداً در بانک پاس (cleared) شود، نباید برای بار دوم اعتبار ایجاد کند!
    const step2 = planChequeStatusTransition({ ...baseCheque, status: 'transferred' }, 'cleared', existingPayments)
    expect(step2.allowed).toBe(true)
    expect(step2.creditPaymentToCreate).toBeNull()

    // تفکیک ورودی نقد/بانک از واگذاری غیرنقدی
    const flows = separateCashAndEndorsementFlows(existingPayments)
    expect(flows.cashAndBankTotal).toBe(5_000_000)
    expect(flows.nonCashEndorsementTotal).toBe(10_000_000)
  })

  it('برگشت خوردن چکِ قبلاً منظورشده (cleared یا transferred) سند معکوس مرتبط بدون حذف سابقه ایجاد می‌کند و بدهی بیمار را برمی‌گرداند', () => {
    const treatments = [{ id: 't1', patient_id: 'pat-1', total_price: 10_000_000, status: 'completed' }]
    const creditedPayment: ChequeLedgerPayment = {
      id: 'pay-cleared-1',
      patient_id: 'pat-1',
      amount: 10_000_000,
      payment_method: 'cheque',
      reference: 'CHQ:chq-500',
      status: 'completed',
    }

    // پیش از برگشت چک، مانده بیمار صفر است
    const balBeforeBounce = calcPatientBalance([creditedPayment as any], treatments as any, [])
    expect(balBeforeBounce.balance).toBe(0)

    // اکنون چک برگشت می‌خورد (bounced)
    const bouncePlan = planChequeStatusTransition({ ...baseCheque, status: 'cleared' }, 'bounced', [creditedPayment])
    expect(bouncePlan.allowed).toBe(true)
    expect(bouncePlan.reversalPaymentToCreate).not.toBeNull()
    expect(bouncePlan.reversalPaymentToCreate?.amount).toBe(-10_000_000)
    expect(bouncePlan.reversalPaymentToCreate?.reference).toBe('REV:CHQ:chq-500:pay-cleared-1')

    // هر دو رکورد (وصول اولیه و سند معکوس برگشت) در تاریخچه حفظ می‌شوند و مانده به ۱۰ میلیون برمی‌گردد
    const allPayments = [creditedPayment, bouncePlan.reversalPaymentToCreate!]
    expect(allPayments.length).toBe(2)
    const balAfterBounce = calcPatientBalance(allPayments as any, treatments as any, [])
    expect(balAfterBounce.paid).toBe(0)
    expect(balAfterBounce.balance).toBe(10_000_000)
  })
})
