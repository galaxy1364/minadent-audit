// appLock.ts — local app-lock with salted SHA-256 PIN hashing and brute-force throttling
const PIN_HASH_KEY = 'minadent-app-lock-pin-hash'
const LOCK_ENABLED_KEY = 'minadent-app-lock-enabled'
const WEBAUTHN_CRED_KEY = 'minadent-app-lock-webauthn-id'
const FAILED_ATTEMPTS_KEY = 'minadent-app-lock-failed-attempts'
const LOCKOUT_UNTIL_KEY = 'minadent-app-lock-lockout-until'
export const APP_LOCK_CHANGED_EVENT = 'minadent-app-lock-changed'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 60_000

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function generateSaltHex(bytes = 16): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes))
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function isAppLockEnabled(): boolean {
  try {
    return localStorage.getItem(LOCK_ENABLED_KEY) === 'true' && Boolean(localStorage.getItem(PIN_HASH_KEY))
  } catch {
    return false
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
  const hash = await sha256(`${salt}:${normalized}`)
  localStorage.setItem(PIN_HASH_KEY, `${salt}:${hash}`)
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
  if (stored.includes(':')) {
    const [salt, expectedHash] = stored.split(':')
    matched = Boolean(salt && expectedHash && (await sha256(`${salt}:${pin}`)) === expectedHash)
  } else {
    // Legacy unsalted migration path: verify once, then upgrade to salted hash
    matched = (await sha256(pin)) === stored
    if (matched) {
      await setAppLockPin(pin)
    }
  }

  if (matched) {
    localStorage.removeItem(FAILED_ATTEMPTS_KEY)
    localStorage.removeItem(LOCKOUT_UNTIL_KEY)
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
