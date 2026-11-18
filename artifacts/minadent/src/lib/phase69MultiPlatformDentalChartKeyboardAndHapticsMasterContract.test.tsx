import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'

describe('Phase 69: Multi-Platform Dental Chart Keyboard Navigation, Focus & Haptics Master Contract', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('1. verifies version bump to 3.8.74+, release ID MD-AUDIT-20261106-60+, and Loop 69 registration', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(7[4-9]|[8-9]\d|\d{3,})$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(6\d|[7-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-69')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-69')
    expect(RELEASE_NOTES).toContain('۳.۸.۷۴')
  })

  it('2. verifies DentalChart.tsx implements keyboard arrow navigation (ArrowLeft, ArrowRight, ArrowUp, ArrowDown)', () => {
    const chartSrc = readFileSync(resolve(__dirname, '../components/DentalChart.tsx'), 'utf8')
    expect(chartSrc).toContain('handleArrowKeyNavigation')
    expect(chartSrc).toContain('ArrowLeft')
    expect(chartSrc).toContain('ArrowRight')
    expect(chartSrc).toContain('ArrowDown')
    expect(chartSrc).toContain('ArrowUp')
  })

  it('3. verifies DentalChart.tsx implements data-tooth attribute and WCAG 2.2 AA focus-visible rings with offset', () => {
    const chartSrc = readFileSync(resolve(__dirname, '../components/DentalChart.tsx'), 'utf8')
    expect(chartSrc).toContain('data-tooth={num}')
    expect(chartSrc).toContain('focus-visible:ring-offset-2')
    expect(chartSrc).toContain('focus-visible:ring-teal-500')
    expect(chartSrc).toContain('dark:focus-visible:ring-offset-slate-900')
  })

  it('4. verifies DentalChart.tsx triggers tactile haptic feedback during arrow navigation', () => {
    const chartSrc = readFileSync(resolve(__dirname, '../components/DentalChart.tsx'), 'utf8')
    const navFn = chartSrc.slice(chartSrc.indexOf('const handleArrowKeyNavigation'), chartSrc.indexOf('const allTeeth'))
    expect(navFn).toContain('h.select()')
    expect(navFn).toContain('targetEl?.focus()')
  })

  it('5. verifies android build.gradle, sw.js, and version.json are synchronized to APP_VERSION', () => {
    const gradleSrc = readFileSync(resolve(__dirname, '../../../../android/app/build.gradle'), 'utf8')
    expect(gradleSrc).toContain(`versionName "${APP_VERSION}"`)

    const swJs = readFileSync(resolve(__dirname, '../../public/sw.js'), 'utf8')
    expect(swJs).toContain(`minadent-v${APP_VERSION}`)

    const versionJson = JSON.parse(readFileSync(resolve(__dirname, '../../public/version.json'), 'utf8'))
    expect(versionJson.version).toBe(APP_VERSION)
    expect(versionJson.auditReleaseId).toBe(AUDIT_RELEASE_ID)
  })
})
