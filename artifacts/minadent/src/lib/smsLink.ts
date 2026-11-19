/**
 * Builds a universal `sms:` URI (Android, iOS, Desktop) with optional pre-filled message body.
 * Normalizes Persian/Arabic digits to ASCII and strips formatting characters.
 */
export function normalizeSmsPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return ''
  const ascii = rawPhone
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
  const trimmed = ascii.trim()
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (hasPlus) return `+${digits}`
  if (digits.startsWith('98') && digits.length >= 12) return `0${digits.slice(2)}`
  return digits
}

export function buildSmsHref(rawPhone: string | null | undefined, message?: string): string {
  const phone = normalizeSmsPhone(rawPhone)
  if (!phone) return '#'
  return message ? `sms:${phone}?body=${encodeURIComponent(message)}` : `sms:${phone}`
}
