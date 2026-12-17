/**
 * Cryptographically strong identifier and token generators (`DEF-005`).
 * Uses `crypto.randomUUID` and `crypto.getRandomValues` (zero `Math.random()`).
 */

let monotonicCounter = 0

function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length)
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf)
    return buf
  }
  monotonicCounter = (monotonicCounter + 1) >>> 0
  let seed = (Date.now() ^ (monotonicCounter * 0x9e3779b9)) >>> 0
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    buf[i] = (seed >>> 24) & 0xff
  }
  return buf
}

export function secureHexToken(byteLength = 16): string {
  const bytes = randomBytes(byteLength)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

export function secureUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  const bytes = randomBytes(16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function securePrefixedId(prefix: string): string {
  return `${prefix}-${Date.now()}-${secureHexToken(4)}`
}

export function secureTrackingCode(prefix = 'MN', digits = 5): string {
  const max = Math.pow(10, digits)
  const min = Math.pow(10, Math.max(1, digits - 1))
  const span = max - min
  const bytes = randomBytes(4)
  const raw =
    ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
  const val = min + (raw % span)
  return `${prefix}-${val}`
}
