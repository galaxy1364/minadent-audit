/**
 * clinicalSafety.test.ts — Comprehensive Verification of International Dental Standards:
 * 1. Clinical Procedure Contraindications & Medical Safety Hard-Stops (MRONJ, AHA, AAOMS).
 * 2. Informed Consent Legal Immutability & Digital Fingerprint Hash.
 * 3. American Dental Association (ADA) CDT Standard Procedure Mapping.
 * 4. OWASP Top 10 Web Application Security & Stored XSS Sanitization.
 * 5. WCAG 2.2 AA Modal Dialog Keyboard Focus Trapping & Accessibility.
 */

import { describe, it, expect } from 'vitest'
import { evaluateProcedureContraindications } from './procedureContraindications'
import {
  validateConsentModification,
  computeConsentIntegrityHash,
  isProcedureConsentRequired,
  type ConsentRecord,
} from './consentValidation'
import { findCdtCode, formatCdtLabel, CDT_PROCEDURES } from './cdtCodes'
import { sanitizeClinicalText, escapeHtml, containsMaliciousPayload } from './securitySanitizer'
import { handleModalKeyNavigation, getModalAriaProps } from './modalA11y'

describe('1. Clinical Procedure Contraindications & Medical Safety Hard-Stops', () => {
  it('MRONJ: بیمار با سابقه مصرف بیس‌فسفونات در جراحی کشیدن دندان با هشدار بحرانی مسدودکننده (Hard-Stop) متوقف می‌شود', () => {
    const patient = {
      id: 'pat-bis-1',
      bisphosphonate_use: true,
      medical_history: 'پوکی استخوان، مصرف آلندرونات هفتگی',
    }
    const alerts = evaluateProcedureContraindications('جراحی کشیدن دندان عقل نهفته', patient)
    expect(alerts.length).toBeGreaterThan(0)
    const mronj = alerts.find((a) => a.id === 'mronj-hard-stop')
    expect(mronj).toBeDefined()
    expect(mronj?.severity).toBe('critical')
    expect(mronj?.hardStop).toBe(true)
    expect(mronj?.riskDescription).toContain('نکروز استخوان فک')
  })

  it('خونریزی حاد: بیمار مصرف‌کننده وارفارین با INR > 3.0 در جراحی ایمپلنت با هارد استاپ مواجه می‌شود', () => {
    const patient = {
      id: 'pat-inr-high',
      anticoagulant_use: true,
      inr_value: 3.5,
      medications: 'وارفارین ۵ میلی‌گرم روزانه',
    }
    const alerts = evaluateProcedureContraindications('جراحی کاشت فیکسچر ایمپلنت', patient)
    const bleedingAlert = alerts.find((a) => a.id === 'anticoagulant-bleeding-risk')
    expect(bleedingAlert).toBeDefined()
    expect(bleedingAlert?.severity).toBe('critical')
    expect(bleedingAlert?.hardStop).toBe(true)
    expect(bleedingAlert?.clinicalGuideline).toContain('مشاوره با پزشک معالج قلب')
  })

  it('اندوکاردیت: بیمار با سابقه دریچه مصنوعی قلب موظف به رعایت پروتکل پروفیلاکسی AHA است', () => {
    const patient = {
      id: 'pat-cardiac',
      endocarditis_prophylaxis: true,
      allergies: 'پنی‌سیلین',
    }
    const alerts = evaluateProcedureContraindications('جرم‌گیری عمیق زیر لثه و تسطیح ریشه', patient)
    const endo = alerts.find((a) => a.id === 'endocarditis-prophylaxis-alert')
    expect(endo).toBeDefined()
    expect(endo?.severity).toBe('critical')
    expect(endo?.clinicalGuideline).toContain('کلیندامایسین ۶۰۰ میلی‌گرم یا آزیترومایسین')
  })

  it('وازوکانستریکتور: بیمار با فشار خون ۱۷۰/۱۰۵ از بی‌حسی دارای آدرنالین منع شده و مپیواکائین ساده پیشنهاد می‌شود', () => {
    const patient = {
      id: 'pat-htn',
      bp_systolic: 170,
      bp_diastolic: 105,
      medical_conditions: 'فشار خون بالای کنترل‌نشده',
    }
    const alerts = evaluateProcedureContraindications('جراحی دندان با بی‌حسی با آدرنالین', patient)
    const vaso = alerts.find((a) => a.id === 'vasoconstrictor-cardiac-alert')
    expect(vaso).toBeDefined()
    expect(vaso?.severity).toBe('critical')
    expect(vaso?.clinicalGuideline).toContain('مپیواکائین ۳٪ بدون آدرنالین')
  })

  it('بارداری: رادیوگرافی در سه‌ماهه اول بارداری با هارد استاپ احتیاطی ارگانوژنز مواجه می‌شود', () => {
    const patient = {
      id: 'pat-preg',
      pregnancy_trimester: 1,
    }
    const alerts = evaluateProcedureContraindications('رادیوگرافی پانورامیک OPG', patient)
    const preg = alerts.find((a) => a.id === 'pregnancy-radiography-precaution')
    expect(preg).toBeDefined()
    expect(preg?.severity).toBe('critical')
    expect(preg?.hardStop).toBe(true)
  })

  it('دیابت کنترل‌نشده (HbA1c = 8.8%) جراحی کاشت ایمپلنت را به دلیل خطر استئواینتگریشن مسدود می‌کند', () => {
    const patient = {
      id: 'pat-dm',
      diabetes_hba1c: 8.8,
    }
    const alerts = evaluateProcedureContraindications('کاشت فیکسچر ایمپلنت دندان', patient)
    const dm = alerts.find((a) => a.id === 'diabetes-osseointegration-risk')
    expect(dm).toBeDefined()
    expect(dm?.severity).toBe('critical')
    expect(dm?.hardStop).toBe(true)
  })
})

