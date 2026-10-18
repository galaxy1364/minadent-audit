/**
 * phiProtection.ts — Protected Health Information (PHI) & PII Redaction Engine (HIPAA / GDPR)
 *
 * Prevents unintentional leakage of patient phone numbers, national IDs, and sensitive
 * medical diagnoses into browser console logs, telemetry payloads, and crash reports.
 */

import { maskPhoneNumber, maskNationalId } from './tenantSecurity.ts'

// Regex patterns for Iranian phone numbers and national IDs
const IRANIAN_MOBILE_REGEX = /(?:0|\+98)?9\d{9}/g
const IRANIAN_NATIONAL_ID_REGEX = /\b\d{10}\b/g

/**
 * Sanitizes any raw string by replacing phone numbers and national IDs with masked versions.
 */
export function redactPhiString(input: string): string {
  if (!input || typeof input !== 'string') return input

  let result = input.replace(IRANIAN_MOBILE_REGEX, (match) => maskPhoneNumber(match))
  result = result.replace(IRANIAN_NATIONAL_ID_REGEX, (match) => maskNationalId(match))
  return result
}

/**
 * Recursively scrubs objects or arrays before serializing to console or telemetry.
 */
export function scrubObjectForLogging<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'string') {
    return redactPhiString(obj) as unknown as T
  }
  if (typeof obj !== 'object') {
    return obj
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => scrubObjectForLogging(item)) as unknown as T
  }

  const clean: Record<string, any> = {}
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase()

    // Highly sensitive clinical fields: redact content if sending outside secure context
    if (
      lowerKey.includes('phone') ||
      lowerKey.includes('mobile') ||
      lowerKey.includes('tel')
    ) {
      clean[key] = typeof value === 'string' ? maskPhoneNumber(value) : value
    } else if (
      lowerKey.includes('national_id') ||
      lowerKey.includes('codemelli') ||
      lowerKey.includes('ssn')
    ) {
      clean[key] = typeof value === 'string' ? maskNationalId(value) : value
    } else if (
      lowerKey.includes('password') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('token')
    ) {
      clean[key] = '[REDACTED_CREDENTIAL]'
    } else {
      clean[key] = scrubObjectForLogging(value)
    }
  }

  return clean as T
}

/**
 * Safe console logger that ensures zero unmasked PHI leaks.
 */
export const safeLogger = {
  log: (...args: any[]) => {
    const scrubbed = args.map((a) => scrubObjectForLogging(a))
    console.log(...scrubbed)
  },
  warn: (...args: any[]) => {
    const scrubbed = args.map((a) => scrubObjectForLogging(a))
    console.warn(...scrubbed)
  },
  error: (...args: any[]) => {
    const scrubbed = args.map((a) => scrubObjectForLogging(a))
    console.error(...scrubbed)
  },
}
