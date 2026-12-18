import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  scrubPii,
  parseSentryDsn,
  buildSentryEnvelope,
  addBreadcrumb,
  getBreadcrumbs,
  clearBreadcrumbs,
  logError,
  getErrorLog,
  clearErrorLog,
  exportDiagnosticBundle,
  getTelemetryStatus,
  getRuntimeTelemetryConfig,
  setRuntimeTelemetryConfig,
  clearRuntimeTelemetryConfig,
  sendTestTelemetryEvent,
  type LoggedError,
} from '../lib/errorLog'
import { BUNDLED_SUPABASE_MIGRATIONS, RLS_SMOKE_VERIFICATION_SQL } from '../lib/supabaseDiagnostics'

describe('MD-TST-OBS-0001: Observability, PII Scrubbing & Sentry Envelope Pipeline', () => {
  beforeEach(() => {
    clearErrorLog()
    clearBreadcrumbs()
    vi.restoreAllMocks()
  })

  it('scrubs Iranian 10-digit national IDs, 09xx mobile numbers, emails, and Bearer/JWT tokens while preserving Persian context', () => {
    const raw =
      'خطای ثبت بیمار با کد ملی 0012345678 و موبایل 09123456789 و ایمیل patient@clinic.ir با توکن Bearer abc123.xyz and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig456'
    const cleaned = scrubPii(raw)

    expect(cleaned).not.toContain('0012345678')
    expect(cleaned).not.toContain('09123456789')
    expect(cleaned).not.toContain('patient@clinic.ir')
    expect(cleaned).not.toContain('abc123.xyz')
    expect(cleaned).not.toContain('eyJhbGciOiJIUzI1NiJ9')
    expect(cleaned).toContain('[ID_REDACTED]')
    expect(cleaned).toContain('[PHONE_REDACTED]')
    expect(cleaned).toContain('[EMAIL_REDACTED]')
    expect(cleaned).toContain('Bearer [TOKEN_REDACTED]')
    expect(cleaned).toContain('[JWT_REDACTED]')
    expect(cleaned).toContain('خطای ثبت بیمار')
  })

  it('parses Sentry DSN and formats valid zero-dependency Sentry Envelope JSON lines without PII leakage', () => {
    const dsn = 'https://pub123456@o450000.ingest.sentry.io/4509999'
    const parsed = parseSentryDsn(dsn)
    expect(parsed).toEqual({
      endpointUrl: 'https://o450000.ingest.sentry.io/api/4509999/envelope/',
      publicKey: 'pub123456',
      projectId: '4509999',
      rawDsn: dsn,
    })

    const fakeError: LoggedError = {
      id: 'err-1',
      message: 'Payment failed for phone 09121112233 and NID 1234567890',
      stack: 'Error: Payment failed\n    at submit (Billing.tsx:100:5)',
      source: 'react',
      context: 'Component stack',
      url: 'https://minadent-audit.vercel.app/#/patients/p1',
      timestamp: '2026-12-13T12:00:00.000Z',
      breadcrumbs: [
        { timestamp: '2026-12-13T11:59:58.000Z', category: 'navigation', message: '/patients/p1' },
      ],
    }

    const envelope = buildSentryEnvelope(fakeError, dsn, 'minadent-aistudio@3.8.250')
    const lines = envelope.split('\n')
    expect(lines).toHaveLength(3)

    const envHeader = JSON.parse(lines[0])
    const itemHeader = JSON.parse(lines[1])
    const payload = JSON.parse(lines[2])

    expect(envHeader.dsn).toBe(dsn)
    expect(itemHeader.type).toBe('event')
    expect(payload.release).toBe('minadent-aistudio@3.8.250')
    expect(payload.exception.values[0].value).not.toContain('09121112233')
    expect(payload.exception.values[0].value).not.toContain('1234567890')
    expect(payload.breadcrumbs.values).toHaveLength(1)
  })

  it('caps rolling breadcrumbs at 30 entries and includes sanitized state in exportDiagnosticBundle()', () => {
    for (let i = 1; i <= 35; i++) {
      addBreadcrumb('navigation', `/route-${i}`, { contact: '09120001122' })
    }
    const crumbs = getBreadcrumbs()
    expect(crumbs).toHaveLength(30)
    expect(crumbs[0].message).toBe('/route-6')
    expect(crumbs[29].message).toBe('/route-35')
    expect(crumbs[29].data?.contact).toBe('[PHONE_REDACTED]')

    logError(new Error('Crash with 09129998877'), 'window')
    const bundle = JSON.parse(exportDiagnosticBundle())
    expect(bundle.app).toBe('minadent-aistudio')
    expect(bundle.breadcrumbs).toHaveLength(30)
    expect(bundle.errors).toHaveLength(1)
    expect(bundle.errors[0].message).toContain('[PHONE_REDACTED]')

    const status = getTelemetryStatus()
    expect(status.localCount).toBe(1)
    expect(status.breadcrumbCount).toBe(30)
  })

  it('never throws when localStorage throws QuotaExceededError', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })

    expect(() => logError(new Error('Storage full'), 'promise')).not.toThrow()
    expect(() => addBreadcrumb('clinical', 'save attempt')).not.toThrow()
    expect(spy).toHaveBeenCalled()
  })

  it('supports runtime in-app Sentry/Webhook telemetry configuration, validation, and bundled Supabase SQL scripts', async () => {
    clearRuntimeTelemetryConfig()
    expect(getTelemetryStatus().provider).toBe('local-only')

    expect(setRuntimeTelemetryConfig({ sentryDsn: 'not-a-valid-url' }).ok).toBe(false)
    expect(setRuntimeTelemetryConfig({ webhookUrl: 'ftp://invalid.local/hook' }).ok).toBe(false)

    const valid = setRuntimeTelemetryConfig({ sentryDsn: 'https://pub999@o123.ingest.sentry.io/456' })
    expect(valid.ok).toBe(true)
    expect(getRuntimeTelemetryConfig().sentryDsn).toBe('https://pub999@o123.ingest.sentry.io/456')

    const status = getTelemetryStatus()
    expect(status.provider).toBe('sentry')
    expect(status.source).toBe('runtime')
    expect(status.remoteEnabled).toBe(true)

    clearRuntimeTelemetryConfig()
    expect(getTelemetryStatus().provider).toBe('local-only')

    const testResult = await sendTestTelemetryEvent()
    expect(testResult.delivered).toBe(true)
    expect(testResult.mode).toBe('local-only')

    expect(BUNDLED_SUPABASE_MIGRATIONS).toHaveLength(2)
    expect(BUNDLED_SUPABASE_MIGRATIONS[0].sql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(BUNDLED_SUPABASE_MIGRATIONS[1].sql).toContain('record_payment_atomic')
    expect(RLS_SMOKE_VERIFICATION_SQL).toContain('ROLLBACK')
  })
})
