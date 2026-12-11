import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  createLabOrder,
  createPrescription,
  createWaitingEntry,
  createStaff,
  createExpense,
  createImplantCase,
  createConsentForm,
  createPersonalFinanceItem,
  openCashRegisterSession,
  closeCashRegisterSession,
  createPatientPolicy,
  updatePatient,
  setRolePermission,
  loadRolePermissionOverrides,
  cancelRadiologyImage,
  createRadiologyImage,
} from '../lib/api'
import { canAccess, allowedSettingsSections, setPermissionOverrides } from '../lib/permissions'
import { containsMaliciousPayload, sanitizeClinicalText, escapeHtml, isSafeMediaUrl } from '../lib/securitySanitizer'
import { setAppLockPin, verifyAppLockPin, disableAppLock, isAppLockLockedOut } from '../lib/appLock'
import { LAST_VERIFIED_PROFILE_KEY, CACHED_PROFILE_KEY, OFFLINE_AUTH_KEY } from '../lib/auth'

const TEST_CLINIC_ID = 'clinic-test-sec-001'

describe('Phase 1 RED->GREEN: Security, Auth, RBAC, Sync & Sanitizer', () => {
  beforeEach(async () => {
    setActivePrincipal({ id: 'owner-1', clinic_id: TEST_CLINIC_ID, role: 'owner' })
    setPermissionOverrides(null)
    localStorage.clear()
    await Promise.all([
      db.patients.clear(),
      db.lab_orders.clear(),
      db.prescriptions.clear(),
      db.waiting_list.clear(),
      db.staff.clear(),
      db.doctors.clear(),
      db.expenses.clear(),
      db.implant_cases.clear(),
      db.consent_forms.clear(),
      db.personal_finance_items.clear(),
      db.cash_register_sessions.clear(),
      db.patient_policies.clear(),
      db.role_permissions.clear(),
      db.radiology_images.clear(),
      db.sync_queue.clear(),
      db.sync_meta.clear(),
    ])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('MD-TST-G00-CAT21-0001: Login.tsx removes passwordless owner bypass & hardcoded developer email', () => {
    const loginSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Login.tsx'), 'utf8')
    expect(loginSrc).not.toContain('quick-owner-login-btn')
    expect(loginSrc).not.toContain('mostafa.hasanvand@gmail.com')

    const authSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/auth.ts'), 'utf8')
    expect(authSrc).toContain('localStorage.removeItem(LAST_VERIFIED_PROFILE_KEY)')
    expect(authSrc).toContain('localStorage.removeItem(OFFLINE_AUTH_KEY)')
    // signInOffline must refuse when navigator.onLine is true
    expect(authSrc).toMatch(/function signInOffline[\s\S]{0,400}navigator\.onLine/)
    // Avoid unused import warning while checking key constants exist
    expect(LAST_VERIFIED_PROFILE_KEY).toBeTruthy()
    expect(CACHED_PROFILE_KEY).toBeTruthy()
    expect(OFFLINE_AUTH_KEY).toBeTruthy()
  })

  it('MD-TST-G00-CAT41-0001: All newly created records carry sync_version: 1 across previously unversioned tables', async () => {
    const patient = await createPatient({
      first_name: 'تست',
      last_name: 'بیمار',
      phone: '09121112233',
      national_id: '0012345678',
    } as any)
    const lab = await createLabOrder({
      patient_id: patient.id,
      lab_id: '',
      work_type: 'روکش زیرکونیا',
      status: 'ordered',
      stage: 'scan_impression',
    } as any)
    const rx = await createPrescription({
      patient_id: patient.id,
      doctor_id: null,
      medications: { items: [{ name: 'آموکسی‌سیلین' }] },
      status: 'active',
    } as any)
    const wl = await createWaitingEntry({
      patient_id: patient.id,
      doctor_id: null,
      priority: 3,
      status: 'waiting',
    } as any)
    const st = await createStaff({
      full_name: 'دستیار نمونه',
      role: 'assistant',
      is_active: true,
    } as any)
    const exp = await createExpense({
      category: 'ملزومات',
      amount: 500_000,
      date: '2026-12-11',
    } as any)
    const ic = await createImplantCase({
      patient_id: patient.id,
      tooth_number: '36',
      stage: 'surgery',
      is_active: true,
    } as any)
    const cf = await createConsentForm({
      patient_id: patient.id,
      treatment_description: 'جراحی',
      is_active: true,
    } as any)
    const pf = await createPersonalFinanceItem({
      title: 'اجاره',
      type: 'debt',
      amount: 1_000_000,
      paid_amount: 0,
      status: 'active',
    } as any)
    const cash = await openCashRegisterSession(1_000_000)
    const pol = await createPatientPolicy({
      patient_id: patient.id,
      company_id: '',
      tier: 'primary',
      is_active: true,
    } as any)

    for (const row of [lab, rx, wl, st, exp, ic, cf, pf, cash, pol] as Array<{ sync_version?: number }>) {
      expect(row.sync_version).toBe(1)
    }
  })

  it('MD-TST-G00-CAT42-0001: Sequential offline updates to the same record coalesce cleanly without self-conflict', async () => {
    const patient = await createPatient({
      first_name: 'علی',
      last_name: 'رضایی',
      phone: '09123334455',
      national_id: '0022334455',
    } as any)

    // Simulate 25 rapid edits while offline before sync runs
    for (let i = 1; i <= 25; i++) {
      await updatePatient(patient.id, { notes: `یادداشت ${i}` })
    }

    const session = await openCashRegisterSession(2_000_000)
    await closeCashRegisterSession(session.id, 2_500_000, 2_500_000, 'بستن پایان شیفت')

    const queue = await db.sync_queue.toArray()
    const patientUpdates = queue.filter((q) => q.table_name === 'patients' && q.record_id === patient.id)
    const cashQueue = queue.filter((q) => q.table_name === 'cash_register_sessions' && q.record_id === session.id)

    // Either coalesced into the single pending insert, or every queued update has valid base_sync_version without duplicates
    expect(patientUpdates.length).toBeLessThanOrEqual(2)
    expect(cashQueue.length).toBeLessThanOrEqual(2)
    for (const q of [...patientUpdates, ...cashQueue]) {
      if (q.operation === 'update') {
        expect(q.base_sync_version).toBeGreaterThanOrEqual(1)
      } else {
        expect(q.data?.sync_version).toBe(1)
      }
    }
    const savedCash = await db.cash_register_sessions.get(session.id)
    expect(savedCash?.status).toBe('closed')
    expect(savedCash?.sync_version).toBe(1)
  })

  it('MD-TST-G00-CAT22-0001: RBAC receptionist lab/implants access, explicit empty override revoke, and safe Settings sections', async () => {
    expect(canAccess('receptionist', '/laboratory')).toBe(true)
    expect(canAccess('receptionist', '/implants')).toBe(true)

    const ownerSections = allowedSettingsSections('owner')
    expect(Array.isArray(ownerSections)).toBe(true)
    expect(ownerSections).toContain('rbac')

    // Explicitly revoke all modules for receptionist via DB rows -> must NOT fall back to defaults
    await setRolePermission('receptionist', '/billing', false)
    await loadRolePermissionOverrides()
    expect(canAccess('receptionist', '/billing')).toBe(false)
    expect(canAccess('receptionist', '/patients')).toBe(false)
  })

  it('MD-TST-G00-CAT24-0001: securitySanitizer deterministic detection, HTML escaping & safe URL validation', () => {
    const xss = '<script>alert("xss")</script>'
    // Must deterministically return true on 10 consecutive calls (regression for /g stateful lastIndex bug)
    for (let i = 0; i < 10; i++) {
      expect(containsMaliciousPayload(xss)).toBe(true)
      expect(containsMaliciousPayload('<img src=x onerror=alert(1)>')).toBe(true)
      expect(containsMaliciousPayload('javascript:alert(1)')).toBe(true)
    }
    expect(sanitizeClinicalText('متن <script>bad()</script> سالم')).toBe('متن  سالم')
    expect(escapeHtml(`<img onerror="alert('x')">`)).toBe('&lt;img onerror=&quot;alert(&#x27;x&#x27;)&quot;&gt;')
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeMediaUrl('data:text/html,<script>1</script>')).toBe(false)
    expect(isSafeMediaUrl('https://clinic.ir/xray.png')).toBe(true)
    expect(isSafeMediaUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true)
  })

  it('MD-TST-G00-CAT43-0001: boot-watchdog.js ignores offline & cross-origin CDN errors and sw.js guards non-OK fonts', () => {
    const watchdog = fs.readFileSync(path.resolve(process.cwd(), 'public/boot-watchdog.js'), 'utf8')
    expect(watchdog).toContain('navigator.onLine')
    expect(watchdog).toContain('/assets/')
    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8')
    expect(sw).toMatch(/if\s*\(\s*response\s*&&\s*\(\s*response\.ok/)
  })

  it('MD-TST-G00-CAT21-0002: appLock hashes with salt & enforces brute-force lockout, and createPatient rejects duplicate manual file_number', async () => {
    disableAppLock()
    await setAppLockPin('1357')
    const rawStored = localStorage.getItem('minadent-app-lock-pin-hash') || ''
    // Salted format includes ':' separator so unsalted rainbow-table lookup fails
    expect(rawStored).toContain(':')
    expect(await verifyAppLockPin('1357')).toBe(true)

    for (let i = 0; i < 5; i++) {
      expect(await verifyAppLockPin('0000')).toBe(false)
    }
    expect(isAppLockLockedOut()).toBe(true)

    await createPatient({
      first_name: 'اول',
      last_name: 'بیمار',
      phone: '09120001111',
      national_id: '1111111111',
      file_number: 'MD-9001',
    } as any)

    await expect(
      createPatient({
        first_name: 'دوم',
        last_name: 'بیمار',
        phone: '09120002222',
        national_id: '2222222222',
        file_number: 'MD-9001',
      } as any)
    ).rejects.toThrow(/تکراری/)

    const rad = await createRadiologyImage({
      patient_id: (await db.patients.toArray())[0].id,
      image_type: 'OPG',
      is_active: true,
    } as any)
    await cancelRadiologyImage(rad.id)
    const radAfter = await db.radiology_images.get(rad.id)
    expect(radAfter?.is_active).toBe(false)
  })
})
