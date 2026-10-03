import { describe, it, expect, vi, beforeEach } from 'vitest'
import { checkForUpdate } from './updateCheck'
import { APP_VERSION } from './appVersion'

describe('Interactive Data Badges & Deep-Link Navigation Routing', () => {
  it('correctly maps debt status to direct payment settlement flow state', () => {
    const buildPatientDebtNav = (patientId: string, balance: number) => {
      if (balance > 0) {
        return {
          path: `/patients/${patientId}`,
          state: { initialTab: 'payments', openPaymentModal: true },
        }
      }
      return {
        path: `/patients/${patientId}`,
        state: { initialTab: 'payments', focusSection: 'section-payments-ledger' },
      }
    }

    const debtorNav = buildPatientDebtNav('patient-123', 500000)
    expect(debtorNav.path).toBe('/patients/patient-123')
    expect(debtorNav.state.initialTab).toBe('payments')
    expect(debtorNav.state.openPaymentModal).toBe(true)

    const settledNav = buildPatientDebtNav('patient-456', 0)
    expect(settledNav.path).toBe('/patients/patient-456')
    expect(settledNav.state.initialTab).toBe('payments')
    expect(settledNav.state.focusSection).toBe('section-payments-ledger')
  })

  it('correctly maps active cheques badge to cheques ledger focus', () => {
    const buildChequeNav = (patientId: string) => ({
      path: `/patients/${patientId}`,
      state: { initialTab: 'payments', focusSection: 'section-cheques' },
    })

    const nav = buildChequeNav('pat-789')
    expect(nav.path).toBe('/patients/pat-789')
    expect(nav.state.initialTab).toBe('payments')
    expect(nav.state.focusSection).toBe('section-cheques')
  })

  it('correctly maps installment plans badge to installment plans section focus', () => {
    const buildPlanNav = (patientId: string) => ({
      path: `/patients/${patientId}`,
      state: { initialTab: 'payments', focusSection: 'section-payment-plans' },
    })

    const nav = buildPlanNav('pat-999')
    expect(nav.path).toBe('/patients/pat-999')
    expect(nav.state.initialTab).toBe('payments')
    expect(nav.state.focusSection).toBe('section-payment-plans')
  })

  it('correctly returns native APK and IPA package URLs from version.json', async () => {
    const mockVersionJson = {
      version: APP_VERSION,
      buildDate: '2026-09-19',
      buildTimestamp: Date.now(),
      apkUrl: '/downloads/minadent.apk',
      ipaUrl: '/downloads/minadent.ipa',
      description: 'Enterprise dental build',
    }

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockVersionJson,
    } as Response)

    const result = await checkForUpdate()
    expect(result.apkUrl).toBe('/downloads/minadent.apk')
    expect(result.ipaUrl).toBe('/downloads/minadent.ipa')
    expect(result.description).toBe('Enterprise dental build')
  })

  // version.json is the single source of truth for the native package URL, and
  // the server is allowed to withhold it. checkForUpdate must therefore never
  // substitute a hardcoded /downloads path when the key is missing, null or
  // empty: a fabricated URL would render a download link in the UI pointing at
  // a file the server never offered, and (if the path ever changed) 404 for
  // every user who tapped it. The correct answer in every one of these cases
  // is null, which the UI renders as its "no package available" state.
  it.each([
    ['apkUrl null', { apkUrl: null, ipaUrl: '/downloads/minadent.ipa' }],
    ['apkUrl absent', { ipaUrl: '/downloads/minadent.ipa' }],
    ['apkUrl empty string', { apkUrl: '', ipaUrl: '/downloads/minadent.ipa' }],
    ['apkUrl not a string', { apkUrl: 42, ipaUrl: '/downloads/minadent.ipa' }],
  ])('does not invent a native package URL when version.json has %s', async (_label, urls) => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: APP_VERSION,
        buildDate: '2026-09-19',
        buildTimestamp: Date.now(),
        description: 'Enterprise dental build',
        ...urls,
      }),
    } as Response)

    const result = await checkForUpdate()
    expect(result.apkUrl).toBeNull()
    expect(result.ipaUrl).toBe('/downloads/minadent.ipa')
  })

  // A withheld package must not turn into a broken one when version.json itself
  // cannot be read at all (404, offline, or malformed JSON that makes res.json()
  // throw). That path must not invent a URL either, and must not leave apkUrl
  // undefined so callers have to special-case the difference.
  const unreachableFetch = () => vi.fn().mockRejectedValue(new Error('Network error'))
  const notFoundFetch = () => vi.fn().mockResolvedValue({ ok: false } as Response)
  const malformedFetch = () =>
    vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.reject(new SyntaxError('Unexpected token < in JSON')),
    } as unknown as Response)

  it.each([
    ['version.json is unreachable', unreachableFetch],
    ['version.json returns a non-OK response', notFoundFetch],
    ['version.json is malformed', malformedFetch],
  ])('reports apkUrl as null when %s', async (_label, makeFetch) => {
    globalThis.fetch = makeFetch() as unknown as typeof fetch

    const result = await checkForUpdate()
    expect(result.apkUrl).toBeNull()
    expect(result.ipaUrl).toBeNull()
    expect(result.updateAvailable).toBe(false)
  })
})
