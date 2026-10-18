/**
 * remindersAdvanced.test.ts — Unit tests for Ultra-Advanced Reminders System
 *
 * Covers:
 * 1. Bounced Cheque Urgent Alerts (Priority 1)
 * 2. Transferred / Spent Cheques Follow-up (Priority 2/5)
 * 3. Guarantee Cheque Release upon Treatment Settlement (Priority 1)
 * 4. Overdue Installments with Exact Delay Days
 * 5. No-Show Appointment Tracking within 7 Days
 * 6. Multi-level Urgency Sorting
 */
import { describe, it, expect } from 'vitest'
import {
  aggregateChequeReminders,
  aggregateInstallmentReminders,
  aggregateAppointmentReminders,
  sortAggregatedReminders,
  computeDaysLeft,
  type AggregatedReminder
} from './remindersAggregator'
import type { Cheque, Treatment } from '../types'

describe('Ultra-Advanced Cheque Reminders (یادآوری‌های فوق پیشرفته چک)', () => {
  const today = '2026-10-18'
  const mockPatientName = (id: string | null | undefined) => (id === 'pat-1' ? 'سارا محمدی' : 'بیمار تستی')

  it('چک برگشت‌خورده اولویت فوری ۱ دریافت می‌کند و حاوی پیامک اخطار است', () => {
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
        purpose: 'payment',
      },
    ] as unknown as Cheque[]

    const reminders = aggregateChequeReminders(cheques, [], [], [], mockPatientName, today)
    expect(reminders).toHaveLength(1)
    const item = reminders[0]
    expect(item.priority).toBe(1)
    expect(item.title).toContain('چک برگشت‌خورده')
    expect(item.title).toContain('784512')
    expect(item.smsTemplate).toContain('عدم وصول چک')
    expect(item.actionPath).toBe('/billing')
  })

  it('چک خرج‌شده به لابراتوار/پزشک مشخصات دریافت‌کننده را در عنوان و یادآوری نمایش می‌دهد', () => {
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
        purpose: 'payment',
      },
    ] as unknown as Cheque[]

    const reminders = aggregateChequeReminders(cheques, [], [], [], mockPatientName, today)
    expect(reminders).toHaveLength(1)
    const item = reminders[0]
    expect(item.title).toContain('چک خرج‌شده به لابراتوار دندان پویا (لابراتوار)')
    expect(item.daysLeft).toBe(2)
    expect(item.priority).toBe(2) // dl <= 3 -> priority 2
    expect(item.actionNeeded).toContain('پیگیری وصول چک واگذار شده به غیر')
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
    ] as unknown as Cheque[]

    const treatments = [
      {
        id: 't1',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        procedure_name: 'ارتودنسی کامل',
        patient_share: 40_000_000,
        total_price: 40_000_000,
        cost: 40_000_000,
        status: 'completed',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      },
    ] as unknown as Treatment[]

    const payments = [
      { patient_id: 'pat-1', amount: 40_000_000 },
    ]

    const installments = [
      { patient_id: 'pat-1', status: 'paid' },
    ]

    const reminders = aggregateChequeReminders(cheques, treatments, payments, installments, mockPatientName, today)
    expect(reminders).toHaveLength(1)
    const item = reminders[0]
    expect(item.priority).toBe(1)
    expect(item.title).toContain('استرداد چک ضمانت — تسویه کامل درمان بیمار')
    expect(item.smsTemplate).toContain('اصل چک ضمانت شما به شماره 554433 آماده تحویل می‌باشد')
    expect(item.actionNeeded).toContain('ثبت عودت لاشه چک ضمانت به بیمار')
  })

  it('چک ضمانتی که قبلاً مسترد شده است هیچ یادآوری تولید نمی‌کند', () => {
    const cheques = [
      {
        id: 'c-returned',
        clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        patient_id: 'pat-1',
        cheque_number: '112233',
        amount: 30_000_000,
        due_date: '2026-10-18',
        status: 'pending',
        purpose: 'guarantee',
        guarantee_status: 'returned',
      },
    ] as unknown as Cheque[]

    const reminders = aggregateChequeReminders(cheques, [], [], [], mockPatientName, today)
    expect(reminders).toHaveLength(0)
  })
})

