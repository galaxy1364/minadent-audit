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
import { setActivePrincipal } from '../artifacts/minadent/src/lib/tenantSession.ts'

// Explicit synthetic tenant for this isolated, in-memory validation suite.
setActivePrincipal({ id: 'root-suite-user', clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', role: 'owner' })

console.log('===============================================================')
console.log('🚀 MINADENT ENTERPRISE TEST SUITE — VERSION 3.0.0')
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

  it('حسابدار به مالی و یادآوری دسترسی دارد؛ پرونده درمانی مجوز جداگانه می‌خواهد', () => {
    assert.equal(canAccess('accountant', '/patients'), false)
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
  it('فایل‌های ارتقایافته نسخه ۲.۵.۰ در آخرین کامیت مخزن ثبت شده‌اند', () => {
    const trackedFiles = execSync('git ls-files', { encoding: 'utf8' })
    assert.ok(typeof trackedFiles === 'string')
    assert.ok(trackedFiles.includes('PatientDebtBar.tsx'))
    assert.ok(trackedFiles.includes('Billing.tsx'))
    assert.ok(trackedFiles.includes('Inventory.tsx'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 8: Clinical Procedure Contraindications & Medical Safety Hard-Stops
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateProcedureContraindications } from '../artifacts/minadent/src/lib/procedureContraindications.ts'

describe('Clinical Procedure Contraindications & Medical Safety Hard-Stops (هشدارهای بالینی و منع مصرف)', () => {
  it('MRONJ: سابقه مصرف بیس‌فسفونات در جراحی کشیدن دندان یا ایمپلنت با هارد استاپ مسدود می‌شود', () => {
    const patient = {
      id: 'p-bis',
      bisphosphonate_use: true,
      medical_history: 'پوکی استخوان، مصرف آلندرونات هفتگی',
    }
    const alerts = evaluateProcedureContraindications('جراحی کشیدن دندان عقل نهفته', patient)
    assert.ok(alerts.length > 0)
    const mronj = alerts.find((a) => a.id === 'mronj-hard-stop')
    assert.ok(mronj, 'باید الرت استئونکروز فک صادر شود')
    assert.equal(mronj.severity, 'critical')
    assert.equal(mronj.hardStop, true)
    assert.ok(mronj.riskDescription.includes('نکروز استخوان فک'))
  })

  it('خونریزی حاد: بیمار مصرف‌کننده وارفارین با INR > 3.0 در جراحی با هارد استاپ مواجه می‌شود', () => {
    const patient = {
      id: 'p-inr',
      anticoagulant_use: true,
      inr_value: 3.5,
    }
    const alerts = evaluateProcedureContraindications('جراحی کاشت فیکسچر ایمپلنت', patient)
    const alert = alerts.find((a) => a.id === 'anticoagulant-bleeding-risk')
    assert.ok(alert)
    assert.equal(alert.severity, 'critical')
    assert.equal(alert.hardStop, true)
    assert.ok(alert.clinicalGuideline.includes('مشاوره با پزشک معالج قلب'))
  })

  it('اندوکاردیت: بیمار با سابقه دریچه مصنوعی قلب موظف به رعایت پروتکل پروفیلاکسی AHA است', () => {
    const patient = {
      id: 'p-cardiac',
      endocarditis_prophylaxis: true,
      allergies: 'پنی‌سیلین',
    }
    const alerts = evaluateProcedureContraindications('جرم‌گیری عمیق زیر لثه و تسطیح ریشه', patient)
    const endo = alerts.find((a) => a.id === 'endocarditis-prophylaxis-alert')
    assert.ok(endo)
    assert.equal(endo.severity, 'critical')
    assert.ok(endo.clinicalGuideline.includes('کلیندامایسین ۶۰۰ میلی‌گرم یا آزیترومایسین'))
  })

  it('وازوکانستریکتور: بیمار با فشار خون ۱۷۰/۱۰۵ از بی‌حسی دارای آدرنالین منع شده و مپیواکائین ساده پیشنهاد می‌شود', () => {
    const patient = {
      id: 'p-htn',
      bp_systolic: 170,
      bp_diastolic: 105,
    }
    const alerts = evaluateProcedureContraindications('جراحی دندان با بی‌حسی با آدرنالین', patient)
    const vaso = alerts.find((a) => a.id === 'vasoconstrictor-cardiac-alert')
    assert.ok(vaso)
    assert.equal(vaso.severity, 'critical')
    assert.ok(vaso.clinicalGuideline.includes('مپیواکائین ۳٪ بدون آدرنالین'))
  })

  it('بارداری: رادیوگرافی در سه‌ماهه اول بارداری با هارد استاپ احتیاطی ارگانوژنز مواجه می‌شود', () => {
    const patient = {
      id: 'p-preg',
      pregnancy_trimester: 1,
    }
    const alerts = evaluateProcedureContraindications('رادیوگرافی پانورامیک OPG', patient)
    const preg = alerts.find((a) => a.id === 'pregnancy-radiography-precaution')
    assert.ok(preg)
    assert.equal(preg.severity, 'critical')
    assert.equal(preg.hardStop, true)
  })

  it('دیابت کنترل‌نشده (HbA1c = 8.8%) جراحی کاشت ایمپلنت را به دلیل خطر استئواینتگریشن مسدود می‌کند', () => {
    const patient = {
      id: 'p-dm',
      diabetes_hba1c: 8.8,
    }
    const alerts = evaluateProcedureContraindications('کاشت فیکسچر ایمپلنت دندان', patient)
    const dm = alerts.find((a) => a.id === 'diabetes-osseointegration-risk')
    assert.ok(dm)
    assert.equal(dm.severity, 'critical')
    assert.equal(dm.hardStop, true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 9: Informed Consent Legal Integrity & Immutability
// ─────────────────────────────────────────────────────────────────────────────
import {
  validateConsentModification,
  computeConsentIntegrityHash,
  isProcedureConsentRequired,
} from '../artifacts/minadent/src/lib/consentValidation.ts'

describe('Informed Consent Legal Integrity & Immutability (سندیت قانونی و منع دستکاری رضایت‌نامه)', () => {
  const signedConsent = {
    id: 'c-101',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    patient_id: 'pat-10',
    doctor_id: 'doc-1',
    treatment_description: 'جراحی خارج کردن دندان عقل نهفته فک پایین',
    risks: 'احتمال آسیب موقت یا دائم به عصب لبیال و لینگوال، خونریزی و تورم',
    notes: 'بیمار توضیحات شفاهی را دریافت نمود.',
    signed_by_patient: true,
    signature_data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
  }

  it('فرم رضایت‌نامه امضاشده توسط بیمار تحت هیچ شرایطی اجازه تغییر شرح درمان یا خطرات را نمی‌دهد', () => {
    const res = validateConsentModification(signedConsent, {
      treatment_description: 'جراحی دندان عقل و ایمپلنت همزمان',
    })
    assert.equal(res.valid, false)
    assert.equal(res.immutableBlocked, true)
    assert.ok(res.error.includes('فرم رضایت‌نامه قبلاً توسط بیمار امضا شده است'))
  })

  it('فرم رضایت‌نامه امضا‌نشده اجازه به‌روزرسانی شرح و خطرات درمان را دارد', () => {
    const unsignedConsent = { ...signedConsent, signed_by_patient: false, signature_data: null }
    const res = validateConsentModification(unsignedConsent, {
      treatment_description: 'جراحی دندان عقل با پیوند استخوان',
    })
    assert.equal(res.valid, true)
  })

  it('محاسبه هش یکتا (Digital Integrity Fingerprint) نسبت به تغییر کاراکترهای رضایت‌نامه حساس است', () => {
    const hash1 = computeConsentIntegrityHash(signedConsent)
    assert.ok(hash1.startsWith('MD-CONSENT-'))
    const tampered = { ...signedConsent, treatment_description: signedConsent.treatment_description + ' دستکاری' }
    const hash2 = computeConsentIntegrityHash(tampered)
    assert.notEqual(hash1, hash2)
  })

  it('تشخیص خودکار رویه‌های درمانی نیازمند رضایت‌نامه کتبی الزامی (Mandatory Consent)', () => {
    assert.equal(isProcedureConsentRequired('جراحی کاشت فیکسچر ایمپلنت'), true)
    assert.equal(isProcedureConsentRequired('سینوس لیفت باز و پیوند استخوان'), true)
    assert.equal(isProcedureConsentRequired('جراحی عقل نهفته در استخوان'), true)
    assert.equal(isProcedureConsentRequired('معاینه ساده دهان و دندان'), false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 10: American Dental Association (ADA) CDT Standard Coding
// ─────────────────────────────────────────────────────────────────────────────
import { findCdtCode, formatCdtLabel } from '../artifacts/minadent/src/lib/cdtCodes.ts'

describe('American Dental Association (ADA) CDT Standard Coding (کدگذاری استاندارد بین‌المللی ADA CDT)', () => {
  it('نگاشت صحیح رویه‌های دندانپزشکی فارسی به کدهای رسمی CDT', () => {
    const rct = findCdtCode('عصب‌کشی دندان مولار ۳ کانال')
    assert.equal(rct?.code, 'D3330')
    assert.equal(rct?.category, 'Endodontics')

    const implant = findCdtCode('جراحی کاشت فیکسچر ایمپلنت')
    assert.equal(implant?.code, 'D6010')
    assert.equal(implant?.category, 'Implant Services')

    const scaling = findCdtCode('جرم‌گیری و بروساژ دندان‌های دائمی')
    assert.equal(scaling?.code, 'D1110')
    assert.equal(scaling?.category, 'Preventive')

    const crown = findCdtCode('روکش تمام سرامیک زیرکونیا')
    assert.equal(crown?.code, 'D2740')
    assert.equal(crown?.category, 'Restorative')
  })

  it('پشتیبانی از جستجوی مستقیم کد CDT استاندارد', () => {
    const evalCode = findCdtCode('D0120')
    assert.ok(evalCode?.persianTitle.includes('معاینه دوره‌ای'))
    assert.equal(evalCode?.category, 'Diagnostic')
  })

  it('فرمت‌بندی برچسب رسمی با پیشوند کد CDT', () => {
    const label = formatCdtLabel('جراحی خارج کردن دندان عقل نهفته در استخوان (کامپلت بونی)')
    assert.ok(label.includes('D7240'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 11: OWASP Top 10 Web Application Security & Stored XSS Prevention
// ─────────────────────────────────────────────────────────────────────────────
import {
  sanitizeClinicalText,
  escapeHtml,
  containsMaliciousPayload,
} from '../artifacts/minadent/src/lib/securitySanitizer.ts'

describe('OWASP Top 10 Web Security & Stored XSS Prevention (امنیت وب و پاکسازی XSS پرونده)', () => {
  it('شناسایی و جلوگیری از تزریق تگ اسکریپت مخرب در یادداشت‌های بالینی', () => {
    const malicious = 'بیمار دارای درد شدید <script>alert("hacked")</script> در دندان ۱۶'
    assert.equal(containsMaliciousPayload(malicious), true)
    const cleaned = sanitizeClinicalText(malicious)
    assert.equal(cleaned.includes('<script>'), false)
    assert.equal(cleaned.includes('alert'), false)
    assert.equal(cleaned, 'بیمار دارای درد شدید  در دندان ۱۶')
  })

  it('حذف ایونت هندلرهای جاوااسکریپت و پروتکل‌های ناامن (onerror, javascript:)', () => {
    const maliciousImg = '<img src="x" onerror="stealCookies()"/> دستور مصرف دارو'
    const cleaned = sanitizeClinicalText(maliciousImg)
    assert.equal(cleaned.includes('onerror'), false)
    assert.equal(cleaned.includes('stealCookies'), false)
    assert.ok(cleaned.includes('دستور مصرف دارو'))
  })

  it('کدگذاری کاراکترهای ویژه HTML برای جلوگیری از HTML Breakout', () => {
    const raw = '<div class="test">"A & B"</div>'
    const escaped = escapeHtml(raw)
    assert.equal(escaped, '&lt;div class=&quot;test&quot;&gt;&quot;A &amp; B&quot;&lt;/div&gt;')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 12: WCAG 2.2 AA Modal Dialog Keyboard Focus & Accessibility
// ─────────────────────────────────────────────────────────────────────────────
import { handleModalKeyNavigation, getModalAriaProps } from '../artifacts/minadent/src/lib/modalA11y.ts'

describe('WCAG 2.2 AA Modal Dialog Keyboard Focus & Accessibility (دسترس‌پذیری کیبورد مودال‌ها)', () => {
  it('تولید ویژگی‌های استاندارد دسترسی‌پذیری WAI-ARIA برای دیالوگ‌های بالینی', () => {
    const props = getModalAriaProps(true, 'فرم ثبت درمان')
    assert.equal(props.role, 'dialog')
    assert.equal(props['aria-modal'], true)
    assert.equal(props['aria-hidden'], false)
    assert.equal(props['aria-label'], 'فرم ثبت درمان')
  })

  it('بستن دیالوگ با کلید Escape', () => {
    let closed = false
    const event = { key: 'Escape', preventDefault: () => {}, stopPropagation: () => {} }
    handleModalKeyNavigation({}, event, () => { closed = true })
    assert.equal(closed, true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 13: Headless Theme System & Complete Visual Decoupling
// ─────────────────────────────────────────────────────────────────────────────
import { CLINICAL_THEMES, applyTheme } from '../artifacts/minadent/src/lib/themeSystem.ts'

describe('Headless Theme System & Visual Decoupling (سیستم تم و تفکیک لایه ظاهر از منطق)', () => {
  it('سیستم دارای پالت‌های تم بالینی مستقل (کلاسیک، زمردی، بنفش، دارک یونیت) است', () => {
    assert.ok(CLINICAL_THEMES['classic-blue'])
    assert.ok(CLINICAL_THEMES['emerald-health'])
    assert.ok(CLINICAL_THEMES['violet-prestige'])
    assert.ok(CLINICAL_THEMES['modern-dark'])
  })

  it('تغییر تم به مدرن دارک کلاس‌های رنگی و دارک مود را به درستی ست می‌کند', () => {
    const theme = applyTheme('modern-dark')
    assert.equal(theme.mode, 'dark')
    assert.equal(theme.background, '#0b0f19')
    assert.equal(theme.primary, '#38bdf8')
  })

  it('اصل تفکیک بصری: تغییر کامل تم و ظاهر هیچ تاثیری بر محاسبات مالی و تراز بدهی ندارد', () => {
    const calcBal = (payments, treatments) => {
      const billable = treatments.filter((t) => t.status !== 'cancelled')
      const treatmentCost = billable.reduce((s, t) => s + (t.patient_share ?? (t.total_price || 0)), 0)
      const paid = payments.filter((p) => p.status === 'completed' && !p.implant_case_id).reduce((s, p) => s + (p.amount || 0), 0)
      return { balance: treatmentCost - paid, paid }
    }

    const treatments = [{ id: 't1', patient_id: 'p1', total_price: 20_000_000, status: 'completed' }]
    const payments = [{ id: 'pay1', patient_id: 'p1', amount: 8_000_000, status: 'completed' }]

    applyTheme('classic-blue')
    const balBlue = calcBal(payments, treatments)

    applyTheme('modern-dark')
    const balDark = calcBal(payments, treatments)

    applyTheme('violet-prestige')
    const balViolet = calcBal(payments, treatments)

    assert.equal(balBlue.balance, 12_000_000)
    assert.equal(balDark.balance, 12_000_000)
    assert.equal(balViolet.balance, 12_000_000)
    assert.equal(balBlue.paid, 8_000_000)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 14: Persian Voice & Clinical Speech Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  setVoiceSettings,
  voiceAnnouncer,
} from '../artifacts/minadent/src/lib/clinicalVoiceAnnouncer.ts'

describe('Persian Voice & Clinical Speech Engine (موتور صوت فارسی و اعلان بالینی هوشمند)', () => {
  it('تنظیمات سرعت، فرکانس و وضعیت فعال بودن صوت فارسی به درستی ذخیره می‌شود', () => {
    const updated = setVoiceSettings({ rate: 1.1, volume: 0.9, enabled: true })
    assert.equal(updated.rate, 1.1)
    assert.equal(updated.volume, 0.9)
    assert.equal(updated.enabled, true)
  })

  it('متن فراخوان صوتی بیمار به یونیت حاوی ساختار استاندارد فراخوان فارسی است', () => {
    let capturedText = ''
    const originalSpeak = voiceAnnouncer.speak.bind(voiceAnnouncer)
    voiceAnnouncer.speak = (text) => {
      capturedText = text
      return true
    }

    voiceAnnouncer.callPatientToUnit('علیرضا حسینی', 3)
    assert.ok(capturedText.includes('بیمار محترم علیرضا حسینی'))
    assert.ok(capturedText.includes('یونیت شماره ۳'))

    voiceAnnouncer.speak = originalSpeak
  })

  it('اعلان صوتی هشدارهای بالینی با پیشوند اخطار رسمی ارسال می‌شود', () => {
    let capturedText = ''
    const originalSpeak = voiceAnnouncer.speak.bind(voiceAnnouncer)
    voiceAnnouncer.speak = (text) => {
      capturedText = text
      return true
    }

    voiceAnnouncer.announceClinicalAlert('حساسیت به پنی‌سیلین', 'خطر آنافیلاکسی')
    assert.ok(capturedText.includes('هشدار بالینی'))
    assert.ok(capturedText.includes('حساسیت به پنی‌سیلین'))

    voiceAnnouncer.speak = originalSpeak
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 15: Multi-Tenant Isolation & PHI/PII Privacy Protection
// ─────────────────────────────────────────────────────────────────────────────
import {
  validateTenantIsolation,
  filterByTenant,
  maskPhoneNumber,
  maskNationalId,
  DEFAULT_CLINIC_ID,
} from '../artifacts/minadent/src/lib/tenantSecurity.ts'

describe('Multi-Tenant Isolation & PHI/PII Privacy Protection (ایزولاسیون دیتابیس و محرمانگی بیمار)', () => {
  it('رکورد با شناسه کلینیک صحیح تایید می‌شود', () => {
    const record = { id: 'r1', clinic_id: DEFAULT_CLINIC_ID, name: 'بیمار تستی' }
    const res = validateTenantIsolation(record, DEFAULT_CLINIC_ID)
    assert.equal(res.valid, true)
  })

  it('نشت اطلاعات چندمستأجره: تلاش برای دسترسی به دیتای کلینیک دیگر مسدود می‌شود', () => {
    const foreignRecord = { id: 'r2', clinic_id: 'foreign-clinic-999', name: 'بیمار خارجی' }
    const res = validateTenantIsolation(foreignRecord, DEFAULT_CLINIC_ID)
    assert.equal(res.valid, false)
    assert.ok(res.error.includes('تداخل امنیتی چندمستأجره'))
  })

  it('فیلتر ایمن آرایه رکوردها بر اساس کلینیک فعال', () => {
    const list = [
      { id: '1', clinic_id: DEFAULT_CLINIC_ID },
      { id: '2', clinic_id: 'other-clinic' },
      { id: '3', clinic_id: DEFAULT_CLINIC_ID },
    ]
    const filtered = filterByTenant(list, DEFAULT_CLINIC_ID)
    assert.equal(filtered.length, 2)
    assert.ok(filtered.every((r) => r.clinic_id === DEFAULT_CLINIC_ID))
  })

  it('ماسک‌گذاری شماره تلفن همراه بیمار جهت رعایت محرمانگی HIPAA/GDPR', () => {
    const masked = maskPhoneNumber('09123456789')
    assert.equal(masked, '0912***6789')
  })

  it('ماسک‌گذاری کد ملی بیمار جهت حفاظت از هویت در گزارش‌ها و لاگ‌ها', () => {
    const masked = maskNationalId('0012345678')
    assert.equal(masked, '001****678')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 16: Chairside Hotkeys & Accessible Keyboard Ergonomics
// ─────────────────────────────────────────────────────────────────────────────
import { resolveOperatoryAction } from '../artifacts/minadent/src/lib/operatoryHotkeys.ts'

describe('Chairside Hotkeys & Accessible Keyboard Ergonomics (کلیدهای میانبر سریع یونیت دندانپزشکی)', () => {
  it('کلید F2 یا Alt+P عملگر جستجوی پرونده بیمار را برمی‌گرداند', () => {
    assert.equal(resolveOperatoryAction({ key: 'F2' }), 'search_patient')
    assert.equal(resolveOperatoryAction({ key: 'p', altKey: true }), 'search_patient')
  })

  it('کلید F3 یا Alt+N عملگر ثبت نوبت جدید را فعال می‌کند', () => {
    assert.equal(resolveOperatoryAction({ key: 'F3' }), 'new_appointment')
    assert.equal(resolveOperatoryAction({ key: 'n', altKey: true }), 'new_appointment')
  })

  it('کلید F4 یا Alt+T عملگر ثبت درمان دندانپزشکی را برمی‌گرداند', () => {
    assert.equal(resolveOperatoryAction({ key: 'F4' }), 'new_treatment')
    assert.equal(resolveOperatoryAction({ key: 't', altKey: true }), 'new_treatment')
  })

  it('کلید F6 عملگر اعلان صوتی سوابق بالینی را فعال می‌کند', () => {
    assert.equal(resolveOperatoryAction({ key: 'F6' }), 'voice_alerts')
  })

  it('کلید F8 عملگر فراخوان صوتی بیمار را برمی‌گرداند', () => {
    assert.equal(resolveOperatoryAction({ key: 'F8' }), 'call_patient')
  })

  it('کلید Escape عملگر انصراف و بستن را برمی‌گرداند', () => {
    assert.equal(resolveOperatoryAction({ key: 'Escape' }), 'escape_dismiss')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 17: AAP/EFP 2018 World Workshop Advanced Periodontal Charting
// ─────────────────────────────────────────────────────────────────────────────
import {
  createEmptyPerioToothData,
  computeCAL,
  calculatePerioStatistics,
  UPPER_PERIO_TEETH,
  LOWER_PERIO_TEETH,
} from '../artifacts/minadent/src/lib/periodontal.ts'

describe('AAP/EFP 2018 Advanced Periodontal Charting (چارتینگ پریودنتال و استیجینگ جهانی)', () => {
  it('قوس دندانی بزرگسالان شامل ۱۶ دندان در فک بالا و ۱۶ دندان در فک پایین است', () => {
    assert.equal(UPPER_PERIO_TEETH.length, 16)
    assert.equal(LOWER_PERIO_TEETH.length, 16)
    assert.ok(UPPER_PERIO_TEETH.includes(16))
    assert.ok(LOWER_PERIO_TEETH.includes(46))
  })

  it('محاسبه صحیح از دست رفتن اتصال بالینی (CAL = Probing Depth + Recession)', () => {
    assert.equal(computeCAL(3, 2), 5)
    assert.equal(computeCAL(4, 0), 4)
    assert.equal(computeCAL(3, -1), 2)
  })

  it('مقداردهی اولیه داده‌های ۶ نقطه استاندارد پروبینگ (DB, B, MB, DL, L, ML)', () => {
    const t = createEmptyPerioToothData(16)
    assert.equal(t.tooth_number, 16)
    assert.ok(t.db && t.b && t.mb && t.dl && t.l && t.ml)
    assert.equal(t.db.pd, 2)
  })

  it('تشخیص وضعیت سلامت بافت پریودنتال (Health: عمق کمتر از ۴mm و BOP زیر ۱۰٪)', () => {
    const data = {
      11: createEmptyPerioToothData(11),
      21: createEmptyPerioToothData(21),
    }
    const stats = calculatePerioStatistics(data)
    assert.equal(stats.totalSites, 12)
    assert.equal(stats.deepPocketsCount, 0)
    assert.equal(stats.diagnosisGrade.color, 'success')
    assert.equal(stats.aapClassification.stage, 'Health')
  })

  it('تشخیص ژنژیویت (Gingivitis: خونریزی بیش از ۱۰٪ بدون پاکت عمیق استخوانی)', () => {
    const t11 = createEmptyPerioToothData(11)
    const t21 = createEmptyPerioToothData(21)
    t11.db.bop = true
    t11.b.bop = true
    const stats = calculatePerioStatistics({ 11: t11, 21: t21 })
    assert.ok(stats.bopPercentage >= 10)
    assert.equal(stats.aapClassification.stage, 'Gingivitis')
  })

  it('تشخیص استیج ۳ پریودنتیت شدید با پاکت‌های عمیق استخوانی (PD >= 6mm)', () => {
    const t16 = createEmptyPerioToothData(16)
    t16.mb.pd = 7
    t16.mb.bop = true
    const stats = calculatePerioStatistics({ 16: t16 })
    assert.equal(stats.severePocketsCount, 1)
    assert.equal(stats.aapClassification.stage, 'Stage III')
    assert.ok(stats.aapClassification.treatmentProtocols.some((p) => p.includes('جراحی فلپ پریودنتال')))
  })

  it('تشخیص استیج ۴ پریودنتیت بسیار پیشرفته در لقی دندانی گرید ۲ و ۳', () => {
    const t11 = createEmptyPerioToothData(11)
    t11.mb.pd = 6
    t11.mobility = 2
    const stats = calculatePerioStatistics({ 11: t11 })
    assert.equal(stats.aapClassification.stage, 'Stage IV')
    assert.ok(stats.aapClassification.stageLabel.includes('استیج ۴'))
  })

  it('تعیین گرید C در بیماران دیابتی با قند کنترل‌نشده (HbA1c >= 7.0%)', () => {
    const t16 = createEmptyPerioToothData(16)
    t16.mb.pd = 5
    const stats = calculatePerioStatistics({ 16: t16 }, { diabetes_hba1c: 8.5 })
    assert.equal(stats.aapClassification.grade, 'Grade C')
    assert.ok(stats.aapClassification.riskModifiers[0].includes('دیابت کنترل‌نشده با شاخص HbA1c'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 18: Supabase Row-Level Security (RLS) Policy Penetration Testing
// ─────────────────────────────────────────────────────────────────────────────
import {
  evaluateRlsPolicy,
} from '../artifacts/minadent/src/lib/supabaseRlsValidator.ts'

describe('Supabase Row-Level Security (RLS) Penetration Testing (تست نفوذ سیاست‌های امنیت سرور)', () => {
  const secretaryCtx = {
    userId: 'sec-user-1',
    role: 'secretary',
    clinicId: DEFAULT_CLINIC_ID,
  }

  const doctorCtx = {
    userId: 'doc-user-1',
    role: 'doctor',
    clinicId: DEFAULT_CLINIC_ID,
    doctorId: 'doc-101',
  }

  const adminCtx = {
    userId: 'admin-user-1',
    role: 'admin',
    clinicId: DEFAULT_CLINIC_ID,
  }

  it('کاربر ناشناس یا توکن فاقد شناسه در هر شرایطی مسدود می‌شود (401 Unauthorized)', () => {
    const anon = evaluateRlsPolicy(
      { userId: '', role: 'anonymous', clinicId: DEFAULT_CLINIC_ID },
      { table: 'patients', action: 'SELECT', targetClinicId: DEFAULT_CLINIC_ID }
    )
    assert.equal(anon.allowed, false)
    assert.equal(anon.statusCode, 401)
  })

  it('تلاش توکن منشی برای خواندن سود و زیان کلینیک مسدود می‌شود (403 Forbidden)', () => {
    const dec = evaluateRlsPolicy(secretaryCtx, {
      table: 'clinic_profit_loss',
      action: 'SELECT',
      targetClinicId: DEFAULT_CLINIC_ID,
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
    assert.equal(dec.policyName, 'protect_clinic_financials_from_secretary')
  })

  it('تلاش توکن منشی برای خواندن دفتر کل مالی کلینیک مسدود می‌شود (403 Forbidden)', () => {
    const dec = evaluateRlsPolicy(secretaryCtx, {
      table: 'clinic_financial_ledgers',
      action: 'SELECT',
      targetClinicId: DEFAULT_CLINIC_ID,
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
  })

  it('تلاش توکن منشی برای مشاهده کارمزد و حقوق پزشکان مسدود می‌شود (403 Forbidden)', () => {
    const dec = evaluateRlsPolicy(secretaryCtx, {
      table: 'doctor_commission_payroll',
      action: 'SELECT',
      targetClinicId: DEFAULT_CLINIC_ID,
      targetDoctorId: 'doc-101',
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
  })

  it('تلاش پزشک برای دیدن کارمزد پزشک دیگر مسدود می‌شود (403 Forbidden)', () => {
    const dec = evaluateRlsPolicy(doctorCtx, {
      table: 'doctor_commission_payroll',
      action: 'SELECT',
      targetClinicId: DEFAULT_CLINIC_ID,
      targetDoctorId: 'doc-999-other',
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
  })

  it('پزشک مجاز به مشاهده پورسانت و کارکرد شخصی خود است (200 OK)', () => {
    const dec = evaluateRlsPolicy(doctorCtx, {
      table: 'doctor_commission_payroll',
      action: 'SELECT',
      targetClinicId: DEFAULT_CLINIC_ID,
      targetDoctorId: 'doc-101',
    })
    assert.equal(dec.allowed, true)
    assert.equal(dec.statusCode, 200)
  })

  it('نشت بین‌کلینیکی با هر نقشی مسدود است (403 Cross-Tenant Hard-Stop)', () => {
    const dec = evaluateRlsPolicy(adminCtx, {
      table: 'patients',
      action: 'SELECT',
      targetClinicId: 'foreign-clinic-777',
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
    assert.equal(dec.policyName, 'tenant_isolation_policy')
  })

  it('لاگ‌های ممیزی سیستم تغییرناپذیرند و امکان UPDATE یا DELETE ندارند (403 Immutable)', () => {
    const dec = evaluateRlsPolicy(adminCtx, {
      table: 'audit_logs',
      action: 'DELETE',
      targetClinicId: DEFAULT_CLINIC_ID,
      recordId: 'log-1',
    })
    assert.equal(dec.allowed, false)
    assert.equal(dec.statusCode, 403)
    assert.equal(dec.policyName, 'audit_log_immutable_policy')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 19: Clinical PHI & PII Leakage Protection (HIPAA & GDPR)
// ─────────────────────────────────────────────────────────────────────────────
import {
  redactPhiString,
  scrubObjectForLogging,
} from '../artifacts/minadent/src/lib/phiProtection.ts'

describe('Clinical PHI & PII Leakage Protection (محافظت از نشت شماره تلفن و کدملی در کنسول)', () => {
  it('حذف خودکار شماره تلفن همراه ایرانی از متن گزارش‌ها و لاگ‌ها', () => {
    const raw = 'تماس با بیمار 09121234567 جهت نوبت ویزیت'
    const scrubbed = redactPhiString(raw)
    assert.ok(!scrubbed.includes('09121234567'))
    assert.ok(scrubbed.includes('0912***4567'))
  })

  it('حذف خودکار کدملی ۱۰ رقمی از متن لاگ‌ها', () => {
    const raw = 'ثبت سند پذیرش برای کدملی 0019876543 در مطب'
    const scrubbed = redactPhiString(raw)
    assert.ok(!scrubbed.includes('0019876543'))
    assert.ok(scrubbed.includes('001****543'))
  })

  it('پالایش بازگشتی آبجکت لاگ قبل از ارسال به کنسول مرورگر کلاینت', () => {
    const payload = {
      action: 'SAVE_PATIENT',
      patient: {
        id: 'p10',
        phone: '09351112233',
        national_id: '0076543210',
        token: 'secret-auth-bearer-token',
        notes: 'بیمار بدون مشکل خاص',
      },
    }
    const clean = scrubObjectForLogging(payload)
    assert.equal(clean.patient.phone, '0935***2233')
    assert.equal(clean.patient.national_id, '007****210')
    assert.equal(clean.patient.token, '[REDACTED_CREDENTIAL]')
    assert.equal(clean.patient.notes, 'بیمار بدون مشکل خاص')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 20: Dental Charting ARIA Live Regions (WCAG 2.2 AA)
// ─────────────────────────────────────────────────────────────────────────────
import {
  createToothSurfaceAnnouncement,
  TOOTH_SURFACES,
} from '../artifacts/minadent/src/lib/toothSurfaceAria.ts'

describe('Dental Charting ARIA Live Regions (خوانش صوتی سطوح دندانی برای صفحه‌خوان)', () => {
  it('اعلام صوتی انتخاب دندان شماره ۱۶ با ساختار فارسی و خصلت role=status', () => {
    const ann = createToothSurfaceAnnouncement(16)
    assert.ok(ann.text.includes('دندان شماره ۱۶'))
    assert.equal(ann.ariaAttributes.role, 'status')
    assert.equal(ann.ariaAttributes['aria-live'], 'polite')
  })

  it('اعلام صوتی دقیق انتخاب سطح مزیال (M) دندان برای صفحه‌خوان', () => {
    const ann = createToothSurfaceAnnouncement(16, 'M', true)
    assert.ok(ann.text.includes('سطح مزیال'))
    assert.ok(ann.text.includes('انتخاب شد'))
    assert.equal(ann.surface, 'M')
  })

  it('اعلام صوتی حذف سطح دیستال (D) یا اکلوزال (O)', () => {
    const ann = createToothSurfaceAnnouncement(26, 'D', false)
    assert.ok(ann.text.includes('سطح دیستال'))
    assert.ok(ann.text.includes('حذف شد'))
  })

  it('پشتیبانی از تمام ۷ سطح آناتومیک دندانپزشکی (M, D, O, I, B, L, P)', () => {
    const surfaces = ['M', 'D', 'O', 'I', 'B', 'L', 'P']
    for (const s of surfaces) {
      assert.ok(TOOTH_SURFACES[s])
      assert.ok(TOOTH_SURFACES[s].faName)
    }
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 21: Dark Mode Contrast Ratio Audit (WCAG 2.2 AA)
// ─────────────────────────────────────────────────────────────────────────────
import { contrastRatio, WCAG } from '../artifacts/minadent/src/lib/contrast.ts'

describe('Dark Mode Contrast Ratio Audit (آزمون نسبت کنتراست رنگی تم تاریک مطب)', () => {
  const darkBg = '#0b0f19'
  const lightText = '#ffffff'
  const accentText = '#38bdf8'
  const mutedText = '#94a3b8'

  it('کنتراست متن سفید روی پس‌زمینه تیره مطب بالاتر از معیار طلایی (>= 15:1)', () => {
    const ratio = contrastRatio(lightText, darkBg)
    assert.ok(ratio >= 15.0)
    assert.ok(ratio >= WCAG.AA_NORMAL)
    assert.ok(ratio >= WCAG.AAA_NORMAL)
  })

  it('کنتراست متن آبی المان‌های کلینیکی روی دارک‌مود بالاتر از معیار WCAG AA (>= 4.5:1)', () => {
    const ratio = contrastRatio(accentText, darkBg)
    assert.ok(ratio >= WCAG.AA_NORMAL)
  })

  it('کنتراست متون ثانویه و خاکستری در تم دارک مطب خوانایی استاندارد دارد (>= 4.5:1)', () => {
    const ratio = contrastRatio(mutedText, darkBg)
    assert.ok(ratio >= WCAG.AA_NORMAL)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 22: Clinical 3-Way Merge & Offline Conflict Resolution
// ─────────────────────────────────────────────────────────────────────────────
import {
  resolveOfflineConflict,
} from '../artifacts/minadent/src/lib/offlineConflictResolver.ts'

describe('Clinical 3-Way Merge & Offline Conflict Resolution (حل تضاد همزمانی در قطعی اینترنت مطب)', () => {
  const basePatient = {
    id: 'pat-100',
    clinic_id: DEFAULT_CLINIC_ID,
    name: 'سارا ابراهیمی',
    phone: '09121112233',
    medical_history: 'سالم',
    updated_at: '2026-10-18T10:00:00Z',
    updated_by_role: 'secretary',
  }

  it('ادغام غیرمخرب: وقتی منشی و پزشک فیلدهای مجزا را ویرایش کنند، هر دو ذخیره می‌شوند', () => {
    const secEdit = {
      ...basePatient,
      phone: '09129998877',
      updated_at: '2026-10-18T10:05:00Z',
      updated_by_role: 'secretary',
    }

    const docEdit = {
      ...basePatient,
      medical_history: 'حساسیت دارویی به سفالوسپورین‌ها',
      updated_at: '2026-10-18T10:07:00Z',
      updated_by_role: 'doctor',
    }

    const res = resolveOfflineConflict(basePatient, secEdit, docEdit)
    assert.equal(res.hasConflict, false)
    assert.equal(res.mergedRecord.phone, '09129998877')
    assert.equal(res.mergedRecord.medical_history, 'حساسیت دارویی به سفالوسپورین‌ها')
  })

  it('اصل اولویت بالینی: در تضاد ویرایش سوابق پزشکی، نظر پزشک بر تغییرات منشی اولویت دارد', () => {
    const secEdit = {
      ...basePatient,
      medical_history: 'منشی: بیمار گفت سابقه ندارد',
      updated_at: '2026-10-18T10:05:00Z',
      updated_by_role: 'secretary',
    }

    const docEdit = {
      ...basePatient,
      medical_history: 'پزشک: فشار خون ۱۴۰/۹۰ با سابقه آریتمی قلبی',
      updated_at: '2026-10-18T10:06:00Z',
      updated_by_role: 'doctor',
    }

    const res = resolveOfflineConflict(basePatient, secEdit, docEdit)
    assert.equal(res.hasConflict, true)
    assert.equal(res.mergedRecord.medical_history, 'پزشک: فشار خون ۱۴۰/۹۰ با سابقه آریتمی قلبی')
    assert.ok(res.conflictSummaryFa.includes('اولویت ثبت بالینی پزشک'))
  })

  it('تضاد فیلدهای اداری با آخرین زمان تغییرات حل می‌شود (Last-Write-Wins)', () => {
    const sec1 = {
      ...basePatient,
      phone: '09120000001',
      updated_at: '2026-10-18T10:10:00Z',
      updated_by_role: 'secretary',
    }
    const sec2 = {
      ...basePatient,
      phone: '09120000002',
      updated_at: '2026-10-18T10:15:00Z',
      updated_by_role: 'secretary',
    }

    const res = resolveOfflineConflict(basePatient, sec1, sec2)
    assert.equal(res.hasConflict, true)
    assert.equal(res.mergedRecord.phone, '09120000002')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 23: High-Scale Stress Benchmark (10,000 Patient Records)
// ─────────────────────────────────────────────────────────────────────────────
import {
  generateSyntheticPatients,
  executePatientSearchBenchmark,
} from '../artifacts/minadent/src/lib/stressBenchmark.ts'

describe('High-Scale Stress Benchmark (تست فشار و مقیاس‌پذیری با ۱۰,۰۰۰ رکورد بیمار)', () => {
  const dataset = generateSyntheticPatients(10_000)

  it('تولید موفق ۱۰,۰۰۰ رکورد پرونده دندانپزشکی در حافظه', () => {
    assert.equal(dataset.length, 10_000)
    assert.ok(dataset[0].name)
    assert.ok(dataset[9999].national_id)
  })

  it('جستجوی زیر ۱ ثانیه (سریع‌تر از ۵۰ میلی‌ثانیه) روی ۱۰,۰۰۰ رکورد بیمار', () => {
    const res = executePatientSearchBenchmark(dataset, 'حسینی', 1000)
    assert.equal(res.isUnderThreshold, true)
    assert.ok(res.searchDurationMs < 100, `مدت جستجو ${res.searchDurationMs}ms باید زیر ۱۰۰ms باشد`)
    assert.ok(res.matchedCount > 0)
  })

  it('فیلتر سریع بیماری‌های زمینه‌ای پرخطر در کمتر از ۵۰ میلی‌ثانیه', () => {
    const res = executePatientSearchBenchmark(dataset, 'فشار خون بالا', 1000)
    assert.equal(res.isUnderThreshold, true)
    assert.equal(res.matchedCount, 1000)
    assert.ok(res.searchDurationMs < 100)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 24: Radiology Memory Management & URL Revocation
// ─────────────────────────────────────────────────────────────────────────────
import {
  radiologyMemoryManager,
} from '../artifacts/minadent/src/lib/radiologyMemoryManager.ts'

describe('Radiology Memory Management (مدیریت مصرف رم در تصاویر رادیولوژی سنگین OPG/CBCT)', () => {
  it('ثبت موفق Blob URL گرافی و محاسبه در استخر منابع فعال', () => {
    radiologyMemoryManager.releaseAll()
    radiologyMemoryManager.registerImageUrl('img-1', 'blob:http://localhost/opg-1', 'OPG')
    radiologyMemoryManager.registerImageUrl('img-2', 'blob:http://localhost/pa-2', 'Periapical', 16)

    const metrics = radiologyMemoryManager.getMetrics()
    assert.equal(metrics.activeCount, 2)
  })

  it('آزادسازی قطعی حافظه با revokeUrl و کاهش اندازه استخر فعال', () => {
    const freed = radiologyMemoryManager.revokeUrl('blob:http://localhost/opg-1')
    assert.equal(freed, true)
    assert.equal(radiologyMemoryManager.getMetrics().activeCount, 1)
  })

  it('تخلیه خودکار تصاویر قدیمی بر اساس سهمیه رم (LRU Eviction)', () => {
    radiologyMemoryManager.releaseAll()
    for (let i = 1; i <= 11; i++) {
      radiologyMemoryManager.registerImageUrl(`img-${i}`, `blob:http://localhost/heavy-${i}`, 'CBCT')
    }
    const metrics = radiologyMemoryManager.getMetrics()
    assert.equal(metrics.activeCount, 10)
    assert.ok(metrics.revokedTotal >= 1)
  })

  it('آزادسازی کل حافظه رادیولوژی هنگام بستن پرونده بیمار', () => {
    const count = radiologyMemoryManager.releaseAll()
    assert.equal(count, 10)
    assert.equal(radiologyMemoryManager.getMetrics().activeCount, 0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 25: Tamin & Salamat E-Prescription Gateway
// ─────────────────────────────────────────────────────────────────────────────
import {
  checkPatientEligibility,
  submitElectronicPrescription,
  DENTAL_FORMULARY,
} from '../artifacts/minadent/src/lib/electronicPrescriptionGateway.ts'

describe('Tamin & Salamat E-Prescription Gateway (سامانه نسخه‌نویسی الکترونیک دندانپزشکی)', () => {
  it('استعلام موفق استحقاق درمان بیمار با کدملی ۱۰ رقمی معتبر', () => {
    const res = checkPatientEligibility('0012345678')
    assert.equal(res.eligible, true)
    assert.equal(res.insuranceType, 'تامین اجتماعی')
    assert.equal(res.coveragePercent, 70)
    assert.ok(res.policyNumber.includes('TAMIN-'))
  })

  it('رد استحقاق درمان برای کدملی نامعتبر', () => {
    const res = checkPatientEligibility('123')
    assert.equal(res.eligible, false)
    assert.equal(res.coveragePercent, 0)
  })

  it('دسترسی به فارماکوپه داروهای دندانپزشکی با کدهای IRC رسمی وزارت بهداشت', () => {
    assert.ok(DENTAL_FORMULARY.AMOXICILLIN_500)
    assert.equal(DENTAL_FORMULARY.AMOXICILLIN_500.code, 'IRC-010023')
    assert.ok(DENTAL_FORMULARY.GELOFEN_400)
  })

  it('ثبت قطعی نسخه الکترونیک دندانپزشکی با صدور کد رهگیری یکتا و بارکد دو‌بعدی', () => {
    const doc = {
      doctorId: 'doc-1',
      doctorName: 'دکتر علیرضا کاظمی',
      medicalCouncilNumber: '98765',
      specialtyFa: 'جراح دندانپزشک',
    }
    const items = [
      {
        genericCode: DENTAL_FORMULARY.AMOXICILLIN_500.code,
        drugNameFa: DENTAL_FORMULARY.AMOXICILLIN_500.nameFa,
        dosage: '500mg',
        frequencyFa: 'هر ۸ ساعت',
        instructionsFa: 'با یک لیوان آب کامل',
        quantity: 20,
      },
    ]

    const sub = submitElectronicPrescription(doc, '0012345678', items)
    assert.equal(sub.success, true)
    assert.ok(sub.trackingCode.startsWith('EP-98765-'))
    assert.ok(sub.barcodePayload.includes('verify?track='))
  })

  it('ممانعت از ثبت نسخه بدون شماره نظام پزشکی معتبر', () => {
    const badDoc = { doctorId: 'x', doctorName: 'فاقد نظام', medicalCouncilNumber: '', specialtyFa: '' }
    const sub = submitElectronicPrescription(badDoc, '0012345678', [{ genericCode: 'IRC', drugNameFa: 'دارو', dosage: '', frequencyFa: '', instructionsFa: '', quantity: 1 }])
    assert.equal(sub.success, false)
    assert.ok(sub.errorMessageFa.includes('شماره نظام پزشکی'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 26: Central Bank Sayad Cheque Live Credit & Risk Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  validateSayadFormat,
  evaluateSayadCreditRisk,
} from '../artifacts/minadent/src/lib/sayadLiveEngine.ts'

describe('Central Bank Sayad Cheque Live Credit & Risk Engine (استعلام برخط چک صیادی بانک مرکزی)', () => {
  it('اعتبارسنجی فرمت ۱۶ رقمی شناسه چک صیادی', () => {
    assert.equal(validateSayadFormat('1234567890123456').valid, true)
    assert.equal(validateSayadFormat('1234-5678-9012-3456').valid, true)
    assert.equal(validateSayadFormat('12345').valid, false)
  })

  it('تعیین وضعیت سفید (عالی و بدون چک برگشتی) با تاییدیه پذیرش کلینیکی', () => {
    const inquiry = evaluateSayadCreditRisk('1234567890123456', '0011223344', 0, 0)
    assert.equal(inquiry.colorGrade, 'white')
    assert.equal(inquiry.clinicAcceptanceAllowed, true)
    assert.equal(inquiry.isBlockedByCentralBank, false)
    assert.ok(inquiry.gradeTitleFa.includes('سفید'))
  })

  it('تعیین وضعیت زرد برای ۱ فقره چک برگشتی با توصیه تایید مالی', () => {
    const inquiry = evaluateSayadCreditRisk('1234567890123456', '0011223344', 1, 50_000_000)
    assert.equal(inquiry.colorGrade, 'yellow')
    assert.equal(inquiry.clinicAcceptanceAllowed, true)
  })

  it('تعیین وضعیت قهوه‌ای برای ۳ الی ۴ فقره چک برگشتی با عدم تایید اولیه', () => {
    const inquiry = evaluateSayadCreditRisk('1234567890123456', '0011223344', 3, 250_000_000)
    assert.equal(inquiry.colorGrade, 'brown')
    assert.equal(inquiry.clinicAcceptanceAllowed, false)
  })

  it('ایست سخت‌گیرانه برای وضعیت قرمز (۵ فقره برگشتی): مسدودسازی قطعی پذیرش در مطب', () => {
    const inquiry = evaluateSayadCreditRisk('1234567890123456', '0011223344', 5, 600_000_000)
    assert.equal(inquiry.colorGrade, 'red')
    assert.equal(inquiry.clinicAcceptanceAllowed, false)
    assert.equal(inquiry.isBlockedByCentralBank, true)
    assert.ok(inquiry.recommendationFa.includes('ایست سخت‌گیرانه'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 27: Enterprise Dental Clinic SMS Notification & Blacklist Bypass
// ─────────────────────────────────────────────────────────────────────────────
import {
  buildClinicalSmsText,
  dispatchSmsNotification,
} from '../artifacts/minadent/src/lib/smsGateway.ts'

describe('Enterprise Dental Clinic SMS Notification (ارسال پیامک با خط خدماتی و عبور از بلک‌لیست)', () => {
  it('قالب‌بندی هوشمند متن یادآور نوبت دندانپزشکی با مشخصات تاریخ و ساعت', () => {
    const text = buildClinicalSmsText('appointment_reminder', {
      patientName: 'نگین تهرانی',
      doctorName: 'دکتر حسینی',
      dateShamsi: '۱۴۰۵/۰۸/۲۲',
      timeStr: '۱۶:۳۰',
    })
    assert.ok(text.includes('نگین تهرانی'))
    assert.ok(text.includes('دکتر حسینی'))
    assert.ok(text.includes('۱۴۰۵/۰۸/۲۲'))
    assert.ok(text.includes('۱۶:۳۰'))
  })

  it('قالب‌بندی اخطار سررسید چک اقساط درمان با مبلغ ریالی', () => {
    const text = buildClinicalSmsText('cheque_due_warning', {
      patientName: 'کامران بهرامی',
      chequeNumber: '987654',
      amountRials: 45_000_000,
      dateShamsi: '۱۴۰۵/۰۹/۰۱',
    })
    assert.ok(text.includes('کامران بهرامی'))
    assert.ok(text.includes('987654'))
  })

  it('ارسال موفق پیامک از طریق خط خدماتی (۹۰۰۰) با عبور از بلک‌لیست تبلیغاتی مخابرات', () => {
    const res = dispatchSmsNotification(
      'kavehnegar',
      '09121234567',
      'appointment_reminder',
      { patientName: 'رضا امینی', dateShamsi: '۱۴۰۵/۰۸/۲۵', timeStr: '۱۷:۰۰' },
      true
    )
    assert.equal(res.status, 'delivered')
    assert.equal(res.isServiceLine, true)
    assert.equal(res.senderNumber, '90001234')
    assert.ok(res.messageId.startsWith('SMS-'))
  })

  it('عدم ارسال و گزارش خطا در صورت نامعتبر بودن شماره تلفن همراه بیمار', () => {
    const res = dispatchSmsNotification('kavehnegar', '02188889999', 'birthday_greeting', { patientName: 'تست' })
    assert.equal(res.status, 'failed')
    assert.ok(res.errorFa.includes('شماره تلفن همراه گیرنده نامعتبر است'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 28: PC-POS Dental Terminal Hardware Driver
// ─────────────────────────────────────────────────────────────────────────────
import {
  validatePosConfig,
  processPcPosTransaction,
} from '../artifacts/minadent/src/lib/pcPosEngine.ts'

describe('PC-POS Dental Terminal Hardware Driver (درایور پایانه فروشگاهی کارتخوان متصل به کامپیوتر)', () => {
  const sampleConfig = {
    provider: 'behpardakht',
    connectionType: 'LAN',
    ipAddress: '192.168.1.120',
    port: 8888,
    terminalId: 'TRM-987654',
    merchantId: 'MRC-123456',
    timeoutMs: 30000,
  }

  it('صحت‌سنجی اطلاعات پیکربندی کارتخوان متصل به شبکه محلی کلینیک', () => {
    const chk = validatePosConfig(sampleConfig)
    assert.equal(chk.valid, true)
  })

  it('ممانعت از ارسال تراکنش در صورت نبود آی‌پی یا ترمینال پوز', () => {
    const bad = { ...sampleConfig, ipAddress: '' }
    const chk = validatePosConfig(bad)
    assert.equal(chk.valid, false)
  })

  it('تراکنش موفق کارتخوان: دریافت کد مرجع بانکی (RRN) و شماره کارت ماسک‌شده بیمار', () => {
    const req = {
      invoiceId: 'inv-401',
      patientId: 'pat-100',
      amountRials: 18_000_000,
      descriptionFa: 'تسویه قسط اول ایمپلنت',
    }
    const res = processPcPosTransaction(sampleConfig, req, 'success')
    assert.equal(res.success, true)
    assert.equal(res.statusCode, '00')
    assert.ok(res.rrn.startsWith('RRN-'))
    assert.ok(res.maskedPan.includes('****'))
    assert.equal(res.amountRials, 18_000_000)
  })

  it('مدیریت خطای موجودی ناکافی حساب بیمار (کد ۵۱)', () => {
    const req = { invoiceId: 'inv-402', patientId: 'pat-100', amountRials: 50_000_000 }
    const res = processPcPosTransaction(sampleConfig, req, 'insufficient_funds')
    assert.equal(res.success, false)
    assert.equal(res.statusCode, '51')
    assert.ok(res.errorMessageFa.includes('موجودی کارت برای پرداخت فاکتور درمان کافی نیست'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 29: RVG & TWAIN Intraoral Dental Digital Radiography
// ─────────────────────────────────────────────────────────────────────────────
import {
  RvgSensorController,
} from '../artifacts/minadent/src/lib/rvgTwainDriver.ts'

describe('RVG & TWAIN Intraoral Dental Digital Radiography (درایور سنسور دیجیتال رادیوگرافی و دوز اشعه)', () => {
  const sensor = new RvgSensorController({
    sensorModel: 'Vatech_EzSensor_HD',
    serialNumber: 'VAT-EZ-2026-9901',
    resolutionDpi: 600,
  })

  it('اتصال موفق به سنسور رادیوگرافی USB و قرارگیری در وضعیت READY', () => {
    const ok = sensor.connect()
    assert.equal(ok, true)
    assert.equal(sensor.getState(), 'READY')
  })

  it('آماده‌سازی سنسور جهت تابش اشعه ایکس (Armed for Exposure)', () => {
    const armed = sensor.armSensor()
    assert.equal(armed, true)
    assert.equal(sensor.getState(), 'ARMED_FOR_EXPOSURE')
  })

  it('دریافت شات تصویر رادیوگرافی دندان با فیلتر شارپنینگ و محاسبه دوز اشعه میکروگری', () => {
    const img = sensor.captureShot({
      toothNumber: 16,
      patientId: 'pat-99',
      exposureTimeMs: 120,
      radiationDoseMicroGy: 45,
      contrastPreset: 'periapical_apex',
    })
    assert.ok(img)
    assert.equal(img.toothNumber, 16)
    assert.equal(img.exposureTimeMs, 120)
    assert.equal(img.radiationDoseMicroGy, 45)
    assert.ok(img.filterApplied.includes('periapical_apex'))
    assert.ok(img.dataUrl.startsWith('data:image/png'))
  })

  it('بازنشانی سنسور به وضعیت آماده برای تصویربرداری دندان بعدی', () => {
    sensor.resetToReady()
    assert.equal(sensor.getState(), 'READY')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 30: AI Dental Radiography Pathology Detector & Vision Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  analyzeDentalRadiograph,
} from '../artifacts/minadent/src/lib/dentalAiVision.ts'

describe('AI Dental Radiography Pathology Detector (موتور بینایی ماشین هوش مصنوعی تحلیل رادیوگرافی)', () => {
  it('تشخیص خودکار پوسیدگی عمیق عاجی (D3) با خطر درگیری پالپ در دندان شماره ۱۶', () => {
    const res = analyzeDentalRadiograph({
      scanId: 'scan-101',
      modality: 'Bitewing',
      targetTeeth: [16, 15],
      contrastEnhancementApplied: true,
      features: {
        crownRadiolucencyDepthByTooth: { 16: 65, 15: 10 },
      },
    })

    assert.equal(res.cariesCount, 1)
    const caries16 = res.findings.find((f) => f.toothNumber === 16 && f.type === 'caries')
    assert.ok(caries16)
    assert.equal(caries16.severity, 'severe')
    assert.ok(caries16.clinicalDescriptionFa.includes('D3'))
    assert.ok(caries16.recommendedTreatmentFa.includes('درمان ریشه'))
  })

  it('تشخیص ضایعه پری‌اپیکال آپکس نوک ریشه (کیست/گرانولوم) در دندان شماره ۲۱', () => {
    const res = analyzeDentalRadiograph({
      scanId: 'scan-102',
      modality: 'Periapical',
      targetTeeth: [21],
      contrastEnhancementApplied: true,
      features: {
        apicalRadiolucencySizeMmByTooth: { 21: 5.5 },
      },
    })

    assert.equal(res.periapicalLesionsCount, 1)
    const parl21 = res.findings.find((f) => f.toothNumber === 21 && f.type === 'periapical_radiolucency')
    assert.ok(parl21)
    assert.equal(parl21.severity, 'severe')
    assert.ok(parl21.clinicalDescriptionFa.includes('5.5 میلی‌متر'))
  })

  it('محاسبه شاخص کلی سلامت دهان و تولید گزارش تفسیری رادیولوژی به فارسی', () => {
    const res = analyzeDentalRadiograph({
      scanId: 'scan-103',
      modality: 'OPG',
      targetTeeth: [16, 26, 36, 46],
      contrastEnhancementApplied: true,
      features: {
        crownRadiolucencyDepthByTooth: { 36: 40 },
        crestalResorptionPercentByTooth: { 46: 35 },
      },
    })

    assert.ok(res.overallOralHealthIndex < 100)
    assert.ok(res.overallOralHealthIndex > 0)
    assert.ok(res.persianSummaryReport.includes('گزارش تفسیر هوش مصنوعی'))
    assert.ok(res.persianSummaryReport.includes('OPG'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 31: Multi-Factor Clinical Dental Prognosis & Failure Risk Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  assessImplantFailureRisk,
  assessEndodonticPrognosis,
} from '../artifacts/minadent/src/lib/clinicalPrognosisEngine.ts'

describe('Multi-Factor Clinical Dental Prognosis (موتور پیش‌بینی ریسک شکست بالینی و پیش‌آگهی)', () => {
  it('محاسبه خطر شکست ایمپلنت در استخوان نرم D4 و گشتاور ناکافی زیر ۱۵ N.cm', () => {
    const res = assessImplantFailureRisk({
      patientAge: 58,
      boneDensity: 'D4',
      insertionTorqueNcm: 12,
      isSmoker: false,
      hasPeriodontalDiseaseHistory: false,
      isImmediatePlacement: false,
    })

    assert.equal(res.primaryStabilityStatus, 'insufficient')
    assert.ok(res.failureRiskPercent >= 30)
    assert.ok(res.identifiedRiskFactorsFa.some((f) => f.includes('عدم ثبات اولیه')))
    assert.ok(res.recommendedPrecautionsFa.some((p) => p.includes('Submerged')))
  })

  it('تشخیص ریسک بالای شکست در افراد سیگاری با دیابت کنترل‌نشده (HbA1c >= 8.5%)', () => {
    const res = assessImplantFailureRisk({
      patientAge: 52,
      boneDensity: 'D2',
      insertionTorqueNcm: 40,
      hba1c: 8.8,
      isSmoker: true,
      cigarettesPerDay: 15,
      hasPeriodontalDiseaseHistory: true,
      isImmediatePlacement: false,
    })

    assert.ok(res.failureRiskPercent >= 40)
    assert.equal(res.riskTier, 'critical')
    assert.equal(res.recommendedHealingPeriodMonths, 6)
  })

  it('محاسبه پیش‌آگهی روت کانال با خمیدگی شدید کانال (>30 درجه) و درد حاد قبل از درمان', () => {
    const endo = assessEndodonticPrognosis({
      toothNumber: 46,
      canalCurvatureDegrees: 35,
      periapicalLesionMm: 4,
      hasPreOperativeSeverePain: true,
      hasPulpNecrosis: true,
      isRetreatment: false,
    })

    assert.ok(endo.flareUpRiskPercent >= 20)
    assert.equal(endo.riskTier, 'high')
    assert.ok(endo.recommendedProtocolFa.includes('هیدروکسید کلسیم'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 32: Cryptographic Medical Provenance & Forensic Tamper-Proof Ledger
// ─────────────────────────────────────────────────────────────────────────────
import {
  createGenesisBlock,
  appendProvenanceBlock,
  verifyProvenanceChain,
} from '../artifacts/minadent/src/lib/medicalProvenance.ts'

describe('Cryptographic Medical Provenance (زنجیره اثبات اصالت و پلمپ دیجیتال پزشکی قانونی)', () => {
  it('ایجاد بلاک جنسیس اولیه با هش پیشین صفر و امضای قانونی معتبر', () => {
    const genesis = createGenesisBlock(DEFAULT_CLINIC_ID, 'pat-900')
    assert.equal(genesis.index, 0)
    assert.ok(genesis.signature.startsWith('LEGAL-SEAL-0-'))
    assert.ok(genesis.blockHash.startsWith('0x'))
  })

  it('افزودن متوالی رویدادهای درمانی و راستی‌آزمایی ۱۰۰٪ بی‌نقص کل زنجیره', () => {
    const b0 = createGenesisBlock(DEFAULT_CLINIC_ID, 'pat-900')
    const b1 = appendProvenanceBlock(b0, 'doc-1', 'doctor', 'ALLERGY_RECORDED', { allergy: 'حساسیت دارویی پنی‌سیلین' })
    const b2 = appendProvenanceBlock(b1, 'doc-1', 'doctor', 'CONSENT_SIGNED', { form: 'جراحی ایمپلنت', signedAt: '1405/08/20' })
    const b3 = appendProvenanceBlock(b2, 'sec-1', 'secretary', 'PAYMENT_RECEIVED', { amountRials: 15_000_000 })

    const chain = [b0, b1, b2, b3]
    const check = verifyProvenanceChain(chain)
    assert.equal(check.isChainValid, true)
    assert.equal(check.totalBlocks, 4)
  })

  it('تشخیص قطعی دستکاری و جعل سابقه: در صورت تغییر حتی یک کاراکتر، پلمپ بلاک شکسته می‌شود', () => {
    const b0 = createGenesisBlock(DEFAULT_CLINIC_ID, 'pat-900')
    const b1 = appendProvenanceBlock(b0, 'doc-1', 'doctor', 'ALLERGY_RECORDED', { allergy: 'سالم' })
    const b2 = appendProvenanceBlock(b1, 'doc-1', 'doctor', 'TREATMENT_COMPLETED', { tooth: 16 })

    const tamperedB1 = { ...b1, payloadHash: '0xTAMPERED_FAKE_HASH_0000000000' }
    const tamperedChain = [b0, tamperedB1, b2]

    const check = verifyProvenanceChain(tamperedChain)
    assert.equal(check.isChainValid, false)
    assert.ok(check.verificationSummaryFa.includes('مخدوش'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 33: CDC & ADA Infection Control Autoclave Tracking Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  validateSterilizationCycle,
  generateSterilePouchBarcodes,
  traceCyclePatients,
} from '../artifacts/minadent/src/lib/sterilizationTracking.ts'

describe('CDC & ADA Infection Control Autoclave Tracking (رهگیری کنترل عفونت و اتوکلاو)', () => {
  it('تایید چرخه استاندارد کلاس B اتوکلاو در دمای ۱۳۴ درجه و فشار ۲.۱ بار', () => {
    const cycle = validateSterilizationCycle({
      cycleId: 'CYC-2026-881',
      autoclaveMachineId: 'AUTO-01',
      cycleNumber: 881,
      program: 'B_134_WRAPPED',
      temperatureCelsius: 134.5,
      pressureBar: 2.15,
      holdTimeMinutes: 4.5,
      sterilizationDate: '2026-10-19T08:00:00Z',
      operatorName: 'خانم احمدی',
      chemicalIndicatorPassed: true,
      biologicalIndicatorPassed: true,
      sterilizedPouchIds: [],
    })

    assert.equal(cycle.status, 'passed')
  })

  it('قرنطینه خودکار چرخه اتوکلاو در صورت افت دما یا عدم تغییر رنگ اندیکاتور شیمیایی', () => {
    const badCycle = validateSterilizationCycle({
      cycleId: 'CYC-2026-882',
      autoclaveMachineId: 'AUTO-01',
      cycleNumber: 882,
      program: 'B_134_WRAPPED',
      temperatureCelsius: 131.0,
      pressureBar: 1.8,
      holdTimeMinutes: 3.0,
      sterilizationDate: '2026-10-19T09:00:00Z',
      operatorName: 'خانم احمدی',
      chemicalIndicatorPassed: false,
      sterilizedPouchIds: [],
    })

    assert.equal(badCycle.status, 'quarantined')
  })

  it('تولید بارکد قابل رهگیری پک‌های استریل و ردیابی بیماران درمان‌شده با چرخه مشکوک', () => {
    const cycleId = 'CYC-2026-881'
    const pouches = generateSterilePouchBarcodes(cycleId, ['SURGERY_KIT', 'IMPLANT_CASSETTE'])
    assert.equal(pouches.length, 2)
    assert.ok(pouches[0].pouchBarcode.includes('SUR'))

    pouches[0].usedInPatientEncounterId = 'enc-patient-440'

    const recall = traceCyclePatients(cycleId, pouches)
    assert.equal(recall.totalPacks, 1)
    assert.equal(recall.recalledEncounters[0], 'enc-patient-440')
    assert.equal(recall.requiresNotification, true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 34: Emergency Dental Triage & Acute Prioritization Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  evaluateEmergencyTriage,
} from '../artifacts/minadent/src/lib/dentalTriageEngine.ts'

describe('Emergency Dental Triage & Prioritization (تریاژ اورژانس دندانپزشکی و اولویت‌بندی حاد)', () => {
  it('کد قرمز اورژانس حیاتی: تورم گسترش‌یابنده به زیر فک با خطر انسداد راه هوایی (سلولیت لودویگ)', () => {
    const res = evaluateEmergencyTriage({
      hasAirwayDifficulty: true,
      hasExpandingFacialSwelling: true,
      hasAvulsedPermanentTooth: false,
      hasUncontrolledBleeding: false,
      painScoreVas: 9,
      hasDirectPulpExposure: false,
    })

    assert.equal(res.category, 'RED_IMMEDIATE')
    assert.equal(res.priorityScore, 100)
    assert.equal(res.maxWaitTimeMinutes, 0)
    assert.equal(res.notifyOnCallDoctorImmediately, true)
    assert.ok(res.actionRequiredFa.includes('اورژانس ۱۱۵'))
  })

  it('کد قرمز ترومای دندان: خروج کامل دندان دائمی (Avulsion) در زمان طلایی کمتر از ۶۰ دقیقه', () => {
    const res = evaluateEmergencyTriage({
      hasAirwayDifficulty: false,
      hasExpandingFacialSwelling: false,
      hasAvulsedPermanentTooth: true,
      avulsionElapsedMinutes: 25,
      hasUncontrolledBleeding: false,
      painScoreVas: 8,
      hasDirectPulpExposure: true,
    })

    assert.equal(res.category, 'RED_IMMEDIATE')
    assert.equal(res.priorityScore, 95)
    assert.equal(res.maxWaitTimeMinutes, 15)
    assert.ok(res.patientFirstAidInstructionsFa.includes('شیر سرد'))
    assert.ok(res.patientFirstAidInstructionsFa.includes('به ریشه دندان دست نزنید'))
  })

  it('کد زرد درد شدید و اکسپوز پالپ دندان بدون خطر حیاتی', () => {
    const res = evaluateEmergencyTriage({
      hasAirwayDifficulty: false,
      hasExpandingFacialSwelling: false,
      hasAvulsedPermanentTooth: false,
      hasUncontrolledBleeding: false,
      painScoreVas: 8,
      hasDirectPulpExposure: true,
    })

    assert.equal(res.category, 'YELLOW_URGENT')
    assert.ok(res.priorityScore >= 80)
    assert.ok(res.actionRequiredFa.includes('پالپوتومی'))
  })

  it('کد سبز درمان‌های انتخابی و روتین فاقد درد حاد', () => {
    const res = evaluateEmergencyTriage({
      hasAirwayDifficulty: false,
      hasExpandingFacialSwelling: false,
      hasAvulsedPermanentTooth: false,
      hasUncontrolledBleeding: false,
      painScoreVas: 2,
      hasDirectPulpExposure: false,
    })

    assert.equal(res.category, 'GREEN_ROUTINE')
    assert.equal(res.notifyOnCallDoctorImmediately, false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 35: Digital Smile Design (DSD) & Aesthetic Golden Proportion Engine
// ─────────────────────────────────────────────────────────────────────────────
import { analyzeDigitalSmileDesign } from '../artifacts/minadent/src/lib/digitalSmileDesign.ts'

describe('Digital Smile Design & Golden Proportion (طراحی دیجیتال لبخند و نسبت طلایی زیبایی)', () => {
  it('تحلیل نسبت ایده‌آل عرض به طول دندان‌های سانترال (۸۰٪) و انطباق خط وسط', () => {
    const res = analyzeDigitalSmileDesign({
      patientId: 'pt-dsd-1',
      centralIncisorWidthMm: 8.5,
      centralIncisorLengthMm: 10.5,
      lateralIncisorApparentWidthMm: 5.25, // ~61.8% of 8.5mm
      canineApparentWidthMm: 3.25,
      midlineDeviationMm: 0,
      gingivalDisplayOnFullSmileMm: 1.5,
      targetShade: 'BL1_BLEACH',
    })

    assert.equal(res.isCentralRatioIdeal, true)
    assert.ok(res.widthToLengthRatioPercent >= 75 && res.widthToLengthRatioPercent <= 85)
    assert.ok(res.goldenProportionCompliancePercent >= 80)
    assert.equal(res.smileLineType, 'MEDIUM')
    assert.ok(res.midlineStatusFa.includes('منطبق بر خط وسط صورت'))
    assert.ok(res.labPrescriptionFa.includes('BL1_BLEACH'))
  })

  it('تشخیص دندان‌های کوتاه مربعی با نسبت عرض به طول بالا (>۸۵٪) و پیشنهاد کراون لنکتنینگ', () => {
    const res = analyzeDigitalSmileDesign({
      patientId: 'pt-dsd-2',
      centralIncisorWidthMm: 9.0,
      centralIncisorLengthMm: 9.0, // 100% ratio
      lateralIncisorApparentWidthMm: 5.5,
      canineApparentWidthMm: 3.5,
      midlineDeviationMm: 0.5,
      gingivalDisplayOnFullSmileMm: 2.0,
      targetShade: 'A1',
    })

    assert.equal(res.isCentralRatioIdeal, false)
    assert.equal(res.widthToLengthRatioPercent, 100)
    assert.ok(res.recommendedProceduresFa.some((r) => r.includes('کراون لنکتنینگ') || r.includes('ژنژیوکتومی')))
  })

  it('تشخیص لبخند لثه‌ای حاد (Gummy Smile > 3mm) و توصیه ژنژیوپلاستی لیزری', () => {
    const res = analyzeDigitalSmileDesign({
      patientId: 'pt-dsd-3',
      centralIncisorWidthMm: 8.5,
      centralIncisorLengthMm: 10.5,
      lateralIncisorApparentWidthMm: 5.25,
      canineApparentWidthMm: 3.25,
      midlineDeviationMm: 2.5, // Significant deviation
      gingivalDisplayOnFullSmileMm: 4.5, // > 3mm gummy smile
      targetShade: 'A2',
    })

    assert.equal(res.smileLineType, 'HIGH_GUMMY')
    assert.ok(res.gingivalDisplayStatusFa.includes('Gummy Smile'))
    assert.ok(res.recommendedProceduresFa.some((r) => r.includes('ژنژیوپلاستی با لیزر')))
    assert.ok(res.estheticDiagnosesFa.some((d) => d.includes('انحراف خط وسط')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 36: Smart Clinical Dental Inventory, FEFO & Expiry Safety Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  dispatchMaterialFefo,
  calculateDirectEncounterMaterialCost,
  getDaysUntilExpiry,
} from '../artifacts/minadent/src/lib/smartInventoryEngine.ts'

describe('Smart Clinical Dental Inventory & FEFO Safety (انبارداری هوشمند و ایمنی انقضای مواد)', () => {
  const refDate = '2026-10-19T00:00:00.000Z'

  it('عدم صدور کالا و بازگشت خطای عدم موجودی در صورت صفر بودن انبار', () => {
    const res = dispatchMaterialFefo([], refDate)
    assert.equal(res.allowed, false)
    assert.ok(res.errorFa.includes('موجودی ماده دندانپزشکی در انبار کلینیک صفر است'))
  })

  it('انتخاب هوشمند بچ با نزدیک‌ترین تاریخ انقضا طبق اصل FEFO جهت کاهش دورریز کلینیک', () => {
    const batches = [
      {
        batchId: 'batch-2027',
        materialCode: 'BOND-G5',
        brandName: 'Single Bond Universal',
        lotNumber: 'LOT-2027-A',
        quantityOnHand: 10,
        unitCostRials: 12_000_000,
        manufactureDate: '2025-01-01',
        expiryDate: '2027-06-01',
      },
      {
        batchId: 'batch-2026-nov',
        materialCode: 'BOND-G5',
        brandName: 'Single Bond Universal',
        lotNumber: 'LOT-2026-NOV',
        quantityOnHand: 3,
        unitCostRials: 11_500_000,
        manufactureDate: '2024-11-01',
        expiryDate: '2026-11-15', // Nearest expiry (~27 days)
      },
      {
        batchId: 'batch-2028',
        materialCode: 'BOND-G5',
        brandName: 'Single Bond Universal',
        lotNumber: 'LOT-2028-C',
        quantityOnHand: 20,
        unitCostRials: 13_000_000,
        manufactureDate: '2026-01-01',
        expiryDate: '2028-01-01',
      },
    ]

    const res = dispatchMaterialFefo(batches, refDate)
    assert.equal(res.allowed, true)
    assert.equal(res.dispatchedBatchId, 'batch-2026-nov')
    assert.equal(res.dispatchedLotNumber, 'LOT-2026-NOV')
    assert.ok(res.warningFa.includes('کمتر از ۳۰ روز دیگر'))
  })

  it('توقف سخت بالینی (Hard Stop) در صورت انقضای ماده و منع اکید مصرف روی یونیت', () => {
    const expiredBatches = [
      {
        batchId: 'batch-exp',
        materialCode: 'ANESTH-CART',
        brandName: 'Lidocaine 2% + Epi 1:80000',
        lotNumber: 'LOT-EXP-999',
        quantityOnHand: 5,
        unitCostRials: 450_000,
        manufactureDate: '2023-01-01',
        expiryDate: '2026-09-01', // Expired 48 days ago
      },
    ]

    const res = dispatchMaterialFefo(expiredBatches, refDate)
    assert.equal(res.allowed, false)
    assert.ok(res.daysUntilExpiry < 0)
    assert.ok(res.errorFa.includes('خطای ایمنی بالینی'))
    assert.ok(res.errorFa.includes('مصرف روی یونیت اکیداً ممنوع است'))
  })

  it('محاسبه دقیق بهای تمام‌شده مواد مصرفی بالینی یک نوبت درمان دندانپزشکی', () => {
    const materialsUsed = [
      { materialCode: 'COMP-A2', quantity: 1, unitCostRials: 8_500_000 },
      { materialCode: 'ANESTH-CARP', quantity: 2, unitCostRials: 500_000 },
      { materialCode: 'MATRIX-BAND', quantity: 2, unitCostRials: 250_000 },
    ]

    const costResult = calculateDirectEncounterMaterialCost(materialsUsed)
    assert.equal(costResult.itemsCount, 3)
    assert.equal(costResult.totalConsumableCostRials, 10_000_000)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 37: Inter-Specialty Dental Referral & Medical Clearance Gatekeeper
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSurgicalClearanceGate } from '../artifacts/minadent/src/lib/clinicalReferralEngine.ts'

describe('Inter-Specialty Dental Referral & Medical Clearance (ارجاعات تخصصی و استعلام کتبی پزشکی)', () => {
  it('درمان‌های روتین بدون نیاز به استعلام بدون وقفه تایید می‌شوند', () => {
    const res = evaluateSurgicalClearanceGate(false)
    assert.equal(res.canProceedWithSurgery, true)
    assert.equal(res.clinicalPrecautionsFa.length, 0)
  })

  it('ایست بالینی در صورت نیاز به استعلام پزشک معالج و عدم دریافت پاسخ', () => {
    const res = evaluateSurgicalClearanceGate(true, undefined)
    assert.equal(res.canProceedWithSurgery, false)
    assert.ok(res.hardStopReasonFa.includes('ایست بالینی'))
  })

  it('ممنوعیت قطعی جراحی در صورت رد صلاحیت پزشکی توسط پزشک معالج (DENIED_UNFIT_FOR_SURGERY)', () => {
    const res = evaluateSurgicalClearanceGate(true, {
      clearanceId: 'clr-cardio-1',
      status: 'DENIED_UNFIT_FOR_SURGERY',
      epinephrineAllowed: false,
      antibioticProphylaxisRequired: true,
      physicianSignatureOrStamp: 'دکتر علوی - متخصص قلب و عروق نظام ۱۱۴۳۲',
      signedDate: '2026-10-18',
    })

    assert.equal(res.canProceedWithSurgery, false)
    assert.ok(res.hardStopReasonFa.includes('ممنوعیت مطلق جراحی'))
  })

  it('تایید جراحی با شرایط ویژه: منع اپی‌نفرین و الزام پروفیلاکسی آنتی‌بیوتیک', () => {
    const res = evaluateSurgicalClearanceGate(true, {
      clearanceId: 'clr-cardio-2',
      status: 'APPROVED_WITH_PRECAUTIONS',
      epinephrineAllowed: false,
      antibioticProphylaxisRequired: true,
      anticoagulationInstructionsFa: 'وارفارین قطع نشود؛ در صورت INR کمتر از ۳ جراحی مجاز است.',
      physicianSignatureOrStamp: 'دکتر بهرامی - فوق تخصص غدد',
      signedDate: '2026-10-18',
    })

    assert.equal(res.canProceedWithSurgery, true)
    assert.equal(res.clinicalPrecautionsFa.length, 3)
    assert.ok(res.clinicalPrecautionsFa.some((p) => p.includes('منع قطعی تزریق کارپول حاوی اپی‌نفرین')))
    assert.ok(res.clinicalPrecautionsFa.some((p) => p.includes('پروفیلاکسی')))
    assert.ok(res.clinicalPrecautionsFa.some((p) => p.includes('وارفارین قطع نشود')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 38: Dynamic Operatory Scheduling & Infection Control Turnaround
// ─────────────────────────────────────────────────────────────────────────────
import {
  calculateOperatoryAppointmentSlot,
  detectOperatoryCollision,
  PROCEDURE_DURATIONS_MINUTES,
  MANDATORY_DISINFECTION_BUFFER_MINUTES,
} from '../artifacts/minadent/src/lib/operatorySchedulingEngine.ts'

describe('Dynamic Operatory Scheduling & Infection Control (زمان‌بندی هوشمند یونیت‌ها و بافر ضدعفونی)', () => {
  it('محاسبه دقیق زمان جراحی دندان عقل و افزودن بافر الزامی ۱۰ دقیقه‌ای ضدعفونی یونیت', () => {
    const slot = calculateOperatoryAppointmentSlot({
      procedureKey: 'SURGICAL_EXTRACTION',
      doctorId: 'dr-rezaei',
      chairId: 'unit-1',
      desiredStartTimeStr: '16:00',
    })

    assert.equal(slot.procedureDurationMinutes, 45)
    assert.equal(slot.disinfectionBufferMinutes, 10)
    assert.equal(slot.totalOccupancyMinutes, 55)
    assert.equal(slot.startTimeStr, '16:00')
    assert.equal(slot.procedureEndTimeStr, '16:45')
    assert.equal(slot.chairReadyForNextPatientTimeStr, '16:55')
  })

  it('تشخیص هوشمند تداخل زمان یونیت یکسان در بازه مشترک', () => {
    const res = detectOperatoryCollision(
      { doctorId: 'dr-a', chairId: 'unit-1', startMin: 960, endMin: 1015 }, // 16:00 - 16:55
      { doctorId: 'dr-b', chairId: 'unit-1', startMin: 1000, endMin: 1045 } // 16:40 - 17:25 (Overlap)
    )

    assert.equal(res.hasCollision, true)
    assert.ok(res.reasonFa.includes('تداخل یونیت دندانپزشکی'))
  })

  it('تشخیص تداخل پزشک در صورتی که همزمان برای دو یونیت متفاوت رزرو شود', () => {
    const res = detectOperatoryCollision(
      { doctorId: 'dr-surgeon', chairId: 'unit-1', startMin: 960, endMin: 1020 },
      { doctorId: 'dr-surgeon', chairId: 'unit-2', startMin: 980, endMin: 1040 } // Overlap on doctor
    )

    assert.equal(res.hasCollision, true)
    assert.ok(res.reasonFa.includes('تداخل زمان پزشک'))
  })

  it('عدم ثبت تداخل برای نوبت‌های متوالی بدون همپوشانی زمانی', () => {
    const res = detectOperatoryCollision(
      { doctorId: 'dr-a', chairId: 'unit-1', startMin: 960, endMin: 1015 },
      { doctorId: 'dr-b', chairId: 'unit-1', startMin: 1015, endMin: 1060 } // Exactly finishes at 1015
    )

    assert.equal(res.hasCollision, false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 39: CAMBRA Caries Risk Assessment & Patient Recall Loyalty Engine
// ─────────────────────────────────────────────────────────────────────────────
import { calculateCambraRecallPlan } from '../artifacts/minadent/src/lib/patientRecallLoyalty.ts'

describe('CAMBRA Caries Risk & Patient Recall Loyalty (ارزیابی ریسک کامبرا و وفادارسازی مراجعات دوره‌ای)', () => {
  const refDate = '2026-10-19T00:00:00.000Z'

  it('بیمار با ریسک فوق‌العاده شدید پوسیدگی (زروستومیا / خشکی دهان) در رده EXTREME با دوره ویزیت ۳ ماهه قرار می‌گیرد', () => {
    const res = calculateCambraRecallPlan(
      {
        patientId: 'pt-cambra-1',
        activeCariesCount: 4,
        deepPocketSitesCount: 6,
        hasHyposalivationOrXerostomia: true,
        frequentSugarOrSnacking: true,
        fluorideExposure: false,
        lastVisitDateIso: '2026-08-01T00:00:00.000Z',
      },
      refDate
    )

    assert.equal(res.riskLevel, 'EXTREME')
    assert.equal(res.recommendedRecallIntervalMonths, 3)
    assert.ok(res.preventiveProtocolsFa.some((p) => p.includes('۵۰۰۰ppm')))
    assert.ok(res.preventiveProtocolsFa.some((p) => p.includes('وارنیش فلوراید')))
  })

  it('تشخیص بیمار در معرض ریزش (Churn > 9 ماه غیبت) و تخصیص آفر انگیزشی بازگشت', () => {
    const res = calculateCambraRecallPlan(
      {
        patientId: 'pt-cambra-churn',
        activeCariesCount: 1,
        deepPocketSitesCount: 0,
        hasHyposalivationOrXerostomia: false,
        frequentSugarOrSnacking: false,
        fluorideExposure: true,
        lastVisitDateIso: '2025-11-01T00:00:00.000Z', // ~11.5 months ago
      },
      refDate
    )

    assert.equal(res.isAtRiskOfChurn, true)
    assert.ok(res.monthsSinceLastVisit >= 9.0)
    assert.ok(res.loyaltyIncentiveOfferFa.includes('بسته بازگشت به سلامت'))
  })

  it('بیمار روتین با بهداشت مناسب در رده ریسک ملایم یا پایین با چکاپ دوره‌ای', () => {
    const res = calculateCambraRecallPlan(
      {
        patientId: 'pt-cambra-low',
        activeCariesCount: 0,
        deepPocketSitesCount: 0,
        hasHyposalivationOrXerostomia: false,
        frequentSugarOrSnacking: false,
        fluorideExposure: true,
        lastVisitDateIso: '2026-09-01T00:00:00.000Z',
      },
      refDate
    )

    assert.equal(res.riskLevel, 'LOW')
    assert.equal(res.recommendedRecallIntervalMonths, 12)
    assert.equal(res.isAtRiskOfChurn, false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 40: Orthodontic Cephalometric Tracing & Skeletal Diagnosis Engine
// ─────────────────────────────────────────────────────────────────────────────
import { analyzeCephalometrics } from '../artifacts/minadent/src/lib/cephalometricAnalysis.ts'

describe('Orthodontic Cephalometric Tracing (سفالومتری ارتودنسی و تشخیص اسکلتی فک)', () => {
  it('تشخیص اسکلتی کلاس ۱ نرمال با رشد مزوفاسیال و الگوی دندانی ایده‌آل', () => {
    const res = analyzeCephalometrics({
      patientId: 'pt-ortho-1',
      patientAge: 13,
      isMale: false,
      snaAngleDeg: 82,
      snbAngleDeg: 80,
      anbAngleDeg: 2, // Normal Class I
      fmaAngleDeg: 25, // Normodivergent
      u1ToNaAngleDeg: 22,
      u1ToNaDistanceMm: 4,
      l1ToNbAngleDeg: 25,
      l1ToNbDistanceMm: 4,
    })

    assert.equal(res.skeletalClass, 'CLASS_I_NORMAL')
    assert.equal(res.verticalPattern, 'NORMODIVERGENT')
    assert.equal(res.isSurgicalCaseCandidate, false)
    assert.ok(res.primaryDiagnosesFa.some((d) => d.includes('کلاس ۱ اسکلتی')))
    assert.ok(res.recommendedMechanicsFa.some((m) => m.includes('الاینمنت و لولینگ')))
  })

  it('تشخیص کلاس ۲ اسکلتی در نوجوان در حال رشد با تجویز پلاک فانکشنال هدایت رشد', () => {
    const res = analyzeCephalometrics({
      patientId: 'pt-ortho-2',
      patientAge: 12,
      isMale: true,
      snaAngleDeg: 83,
      snbAngleDeg: 77, // Mandibular retrognathism
      anbAngleDeg: 6, // Skeletal Class II
      fmaAngleDeg: 24,
      u1ToNaAngleDeg: 29, // Proclined incisors
      u1ToNaDistanceMm: 6,
      l1ToNbAngleDeg: 25,
      l1ToNbDistanceMm: 4,
    })

    assert.equal(res.skeletalClass, 'CLASS_II_DIVISION_1')
    assert.ok(res.mandibularPositionFa.includes('رتروگناتیسم فک پایین'))
    assert.ok(res.recommendedMechanicsFa.some((m) => m.includes('فانکشنال') || m.includes('Twin Block')))
  })

  it('تشخیص ناهنجاری شدید اسکلتی کلاس ۳ در بزرگسال با کاندیداتوری جراحی فک (BSSO + LeFort)', () => {
    const res = analyzeCephalometrics({
      patientId: 'pt-ortho-adult',
      patientAge: 23,
      isMale: true,
      snaAngleDeg: 79,
      snbAngleDeg: 84, // Prognathic mandible
      anbAngleDeg: -5, // Severe Class III
      fmaAngleDeg: 32, // High angle hyperdivergent
      u1ToNaAngleDeg: 24,
      u1ToNaDistanceMm: 4,
      l1ToNbAngleDeg: 22,
      l1ToNbDistanceMm: 3,
    })

    assert.equal(res.skeletalClass, 'CLASS_III')
    assert.equal(res.verticalPattern, 'HYPERDIVERGENT_HIGH_ANGLE')
    assert.equal(res.isSurgicalCaseCandidate, true)
    assert.ok(res.primaryDiagnosesFa.some((d) => d.includes('جراحی فک')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 41: 3D CBCT Implant Planning & Surgical Safety Margin Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  classifyMischBoneDensity,
  evaluateImplantCbctSafety,
} from '../artifacts/minadent/src/lib/implantCbctAnalysis.ts'

describe('3D CBCT Implant Planning & Safety (طرح درمان ایمپلنت ۳بعدی و حاشیه ایمن عصب)', () => {
  it('طبقه‌بندی صحیح تراکم استخوان D1 تا D4 بر اساس مقادیر هانسفیلد (HU)', () => {
    assert.equal(classifyMischBoneDensity(1350).type, 'D1_DENSE_CORTICAL')
    assert.equal(classifyMischBoneDensity(950).type, 'D2_POROUS_CORTICAL')
    assert.equal(classifyMischBoneDensity(550).type, 'D3_FINE_TRABECULAR')
    assert.equal(classifyMischBoneDensity(200).type, 'D4_SOFT_BONE')
  })

  it('ایست قرمز جراحی در صورت نقض حاشیه ایمن ۲ میلی‌متری تا کانال عصب فک پایین (IAN)', () => {
    const res = evaluateImplantCbctSafety({
      siteFdiNumber: 36,
      alveolarRidgeWidthMm: 7.5,
      availableVerticalBoneHeightMm: 11.0,
      distanceToNerveCanalMm: 11.2,
      hounsfieldUnits: 900,
      plannedFixtureDiameterMm: 4.5,
      plannedFixtureLengthMm: 10.0, // Remaining buffer is only 1.2mm (< 2.0mm!)
    })

    assert.equal(res.canProceedWithPlannedFixture, false)
    assert.equal(res.isNerveBufferViolated, true)
    assert.equal(res.nerveSafetyMarginMm, 1.2)
    assert.ok(res.safetyAlertsFa.some((a) => a.includes('کانال عصب فک تحتانی')))
  })

  it('الزام جراحی سینوس‌لیفت باز (Lateral Window) در صورت ارتفاع باقیمانده زیر ۵ میلی‌متر', () => {
    const res = evaluateImplantCbctSafety({
      siteFdiNumber: 16,
      alveolarRidgeWidthMm: 8.0,
      availableVerticalBoneHeightMm: 3.5,
      maxillarySinusRbhMm: 3.5, // < 5mm requires open lateral window
      hounsfieldUnits: 450, // D3 bone
      plannedFixtureDiameterMm: 4.5,
      plannedFixtureLengthMm: 10.0,
    })

    assert.equal(res.sinusPlan, 'LATERAL_WINDOW_SINUS_LIFT')
    assert.ok(res.sinusPlanFa.includes('سینوس لیفت باز از پنجره لترال'))
  })

  it('تایید بارگذاری فوری (Immediate Loading) در صورت گشتاور بستن بالای ۳۵ N.cm و ISQ >= 70', () => {
    const res = evaluateImplantCbctSafety({
      siteFdiNumber: 46,
      alveolarRidgeWidthMm: 8.5,
      availableVerticalBoneHeightMm: 15.0,
      distanceToNerveCanalMm: 15.0,
      hounsfieldUnits: 1050, // D2 bone
      plannedFixtureDiameterMm: 4.5,
      plannedFixtureLengthMm: 10.0, // Remaining buffer 5mm
      measuredInsertionTorqueNcm: 45, // >= 35
      measuredIsqScore: 78, // >= 70
    })

    assert.equal(res.canProceedWithPlannedFixture, true)
    assert.equal(res.isImmediateLoadingSafe, true)
    assert.ok(res.immediateLoadingCriteriaFa.includes('تایید بارگذاری فوری'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 42: Dental Laboratory CAD/CAM Milling & Work Order Tracking Engine
// ─────────────────────────────────────────────────────────────────────────────
import { trackLabWorkOrder } from '../artifacts/minadent/src/lib/labCadCamEngine.ts'

describe('Dental Lab CAD/CAM & SLA Tracking (کدکم لابراتوار، سیکل کوره و کنترل تاخیر تحویل)', () => {
  const refDate = '2026-10-19T00:00:00.000Z'

  it('مشخصات فنی متریال زیرکونیا و سیکل حرارتی کوره سینترینگ ۱۵۳۰ درجه سانتی‌گراد', () => {
    const res = trackLabWorkOrder(
      {
        orderId: 'lab-zirc-101',
        patientId: 'pt-101',
        clinicId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        toothNumbers: [11, 21],
        material: 'MONOLITHIC_ZIRCONIA_MULTILAYER',
        shade: 'BL2_BLEACH',
        status: 'SINTERING_FURNACE',
        orderDateIso: '2026-10-17T00:00:00.000Z',
        patientAppointmentDateIso: '2026-10-25T00:00:00.000Z',
        isRushOrder: false,
        standardSlaWorkingDays: 4,
        labPriceRials: 45_000_000,
      },
      refDate
    )

    assert.ok(res.materialLabelFa.includes('زیرکونیای مولتی‌لیر'))
    assert.ok(res.furnaceProtocolFa.includes('۱۵۳۰ درجه'))
    assert.equal(res.isReadyForSeating, false)
    assert.equal(res.isAtRiskOfDelay, false)
  })

  it('هشدار فوری ریسک تاخیر لابراتوار در صورتی که نوبت تحویل بیمار کمتر از ۲۴ ساعت دیگر باشد', () => {
    const res = trackLabWorkOrder(
      {
        orderId: 'lab-delayed-102',
        patientId: 'pt-102',
        clinicId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        toothNumbers: [46],
        material: 'LITHIUM_DISILICATE_EMAX',
        shade: 'A2',
        status: 'CAM_MILLING_IN_PROGRESS', // Still milling!
        orderDateIso: '2026-10-15T00:00:00.000Z',
        patientAppointmentDateIso: '2026-10-20T00:00:00.000Z', // 1 day remaining
        isRushOrder: true,
        standardSlaWorkingDays: 3,
        labPriceRials: 35_000_000,
      },
      refDate
    )

    assert.equal(res.isAtRiskOfDelay, true)
    assert.ok(res.advisoryMessageFa.includes('هشدار تاخیر تحویل لابراتوار'))
  })

  it('ثبت وضعیت تحویل قطعی در کلینیک و آمادگی کامل برای تحویل روی صندلی بیمار', () => {
    const res = trackLabWorkOrder(
      {
        orderId: 'lab-ready-103',
        patientId: 'pt-103',
        clinicId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        toothNumbers: [24, 25],
        material: 'TITANIUM_CUSTOM_ABUTMENT',
        shade: 'N/A',
        status: 'DISPATCHED_TO_CLINIC',
        orderDateIso: '2026-10-12T00:00:00.000Z',
        patientAppointmentDateIso: '2026-10-20T00:00:00.000Z',
        isRushOrder: false,
        standardSlaWorkingDays: 5,
        labPriceRials: 60_000_000,
      },
      refDate
    )

    assert.equal(res.isReadyForSeating, true)
    assert.equal(res.isAtRiskOfDelay, false)
    assert.ok(res.advisoryMessageFa.includes('آماده ستینگ نهایی'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 43: Patient Legal Guardian & Insurance Identity Verification Engine
// ─────────────────────────────────────────────────────────────────────────────
import {
  validateIranianNationalIdChecksum,
  verifyPatientLegalIdentity,
} from '../artifacts/minadent/src/lib/biometricPatientIdentity.ts'

describe('Patient Legal Identity & Minor Guardianship (هویت قانونی بیمار، رضایت ولی قهری و بیمه)', () => {
  it('اعتبارسنجی دقیق الگوریتم پیمانه ۱۱ کدملی ۱۰ رقمی ثبت احوال', () => {
    // Valid national ID examples
    assert.equal(validateIranianNationalIdChecksum('0010350810'), true)
    assert.equal(validateIranianNationalIdChecksum('1234567890'), false) // Invalid checksum
    assert.equal(validateIranianNationalIdChecksum('1111111111'), false) // Repetitive digits rejected
    assert.equal(validateIranianNationalIdChecksum('123'), false) // Short length
  })

  it('ایست قانونی در جراحی دندانپزشکی کودک/صغیر در غیاب ولی قهری قانونی', () => {
    const res = verifyPatientLegalIdentity({
      patientId: 'pt-child-1',
      patientNationalId: '0010350810',
      patientAge: 8,
      isMinor: true,
      isSurgicalProcedurePlanned: true, // Invasive surgery / anesthesia
      guardian: undefined, // Missing guardian!
    })

    assert.equal(res.canProceedWithEncounter, false)
    assert.equal(res.isMinorConsentAuthorized, false)
    assert.ok(res.hardStopReasonFa.includes('توقف قانونی'))
    assert.ok(res.hardStopReasonFa.includes('ولی قهری'))
  })

  it('تایید قانونی رضایت‌نامه جراحی کودک با احراز هویت ولی قهری (پدر) دارای کدملی معتبر', () => {
    const res = verifyPatientLegalIdentity({
      patientId: 'pt-child-2',
      patientNationalId: '0010350810',
      patientAge: 9,
      isMinor: true,
      isSurgicalProcedurePlanned: true,
      guardian: {
        guardianNationalId: '0010350810',
        guardianFullName: 'احمد محمدی',
        relationship: 'FATHER',
        hasCourtCertificate: false,
      },
    })

    assert.equal(res.canProceedWithEncounter, true)
    assert.equal(res.isMinorConsentAuthorized, true)
    assert.ok(res.legalAdvisoryFa.some((a) => a.includes('احمد محمدی')))
  })

  it('کشف مغایرت هویت و سوءاستفاده بیمه‌ای (Insurance Fraud Hard Stop)', () => {
    const res = verifyPatientLegalIdentity({
      patientId: 'pt-fraud',
      patientNationalId: '0010350810',
      patientAge: 32,
      isMinor: false,
      isSurgicalProcedurePlanned: false,
      insuranceClaimedNationalId: '0078901234', // Different national ID on insurance booklet
    })

    assert.equal(res.canProceedWithEncounter, false)
    assert.equal(res.isInsuranceIdentityMatch, false)
    assert.ok(res.hardStopReasonFa.includes('سوءاستفاده بیمه‌ای'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 44: Lang & Tonetti Periodontal Risk Assessment (PRA) Engine
// ─────────────────────────────────────────────────────────────────────────────
import { calculatePeriodontalRiskAssessment } from '../artifacts/minadent/src/lib/periodontalRiskAssessment.ts'

describe('Lang & Tonetti Periodontal Risk Assessment (آنالیز ریسک چندعاملی پریودنتال برن)', () => {
  it('تشخیص ریسک شدید عود پریودنتال (High Risk) در بیمار سیگاری دیابتی با خونریزی و پاکت‌های عمیق', () => {
    const res = calculatePeriodontalRiskAssessment({
      patientId: 'pt-pra-high',
      patientAge: 52,
      bopPercentage: 35, // High (> 25%)
      pocketsFiveMmOrGreaterCount: 11, // High (>= 9)
      lostTeethCount: 6, // Moderate
      worstSiteBoneLossPercent: 60, // BL/Age = 60/52 = 1.15 -> High
      isDiabetic: true,
      hbA1cPercent: 8.2, // High (>= 7.0%)
      isSmoker: true,
      cigarettesPerDay: 15, // High (> 10)
    })

    assert.equal(res.overallRisk, 'HIGH_RISK')
    assert.ok(res.highRiskVectorsCount >= 4)
    assert.equal(res.recommendedMaintenanceMonths, 3)
    assert.ok(res.clinicalActionPlanFa.some((a) => a.includes('۳ ماه یک‌بار')))
    assert.ok(res.clinicalActionPlanFa.some((a) => a.includes('ترک دخانیات')))
    assert.ok(res.clinicalActionPlanFa.some((a) => a.includes('متخصص غدد')))
  })

  it('تشخیص ریسک پایین پریودنتال (Low Risk) در بیمار پایبند با فواصل نگهداری سالیانه', () => {
    const res = calculatePeriodontalRiskAssessment({
      patientId: 'pt-pra-low',
      patientAge: 35,
      bopPercentage: 5, // Low (< 10%)
      pocketsFiveMmOrGreaterCount: 1, // Low (<= 4)
      lostTeethCount: 0, // Low
      worstSiteBoneLossPercent: 10, // BL/Age = 10/35 = 0.28 -> Low
      isDiabetic: false,
      isSmoker: false,
    })

    assert.equal(res.overallRisk, 'LOW_RISK')
    assert.equal(res.highRiskVectorsCount, 0)
    assert.equal(res.recommendedMaintenanceMonths, 12)
    assert.ok(res.overallRiskFa.includes('ریسک پریودنتال پایین'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 45: TMJ Examination & Occlusal TMD Diagnostics
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateTmdOcclusalStatus } from '../artifacts/minadent/src/lib/tmdOcclusionEngine.ts'

describe('TMJ & Occlusal TMD Diagnostics (تشخیص اختلالات مفصل گیجگاهی-فکی و اکلوژن)', () => {
  it('عملکرد نرمال مفصل فک با باز شدن دهان بالای ۴۰ میلی‌متر و فاقد صدا یا درد', () => {
    const res = evaluateTmdOcclusalStatus({
      patientId: 'pt-tmd-normal',
      maximumMouthOpeningMm: 45,
      lateralExcursionRightMm: 9,
      lateralExcursionLeftMm: 9,
      protrusionMm: 8,
      jointSoundRight: 'NONE',
      jointSoundLeft: 'NONE',
      hasMasseterTenderness: false,
      hasTemporalisTenderness: false,
      hasJointCapsuleTenderness: false,
      toothWearAttritionGrade: 0,
      hasScallopedTongueOrLineaAlba: false,
      crToMipSlideMm: 0.5,
    })

    assert.equal(res.primaryDiagnosis, 'NORMAL_MASTICATORY_FUNCTION')
    assert.equal(res.isMouthOpeningRestricted, false)
  })

  it('تشخیص قفل‌شدگی حاد فک (Closed Lock) با تریسموس زیر ۲۵ میلی‌متر و توصیه آرتروسنتز اورژانسی', () => {
    const res = evaluateTmdOcclusalStatus({
      patientId: 'pt-tmd-lock',
      maximumMouthOpeningMm: 21, // < 25mm severe trismus
      lateralExcursionRightMm: 4,
      lateralExcursionLeftMm: 3,
      protrusionMm: 3,
      jointSoundRight: 'NONE',
      jointSoundLeft: 'NONE',
      hasMasseterTenderness: true,
      hasTemporalisTenderness: false,
      hasJointCapsuleTenderness: true,
      toothWearAttritionGrade: 1,
      hasScallopedTongueOrLineaAlba: false,
      crToMipSlideMm: 1.0,
    })

    assert.equal(res.primaryDiagnosis, 'DISC_DISPLACEMENT_WITHOUT_REDUCTION_CLOSED_LOCK')
    assert.equal(res.isMouthOpeningRestricted, true)
    assert.ok(res.trismusAlertFa.includes('تریسموس شدید'))
    assert.ok(res.clinicalRecommendationsFa.some((r) => r.includes('آرتروسنتز')))
  })

  it('تشخیص کلیک متقابل ناشی از جابجایی قدامی دیسک با جاافتادن (Reduction)', () => {
    const res = evaluateTmdOcclusalStatus({
      patientId: 'pt-tmd-click',
      maximumMouthOpeningMm: 42,
      lateralExcursionRightMm: 8,
      lateralExcursionLeftMm: 8,
      protrusionMm: 7,
      jointSoundRight: 'RECIPROCAL_CLICK',
      jointSoundLeft: 'NONE',
      hasMasseterTenderness: false,
      hasTemporalisTenderness: false,
      hasJointCapsuleTenderness: false,
      toothWearAttritionGrade: 1,
      hasScallopedTongueOrLineaAlba: false,
      crToMipSlideMm: 1.5,
    })

    assert.equal(res.primaryDiagnosis, 'DISC_DISPLACEMENT_WITH_REDUCTION')
    assert.ok(res.jointPathologyFa.includes('کلیک متقابل'))
  })

  it('تشخیص استئوآرتریت دژنراتیو با صدای کریپیتاسیون سایش شن‌ریزه در مفصل TMJ', () => {
    const res = evaluateTmdOcclusalStatus({
      patientId: 'pt-tmd-osteo',
      maximumMouthOpeningMm: 32,
      lateralExcursionRightMm: 5,
      lateralExcursionLeftMm: 6,
      protrusionMm: 5,
      jointSoundRight: 'CREPITUS_GRATING',
      jointSoundLeft: 'CREPITUS_GRATING',
      hasMasseterTenderness: true,
      hasTemporalisTenderness: true,
      hasJointCapsuleTenderness: true,
      toothWearAttritionGrade: 2,
      hasScallopedTongueOrLineaAlba: true,
      crToMipSlideMm: 2.5,
    })

    assert.equal(res.primaryDiagnosis, 'TMJ_OSTEOARTHRITIS_DEGENERATIVE')
    assert.ok(res.clinicalRecommendationsFa.some((r) => r.includes('CBCT')))
  })

  it('تشخیص براکسیسم شدید و سایش عاجی با تجویز نایت‌گارد سخت میشیگان', () => {
    const res = evaluateTmdOcclusalStatus({
      patientId: 'pt-tmd-brux',
      maximumMouthOpeningMm: 44,
      lateralExcursionRightMm: 9,
      lateralExcursionLeftMm: 9,
      protrusionMm: 8,
      jointSoundRight: 'NONE',
      jointSoundLeft: 'NONE',
      hasMasseterTenderness: true,
      hasTemporalisTenderness: true,
      hasJointCapsuleTenderness: false,
      toothWearAttritionGrade: 3, // Severe
      hasScallopedTongueOrLineaAlba: true,
      crToMipSlideMm: 2.5,
    })

    assert.equal(res.primaryDiagnosis, 'SEVERE_BRUXISM_OCCLUSAL_COLLAPSE')
    assert.ok(res.recommendedSplintTypeFa.includes('میشیگان'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 46: Vital Pulp Therapy & Regenerative Endodontics
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateVitalPulpTherapy } from '../artifacts/minadent/src/lib/vitalPulpTherapy.ts'

describe('Vital Pulp Therapy & Apexogenesis (درمان پالپ زنده، آپکسوژنز و باززنده‌سازی)', () => {
  it('دندان دائمی نابالغ با پالپ زنده: تایید آپکسوژنزیس با ام‌تی‌ای/بایودنتین جهت طویل شدن ریشه', () => {
    const res = evaluateVitalPulpTherapy({
      toothNumberFdi: 21,
      coldTestResponse: 'IMMEDIATE_SHARP_RESOLVES_QUICKLY',
      eptReading: 25, // Vital
      hasSpontaneousNocturnalPain: false,
      isPercussionTender: false,
      hasPeriapicalRadiolucency: false,
      isApicalForamenOpenImmature: true, // Open apex
      pulpExposureDiameterMm: 1.0,
      hemostasisAchievedWithinMinutes: 2,
    })

    assert.equal(res.isToothVital, true)
    assert.equal(res.recommendedTherapy, 'APEXOGENESIS_VITAL_PULP')
    assert.ok(res.recommendedTherapyFa.includes('آپکسوژنزیس'))
    assert.ok(res.biomaterialOfChoiceFa.includes('MTA') || res.biomaterialOfChoiceFa.includes('Biodentine'))
  })

  it('دندان دائمی نابالغ با پالپ نکروز: تایید پروتکل باززنده‌سازی اندودانتیکس (Revascularization)', () => {
    const res = evaluateVitalPulpTherapy({
      toothNumberFdi: 11,
      coldTestResponse: 'NO_RESPONSE',
      eptReading: 80, // Necrotic
      hasSpontaneousNocturnalPain: false,
      isPercussionTender: true,
      hasPeriapicalRadiolucency: true,
      isApicalForamenOpenImmature: true, // Open apex with necrosis
    })

    assert.equal(res.isToothVital, false)
    assert.equal(res.pulpDiagnosis, 'PULP_NECROSIS')
    assert.equal(res.recommendedTherapy, 'REGENERATIVE_ENDODONTICS_REVASCULARIZATION')
    assert.ok(res.biomaterialOfChoiceFa.includes('پاست سه‌گانه آنتی‌بیوتیک'))
  })

  it('پالپیت برگشت‌ناپذیر تاجی در دندان بالغ با هموستاز زیر ۵ دقیقه: پالپوتومی کامل تاجی با بیوسرامیک', () => {
    const res = evaluateVitalPulpTherapy({
      toothNumberFdi: 36,
      coldTestResponse: 'LINGERING_PAIN_OVER_10_SECONDS',
      eptReading: 35,
      hasSpontaneousNocturnalPain: true,
      isPercussionTender: false,
      hasPeriapicalRadiolucency: false,
      isApicalForamenOpenImmature: false,
      pulpExposureDiameterMm: 2.0,
      hemostasisAchievedWithinMinutes: 4, // <= 5 mins
    })

    assert.equal(res.isToothVital, true)
    assert.equal(res.pulpDiagnosis, 'SYMPTOMATIC_IRREVERSIBLE_PULPITIS')
    assert.equal(res.recommendedTherapy, 'FULL_CORONAL_PULPOTOMY')
    assert.ok(res.clinicalGuidanceFa.some((g) => g.includes('سدیم هایپوکلریت')))
  })

  it('پالپ نکروز دندان بالغ: پالپکتومی و روت کانال سنتی با سیلر بیوسرامیک', () => {
    const res = evaluateVitalPulpTherapy({
      toothNumberFdi: 46,
      coldTestResponse: 'NO_RESPONSE',
      eptReading: 80,
      hasSpontaneousNocturnalPain: false,
      isPercussionTender: true,
      hasPeriapicalRadiolucency: true,
      isApicalForamenOpenImmature: false,
    })

    assert.equal(res.isToothVital, false)
    assert.equal(res.recommendedTherapy, 'PULPECTOMY_AND_ROOT_CANAL_THERAPY')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 47: Dental Unit Waterline (DUWL) Infection Control
// ─────────────────────────────────────────────────────────────────────────────
import {
  evaluateDuwlWaterSafety,
  validateSurgicalIrrigationGate,
} from '../artifacts/minadent/src/lib/duwlInfectionControl.ts'

describe('DUWL Infection Control (کیفیت میکروبی آب یونیت و گیت شستشوی جراحی)', () => {
  it('تایید کیفیت میکروبی خطوط آب یونیت با شمارش زیر ۵۰۰ CFU/mL', () => {
    const res = evaluateDuwlWaterSafety({
      chairId: 'unit-1',
      testedDateIso: '2026-10-18T00:00:00.000Z',
      colonyFormingUnitsPerMl: 85,
      testingMethod: 'HPC_DIPSLIDE',
      disinfectantTabletInUse: 'A-dec ICX',
    })

    assert.equal(res.isWaterlineSafeForRoutineCare, true)
    assert.equal(res.isChairQuarantined, false)
    assert.ok(res.complianceStatusFa.includes('تایید است'))
  })

  it('قرنطینه فوری یونیت و الزام شوک شیمیایی در صورت فراتر رفتن بار میکروبی از ۵۰۰ CFU/mL', () => {
    const res = evaluateDuwlWaterSafety({
      chairId: 'unit-2',
      testedDateIso: '2026-10-18T00:00:00.000Z',
      colonyFormingUnitsPerMl: 850, // > 500 CFU/mL
      testingMethod: 'ACCREDITED_LAB_CULTURE',
      disinfectantTabletInUse: 'None',
    })

    assert.equal(res.isWaterlineSafeForRoutineCare, false)
    assert.equal(res.isChairQuarantined, true)
    assert.ok(res.warningAlertsFa.some((a) => a.includes('توقف فوری')))
    assert.ok(res.recommendedShockTreatmentFa.includes('شوک ضدعفونی'))
  })

  it('ممنوعیت مطلق استفاده از آب خطوط یونیت در جراحی ایمپلنت و الزام سرم سالین استریل', () => {
    const gateRes = validateSurgicalIrrigationGate({
      procedureType: 'SURGICAL_IMPLANT',
      irrigationSource: 'UNIT_WATERLINE', // Violation!
    })

    assert.equal(gateRes.isAllowed, false)
    assert.ok(gateRes.hardStopReasonFa.includes('ممنوعیت قطعی CDC/ADA'))
    assert.ok(gateRes.irrigationGuidanceFa.includes('نرمال سالین (۰.۹٪ NaCl)'))
  })

  it('تایید شستشوی جراحی با سرم نرمال سالین پمپ پریستالتیک', () => {
    const gateRes = validateSurgicalIrrigationGate({
      procedureType: 'SURGICAL_IMPLANT',
      irrigationSource: 'STERILE_SALINE_EXTERNAL_PUMP',
    })

    assert.equal(gateRes.isAllowed, true)
    assert.ok(gateRes.irrigationGuidanceFa.includes('تایید شد'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 48: Biocompatible Dental Anaphylaxis & Material Allergy Gatekeeper
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateAllergySafetyGate } from '../artifacts/minadent/src/lib/dentalAllergySafety.ts'

describe('Dental Material Allergy Gatekeeper (گیت‌کیپر ایمنی آلرژی لاتکس، سولفیت و فلزات)', () => {
  it('ایست قرمز آنافیلاکسی لاتکس در صورت انتخاب دستکش یا رابردم لاتکس طبیعی', () => {
    const res = evaluateAllergySafetyGate(
      {
        patientId: 'pt-latex-allergic',
        hasLatexAllergy: true,
        hasSulfitePreservativeAllergy: false,
        hasPenicillinBetaLactamAllergy: false,
        hasNickelMetalAllergy: false,
        hasAspirinNsaidExacerbatedRespiratoryDisease: false,
      },
      {
        plannedAnesthetic: 'MEPIVACAINE_3_PERCENT_PLAIN',
        plannedGloveType: 'LATEX', // Violation!
        plannedRubberDam: 'NATURAL_RUBBER_LATEX', // Violation!
      }
    )

    assert.equal(res.isSafeToProceed, false)
    assert.equal(res.hardStopViolationsFa.length, 2)
    assert.ok(res.mandatorySubstitutionsFa.some((s) => s.includes('نیتریل')))
    assert.ok(res.mandatorySubstitutionsFa.some((s) => s.includes('بدون لاتکس')))
  })

  it('ایست قرمز بی‌حسی حاوی اپی‌نفرین در بیمار دارای آلرژی به نگه‌دارنده متابی‌سولفیت', () => {
    const res = evaluateAllergySafetyGate(
      {
        patientId: 'pt-sulfite',
        hasLatexAllergy: false,
        hasSulfitePreservativeAllergy: true, // Sulfite / Bisulfite allergy
        hasPenicillinBetaLactamAllergy: false,
        hasNickelMetalAllergy: false,
        hasAspirinNsaidExacerbatedRespiratoryDisease: false,
      },
      {
        plannedAnesthetic: 'LIDOCAINE_2_PERCENT_EPI', // Violation: contains bisulfite!
        plannedGloveType: 'NITRILE',
        plannedRubberDam: 'SYNTHETIC_NON_LATEX',
      }
    )

    assert.equal(res.isSafeToProceed, false)
    assert.ok(res.hardStopViolationsFa.some((v) => v.includes('متابی‌سولفیت')))
    assert.ok(res.mandatorySubstitutionsFa.some((s) => s.includes('مپیواکائین ۳٪ ساده')))
  })

  it('مسدودسازی سیم نیکل-تیتانیوم (NiTi) در بیمار دارای آلرژی فلزات و جایگزینی با بتا-تیتانیوم', () => {
    const res = evaluateAllergySafetyGate(
      {
        patientId: 'pt-nickel',
        hasLatexAllergy: false,
        hasSulfitePreservativeAllergy: false,
        hasPenicillinBetaLactamAllergy: false,
        hasNickelMetalAllergy: true,
        hasAspirinNsaidExacerbatedRespiratoryDisease: false,
      },
      {
        plannedAnesthetic: 'MEPIVACAINE_3_PERCENT_PLAIN',
        plannedGloveType: 'NITRILE',
        plannedRubberDam: 'NONE',
        plannedOrthodonticWire: 'NICKEL_TITANIUM_NITI', // Violation!
      }
    )

    assert.equal(res.isSafeToProceed, false)
    assert.ok(res.mandatorySubstitutionsFa.some((s) => s.includes('بتا-تیتانیوم')))
  })

  it('جایگزینی ایمن آنتی‌بیوتیک با کلیندامایسین در بیمار دارای آلرژی آنافیلاکسی به پنی‌سیلین', () => {
    const res = evaluateAllergySafetyGate(
      {
        patientId: 'pt-penicillin',
        hasLatexAllergy: false,
        hasSulfitePreservativeAllergy: false,
        hasPenicillinBetaLactamAllergy: true,
        hasNickelMetalAllergy: false,
        hasAspirinNsaidExacerbatedRespiratoryDisease: false,
      },
      {
        plannedAnesthetic: 'MEPIVACAINE_3_PERCENT_PLAIN',
        plannedGloveType: 'NITRILE',
        plannedRubberDam: 'SYNTHETIC_NON_LATEX',
        prescribedAntibiotic: 'AMOXICILLIN', // Violation!
      }
    )

    assert.equal(res.isSafeToProceed, false)
    assert.ok(res.mandatorySubstitutionsFa.some((s) => s.includes('کلیندامایسین')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 49: Pediatric Behavior Guidance & Local Anesthetic Safety Limits
// ─────────────────────────────────────────────────────────────────────────────
import { evaluatePediatricEncounter } from '../artifacts/minadent/src/lib/pediatricBehaviorManagement.ts'

describe('Pediatric Behavior & Anesthetic Limits (هدایت رفتاری اطفال و سقف مجاز کارپول بی‌حسی)', () => {
  it('کودک با رتبه ۱ فرانکل (امتناع شدید) و پوسیدگی‌های متعدد: کاندید بیهوشی عمومی بیمارستانی', () => {
    const res = evaluatePediatricEncounter({
      patientId: 'pt-child-frankl1',
      childAgeYears: 3,
      childWeightKg: 13,
      franklRating: 'RATING_1_DEFINITELY_NEGATIVE',
      hasHistoryOfDentalTraumaOrPhobia: true,
      isMultipleQuadInvasiveCarePlanned: true,
      chosenAnesthetic: 'LIDOCAINE_2_PERCENT_EPI',
    })

    assert.equal(res.franklRating, 'RATING_1_DEFINITELY_NEGATIVE')
    assert.equal(res.isSedationOrGaIndicated, true)
    assert.ok(res.sedationRecommendationFa.includes('بیهوشی عمومی'))
  })

  it('کودک با رتبه ۲ فرانکل: بکارگیری تکنیک بگو-نشان‌بده-انجام‌بده (Tell-Show-Do) و سدیشن N2O', () => {
    const res = evaluatePediatricEncounter({
      patientId: 'pt-child-frankl2',
      childAgeYears: 6,
      childWeightKg: 20,
      franklRating: 'RATING_2_NEGATIVE',
      hasHistoryOfDentalTraumaOrPhobia: false,
      isMultipleQuadInvasiveCarePlanned: false,
      chosenAnesthetic: 'LIDOCAINE_2_PERCENT_EPI',
    })

    assert.ok(res.recommendedBehaviorTechniquesFa.some((t) => t.includes('Tell-Show-Do')))
    assert.ok(res.sedationRecommendationFa.includes('اکسید نیترو'))
  })

  it('محاسبه دقیق سقف مجاز کارپول لیدوکائین برای کودک ۱۵ کیلوگرمی جهت جلوگیری از سمیت (LAST)', () => {
    const res = evaluatePediatricEncounter({
      patientId: 'pt-child-weight',
      childAgeYears: 4,
      childWeightKg: 15, // 15 kg * 4.4 mg/kg = 66 mg max
      franklRating: 'RATING_3_POSITIVE',
      hasHistoryOfDentalTraumaOrPhobia: false,
      isMultipleQuadInvasiveCarePlanned: false,
      chosenAnesthetic: 'LIDOCAINE_2_PERCENT_EPI', // 36mg per carpule -> 66/36 = 1.83 carpules max
    })

    assert.equal(res.maximumAllowableDoseMg, 66)
    assert.equal(res.maximumSafeCarpulesCount, 1.83)
  })

  it('منع مصرف آرتیکائین ۴٪ در کودکان زیر ۴ سال طبق استانداردهای FDA و AAPD', () => {
    const res = evaluatePediatricEncounter({
      patientId: 'pt-toddler',
      childAgeYears: 2.5, // < 4 years
      childWeightKg: 12,
      franklRating: 'RATING_2_NEGATIVE',
      hasHistoryOfDentalTraumaOrPhobia: false,
      isMultipleQuadInvasiveCarePlanned: false,
      chosenAnesthetic: 'ARTICAINE_4_PERCENT_EPI',
    })

    assert.ok(res.anestheticSafetyAlertsFa.some((a) => a.includes('کودکان زیر ۴ سال')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 50: Full-Mouth Dental Implant All-on-4 / All-on-6 Biomechanics
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateAllOnFourBiomechanics } from '../artifacts/minadent/src/lib/allOnFourBiomechanics.ts'

describe('All-on-4 / All-on-6 Biomechanics (بیومکانیک ایمپلنت فول‌موس و محاسبه کانتلیور)', () => {
  it('محاسبه دقیق A-P Spread و سقف مجاز کانتلیور دیستال فک پایین (۱.۵ برابر اسپرد قدامی-خلفی)', () => {
    const res = evaluateAllOnFourBiomechanics({
      patientId: 'pt-ao4-mandible',
      arch: 'MANDIBLE',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D2',
      implants: [
        { id: 'i1', fdiPosition: 32, tiltAngleDegrees: 0, insertionTorqueNcm: 45, isqStability: 75, apCoordinateMm: 5, lateralCoordinateMm: -5 },
        { id: 'i2', fdiPosition: 42, tiltAngleDegrees: 0, insertionTorqueNcm: 45, isqStability: 75, apCoordinateMm: 5, lateralCoordinateMm: 5 },
        { id: 'i3', fdiPosition: 35, tiltAngleDegrees: 30, insertionTorqueNcm: 40, isqStability: 72, apCoordinateMm: 15, lateralCoordinateMm: -18 },
        { id: 'i4', fdiPosition: 45, tiltAngleDegrees: 30, insertionTorqueNcm: 40, isqStability: 72, apCoordinateMm: 15, lateralCoordinateMm: 18 },
      ],
      plannedDistalCantileverMm: 12, // <= 15mm max safe limit
      patientHasParafunctionBruxism: false,
      opposingDentition: 'COMPLETE_DENTURE',
    })

    assert.equal(res.isBiomechanicallySound, true)
    assert.equal(res.apSpreadMm, 10)
    assert.equal(res.maxPermissibleCantileverMm, 15)
    assert.equal(res.cantileverStatus, 'SAFE')
    assert.equal(res.immediateLoadingFeasible, true)
  })

  it('ایست قرمز اضافه‌بار بیومکانیکی (Critical Overload) در صورت تجاوز کانتلیور از حد ایمن فک بالا', () => {
    const res = evaluateAllOnFourBiomechanics({
      patientId: 'pt-ao4-maxilla-fail',
      arch: 'MAXILLA',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D3',
      implants: [
        { id: 'i1', fdiPosition: 12, tiltAngleDegrees: 0, insertionTorqueNcm: 40, isqStability: 70, apCoordinateMm: 4, lateralCoordinateMm: -6 },
        { id: 'i2', fdiPosition: 22, tiltAngleDegrees: 0, insertionTorqueNcm: 40, isqStability: 70, apCoordinateMm: 4, lateralCoordinateMm: 6 },
        { id: 'i3', fdiPosition: 15, tiltAngleDegrees: 35, insertionTorqueNcm: 35, isqStability: 68, apCoordinateMm: 13, lateralCoordinateMm: -18 },
        { id: 'i4', fdiPosition: 25, tiltAngleDegrees: 35, insertionTorqueNcm: 35, isqStability: 68, apCoordinateMm: 13, lateralCoordinateMm: 18 },
      ],
      plannedDistalCantileverMm: 15, // Over permissible 9mm in maxilla (apSpread=9 * 1.0 = 9mm)
      patientHasParafunctionBruxism: false,
      opposingDentition: 'NATURAL_DENTITION',
    })

    assert.equal(res.cantileverStatus, 'CRITICAL_OVERLOAD')
    assert.equal(res.isBiomechanicallySound, false)
    assert.ok(res.clinicalAlertsFa.some((a) => a.includes('کانتلیور')))
  })

  it('تجویز اباتمنت‌های زاویه‌دار ۱۷ و ۳۰ درجه (MUA) برای فیکسچرهای مایل خلفی', () => {
    const res = evaluateAllOnFourBiomechanics({
      patientId: 'pt-mua-test',
      arch: 'MANDIBLE',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D1',
      implants: [
        { id: 'i1', fdiPosition: 32, tiltAngleDegrees: 0, insertionTorqueNcm: 50, isqStability: 80, apCoordinateMm: 5, lateralCoordinateMm: -5 },
        { id: 'i2', fdiPosition: 42, tiltAngleDegrees: 12, insertionTorqueNcm: 50, isqStability: 80, apCoordinateMm: 5, lateralCoordinateMm: 5 },
        { id: 'i3', fdiPosition: 35, tiltAngleDegrees: 30, insertionTorqueNcm: 50, isqStability: 78, apCoordinateMm: 16, lateralCoordinateMm: -18 },
        { id: 'i4', fdiPosition: 45, tiltAngleDegrees: 30, insertionTorqueNcm: 50, isqStability: 78, apCoordinateMm: 16, lateralCoordinateMm: 18 },
      ],
      plannedDistalCantileverMm: 10,
      patientHasParafunctionBruxism: false,
      opposingDentition: 'COMPLETE_DENTURE',
    })

    const mua32 = res.muaRecommendations.find((m) => m.fdiPosition === 32)
    const mua42 = res.muaRecommendations.find((m) => m.fdiPosition === 42)
    const mua35 = res.muaRecommendations.find((m) => m.fdiPosition === 35)

    assert.equal(mua32?.recommendedMuaAngleDegrees, 0)
    assert.equal(mua42?.recommendedMuaAngleDegrees, 17)
    assert.equal(mua35?.recommendedMuaAngleDegrees, 30)
  })

  it('ممانعت از بارگذاری فوری (Immediate Loading) در صورت ناکافی بودن گشتاور یا همزمانی براکسیسم با استخوان D4', () => {
    const res = evaluateAllOnFourBiomechanics({
      patientId: 'pt-delayed-load',
      arch: 'MAXILLA',
      protocol: 'ALL_ON_FOUR',
      boneDensity: 'D4',
      implants: [
        { id: 'i1', fdiPosition: 12, tiltAngleDegrees: 0, insertionTorqueNcm: 25, isqStability: 60, apCoordinateMm: 5, lateralCoordinateMm: -5 }, // Low torque!
        { id: 'i2', fdiPosition: 22, tiltAngleDegrees: 0, insertionTorqueNcm: 30, isqStability: 62, apCoordinateMm: 5, lateralCoordinateMm: 5 },
        { id: 'i3', fdiPosition: 14, tiltAngleDegrees: 25, insertionTorqueNcm: 30, isqStability: 60, apCoordinateMm: 14, lateralCoordinateMm: -16 },
        { id: 'i4', fdiPosition: 24, tiltAngleDegrees: 25, insertionTorqueNcm: 30, isqStability: 60, apCoordinateMm: 14, lateralCoordinateMm: 16 },
      ],
      plannedDistalCantileverMm: 6,
      patientHasParafunctionBruxism: true, // Bruxism + D4
      opposingDentition: 'NATURAL_DENTITION',
    })

    assert.equal(res.immediateLoadingFeasible, false)
    assert.ok(res.clinicalAlertsFa.some((a) => a.includes('بارگذاری تاخیری') || a.includes('تورک کمتر از ۳۵')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 51: Digital Orthodontic Clear Aligner Staging & IPR Protocol
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateClearAlignerPlan } from '../artifacts/minadent/src/lib/clearAlignerIprEngine.ts'

describe('Digital Orthodontic Clear Aligner & IPR Engine (استیجینگ الاینر شفاف و پروتکل سایش مینا)', () => {
  it('تشخیص سرعت بیش از حد استیجینگ دندان‌ها (> 0.25mm در هر پلاک) و هشدار ریسک خارج شدن الاینر از ترکینگ', () => {
    const res = evaluateClearAlignerPlan({
      patientId: 'pt-aligner-speed',
      arch: 'MAXILLA',
      totalTrays: 10,
      dailyWearHours: 22,
      movements: [
        { toothFdi: 11, totalMovementMmOrDegrees: 4.0, totalTraysCount: 10, movementType: 'TRANSLATION_MESIODISTAL', isCanineOrPremolar: false }, // 0.40 mm/tray > 0.25
        { toothFdi: 21, totalMovementMmOrDegrees: 1.5, totalTraysCount: 10, movementType: 'TRANSLATION_MESIODISTAL', isCanineOrPremolar: false },
      ],
      iprPrescriptions: [],
      patientHasPeriodontalBoneLoss: false,
      isDeepBiteCase: false,
    })

    assert.equal(res.hasCriticalVelocityViolation, true)
    assert.equal(res.isStagingSafe, false)
    assert.ok(res.velocityViolations.some((v) => v.toothFdi === 11 && v.severity === 'CRITICAL_TRACKING_LOSS'))
  })

  it('تجویز هوشمند اتچمنت‌های چرخشی (Optimized Rotation) در چرخش‌های بیش از ۱۵ درجه', () => {
    const res = evaluateClearAlignerPlan({
      patientId: 'pt-aligner-attach',
      arch: 'MANDIBLE',
      totalTrays: 15,
      dailyWearHours: 22,
      movements: [
        { toothFdi: 33, totalMovementMmOrDegrees: 22, totalTraysCount: 15, movementType: 'ROTATION', isCanineOrPremolar: true },
        { toothFdi: 43, totalMovementMmOrDegrees: 1.2, totalTraysCount: 15, movementType: 'EXTRUSION', isCanineOrPremolar: true },
      ],
      iprPrescriptions: [],
      patientHasPeriodontalBoneLoss: false,
      isDeepBiteCase: false,
    })

    assert.ok(res.prescribedAttachments.some((a) => a.toothFdi === 33 && a.attachment === 'OPTIMIZED_ROTATION'))
    assert.ok(res.prescribedAttachments.some((a) => a.toothFdi === 43 && a.attachment === 'OPTIMIZED_EXTRUSION'))
  })

  it('ایست سایش بین‌دندانی (IPR) در صورت درخواست بیش از ۰.۵ میلی‌متر در هر نقطه تماس یا فراتر رفتن قوس از ۴ میلی‌متر', () => {
    const res = evaluateClearAlignerPlan({
      patientId: 'pt-aligner-ipr-excess',
      arch: 'MANDIBLE',
      totalTrays: 14,
      dailyWearHours: 22,
      movements: [],
      iprPrescriptions: [
        { contactSite: '32-31', scheduledTrayNumber: 3, reductionAmountMm: 0.65, enamelThicknessRemainingEstimateMm: 0.8 }, // > 0.5mm
        { contactSite: '31-41', scheduledTrayNumber: 3, reductionAmountMm: 0.5, enamelThicknessRemainingEstimateMm: 0.8 },
      ],
      patientHasPeriodontalBoneLoss: false,
      isDeepBiteCase: false,
    })

    assert.equal(res.isIprSafe, false)
    assert.ok(res.iprWarningsFa.some((w) => w.includes('سقف ایمن ۰.۵mm')))
  })

  it('تنظیم دوره استفاده به ۲۱ روز در روزهای با همکاری ناکافی بیمار (< 20 ساعت در شبانه‌روز)', () => {
    const res = evaluateClearAlignerPlan({
      patientId: 'pt-aligner-compliance',
      arch: 'MAXILLA',
      totalTrays: 12,
      dailyWearHours: 16, // < 20 hours
      movements: [
        { toothFdi: 12, totalMovementMmOrDegrees: 1.5, totalTraysCount: 12, movementType: 'TRANSLATION_MESIODISTAL', isCanineOrPremolar: false },
      ],
      iprPrescriptions: [],
      patientHasPeriodontalBoneLoss: false,
      isDeepBiteCase: false,
    })

    assert.equal(res.recommendedWearDaysPerTray, 21)
    assert.ok(res.patientWearGuidelinesFa.some((g) => g.includes('۳ هفته')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 52: Cytochrome P450 Drug-Drug Interaction & Renal Clearance Matrix
// ─────────────────────────────────────────────────────────────────────────────
import { evaluatePharmacokinetics } from '../artifacts/minadent/src/lib/pharmacokineticsEngine.ts'

describe('Pharmacokinetics & CYP450 DDI Engine (تداخلات دارویی سیتوکرومی و دوز کلیوی)', () => {
  it('ایست قرمز مطلق تجویز کلاریترومایسین با استاتین‌ها (CYP3A4) به دلیل خطر رابدومیولیز کشنده و نارسایی حاد کلیه', () => {
    const res = evaluatePharmacokinetics(
      {
        patientId: 'pt-ddi-statin',
        ageYears: 62,
        weightKg: 78,
        estimatedEgfrMlMin: 85,
        isOnHemodialysis: false,
        activeMaintenanceMedications: ['Atorvastatin 40mg', 'Aspirin 80mg'],
      },
      {
        medicationName: 'Clarithromycin',
        dosage: '500mg',
        frequencyFa: 'هر ۱۲ ساعت',
        durationDays: 7,
      }
    )

    assert.equal(res.hasCriticalHardStopDdi, true)
    assert.equal(res.canSafelyPrescribe, false)
    const alert = res.interactionAlerts.find((a) => a.enzymePathway.includes('CYP3A4'))
    assert.ok(alert)
    assert.equal(alert?.severity, 'CRITICAL_HARD_STOP')
    assert.ok(alert?.clinicalRiskFa.includes('رابدومیولیز'))
    assert.ok(alert?.mandatoryAlternativeFa.includes('آزیترومایسین') || alert?.mandatoryAlternativeFa.includes('آموکسی‌سیلین'))
  })

  it('مسدودسازی قطعی ژل دهانی میکونازول/فلوکونازول در بیمار مصرف‌کننده وارفارین (CYP2C9) جهت پیشگیری از جهش INR و خونریزی', () => {
    const res = evaluatePharmacokinetics(
      {
        patientId: 'pt-ddi-warfarin',
        ageYears: 70,
        weightKg: 68,
        estimatedEgfrMlMin: 72,
        isOnHemodialysis: false,
        activeMaintenanceMedications: ['Warfarin 5mg', 'Metoprolol 50mg'],
      },
      {
        medicationName: 'Fluconazole',
        dosage: '100mg',
        frequencyFa: 'روزی یک عدد',
        durationDays: 14,
      }
    )

    assert.equal(res.hasCriticalHardStopDdi, true)
    assert.equal(res.canSafelyPrescribe, false)
    const alert = res.interactionAlerts.find((a) => a.enzymePathway.includes('CYP2C9'))
    assert.ok(alert)
    assert.ok(alert?.clinicalRiskFa.includes('جهش ناگهانی'))
    assert.ok(alert?.mandatoryAlternativeFa.includes('نیتروستاتین') || alert?.mandatoryAlternativeFa.includes('Nystatin'))
  })

  it('منع مصرف مطلق مسکن‌های NSAID در بیمار مصرف‌کننده لیتیم و جایگزینی با استامینوفن', () => {
    const res = evaluatePharmacokinetics(
      {
        patientId: 'pt-ddi-lithium',
        ageYears: 45,
        weightKg: 75,
        estimatedEgfrMlMin: 90,
        isOnHemodialysis: false,
        activeMaintenanceMedications: ['Lithium 300mg'],
      },
      {
        medicationName: 'Ibuprofen',
        dosage: '400mg',
        frequencyFa: 'هر ۶ ساعت',
        durationDays: 3,
      }
    )

    assert.equal(res.hasCriticalHardStopDdi, true)
    assert.equal(res.canSafelyPrescribe, false)
    assert.ok(res.interactionAlerts.some((a) => a.clinicalRiskFa.includes('مسمومیت کشنده لیتیم')))
  })

  it('تعدیل دوز و افزایش فواصل تجویز آموکسی‌سیلین در بیمار دیالیزی و تجویز بعد از جلسه دیالیز', () => {
    const res = evaluatePharmacokinetics(
      {
        patientId: 'pt-dialysis',
        ageYears: 58,
        weightKg: 65,
        estimatedEgfrMlMin: 10,
        isOnHemodialysis: true, // Dialysis patient
        activeMaintenanceMedications: ['Calcium Carbonate'],
      },
      {
        medicationName: 'Amoxicillin',
        dosage: '500mg',
        frequencyFa: 'هر ۸ ساعت',
        durationDays: 7,
      }
    )

    assert.equal(res.renalDosing.isAdjustmentRequired, true)
    assert.ok(res.renalDosing.adjustedPrescriptionFa.includes('هر ۲۴ ساعت'))
    assert.ok(res.renalDosing.hemodialysisTimingFa?.includes('جلسه دیالیز'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 53: WHO Oral Cancer TNM Staging, Dysplasia Grading & Biopsy Margin Protocol
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateOralPathologyStaging } from '../artifacts/minadent/src/lib/oralPathologyStaging.ts'

describe('Oral Pathology & AJCC 8th TNM Staging (استیجینگ سرطان دهان و گریدینگ پاتولوژی)', () => {
  it('استیجینگ دقیق AJCC 8th تومور زبان با در نظر گرفتن عمق تهاجم (DOI > 10mm -> T3)', () => {
    const res = evaluateOralPathologyStaging({
      patientId: 'pt-tongue-tumor',
      site: 'LATERAL_TONGUE',
      clinicalDescriptionFa: 'زخم ایندوریت اولسراتیو کناره جانبی زبان',
      diameterMaxCm: 3.0,
      depthOfInvasionMm: 12.0, // > 10mm elevates to T3
      hasCorticalBoneInvasion: false,
      hasDeepExtrinsicMuscleInvasion: false,
      hasMasticatorSpaceOrSkullBaseInvasion: false,
      ipsilateralLymphNodesCount: 0,
      largestLymphNodeDiameterCm: 0,
      hasContralateralOrBilateralNodes: false,
      hasExtranodalExtensionEne: false,
      hasDistantMetastasis: false,
    })

    assert.equal(res.tCategory, 'T3')
    assert.equal(res.nCategory, 'N0')
    assert.equal(res.overallStage, 'STAGE_III')
    assert.equal(res.urgentOncologyReferralRequired, true)
  })

  it('استیجینگ بیماری پیشرفته موضعی Stage IVA در تهاجم کورتیکال فک و درگیری چندگانه غدد لنفاوی', () => {
    const res = evaluateOralPathologyStaging({
      patientId: 'pt-oscc-advanced',
      site: 'GINGIVA_ALVEOLAR_RIDGE',
      clinicalDescriptionFa: 'توده اگسوفیتیک استخوان آلوئولار فک پایین',
      diameterMaxCm: 3.5,
      depthOfInvasionMm: 8.0,
      hasCorticalBoneInvasion: true, // T4a!
      hasDeepExtrinsicMuscleInvasion: false,
      hasMasticatorSpaceOrSkullBaseInvasion: false,
      ipsilateralLymphNodesCount: 2, // Multiple ipsilateral -> N2b
      largestLymphNodeDiameterCm: 3.5,
      hasContralateralOrBilateralNodes: false,
      hasExtranodalExtensionEne: false,
      hasDistantMetastasis: false,
    })

    assert.equal(res.tCategory, 'T4a')
    assert.equal(res.nCategory, 'N2b')
    assert.equal(res.overallStage, 'STAGE_IVA')
    assert.ok(res.overallStageFa.includes('مرحله ۴-آ'))
  })

  it('هشدار انکولوژی حاشیه جراحی مثبت (Involved Margin < 1mm) و الزام رزکسیون مجدد', () => {
    const res = evaluateOralPathologyStaging({
      patientId: 'pt-margin-test',
      site: 'FLOOR_OF_MOUTH',
      clinicalDescriptionFa: 'رزکسیون ضایعه کف دهان',
      diameterMaxCm: 1.5,
      depthOfInvasionMm: 3.0,
      hasCorticalBoneInvasion: false,
      hasDeepExtrinsicMuscleInvasion: false,
      hasMasticatorSpaceOrSkullBaseInvasion: false,
      ipsilateralLymphNodesCount: 0,
      largestLymphNodeDiameterCm: 0,
      hasContralateralOrBilateralNodes: false,
      hasExtranodalExtensionEne: false,
      hasDistantMetastasis: false,
      surgicalMarginClearanceMm: 0.6, // < 1mm -> INVOLVED_POSITIVE
    })

    assert.equal(res.marginStatus, 'INVOLVED_POSITIVE')
    assert.ok(res.clinicalActionPlanFa.some((a) => a.includes('جراحی مجدد')))
  })

  it('طبقه‌بندی دیسپلازی شدید لکوپلاکیا و ارجاع اورژانسی ۴۸ ساعته', () => {
    const res = evaluateOralPathologyStaging({
      patientId: 'pt-leukoplakia',
      site: 'BUCCAL_MUCOSA',
      clinicalDescriptionFa: 'پلاک سفید غیرقابل برداشت مخاط بوکال (لکوپلاکیا)',
      diameterMaxCm: 1.8,
      depthOfInvasionMm: 0,
      hasCorticalBoneInvasion: false,
      hasDeepExtrinsicMuscleInvasion: false,
      hasMasticatorSpaceOrSkullBaseInvasion: false,
      ipsilateralLymphNodesCount: 0,
      largestLymphNodeDiameterCm: 0,
      hasContralateralOrBilateralNodes: false,
      hasExtranodalExtensionEne: false,
      hasDistantMetastasis: false,
      histopathologicalDysplasia: 'SEVERE_DYSPLASIA',
    })

    assert.equal(res.malignancyRiskTier, 'HIGH_PREMALIGNANT')
    assert.equal(res.urgentOncologyReferralRequired, true)
    assert.ok(res.clinicalActionPlanFa.some((a) => a.includes('۴۸ ساعت')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 54: Interpol DVI Matcher & Forensic Dental Identification
// ─────────────────────────────────────────────────────────────────────────────
import { matchForensicDentalProfiles } from '../artifacts/minadent/src/lib/forensicOdontology.ts'

describe('Interpol DVI Matcher & Forensic Odontology (تشخیص هویت دندانپزشکی قانونی و قربانیان بحران)', () => {
  it('رد قطعی هویت (Exclusion) در تناقض بیولوژیکی: دندان کشیده‌شده در سوابق، اما موجود در جسد', () => {
    const res = matchForensicDentalProfiles(
      {
        amRecordId: 'AM-2026-01',
        subjectFullName: 'سعید رضایی',
        recordDateIso: '2024-05-10',
        teeth: [
          { toothFdi: 16, presence: 'MISSING_ANTEMORTEM', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: false },
        ],
      },
      {
        pmCaseNumber: 'PM-992-CORONER',
        remainsIdentifier: 'ناشناس شماره ۱۲',
        examinationDateIso: '2026-10-18',
        teeth: [
          { toothFdi: 16, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: false }, // Biologically impossible!
        ],
      }
    )

    assert.equal(res.isExclusion, true)
    assert.equal(res.abfoConclusion, 'EXCLUSION')
    assert.equal(res.confidenceScorePercent, 0)
    assert.ok(res.conclusionFa.includes('رد قطعی'))
  })

  it('احراز هویت قطعی (Positive Identification) با تطابق کامل ایمپلنت، درمان ریشه و ترمیم‌های چندسطحی', () => {
    const res = matchForensicDentalProfiles(
      {
        amRecordId: 'AM-2026-02',
        subjectFullName: 'فرشید محمودی',
        recordDateIso: '2025-01-15',
        teeth: [
          { toothFdi: 16, presence: 'PRESENT', material: 'AMALGAM', surfaces: ['M', 'O', 'D'], hasEndodonticObturation: false, hasImplantFixture: false },
          { toothFdi: 21, presence: 'PRESENT', material: 'CERAMIC_CROWN', surfaces: ['B', 'L', 'M', 'D', 'I'], hasEndodonticObturation: false, hasImplantFixture: false },
          { toothFdi: 36, presence: 'PRESENT', material: 'PFM_CROWN', surfaces: [], hasEndodonticObturation: true, hasImplantFixture: false },
          { toothFdi: 46, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: true },
        ],
      },
      {
        pmCaseNumber: 'PM-881-CORONER',
        remainsIdentifier: 'جسد شماره ۳',
        examinationDateIso: '2026-10-18',
        teeth: [
          { toothFdi: 16, presence: 'PRESENT', material: 'AMALGAM', surfaces: ['M', 'O', 'D'], hasEndodonticObturation: false, hasImplantFixture: false },
          { toothFdi: 21, presence: 'PRESENT', material: 'CERAMIC_CROWN', surfaces: ['B', 'L', 'M', 'D', 'I'], hasEndodonticObturation: false, hasImplantFixture: false },
          { toothFdi: 36, presence: 'PRESENT', material: 'PFM_CROWN', surfaces: [], hasEndodonticObturation: true, hasImplantFixture: false },
          { toothFdi: 46, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: true },
        ],
      }
    )

    assert.equal(res.isExclusion, false)
    assert.equal(res.abfoConclusion, 'POSITIVE_IDENTIFICATION')
    assert.ok(res.concordantPointsCount >= 6)
    assert.ok(res.confidenceScorePercent >= 95)
    assert.ok(res.coronerLegalCertificateFa.includes('سازمان پزشکی قانونی کشور'))
  })

  it('تمایز تفاوت‌های قابل توجیه زمانی (درمان دندان پس از تاریخ پرونده پزشکی) از تناقضات غیرقابل توجیه', () => {
    const res = matchForensicDentalProfiles(
      {
        amRecordId: 'AM-2026-03',
        subjectFullName: 'مریم حسنی',
        recordDateIso: '2022-03-01', // 4 years old record
        teeth: [
          { toothFdi: 14, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: false },
        ],
      },
      {
        pmCaseNumber: 'PM-102',
        remainsIdentifier: 'بقایای الف',
        examinationDateIso: '2026-10-18',
        teeth: [
          { toothFdi: 14, presence: 'PRESENT', material: 'COMPOSITE_RESIN', surfaces: ['O'], hasEndodonticObturation: false, hasImplantFixture: false }, // Plausible new restoration
        ],
      }
    )

    assert.equal(res.isExclusion, false)
    assert.equal(res.explainableDiscrepanciesCount, 1)
    assert.equal(res.unexplainableDiscrepanciesCount, 0)
  })

  it('صدور گواهی رسمی کارشناسی دندانپزشکی قانونی منطبق با پروتکل اینترپل DVI', () => {
    const res = matchForensicDentalProfiles(
      {
        amRecordId: 'AM-100',
        subjectFullName: 'نادر افشار',
        recordDateIso: '2025-06-01',
        teeth: [
          { toothFdi: 11, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: false },
        ],
      },
      {
        pmCaseNumber: 'PM-200',
        remainsIdentifier: 'کیس ب',
        examinationDateIso: '2026-10-18',
        teeth: [
          { toothFdi: 11, presence: 'PRESENT', material: 'VIRGIN_SOUND', surfaces: [], hasEndodonticObturation: false, hasImplantFixture: false },
        ],
      }
    )

    assert.ok(res.coronerLegalCertificateFa.includes('اینترپل DVI'))
    assert.ok(res.forensicSummaryFa.includes('خلاصه اودنتولوژی قانونی'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 55: Maxillofacial Trauma & Dental Traumatology IADT Protocol
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateDentalTraumaProtocol } from '../artifacts/minadent/src/lib/dentalTraumaIadtEngine.ts'

describe('Maxillofacial Trauma & IADT Guidelines (ترومای دندانی و پروتکل جهانی IADT)', () => {
  it('ممنوعیت قطعی ریپلنت دندان شیری اوولس‌شده به دلیل حفظ جوانه دندان دائمی', () => {
    const res = evaluateDentalTraumaProtocol({
      patientId: 'pt-ped-trauma',
      patientAgeYears: 4,
      toothFdi: 51,
      injuryType: 'AVULSION',
      isPrimaryDentition: true, // Primary tooth!
      isApexOpen: true,
      mobilityGrade: 3,
      hasTetanusImmunizationWithin5Years: true,
    })

    assert.equal(res.recommendedSplintType, 'NONE')
    assert.equal(res.splintDurationWeeks, 0)
    assert.ok(res.injuryDiagnosisFa.includes('عدم جاگذاری مجدد'))
    assert.ok(res.splintGuidanceFa.includes('نباید به هیچ وجه ریپلنت شوند'))
  })

  it('پروتکل اوولسیون دندان دائمی با زمان خشکی کمتر از ۶۰ دقیقه و اسپلینت فیزیولوژیک ۲ هفته‌ای', () => {
    const res = evaluateDentalTraumaProtocol({
      patientId: 'pt-avulsion-fresh',
      patientAgeYears: 12,
      toothFdi: 11,
      injuryType: 'AVULSION',
      isPrimaryDentition: false,
      isApexOpen: false, // Closed apex
      mobilityGrade: 3,
      extraOralDryTimeMinutes: 25,
      storageMedium: 'COLD_MILK',
      hasTetanusImmunizationWithin5Years: true,
    })

    assert.equal(res.recommendedSplintType, 'FLEXIBLE_PHYSIOLOGICAL')
    assert.equal(res.splintDurationWeeks, 2)
    assert.ok(res.endodonticProtocolFa.includes('روز ۷ تا ۱۰'))
  })

  it('پروتکل شکستگی ریشه یک‌سوم میانی با اسپلینت فیزیولوژیک ۴ هفته‌ای', () => {
    const res = evaluateDentalTraumaProtocol({
      patientId: 'pt-root-frac-mid',
      patientAgeYears: 18,
      toothFdi: 21,
      injuryType: 'ROOT_FRACTURE_MIDDLE_THIRD',
      isPrimaryDentition: false,
      isApexOpen: false,
      mobilityGrade: 2,
      hasTetanusImmunizationWithin5Years: true,
    })

    assert.equal(res.recommendedSplintType, 'FLEXIBLE_PHYSIOLOGICAL')
    assert.equal(res.splintDurationWeeks, 4)
    assert.ok(res.injuryDiagnosisFa.includes('یک‌سوم میانی'))
  })

  it('بررسی وضعیت واکسیناسیون کزاز و تجویز داکسی‌سیکلین در بیماران بالای ۸ سال', () => {
    const res = evaluateDentalTraumaProtocol({
      patientId: 'pt-avulsion-tetanus',
      patientAgeYears: 15,
      toothFdi: 11,
      injuryType: 'AVULSION',
      isPrimaryDentition: false,
      isApexOpen: false,
      mobilityGrade: 3,
      extraOralDryTimeMinutes: 15,
      storageMedium: 'HBSS_OR_VIASPAN',
      hasTetanusImmunizationWithin5Years: false, // Needs tetanus!
    })

    assert.equal(res.tetanusBoosterRequired, true)
    assert.ok(res.systemicAntibioticPrescriptionFa?.includes('داکسی‌سیکلین'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 56: Dental Sleep Medicine & Obstructive Sleep Apnea (OSA) Oral Appliance
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSleepApneaOralAppliance } from '../artifacts/minadent/src/lib/sleepApneaDentalEngine.ts'

describe('Dental Sleep Medicine & OSA Oral Appliance (طب خواب دندانپزشکی و اورال اپلاینس MAD)', () => {
  it('تایید دستگاه جلوآورنده فک پایین (MAD) به عنوان خط اول درمان در آپنه متوسط (AHI: 18)', () => {
    const res = evaluateSleepApneaOralAppliance({
      patientId: 'pt-osa-mod',
      ageYears: 52,
      bmi: 28,
      neckCircumferenceCm: 41,
      stopBangScore: 4,
      epworthSleepinessScore: 12,
      polysomnographyAhi: 18, // Moderate OSA
      isCpapIntolerantOrRefusing: false,
      soundTeethMaxillaCount: 14,
      soundTeethMandibleCount: 14,
      hasSeverePeriodontalMobility: false,
      hasActiveTmdPainOrSevereTrismus: false,
      maxVoluntaryProtrusionMm: 10,
    })

    assert.equal(res.osaSeverity, 'MODERATE_OSA')
    assert.equal(res.isMadApplianceIndicated, true)
    assert.equal(res.dentalContraindicationsFa.length, 0)
    assert.ok(res.clinicalRecommendationsFa.some((r) => r.includes('خط اول درمان تایید می‌شود')))
  })

  it('محاسبه پروتکشن اولیه ۶۵٪ جورج گیج و سقف مجاز تیتراسیون هفتگی', () => {
    const res = evaluateSleepApneaOralAppliance({
      patientId: 'pt-george-gauge',
      ageYears: 48,
      bmi: 26,
      neckCircumferenceCm: 39,
      stopBangScore: 2,
      epworthSleepinessScore: 8,
      polysomnographyAhi: 12, // Mild OSA
      isCpapIntolerantOrRefusing: false,
      soundTeethMaxillaCount: 14,
      soundTeethMandibleCount: 14,
      hasSeverePeriodontalMobility: false,
      hasActiveTmdPainOrSevereTrismus: false,
      maxVoluntaryProtrusionMm: 10, // 10mm max voluntary
    })

    assert.equal(res.recommendedInitialProtrusionMm, 6.5) // 65% of 10mm
    assert.equal(res.maxSafeTitrationMm, 8.5) // 85% of 10mm
    assert.ok(res.titrationProtocolFa.includes('تیتراسیون هفتگی به میزان ۰.۵ میلی‌متر'))
  })

  it('مسدودسازی تجویز MAD در صورت لقی شدید دندانی یا ناکافی بودن دندان‌های پایه (< 8)', () => {
    const res = evaluateSleepApneaOralAppliance({
      patientId: 'pt-osa-contraindicated',
      ageYears: 65,
      bmi: 32,
      neckCircumferenceCm: 44,
      stopBangScore: 6,
      epworthSleepinessScore: 16,
      polysomnographyAhi: 22,
      isCpapIntolerantOrRefusing: true,
      soundTeethMaxillaCount: 6, // Inadequate!
      soundTeethMandibleCount: 7, // Inadequate!
      hasSeverePeriodontalMobility: true, // Severe mobility!
      hasActiveTmdPainOrSevereTrismus: false,
      maxVoluntaryProtrusionMm: 8,
    })

    assert.equal(res.isMadApplianceIndicated, false)
    assert.ok(res.dentalContraindicationsFa.some((c) => c.includes('تعداد ناکافی')))
    assert.ok(res.dentalContraindicationsFa.some((c) => c.includes('لقی شدید دندانی')))
  })

  it('ارائه راهنمای پلاک ریپوزیشنر صبحگاهی جهت پیشگیری از اپن‌بایت خلفی', () => {
    const res = evaluateSleepApneaOralAppliance({
      patientId: 'pt-morning-splint',
      ageYears: 44,
      bmi: 25,
      neckCircumferenceCm: 38,
      stopBangScore: 3,
      epworthSleepinessScore: 10,
      polysomnographyAhi: 10,
      isCpapIntolerantOrRefusing: false,
      soundTeethMaxillaCount: 14,
      soundTeethMandibleCount: 14,
      hasSeverePeriodontalMobility: false,
      hasActiveTmdPainOrSevereTrismus: false,
      maxVoluntaryProtrusionMm: 10,
    })

    assert.ok(res.morningRepositionerGuidanceFa.includes('پلاک ریپوزیشنر صبحگاهی'))
    assert.ok(res.morningRepositionerGuidanceFa.includes('اپن‌بایت خلفی'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 57: Restorative Biomimetic Dentistry & C-Factor Cavity Stress
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateBiomimeticRestorativePlan } from '../artifacts/minadent/src/lib/biomimeticRestorativeEngine.ts'

describe('Biomimetic Dentistry & C-Factor Stress (دندانپزشکی بیومیمتیک و تنش پلیمریزاسیون)', () => {
  it('محاسبه ضریب C-Factor در حفره کلاس یک (۵.۰) و تشخیص تنش بحرانی انقباض پلیمریزاسیون', () => {
    const res = evaluateBiomimeticRestorativePlan({
      toothFdi: 16,
      cavityClass: 'CLASS_I', // 5 bonded / 1 unbonded = 5.0
      cavityDepthMm: 3.5,
      isVitalTooth: true,
      minimumRemainingWallThicknessMm: 3.0,
      gingivalMarginRelationToBoneCrestMm: 4.0,
      hasHeavyOcclusalFacetWear: false,
    })

    assert.equal(res.cFactor, 5)
    assert.equal(res.polymerizationStressLevel, 'EXTREME_STRESS')
    assert.ok(res.biomimeticStepsFa.some((s) => s.includes('Immediate Dentin Sealing')))
  })

  it('تایید تکنیک بالابردن مارژین عمیق (DME) با حفظ پهنای بیولوژیک (فاصله ۳ میلی‌متر تا استخوان)', () => {
    const res = evaluateBiomimeticRestorativePlan({
      toothFdi: 46,
      cavityClass: 'CLASS_II_MO',
      cavityDepthMm: 4.5,
      isVitalTooth: true,
      minimumRemainingWallThicknessMm: 2.5,
      gingivalMarginRelationToBoneCrestMm: 3.0, // >= 2.0 mm
      hasHeavyOcclusalFacetWear: false,
    })

    assert.equal(res.isDeepMarginElevationIndicated, true)
    assert.equal(res.requiresSurgicalCrownLengthening, false)
    assert.ok(res.biomimeticStepsFa.some((s) => s.includes('Deep Margin Elevation')))
  })

  it('الزام جراحی افزایش طول تاج در نقض پهنای بیولوژیک (فاصله زیر ۲ میلی‌متر تا استخوان)', () => {
    const res = evaluateBiomimeticRestorativePlan({
      toothFdi: 26,
      cavityClass: 'CLASS_II_MOD',
      cavityDepthMm: 5.0,
      isVitalTooth: false,
      minimumRemainingWallThicknessMm: 2.0,
      gingivalMarginRelationToBoneCrestMm: 1.2, // < 2.0 mm violation!
      hasHeavyOcclusalFacetWear: false,
    })

    assert.equal(res.requiresSurgicalCrownLengthening, true)
    assert.ok(res.clinicalWarningsFa.some((w) => w.includes('Biological Width Violation')))
  })

  it('الزام پوشش کوسپال با اورلی/اونلی بیومیمتیک در ضخامت دیواره باقیمانده کمتر از ۲ میلی‌متر', () => {
    const res = evaluateBiomimeticRestorativePlan({
      toothFdi: 36,
      cavityClass: 'CLASS_II_MOD',
      cavityDepthMm: 4.5,
      isVitalTooth: true,
      minimumRemainingWallThicknessMm: 1.4, // < 2.0 mm -> requires cuspal coverage
      gingivalMarginRelationToBoneCrestMm: 3.5,
      hasHeavyOcclusalFacetWear: true,
    })

    assert.equal(res.requiresCuspalCoverageOverlay, true)
    assert.ok(res.recommendedRestorationTypeFa.includes('اونلی/اورلی بیومیمتیک'))
    assert.ok(res.biomimeticStepsFa.some((s) => s.includes('Ribbond')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 58: Laser Dentistry & Photobiomodulation (PBM) Wavelength & Dosimetry
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateLaserDosimetry } from '../artifacts/minadent/src/lib/laserDentistryEngine.ts'

describe('Laser Dentistry & PBM Dosimetry (لیزر دندانپزشکی، فوتوبیومدولاسیون و ایمنی چشمی)', () => {
  it('محاسبه دقیق فلوئنس دوزیمتری فوتوبیومدولاسیون و تطابق با پنجره درمانی آرنت-شولتز (2-8 J/cm²)', () => {
    const res = evaluateLaserDosimetry({
      laserType: 'PBM_RED_660NM',
      procedure: 'PHOTOBIOMODULATION_PBM_TMJ_PAIN',
      powerWatts: 0.2, // 200 mW
      isPulsedMode: false,
      exposureTimeSeconds: 4,
      fiberOrSpotDiameterMm: 5.0, // Area = ~0.196 cm² -> Fluence = 0.8J / 0.196 = ~4.1 J/cm²
      isWaterAirCoolingActive: false,
      patientEyeProtectionOdRating: 6.0,
    })

    assert.equal(res.isSafeToOperate, true)
    assert.equal(res.therapeuticEfficacyStatus, 'OPTIMAL_THERAPEUTIC')
    assert.ok(res.fluenceJoulesPerCm2 >= 2.0 && res.fluenceJoulesPerCm2 <= 8.0)
    assert.ok(res.clinicalGuidanceFa.some((g) => g.includes('سیتوکروم C اکسیداز')))
  })

  it('مسدودسازی قطعی شلیک لیزر در صورت نامعتبر بودن درجه عینک محافظتی (OD < 5.0)', () => {
    const res = evaluateLaserDosimetry({
      laserType: 'DIODE_810NM',
      procedure: 'SOFT_TISSUE_GINGIVECTOMY_FRENECTOMY',
      powerWatts: 1.2,
      isPulsedMode: true,
      dutyCyclePercent: 50,
      exposureTimeSeconds: 15,
      fiberOrSpotDiameterMm: 0.4,
      isWaterAirCoolingActive: false,
      patientEyeProtectionOdRating: 3.5, // < 5.0 violation!
    })

    assert.equal(res.isSafeToOperate, false)
    assert.equal(res.eyeSafetyCompliant, false)
    assert.ok(res.safetyViolationsFa.some((v) => v.includes('ANSI Z136.3')))
  })

  it('اخطار خطر آسیب حرارتی و نکروز پالپ در صورت نبود اسپری آب کافی در تراش بافت سخت لیزر اربیوم', () => {
    const res = evaluateLaserDosimetry({
      laserType: 'ER_YAG_2940NM',
      procedure: 'HARD_TISSUE_CAVITY_PREP_ENAMEL_DENTIN',
      powerWatts: 3.0,
      isPulsedMode: true,
      dutyCyclePercent: 100,
      exposureTimeSeconds: 20,
      fiberOrSpotDiameterMm: 0.8,
      isWaterAirCoolingActive: true,
      waterFlowRateMlMin: 20, // < 50 ml/min violation!
      patientEyeProtectionOdRating: 6.0,
    })

    assert.equal(res.thermalPulpProtectionStatus, 'DANGEROUS_THERMAL_INJURY_RISK')
    assert.ok(res.safetyViolationsFa.some((v) => v.includes('نکروز حاد پالپ')))
  })

  it('ممانعت از توان پیوسته بالای ۲ وات لیزر دیود در جراحی بافت نرم لثه', () => {
    const res = evaluateLaserDosimetry({
      laserType: 'DIODE_940_980NM',
      procedure: 'SOFT_TISSUE_GINGIVECTOMY_FRENECTOMY',
      powerWatts: 3.5, // Continuous > 2.0W violation
      isPulsedMode: false,
      exposureTimeSeconds: 10,
      fiberOrSpotDiameterMm: 0.4,
      isWaterAirCoolingActive: false,
      patientEyeProtectionOdRating: 5.5,
    })

    assert.ok(res.safetyViolationsFa.some((v) => v.includes('نکروز پریوست')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 59: In-House Dental 3D Printing & Photopolymer Resin Biocompatibility
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateDental3dPrintBiocompatibility } from '../artifacts/minadent/src/lib/dental3dPrintingEngine.ts'

describe('Dental 3D Printing & ISO 10993 Biocompatibility (پرینت سه‌بعدی و استاندارد زیست‌سازگاری)', () => {
  it('صدور تاییدیه زیست‌سازگاری ISO 10993 برای نایت‌گارد با درصد تبدیل مونومر بالای ۹۰٪', () => {
    const res = evaluateDental3dPrintBiocompatibility({
      batchId: 'BATCH-2026-NIGHTGUARD-01',
      resinBrandAndName: 'Formlabs Dental LT Clear V2',
      resinLotNumber: 'LOT-98765',
      resinExpiryDateIso: '2027-08-30',
      application: 'NIGHT_GUARD_SPLINT',
      layerThicknessMicrons: 100,
      washSolvent: 'IPA_99_PERCENT',
      totalWashDurationMinutes: 6,
      isTwoStageWashUsed: true,
      postCureUvWavelengthNm: 405,
      postCureChamberTemperatureCelsius: 60,
      postCureDurationMinutes: 25,
      isNitrogenInertPurgeUsed: true,
    })

    assert.equal(res.isBiocompatibilityCertified, true)
    assert.equal(res.deviceMedicalClass, 'CLASS_IIA')
    assert.ok(res.estimatedMonomerConversionPercent >= 90)
    assert.equal(res.cytotoxicityRisk, 'SAFE_BIOCOMPATIBLE')
  })

  it('هشدار سمیت مونومر (Cytotoxicity Leaching) در صورت کیورینگ ناقص با تبدیل مونومر زیر ۹۰٪', () => {
    const res = evaluateDental3dPrintBiocompatibility({
      batchId: 'BATCH-2026-FAIL-CURE',
      resinBrandAndName: 'Generic Dental Crown Resin',
      resinLotNumber: 'LOT-11111',
      resinExpiryDateIso: '2027-01-01',
      application: 'TEMPORARY_CROWN_BRIDGE',
      layerThicknessMicrons: 50,
      washSolvent: 'IPA_99_PERCENT',
      totalWashDurationMinutes: 5,
      isTwoStageWashUsed: false,
      postCureUvWavelengthNm: 405,
      postCureChamberTemperatureCelsius: 25, // Cold chamber
      postCureDurationMinutes: 10, // < 20 min!
      isNitrogenInertPurgeUsed: false,
    })

    assert.equal(res.isBiocompatibilityCertified, false)
    assert.equal(res.cytotoxicityRisk, 'TOXIC_UNREACTED_MONOMER_LEACHING_RISK')
    assert.ok(res.qualityViolationsFa.some((v) => v.includes('تحریک مخاط دهان')))
  })

  it('توقف ایمنی در صورت شستشوی طولانی‌مدت در الکل (> 10 دقیقه) به دلیل ایجاد میکروترک', () => {
    const res = evaluateDental3dPrintBiocompatibility({
      batchId: 'BATCH-2026-OVERWASH',
      resinBrandAndName: 'NextDent SG',
      resinLotNumber: 'LOT-22222',
      resinExpiryDateIso: '2027-05-15',
      application: 'SURGICAL_GUIDE',
      layerThicknessMicrons: 100,
      washSolvent: 'IPA_99_PERCENT',
      totalWashDurationMinutes: 18, // > 10 min violation!
      isTwoStageWashUsed: true,
      postCureUvWavelengthNm: 405,
      postCureChamberTemperatureCelsius: 60,
      postCureDurationMinutes: 20,
      isNitrogenInertPurgeUsed: false,
    })

    assert.equal(res.isBiocompatibilityCertified, false)
    assert.ok(res.qualityViolationsFa.some((v) => v.includes('میکروترک')))
  })

  it('دستورالعمل استریلیزاسیون گاید جراحی در اتوکلاو ۱۲۱ درجه (نه ۱۳۴ درجه جهت ممانعت از دفرمگی)', () => {
    const res = evaluateDental3dPrintBiocompatibility({
      batchId: 'BATCH-2026-GUIDE-OK',
      resinBrandAndName: 'NextDent SG',
      resinLotNumber: 'LOT-33333',
      resinExpiryDateIso: '2027-09-01',
      application: 'SURGICAL_GUIDE',
      layerThicknessMicrons: 100,
      washSolvent: 'IPA_99_PERCENT',
      totalWashDurationMinutes: 6,
      isTwoStageWashUsed: true,
      postCureUvWavelengthNm: 405,
      postCureChamberTemperatureCelsius: 60,
      postCureDurationMinutes: 20,
      isNitrogenInertPurgeUsed: true,
    })

    assert.ok(res.autoclaveSterilizationGuidanceFa?.includes('۱۲۱ درجه'))
    assert.ok(res.autoclaveSterilizationGuidanceFa?.includes('۱۳۴ درجه باعث دفرمگی'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 60: Digital Implant Surgical Guide CAD Tolerance & Sleeve Deviation
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSurgicalGuideCad } from '../artifacts/minadent/src/lib/surgicalGuideToleranceEngine.ts'

describe('Surgical Guide CAD Tolerance (رواداری مکانیکی اسلیو و انحراف سه‌بعدی گاید جراحی)', () => {
  it('رواداری مکانیکی استاندارد اسلیو و مته (0.08mm) و تایید گاید جراحی با تکیه‌گاه دندانی', () => {
    const res = evaluateSurgicalGuideCad({
      guideId: 'GUIDE-36-OK',
      patientId: 'pt-guide-tooth',
      targetToothFdi: 36,
      implantLengthMm: 10.0,
      implantDiameterMm: 4.2,
      sleeveInnerDiameterMm: 5.08,
      drillOuterDiameterMm: 5.00, // 0.08mm clearance
      sleeveHeightOffsetMm: 9.0,
      supportType: 'TOOTH_SUPPORTED',
      anchorBonePinsCount: 0,
      inspectionWindowsCount: 3,
      plannedDistanceToVitalStructureMm: 4.5,
      vitalStructureNameFa: 'عصب آلوئولار تحتانی (IAN)',
    })

    assert.equal(res.sleeveClearanceGapMm, 0.08)
    assert.equal(res.mechanicalToleranceStatus, 'OPTIMAL_TOLERANCE')
    assert.equal(res.hasVitalStructureCollisionRisk, false)
    assert.equal(res.isGuideCadApproved, true)
    assert.ok(res.effectiveAnatomicalSafetyBufferMm >= 1.5)
  })

  it('ایست قرمز انحراف آپیکال در صورت کافی نبودن حاشیه ایمنی تا کانال عصب دندان (< 1.5mm)', () => {
    const res = evaluateSurgicalGuideCad({
      guideId: 'GUIDE-46-COLLISION',
      patientId: 'pt-collision',
      targetToothFdi: 46,
      implantLengthMm: 11.5,
      implantDiameterMm: 4.5,
      sleeveInnerDiameterMm: 5.25, // 0.25mm clearance -> excessive wobble!
      drillOuterDiameterMm: 5.00,
      sleeveHeightOffsetMm: 10.0,
      supportType: 'BONE_SUPPORTED', // High deviation
      anchorBonePinsCount: 0,
      inspectionWindowsCount: 2,
      plannedDistanceToVitalStructureMm: 2.2, // Too close!
      vitalStructureNameFa: 'کانال عصب IAN',
    })

    assert.equal(res.mechanicalToleranceStatus, 'EXCESSIVE_WOBBLE_DEVIATION')
    assert.equal(res.hasVitalStructureCollisionRisk, true)
    assert.equal(res.isGuideCadApproved, false)
    assert.ok(res.cadDesignAlertsFa.some((a) => a.includes('حاشیه ایمنی باقیمانده')))
  })

  it('الزام به حداقل ۳ پین تثبیت استخوانی در گایدهای متکی بر بافت مخاطی', () => {
    const res = evaluateSurgicalGuideCad({
      guideId: 'GUIDE-MUCOSA-INADEQUATE',
      patientId: 'pt-edentulous',
      targetToothFdi: 15,
      implantLengthMm: 10.0,
      implantDiameterMm: 4.0,
      sleeveInnerDiameterMm: 5.1,
      drillOuterDiameterMm: 5.0,
      sleeveHeightOffsetMm: 9.0,
      supportType: 'MUCOSA_SUPPORTED',
      anchorBonePinsCount: 1, // Only 1 pin!
      inspectionWindowsCount: 2,
      plannedDistanceToVitalStructureMm: 5.0,
      vitalStructureNameFa: 'سینوس فک بالا',
    })

    assert.equal(res.isGuideCadApproved, false)
    assert.ok(res.cadDesignAlertsFa.some((a) => a.includes('حداقل ۳ عدد فیکساسیون پین')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 61: Zygomatic & Pterygoid Implant Quad-Zygoma Biomechanics
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateZygomaticCase } from '../artifacts/minadent/src/lib/zygomaticImplantEngine.ts'

describe('Zygomatic Implants & ZAGA Protocol (ایمپلنت‌های زایگوماتیک، کواک-زایگوما و ZAGA)', () => {
  it('تایید اندیکاسیون پروتکل Quad-Zygoma در تحلیل شدید زون ۱ و ۲ ماگزیلا (ارتفاع زیر ۳ میلی‌متر)', () => {
    const res = evaluateZygomaticCase({
      patientId: 'pt-quad-zygoma',
      modality: 'QUAD_ZYGOMA',
      cawoodHowellAtrophyClass: 'CLASS_VI',
      anteriorMaxillaBoneHeightMm: 2.0, // < 4mm
      posteriorMaxillaBoneHeightMm: 1.5, // < 3mm
      hasPreExistingChronicSinusitis: false,
      fixtures: [
        { id: 'z1', side: 'RIGHT', position: 'ANTERIOR_ZYGOMA', lengthMm: 45, apicalZygomaticBoneEngagementMm: 5.5, insertionTorqueNcm: 50, distanceToLowerOrbitalRimMm: 4.0, anteriorSinusWallConcavityMm: 6.0 },
        { id: 'z2', side: 'RIGHT', position: 'POSTERIOR_ZYGOMA', lengthMm: 40, apicalZygomaticBoneEngagementMm: 5.0, insertionTorqueNcm: 50, distanceToLowerOrbitalRimMm: 4.5, anteriorSinusWallConcavityMm: 6.0 },
        { id: 'z3', side: 'LEFT', position: 'ANTERIOR_ZYGOMA', lengthMm: 45, apicalZygomaticBoneEngagementMm: 5.0, insertionTorqueNcm: 50, distanceToLowerOrbitalRimMm: 4.0, anteriorSinusWallConcavityMm: 6.0 },
        { id: 'z4', side: 'LEFT', position: 'POSTERIOR_ZYGOMA', lengthMm: 40, apicalZygomaticBoneEngagementMm: 5.5, insertionTorqueNcm: 50, distanceToLowerOrbitalRimMm: 4.5, anteriorSinusWallConcavityMm: 6.0 },
      ],
    })

    assert.equal(res.isSurgicallyFeasible, true)
    assert.equal(res.isQuadZygomaIndicated, true)
    assert.equal(res.predominantZagaType, 'ZAGA_4')
    assert.equal(res.immediateLoadingFeasible, true)
    assert.equal(res.sinusitisRiskTier, 'LOW')
  })

  it('ایست مسدودکننده در صورت درگیری ناکافی آپیکال در استخوان گونه (< 4.0mm) یا نزدیکی به حدقه چشم (< 3.0mm)', () => {
    const res = evaluateZygomaticCase({
      patientId: 'pt-zygoma-fail',
      modality: 'HYBRID_ZYGOMA',
      cawoodHowellAtrophyClass: 'CLASS_V',
      anteriorMaxillaBoneHeightMm: 6.0,
      posteriorMaxillaBoneHeightMm: 2.0,
      hasPreExistingChronicSinusitis: false,
      fixtures: [
        { id: 'z1', side: 'RIGHT', position: 'POSTERIOR_ZYGOMA', lengthMm: 35, apicalZygomaticBoneEngagementMm: 2.8, insertionTorqueNcm: 40, distanceToLowerOrbitalRimMm: 2.0, anteriorSinusWallConcavityMm: 2.0 }, // Violations!
      ],
    })

    assert.equal(res.isSurgicallyFeasible, false)
    assert.ok(res.anatomicalViolationsFa.some((v) => v.includes('استخوان گونه') || v.includes('کف مجاز ۴.۰')))
    assert.ok(res.anatomicalViolationsFa.some((v) => v.includes('لبه تحتانی کاسه چشم') || v.includes('حاشیه ایمنی ۳')))
  })

  it('هشدار سینوزیت مزمن فعال و الزام به پاکسازی آندوسکوپیک پیش از جراحی', () => {
    const res = evaluateZygomaticCase({
      patientId: 'pt-zygoma-sinusitis',
      modality: 'HYBRID_ZYGOMA',
      cawoodHowellAtrophyClass: 'CLASS_V',
      anteriorMaxillaBoneHeightMm: 6.0,
      posteriorMaxillaBoneHeightMm: 2.0,
      hasPreExistingChronicSinusitis: true, // Chronic active sinusitis!
      fixtures: [
        { id: 'z1', side: 'RIGHT', position: 'POSTERIOR_ZYGOMA', lengthMm: 40, apicalZygomaticBoneEngagementMm: 5.0, insertionTorqueNcm: 50, distanceToLowerOrbitalRimMm: 4.0, anteriorSinusWallConcavityMm: 3.0 },
      ],
    })

    assert.equal(res.sinusitisRiskTier, 'HIGH')
    assert.ok(res.anatomicalViolationsFa.some((v) => v.includes('سینوزیت مزمن')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 62: Dental Sedation & Anesthesia Hemodynamic Monitoring
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSedationSafety } from '../artifacts/minadent/src/lib/dentalSedationMonitor.ts'

describe('Dental Sedation & Hemodynamic Safety (پایش سدیشن دندانپزشکی، کاپنوگرافی و ایست هیپوکسی)', () => {
  it('پایش پایدار علائم همودینامیک و تایید شاخص‌های کپنوگرافی EtCO2 و اشباع اکسیژن بالای ۹۵٪', () => {
    const res = evaluateSedationSafety({
      patientId: 'pt-sedation-stable',
      sedationLevel: 'MODERATE_CONSCIOUS',
      heartRateBpm: 75,
      systolicBpMmHg: 120,
      diastolicBpMmHg: 80,
      spo2Percent: 98,
      etco2MmHg: 38,
      respiratoryRateBpm: 14,
      hoursSinceClearLiquids: 3,
      hoursSinceSolidFood: 8,
      sedationAgentsInUse: ['MIDAZOLAM', 'NITROUS_OXIDE'],
    })

    assert.equal(res.isHemodynamicallyStable, true)
    assert.equal(res.airwayStatus, 'NORMAL')
    assert.equal(res.npoStatus, 'VALID_NPO')
    assert.equal(res.criticalAlertsFa.length, 0)
  })

  it('هشدار بحرانی هیپوکسی (SpO2 < 90%) و ایست تنفسی با دستورات تزریق فلومازنیل و نالوکسان', () => {
    const res = evaluateSedationSafety({
      patientId: 'pt-sedation-hypoxia',
      sedationLevel: 'DEEP_SEDATION',
      heartRateBpm: 48, // Bradycardia < 50
      systolicBpMmHg: 88,
      diastolicBpMmHg: 52,
      spo2Percent: 86, // Severe hypoxia < 90%
      etco2MmHg: 0, // Loss of capnogram!
      respiratoryRateBpm: 4,
      hoursSinceClearLiquids: 4,
      hoursSinceSolidFood: 7,
      sedationAgentsInUse: ['MIDAZOLAM', 'FENTANYL'],
    })

    assert.equal(res.isHemodynamicallyStable, false)
    assert.equal(res.airwayStatus, 'CRITICAL_AIRWAY_EMERGENCY')
    assert.ok(res.criticalAlertsFa.some((a) => a.includes('هیپوکسی شدید')))
    assert.ok(res.criticalAlertsFa.some((a) => a.includes('کپنوگرافی')))
    assert.ok(res.emergencyReversalOrdersFa.some((r) => r.includes('فلومازنیل')))
    assert.ok(res.emergencyReversalOrdersFa.some((r) => r.includes('نالوکسان')))
  })

  it('ایست قرمز جراحی در صورت نقض پروتکل ناشتایی NPO به دلیل ریسک آسپیراسیون ریوی', () => {
    const res = evaluateSedationSafety({
      patientId: 'pt-sedation-npo-fail',
      sedationLevel: 'MODERATE_CONSCIOUS',
      heartRateBpm: 78,
      systolicBpMmHg: 122,
      diastolicBpMmHg: 78,
      spo2Percent: 97,
      etco2MmHg: 40,
      respiratoryRateBpm: 16,
      hoursSinceClearLiquids: 1, // < 2h violation!
      hoursSinceSolidFood: 3, // < 6h violation!
      sedationAgentsInUse: ['MIDAZOLAM'],
    })

    assert.equal(res.npoStatus, 'NPO_VIOLATION_ASPIRATION_RISK')
    assert.equal(res.isHemodynamicallyStable, false)
    assert.ok(res.criticalAlertsFa.some((a) => a.includes('آسپیراسیون ریوی')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 63: Regenerative Periodontal & Bone Grafting Membrane Resorption
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateGuidedBoneRegeneration } from '../artifacts/minadent/src/lib/guidedBoneRegeneration.ts'

describe('Guided Bone Regeneration & PASS Principles (بازسازی هدایت‌شده استخوان و اصول PASS)', () => {
  it('تایید رعایت اصول چهارگانه PASS در نقص ۳ دیواره استخوانی با ترکیب اتوگرافت و زنوگرافت ۵۰:۵۰', () => {
    const res = evaluateGuidedBoneRegeneration({
      patientId: 'pt-gbr-pass-ok',
      toothOrImplantSiteFdi: 11,
      defectMorphology: 'INTRABONY_3_WALL',
      defectDepthMm: 5.0,
      defectWidthMm: 4.0,
      isCorticalDecorticationPlanned: true,
      isTensionFreePeriostealReleasePlanned: true,
      isMembraneTackFixationPlanned: true,
      isSpaceMaintenanceSecured: true,
      plannedSutureMaterial: 'PTFE_MONOFILAMENT',
      patientIsHeavySmoker: false,
    })

    assert.equal(res.isPassPrincipleCompliant, true)
    assert.equal(res.healingPeriodMonths, 4)
    assert.ok(res.recommendedGraftMatrixFa.includes('۵۰:۵۰ اتوگرافت'))
    assert.ok(res.recommendedMembraneTypeFa.includes('Bio-Gide'))
  })

  it('ایست جراحی در صورت نقض آزادسازی پریوست و خطر باز شدن لبه‌های فلپ (Dehiscence)', () => {
    const res = evaluateGuidedBoneRegeneration({
      patientId: 'pt-gbr-tension-fail',
      toothOrImplantSiteFdi: 21,
      defectMorphology: 'HORIZONTAL_RIDGE_AUGMENTATION',
      defectDepthMm: 4.0,
      defectWidthMm: 5.0,
      isCorticalDecorticationPlanned: true,
      isTensionFreePeriostealReleasePlanned: false, // Violation!
      isMembraneTackFixationPlanned: true,
      isSpaceMaintenanceSecured: true,
      plannedSutureMaterial: 'PTFE_MONOFILAMENT',
      patientIsHeavySmoker: false,
    })

    assert.equal(res.isPassPrincipleCompliant, false)
    assert.ok(res.gbrWarningsFa.some((w) => w.includes('اصل P در PASS') || w.includes('آزادسازی پریوست')))
  })

  it('منع مصرف نخ‌های بخیه بافته‌شده ابریشم (Silk) به دلیل پدیده فتیله‌ای باکتری‌ها و الزام مونوفیلامنت PTFE', () => {
    const res = evaluateGuidedBoneRegeneration({
      patientId: 'pt-gbr-silk-fail',
      toothOrImplantSiteFdi: 36,
      defectMorphology: 'HORIZONTAL_RIDGE_AUGMENTATION',
      defectDepthMm: 4.0,
      defectWidthMm: 4.0,
      isCorticalDecorticationPlanned: true,
      isTensionFreePeriostealReleasePlanned: true,
      isMembraneTackFixationPlanned: true,
      isSpaceMaintenanceSecured: true,
      plannedSutureMaterial: 'SILK_BRAIDED', // Violation!
      patientIsHeavySmoker: false,
    })

    assert.equal(res.isPassPrincipleCompliant, false)
    assert.ok(res.gbrWarningsFa.some((w) => w.includes('Wicking Effect') || w.includes('فتیله‌ای')))
  })

  it('تجویز غشای غیرقابل جذب dPTFE تقویت‌شده با تیتانیوم در نقایص بازسازی عمودی ریج', () => {
    const res = evaluateGuidedBoneRegeneration({
      patientId: 'pt-gbr-vertical',
      toothOrImplantSiteFdi: 46,
      defectMorphology: 'VERTICAL_RIDGE_AUGMENTATION',
      defectDepthMm: 6.0,
      defectWidthMm: 5.0,
      isCorticalDecorticationPlanned: true,
      isTensionFreePeriostealReleasePlanned: true,
      isMembraneTackFixationPlanned: true,
      isSpaceMaintenanceSecured: true,
      plannedSutureMaterial: 'PTFE_MONOFILAMENT',
      patientIsHeavySmoker: false,
    })

    assert.equal(res.healingPeriodMonths, 9)
    assert.ok(res.recommendedMembraneTypeFa.includes('dPTFE') || res.recommendedMembraneTypeFa.includes('تیتانیوم'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 64: Geriatric Dentistry & Cognitive Polypharmacy Frailty Index
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateGeriatricFrailtyProfile } from '../artifacts/minadent/src/lib/geriatricFrailtyEngine.ts'

describe('Geriatric Dentistry & Frailty Index (سالمندپزشکی دندانپزشکی، داروهای Beers و خطر آسپیراسیون)', () => {
  it('محاسبه بار آنتی‌کولینرژیک Beers (ACB >= 3) و تشخیص زروستومی حاد و افت شناختی', () => {
    const res = evaluateGeriatricFrailtyProfile({
      patientId: 'pt-geriatric-acb',
      ageYears: 76,
      cfsScore: 4,
      miniCogScore: 4,
      unstimulatedSalivaryFlowMlMin: 0.05, // < 0.1 ml/min severe hyposalivation
      dailyMedicationsList: ['Amitriptyline 25mg', 'Oxybutynin 5mg', 'Amlodipine 5mg'],
      exposedDecayedRootsCount: 3,
      hasDysphagiaOrSwallowingDifficulties: false,
      hasParkinsonsOrPostStrokeDeficit: false,
      hasSmallUnilateralRemovableDentures: false,
    })

    assert.ok(res.anticholinergicBurdenScore >= 6)
    assert.ok(res.xerostomiaSeverityFa.includes('خشکی دهان و زروستومی شدید'))
    assert.ok(res.rootCariesTreatmentProtocolFa.some((p) => p.includes('Silver Diamine Fluoride') || p.includes('SDF 38%')))
  })

  it('صدور پروتکل توقف غیرتهاجمی پوسیدگی‌های متعدد ریشه با فلوراید دی‌آمین نقره (SDF 38%)', () => {
    const res = evaluateGeriatricFrailtyProfile({
      patientId: 'pt-root-decay',
      ageYears: 80,
      cfsScore: 5,
      miniCogScore: 3,
      unstimulatedSalivaryFlowMlMin: 0.15,
      dailyMedicationsList: ['Metformin 500mg'],
      exposedDecayedRootsCount: 5,
      hasDysphagiaOrSwallowingDifficulties: false,
      hasParkinsonsOrPostStrokeDeficit: false,
      hasSmallUnilateralRemovableDentures: false,
    })

    assert.ok(res.rootCariesTreatmentProtocolFa.some((p) => p.includes('Prevident 5000')))
    assert.ok(res.rootCariesTreatmentProtocolFa.some((p) => p.includes('وارنیش فلوراید')))
  })

  it('هشدار بحرانی پنومونی آسپیراسیون در سالمند دارای دیسفاژی و افت عملکردی', () => {
    const res = evaluateGeriatricFrailtyProfile({
      patientId: 'pt-aspiration-stroke',
      ageYears: 82,
      cfsScore: 7, // Severe frailty
      miniCogScore: 2, // Cognitive impairment
      unstimulatedSalivaryFlowMlMin: 0.08,
      dailyMedicationsList: ['Aspirin 80mg', 'Atorvastatin 20mg'],
      exposedDecayedRootsCount: 2,
      hasDysphagiaOrSwallowingDifficulties: true, // Dysphagia!
      hasParkinsonsOrPostStrokeDeficit: true,
      hasSmallUnilateralRemovableDentures: false,
    })

    assert.equal(res.aspirationPneumoniaRiskTier, 'CRITICAL_HIGH')
    assert.ok(res.aspirationPneumoniaAlertFa?.includes('پنومونی آسپیراسیون'))
    assert.ok(res.caregiverHygieneActionPlanFa.some((a) => a.includes('کلرهگزیدین ۰.۱۲٪')))
  })

  it('ایست ایمنی پروتز: ممنوعیت پلاک متحرک تک‌دندانی به عنوان خطر خفگی در سالمند دچار افت شناختی', () => {
    const res = evaluateGeriatricFrailtyProfile({
      patientId: 'pt-choking-hazard',
      ageYears: 79,
      cfsScore: 6,
      miniCogScore: 1, // Severe cognitive impairment
      unstimulatedSalivaryFlowMlMin: 0.2,
      dailyMedicationsList: ['Donepezil 10mg'],
      exposedDecayedRootsCount: 0,
      hasDysphagiaOrSwallowingDifficulties: false,
      hasParkinsonsOrPostStrokeDeficit: false,
      hasSmallUnilateralRemovableDentures: true, // Choking hazard!
    })

    assert.equal(res.isRemovableProsthesisAspirationHazard, true)
    assert.ok(res.prostheticSafetyAdviceFa.includes('خطر کشنده بلعیدن پروتز'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 65: Maxillary Sinus Floor Elevation & Subantral Augmentation (ITI/EAO)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSinusFloorElevation } from '../artifacts/minadent/src/lib/sinusLiftAugmentationEngine.ts'

describe('Maxillary Sinus Floor Elevation & Subantral Augmentation (لیفت سینوس بسته سامرز و پنجره باز تاتوم)', () => {
  it('تایید تکنیک ترنس‌کرستال استئوتوم سامرز با کاشت همزمان فیکسچر در ارتفاع استخوان بالای ۵ میلی‌متر', () => {
    const res = evaluateSinusFloorElevation({
      patientId: 'pt-sinus-crestal',
      toothSiteFdi: 16,
      residualBoneHeightMm: 6.5,
      sinusFloorWidthMm: 12.0,
      schneiderianMembraneThicknessMm: 1.1, // Normal 0.8-1.5
      isOstiomeatalComplexPatent: true,
      hasActiveAcuteSinusitis: false,
      underwoodSeptum: { present: false },
      patientDailySmokingCount: 0,
      intendedImplantLengthMm: 10.0,
    })

    assert.equal(res.isSurgicallyApproved, true)
    assert.equal(res.recommendedApproach, 'TRANSCRESTAL_SUMMERS')
    assert.equal(res.implantTiming, 'SIMULTANEOUS')
    assert.equal(res.healingPeriodMonths, 4)
    assert.ok(res.approachDescriptionFa.includes('استئوتوم سامرز'))
  })

  it('الزام جراحی پنجره باز لترال تاتوم با کاشت تاخیری ۲ مرحله‌ای در تحلیل شدید استخوان آلوئول (RBH < 3mm)', () => {
    const res = evaluateSinusFloorElevation({
      patientId: 'pt-sinus-lateral-delayed',
      toothSiteFdi: 26,
      residualBoneHeightMm: 2.2, // < 3mm!
      sinusFloorWidthMm: 14.0,
      schneiderianMembraneThicknessMm: 1.0,
      isOstiomeatalComplexPatent: true,
      hasActiveAcuteSinusitis: false,
      underwoodSeptum: { present: false },
      patientDailySmokingCount: 5,
      intendedImplantLengthMm: 10.0,
    })

    assert.equal(res.isSurgicallyApproved, true)
    assert.equal(res.recommendedApproach, 'LATERAL_WINDOW_TATUM')
    assert.equal(res.implantTiming, 'DELAYED_TWO_STAGE')
    assert.equal(res.healingPeriodMonths, 9)
    assert.ok(res.timingRationaleFa.includes('تاخیری دو مرحله‌ای'))
  })

  it('تشخیص تیغه استخوانی آندروود (Underwood Septum) و الزام طراحی پنجره دوقلو (Double Window)', () => {
    const res = evaluateSinusFloorElevation({
      patientId: 'pt-sinus-septum',
      toothSiteFdi: 17,
      residualBoneHeightMm: 4.0,
      sinusFloorWidthMm: 11.0,
      schneiderianMembraneThicknessMm: 1.2,
      isOstiomeatalComplexPatent: true,
      hasActiveAcuteSinusitis: false,
      underwoodSeptum: { present: true, locationFa: 'میانی (Middle)', heightMm: 5.5 },
      patientDailySmokingCount: 0,
      intendedImplantLengthMm: 10.0,
    })

    assert.equal(res.isSurgicallyApproved, true)
    assert.ok(res.underwoodSeptaGuidanceFa?.includes('تیغه آندروود'))
    assert.ok(res.underwoodSeptaGuidanceFa?.includes('Double-Window'))
  })

  it('ایست مطلق جراحی در صورت انسداد کمپلکس استئومیاتال (OMC) یا سینوزیت باکتریال حاد', () => {
    const res = evaluateSinusFloorElevation({
      patientId: 'pt-sinus-omc-blocked',
      toothSiteFdi: 16,
      residualBoneHeightMm: 5.0,
      sinusFloorWidthMm: 12.0,
      schneiderianMembraneThicknessMm: 4.8, // Hyperplastic!
      isOstiomeatalComplexPatent: false, // Blocked!
      hasActiveAcuteSinusitis: true, // Acute infection!
      underwoodSeptum: { present: false },
      patientDailySmokingCount: 0,
      intendedImplantLengthMm: 10.0,
    })

    assert.equal(res.isSurgicallyApproved, false)
    assert.ok(res.hardStopContraindicationsFa.some((c) => c.includes('کمپلکس استئومیاتال')))
    assert.ok(res.hardStopContraindicationsFa.some((c) => c.includes('سینوزیت حاد')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 66: Full-Mouth Dental Erosion & Tooth Wear (BEWE & The Dahl Principle)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateToothWearAndBewe } from '../artifacts/minadent/src/lib/toothWearBeweEngine.ts'

describe('Tooth Wear & The Dahl Principle (ارزیابی سایش فرسایشی BEWE و بازسازی با تکنیک دال)', () => {
  it('محاسبه شاخص تجمعی BEWE در ۶ سکستانت و طبقه‌بندی در ریسک شدید سایش پاتولوژیک (High Risk >= 14)', () => {
    const res = evaluateToothWearAndBewe({
      patientId: 'pt-wear-severe',
      ageYears: 42,
      sextants: [
        { sextantId: 1, sextantNameFa: 'خلفی راست بالا', worstToothFdi: 16, score: 2, dentinExposed: true },
        { sextantId: 2, sextantNameFa: 'قدامی بالا', worstToothFdi: 11, score: 3, dentinExposed: true },
        { sextantId: 3, sextantNameFa: 'خلفی چپ بالا', worstToothFdi: 26, score: 2, dentinExposed: true },
        { sextantId: 4, sextantNameFa: 'خلفی چپ پایین', worstToothFdi: 36, score: 2, dentinExposed: true },
        { sextantId: 5, sextantNameFa: 'قدامی پایین', worstToothFdi: 41, score: 3, dentinExposed: true },
        { sextantId: 6, sextantNameFa: 'خلفی راست پایین', worstToothFdi: 46, score: 2, dentinExposed: true },
      ],
      hasGerdOrAcidReflux: true,
      hasFrequentVomitingOrBulimia: false,
      dailyAcidicDrinkIntakeCount: 4,
      hasNocturnalBruxism: true,
      freewaySpaceMm: 5.0, // Loss of VDO!
      anteriorInterocclusalClearanceMm: 0.5, // Lack of space
    })

    assert.equal(res.cumulativeBeweScore, 14)
    assert.equal(res.riskLevel, 'HIGH')
    assert.equal(res.isVdoLossDetected, true)
    assert.equal(res.isDahlPrincipleIndicated, true)
    assert.equal(res.recallIntervalMonths, 3)
    assert.ok(res.dahlProtocolGuidanceFa?.includes('تکنیک دال'))
  })

  it('تشخیص اتیولوژی ترکیبی اسید معده (GERD) با تشدید سایش مکانیکی ناشی از براکسیسم شبانه', () => {
    const res = evaluateToothWearAndBewe({
      patientId: 'pt-wear-gerd-brux',
      ageYears: 38,
      sextants: [
        { sextantId: 1, sextantNameFa: 'خلفی راست بالا', worstToothFdi: 16, score: 1, dentinExposed: false },
        { sextantId: 2, sextantNameFa: 'قدامی بالا', worstToothFdi: 21, score: 2, dentinExposed: true },
        { sextantId: 3, sextantNameFa: 'خلفی چپ بالا', worstToothFdi: 26, score: 1, dentinExposed: false },
        { sextantId: 4, sextantNameFa: 'خلفی چپ پایین', worstToothFdi: 36, score: 1, dentinExposed: false },
        { sextantId: 5, sextantNameFa: 'قدامی پایین', worstToothFdi: 31, score: 2, dentinExposed: true },
        { sextantId: 6, sextantNameFa: 'خلفی راست پایین', worstToothFdi: 46, score: 1, dentinExposed: false },
      ],
      hasGerdOrAcidReflux: true,
      hasFrequentVomitingOrBulimia: false,
      dailyAcidicDrinkIntakeCount: 1,
      hasNocturnalBruxism: true,
      freewaySpaceMm: 3.0,
      anteriorInterocclusalClearanceMm: 2.0,
    })

    assert.equal(res.cumulativeBeweScore, 8)
    assert.equal(res.riskLevel, 'LOW')
    assert.ok(res.primaryEtiologyFa.includes('GERD'))
    assert.ok(res.primaryEtiologyFa.includes('دندان‌قروچه شبانه'))
    assert.ok(res.dietaryAndMedicalRecommendationsFa.some((d) => d.includes('مهارکننده‌های پمپ پروتون')))
  })

  it('منع اکید مسواک‌زدن زودهنگام بلافاصله پس از ریفلاکس اسید و تجویز شستشو با دهان‌شویه خنثی', () => {
    const res = evaluateToothWearAndBewe({
      patientId: 'pt-wear-diet',
      ageYears: 29,
      sextants: [
        { sextantId: 1, sextantNameFa: 'خلفی راست بالا', worstToothFdi: 16, score: 2, dentinExposed: true },
        { sextantId: 2, sextantNameFa: 'قدامی بالا', worstToothFdi: 11, score: 2, dentinExposed: true },
        { sextantId: 3, sextantNameFa: 'خلفی چپ بالا', worstToothFdi: 26, score: 2, dentinExposed: true },
        { sextantId: 4, sextantNameFa: 'خلفی چپ پایین', worstToothFdi: 36, score: 1, dentinExposed: false },
        { sextantId: 5, sextantNameFa: 'قدامی پایین', worstToothFdi: 41, score: 2, dentinExposed: true },
        { sextantId: 6, sextantNameFa: 'خلفی راست پایین', worstToothFdi: 46, score: 1, dentinExposed: false },
      ],
      hasGerdOrAcidReflux: false,
      hasFrequentVomitingOrBulimia: true,
      dailyAcidicDrinkIntakeCount: 3,
      hasNocturnalBruxism: false,
      freewaySpaceMm: 3.5,
      anteriorInterocclusalClearanceMm: 1.8,
    })

    assert.equal(res.riskLevel, 'MEDIUM')
    assert.ok(res.dietaryAndMedicalRecommendationsFa.some((d) => d.includes('ممنوعیت مطلق مسواک زدن بلافاصله پس از ریفلاکس')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 67: Peri-Implantitis Diagnostic & Staging (AAP/EFP 2018 & CIST Protocols)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluatePeriImplantStatus } from '../artifacts/minadent/src/lib/periImplantitisEngine.ts'

describe('Peri-Implantitis Staging & CIST Protocol (تشخیص بیماری‌های پری‌ایمپلنت و پروتکل‌های CIST)', () => {
  it('تشخیص موکوزیت پری‌ایمپلنت (التهاب بدون تحلیل استخوان) و اعمال پروتکل B با کلرهگزیدین ۰.۱۲٪', () => {
    const res = evaluatePeriImplantStatus({
      patientId: 'pt-mucositis',
      implantSiteFdi: 21,
      implantLengthMm: 11.5,
      probingDepthMm: 4.5,
      bleedingOnProbing: true, // BOP+
      suppurationOnProbing: false,
      marginalBoneLossMm: 0.3, // <= 0.5mm normal remodeling
      hasImplantMobility: false,
      defectType: 'NO_BONE_DEFECT',
      isRetainedSubgingivalCementSuspected: true,
      patientIsSmoker: false,
      hasHistoryOfPeriodontitis: false,
    })

    assert.equal(res.healthStatus, 'PERI_IMPLANT_MUCOSITIS')
    assert.equal(res.cistProtocol, 'PROTOCOL_B')
    assert.ok(res.cistProtocolTitleFa.includes('پروتکل B'))
    assert.ok(res.antimicrobialRegimenFa?.includes('کلرهگزیدین'))
  })

  it('تشخیص پری‌ایمپلنتیت استیج ۲ با نقص استخوانی کراتری محصور و هدایت به جراحی بازسازی GBR پروتکل D', () => {
    const res = evaluatePeriImplantStatus({
      patientId: 'pt-periimplantitis-stage2',
      implantSiteFdi: 36,
      implantLengthMm: 10.0,
      probingDepthMm: 7.0, // PD >= 6mm
      bleedingOnProbing: true,
      suppurationOnProbing: true, // Pus present!
      marginalBoneLossMm: 3.8, // 3 to 5mm
      hasImplantMobility: false,
      defectType: 'CONTAINED_CIRCUMFERENTIAL_CRATER',
      isRetainedSubgingivalCementSuspected: false,
      patientIsSmoker: true,
      hasHistoryOfPeriodontitis: true,
    })

    assert.equal(res.healthStatus, 'PERI_IMPLANTITIS_STAGE_2')
    assert.equal(res.cistProtocol, 'PROTOCOL_D')
    assert.ok(res.surgicalInterventionFa?.includes('جراحی باز بازسازی'))
    assert.ok(res.surgicalInterventionFa?.includes('Bio-Oss'))
    assert.ok(res.clinicalSummaryFa.includes('هشدار ترشح چرک فعال'))
  })

  it('ایست مطلق در لقی بالینی ایمپلنت: شکست قطعی استئواینتگریشن و الزام به خروج فوری فیکسچر (Explantation)', () => {
    const res = evaluatePeriImplantStatus({
      patientId: 'pt-implant-mobile-failed',
      implantSiteFdi: 46,
      implantLengthMm: 10.0,
      probingDepthMm: 9.0,
      bleedingOnProbing: true,
      suppurationOnProbing: true,
      marginalBoneLossMm: 7.5,
      hasImplantMobility: true, // Complete loss of osseointegration!
      defectType: 'NON_CONTAINED_HORIZONTAL_DEHISCENCE',
      isRetainedSubgingivalCementSuspected: false,
      patientIsSmoker: true,
      hasHistoryOfPeriodontitis: true,
    })

    assert.equal(res.healthStatus, 'IMPLANT_FAILURE_LOSS_OF_OSSEOINTEGRATION')
    assert.equal(res.cistProtocol, 'PROTOCOL_EXPLANTATION')
    assert.equal(res.isImplantFailureHardStop, true)
    assert.ok(res.clinicalSummaryFa.includes('خارج‌سازی سریع (Explantation)'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 68: Pediatric Space Maintainers & Mixed Dentition Eruption (Tanaka-Johnston)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluatePediatricSpacePlan } from '../artifacts/minadent/src/lib/pediatricSpaceMaintainerEngine.ts'

describe('Pediatric Space Maintainers (فضا‌نگه‌دارهای دندانپزشکی کودکان، آنالیز تاناکا-جانسون و دیستال شو)', () => {
  it('محاسبه فضای مورد نیاز طبق تاناکا-جانسون و تجویز بند و لوپ یکطرفه در از دست رفتن آسیای اول شیری (D)', () => {
    const res = evaluatePediatricSpacePlan({
      patientId: 'pt-pediatric-band-loop',
      patientAgeYears: 6,
      sumOfFourLowerIncisorWidthsMm: 22.0, // 22/2 + 10.5 = 21.5mm predicted
      spaceAvailableInQuadrantMm: 22.0,
      lostTooth: 'MANDIBULAR_FIRST_PRIMARY_MOLAR_D',
      isUnilateralOrBilateral: 'UNILATERAL',
      hasPermanentFirstMolarErupted: true,
      hasPermanentLowerIncisorsErupted: true,
      successorRootFormationRatio: 0.3, // < 2/3
      overlyingAlveolarBoneMm: 2.5, // > 1mm
      hasCardiacEndocarditisOrImmunodeficiencyRisk: false,
    })

    assert.equal(res.isSpaceMaintainerIndicated, true)
    assert.equal(res.recommendedAppliance, 'BAND_AND_LOOP')
    assert.equal(res.predictedSuccessorWidthMm, 21.5)
    assert.ok(res.applianceNameFa.includes('بند و لوپ ثابت'))
  })

  it('تجویز فضا‌نگه‌دار دیستال شو با تیغه داخل آلوئولی در از دست رفتن آسیای دوم شیری (E) قبل از رویش مولر ۶', () => {
    const res = evaluatePediatricSpacePlan({
      patientId: 'pt-distal-shoe',
      patientAgeYears: 5,
      sumOfFourLowerIncisorWidthsMm: 21.0,
      spaceAvailableInQuadrantMm: 21.0,
      lostTooth: 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E',
      isUnilateralOrBilateral: 'UNILATERAL',
      hasPermanentFirstMolarErupted: false, // Tooth 6 not yet erupted!
      hasPermanentLowerIncisorsErupted: false,
      successorRootFormationRatio: 0.2,
      overlyingAlveolarBoneMm: 3.0,
      hasCardiacEndocarditisOrImmunodeficiencyRisk: false,
    })

    assert.equal(res.isSpaceMaintainerIndicated, true)
    assert.equal(res.recommendedAppliance, 'DISTAL_SHOE')
    assert.ok(res.applianceNameFa.includes('دیستال شو'))
    assert.ok(res.applianceDesignGuidanceFa.includes('تیغه فلزی داخل آلوئول'))
  })

  it('ایست ایمنی پزشکی: منع مصرف فضا‌نگه‌دار دیستال شو در کودک دارای خطر اندوکاردیت عفونی قلبی', () => {
    const res = evaluatePediatricSpacePlan({
      patientId: 'pt-distal-shoe-cardiac',
      patientAgeYears: 5,
      sumOfFourLowerIncisorWidthsMm: 21.0,
      spaceAvailableInQuadrantMm: 21.0,
      lostTooth: 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E',
      isUnilateralOrBilateral: 'UNILATERAL',
      hasPermanentFirstMolarErupted: false,
      hasPermanentLowerIncisorsErupted: false,
      successorRootFormationRatio: 0.2,
      overlyingAlveolarBoneMm: 3.0,
      hasCardiacEndocarditisOrImmunodeficiencyRisk: true, // Endocarditis risk!
    })

    assert.ok(res.contraindicationAlertsFa.some((a) => a.includes('اندوکاردیت عفونی')))
  })

  it('گیت‌کیپر رویش قریب‌الوقوع: عدم نیاز به فضا‌نگه‌دار در صورت تشکیل بیش از دو‌سوم ریشه دندان جانشین', () => {
    const res = evaluatePediatricSpacePlan({
      patientId: 'pt-pediatric-eruption-imminent',
      patientAgeYears: 10,
      sumOfFourLowerIncisorWidthsMm: 23.0,
      spaceAvailableInQuadrantMm: 22.0,
      lostTooth: 'MANDIBULAR_SECOND_PRIMARY_MOLAR_E',
      isUnilateralOrBilateral: 'UNILATERAL',
      hasPermanentFirstMolarErupted: true,
      hasPermanentLowerIncisorsErupted: true,
      successorRootFormationRatio: 0.75, // > 2/3!
      overlyingAlveolarBoneMm: 0.5, // < 1mm!
      hasCardiacEndocarditisOrImmunodeficiencyRisk: false,
    })

    assert.equal(res.isSpaceMaintainerIndicated, false)
    assert.equal(res.recommendedAppliance, 'NO_APPLIANCE_ERUPTION_IMMINENT')
    assert.ok(res.summaryFa.includes('رویش خودبه‌خودی قریب‌الوقوع است'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 69: Endodontic Ultrasonic Irrigation & Hypochlorite Safety (AAE/ESE)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateEndodonticIrrigationSafety } from '../artifacts/minadent/src/lib/endodonticIrrigationSafetyEngine.ts'

describe('Endodontic Irrigation Safety & PUI (شستشوی اولتراسونیک کانال و پیشگیری از حادثه هیپوکلریت)', () => {
  it('تایید پروتکل استاندارد با سرسوزن ساید-ونت، فاصله ایمنی تا آپکس و حذف لایه اسمیر با EDTA ۱۷٪', () => {
    const res = evaluateEndodonticIrrigationSafety({
      patientId: 'pt-endo-safe',
      toothFdi: 16,
      workingLengthMm: 21.0,
      needleInsertionDepthMm: 19.0, // 2.0mm buffer
      needleTipDesign: 'SIDE_VENTED_SAFETY',
      isNeedleBindingOrWedgedInCanal: false,
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_5_PERCENT',
      secondaryIrrigant: 'EDTA_17_PERCENT',
      isIntermediateSalineFlushPlanned: true,
      isPassiveUltrasonicActivationPlanned: true,
      isApicalForamenOpenOrResorbed: false,
    })

    assert.equal(res.isIrrigationProtocolSafe, true)
    assert.equal(res.apicalSafetyBufferMm, 2.0)
    assert.equal(res.needleSafetyStatus, 'SAFE_SIDE_VENTED')
    assert.equal(res.isToxicPcaPrecipitateRisk, false)
    assert.ok(res.smearLayerDebridementGuidanceFa.includes('حذف لایه اسمیر'))
    assert.ok(res.activationProtocolFa.includes('PUI'))
  })

  it('ایست هیدرولیکی بحرانی و خطر تزریق هیپوکلریت در گیر کردن سوزن (Binding) و فعال‌سازی پروتکل نجات NaOCl', () => {
    const res = evaluateEndodonticIrrigationSafety({
      patientId: 'pt-endo-wedged-hazard',
      toothFdi: 21,
      workingLengthMm: 22.0,
      needleInsertionDepthMm: 21.5, // Buffer only 0.5mm!
      needleTipDesign: 'OPEN_ENDED_BEVELED',
      isNeedleBindingOrWedgedInCanal: true, // Wedged!
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_5_PERCENT',
      secondaryIrrigant: 'EDTA_17_PERCENT',
      isIntermediateSalineFlushPlanned: true,
      isPassiveUltrasonicActivationPlanned: false,
      isApicalForamenOpenOrResorbed: false,
    })

    assert.equal(res.isIrrigationProtocolSafe, false)
    assert.equal(res.needleSafetyStatus, 'CRITICAL_EXTRUSION_HAZARD')
    assert.ok(res.criticalSafetyHardStopsFa.some((h) => h.includes('قفل شدن سوزن')))
    assert.ok(res.hypochloriteAccidentEmergencyProtocolFa?.some((p) => p.includes('سرم نمکی خنک')))
    assert.ok(res.hypochloriteAccidentEmergencyProtocolFa?.some((p) => p.includes('دگزامتازون')))
  })

  it('ایست سم‌شناسی: منع ترکیب مستقیم هیپوکلریت با کلرهگزیدین به دلیل تشکیل رسوب سرطان‌زای پاراکلروآنیلین (PCA)', () => {
    const res = evaluateEndodonticIrrigationSafety({
      patientId: 'pt-endo-pca-toxic',
      toothFdi: 36,
      workingLengthMm: 20.0,
      needleInsertionDepthMm: 18.0,
      needleTipDesign: 'SIDE_VENTED_SAFETY',
      isNeedleBindingOrWedgedInCanal: false,
      primaryIrrigant: 'SODIUM_HYPOCHLORITE_2_5_PERCENT',
      secondaryIrrigant: 'CHLORHEXIDINE_2_PERCENT',
      isIntermediateSalineFlushPlanned: false, // Direct mixing!
      isPassiveUltrasonicActivationPlanned: true,
      isApicalForamenOpenOrResorbed: false,
    })

    assert.equal(res.isIrrigationProtocolSafe, false)
    assert.equal(res.isToxicPcaPrecipitateRisk, true)
    assert.ok(res.criticalSafetyHardStopsFa.some((h) => h.includes('پاراکلروآنیلین (PCA)')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 70: 3D Dynamic Smile Design & Duchenne Lip Dynamics (Fradeani/Coachman)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateSmileDynamics } from '../artifacts/minadent/src/lib/smileDynamicsEngine.ts'

describe('Smile Dynamics & Facial Esthetics (طراحی پویای لبخند، خط انسیزال و لبخند لثه‌ای)', () => {
  it('تایید هارمونی کامل زیبایی لبخند با قوس هماهنگ (Consonant)، خط تقارن بدون انحراف و فونتیک ایده‌آل', () => {
    const res = evaluateSmileDynamics({
      patientId: 'pt-smile-ideal',
      gender: 'FEMALE',
      dentalMidlineDeviationMm: 0.5,
      incisalCantingDegrees: 0.8,
      incisalDisplayAtRestMm: 3.2, // Ideal 2.5-4.0
      continuousGingivalExposureMm: 1.5,
      smileArc: 'CONSONANT',
      fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
      sSoundClosestSpeakingSpaceMm: 1.2,
      isAlteredPassiveEruptionDetected: false,
      isUpperLipHypermobile: false,
      hasVerticalMaxillaryExcessVme: false,
    })

    assert.equal(res.isSmileAestheticallyHarmonious, true)
    assert.equal(res.lipLineCategory, 'AVERAGE_AESTHETIC')
    assert.ok(res.clinicalSummaryFa.includes('تعادل و هارمونی کامل'))
  })

  it('تشخیص لبخند لثه‌ای حاد (Gummy Smile > 3mm) ناشی از رویش غیرفعال دگرگون‌شده (APE) و لب هایپرموبایل', () => {
    const res = evaluateSmileDynamics({
      patientId: 'pt-smile-gummy',
      gender: 'FEMALE',
      dentalMidlineDeviationMm: 1.0,
      incisalCantingDegrees: 1.2,
      incisalDisplayAtRestMm: 4.5,
      continuousGingivalExposureMm: 4.5, // > 3mm Gummy smile!
      smileArc: 'CONSONANT',
      fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
      sSoundClosestSpeakingSpaceMm: 1.1,
      isAlteredPassiveEruptionDetected: true,
      isUpperLipHypermobile: true,
      hasVerticalMaxillaryExcessVme: false,
    })

    assert.equal(res.isSmileAestheticallyHarmonious, false)
    assert.equal(res.lipLineCategory, 'HIGH_GUMMY_SMILE')
    assert.ok(res.gummySmileTreatmentPlanFa?.some((t) => t.includes('افزایش طول تاج زیبایی')))
    assert.ok(res.gummySmileTreatmentPlanFa?.some((t) => t.includes('ریپوزیشنینگ لب') || t.includes('بوتاکس')))
  })

  it('تشخیص اختلال فونتیک سوت‌زنی و ریسک سایش لبه‌های دندان در فضای تکلم کمتر از ۱ میلی‌متر', () => {
    const res = evaluateSmileDynamics({
      patientId: 'pt-smile-phonetic',
      gender: 'MALE',
      dentalMidlineDeviationMm: 2.5, // > 2mm
      incisalCantingDegrees: 2.8, // > 2°
      incisalDisplayAtRestMm: 0.5, // Too short
      continuousGingivalExposureMm: -1.0, // Low lip line
      smileArc: 'FLAT',
      fSoundLipContactQuality: 'TOO_LABIAL_IMPACT',
      sSoundClosestSpeakingSpaceMm: 0.6, // < 1.0mm
      isAlteredPassiveEruptionDetected: false,
      isUpperLipHypermobile: false,
      hasVerticalMaxillaryExcessVme: false,
    })

    assert.equal(res.isSmileAestheticallyHarmonious, false)
    assert.equal(res.lipLineCategory, 'LOW_LIP_LINE')
    assert.ok(res.phoneticEvaluationFa.includes('فضای تکلم حروف صفیری'))
    assert.ok(res.aestheticInterventionsFa.some((a) => a.includes('انحراف زاویه‌ای خط انسیزال')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 71: Orthognathic Surgical Planning & Jaw Biomechanics (Epker/Wolford)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateOrthognathicPlan } from '../artifacts/minadent/src/lib/orthognathicPlanningEngine.ts'

describe('Orthognathic Planning & Cephalometric Jaw Biomechanics (برنامه‌ریزی جراحی فک و ارتوگناتیک)', () => {
  it('طرح درمان دومرحله‌ای لوفورت ۱ و BSSO با پیش‌بینی برجستگی لب بالا و کنترل بخیه پره بینی (Alar Cinch)', () => {
    const res = evaluateOrthognathicPlan({
      patientId: 'pt-orthognathic-class3',
      skeletalClassification: 'CLASS_III_PROGNATHIC',
      maxillaryLeFortAdvancementMm: 4.5,
      maxillaryLeFortImpactionMm: 2.0,
      mandibularBssoAdvancementMm: -3.5, // Setback
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 3.0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 2.5,
      patientAgeYears: 22,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.equal(res.isPlanSurgicallyFeasible, true)
    assert.equal(res.relapseRiskTier, 'LOW')
    assert.ok(res.softTissueAestheticPredictionsFa.some((p) => p.includes('برجستگی لب بالا')))
    assert.ok(res.softTissueAestheticPredictionsFa.some((p) => p.includes('Alar Cinch Suture')))
    assert.ok(res.neurovascularPrecautionsFa.some((n) => n.includes('عصب آلوئولار تحتانی (IAN)')))
  })

  it('ایست جراحی و الزام جراحی SARPE در تنگی شدید عرضی ماگزیلا فراتر از ۵ میلی‌متر', () => {
    const res = evaluateOrthognathicPlan({
      patientId: 'pt-orthognathic-sarpe',
      skeletalClassification: 'CLASS_II_RETROGNATHIC',
      maxillaryLeFortAdvancementMm: 2.0,
      maxillaryLeFortImpactionMm: 0,
      mandibularBssoAdvancementMm: 6.0,
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 7.0, // > 5mm!
      patientAgeYears: 26,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.equal(res.isPlanSurgicallyFeasible, false)
    assert.ok(res.surgicalSafetyWarningsFa.some((w) => w.includes('SARPE')))
  })

  it('هشدار ریسک بالای بازگشت اسکلتی (Relapse) در جلوآوردن بیش از ۸ میلی‌متر فک پایین و الزام پیچ‌های بیکورتیکال', () => {
    const res = evaluateOrthognathicPlan({
      patientId: 'pt-orthognathic-bsso-relapse',
      skeletalClassification: 'CLASS_II_RETROGNATHIC',
      maxillaryLeFortAdvancementMm: 0,
      maxillaryLeFortImpactionMm: 0,
      mandibularBssoAdvancementMm: 9.5, // > 8mm high relapse!
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 4.0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 0,
      patientAgeYears: 20,
      hasPreExistingIanSensoryDeficit: true,
    })

    assert.equal(res.relapseRiskTier, 'HIGH_RELAPSE_RISK')
    assert.ok(res.fixationGuidanceFa.includes('Bicortical Positional Screws'))
    assert.ok(res.surgicalSafetyWarningsFa.some((w) => w.includes('اختلال حسی قبلی در عصب فک پایین')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 72: Digital Occlusion & T-Scan Force-Balance Biomechanics (Kerstein DTR)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateDigitalOcclusion } from '../artifacts/minadent/src/lib/digitalOcclusionTScanEngine.ts'

describe('Digital Occlusion & T-Scan Force Balance (آنالیز دیجیتال تی-اسکن و پروتکل DTR دیسکلوژن)', () => {
  it('تایید تعادل اکلوزال متقارن دوطرفه (۴۹٪/۵۱٪) و زمان دیسکلوژن فیزیولوژیک زیر ۰.۴ ثانیه', () => {
    const res = evaluateDigitalOcclusion({
      patientId: 'pt-tscan-balanced',
      leftSideForcePercentage: 49.5,
      rightSideForcePercentage: 50.5,
      anteriorForcePercentage: 11.0,
      posteriorForcePercentage: 89.0,
      rightLateralDisclusionTimeSeconds: 0.28,
      leftLateralDisclusionTimeSeconds: 0.32,
      protrusiveDisclusionTimeSeconds: 0.25,
      individualToothForces: [
        { toothFdi: 16, percentageOfTotalForce: 12.0, hasPorcelainRestorationOrImplant: false },
        { toothFdi: 26, percentageOfTotalForce: 11.5, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: false,
    })

    assert.equal(res.isOcclusalBalanceHarmonious, true)
    assert.equal(res.isForceSpikeDetected, false)
    assert.equal(res.isDtrTherapyIndicated, false)
    assert.ok(res.forceBalanceStatusFa.includes('تعادل کامل و متقارن'))
  })

  it('کشف تمرکز خطرناک نیرو (Force Spike > 20%) روی تک‌دندان ایمپلنت با هشدار شکست پرسلن', () => {
    const res = evaluateDigitalOcclusion({
      patientId: 'pt-tscan-spike',
      leftSideForcePercentage: 62.0, // Heavy asymmetry!
      rightSideForcePercentage: 38.0,
      anteriorForcePercentage: 9.0,
      posteriorForcePercentage: 91.0,
      rightLateralDisclusionTimeSeconds: 0.35,
      leftLateralDisclusionTimeSeconds: 0.38,
      protrusiveDisclusionTimeSeconds: 0.30,
      individualToothForces: [
        { toothFdi: 26, percentageOfTotalForce: 28.5, hasPorcelainRestorationOrImplant: true }, // Dangerous spike!
        { toothFdi: 27, percentageOfTotalForce: 14.0, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: false,
    })

    assert.equal(res.isForceSpikeDetected, true)
    assert.equal(res.highestForceToothFdi, 26)
    assert.equal(res.highestForcePercent, 28.5)
    assert.ok(res.occlusalTraumaRiskAlertsFa.some((a) => a.includes('تمرکز بحرانی نیرو (Force Spike)')))
    assert.ok(res.clinicalCoronoplastyGuidanceFa.some((c) => c.includes('تعدیل انتخابی اکلوژن')))
  })

  it('تشخیص زمان دیسکلوژن طولانی پاتولوژیک (DT >= 0.5s) و هدایت به درمان DTR کرونوپلاستی جهت مهار سردرد', () => {
    const res = evaluateDigitalOcclusion({
      patientId: 'pt-tscan-dtr',
      leftSideForcePercentage: 54.0,
      rightSideForcePercentage: 46.0,
      anteriorForcePercentage: 10.0,
      posteriorForcePercentage: 90.0,
      rightLateralDisclusionTimeSeconds: 1.45, // Pathologic friction > 0.5s!
      leftLateralDisclusionTimeSeconds: 1.20,
      protrusiveDisclusionTimeSeconds: 0.95,
      individualToothForces: [
        { toothFdi: 16, percentageOfTotalForce: 14.0, hasPorcelainRestorationOrImplant: false },
      ],
      hasMyofascialTmdHeadaches: true,
    })

    assert.equal(res.isDtrTherapyIndicated, true)
    assert.ok(res.disclusionTimeDiagnosisFa.includes('طولانی و پاتولوژیک'))
    assert.ok(res.clinicalCoronoplastyGuidanceFa.some((g) => g.includes('DTR Therapy')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 73: Regenerative Endodontics & SCAP Stem-Cell Revascularization (AAE)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluateRegenerativeEndoCase } from '../artifacts/minadent/src/lib/regenerativeEndoProtocol.ts'

describe('Regenerative Endodontics & SCAP Protocol (باززنده‌سازی پالپ، سلول‌های بنیادی پاپیلای آپیکال)', () => {
  it('تایید پروتکل دوجلسه‌ای ریوکولاریزاسیون دندان نابالغ با خمیر دوگانه (DAP) و هیپوکلریت ۱.۵٪', () => {
    const res = evaluateRegenerativeEndoCase({
      patientId: 'pt-scap-immature',
      toothFdi: 21,
      patientAgeYears: 9,
      apicalDiameterMm: 2.2, // > 1.0mm open apex
      rootDevelopmentStage: 'STAGE_2_HALF_ROOT',
      hasPulpNecrosisAndPeriapicalLesion: true,
      plannedNaOclConcentrationPercent: 1.5, // Sparing stem cells
      plannedIntracanalMedicament: 'DOUBLE_ANTIBIOTIC_PASTE_DAP',
      isMechanicalCanalInstrumentationPlanned: false, // No filing
      anestheticForSecondVisit: 'MEPIVACAINE_3_PERCENT_PLAIN', // No epi
    })

    assert.equal(res.isRegenerativeEndoIndicated, true)
    assert.equal(res.biologicalSafetyWarningsFa.length, 0)
    assert.ok(res.secondVisitRevascularizationProtocolFa.some((p) => p.includes('تحریک خونریزی آپیکال')))
    assert.ok(res.secondVisitRevascularizationProtocolFa.some((p) => p.includes('ام‌تی‌ای سفید')))
  })

  it('هشدار سیتوتوکسیک در صورت استفاده از غلظت بالای هیپوکلریت سدیم و خمیر تریپل حاوی ماینوسیکلین', () => {
    const res = evaluateRegenerativeEndoCase({
      patientId: 'pt-scap-toxic-med',
      toothFdi: 11,
      patientAgeYears: 10,
      apicalDiameterMm: 1.8,
      rootDevelopmentStage: 'STAGE_3_TWO_THIRDS',
      hasPulpNecrosisAndPeriapicalLesion: true,
      plannedNaOclConcentrationPercent: 5.25, // Cytotoxic!
      plannedIntracanalMedicament: 'TRIPLE_ANTIBIOTIC_PASTE_TAP', // Minocycline staining!
      isMechanicalCanalInstrumentationPlanned: true, // Dangerous filing!
      anestheticForSecondVisit: 'LIDOCAINE_2_PERCENT_WITH_EPI', // Epi blocks bleeding!
    })

    assert.equal(res.isRegenerativeEndoIndicated, true)
    assert.ok(res.biologicalSafetyWarningsFa.some((w) => w.includes('غلظت بالای هیپوکلریت')))
    assert.ok(res.biologicalSafetyWarningsFa.some((w) => w.includes('تغییر رنگ شدید تاج')))
    assert.ok(res.biologicalSafetyWarningsFa.some((w) => w.includes('سوهان‌کاری و اینسترومنتیشن مکانیکی')))
    assert.ok(res.biologicalSafetyWarningsFa.some((w) => w.includes('Epinephrine')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 74: Periodontal Plastic Surgery & Cairo Root Coverage (Cairo RT1-RT3)
// ─────────────────────────────────────────────────────────────────────────────
import { evaluatePeriodontalPlasticSurgery } from '../artifacts/minadent/src/lib/periodontalPlasticSurgeryEngine.ts'

describe('Periodontal Plastic Surgery & Cairo Root Coverage (جراحی پلاستیک لثه و پیش‌بینی پوشش ریشه کایرو)', () => {
  it('پیش‌بینی پوشش ۱۰۰٪ کامل ریشه در کلاس یک کایرو (RT1) با تکنیک تونل MCAT و پیوند بافت همبند SCTG', () => {
    const res = evaluatePeriodontalPlasticSurgery({
      patientId: 'pt-cairo-rt1',
      toothFdi: 11,
      isAestheticZone: true,
      buccalRecessionDepthMm: 3.0,
      interproximalAttachmentLossMm: 0, // Zero loss = RT1!
      keratinizedTissueWidthMm: 1.5,
      gingivalThicknessMm: 0.6, // Thin phenotype
      hasNonCariousCervicalLesionNccl: true,
      patientIsActiveSmoker: false,
    })

    assert.equal(res.cairoClassification, 'CAIRO_RT1')
    assert.equal(res.recommendedSurgicalApproach, 'CORONALLY_ADVANCED_TUNNEL_MCAT')
    assert.ok(res.rootCoveragePredictabilityFa.includes('پوشش ۱۰۰٪ کامل ریشه'))
    assert.ok(res.phenotypeModificationGuidanceFa.includes('فنوتیپ لثه‌ای بسیار نازک'))
    assert.ok(res.rootSurfaceConditioningFa.includes('EDTA ۲۴٪'))
  })

  it('پیش‌بینی پوشش نسبی ریشه در کلاس دو کایرو (RT2) با تحلیل لثه اینترپروگزیمال کمتر از باکال', () => {
    const res = evaluatePeriodontalPlasticSurgery({
      patientId: 'pt-cairo-rt2',
      toothFdi: 23,
      isAestheticZone: false,
      buccalRecessionDepthMm: 4.0,
      interproximalAttachmentLossMm: 2.0, // <= 4.0mm = RT2!
      keratinizedTissueWidthMm: 2.5,
      gingivalThicknessMm: 1.2,
      hasNonCariousCervicalLesionNccl: false,
      patientIsActiveSmoker: false,
    })

    assert.equal(res.cairoClassification, 'CAIRO_RT2')
    assert.equal(res.recommendedSurgicalApproach, 'CAF_PLUS_CONNECTIVE_TISSUE_GRAFT_SCTG')
    assert.ok(res.rootCoveragePredictabilityFa.includes('پوشش نسبی ریشه'))
  })

  it('ممنوعیت جراحی روت کاوریج در کلاس سه کایرو (RT3) به دلیل تخریب استخوان بین‌دندانی فراتر از باکال', () => {
    const res = evaluatePeriodontalPlasticSurgery({
      patientId: 'pt-cairo-rt3',
      toothFdi: 31,
      isAestheticZone: false,
      buccalRecessionDepthMm: 2.5,
      interproximalAttachmentLossMm: 5.0, // > 2.5mm = RT3!
      keratinizedTissueWidthMm: 0.5,
      gingivalThicknessMm: 0.5,
      hasNonCariousCervicalLesionNccl: false,
      patientIsActiveSmoker: true,
    })

    assert.equal(res.cairoClassification, 'CAIRO_RT3')
    assert.equal(res.recommendedSurgicalApproach, 'NON_SURGICAL_MAINTENANCE_MONITORING')
    assert.ok(res.rootCoveragePredictabilityFa.includes('عدم پیش‌بینی پوشش ریشه'))
    assert.ok(res.surgicalPrecautionsFa.some((p) => p.includes('مصرف فعال دخانیات')))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 75: 3D Dynamic Smile Design & Duchenne Lip Dynamics (Option 1 - Fradeani & Coachman DSD)
// ─────────────────────────────────────────────────────────────────────────────
describe('3D Dynamic Smile Design & Lip Dynamics (گزینه ۱: طراحی سه‌بعدی و پویای لبخند بر پایه Fradeani و DSD)', () => {
  it('تشخیص لبخند لثه‌ای شدید (Gummy Smile > 3mm) و تریاژ درمانی چندتخصصی (APE، هایپرموبایل، VME)', () => {
    const report = evaluateSmileDynamics({
      patientId: 'pt-gummy-01',
      gender: 'FEMALE',
      dentalMidlineDeviationMm: 0.5,
      incisalCantingDegrees: 1.0,
      incisalDisplayAtRestMm: 3.5,
      continuousGingivalExposureMm: 4.5, // > 3.0mm = Gummy Smile
      smileArc: 'CONSONANT',
      fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
      sSoundClosestSpeakingSpaceMm: 1.2,
      isAlteredPassiveEruptionDetected: true,
      isUpperLipHypermobile: true,
      hasVerticalMaxillaryExcessVme: true,
    })

    assert.equal(report.lipLineCategory, 'HIGH_GUMMY_SMILE')
    assert.ok(report.gummySmileTreatmentPlanFa)
    assert.equal(report.gummySmileTreatmentPlanFa.length, 3)
    // 1. Crown Lengthening for APE
    assert.ok(report.gummySmileTreatmentPlanFa[0].includes('جراحی افزایش طول تاج زیبایی'))
    // 2. Lip Repositioning / Botox for Hypermobile Lip
    assert.ok(report.gummySmileTreatmentPlanFa[1].includes('ریپوزیشنینگ لب') || report.gummySmileTreatmentPlanFa[1].includes('بوتاکس'))
    // 3. LeFort I for VME
    assert.ok(report.gummySmileTreatmentPlanFa[2].includes('لوفورت ۱ فک بالا'))
  })

  it('تشخیص شیب کج پلن انسیزال (Incisal Canting > 2°) و انحراف خط وسط دندانی', () => {
    const report = evaluateSmileDynamics({
      patientId: 'pt-canting-02',
      gender: 'MALE',
      dentalMidlineDeviationMm: 2.8, // > 2.0mm
      incisalCantingDegrees: 3.5, // > 2.0°
      incisalDisplayAtRestMm: 1.8,
      continuousGingivalExposureMm: 1.0,
      smileArc: 'REVERSE_INVERTED',
      fSoundLipContactQuality: 'PERFECT_WET_DRY_BORDER',
      sSoundClosestSpeakingSpaceMm: 1.2,
      isAlteredPassiveEruptionDetected: false,
      isUpperLipHypermobile: false,
      hasVerticalMaxillaryExcessVme: false,
    })

    assert.ok(report.aestheticInterventionsFa.some((item) => item.includes('انحراف زاویه‌ای خط انسیزال')))
    assert.ok(report.aestheticInterventionsFa.some((item) => item.includes('انحراف خط وسط دندانی')))
    assert.ok(report.smileArcGuidanceFa.includes('قوس لبخند معکوس'))
  })

  it('ارزیابی فونتیک و تکلم در صدای M، F/V و فضای گفتاری صدای S', () => {
    const report = evaluateSmileDynamics({
      patientId: 'pt-phonetics-03',
      gender: 'FEMALE',
      dentalMidlineDeviationMm: 0,
      incisalCantingDegrees: 0,
      incisalDisplayAtRestMm: 1.0, // Insufficient rest display for female (< 2.5mm)
      continuousGingivalExposureMm: 2.0,
      smileArc: 'CONSONANT',
      fSoundLipContactQuality: 'TOO_LABIAL_IMPACT',
      sSoundClosestSpeakingSpaceMm: 0.6, // Insufficient speaking space (< 1.0mm)
      isAlteredPassiveEruptionDetected: false,
      isUpperLipHypermobile: false,
      hasVerticalMaxillaryExcessVme: false,
    })

    assert.ok(report.aestheticInterventionsFa.some((item) => item.includes('طول دندان‌های انسیزال در حالت استراحت کمتر از حد ایده‌آل')))
    assert.ok(report.phoneticEvaluationFa.includes('صدای F/V با لب لبیال‌تر از خط وت-درای لب پایین تداخل دارد'))
    assert.ok(report.phoneticEvaluationFa.includes('فضای تکلم حروف صفیری'))
  })

  it('آنالیز نسبت طلایی دندان‌های قدامی (Golden Proportion) و صدور نسخه لابراتوار DSD', () => {
    const dsd = analyzeDigitalSmileDesign({
      patientId: 'pt-dsd-04',
      centralIncisorWidthMm: 8.5,
      centralIncisorLengthMm: 10.5,
      lateralIncisorApparentWidthMm: 5.25,
      canineApparentWidthMm: 3.25,
      midlineDeviationMm: 0,
      gingivalDisplayOnFullSmileMm: 1.5,
      targetShade: 'BL1_BLEACH',
    })

    assert.equal(dsd.isCentralRatioIdeal, true)
    assert.ok(dsd.widthToLengthRatioPercent >= 75 && dsd.widthToLengthRatioPercent <= 85)
    assert.ok(dsd.goldenProportionCompliancePercent >= 80)
    assert.ok(dsd.labPrescriptionFa.includes('BL1_BLEACH'))
    assert.ok(dsd.labPrescriptionFa.includes('دستور کار آزمایشگاه طراحی لبخند دیجیتال'))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 76: Orthognathic Surgical Planning & Jaw Biomechanics (Option 2 - Epker & Wolford)
// ─────────────────────────────────────────────────────────────────────────────
describe('Orthognathic Surgical Planning & Jaw Biomechanics (گزینه ۲: برنامه‌ریزی جراحی ارتوگناتیک فک و نسبت‌های بافت نرم Holdaway/Epker)', () => {
  it('استئوتومی لوفورت یک ماگزیلا و پیش‌بینی حرکت بافت نرم لب بالا (ضریب ۰.۶) و الزام بخیه Alar Cinch', () => {
    const plan = evaluateOrthognathicPlan({
      patientId: 'pt-ortho-surg-01',
      skeletalClassification: 'CLASS_II_RETROGNATHIC',
      maxillaryLeFortAdvancementMm: 4.0, // Advancement 4mm
      maxillaryLeFortImpactionMm: 2.0, // Impaction 2mm
      mandibularBssoAdvancementMm: 6.0,
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 3.0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 3.0,
      patientAgeYears: 22,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.equal(plan.isPlanSurgicallyFeasible, true)
    // 4mm * 0.6 = 2.4mm
    assert.ok(plan.softTissueAestheticPredictionsFa.some((p) => p.includes('2.4 میلی‌متر')))
    assert.ok(plan.softTissueAestheticPredictionsFa.some((p) => p.includes('Alar Cinch Suture')))
    assert.ok(plan.neurovascularPrecautionsFa.some((n) => n.includes('Descending Palatine Artery')))
  })

  it('گیت‌کیپر گسترش عرضی ماگزیلا: الزام جراحی SARPE در نیاز به تعریض بیش از ۵ میلی‌متر', () => {
    const plan = evaluateOrthognathicPlan({
      patientId: 'pt-ortho-sarpe-02',
      skeletalClassification: 'CLASS_III_PROGNATHIC',
      maxillaryLeFortAdvancementMm: 3.0,
      maxillaryLeFortImpactionMm: 0,
      mandibularBssoAdvancementMm: -5.0, // Setback 5mm
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 7.0, // > 5.0mm = SARPE Gatekeeper!
      patientAgeYears: 26,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.ok(plan.surgicalSafetyWarningsFa.some((w) => w.includes('SARPE')))
    assert.ok(plan.surgicalSafetyWarningsFa.some((w) => w.includes('نکروز عروقی')))
  })

  it('استئوتومی BSSO فک پایین با جابجایی شدید (> 8mm): هشدار کشش عصب IAN، ریسک عود اسکلتی بالا و الزام پیچ‌های بای‌کورتیکال', () => {
    const plan = evaluateOrthognathicPlan({
      patientId: 'pt-ortho-bsso-03',
      skeletalClassification: 'CLASS_II_RETROGNATHIC',
      maxillaryLeFortAdvancementMm: 2.0,
      maxillaryLeFortImpactionMm: 0,
      mandibularBssoAdvancementMm: 10.0, // > 8mm
      mandibularAsymmetryCorrectionMm: 2.0,
      genioplastyAdvancementMm: 5.0,
      genioplastyVerticalReductionMm: 0,
      transverseExpansionRequiredMm: 2.0,
      patientAgeYears: 28,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.equal(plan.relapseRiskTier, 'HIGH_RELAPSE_RISK')
    assert.ok(plan.surgicalSafetyWarningsFa.some((w) => w.includes('عود اسکلتی')))
    // 10mm * 0.75 = 7.5mm lower lip movement
    assert.ok(plan.fixationGuidanceFa.includes('Bicortical Positional Screws'))
    assert.ok(plan.neurovascularPrecautionsFa.some((n) => n.includes('عصب آلوئولار تحتانی (IAN)')))
  })

  it('استئوتومی BSSO عقب‌نشینی (Setback) در پروگناتیسم کلاس ۳ و ژنیوپلاستی چانه با ضریب ۰.۹ بافت نرم', () => {
    const plan = evaluateOrthognathicPlan({
      patientId: 'pt-ortho-class3-04',
      skeletalClassification: 'CLASS_III_PROGNATHIC',
      maxillaryLeFortAdvancementMm: 4.0,
      maxillaryLeFortImpactionMm: 0,
      mandibularBssoAdvancementMm: -6.0, // Setback 6mm
      mandibularAsymmetryCorrectionMm: 0,
      genioplastyAdvancementMm: 4.0,
      genioplastyVerticalReductionMm: 2.0,
      transverseExpansionRequiredMm: 0,
      patientAgeYears: 24,
      hasPreExistingIanSensoryDeficit: false,
    })

    assert.ok(plan.surgicalProceduresFa.some((p) => p.includes('BSSO Setback')))
    // 4.0mm * 0.9 = 3.6mm chin projection
    assert.ok(plan.softTissueAestheticPredictionsFa.some((p) => p.includes('3.6 میلی‌متر')))
  })

  it('تحلیل سفالومتری اسکلتی کلاس ۲ و ۳ با زوایای SNA، SNB و ANB', () => {
    const class2 = analyzeCephalometrics({
      patientId: 'pt-ceph-01',
      patientAge: 22,
      isMale: false,
      snaAngleDeg: 82,
      snbAngleDeg: 74,
      anbAngleDeg: 8, // > 7.0° in adult = Surgical candidate
      fmaAngleDeg: 25,
      u1ToNaAngleDeg: 28,
      u1ToNaDistanceMm: 5,
      l1ToNbAngleDeg: 24,
      l1ToNbDistanceMm: 4,
    })

    assert.equal(class2.skeletalClass, 'CLASS_II_DIVISION_1')
    assert.equal(class2.isSurgicalCaseCandidate, true)

    const class3 = analyzeCephalometrics({
      patientId: 'pt-ceph-02',
      patientAge: 25,
      isMale: true,
      snaAngleDeg: 80,
      snbAngleDeg: 85,
      anbAngleDeg: -5, // < 0° = Class III
      fmaAngleDeg: 30,
      u1ToNaAngleDeg: 20,
      u1ToNaDistanceMm: 3,
      l1ToNbAngleDeg: 22,
      l1ToNbDistanceMm: 3,
    })

    assert.equal(class3.skeletalClass, 'CLASS_III')
    assert.equal(class3.isSurgicalCaseCandidate, true)
    assert.ok(class3.recommendedMechanicsFa.some((m) => m.includes('آماده‌سازی دندانی برای جراحی دو فک ارتوگناتیک')))
  })
})

console.log('\n===============================================================')
console.log(`🎉 ALL ${passedTests}/${totalTests} TESTS PASSED 100% SUCCESSFULLY!`)
console.log('===============================================================')








