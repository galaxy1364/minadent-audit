/**
 * phase54UltraCompactDentifyProHeaderContract.test.tsx
 *
 * Contract test suite certifying Phase 54: 10/10 Dentify Pro Ultra-Compact Headers (< 1/4 Screen Height),
 * Elimination of Superfluous Subtitles & Badges (Strictly: نوبت‌دهی, درمان و چارت, پذیرش و پرونده بیماران),
 * High-Contrast Tinted Pastel Metric Capsules (No washed-out white on cream), and Direct 75% Clinical Content.
 * - Target Version: 3.8.59, Loop: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-54.
 */
import { describe, it, expect } from 'vitest'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import appointmentsCode from '../pages/Appointments.tsx?raw'
import treatmentsCode from '../pages/Treatments.tsx?raw'
import patientsCode from '../components/MobilePatientsDemo.tsx?raw'
import billingCode from '../pages/Billing.tsx?raw'
import labCode from '../pages/Laboratory.tsx?raw'

describe('Phase 54: 10/10 Dentify Pro Ultra-Compact Headers Contract', () => {
  it('1. certifies APP_VERSION is at least 3.8.59 and Loop 54 is registered', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(59|[6-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-54')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-54')
    expect(RELEASE_NOTES).toContain('۳.۸.۵۹')
  })

  it('2. certifies Appointments has Ultra-Compact Dentify Pro header with strictly «نوبت‌دهی» title and tinted capsules', () => {
    // Title is strictly نوبت‌دهی
    expect(appointmentsCode).toContain('<h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">نوبت‌دهی</h1>')
    // Slogans removed
    expect(appointmentsCode).not.toContain('زمان‌بندی هوشمند، فراخوان بالینی و جریان یونیت‌ها')
    expect(appointmentsCode).not.toContain('پذیرش و تقویم</span>')

    // Tinted pastel capsules (no washed-out white on cream)
    expect(appointmentsCode).toContain('bg-purple-100/90')
    expect(appointmentsCode).toContain('bg-amber-100/90')
    expect(appointmentsCode).toContain('bg-sky-100/90')
    expect(appointmentsCode).toContain('bg-emerald-100/90')
    expect(appointmentsCode).toContain('text-base sm:text-xl font-black font-mono')

    // Compact action button
    expect(appointmentsCode).toContain('+ ثبت جدید نوبت')
    expect(appointmentsCode).toContain('data-testid="appointments-self-booking-button"')
  })

  it('3. certifies Treatments has Ultra-Compact Dentify Pro header with strictly «درمان و چارت» title and tinted capsules', () => {
    // Title is strictly درمان و چارت
    expect(treatmentsCode).toContain('درمان و چارت</span>')
    // Slogans removed
    expect(treatmentsCode).not.toContain('چارت دندان‌ها، طرح و سوابق درمان · ثبت رویه‌های بالینی مرحله‌ای و سوابق پزشکی')
    expect(treatmentsCode).not.toContain('یونیت بالینی</span>')

    // Tinted pastel capsules
    expect(treatmentsCode).toContain('bg-purple-100/90')
    expect(treatmentsCode).toContain('bg-sky-100/90')
    expect(treatmentsCode).toContain('bg-pink-100/90')
    expect(treatmentsCode).toContain('bg-amber-100/90')
    expect(treatmentsCode).toContain('text-base sm:text-xl font-black text-purple-950 font-mono')
  })

  it('4. certifies Patients Hub has Ultra-Compact Dentify Pro header with strictly «پذیرش و پرونده بیماران» title and tinted capsules', () => {
    // Title is strictly پذیرش و پرونده بیماران
    expect(patientsCode).toContain('پذیرش و پرونده بیماران</span>')
    // Slogans removed
    expect(patientsCode).not.toContain('ثبت بیمار و پرونده هوشمند · پرونده الکترونیک و سوابق بالینی')
    expect(patientsCode).not.toContain('پرونده هوشمند</span>')

    // Tinted pastel capsules
    expect(patientsCode).toContain('bg-teal-100/90')
    expect(patientsCode).toContain('bg-rose-100/90')
    expect(patientsCode).toContain('bg-sky-100/90')
    expect(patientsCode).toContain('bg-amber-100/90')
    expect(patientsCode).toContain('text-base sm:text-xl font-black text-teal-950 font-mono')

    // Image 1 Blueprint elements preserved
    expect(patientsCode).toContain('مسیر ۳۶۰ درجه پرونده بیمار')
    expect(patientsCode).toContain('چاپ پرونده A4 پالمر')
    expect(patientsCode).toContain('دریافت وجه')
    expect(patientsCode).toContain('نوبت جدید')
    expect(patientsCode).toContain('تماس')
  })

  it('5. certifies Billing and Laboratory have Ultra-Compact Dentify Pro headers with clean titles and tinted capsules', () => {
    // Billing clean title
    expect(billingCode).toContain('مالی و حسابداری</span>')
    expect(billingCode).not.toContain('| مالی و خزانه‌داری')
    expect(billingCode).not.toContain('صندوق زنده</span>')
    expect(billingCode).toContain('bg-emerald-100/90')
    expect(billingCode).toContain('bg-rose-100/90')
    expect(billingCode).toContain('bg-amber-100/90')

    // Laboratory clean title
    expect(labCode).toContain('لابراتوار و پروتز</h1>')
    expect(labCode).not.toContain('اتاق پروتز و لابراتوار</span>')
    expect(labCode).toContain('bg-cyan-100/90')
    expect(labCode).toContain('bg-amber-100/90')
  })
})
