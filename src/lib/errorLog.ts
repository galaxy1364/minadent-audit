/**
 * Observability & PII-Scrubbed Telemetry Pipeline (`src/lib/errorLog.ts`).
 *
 * Captures uncaught errors, unhandled rejections, React render crashes, and
 * navigation/clinical breadcrumbs with automatic PII scrubbing (Iranian 10-digit
 * national IDs, 09xx mobile numbers, emails, Bearer/JWT tokens).
 *
 * Stores the last 50 entries locally for inspection under Settings -> گزارش خطاها,
 * and optionally forwards sanitized events (outside demo mode) to either a
 * Sentry DSN (`VITE_SENTRY_DSN`) using standard Sentry Envelope format or a custom
 * webhook (`VITE_TELEMETRY_WEBHOOK_URL`).
 */
import { APP_VERSION } from './appVersion'
import { isDemoMode } from './demoMode'
import { secureHexToken, securePrefixedId } from './secureId'

const STORAGE_KEY = 'minadent-error-log'
const BREADCRUMBS_KEY = 'minadent-error-breadcrumbs'
const TELEMETRY_RUNTIME_KEY = 'minadent-runtime-telemetry-config'
const MAX_ENTRIES = 50
const MAX_BREADCRUMBS = 30

export type BreadcrumbCategory = 'navigation' | 'clinical' | 'finance' | 'sync' | 'ui'

export interface BreadcrumbEntry {
  timestamp: string
  category: BreadcrumbCategory
  message: string
  data?: Record<string, string | number | boolean>
}

export interface LoggedError {
  id: string
  message: string
  stack: string | null
  source: 'window' | 'promise' | 'react'
  context: string | null
  url: string
  timestamp: string
  breadcrumbs?: BreadcrumbEntry[]
}

export interface TelemetryStatus {
  localCount: number
  breadcrumbCount: number
  remoteEnabled: boolean
  provider: 'sentry' | 'webhook' | 'local-only'
  source: 'runtime' | 'env' | 'none'
}

export interface RuntimeTelemetryConfig {
  sentryDsn: string
  webhookUrl: string
}

export interface ParsedSentryDsn {
  endpointUrl: string
  publicKey: string
  projectId: string
  rawDsn: string
}

/**
 * Redacts PII (Iranian mobiles, 10-digit national IDs, emails, JWTs, Bearer tokens)
 * from any telemetry string before local persistence or remote forwarding.
 */
export function scrubPii(input: string): string {
  if (!input) return ''
  return String(input)
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [TOKEN_REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, '[JWT_REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_REDACTED]')
    .replace(/(?<![:\d])09\d{9}(?!\d)/g, '[PHONE_REDACTED]')
    .replace(/(?<![:\d])\b\d{10}\b(?!\d)/g, '[ID_REDACTED]')
}

/** Parses a Sentry DSN into its Envelope store endpoint and public key. */
export function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const trimmed = dsn.trim()
    if (!trimmed) return null
    const parsed = new URL(trimmed)
    const publicKey = parsed.username
    const segments = parsed.pathname.replace(/\/+$/, '').split('/').filter(Boolean)
    const projectId = segments[segments.length - 1]
    if (!publicKey || !projectId) return null
    const prefixSegments = segments.slice(0, -1)
    const basePath = prefixSegments.length > 0 ? `/${prefixSegments.join('/')}` : ''
    const endpointUrl = `${parsed.protocol}//${parsed.host}${basePath}/api/${projectId}/envelope/`
    return { endpointUrl, publicKey, projectId, rawDsn: trimmed }
  } catch {
    return null
  }
}

function makeHexEventId(): string {
  return secureHexToken(16)
}

/** Formats a LoggedError into a zero-dependency Sentry Envelope payload. */
export function buildSentryEnvelope(
  entry: LoggedError,
  dsn: string,
  release: string = `minadent-aistudio@${APP_VERSION}`
): string {
  const eventId = makeHexEventId()
  const envelopeHeader = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn,
  })
  const itemHeader = JSON.stringify({ type: 'event' })
  const payload = JSON.stringify({
    event_id: eventId,
    timestamp: entry.timestamp,
    platform: 'javascript',
    level: 'error',
    release,
    environment: import.meta.env?.MODE || 'production',
    tags: {
      app: 'minadent-aistudio',
      source: entry.source,
    },
    request: {
      url: scrubPii(entry.url),
    },
    exception: {
      values: [
        {
          type: `Minadent_${entry.source}`,
          value: scrubPii(entry.message),
          stacktrace: entry.stack
            ? { frames: [{ filename: scrubPii(entry.url || 'app'), function: scrubPii(entry.stack).slice(0, 2000) }] }
            : undefined,
        },
      ],
    },
    breadcrumbs: {
      values: (entry.breadcrumbs || []).map((b) => ({
        timestamp: b.timestamp,
        category: b.category,
        message: scrubPii(b.message),
        data: b.data,
      })),
    },
    extra: entry.context ? { context: scrubPii(entry.context).slice(0, 2000) } : undefined,
  })
  return `${envelopeHeader}\n${itemHeader}\n${payload}`
}