describe('2. Informed Consent Legal Immutability & Digital Integrity', () => {
  const signedConsent: ConsentRecord = {
    id: 'c-101',
    clinic_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    patient_id: 'pat-10',
    doctor_id: 'doc-1',
    treatment_description: 'جراحی خارج کردن دندان عقل نهفته فک پایین',
    risks: 'احتمال آسیب موقت یا دائم به عصب لبیال و لینگوال، خونریزی و تورم',
    notes: 'بیمار توضیحات شفاهی را به طور کامل دریافت نمود.',
    signed_by_patient: true,
    signature_data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
  }

  it('فرم رضایت‌نامه امضاشده توسط بیمار تحت هیچ شرایطی اجازه تغییر شرح درمان یا خطرات را نمی‌دهد', () => {
    const res = validateConsentModification(signedConsent, {
      treatment_description: 'جراحی دندان عقل و ایمپلنت همزمان',
    })
    expect(res.valid).toBe(false)
    expect(res.immutableBlocked).toBe(true)
    expect(res.error).toContain('فرم رضایت‌نامه قبلاً توسط بیمار امضا شده است')
  })

  it('فرم رضایت‌نامه امضا‌نشده اجازه به‌روزرسانی شرح و خطرات درمان را دارد', () => {
    const unsignedConsent = { ...signedConsent, signed_by_patient: false, signature_data: null }
    const res = validateConsentModification(unsignedConsent, {
      treatment_description: 'جراحی دندان عقل با پیوند استخوان',
    })
    expect(res.valid).toBe(true)
  })

  it('محاسبه هش یکتا (Digital Integrity Fingerprint) نسبت به تغییر هر یک از کاراکترهای رضایت‌نامه حساس است', () => {
    const hash1 = computeConsentIntegrityHash(signedConsent)
    expect(hash1.startsWith('MD-CONSENT-')).toBe(true)

    const tampered = { ...signedConsent, treatment_description: signedConsent.treatment_description + ' دستکاری' }
    const hash2 = computeConsentIntegrityHash(tampered)
    expect(hash1).not.toBe(hash2)
  })

  it('تشخیص خودکار رویه‌های درمانی نیازمند رضایت‌نامه کتبی الزامی (Mandatory Consent)', () => {
    expect(isProcedureConsentRequired('جراحی کاشت فیکسچر ایمپلنت')).toBe(true)
    expect(isProcedureConsentRequired('سینوس لیفت باز و پیوند استخوان')).toBe(true)
    expect(isProcedureConsentRequired('جراحی عقل نهفته در استخوان')).toBe(true)
    expect(isProcedureConsentRequired('معاینه ساده دهان و دندان')).toBe(false)
  })
})

