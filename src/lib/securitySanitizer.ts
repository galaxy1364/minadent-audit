/**
 * securitySanitizer.ts — OWASP Top 10 Web Application Security & Stored XSS Prevention
 *
 * Implements strict sanitization and validation for clinical notes, prescription instructions,
 * patient history, media URLs, and printable HTML documents.
 */

const SCRIPT_PATTERN = '<script\\b[^<]*(?:(?!<\\/script>)<[^<]*)*<\\/script>'
const EVENT_HANDLER_PATTERN = '\\bon\\w+\\s*=\\s*(?:["\'][^"\']*["\']|[^\\s>]+)'
const JAVASCRIPT_PROTOCOL_PATTERN = 'javascript\\s*:[^"\'\\s>]*'
const VULNERABLE_TAGS_PATTERN = '<\\/?(iframe|object|embed|applet|meta|link|base|style)\\b[^>]*>'
const DATA_HTML_PATTERN = 'data\\s*:\\s*text\\/html[^"\'\\s>]*'

// Non-global regexes for deterministic .test() calls (never mutate lastIndex).
const SCRIPT_TEST_REGEX = new RegExp(SCRIPT_PATTERN, 'i')
const EVENT_HANDLER_TEST_REGEX = new RegExp(EVENT_HANDLER_PATTERN, 'i')
const JAVASCRIPT_PROTOCOL_TEST_REGEX = new RegExp(JAVASCRIPT_PROTOCOL_PATTERN, 'i')
const VULNERABLE_TAGS_TEST_REGEX = new RegExp(VULNERABLE_TAGS_PATTERN, 'i')
const DATA_HTML_TEST_REGEX = new RegExp(DATA_HTML_PATTERN, 'i')

/**
 * Checks whether an input contains potential Cross-Site Scripting (XSS) or injection payloads.
 */
export function containsMaliciousPayload(input: string | null | undefined): boolean {
  if (!input) return false
  const str = String(input)
  return (
    SCRIPT_TEST_REGEX.test(str) ||
    EVENT_HANDLER_TEST_REGEX.test(str) ||
    JAVASCRIPT_PROTOCOL_TEST_REGEX.test(str) ||
    VULNERABLE_TAGS_TEST_REGEX.test(str) ||
    DATA_HTML_TEST_REGEX.test(str)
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

  cleaned = cleaned.replace(new RegExp(SCRIPT_PATTERN, 'gi'), '')
  cleaned = cleaned.replace(new RegExp(VULNERABLE_TAGS_PATTERN, 'gi'), '')
  cleaned = cleaned.replace(new RegExp(EVENT_HANDLER_PATTERN, 'gi'), '')
  cleaned = cleaned.replace(new RegExp(JAVASCRIPT_PROTOCOL_PATTERN, 'gi'), '')
  cleaned = cleaned.replace(new RegExp(DATA_HTML_PATTERN, 'gi'), '')

  return cleaned.trim()
}

/**
 * Encodes special characters to prevent HTML context breakouts.
 */
export function escapeHtml(input: string | null | undefined): string {
  if (input === null || input === undefined) return ''
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

/**
 * Validates that a media/radiology URL uses only safe web or image data schemes.
 * Blocks javascript:, vbscript:, and data:text/html payloads.
 */
export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false
  const trimmed = String(url).trim()
  if (!trimmed) return false
  if (/^https?:\/\//i.test(trimmed)) return true
  if (/^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,/i.test(trimmed)) return true
  if (/^blob:/i.test(trimmed)) return true
  return false
}