export function getRuntimeTelemetryConfig(): RuntimeTelemetryConfig {
  try {
    if (typeof localStorage === 'undefined') return { sentryDsn: '', webhookUrl: '' }
    const raw = localStorage.getItem(TELEMETRY_RUNTIME_KEY)
    if (!raw) return { sentryDsn: '', webhookUrl: '' }
    const parsed = JSON.parse(raw) as Partial<RuntimeTelemetryConfig>
    return {
      sentryDsn: typeof parsed.sentryDsn === 'string' ? parsed.sentryDsn.trim() : '',
      webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl.trim() : '',
    }
  } catch {
    return { sentryDsn: '', webhookUrl: '' }
  }
}

export function setRuntimeTelemetryConfig(input: Partial<RuntimeTelemetryConfig>): { ok: boolean; error?: string } {
  const sentryDsn = (input.sentryDsn ?? '').trim()
  const webhookUrl = (input.webhookUrl ?? '').trim()

  if (sentryDsn && !parseSentryDsn(sentryDsn)) {
    return { ok: false, error: 'فرمت Sentry DSN معتبر نیست (مثال: https://key@o0.ingest.sentry.io/123)' }
  }
  if (webhookUrl) {
    try {
      const u = new URL(webhookUrl)
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        return { ok: false, error: 'آدرس Webhook باید با https:// یا http:// شروع شود' }
      }
    } catch {
      return { ok: false, error: 'آدرس Webhook معتبر نیست' }
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      if (!sentryDsn && !webhookUrl) {
        localStorage.removeItem(TELEMETRY_RUNTIME_KEY)
      } else {
        localStorage.setItem(TELEMETRY_RUNTIME_KEY, JSON.stringify({ sentryDsn, webhookUrl }))
      }
    }
    return { ok: true }
  } catch {
    return { ok: false, error: 'خطا در ذخیره‌سازی تنظیمات تله‌متری روی حافظه مرورگر' }
  }
}

export function clearRuntimeTelemetryConfig(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TELEMETRY_RUNTIME_KEY)
    }
  } catch {
    // ignore storage failures
  }
}

function getTelemetryConfig(): { sentryDsn: string | null; webhookUrl: string | null; source: TelemetryStatus['source'] } {
  const runtime = getRuntimeTelemetryConfig()
  const env = (import.meta as { env?: Record<string, string | undefined> }).env
  const envSentry = env?.VITE_SENTRY_DSN?.trim() || null
  const envWebhook = env?.VITE_TELEMETRY_WEBHOOK_URL?.trim() || null

  const sentryDsn = runtime.sentryDsn || envSentry
  const webhookUrl = runtime.webhookUrl || envWebhook
  const source: TelemetryStatus['source'] =
    runtime.sentryDsn || runtime.webhookUrl ? 'runtime' : envSentry || envWebhook ? 'env' : 'none'

  return { sentryDsn, webhookUrl, source }
}

export function addBreadcrumb(
  category: BreadcrumbCategory,
  message: string,
  data?: Record<string, string | number | boolean>
) {
  try {
    const cleanData = data
      ? Object.fromEntries(
          Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? scrubPii(v) : v])
        )
      : undefined
    const crumb: BreadcrumbEntry = {
      timestamp: new Date().toISOString(),
      category,
      message: scrubPii(message),
      ...(cleanData ? { data: cleanData } : {}),
    }
    const existing = getBreadcrumbs()
    const updated = [...existing, crumb].slice(-MAX_BREADCRUMBS)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BREADCRUMBS_KEY, JSON.stringify(updated))
    }
  } catch {
    // Breadcrumb capture must never throw or disrupt clinical workflows.
  }
}

export function getBreadcrumbs(): BreadcrumbEntry[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(BREADCRUMBS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearBreadcrumbs() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BREADCRUMBS_KEY)
    }
  } catch {
    // ignore storage failures
  }
}

function forwardErrorToRemote(entry: LoggedError) {
  try {
    if (typeof fetch !== 'function' || isDemoMode()) return
    const { sentryDsn, webhookUrl } = getTelemetryConfig()

    if (sentryDsn) {
      const parsed = parseSentryDsn(sentryDsn)
      if (parsed) {
        const envelope = buildSentryEnvelope(entry, parsed.rawDsn)
        const target = `${parsed.endpointUrl}?sentry_key=${encodeURIComponent(parsed.publicKey)}&sentry_version=7`
        void fetch(target, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-sentry-envelope' },
          body: envelope,
          keepalive: true,
        }).catch(() => {})
        return
      }
    }

    if (webhookUrl) {
      void fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'minadent-aistudio',
          version: APP_VERSION,
          entry,
        }),
        keepalive: true,
      }).catch(() => {})
    }
  } catch {
    // Remote forwarding must never raise errors to the caller.
  }
}