describe('3. American Dental Association (ADA) CDT Standard Coding', () => {
  it('نگاشت صحیح رویه‌های دندانپزشکی فارسی به کدهای رسمی CDT', () => {
    const rct = findCdtCode('عصب‌کشی دندان مولار ۳ کانال')
    expect(rct?.code).toBe('D3330')
    expect(rct?.category).toBe('Endodontics')

    const implant = findCdtCode('جراحی کاشت فیکسچر ایمپلنت')
    expect(implant?.code).toBe('D6010')
    expect(implant?.category).toBe('Implant Services')

    const scaling = findCdtCode('جرم‌گیری و بروساژ دندان‌های دائمی')
    expect(scaling?.code).toBe('D1110')
    expect(scaling?.category).toBe('Preventive')

    const crown = findCdtCode('روکش تمام سرامیک زیرکونیا')
    expect(crown?.code).toBe('D2740')
    expect(crown?.category).toBe('Restorative')
  })

  it('پشتیبانی از جستجوی مستقیم کد CDT استاندارد', () => {
    const evalCode = findCdtCode('D0120')
    expect(evalCode?.persianTitle).toContain('معاینه دوره‌ای')
    expect(evalCode?.category).toBe('Diagnostic')
  })

  it('فرمت‌بندی برچسب رسمی با پیشوند کد CDT', () => {
    const label = formatCdtLabel('جراحی خارج کردن دندان عقل نهفته در استخوان (کامپلت بونی)')
    expect(label).toContain('D7240')
  })
})

describe('4. OWASP Top 10 Web Application Security & Stored XSS Prevention', () => {
  it('شناسایی و جلوگیری از تزریق تگ اسکریپت مخرب در یادداشت‌های بالینی', () => {
    const malicious = 'بیمار دارای درد شدید <script>alert("hacked")</script> در دندان ۱۶'
    expect(containsMaliciousPayload(malicious)).toBe(true)
    const cleaned = sanitizeClinicalText(malicious)
    expect(cleaned).not.toContain('<script>')
    expect(cleaned).not.toContain('alert')
    expect(cleaned).toBe('بیمار دارای درد شدید  در دندان ۱۶')
  })

  it('حذف ایونت هندلرهای جاوااسکریپت و پروتکل‌های ناامن (onerror, javascript:)', () => {
    const maliciousImg = '<img src="x" onerror="stealCookies()"/> دستور مصرف دارو'
    const cleaned = sanitizeClinicalText(maliciousImg)
    expect(cleaned).not.toContain('onerror')
    expect(cleaned).not.toContain('stealCookies')
    expect(cleaned).toContain('دستور مصرف دارو')
  })

  it('کدگذاری کاراکترهای ویژه HTML برای جلوگیری از HTML Breakout', () => {
    const raw = '<div class="test">"A & B"</div>'
    const escaped = escapeHtml(raw)
    expect(escaped).toBe('&lt;div class=&quot;test&quot;&gt;&quot;A &amp; B&quot;&lt;/div&gt;')
  })
})

describe('5. WCAG 2.2 AA Modal Dialog Keyboard Focus & Accessibility', () => {
  it('تولید ویژگی‌های استاندارد دسترسی‌پذیری WAI-ARIA برای دیالوگ‌های بالینی', () => {
    const props = getModalAriaProps(true, 'فرم ثبت درمان')
    expect(props.role).toBe('dialog')
    expect(props['aria-modal']).toBe(true)
    expect(props['aria-hidden']).toBe(false)
    expect(props['aria-label']).toBe('فرم ثبت درمان')
  })

  it('بستن دیالوگ با کلید Escape', () => {
    let closed = false
    const event = { key: 'Escape', preventDefault: () => {}, stopPropagation: () => {} } as unknown as KeyboardEvent
    handleModalKeyNavigation({} as HTMLElement, event, () => {
      closed = true
    })
    expect(closed).toBe(true)
  })
})
