/**
 * enterprisePhases.test.ts — Comprehensive Verification of Enterprise Phases A, B, and C:
 * 1. Headless Theme System & Complete Visual Decoupling.
 * 2. Persian AI Voice Announcer & Operatory Speech Engine.
 * 3. Multi-Tenant Clinic Isolation & PHI/PII Redaction.
 * 4. Chairside Hotkeys & Ergonomic Keyboard Navigation.
 */

import { describe, it, expect } from 'vitest'
import {
  CLINICAL_THEMES,
  applyTheme,
  getActiveTheme,
} from './themeSystem'
import {
  getVoiceSettings,
  setVoiceSettings,
  voiceAnnouncer,
} from './clinicalVoiceAnnouncer'
import {
  validateTenantIsolation,
  filterByTenant,
  maskPhoneNumber,
  maskNationalId,
  DEFAULT_CLINIC_ID,
} from './tenantSecurity'
import {
  resolveOperatoryAction,
} from './operatoryHotkeys'
import { calcPatientBalance } from './finance'

describe('PHASE A: Headless Theme System & Visual Decoupling', () => {
  it('سیستم دارای پالت‌های تم بالینی مستقل (کلاسیک، زمردی، بنفش، دارک یونیت) است', () => {
    expect(CLINICAL_THEMES['classic-blue']).toBeDefined()
    expect(CLINICAL_THEMES['emerald-health']).toBeDefined()
    expect(CLINICAL_THEMES['violet-prestige']).toBeDefined()
    expect(CLINICAL_THEMES['modern-dark']).toBeDefined()
  })

  it('تغییر تم به مدرن دارک کلاس‌های رنگی و دارک مود را به درستی ست می‌کند', () => {
    const theme = applyTheme('modern-dark')
    expect(theme.mode).toBe('dark')
    expect(theme.background).toBe('#0b0f19')
    expect(theme.primary).toBe('#38bdf8')
  })

  it('اصل تفکیک بصری: تغییر تم هیچ تاثیری بر محاسبات مالی و تراز بیمار ندارد', () => {
    const treatments = [{ id: 't1', patient_id: 'p1', total_price: 20_000_000, status: 'completed' }]
    const payments = [{ id: 'pay1', patient_id: 'p1', amount: 8_000_000, status: 'completed' }]

    // محاسبه در تم آبی
    applyTheme('classic-blue')
    const balBlue = calcPatientBalance(payments as any, treatments as any, [])

    // تغییر تم به تم تاریک
    applyTheme('modern-dark')
    const balDark = calcPatientBalance(payments as any, treatments as any, [])

    // تغییر تم به تم بنفش
    applyTheme('violet-prestige')
    const balViolet = calcPatientBalance(payments as any, treatments as any, [])

    expect(balBlue.balance).toBe(12_000_000)
    expect(balDark.balance).toBe(12_000_000)
    expect(balViolet.balance).toBe(12_000_000)
    expect(balBlue.paid).toBe(8_000_000)
  })
})

describe('PHASE A: Persian Voice & Clinical Speech Engine', () => {
  it('تنظیمات سرعت، فرکانس و وضعیت فعال بودن صوت فارسی به درستی ذخیره می‌شود', () => {
    const updated = setVoiceSettings({ rate: 1.1, volume: 0.9, enabled: true })
    expect(updated.rate).toBe(1.1)
    expect(updated.volume).toBe(0.9)
    expect(updated.enabled).toBe(true)
  })

  it('متن فراخوان صوتی بیمار به یونیت حاوی فرمول استاندارد فارسی است', () => {
    let capturedText = ''
    const originalSpeak = voiceAnnouncer.speak.bind(voiceAnnouncer)
    voiceAnnouncer.speak = (text: string) => {
      capturedText = text
      return true
    }

    voiceAnnouncer.callPatientToUnit('علیرضا حسینی', 3)
    expect(capturedText).toContain('بیمار محترم علیرضا حسینی')
    expect(capturedText).toContain('یونیت شماره ۳')

    voiceAnnouncer.speak = originalSpeak
  })

  it('اعلان صوتی هشدارهای بالینی با پیشوند اخطار رسمی ارسال می‌شود', () => {
    let capturedText = ''
    const originalSpeak = voiceAnnouncer.speak.bind(voiceAnnouncer)
    voiceAnnouncer.speak = (text: string) => {
      capturedText = text
      return true
    }

    voiceAnnouncer.announceClinicalAlert('حساسیت به پنی‌سیلین', 'خطر آنافیلاکسی')
    expect(capturedText).toContain('هشدار بالینی')
    expect(capturedText).toContain('حساسیت به پنی‌سیلین')

    voiceAnnouncer.speak = originalSpeak
  })
})

