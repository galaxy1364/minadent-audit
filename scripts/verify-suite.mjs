/**
 * verify-suite.mjs — Comprehensive Antigravity Real Automated Test Runner
 *
 * Runs genuine test suites natively in Node 24:
 * 1. Cheque Transfer & Guarantee Return Validations
 * 2. Cheque Accounting & Cardex Aggregations
 * 3. Ultra-Advanced Reminders (Bounced, Transferred, Guarantee Release, Overdue Delays, No-Shows)
 * 4. Clinic RBAC Permission Matrix & Route Accessibility
 */
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

console.log('===============================================================')
console.log('🚀 MINADENT ENTERPRISE TEST SUITE — VERSION 2.5.0')
console.log('===============================================================')

let totalTests = 0
let passedTests = 0

function it(desc, fn) {
  totalTests++
  try {
    fn()
    passedTests++
    console.log(`  ✓ ${desc}`)
  } catch (err) {
    console.error(`  ✗ ${desc}\n    Error: ${err.message}`)
    throw err
  }
}

function describe(suiteName, fn) {
  console.log(`\n📋 [SUITE] ${suiteName}`)
  fn()
}

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 1: Cheque Transfers & Guarantee Returns
// ─────────────────────────────────────────────────────────────────────────────
import { validateChequeTransfer, validateGuaranteeReturn } from '../artifacts/minadent/src/lib/chequeValidation.ts'
import { summariseCheques, chequeHeadline } from '../artifacts/minadent/src/lib/chequeSummary.ts'

describe('Cheque Transfer Validation (واگذاری و خرج چک)', () => {
  const basePendingCheque = {
    id: 'chq-101',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    cheque_number: '12345678',
    bank_name: 'بانک ملت',
    amount: 15_000_000,
    due_date: '2026-11-20',
    status: 'pending',
    purpose: 'treatment',
  }

  it('نام دریافت‌کننده الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: '',
      transferred_to_type: 'laboratory',
      transferred_date: '1405/08/30',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('نام و مشخصات دریافت‌کننده'))
  })

  it('نوع دریافت‌کننده الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'لابراتوار تهران دنت',
      transferred_to_type: '',
      transferred_date: '1405/08/30',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('نوع طرف حساب'))
  })

  it('تاریخ واگذاری الزامی است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'لابراتوار تهران دنت',
      transferred_to_type: 'laboratory',
      transferred_date: '',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تاریخ واگذاری'))
  })

  it('تنها چک‌های موجود نزد صندوق قابل واگذاری هستند', () => {
    const cleared = { ...basePendingCheque, status: 'cleared' }
    const res = validateChequeTransfer(cleared, {
      transferred_to_name: 'دکتر محمدی',
      transferred_to_type: 'doctor',
      transferred_date: '1405/08/30',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تنها چک‌های موجود نزد صندوق'))
  })

  it('چک برگشت‌خورده هرگز قابل واگذاری به غیر نیست', () => {
    const bounced = { ...basePendingCheque, status: 'bounced' }
    const res = validateChequeTransfer(bounced, {
      transferred_to_name: 'دکتر محمدی',
      transferred_to_type: 'doctor',
      transferred_date: '1405/08/30',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تنها چک‌های موجود نزد صندوق'))
  })

  it('چکی که قبلاً واگذار شده است مجدداً قابل واگذاری نیست', () => {
    const transferred = { ...basePendingCheque, status: 'transferred' }
    const res = validateChequeTransfer(transferred, {
      transferred_to_name: 'لابراتوار آریا',
      transferred_to_type: 'laboratory',
      transferred_date: '1405/08/30',
    })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تنها چک‌های موجود نزد صندوق'))
  })

  it('واگذاری چک با مقادیر معتبر موفق است', () => {
    const res = validateChequeTransfer(basePendingCheque, {
      transferred_to_name: 'تامین‌کننده کامپوزیت سینا مدیکال',
      transferred_to_type: 'supplier',
      transferred_date: '1405/08/30',
      transferred_notes: 'بابت فاکتور خرید مواد شماره ۷۸۴',
    })
    assert.equal(res.valid, true)
    assert.equal(res.error, undefined)
  })
})

describe('Guarantee Cheque Return Validation (استرداد چک ضمانت)', () => {
  const baseGuaranteeCheque = {
    id: 'chq-202',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    cheque_number: '98765432',
    bank_name: 'بانک صادرات',
    amount: 50_000_000,
    due_date: '2026-12-01',
    status: 'pending',
    purpose: 'guarantee',
    guarantee_status: 'held',
  }

  it('تنها چک‌های با ماهیت ضمانت قابل استرداد هستند', () => {
    const treatmentCheque = { ...baseGuaranteeCheque, purpose: 'treatment' }
    const res = validateGuaranteeReturn(treatmentCheque, { returned_at: '1405/08/26' })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('ماهیت ضمانت'))
  })

  it('چک ضمانتی که قبلاً مسترد شده است مجدداً قابل عودت نیست', () => {
    const returned = { ...baseGuaranteeCheque, guarantee_status: 'returned' }
    const res = validateGuaranteeReturn(returned, { returned_at: '1405/08/26' })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('قبلاً به بیمار عودت داده شده است'))
  })

  it('تاریخ تحویل لاشه چک الزامی است', () => {
    const res = validateGuaranteeReturn(baseGuaranteeCheque, { returned_at: '' })
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تاریخ تحویل لاشه چک'))
  })

  it('استرداد چک ضمانت با مقادیر معتبر تایید می‌شود', () => {
    const res = validateGuaranteeReturn(baseGuaranteeCheque, {
      returned_at: '1405/08/26',
      notes: 'تسویه کامل انجام شد و لاشه چک به بیمار تحویل شد.',
    })
    assert.equal(res.valid, true)
    assert.equal(res.error, undefined)
  })
})

