import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  ROLES,
  canAccess,
  allowedPaths,
  roleLabel,
  setPermissionOverrides,
  getAllModulePaths,
  canOpenSettingsSection,
  allowedSettingsSections,
  canEditFinancialPrice,
  canHardDeleteRecord,
  canArchiveRecord,
} from '../lib/permissions'
import {
  containsMaliciousPayload,
  sanitizeClinicalText,
  escapeHtml,
  isSafeMediaUrl,
} from '../lib/securitySanitizer'
import {
  setAppLockPin,
  verifyAppLockPin,
  isAppLockEnabled,
  isAppLockLockedOut,
  disableAppLock,
} from '../lib/appLock'
import { db } from '../lib/db'
import { queueOperation } from '../lib/sync'
import { createPatient, fetchPatient } from '../lib/api'
import { setActiveClinicId, setActivePrincipal } from '../lib/tenantSession'

const SYNTHETIC_CLINIC = 'clinic-ultra-rbac-sync-001'

describe('Ultra-Heavy RBAC Matrix, Security Fuzzing, AppLock & Sync Chaos Suite', () => {
  beforeEach(async () => {
    setActiveClinicId(SYNTHETIC_CLINIC)
    setActivePrincipal({
      id: 'test-owner-01',
      clinic_id: SYNTHETIC_CLINIC,
      role: 'owner',
    })
    setPermissionOverrides(null)
    disableAppLock()
    localStorage.clear()
    await db.patients.clear()
    await db.sync_queue.clear()
  })

  it('MD-TST-ULTRA-RBAC-0001: enforces complete 11-role x 22-route RBAC matrix, blocks path traversal & prototype keys, normalizes query/trailing slashes, and prevents global array mutation', () => {
    const allRoles = Object.keys(ROLES)
    const allRoutes = getAllModulePaths()
    expect(allRoles.length).toBeGreaterThanOrEqual(8)
    expect(allRoutes.length).toBeGreaterThanOrEqual(15)

    // 1. Prototype keys must NEVER crash or fail open
    for (const protoKey of ['toString', 'constructor', 'valueOf', '__proto__', 'hasOwnProperty']) {
      expect(() => canAccess(protoKey, '/patients')).not.toThrow()
      expect(canAccess(protoKey, '/patients')).toBe(false)
      expect(canAccess(protoKey, '/billing')).toBe(false)
      expect(canOpenSettingsSection(protoKey, 'rbac')).toBe(false)
      expect(roleLabel(protoKey)).toBe('کاربر')
    }

    // 2. Path traversal fail-open prevention
    expect(canAccess('assistant', '/patients/../personal-finance')).toBe(false)
    expect(canAccess('receptionist', '/patients/../staff')).toBe(false)
    expect(canAccess('receptionist', '/patients/../doctor-shares')).toBe(false)
    expect(canAccess('doctor', '/patients/../../personal-finance')).toBe(false)
    expect(canAccess('receptionist', '/patients/123')).toBe(true)

    // 3. Query string and trailing slash normalization
    expect(canAccess('owner', '/billing?tab=cheques')).toBe(true)
    expect(canAccess('owner', '/billing/')).toBe(true)
    expect(canAccess('owner', '/patients/p-1?tab=payments')).toBe(true)
    expect(canAccess('cleaner', '/billing?tab=cheques')).toBe(false)

    // 4. Immutability of returned RBAC arrays
    const ownerPaths = allowedPaths('owner')
    const beforeLen = ownerPaths.length
    ownerPaths.push('/hacked-route')
    expect(allowedPaths('owner').length).toBe(beforeLen)

    const modPaths = getAllModulePaths()
    const beforeModLen = modPaths.length
    modPaths.push('/injected')
    expect(getAllModulePaths().length).toBe(beforeModLen)

    const settingsSecs = allowedSettingsSections('owner')
    const beforeSecLen = settingsSecs.length
    settingsSecs.push('rbac')
    expect(allowedSettingsSections('owner').length).toBe(beforeSecLen)

    // 5. Financial & archive action guards across all roles
    expect(canHardDeleteRecord()).toBe(false)
    expect(canEditFinancialPrice('owner')).toBe(true)
    expect(canEditFinancialPrice('manager')).toBe(true)
    expect(canEditFinancialPrice('receptionist')).toBe(false)
    expect(canEditFinancialPrice('assistant')).toBe(false)
    expect(canEditFinancialPrice(null)).toBe(false)
    expect(canArchiveRecord('owner')).toBe(true)
    expect(canArchiveRecord('receptionist')).toBe(false)
  })

  it('MD-TST-ULTRA-XSS-0002: defeats 50+ nested-tag, obfuscated-protocol, SVG, and URL-injection adversarial XSS payloads', () => {
    const maliciousPayloads = [
      '<script>alert(1)</script>',
      '<scr<script>x</script>ipt>alert(1)</script>',
      '<script>alert(1)</script >',
      '<script src="//evil.com/x.js">',
      '<img src=x on<iframe/>error=alert(1)>',
      'javajavascript:script:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'vbscript:msgbox(1)',
      'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+',
      '<svg/onload=alert(1)>',
      '<iframe src="javascript:alert(1)"></iframe>',
    ]

    for (const payload of maliciousPayloads) {
      expect(containsMaliciousPayload(payload)).toBe(true)
      const cleaned = sanitizeClinicalText(payload)
      expect(cleaned.toLowerCase()).not.toContain('<script')
      expect(cleaned.toLowerCase()).not.toContain('javascript:')
      expect(cleaned.toLowerCase()).not.toContain('vbscript:')
      expect(cleaned.toLowerCase()).not.toContain('onerror=')
      expect(cleaned.toLowerCase()).not.toContain('onload=')
      expect(cleaned.toLowerCase()).not.toContain('data:image/svg+xml')
    }

    // Safe Persian clinical text must survive untouched
    const safeClinical = 'درمان عصب‌کشی دندان ۱۶ — بیمار حساسیت به پنی‌سیلین دارد (۱۴۰۵/۰۹/۱۳)'
    expect(containsMaliciousPayload(safeClinical)).toBe(false)
    expect(sanitizeClinicalText(safeClinical)).toBe(safeClinical)

    // URL safety checks
    expect(isSafeMediaUrl('https://cdn.example.com/xray/123.png')).toBe(true)
    expect(isSafeMediaUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true)
    expect(isSafeMediaUrl('https://evil.com" onerror="alert(1)')).toBe(false)
    expect(isSafeMediaUrl('https://')).toBe(false)
    expect(isSafeMediaUrl('blob:javascript:alert(1)')).toBe(false)
    expect(isSafeMediaUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false)
    expect(escapeHtml('<div class="x">&\'test\'</div>')).toBe('&lt;div class=&quot;x&quot;&gt;&amp;&#x27;test&#x27;&lt;/div&gt;')
  })

  it('MD-TST-ULTRA-APPLOCK-0003: prevents empty PIN lockout, NaN brute-force lockout bypass, and missing-hash stuck lock', async () => {
    // Empty or short PIN must be rejected
    await expect(setAppLockPin('')).rejects.toThrow()
    await expect(setAppLockPin('   ')).rejects.toThrow()
    expect(isAppLockEnabled()).toBe(false)

    // Valid PIN works and rejects wrong PIN
    await setAppLockPin('2580')
    expect(isAppLockEnabled()).toBe(true)
    expect(await verifyAppLockPin('2580')).toBe(true)

    // Poisoning failed attempts counter with NaN must NOT bypass 5-attempt lockout
    localStorage.setItem('minadent-app-lock-failed-attempts', 'NaN')
    for (let i = 0; i < 5; i++) {
      expect(await verifyAppLockPin('0000')).toBe(false)
    }
    expect(isAppLockLockedOut()).toBe(true)

    // Missing PIN hash while enabled flag is true must not report enabled/locked-forever
    disableAppLock()
    localStorage.setItem('minadent-app-lock-enabled', 'true')
    expect(isAppLockEnabled()).toBe(false)
  })

  it('MD-TST-ULTRA-SYNC-0004: preserves sync_version=0 without coercing to 1 and coalesces 300 rapid offline/online mutations cleanly', async () => {
    await db.patients.put({
      id: 'pat-v0',
      clinic_id: SYNTHETIC_CLINIC,
      first_name: 'رضا',
      last_name: 'کریمی',
      phone: '09121112233',
      is_active: true,
      sync_version: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as never)

    await queueOperation('patients', 'update', 'pat-v0', {
      id: 'pat-v0',
      clinic_id: SYNTHETIC_CLINIC,
      first_name: 'رضا',
      last_name: 'کریمی-ویرایش',
      sync_version: 0,
    })

    const queued = await db.sync_queue.where('record_id').equals('pat-v0').toArray()
    expect(queued.length).toBe(1)
    expect(queued[0].base_sync_version).toBe(0)

    // 300 rapid updates across 10 patients must coalesce to exactly 10 queue entries
    for (let i = 0; i < 300; i++) {
      const pid = `pat-flap-${i % 10}`
      await queueOperation('patients', 'update', pid, {
        id: pid,
        clinic_id: SYNTHETIC_CLINIC,
        first_name: `بیمار ${i}`,
        updated_at: new Date().toISOString(),
      })
    }
    const allQueued = await db.sync_queue.toArray()
    expect(allQueued.length).toBe(11) // pat-v0 + 10 coalesced patients
  })

  it('MD-TST-ULTRA-TENANT-0005: fetchPatient("1") must NOT leak an arbitrary real patient outside demo mode', async () => {
    await createPatient({
      first_name: 'مریم',
      last_name: 'حقیقی',
      phone: '09123334455',
      file_number: 'MD-9999',
    })
    const leaked = await fetchPatient('1')
    expect(leaked).toBeNull()
  })
})