describe('PHASE B: Multi-Tenant Isolation & PHI/PII Privacy Protection', () => {
  it('رکورد با شناسه کلینیک صحیح تایید می‌شود', () => {
    const record = { id: 'r1', clinic_id: DEFAULT_CLINIC_ID, name: 'بیمار تستی' }
    const res = validateTenantIsolation(record, DEFAULT_CLINIC_ID)
    expect(res.valid).toBe(true)
  })

  it('نشت اطلاعات چندمستأجره: تلاش برای دسترسی به دیتای کلینیک دیگر مسدود می‌شود', () => {
    const foreignRecord = { id: 'r2', clinic_id: 'foreign-clinic-999', name: 'بیمار خارجی' }
    const res = validateTenantIsolation(foreignRecord, DEFAULT_CLINIC_ID)
    expect(res.valid).toBe(false)
    expect(res.error).toContain('تداخل امنیتی چندمستأجره')
  })

  it('فیلتر ایمن آرایه رکوردها بر اساس کلینیک فعال', () => {
    const list = [
      { id: '1', clinic_id: DEFAULT_CLINIC_ID },
      { id: '2', clinic_id: 'other-clinic' },
      { id: '3', clinic_id: DEFAULT_CLINIC_ID },
    ]
    const filtered = filterByTenant(list, DEFAULT_CLINIC_ID)
    expect(filtered.length).toBe(2)
    expect(filtered.every((r) => r.clinic_id === DEFAULT_CLINIC_ID)).toBe(true)
  })

  it('ماسک‌گذاری شماره تلفن همراه بیمار جهت رعایت محرمانگی HIPAA/GDPR', () => {
    const masked = maskPhoneNumber('09123456789')
    expect(masked).toBe('0912***6789')
  })

  it('ماسک‌گذاری کد ملی بیمار جهت حفاظت از هویت در گزارش‌ها و لاگ‌ها', () => {
    const masked = maskNationalId('0012345678')
    expect(masked).toBe('001****678')
  })
})

describe('PHASE C: Chairside Hotkeys & Accessible Keyboard Ergonomics', () => {
  it('کلید F2 یا Alt+P عملگر جستجوی پرونده بیمار را برمی‌گرداند', () => {
    const eventF2 = { key: 'F2' } as KeyboardEvent
    expect(resolveOperatoryAction(eventF2)).toBe('search_patient')

    const eventAltP = { key: 'p', altKey: true } as KeyboardEvent
    expect(resolveOperatoryAction(eventAltP)).toBe('search_patient')
  })

  it('کلید F3 یا Alt+N عملگر ثبت نوبت جدید را فعال می‌کند', () => {
    const eventF3 = { key: 'F3' } as KeyboardEvent
    expect(resolveOperatoryAction(eventF3)).toBe('new_appointment')

    const eventAltN = { key: 'n', altKey: true } as KeyboardEvent
    expect(resolveOperatoryAction(eventAltN)).toBe('new_appointment')
  })

  it('کلید F4 یا Alt+T عملگر ثبت درمان دندانپزشکی را برمی‌گرداند', () => {
    const eventF4 = { key: 'F4' } as KeyboardEvent
    expect(resolveOperatoryAction(eventF4)).toBe('new_treatment')

    const eventAltT = { key: 't', altKey: true } as KeyboardEvent
    expect(resolveOperatoryAction(eventAltT)).toBe('new_treatment')
  })

  it('کلید F6 یا Alt+V عملگر اعلان صوتی سوابق بالینی را فعال می‌کند', () => {
    const eventF6 = { key: 'F6' } as KeyboardEvent
    expect(resolveOperatoryAction(eventF6)).toBe('voice_alerts')
  })

  it('کلید F8 یا Alt+C عملگر فراخوان صوتی بیمار را برمی‌گرداند', () => {
    const eventF8 = { key: 'F8' } as KeyboardEvent
    expect(resolveOperatoryAction(eventF8)).toBe('call_patient')
  })

  it('کلید Escape عملگر انصراف و بستن را برمی‌گرداند', () => {
    const eventEsc = { key: 'Escape' } as KeyboardEvent
    expect(resolveOperatoryAction(eventEsc)).toBe('escape_dismiss')
  })
})
