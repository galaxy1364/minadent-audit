import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Mock core modules to isolate Phase 62 UIUX contract assertions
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
import { LayoutInner } from '../components/Layout'

describe('Phase 62: Multi-Platform Ergonomics, Clinical Data Select & Viewport Resilience Contract', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('1. verifies version bump to 3.8.67+, release ID MD-AUDIT-20261106-53+, and Loop 62 registration', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(67|68)$/)
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-20261106-(53|54)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-62')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-62')
    expect(RELEASE_NOTES).toMatch(/۳\.۸\.۶[۷۸]/)
  })

  it('2. verifies LayoutInner incorporates dynamic safe-area-inset-bottom in main padding', () => {
    const layoutSrc = readFileSync(resolve(__dirname, '../components/Layout.tsx'), 'utf8')
    expect(layoutSrc).toContain('safe-area-inset-bottom')
    expect(layoutSrc).toContain('select-text')
  })

  it('3. verifies core clinical & financial screens enforce selectable text (select-text)', () => {
    const dashboardSrc = readFileSync(resolve(__dirname, '../pages/Dashboard.tsx'), 'utf8')
    expect(dashboardSrc).toContain('select-text')

    const appointmentsSrc = readFileSync(resolve(__dirname, '../pages/Appointments.tsx'), 'utf8')
    expect(appointmentsSrc).toContain('select-text')

    const billingSrc = readFileSync(resolve(__dirname, '../pages/Billing.tsx'), 'utf8')
    expect(billingSrc).toContain('select-text')

    const treatmentsSrc = readFileSync(resolve(__dirname, '../pages/Treatments.tsx'), 'utf8')
    expect(treatmentsSrc).toContain('select-text')

    const patientDetailSrc = readFileSync(resolve(__dirname, '../pages/PatientDetail.tsx'), 'utf8')
    expect(patientDetailSrc).toContain('select-text')
  })

  it('4. verifies AICommandBar suggestions have resilient dark mode contrast classes', () => {
    const aiCmdSrc = readFileSync(resolve(__dirname, '../components/AICommandBar.tsx'), 'utf8')
    expect(aiCmdSrc).toContain('dark:bg-slate-800')
    expect(aiCmdSrc).toContain('dark:text-slate-200')
  })

  it('5. verifies version.json and build files are synchronized to 3.8.67+', () => {
    const versionJson = JSON.parse(readFileSync(resolve(__dirname, '../../public/version.json'), 'utf8'))
    expect(versionJson.version).toMatch(/^3\.8\.(67|68)$/)
    expect(versionJson.auditReleaseId).toMatch(/^MD-AUDIT-20261106-(53|54)$/)

    const gradleSrc = readFileSync(resolve(__dirname, '../../../../android/app/build.gradle'), 'utf8')
    expect(gradleSrc).toMatch(/versionCode 300806[78]/)
    expect(gradleSrc).toMatch(/versionName "3\.8\.6[78]"/)
  })
})
