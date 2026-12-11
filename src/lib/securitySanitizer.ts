/**
 * securitySanitizer.ts — OWASP Top 10 Web Application Security & Stored XSS Prevention
 *
 * Implements strict sanitization and validation for clinical notes, prescription instructions,
 * patient history, and free-text inputs across the electronic health record.
 * Conforms to OWASP A03:2021 (Injection) and HIPAA Security Safeguards.
 */

const SCRIPT_REGEX = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi
const EVENT_HANDLER_REGEX = /\bon\w+\s*=\s*(?:["'][^"']*["']|[^\s>]+)/gi
const JAVASCRIPT_PROTOCOL_REGEX = /javascript\s*:[^"'\s>]*/gi
const VULNERABLE_TAGS_REGEX = /<\/?(iframe|object|embed|applet|meta|link|base|style)\b[^>]*>/gi
const DATA_HTML_REGEX = /data\s*:\s*text\/html[^"'\s>]*/gi

/**
 * Checks whether an input contains potential Cross-Site Scripting (XSS) or injection payloads.
 */
export function containsMaliciousPayload(input: string | null | undefined): boolean {
  if (!input) return false
  const str = String(input)
  return (
    SCRIPT_REGEX.test(str) ||
    EVENT_HANDLER_REGEX.test(str) ||
    JAVASCRIPT_PROTOCOL_REGEX.test(str) ||
    VULNERABLE_TAGS_REGEX.test(str) ||
    DATA_HTML_REGEX.test(str)
  )
}

/**
 * Sanitizes free-text clinical notes, treatment descriptions, and patient history:
 * Strips executable scripts, iframe injections, javascript pseudo-protocols, and inline event handlers,
 * while preserving safe Persian, English, and clinical punctuation.
 */
export function sanitizeClinicalText(input: string | null | undefined): string {
  if (!input) return ''
  let cleaned = String(input)

  // 1. Remove script tags and contents
  cleaned = cleaned.replace(SCRIPT_REGEX, '')

  // 2. Remove dangerous tags (iframe, object, embed, etc.)
  cleaned = cleaned.replace(VULNERABLE_TAGS_REGEX, '')

  // 3. Remove inline event handlers (onload, onerror, onclick, etc.)
  cleaned = cleaned.replace(EVENT_HANDLER_REGEX, '')

  // 4. Remove javascript: pseudo-protocols
  cleaned = cleaned.replace(JAVASCRIPT_PROTOCOL_REGEX, '')

  // 5. Remove data:text/html URIs
  cleaned = cleaned.replace(DATA_HTML_REGEX, '')

  return cleaned.trim()
}

/**
 * Encodes special characters to prevent HTML context breakouts.
 */
export function escapeHtml(input: string | null | undefined): string {
  if (!input) return ''
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}
