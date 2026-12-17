import { describe, it, expect, beforeEach } from 'vitest'
import {
  normalizeDigitsAndPersianChars,
  validateIranianNationalId,
  validateBankCardNumber,
  detectIranianBankByCard,
  validateIranianSheba,
  validateIranianMobile,
  validateIranianPostalCode,
} from '../lib/iranianValidators'
import { normalizeText } from '../lib/fuzzySearch'
import { sanitizeCsvCell, buildUtf8BomCsv } from '../lib/csvExport'
import {
  setAppLockPin,
  verifyAppLockPin,
  disableAppLock,
  getAppLockTimeoutSec,
  setAppLockTimeoutSec,
  isPrivacyBlurEnabled,
  setPrivacyBlurEnabled,
} from '../lib/appLock'
import {
  registerCurrentDeviceSession,
  listDeviceSessions,
  revokeDeviceSession,
  restoreDeviceSession,
  isCurrentDeviceRevoked,
} from '../lib/deviceSessions'
import {
  getFeatureFlags,
  setFeatureFlag,
  applyRemoteFeatureFlags,
  resetLocalFeatureFlagOverrides,
} from '../lib/featureFlags'
import { compareSemver } from '../lib/updateCheck'
import { generateSyntheticPatients, executePatientSearchBenchmark } from '../lib/stressBenchmark'
import { calcAllPatientBalances } from '../lib/finance'
import { evaluateRlsPolicy } from '../lib/supabaseRlsValidator'

function computeValidIranianNationalId(firstNine: string): string {
  let sum = 0
  for (let i = 0; i < 9; i++) sum += Number(firstNine[i]) * (10 - i)
  const rem = sum % 11
  const check = rem < 2 ? rem : 11 - rem
  return `${firstNine}${check}`
}

function computeValidLuhnCard(firstFifteen: string): string {
  let sum = 0
  for (let i = 0; i < 15; i++) {
    let d = Number(firstFifteen[i])
    if (i % 2 === 0) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }
  const check = (10 - (sum % 10)) % 10
  return `${firstFifteen}${check}`
}

function computeValidIranianSheba(bban22: string): string {
  // Official Iranian Sheba: IR (2) + CD (2) + BBAN (22) = 26 chars total
  const rearranged = `${bban22}182700`
  let rem = 0
  for (let i = 0; i < rearranged.length; i++) {
    rem = (rem * 10 + Number(rearranged[i])) % 97
  }
  const cd = String(98 - rem).padStart(2, '0')
  return `IR${cd}${bban22}`
}