export function logError(error: unknown, source: LoggedError['source'], context?: string) {
  try {
    const rawMessage = error instanceof Error ? error.message : String(error)
    const rawStack = error instanceof Error ? (error.stack ?? null) : null
    const rawUrl = typeof window !== 'undefined' ? window.location.href : ''

    const entry: LoggedError = {
      id: securePrefixedId('err'),
      message: scrubPii(rawMessage),
      stack: rawStack ? scrubPii(rawStack) : null,
      source,
      context: context ? scrubPii(context) : null,
      url: scrubPii(rawUrl),
      timestamp: new Date().toISOString(),
      breadcrumbs: getBreadcrumbs(),
    }

    if (typeof localStorage !== 'undefined') {
      const existing = getErrorLog()
      const updated = [entry, ...existing].slice(0, MAX_ENTRIES)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    }

    forwardErrorToRemote(entry)
  } catch {
    // Logging must never itself throw and cause a secondary crash.
  }
}

export function getErrorLog(): LoggedError[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearErrorLog() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // ignore storage failures
  }
}

export function getTelemetryStatus(): TelemetryStatus {
  const { sentryDsn, webhookUrl, source } = getTelemetryConfig()
  const sentryValid = sentryDsn ? Boolean(parseSentryDsn(sentryDsn)) : false
  const provider: TelemetryStatus['provider'] = sentryValid
    ? 'sentry'
    : webhookUrl
      ? 'webhook'
      : 'local-only'

  return {
    localCount: getErrorLog().length,
    breadcrumbCount: getBreadcrumbs().length,
    remoteEnabled: provider !== 'local-only',
    provider,
    source,
  }
}

export async function sendTestTelemetryEvent(): Promise<{
  delivered: boolean
  mode: TelemetryStatus['provider']
  message: string
}> {
  const status = getTelemetryStatus()
  if (isDemoMode()) {
    return {
      delivered: false,
      mode: status.provider,
      message: 'در حالت دمو (?demo=1) ارسال شبکه به سرور خارجی برای محافظت داده‌ها مسدود است.',
    }
  }
  const { sentryDsn, webhookUrl } = getTelemetryConfig()
  const syntheticEntry: LoggedError = {
    id: securePrefixedId('test'),
    message: scrubPii('Minadent telemetry health test (sample PII 09120000000 / 0012345678 redacted)'),
    stack: null,
    source: 'window',
    context: 'Settings Diagnostic Self-Test',
    url: typeof window !== 'undefined' ? scrubPii(window.location.href) : 'app',
    timestamp: new Date().toISOString(),
    breadcrumbs: getBreadcrumbs().slice(-5),
  }

  if (sentryDsn) {
    const parsed = parseSentryDsn(sentryDsn)
    if (parsed && typeof fetch === 'function') {
      try {
        const envelope = buildSentryEnvelope(syntheticEntry, parsed.rawDsn)
        const target = `${parsed.endpointUrl}?sentry_key=${encodeURIComponent(parsed.publicKey)}&sentry_version=7`
        const res = await fetch(target, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-sentry-envelope' },
          body: envelope,
        })
        return {
          delivered: res.ok,
          mode: 'sentry',
          message: res.ok
            ? `رویداد آزمایشی (بدون PII) با موفقیت به Sentry پروژه ${parsed.projectId} ارسال شد.`
            : `پاسخ Sentry: وضعیت ${res.status}`,
        }
      } catch (e) {
        return {
          delivered: false,
          mode: 'sentry',
          message: `خطا در ارسال به Sentry: ${e instanceof Error ? e.message : 'Network error'}`,
        }
      }
    }
  }

  if (webhookUrl && typeof fetch === 'function') {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: 'minadent-aistudio', version: APP_VERSION, test: true, entry: syntheticEntry }),
      })
      return {
        delivered: res.ok,
        mode: 'webhook',
        message: res.ok ? 'رویداد آزمایشی (بدون PII) به Webhook ارسال شد.' : `پاسخ Webhook: وضعیت ${res.status}`,
      }
    } catch (e) {
      return {
        delivered: false,
        mode: 'webhook',
        message: `خطا در ارسال به Webhook: ${e instanceof Error ? e.message : 'Network error'}`,
      }
    }
  }

  return {
    delivered: true,
    mode: 'local-only',
    message: 'تست پاک‌سازی PII انجام شد (وضعیت فعلی: ذخیره‌سازی محلی امن بدون DSN/Webhook خارجی).',
  }
}

export function exportDiagnosticBundle(): string {
  const status = getTelemetryStatus()
  return JSON.stringify(
    {
      app: 'minadent-aistudio',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      telemetryStatus: status,
      breadcrumbs: getBreadcrumbs(),
      errors: getErrorLog(),
    },
    null,
    2
  )
}

/** Call once at app startup to catch anything outside React's render tree. */
export function initGlobalErrorLogging() {
  if (typeof window === 'undefined') return
  window.addEventListener('error', (event) => {
    logError(event.error ?? event.message, 'window')
  })
  window.addEventListener('unhandledrejection', (event) => {
    logError(event.reason, 'promise')
  })
}
