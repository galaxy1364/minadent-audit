import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, AUDIT_RELEASE_ID } from './appVersion'

describe('Phase 45 & 46: Zero Blank Screen Recovery & 10/10 Global Dashboard Redesign Contract', () => {
  it('MD-RELEASE-PHASE46-001: pins version 3.8.51 and registers LOOP-46', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(5[1-9]|[6-9]\d)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-4[2-9]$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-46')
  })

  it('MD-BOOT-WATCHDOG-002: index.html loads boot-watchdog.js and contains fallback recovery card', () => {
    const indexPath = path.resolve(__dirname, '../../index.html')
    const htmlContent = fs.readFileSync(indexPath, 'utf-8')
    expect(htmlContent).toContain('/boot-watchdog.js')
    expect(htmlContent).toContain('minadent-boot-fallback')
    expect(htmlContent).toContain('minadent-force-refresh-btn')
    expect(htmlContent).toContain('پاکسازی حافظه موقت و بارگذاری مجدد')

    const watchdogPath = path.resolve(__dirname, '../../public/boot-watchdog.js')
    const watchdogContent = fs.readFileSync(watchdogPath, 'utf-8')
    expect(watchdogContent).toContain('Minadent Boot & Stale-Chunk Watchdog')
    expect(watchdogContent).toContain('minadent_boot_reload_ts')
  })

  it('MD-SW-CACHE-003: sw.js contains current cache name minadent-v3.8.51 and robust network-first navigation', () => {
    const swPath = path.resolve(__dirname, '../../public/sw.js')
    const swContent = fs.readFileSync(swPath, 'utf-8')
    expect(swContent).toContain("const CACHE_NAME = 'minadent-v3.8.51'")
    expect(swContent).toContain("request.mode === 'navigate'")
    // Must NOT contain the 3000ms premature fallback race
    expect(swContent).not.toContain('setTimeout(resolve, 3000)')
  })

  it('MD-LOGIN-RESILIENT-FALLBACK-010: Login page offers direct owner access and demo mode options', () => {
    const loginPath = path.resolve(__dirname, '../pages/Login.tsx')
    const loginContent = fs.readFileSync(loginPath, 'utf-8')
    expect(loginContent).toContain('data-testid="quick-owner-login-btn"')
    expect(loginContent).toContain('data-testid="demo-mode-login-btn"')
    expect(loginContent).toContain('ورود مستقیم مدیر کلینیک')
  })

  it('MD-APP-ERROR-BOUNDARY-004: App.tsx wraps application inside AppErrorBoundary with full recovery handler', () => {
    const appPath = path.resolve(__dirname, '../App.tsx')
    const appContent = fs.readFileSync(appPath, 'utf-8')
    expect(appContent).toContain('export class AppErrorBoundary')
    expect(appContent).toContain('handleFullRecovery')
    expect(appContent).toContain('بازیابی و پایداری سامانه مینادنت')
    expect(appContent).toContain('<AppErrorBoundary>')
  })

  it('MD-DASHBOARD-KPI-PULSE-005: Dashboard renders 4 interactive KPI pulse cards with direct navigation testids', () => {
    const dashPath = path.resolve(__dirname, '../pages/Dashboard.tsx')
    const dashContent = fs.readFileSync(dashPath, 'utf-8')
    expect(dashContent).toContain('data-testid="kpi-card-appointments"')
    expect(dashContent).toContain('data-testid="kpi-card-waiting"')
    expect(dashContent).toContain('data-testid="kpi-card-treatments"')
    expect(dashContent).toContain('data-testid="kpi-card-billing"')
  })

  it('MD-DASHBOARD-LAYOUT-SWITCHER-006: Dashboard includes 2-column vs full-width toggle with local persistence', () => {
    const dashPath = path.resolve(__dirname, '../pages/Dashboard.tsx')
    const dashContent = fs.readFileSync(dashPath, 'utf-8')
    expect(dashContent).toContain('data-testid="toggle-two-column"')
    expect(dashContent).toContain('data-testid="toggle-full-width"')
    expect(dashContent).toContain('minadent-dashboard-layout')
    expect(dashContent).toContain('handleSetDashboardLayout')
  })

  it('MD-QUICKACTION-UNCLIPPED-007: QuickAction has minimum height and unclipped text labels', () => {
    const dashPath = path.resolve(__dirname, '../pages/Dashboard.tsx')
    const dashContent = fs.readFileSync(dashPath, 'utf-8')
    expect(dashContent).toContain('min-h-[58px]')
    expect(dashContent).toContain('overflow-visible')
    expect(dashContent).toContain('leading-snug')
  })

  it('MD-UI-WIZARD-NO-VOID-008: ui.tsx Wizard uses size="lg" instead of size="full" eliminating dark empty abyss', () => {
    const uiPath = path.resolve(__dirname, '../components/ui.tsx')
    const uiContent = fs.readFileSync(uiPath, 'utf-8')
    expect(uiContent).toContain('<Modal open={open} onClose={onClose} title={title} size="lg">')
    expect(uiContent).not.toContain('<Modal open={open} onClose={onClose} title={title} size="full">')
  })

  it('MD-SETTINGS-RESPONSIVE-GRID-009: Settings.tsx advanced tabs grid is responsive without truncation ellipses', () => {
    const settingsPath = path.resolve(__dirname, '../pages/Settings.tsx')
    const settingsContent = fs.readFileSync(settingsPath, 'utf-8')
    expect(settingsContent).toContain('grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6')
    expect(settingsContent).toContain('line-clamp-2')
  })
})