describe('MD-TST-WC-0001: World-Class Iranian Banking/Identity, Security, Governance & 10k Stress Suite', () => {
  beforeEach(() => {
    localStorage.clear()
    disableAppLock()
    resetLocalFeatureFlagOverrides()
  })

  it('validates Iranian National ID mod-11, Bank Card Luhn + BIN detection, Sheba ISO-7064 mod-97, mobile & postal code', () => {
    // National ID mod-11 with Persian + Arabic-Indic digits
    const validNid = computeValidIranianNationalId('001354289')
    expect(validateIranianNationalId(validNid).isValid).toBe(true)
    const persianNid = validNid.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
    expect(validateIranianNationalId(persianNid).isValid).toBe(true)
    expect(validateIranianNationalId('1111111111').isValid).toBe(false)
    expect(validateIranianNationalId(`${validNid.slice(0, 9)}${(Number(validNid[9]) + 1) % 10}`).isValid).toBe(false)

    // Bank cards & automatic bank BIN detection
    const melliCard = computeValidLuhnCard('603799710000123')
    const resMelli = validateBankCardNumber(melliCard)
    expect(resMelli.isValid).toBe(true)
    expect(resMelli.bankName).toBe('بانک ملی ایران')
    expect(detectIranianBankByCard('610433')).toBe('بانک ملت')
    expect(detectIranianBankByCard('6219861912345678')).toBe('بلوبانک (سامان)')
    expect(validateBankCardNumber('6037997100001230').bankName).toBe('بانک ملی ایران')

    // Iranian Sheba (IBAN IR + 24 digits) mod-97 + bank code detection
    const validSheba = computeValidIranianSheba('0170000000123456789012') // 22-digit BBAN (bank 017 = Melli)
    const shebaRes = validateIranianSheba(validSheba.toLowerCase())
    expect(shebaRes.isValid).toBe(true)
    expect(shebaRes.bankName).toBe('بانک ملی ایران')
    expect(validateIranianSheba('IR000170000000123456789012').isValid).toBe(false)

    // Mobile & Postal Code
    expect(validateIranianMobile('+98 912 345 6789')).toEqual({ isValid: true, normalized: '09123456789' })
    expect(validateIranianMobile('۰٩١٢٣٤٥٦٧٨٩').isValid).toBe(true)
    expect(validateIranianMobile('02188887777').isValid).toBe(false)
    expect(validateIranianPostalCode('1415563111').isValid).toBe(true)
    expect(validateIranianPostalCode('0123456789').isValid).toBe(false)

    // Arabic/Persian letter & digit unification
    expect(normalizeDigitsAndPersianChars('كريم ٠٩١٢')).toBe('کریم 0912')
    expect(normalizeText('علـــي أکبري ٠٩١٢')).toBe('علی اکبری 0912')
  })

  it('neutralizes CSV Excel formula-injection payloads (CWE-1236) and prepends UTF-8 BOM', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('\'=CMD(""calc"")')
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1")
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3")
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(sanitizeCsvCell(' =HYPERLINK("evil")')).toBe('\' =HYPERLINK(""evil"")')

    const csv = buildUtf8BomCsv(['بیمار', 'یادداشت'], [['علی رضایی', '=malicious']])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toContain(`"'=malicious"`)
  })

  it('enforces PBKDF2-SHA256 AppLock hashing, upgrades legacy SHA-256 hashes cleanly, clamps timeout, and revokes device sessions', async () => {
    await setAppLockPin('4829')
    const rawHash = localStorage.getItem('minadent-app-lock-pin-hash') || ''
    expect(rawHash.startsWith('v2:pbkdf2:')).toBe(true)
    expect(rawHash.split(':')).toHaveLength(4)

    expect(await verifyAppLockPin('9999')).toBe(false)
    expect(await verifyAppLockPin('4829')).toBe(true)

    // Simulate legacy salted SHA-256 hash upgrade on verify
    const salt = 'abcd1234'
    const digestBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:1357`))
    const shaHex = Array.from(new Uint8Array(digestBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
    localStorage.setItem('minadent-app-lock-pin-hash', `${salt}:${shaHex}`)
    expect(await verifyAppLockPin('1357')).toBe(true)
    expect((localStorage.getItem('minadent-app-lock-pin-hash') || '').startsWith('v2:pbkdf2:')).toBe(true)

    setAppLockTimeoutSec(60)
    expect(getAppLockTimeoutSec()).toBe(60)
    setAppLockTimeoutSec(5) // clamped >= 15s
    expect(getAppLockTimeoutSec()).toBe(15)

    setPrivacyBlurEnabled(true)
    expect(isPrivacyBlurEnabled()).toBe(true)

    // Device Session Management
    const sess = registerCurrentDeviceSession({
      clinicId: 'clinic-sec',
      userId: 'doc-1',
      userName: 'دکتر مریم احمدی',
      role: 'doctor',
    })
    expect(listDeviceSessions('clinic-sec')).toHaveLength(1)
    expect(isCurrentDeviceRevoked('clinic-sec')).toBe(false)

    revokeDeviceSession('clinic-sec', sess.deviceId)
    expect(isCurrentDeviceRevoked('clinic-sec')).toBe(true)
    restoreDeviceSession('clinic-sec', sess.deviceId)
    expect(isCurrentDeviceRevoked('clinic-sec')).toBe(false)
  })

  it('merges remote Feature Flags with local owner overrides and enforces semver Force-Update math', () => {
    applyRemoteFeatureFlags({ twoPanePatients: true, strictInventoryLock: true })
    expect(getFeatureFlags().strictInventoryLock).toBe(true)

    setFeatureFlag('strictInventoryLock', false)
    expect(getFeatureFlags().strictInventoryLock).toBe(false)

    expect(compareSemver('3.8.250', '3.9.0')).toBe(-1)
    expect(compareSemver('3.8.250', 'v3.8.250')).toBe(0)
    expect(compareSemver('4.0.0', '3.8.250')).toBe(1)
  })

  it('executes 10,000-patient scale search benchmark & large-clinic balance aggregation within strict sub-second SLA', () => {
    const patients10k = generateSyntheticPatients(10_000)
    const searchRes = executePatientSearchBenchmark(patients10k, '0912100', 500)
    expect(searchRes.totalRecords).toBe(10_000)
    expect(searchRes.matchedCount).toBeGreaterThan(0)
    expect(searchRes.isUnderThreshold).toBe(true)

    // Verify calcAllPatientBalances across 500 patients & 3,000 treatment/payment rows finishes quickly and accurately
    const start = performance.now()
    const treatments = Array.from({ length: 1500 }, (_, i) => ({
      patient_id: `p-${i % 500}`,
      status: 'completed',
      total_price: 1_000_000,
    }))
    const payments = Array.from({ length: 1500 }, (_, i) => ({
      patient_id: `p-${i % 500}`,
      status: 'completed',
      amount: 600_000,
    }))
    const { byPatient, totalOutstanding } = calcAllPatientBalances(
      payments as unknown as Parameters<typeof calcAllPatientBalances>[0],
      treatments as unknown as Parameters<typeof calcAllPatientBalances>[1],
      []
    )
    const elapsedMs = performance.now() - start

    expect(byPatient.size).toBe(500)
    expect(byPatient.get('p-0')?.balance).toBe(3 * (1_000_000 - 600_000))
    expect(totalOutstanding).toBe(500 * 3 * (1_000_000 - 600_000))
    expect(elapsedMs).toBeLessThan(250)
  })

  it('denies cross-tenant & secretary financial profit reads consistently in RLS policy evaluator', () => {
    expect(
      evaluateRlsPolicy(
        { userId: '', role: 'anonymous', clinicId: 'c1' },
        { table: 'patients', action: 'SELECT', targetClinicId: 'c1' }
      ).statusCode
    ).toBe(401)
    expect(
      evaluateRlsPolicy(
        { userId: 'u1', role: 'admin', clinicId: 'c1' },
        { table: 'patients', action: 'SELECT', targetClinicId: 'c2' }
      ).statusCode
    ).toBe(403)
    expect(
      evaluateRlsPolicy(
        { userId: 'doc-a', role: 'doctor', clinicId: 'c1', doctorId: 'doc-a' },
        { table: 'doctor_commission_payroll', action: 'SELECT', targetClinicId: 'c1', targetDoctorId: 'doc-b' }
      ).statusCode
    ).toBe(403)
  })
})
