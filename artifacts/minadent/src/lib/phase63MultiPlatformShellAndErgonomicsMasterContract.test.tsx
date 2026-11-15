import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Mock core modules to isolate Phase 63 UIUX contract assertions
vi.mock('../lib/auth', () => ({
  useAuth: vi.fn().mockReturnValue({
    user: { id: 'u1', email: 'doctor@minadent.ir' },
    profile: { id: 'u1', full_name: 'دکتر هاسپیتال', role: 'owner' },
    role: 'owner',
    clinic: { id: 'c1', name: 'کلینیک دندانپزشکی مینادنت' },
    signOut: vi.fn(),
    isOnline: true,
    isOffline: false,
    syncNow: vi.fn(),
  }),
  useRole: vi.fn().mockReturnValue({
    role: 'owner',
    can: vi.fn().mockReturnValue(true),
    isDoctor: false,
    isAssistant: false,
    isReceptionist: false,
    isAccountant: false,
  }),
}))

vi.mock('../lib/api', () => ({
  fetchAppointments: vi.fn().mockResolvedValue([]),
  fetchPatients: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({
    todayAppointments: 0,
    totalPatients: 0,
    monthlyRevenue: 0,
    pendingLabOrders: 0,
  }),
  fetchEncounters: vi.fn().mockResolvedValue([]),
  fetchImplantCases: vi.fn().mockResolvedValue([]),
  fetchLabOrders: vi.fn().mockResolvedValue([]),
  fetchDoctorSchedules: vi.fn().mockResolvedValue([]),
  fetchOnlineBookingRequests: vi.fn().mockResolvedValue([]),
  loadRolePermissionOverrides: vi.fn().mockResolvedValue({}),
  fetchWaitingList: vi.fn().mockResolvedValue([]),
  fetchCheques: vi.fn().mockResolvedValue([]),
  fetchAllInstallments: vi.fn().mockResolvedValue([]),
  runAutoBackupIfNeeded: vi.fn().mockResolvedValue(undefined),
}))

import { APP_VERSION, AUDIT_RELEASE_ID, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import { bidiIsolate } from './persianDate'
import { LayoutInner } from '../components/Layout'

describe('Phase 63: Multi-Platform Shell, Ergonomics & BiDi Isolation Master Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.68 or higher, release ID, and Loop 63 registration', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(6[8-9]|[7-9]\d|\d{3,})$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(5\d|6\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-63')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-63')
    expect(RELEASE_NOTES).toMatch(/۳\.۸\.(۶[۸۹]|۷[۰۱])/)
  })

  it('2. verifies Android MainActivity background color is light (#F8FAFC) and hard reload is disabled', () => {
    const mainActSrc = readFileSync(resolve(__dirname, '../../../../android/app/src/main/java/ir/minadent/audit/MainActivity.java'), 'utf8')
    expect(mainActSrc).toContain('0xFFF8FAFC')
    expect(mainActSrc).not.toContain('0xFF0F0826')
    expect(mainActSrc).toContain('swipeRefreshLayout.setEnabled(false)')
  })

  it('3. verifies iOS status bar style is set to default for light mode contrast in index.html', () => {
    const indexHtml = readFileSync(resolve(__dirname, '../../index.html'), 'utf8')
    expect(indexHtml).toContain('apple-mobile-web-app-status-bar-style" content="default"')
  })

  it('4. verifies horizontal safe area classes (.px-safe, .pl-safe, .pr-safe) are declared and applied', () => {
    const indexCss = readFileSync(resolve(__dirname, '../index.css'), 'utf8')
    expect(indexCss).toContain('.px-safe')
    expect(indexCss).toContain('safe-area-inset-left')
    expect(indexCss).toContain('safe-area-inset-right')

    const layoutSrc = readFileSync(resolve(__dirname, '../components/Layout.tsx'), 'utf8')
    expect(layoutSrc).toContain('px-safe')
  })

  it('5. verifies bidiIsolate wraps numbers/text in Unicode FSI/PDI isolators', () => {
    const isolated = bidiIsolate('-۵۰۰,۰۰۰', 'ltr')
    expect(isolated).toBe('\u2066-۵۰۰,۰۰۰\u2069')
  })

  it('6. verifies version.json and build files are synchronized to 3.8.68 or higher', () => {
    const versionJson = JSON.parse(readFileSync(resolve(__dirname, '../../public/version.json'), 'utf8'))
    expect(versionJson.version).toMatch(/^3\.8\.(6[89]|[7-9]\d|\d{3,})$/)
    expect(versionJson.auditReleaseId).toMatch(/^MD-AUDIT-20261106-(5\d|6\d)$/)

    const gradleSrc = readFileSync(resolve(__dirname, '../../../../android/app/build.gradle'), 'utf8')
    expect(gradleSrc).toMatch(/versionCode 3008(06[89]|0[7-9]\d|[1-9]\d\d)/)
    expect(gradleSrc).toMatch(/versionName "3\.8\.(6[89]|[7-9]\d|\d{3,})"/)
  })
})
