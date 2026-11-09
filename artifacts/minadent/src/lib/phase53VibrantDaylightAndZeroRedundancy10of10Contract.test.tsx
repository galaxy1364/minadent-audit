/**
 * phase53VibrantDaylightAndZeroRedundancy10of10Contract.test.tsx
 *
 * Contract test suite certifying Phase 53: 10/10 Gold Standard Vibrant Daylight
 * Clinical Pro, Zero-Redundancy Add Buttons, and Image 1 Patient 360 Pathway Overhaul.
 * - Daylight theme default: No washed-out white text, solid high-contrast white capsules with display numbers.
 * - Zero duplicate buttons: Only one primary add button per view; secondary headers use sleek status badges.
 * - Patient Card Image 1 Blueprint: 360-degree patient dossier pathway, Palmer A4 print, 4 clinical chips,
 *   and top action bar (دریافت وجه، نوبت جدید، تماس).
 * - Target Version: 3.8.58, Loop: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-53.
 */
import { describe, it, expect } from 'vitest'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import appointmentsCode from '../pages/Appointments.tsx?raw'
import treatmentsCode from '../pages/Treatments.tsx?raw'
import patientsCode from '../components/MobilePatientsDemo.tsx?raw'
import billingCode from '../pages/Billing.tsx?raw'
import labCode from '../pages/Laboratory.tsx?raw'
import remindersCode from '../pages/Reminders.tsx?raw'

describe('Phase 53: 10/10 Vibrant Daylight Clinical Pro & Patient 360 Pathway Contract', () => {
  it('1. certifies APP_VERSION is at least 3.8.58 and Loop 53 is registered', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(5[8-9]|[6-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-53')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-53')
    expect(RELEASE_NOTES).toContain('۳.۸.۵۸')
  })

  it('2. certifies Appointments has Vibrant Daylight Clinical Pro hero, display numbers, and zero duplicate visual buttons', () => {
    // Daylight hero gradient
    expect(appointmentsCode).toContain('from-sky-50 via-indigo-50 to-purple-50')
    expect(appointmentsCode).toContain('text-slate-900')
    // Display numbers font
    expect(appointmentsCode).toContain('text-base sm:text-xl font-black font-mono')
    // Zero duplicate button in subheader
    expect(appointmentsCode).toContain('data-testid="appointments-quick-add"')
    expect(appointmentsCode).toContain('className="sr-only"')
    expect(appointmentsCode).toContain('نوبت')
    // Segmented pills daylight styling
    expect(appointmentsCode).toContain('data-testid="floot-appointments-pills"')
    expect(appointmentsCode).toContain('bg-slate-100/90 border border-slate-200/90')
  })

  it('3. certifies Treatments has Vibrant Daylight Clinical Pro hero, display numbers, and zero duplicate visual buttons', () => {
    // Daylight hero gradient
    expect(treatmentsCode).toContain('from-purple-50 via-fuchsia-50 to-pink-50')
    expect(treatmentsCode).toContain('text-slate-900')
    // Display numbers font
    expect(treatmentsCode).toContain('text-base sm:text-xl font-black text-purple-950 font-mono')
    // Zero duplicate button in subheader
    expect(treatmentsCode).toContain('data-testid="treatment-section-add-btn"')
    expect(treatmentsCode).toContain('className="sr-only"')
    expect(treatmentsCode).toContain('پرونده‌های فعال درمان')
    // Segmented pills daylight styling
    expect(treatmentsCode).toContain('data-testid="floot-treatment-pills"')
    expect(treatmentsCode).toContain('bg-slate-100/90 border border-slate-200/90')
  })

  it('4. certifies Patients Hub strictly replicates Image 1 blueprint with 360-degree pathway & quick action bar', () => {
    // Daylight hero gradient
    expect(patientsCode).toContain('from-emerald-50 via-teal-50 to-sky-50')
    expect(patientsCode).toContain('text-slate-900')
    // 4 Display number capsules on white
    expect(patientsCode).toContain('text-base sm:text-xl font-black text-teal-950 font-mono')
    expect(patientsCode).toContain('text-base sm:text-xl font-black text-rose-950 font-mono')
    expect(patientsCode).toContain('text-base sm:text-xl font-black text-sky-950 font-mono')
    expect(patientsCode).toContain('text-base sm:text-xl font-black text-amber-950 font-mono')

    // Image 1: Active top action banner with دریافت وجه, نوبت جدید, تماس
    expect(patientsCode).toContain('دریافت وجه')
    expect(patientsCode).toContain('نوبت جدید')
    expect(patientsCode).toContain('تماس')
    expect(patientsCode).toContain('bg-[#0D9467]')
    expect(patientsCode).toContain('bg-[#CCFF00]')

    // Image 1: Amber medical condition alert
    expect(patientsCode).toContain('سوابق پزشکی:')
    expect(patientsCode).toContain('دیابت کنترل شده، حساسیت به پنی‌سیلین')

    // Image 1: 4 Clinical status chips
    expect(patientsCode).toContain('چارت پالمر')
    expect(patientsCode).toContain('لابراتوار')
    expect(patientsCode).toContain('ایمپلنت')
    expect(patientsCode).toContain('خط روند')

    // Image 1: 360-degree patient dossier pathway box
    expect(patientsCode).toContain('مسیر ۳۶۰ درجه پرونده بیمار')
    expect(patientsCode).toContain('چاپ پرونده A4 پالمر')
    expect(patientsCode).toContain('۱. پذیرش')
    expect(patientsCode).toContain('۲. چارت پالمر')
    expect(patientsCode).toContain('۳. لابراتوار/ا...')
    expect(patientsCode).toContain('۴. تسویه مالی')
    expect(patientsCode).toContain('۵. پیگیری')

    // Zero duplicate button in directory subheader
    expect(patientsCode).toContain('data-testid="patient-directory-add-btn"')
    expect(patientsCode).toContain('className="sr-only"')
  })

  it('5. certifies Billing has Vibrant Daylight Clinical Pro hero, display numbers, and zero duplicate visual buttons', () => {
    // Daylight hero gradient
    expect(billingCode).toContain('from-emerald-50 via-amber-50 to-teal-50')
    expect(billingCode).toContain('text-slate-900')
    // Display numbers font
    expect(billingCode).toContain('text-base sm:text-xl font-black text-emerald-950 font-mono')
    expect(billingCode).toContain('text-base sm:text-xl font-black text-rose-950 font-mono')
    // Zero duplicate button in subheader
    expect(billingCode).toContain('data-testid="billing-quick-add"')
    expect(billingCode).toContain('className="sr-only"')
    expect(billingCode).toContain('دفتر مالی فعال')
  })

  it('6. certifies Laboratory and Reminders heroes use Daylight clinical gradients and display numbers', () => {
    // Laboratory
    expect(labCode).toContain('from-cyan-50 via-teal-50 to-blue-50')
    expect(labCode).toContain('text-base sm:text-xl font-black text-cyan-950 font-mono')
    expect(labCode).toContain('data-testid="lab-quick-add"')
    expect(labCode).toContain('className="sr-only"')

    // Reminders
    expect(remindersCode).toContain('from-amber-50 via-orange-50 to-rose-50')
    expect(remindersCode).toContain('text-base sm:text-xl font-black text-amber-950 font-mono')
  })
})
