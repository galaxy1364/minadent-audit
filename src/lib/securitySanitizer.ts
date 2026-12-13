/**
 * securitySanitizer.ts — OWASP Top 10 Web Application Security & Stored XSS Prevention
 *
 * Implements strict sanitization and validation for clinical notes, prescription instructions,
 * patient history, media URLs, and printable HTML documents.
 */

const SCRIPT_BLOCK_PATTERN = '<script\\b[\\s\\S]*?<\\/script\\s*>'
const SCRIPT_TAG_PATTERN = '<\\/?script\\b[^>]*>'
const EVENT_HANDLER_PATTERN = '\\bon[a-z]+\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+)'
const PROTOCOL_PATTERN = '(?:javascript|vbscript)\\s*:[^"\'\\s>]*'
const VULNERABLE_TAGS_PATTERN = '<\\/?(iframe|object|embed|applet|meta|link|base|style|svg)\\b[^>]*>'
const DATA_DANGEROUS_PATTERN = 'data\\s*:\\s*(?:text\\/html|image\\/svg\\+xml)[^"\'\\s>]*'

// Non-global regexes for deterministic .test() calls (never mutate lastIndex).
const SCRIPT_BLOCK_TEST = new RegExp(SCRIPT_BLOCK_PATTERN, 'i')
const SCRIPT_TAG_TEST = new RegExp(SCRIPT_TAG_PATTERN, 'i')
const EVENT_HANDLER_TEST = new RegExp(EVENT_HANDLER_PATTERN, 'i')
const PROTOCOL_TEST = new RegExp(PROTOCOL_PATTERN, 'i')
const VULNERABLE_TAGS_TEST = new RegExp(VULNERABLE_TAGS_PATTERN, 'i')
const DATA_DANGEROUS_TEST = new RegExp(DATA_DANGEROUS_PATTERN, 'i')

function stripControlChars(str: string): string {
  // Remove ASCII control characters used to obfuscate protocols like java\tscript:
  // eslint-disable-next-line no-control-regex
  return str.replace(/[\u0000-\u001F\u007F]/g, '')
}

/**
 * Checks whether an input contains potential Cross-Site Scripting (XSS) or injection payloads.
 */
export function containsMaliciousPayload(input: string | null | undefined): boolean {
  if (!input) return false
  const str = String(input)
  const deobfuscated = stripControlChars(str)
  return (
    SCRIPT_BLOCK_TEST.test(str) ||
    SCRIPT_TAG_TEST.test(str) ||
    EVENT_HANDLER_TEST.test(str) ||
    PROTOCOL_TEST.test(deobfuscated) ||
    VULNERABLE_TAGS_TEST.test(str) ||
    DATA_DANGEROUS_TEST.test(deobfuscated)
  )
}

/**
 * Sanitizes free-text clinical notes, treatment descriptions, and patient history:
 * Iteratively strips executable scripts, nested tags, iframe/svg injections,
 * obfuscated javascript/vbscript protocols, and inline event handlers to a fixed point,
 * while preserving safe Persian, English, and clinical punctuation.
 */
export function sanitizeClinicalText(input: string | null | undefined): string {
  if (!input) return ''
  let cleaned = String(input)

  for (let pass = 0; pass < 6; pass++) {
    const prev = cleaned
    cleaned = cleaned.replace(new RegExp(SCRIPT_BLOCK_PATTERN, 'gi'), '')
    cleaned = cleaned.replace(new RegExp(SCRIPT_TAG_PATTERN, 'gi'), '')
    cleaned = cleaned.replace(new RegExp(VULNERABLE_TAGS_PATTERN, 'gi'), '')
    cleaned = cleaned.replace(new RegExp(EVENT_HANDLER_PATTERN, 'gi'), '')
    // Strip control-char obfuscated protocols like java\tscript: or java\nscript:
    // eslint-disable-next-line no-control-regex
    cleaned = cleaned.replace(/(?:j[\u0000-\u001F]*a[\u0000-\u001F]*v[\u0000-\u001F]*a|v[\u0000-\u001F]*b)[\u0000-\u001F]*s[\u0000-\u001F]*c[\u0000-\u001F]*r[\u0000-\u001F]*i[\u0000-\u001F]*p[\u0000-\u001F]*t[\u0000-\u001F]*\s*:[^"'\s>]*/gi, '')
    cleaned = cleaned.replace(new RegExp(DATA_DANGEROUS_PATTERN, 'gi'), '')
    if (cleaned === prev) break
  }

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
 * Blocks javascript:, vbscript:, data:text/html, data:image/svg+xml, and injection characters.
 */
export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false
  const trimmed = String(url).trim()
  if (!trimmed) return false
  if (/[\s"'<>]/.test(trimmed)) return false
  if (/^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,[a-z0-9+/=]+$/i.test(trimmed)) return true
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return Boolean(parsed.hostname)
    }
    if (parsed.protocol === 'blob:') {
      return /^blob:https?:\/\/[^\s"'<>]+/i.test(trimmed)
    }
    return false
  } catch {
    return false
  }
}
