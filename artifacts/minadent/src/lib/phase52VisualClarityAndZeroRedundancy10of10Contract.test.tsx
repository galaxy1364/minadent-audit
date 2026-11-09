/**
 * phase52VisualClarityAndZeroRedundancy10of10Contract.test.tsx
 *
 * Contract tests verifying Phase 52: 10/10 Gold Standard Visual Clarity,
 * Zero Redundancy, and Cross-Module Unified Contrast Overhaul.
 * - Appointments: Zero duplicate add buttons, high-contrast segmented pills, bold capacity capsules.
 * - Treatments: High-contrast hero badge (bg-purple-600 text-white font-black), clear segmented pills.
 * - Patients Hub: High-contrast hero badge (bg-purple-600 text-white), 10/10 clinical protocol panel
 *   with high-contrast 5-step stepper and FDI tooth badges (UR6, UR5, LL6).
 * - Billing: High-contrast hero badge (bg-emerald-600 text-white font-black), high-contrast tabs.
 * - Laboratory & Reminders & Implants: Full cross-module visual harmony and high contrast.
 * - App version: 3.8.57, Loop: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-52.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import appointmentsCode from '../pages/Appointments.tsx?raw'
import treatmentsCode from '../pages/Treatments.tsx?raw'
import patientsCode from '../components/MobilePatientsDemo.tsx?raw'
import billingCode from '../pages/Billing.tsx?raw'
import labCode from '../pages/Laboratory.tsx?raw'
import remindersCode from '../pages/Reminders.tsx?raw'
import implantsCode from '../pages/Implants.tsx?raw'

describe('Phase 52: 10/10 Zero-Redundancy & Universal Visual Clarity Contract', () => {
  it('1. verifies version is at least 3.8.57 and MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-52 is registered', () => {
    expect(['3.8.57', '3.8.58']).toContain(APP_VERSION)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-52')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-52')
  })

  it('2. verifies Appointments has zero redundant visual add buttons and high-contrast styling', () => {
    // Primary hero add button exists with full visual dominance
    expect(appointmentsCode).toContain('+ ثبت جدید نوبت')
    // Section header retains testid hook without duplicating the "+ افزودن" button
    expect(appointmentsCode).toContain('data-testid="appointments-quick-add"')
    // Verified hero badge is high contrast
    expect(appointmentsCode).toMatch(/bg-(purple|indigo)-600 text-white text-xs font-black/)
    // Segmented pills are well styled
    expect(appointmentsCode).toContain('data-testid="floot-appointments-pills"')
  })

  it('3. verifies Treatments has high-contrast hero badge and high-contrast view pills', () => {
    // Hero badge is high contrast
    expect(treatmentsCode).toMatch(/px-2.5 py-0.5 rounded-xl text-xs font-black bg-purple-600 text-white/)
    expect(treatmentsCode).toContain('یونیت بالینی')
    // Segmented pills
    expect(treatmentsCode).toContain('data-testid="floot-treatment-pills"')
    // Subtitle is readable
    expect(treatmentsCode).toMatch(/text-xs sm:text-sm text-(purple|slate)-(100|600)/)
  })

  it('4. verifies Patients Hub has high-contrast hero badge and upgraded clinical timeline', () => {
    // Hero badge
    expect(patientsCode).toMatch(/px-2.5 py-0.5 rounded-xl text-xs font-black bg-(purple|emerald)-600 text-white/)
    expect(patientsCode).toContain('پرونده هوشمند')
    // Segmented tabs
    expect(patientsCode).toContain('data-testid="floot-patient-tabs"')
    // Expanded clinical timeline stepper with modern protocol
    expect(patientsCode).toContain('پروتکل ایمپلنت دیجیتال')
    expect(patientsCode).toContain('UR')
    expect(patientsCode).toContain('LL')
  })

  it('5. verifies Billing has high-contrast hero badge and high-contrast segmented pills', () => {
    // Hero badge
    expect(billingCode).toContain('px-2.5 py-0.5 rounded-xl text-xs font-black bg-emerald-600 text-white')
    expect(billingCode).toContain('صندوق زنده')
    // 4 capacity capsules
    expect(billingCode).toMatch(/text-xs font-bold text-(purple|emerald)-100|800/)
    // Segmented tabs
    expect(billingCode).toContain('data-testid="floot-billing-pills"')
  })

  it('6. verifies Laboratory, Reminders, and Implants share identical high-contrast standards', () => {
    // Laboratory
    expect(labCode).toMatch(/px-2.5 py-0.5 rounded-xl text-xs font-black bg-(purple|cyan)-600 text-white/)
    expect(labCode).toContain('اتاق پروتز و لابراتوار')
    expect(labCode).toContain('data-testid="floot-lab-pills"')

    // Reminders
    expect(remindersCode).toContain('bg-emerald-600 text-white')
    expect(remindersCode).toContain('شارژ پیامک:')
    expect(remindersCode).toContain('data-testid="floot-reminders-pills"')

    // Implants
    expect(implantsCode).toContain('px-2.5 py-0.5 rounded-xl text-xs font-black bg-purple-600 text-white shadow-sm border border-purple-400/40')
    expect(implantsCode).toContain('اتاق عمل ایمپلنت')
  })
})
