import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { APP_VERSION, AUDIT_LOOP_PHASES, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

describe('Phase 49: Appointments Zero-Gap & 10/10 Enterprise Transformation Contract', () => {
  it('1. App version is bumped to 3.8.54 with Phase 49 loop active', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(5[4-9]|[6-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-49')
  })

  it('2. Appointments.tsx has zero top gap and Royal Purple Command Hero with 4 interactive capsules', () => {
    const apptsFile = path.resolve(__dirname, '../pages/Appointments.tsx')
    const content = fs.readFileSync(apptsFile, 'utf8')

    // Top container has zero top padding (pt-0) to snap directly under top header dock
    expect(content).toContain('pt-0')

    // Hero element and live capacity capsules
    expect(content).toContain('data-testid="floot-appointments-hero"')
    expect(content).toContain('data-testid="dentalcare-appointments-hero"')
    expect(content).toContain('کل نوبت‌ها')
    expect(content).toContain('در انتظار')
    expect(content).toContain('روی یونیت')
    expect(content).toContain('پایان درمان')

    // Integrated Self-Booking trigger
    expect(content).toContain('data-testid="appointments-self-booking-button"')
    expect(content).toContain('data-testid="appointments-self-booking-banner"')
  })

  it('3. Navigation pills and section header are unified with Royal Purple styling', () => {
    const apptsFile = path.resolve(__dirname, '../pages/Appointments.tsx')
    const content = fs.readFileSync(apptsFile, 'utf8')

    expect(content).toContain('data-testid="dentalcare-appointments-nav"')
    expect(content).toContain('data-testid="appointments-section-header"')
    expect(content).toContain('data-testid="appointments-quick-add"')
    expect(content).toContain('bg-gradient-to-r from-purple-600 to-indigo-600')
  })

  it('4. Dashboard 2-column vs full-width toggle has touch-safe stopPropagation and prominent touch targets', () => {
    const dashFile = path.resolve(__dirname, '../pages/Dashboard.tsx')
    const content = fs.readFileSync(dashFile, 'utf8')

    expect(content).toContain('data-testid="toggle-two-column"')
    expect(content).toContain('data-testid="toggle-full-width"')
    expect(content).toContain('onTouchStart={(e) => e.stopPropagation()}')
    expect(content).toContain('e.stopPropagation()')
  })

  it('5. Layout.tsx ensures safety testing banner is sr-only for zero-gap top dock attachment', () => {
    const layoutFile = path.resolve(__dirname, '../components/Layout.tsx')
    const content = fs.readFileSync(layoutFile, 'utf8')

    expect(content).toContain('data-testid="floot-safety-banner"')
    expect(content).toContain('className="sr-only"')
  })
})
