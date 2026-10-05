import { describe, it, expect } from 'vitest'
import { normalizeEmail, normalizeIranPhone } from '../pages/Staff'
import { staffSaveMessage } from './staffSaveOutcome'

describe('normalizeEmail — پالایش و اعتبارسنجی جیمیل پرسنل', () => {
  it('حذف فواصل و حروف بزرگ', () => {
    expect(normalizeEmail('  User.Name@Gmail.Com  ')).toBe('user.name@gmail.com')
  })

  it('حذف کاراکترهای مخفی و نیم‌فاصله یونیکد فارسی (ZWNJ, LRM, RLM)', () => {
    // \u200C is ZWNJ, \u200E is LRM, \uFEFF is Byte Order Mark
    const messy = 'dr\u200C.ahmad\u200E@gmail\uFEFF.com'
    expect(normalizeEmail(messy)).toBe('dr.ahmad@gmail.com')
  })

  it('تبدیل ارقام فارسی و عربی به انگلیسی در نام کاربری ایمیل', () => {
    const persianDigits = 'doctor۱۲۳۴@gmail.com'
    expect(normalizeEmail(persianDigits)).toBe('doctor1234@gmail.com')
    const arabicDigits = 'clinic٤٥٦@yahoo.com'
    expect(normalizeEmail(arabicDigits)).toBe('clinic456@yahoo.com')
  })

  it('رشته خالی یا نامعتبر', () => {
    expect(normalizeEmail('')).toBe('')
  })
})

describe('normalizeIranPhone — استانداردسازی شماره‌های ایران به E.164', () => {
  it('تبدیل شماره محلی 09 به +989', () => {
    expect(normalizeIranPhone('09123456789')).toBe('+989123456789')
  })

  it('تبدیل ارقام فارسی شماره همراه', () => {
    expect(normalizeIranPhone('۰۹۱۲۳۴۵۶۷۸۹')).toBe('+989123456789')
  })

  it('حفظ شماره‌هایی که از قبل فرمت +98 دارند', () => {
    expect(normalizeIranPhone('+989123456789')).toBe('+989123456789')
  })

  it('تبدیل فرمت بدون مثبت 989', () => {
    expect(normalizeIranPhone('989123456789')).toBe('+989123456789')
  })
})

describe('تفکیک گزارش خطای ساخت اکانت', () => {
  it('وقتی هر دو بخش با موفقیت انجام شد توست سبز بازگردانده می‌شود', () => {
    const res = staffSaveMessage('created', 'created')
    expect(res.type).toBe('success')
    expect(res.text).toContain('پرسنل و حساب ورود با موفقیت ساخته شد')
  })

  it('وقتی ساخت حساب به علت خطای سرور با شکست مواجه شود پیام تفکیک‌شده شفاف است', () => {
    const res = staffSaveMessage('created', 'failed', 'این ایمیل از قبل یک حساب ورود دارد')
    expect(res.type).toBe('error')
    expect(res.text).toContain('پرسنل ثبت شد، ولی ساخت حساب ورود انجام نشد')
    expect(res.text).toContain('این ایمیل از قبل یک حساب ورود دارد')
  })
})