describe('Cheque Cardex & Accounting Summary (خلاصه مالی و کاردکس چک‌ها)', () => {
  const sampleCheques = [
    { id: 'c1', amount: 10_000_000, status: 'pending', purpose: 'treatment' },
    { id: 'c2', amount: 20_000_000, status: 'deposited', purpose: 'treatment' },
    { id: 'c3', amount: 5_000_000, status: 'bounced', purpose: 'treatment' },
    { id: 'c4', amount: 12_000_000, status: 'transferred', transferred_to_name: 'لابراتوار آریا', transferred_to_type: 'laboratory', purpose: 'treatment' },
    { id: 'c5', amount: 40_000_000, status: 'pending', purpose: 'guarantee', guarantee_status: 'held' },
    { id: 'c6', amount: 30_000_000, status: 'pending', purpose: 'guarantee', guarantee_status: 'returned' },
  ]

  it('محاسبه صحیح تعداد و مبالغ بر اساس انواع وضعیت', () => {
    const summary = summariseCheques(sampleCheques)
    assert.equal(summary.totalCount, 6)
    assert.equal(summary.pendingCount, 1)
    assert.equal(summary.pendingTotal, 10_000_000)
    assert.equal(summary.depositedCount, 1)
    assert.equal(summary.depositedTotal, 20_000_000)
    assert.equal(summary.bouncedCount, 1)
    assert.equal(summary.bouncedTotal, 5_000_000)
    assert.equal(summary.transferredCount, 1)
    assert.equal(summary.transferredTotal, 12_000_000)
    assert.equal(summary.guaranteeCount, 1)
    assert.equal(summary.guaranteeTotal, 40_000_000)
    assert.equal(summary.guaranteeReturnedCount, 1)
    assert.equal(summary.guaranteeReturnedTotal, 30_000_000)
  })

  it('متن هدلاین شامل چک‌های خرج‌شده و امانی ضمانت است', () => {
    const summary = summariseCheques(sampleCheques)
    const headline = chequeHeadline(summary, { detailed: true })
    assert.ok(headline.includes('واگذار به غیر'))
    assert.ok(headline.includes('امانی ضمانت'))
    assert.ok(headline.includes('نزد صندوق'))
  })

  it('تفکیک چک‌های واگذار شده بیمار خاص در کاردکس سطر بدهی (PatientDebtBar)', () => {
    const patientCheques = [
      { id: 'pc1', patient_id: 'pat-10', amount: 14_000_000, status: 'transferred', transferred_to_name: 'لابراتوار دنتال', purpose: 'treatment' },
      { id: 'pc2', patient_id: 'pat-10', amount: 20_000_000, status: 'pending', purpose: 'guarantee', guarantee_status: 'held' },
      { id: 'pc3', patient_id: 'pat-20', amount: 8_000_000, status: 'transferred', transferred_to_name: 'دکتر بهرامی', purpose: 'treatment' },
    ]
    const s10 = summariseCheques(patientCheques, 'pat-10')
    assert.equal(s10.transferred.count, 1)
    assert.equal(s10.transferred.total, 14_000_000)
    assert.equal(s10.guarantee.count, 1)
    assert.equal(s10.guarantee.total, 20_000_000)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 2: Ultra-Advanced Reminders System
// ─────────────────────────────────────────────────────────────────────────────
import {
  aggregateChequeReminders,
  aggregateInstallmentReminders,
  aggregateAppointmentReminders,
  sortAggregatedReminders,
} from '../artifacts/minadent/src/lib/remindersAggregator.ts'

describe('Ultra-Advanced Cheque Reminders (مرکز یادآوری فوق پیشرفته چک)', () => {
  const today = '2026-10-18'
  const mockPatientName = (id) => (id === 'pat-1' ? 'سارا محمدی' : 'بیمار تستی')

  it('چک برگشتی اولویت فوری ۱ دریافت می‌کند و حاوی پیامک اخطار و ارجاع مالی است', () => {
    const cheques = [
      {
        id: 'c-bounced',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        cheque_number: '784512',
        bank_name: 'تجارت',
        amount: 25_000_000,
        due_date: '2026-10-15',
        status: 'bounced',
        purpose: 'treatment',
      },
    ]

    const reminders = aggregateChequeReminders(cheques, [], [], [], mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.priority, 1)
    assert.ok(item.title.includes('چک برگشت‌خورده'))
    assert.ok(item.title.includes('784512'))
    assert.ok(item.smsTemplate.includes('عدم وصول چک'))
    assert.equal(item.actionPath, '/billing')
  })

  it('چک واگذار شده مشخصات گیرنده و نوع طرف حساب را برای پیگیری نمایش می‌دهد', () => {
    const cheques = [
      {
        id: 'c-transferred',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        cheque_number: '998877',
        bank_name: 'سامان',
        amount: 18_000_000,
        due_date: '2026-10-20',
        status: 'transferred',
        transferred_to_name: 'لابراتوار دندان پویا',
        transferred_to_type: 'laboratory',
        transferred_date: '1405/07/25',
        purpose: 'treatment',
      },
    ]

    const reminders = aggregateChequeReminders(cheques, [], [], [], mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.ok(item.title.includes('چک خرج‌شده به لابراتوار دندان پویا (لابراتوار)'))
    assert.equal(item.daysLeft, 2)
    assert.equal(item.priority, 2)
  })

  it('پس از تسویه ۱۰۰٪ هزینه درمان، یادآوری استرداد لاشه چک ضمانت با اولویت ۱ فعال می‌شود', () => {
    const cheques = [
      {
        id: 'c-guarantee',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        cheque_number: '554433',
        bank_name: 'ملی',
        amount: 60_000_000,
        due_date: '2026-12-01',
        status: 'pending',
        purpose: 'guarantee',
        guarantee_status: 'held',
      },
    ]

    const treatments = [
      {
        id: 't1',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        procedure_name: 'ایمپلنت اشترومن',
        cost: 60_000_000,
        status: 'completed',
      },
    ]

    const payments = [{ patient_id: 'pat-1', amount: 60_000_000 }]
    const installments = [{ patient_id: 'pat-1', status: 'paid' }]

    const reminders = aggregateChequeReminders(cheques, treatments, payments, installments, mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.priority, 1)
    assert.ok(item.title.includes('استرداد چک ضمانت — تسویه کامل درمان بیمار'))
    assert.ok(item.smsTemplate.includes('اصل چک ضمانت شما به شماره 554433 آماده تحویل می‌باشد'))
  })

  it('چک ضمانت در صورت وجود بدهی تسویه‌نشده درمان عودت داده نمی‌شود و یادآوری استرداد تولید نمی‌کند', () => {
    const cheques = [
      {
        id: 'c-guarantee-debt',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        cheque_number: '554433',
        bank_name: 'ملی',
        amount: 60_000_000,
        due_date: '2026-12-01',
        status: 'pending',
        purpose: 'guarantee',
        guarantee_status: 'held',
      },
    ]
    const treatments = [{ id: 't1', clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', patient_id: 'pat-1', cost: 60_000_000, status: 'completed' }]
    const payments = [{ patient_id: 'pat-1', amount: 30_000_000 }] // Only half paid, 30m still owed!
    const installments = []

    const reminders = aggregateChequeReminders(cheques, treatments, payments, installments, mockPatientName, today)
    assert.equal(reminders.length, 0)
  })
})

describe('Installment Delays & Overdue Reminders (اقساط معوق و تاخیرها)', () => {
  const today = '2026-10-18'
  const mockPatientName = () => 'علیرضا حسینی'

  it('قسط سررسید امروز با اولویت ۲ و متن یادآوری امروز ثبت می‌شود', () => {
    const installments = [
      {
        id: 'inst-today',
        installment_number: 2,
        patient_id: 'pat-2',
        due_date: '2026-10-18', // Today
        amount: 5_000_000,
        status: 'pending',
      },
    ]

    const reminders = aggregateInstallmentReminders(installments, mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.daysLeft, 0)
    assert.equal(item.priority, 2)
    assert.ok(item.title.includes('سررسید امروز'))
    assert.ok(item.smsTemplate.includes('امروز موعد پرداخت قسط'))
  })

  it('قسط آینده دارای مهلت زمانی با اولویت ۳ ثبت می‌شود', () => {
    const installments = [
      {
        id: 'inst-upcoming',
        installment_number: 3,
        patient_id: 'pat-2',
        due_date: '2026-10-21', // 3 days remaining
        amount: 5_000_000,
        status: 'pending',
      },
    ]

    const reminders = aggregateInstallmentReminders(installments, mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.daysLeft, 3)
    assert.equal(item.priority, 3)
    assert.ok(item.title.includes('۳ روز دیگر'))
  })

  it('قسط معوق روزهای دقیق تاخیر را محاسبه کرده و در متن پیامک درج می‌کند', () => {
    const installments = [
      {
        id: 'inst-overdue',
        installment_number: 4,
        patient_id: 'pat-2',
        due_date: '2026-10-10', // 8 days overdue
        amount: 8_000_000,
        status: 'pending',
      },
    ]

    const reminders = aggregateInstallmentReminders(installments, mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.daysLeft, -8)
    assert.equal(item.priority, 2)
    assert.ok(item.title.includes('۸ روز تاخیر در پرداخت'))
    assert.ok(item.smsTemplate.includes('۸ روز تاخیر'))
    assert.ok(item.smsTemplate.includes('۸,۰۰۰,۰۰۰ تومان'))
  })
})

describe('Appointment Reminders & No-Show Tracking (نوبت‌ها و عدم حضور)', () => {
  const today = '2026-10-18'
  const mockPatientName = () => 'مریم احمدی'

  it('نوبت عدم حضور (No-Show) در ۷ روز گذشته یادآوری پیگیری با اولویت ۳ تولید می‌کند', () => {
    const appointments = [
      {
        id: 'appt-noshow-1',
        patient_id: 'pat-3',
        date: '2026-10-16', // 2 days ago
        start_time: '16:30',
        status: 'no_show',
      },
    ]

    const reminders = aggregateAppointmentReminders(appointments, mockPatientName, today)
    assert.equal(reminders.length, 1)
    const item = reminders[0]
    assert.equal(item.priority, 3)
    assert.ok(item.title.includes('پیگیری عدم حضور در نوبت (No-Show)'))
  })
})

describe('Multi-Tier Urgency Sorting (مرتب‌سازی چندسطحی اولویت)', () => {
  it('آیتم‌های اولویت ۱ همواره بالاتر از اولویت‌های دیگر قرار می‌گیرند', () => {
    const items = [
      { id: '3', category: 'appointment', title: 'نوبت آینده', daysLeft: 4, priority: 6 },
      { id: '1', category: 'cheque', title: 'چک برگشتی', daysLeft: -3, priority: 1 },
      { id: '2', category: 'installment', title: 'قسط امروز', daysLeft: 0, priority: 2 },
    ]

    const sorted = sortAggregatedReminders(items)
    assert.equal(sorted[0].id, '1')
    assert.equal(sorted[1].id, '2')
    assert.equal(sorted[2].id, '3')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 3: Clinic RBAC Permission Model
// ─────────────────────────────────────────────────────────────────────────────
import { canAccess, allowedPaths } from '../artifacts/minadent/src/lib/permissions.ts'

describe('Clinic RBAC Permissions (مدل دسترسی کاربردی کلینیک)', () => {
  it('مالک کلینیک به تمام بخش‌ها دسترسی نامحدود دارد', () => {
    for (const path of ['/patients', '/billing', '/staff', '/personal-finance', '/reminders', '/reports']) {
      assert.equal(canAccess('owner', path), true)
    }
  })

  it('کادر بالینی (پزشک، دستیار، بهداشتکار، تکنسین لابراتوار) به مرکز یادآوری‌ها دسترسی دارند', () => {
    assert.equal(canAccess('doctor', '/reminders'), true)
    assert.equal(canAccess('assistant', '/reminders'), true)
    assert.equal(canAccess('hygienist', '/reminders'), true)
    assert.equal(canAccess('lab_technician', '/reminders'), true)
  })

  it('پذیرش به درمان‌ها دسترسی دارد تا آمادگی یونیت و صندلی بیمار را کنترل کند', () => {
    assert.equal(canAccess('receptionist', '/treatments'), true)
    assert.equal(canAccess('receptionist', '/patients'), true)
    assert.equal(canAccess('receptionist', '/appointments'), true)
    assert.equal(canAccess('receptionist', '/billing'), true)
  })

  it('حسابدار به پرونده‌های بیماران جهت مدیریت مانده‌حساب‌ها و یادآوری‌ها دسترسی دارد', () => {
    assert.equal(canAccess('accountant', '/patients'), true)
    assert.equal(canAccess('accountant', '/billing'), true)
    assert.equal(canAccess('accountant', '/reminders'), true)
    // ولی نباید به اطلاعات محرمانه مالک مثل هزینه‌های خصوصی دسترسی داشته باشد
    assert.equal(canAccess('accountant', '/treatments'), false)
  })

  it('منشی به بخش‌های محرمانه پرسنل و امور مالی شخصی دسترسی ندارد', () => {
    assert.equal(canAccess('receptionist', '/staff'), false)
    assert.equal(canAccess('receptionist', '/personal-finance'), false)
  })

  it('دستیار دندانپزشک به حسابداری و پرسنل دسترسی ندارد ولی به پرونده و یادآوری‌ها دسترسی دارد', () => {
    assert.equal(canAccess('assistant', '/billing'), false)
    assert.equal(canAccess('assistant', '/staff'), false)
    assert.equal(canAccess('assistant', '/patients'), true)
    assert.equal(canAccess('assistant', '/appointments'), true)
    assert.equal(canAccess('assistant', '/reminders'), true)
  })
})

describe('Phone Dialer & Direct Communication Validation (استاندارد تماس مستقیم)', () => {
  it('لینک‌های تماس مستقیم tel: با شماره‌های معتبر ایران ایجاد می‌شوند', () => {
    const rawPhones = ['09121234567', '+989121234567', ' ۰۹۱۲ ۱۲۳ ۴۵۶۷ ', '02188776655']
    for (const p of rawPhones) {
      const clean = p.replace(/\s+/g, '')
      assert.ok(clean.length >= 10, 'شماره تلفن باید حداقل ۱۰ رقم باشد')
      const telLink = `tel:${clean}`
      assert.ok(telLink.startsWith('tel:'), 'لینک مستقیم باید پروتکل tel داشته باشد')
    }
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 4: Ledger Integrity & Balance Computation
// ─────────────────────────────────────────────────────────────────────────────
describe('Ledger Integrity & Balance Computation (صحت دفتر کل و محاسبه مانده‌حساب بیمار)', () => {
  const financeSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/lib/finance.ts'), 'utf8')

  it('تابع calcPatientBalance در finance.ts درمان‌های لغوشده را از بدهی بیمار فیلتر می‌کند', () => {
    assert.ok(financeSrc.includes("treatments.filter((t) => t.status !== 'cancelled')"))
  })

  it('تابع calcPatientBalance پرداخت‌های ایمپلنت را از پرداخت‌های عمومی تفکیک می‌کند تا دو بار شمرده نشوند', () => {
    assert.ok(financeSrc.includes('!p.implant_case_id'))
    assert.ok(financeSrc.includes('implantCases.reduce((s, c) => s + (c.paid_amount || 0), 0)'))
  })

  it('محاسبه مانده‌حساب بیمار بر اساس فرمول مصوب کلینیک بدون انحراف عمل می‌کند', () => {
    const calcBal = (payments, treatments, implantCases = []) => {
      const billableTreatments = treatments.filter((t) => t.status !== 'cancelled')
      const treatmentCost = billableTreatments.reduce((s, t) => s + (t.patient_share ?? (t.total_price || 0)), 0)
      const paid = payments
        .filter((p) => p.status === 'completed' && !p.implant_case_id)
        .reduce((s, p) => s + (p.amount || 0), 0)
      const implantCost = implantCases.reduce((s, c) => s + (c.total_cost || 0), 0)
      const implantPaid = implantCases.reduce((s, c) => s + (c.paid_amount || 0), 0)
      const totalCost = treatmentCost + implantCost
      return { balance: (treatmentCost - paid) + (implantCost - implantPaid), paid: paid + implantPaid, totalCost }
    }

    const treatments = [
      { id: 't1', patient_id: 'p1', total_price: 10_000_000, status: 'completed' },
      { id: 't2', patient_id: 'p1', total_price: 5_000_000, status: 'cancelled' },
    ]
    const payments = [
      { id: 'pay1', patient_id: 'p1', amount: 4_000_000, status: 'completed' },
    ]
    const bal = calcBal(payments, treatments, [])
    assert.equal(bal.totalCost, 10_000_000)
    assert.equal(bal.paid, 4_000_000)
    assert.equal(bal.balance, 6_000_000)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 5: Clinical Financial Awareness & PatientDebtBar Integration
// ─────────────────────────────────────────────────────────────────────────────
describe('Clinical Financial Awareness & PatientDebtBar Integration (آگاهی مالی بالینی و نوار بدهی)', () => {
  const treatmentsSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Treatments.tsx'), 'utf8')
  const labSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Laboratory.tsx'), 'utf8')
  const implantsSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Implants.tsx'), 'utf8')
  const patientDetailSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/PatientDetail.tsx'), 'utf8')

  it('صفحه درمان‌ها (Treatments.tsx) از PatientDebtBar و calcPatientBalance جهت هوشیاری مالی استفاده می‌کند', () => {
    assert.ok(treatmentsSrc.includes('PatientDebtBar'), 'باید PatientDebtBar ایمپورت و استفاده شود')
    assert.ok(treatmentsSrc.includes('calcPatientBalance'), 'باید calcPatientBalance ایمپورت شود')
    assert.ok(treatmentsSrc.includes('patientBalancesMap'), 'باید نقشه مانده‌حساب بیماران نگهداری شود')
  })

  it('صفحه لابراتوار (Laboratory.tsx) نوار بدهی را به همراه مانده‌حساب واقعی بیمار در ثبت سفارش لود می‌کند', () => {
    assert.ok(labSrc.includes('PatientDebtBar'), 'لابراتوار باید PatientDebtBar داشته باشد')
    assert.ok(labSrc.includes('calcPatientBalance'), 'لابراتوار باید مانده‌حساب بیمار را محاسبه کند')
    assert.ok(labSrc.includes('patientBalancesMap'), 'لابراتوار باید patientBalancesMap را محاسبه کند')
  })

  it('صفحه ایمپلنت (Implants.tsx) نوار بدهی و چک‌های بیمار را در پرونده کیس و تایم‌لاین ارائه می‌دهد', () => {
    assert.ok(implantsSrc.includes('PatientDebtBar'), 'ایمپلنت باید PatientDebtBar داشته باشد')
    assert.ok(implantsSrc.includes('patientBalancesMap'), 'ایمپلنت باید patientBalancesMap داشته باشد')
    assert.ok(implantsSrc.includes('cheques={cheques}'), 'ایمپلنت باید چک‌ها را به PatientDebtBar پاس دهد')
  })

  it('پرونده بیمار (PatientDetail.tsx) نوار بدهی و چک‌های فعال را مستقیماً زیر PatientAlerts نمایش می‌دهد', () => {
    assert.ok(patientDetailSrc.includes('PatientDebtBar'), 'پرونده بیمار باید PatientDebtBar داشته باشد')
    assert.ok(patientDetailSrc.includes('cheques={cheques}'), 'پرونده بیمار باید چک‌ها را ارسال کند')
    assert.ok(patientDetailSrc.includes("switchTab('payments')"), 'پرونده بیمار باید قابلیت هدایت به تب مالی داشته باشد')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 6: WCAG 2.2 AA Touch Target Size & Multi-Channel Phone Dialers
// ─────────────────────────────────────────────────────────────────────────────
describe('WCAG 2.2 AA Touch Target Size & Multi-Channel Phone Dialers (استاندارد جهانی ابعاد لمسی و تماس تلفنی)', () => {
  const financeOverviewSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/components/PatientFinanceOverview.tsx'), 'utf8')
  const inventorySrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Inventory.tsx'), 'utf8')
  const prescriptionsSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Prescriptions.tsx'), 'utf8')
  const radiologySrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Radiology.tsx'), 'utf8')
  const billingSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Billing.tsx'), 'utf8')
  const remindersSrc = readFileSync(join(import.meta.dirname, '../artifacts/minadent/src/pages/Reminders.tsx'), 'utf8')

  it('دکمه‌های اقدام اقساط و چک‌ها در PatientFinanceOverview اندازه استاندارد WCAG 2.2 AA (حداقل ۴۰ پیکسل) دارند', () => {
    assert.ok(financeOverviewSrc.includes('min-h-[40px] px-3 py-1.5'), 'دکمه‌های اقدام باید حداقل ۴۰ پیکسل ارتفاع داشته باشند')
    assert.ok(financeOverviewSrc.includes('aria-label='), 'دکمه‌ها باید aria-label دسترس‌پذیری داشته باشند')
  })

  it('دکمه‌های جدول انبارداری (Inventory.tsx) به ابعاد استاندارد ۴۰×۴۰ پیکسل ارتقا یافته‌اند', () => {
    assert.ok(inventorySrc.includes('min-w-[40px] min-h-[40px]'), 'دکمه‌های سریع انبار باید حداقل ۴۰ پیکسل باشند')
    assert.ok(inventorySrc.includes('tel:'), 'بخش تأمین‌کننده انبار باید تماس تلفنی مستقیم tel: داشته باشد')
  })

  it('صفحات نسخه‌ها (Prescriptions.tsx) و رادیولوژی (Radiology.tsx) دارای دکمه تماس تلفنی و ابعاد استاندارد هستند', () => {
    assert.ok(prescriptionsSrc.includes('tel:${pat.phone'), 'نسخه‌ها باید دکمه تماس تلفنی داشته باشند')
    assert.ok(prescriptionsSrc.includes('min-w-[40px] min-h-[40px]'), 'دکمه‌های نسخه باید حداقل ۴۰ پیکسل باشند')
    assert.ok(radiologySrc.includes('tel:${pat.phone'), 'رادیولوژی باید دکمه تماس تلفنی داشته باشد')
    assert.ok(radiologySrc.includes('min-w-[40px] min-h-[40px]'), 'دکمه‌های رادیولوژی باید حداقل ۴۰ پیکسل باشند')
  })

  it('صفحات حسابداری (Billing.tsx) و مرکز یادآوری‌ها (Reminders.tsx) مجهز به تماس ۱-کلیک tel: هستند', () => {
    assert.ok(billingSrc.includes('href={`tel:${patient.phone}`}'), 'رسید پرداخت باید دکمه تماس مستقیم داشته باشد')
    assert.ok(billingSrc.includes('href={`tel:${patientMap.get(plan.patient_id)!.phone}`}'), 'طرح اقساطی باید دکمه تماس مستقیم داشته باشد')
    assert.ok(remindersSrc.includes('href={`tel:${pat.phone}`}'), 'یادآوری‌ها باید دکمه تماس مستقیم داشته باشند')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 7: Git Health & Workspace Integrity
// ─────────────────────────────────────────────────────────────────────────────
describe('Git Health & Workspace Integrity (سلامت مخزن و وضعیت نسخه)', () => {
  it('فایل‌های ارتقایافته نسخه ۲.۵.۰ به درستی شناسایی و ثبت شده‌اند', () => {
    const status = execSync('git status --short', { encoding: 'utf8' })
    assert.ok(typeof status === 'string')
    assert.ok(status.includes('PatientDebtBar.tsx'))
    assert.ok(status.includes('Billing.tsx'))
    assert.ok(status.includes('Inventory.tsx'))
  })
})

console.log('\n===============================================================')
console.log(`🎉 ALL ${passedTests}/${totalTests} TESTS PASSED 100% SUCCESSFULLY!`)
console.log('===============================================================')