describe('Installment Reminders (یادآوری اقساط و محاسبه تاخیر)', () => {
  const today = '2026-10-18'
  const mockPatientName = () => 'علیرضا حسینی'

  it('قسط معوق تاخیر روزانه دقیق و پیامک وصول بدهی تولید می‌کند', () => {
    const installments = [
      {
        id: 'inst-overdue',
        installment_number: 3,
        patient_id: 'pat-2',
        due_date: '2026-10-10', // 8 days overdue
        amount: 4_500_000,
        status: 'pending',
      },
    ]

    const reminders = aggregateInstallmentReminders(installments, mockPatientName, today)
    expect(reminders).toHaveLength(1)
    const item = reminders[0]
    expect(item.daysLeft).toBe(-8)
    expect(item.priority).toBe(2)
    expect(item.title).toContain('قسط شماره ۳')
    expect(item.title).toContain('۸ روز تاخیر در پرداخت')
    expect(item.smsTemplate).toContain('۸ روز تاخیر')
    expect(item.smsTemplate).toContain('۴,۵۰۰,۰۰۰ تومان')
  })

  it('قسط سررسید امروز عنوان سررسید امروز دارد', () => {
    const installments = [
      {
        id: 'inst-today',
        installment_number: 1,
        patient_id: 'pat-2',
        due_date: '2026-10-18',
        amount: 5_000_000,
        status: 'pending',
      },
    ]

    const reminders = aggregateInstallmentReminders(installments, mockPatientName, today)
    expect(reminders).toHaveLength(1)
    expect(reminders[0].daysLeft).toBe(0)
    expect(reminders[0].title).toContain('امروز')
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
    expect(reminders).toHaveLength(1)
    const item = reminders[0]
    expect(item.priority).toBe(3)
    expect(item.title).toContain('پیگیری عدم حضور در نوبت (No-Show)')
    expect(item.actionNeeded).toContain('هماهنگی و تعیین مجدد نوبت بیمار')
    expect(item.smsTemplate).toContain('نوبت ویزیت شما')
  })

  it('نوبت آینده امروز ساعت شروع را در عنوان دارد', () => {
    const appointments = [
      {
        id: 'appt-today-1',
        patient_id: 'pat-3',
        date: '2026-10-18',
        start_time: '18:00',
        status: 'confirmed',
      },
    ]

    const reminders = aggregateAppointmentReminders(appointments, mockPatientName, today)
    expect(reminders).toHaveLength(1)
    expect(reminders[0].daysLeft).toBe(0)
    expect(reminders[0].title).toContain('نوبت امروز ساعت ۱۸:۰۰')
  })
})

describe('Multi-Tier Urgency Sorting (مرتب‌سازی چندسطحی هوشمند)', () => {
  it('آیتم‌های اولویت ۱ (چک برگشتی و استرداد ضمانت) حتی در تاریخ‌های مختلف در بالاترین رده قرار می‌گیرند', () => {
    const items: AggregatedReminder[] = [
      {
        id: '3',
        category: 'appointment',
        title: 'نوبت آینده',
        patientName: 'بیمار ۳',
        dueDate: '2026-10-22',
        daysLeft: 4,
        priority: 6,
      },
      {
        id: '1',
        category: 'cheque',
        title: 'چک برگشتی',
        patientName: 'بیمار ۱',
        dueDate: '2026-10-15',
        daysLeft: -3,
        priority: 1,
      },
      {
        id: '2',
        category: 'installment',
        title: 'قسط امروز',
        patientName: 'بیمار ۲',
        dueDate: '2026-10-18',
        daysLeft: 0,
        priority: 2,
      },
    ]

    const sorted = sortAggregatedReminders(items)
    expect(sorted[0].id).toBe('1') // priority 1
    expect(sorted[1].id).toBe('2') // priority 2
    expect(sorted[2].id).toBe('3') // priority 6
  })
})
