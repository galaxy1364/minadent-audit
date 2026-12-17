// appLock.ts — Hardened local app-lock with PBKDF2-SHA256 (100,000 iterations),
// salted fallback migration, brute-force throttling, idle timeout & privacy curtain config.
const PIN_HASH_KEY = 'minadent-app-lock-pin-hash'
const LOCK_ENABLED_KEY = 'minadent-app-lock-enabled'
const WEBAUTHN_CRED_KEY = 'minadent-app-lock-webauthn-id'
const FAILED_ATTEMPTS_KEY = 'minadent-app-lock-failed-attempts'
const LOCKOUT_UNTIL_KEY = 'minadent-app-lock-lockout-until'
const TIMEOUT_SEC_KEY = 'minadent-app-lock-timeout-sec'
const PRIVACY_BLUR_KEY = 'minadent-app-lock-privacy-blur'
export const APP_LOCK_CHANGED_EVENT = 'minadent-app-lock-changed'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 60_000
const PBKDF2_ITERATIONS = 100_000
const DEFAULT_LOCK_TIMEOUT_SEC = 30

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`
  const buf = new ArrayBuffer(clean.length / 2)
  const out = new Uint8Array(buf)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function generateSaltHex(bytes = 16): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(bytes)))
}

async function derivePinPbkdf2(pin: string, saltHex: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  )
  return bytesToHex(new Uint8Array(bits))
}

export function isAppLockEnabled(): boolean {
  try {
    return localStorage.getItem(LOCK_ENABLED_KEY) === 'true' && Boolean(localStorage.getItem(PIN_HASH_KEY))
  } catch {
    return false
  }
}

export function getAppLockTimeoutSec(): number {
  try {
    const raw = Number(localStorage.getItem(TIMEOUT_SEC_KEY) || String(DEFAULT_LOCK_TIMEOUT_SEC))
    if (!Number.isFinite(raw) || raw < 15) return DEFAULT_LOCK_TIMEOUT_SEC
    return Math.min(3600, Math.round(raw))
  } catch {
    return DEFAULT_LOCK_TIMEOUT_SEC
  }
}

export function setAppLockTimeoutSec(seconds: number): void {
  try {
    const clamped = Math.max(15, Math.min(3600, Math.round(Number(seconds) || DEFAULT_LOCK_TIMEOUT_SEC)))
    localStorage.setItem(TIMEOUT_SEC_KEY, String(clamped))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT))
    }
  } catch {
    // ignore storage errors
  }
}

export function isPrivacyBlurEnabled(): boolean {
  try {
    const raw = localStorage.getItem(PRIVACY_BLUR_KEY)
    if (raw === null) return isAppLockEnabled()
    return raw === 'true'
  } catch {
    return false
  }
}

export function setPrivacyBlurEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PRIVACY_BLUR_KEY, enabled ? 'true' : 'false')
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT))
    }
  } catch {
    // ignore storage errors
  }
}

export function isAppLockLockedOut(now = Date.now()): boolean {
  const until = Number(localStorage.getItem(LOCKOUT_UNTIL_KEY) || '0')
  if (!Number.isFinite(until) || until <= now) {
    if (until > 0 && until <= now) {
      localStorage.removeItem(LOCKOUT_UNTIL_KEY)
      localStorage.setItem(FAILED_ATTEMPTS_KEY, '0')
    }
    return false
  }
  return true
}

export function getLockoutRemainingSeconds(now = Date.now()): number {
  const until = Number(localStorage.getItem(LOCKOUT_UNTIL_KEY) || '0')
  if (!Number.isFinite(until) || until <= now) return 0
  return Math.ceil((until - now) / 1000)
}

export async function setAppLockPin(pin: string): Promise<void> {
  const normalized = String(pin ?? '').trim()
  if (normalized.length < 4) {
    throw new Error('رمز قفل برنامه باید حداقل ۴ کاراکتر باشد')
  }
  const salt = generateSaltHex(16)
  const derived = await derivePinPbkdf2(normalized, salt, PBKDF2_ITERATIONS)
  localStorage.setItem(PIN_HASH_KEY, `v2:pbkdf2:${salt}:${derived}`)
  localStorage.setItem(LOCK_ENABLED_KEY, 'true')
  localStorage.removeItem(FAILED_ATTEMPTS_KEY)
  localStorage.removeItem(LOCKOUT_UNTIL_KEY)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT))
  }
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  if (isAppLockLockedOut()) return false
  const stored = localStorage.getItem(PIN_HASH_KEY)
  if (!stored) return false

  let matched = false
  let needsUpgrade = false

  if (stored.startsWith('v2:pbkdf2:')) {
    const parts = stored.split(':')
    const salt = parts[2]
    const expected = parts[3]
    if (salt && expected) {
      const actual = await derivePinPbkdf2(pin, salt, PBKDF2_ITERATIONS)
      matched = actual === expected
    }
  } else if (stored.includes(':')) {
    const [salt, expectedHash] = stored.split(':')
    matched = Boolean(salt && expectedHash && (await sha256(`${salt}:${pin}`)) === expectedHash)
    needsUpgrade = matched
  } else {
    matched = (await sha256(pin)) === stored
    needsUpgrade = matched
  }

  if (matched) {
    if (needsUpgrade) {
      await setAppLockPin(pin)
    } else {
      localStorage.removeItem(FAILED_ATTEMPTS_KEY)
      localStorage.removeItem(LOCKOUT_UNTIL_KEY)
    }
    return true
  }

  const prevAttemptsRaw = Number(localStorage.getItem(FAILED_ATTEMPTS_KEY) || '0')
  const attempts = (Number.isFinite(prevAttemptsRaw) && prevAttemptsRaw >= 0 ? prevAttemptsRaw : 0) + 1
  localStorage.setItem(FAILED_ATTEMPTS_KEY, String(attempts))
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    localStorage.setItem(LOCKOUT_UNTIL_KEY, String(Date.now() + LOCKOUT_DURATION_MS))
  }
  return false
}

export function disableAppLock(): void {
  localStorage.removeItem(LOCK_ENABLED_KEY)
  localStorage.removeItem(PIN_HASH_KEY)
  localStorage.removeItem(WEBAUTHN_CRED_KEY)
  localStorage.removeItem(FAILED_ATTEMPTS_KEY)
  localStorage.removeItem(LOCKOUT_UNTIL_KEY)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT))
  }
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export async function registerBiometric(): Promise<boolean> {
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32))
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'مینادنت' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'clinic-lock', displayName: 'قفل مینادنت' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null
    if (!cred) return false
    localStorage.setItem(WEBAUTHN_CRED_KEY, cred.id)
    return true
  } catch {
    return false
  }
}

export function hasBiometricRegistered(): boolean {
  return !!localStorage.getItem(WEBAUTHN_CRED_KEY)
}

export async function verifyBiometric(): Promise<boolean> {
  if (isAppLockLockedOut()) return false
  const credId = localStorage.getItem(WEBAUTHN_CRED_KEY)
  if (!credId) return false
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32))
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: Uint8Array.from(
              atob(
                (() => {
                  const b64 = credId.replace(/-/g, '+').replace(/_/g, '/')
                  const pad = b64.length % 4
                  return pad ? b64 + '='.repeat(4 - pad) : b64
                })()
              ),
              (c) => c.charCodeAt(0)
            ),
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })
    return !!assertion
  } catch {
    return false
  }
}
