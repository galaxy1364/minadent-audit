// @vitest-environment jsdom
/**
 * PHASE 10 — MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10
 * تست‌های سخت و استرس ضدتکرار (Adversarial & Idempotency Stress Tests):
 * ۱. MD-STRESS-DOUBLE-CLICK-PAYOUT-001: جلوگیری از پرداخت مضاعف (Double-Click / Multi-Tab) در تسویه پزشک و قفل دوره بسته
 * ۲. MD-STRESS-CHEQUE-LIFECYCLE-002: چرخه کامل چک صیادی (واگذاری -> پاس شدن بدون اعتبار مضاعف -> برگشت با سند معکوس REV:CHQ) و تفکیک صندوق نقد از خرج چک
 * ۳. MD-STRESS-AUTH-SIGNOUT-RELOGIN-003: پایداری ورود مجدد مدیر پس از خروج (signOut) حتی در صورت قطعی لحظه‌ای جدول users روی اینترنت ایران (LAST_VERIFIED_PROFILE_KEY)
 * ۴. MD-STRESS-BUILD-VERSION-3815-004: ارتقای خودکار شماره بیلد به نسخه >= 3.8.15 در تمام فایل‌های انتشار
 */
import 'fake-indexeddb/auto'
import React from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  buildDoctorSettlementSummary,
  validateDoctorPayout,
  validatePeriodClose,
  validateClosedPeriodAdjustment,
  type DoctorSettlementEntry,
  type DoctorPeriodCloseRecord,
} from './doctorSettlementLedger'
import {
  planChequeStatusTransition,
  separateCashAndEndorsementFlows,
  type ChequeLedgerPayment,
} from './chequeValidation'
import { AuthProvider, useAuth, CACHED_PROFILE_KEY, LAST_VERIFIED_PROFILE_KEY } from './auth'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import { db } from './db'

const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()
const mockSignInWithPassword = vi.fn()
const mockSignOut = vi.fn()
const mockFrom = vi.fn()

vi.mock('./supabase', () => ({
  hasSupabaseCredentials: true,
  supabase: {
    auth: {
      getSession: (...args: any[]) => mockGetSession(...args),
      onAuthStateChange: (...args: any[]) => mockOnAuthStateChange(...args),
      signInWithPassword: (...args: any[]) => mockSignInWithPassword(...args),
      signOut: (...args: any[]) => mockSignOut(...args),
    },
    from: (...args: any[]) => mockFrom(...args),
  },
}))
vi.mock('./sync', () => ({
  enqueueSync: vi.fn(),
  withSyncPaused: async (fn: () => Promise<any>) => await fn(),
}))
vi.mock('./auditLog', () => ({ currentActor: { name: null, role: null } }))
vi.mock('./errorLog', () => ({ logError: vi.fn() }))

let authRef: ReturnType<typeof useAuth>
function Probe() {
  authRef = useAuth()
  return <div data-testid="role">{authRef.profile?.role ?? 'none'}</div>
}

const OWNER_UUID = '11111111-2222-4333-8444-555555555555'
const CLINIC_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const OWNER_PROFILE = {
  id: OWNER_UUID,
  clinic_id: CLINIC_UUID,
  full_name: 'مصطفی حسن‌وند',
  role: 'owner',
  doctor_id: null,
  is_active: true,
}

describe('PHASE 10 — MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10: تست‌های سخت ضدتکرار مالی، پایداری ورود پس از خروج و بیلد ۳.۸.۱۵', () => {
  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    mockGetSession.mockReset().mockResolvedValue({ data: { session: null } })
    mockOnAuthStateChange.mockReset().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } })
    mockSignInWithPassword.mockReset()
    mockSignOut.mockReset().mockResolvedValue({ error: null })
    mockFrom.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('MD-STRESS-DOUBLE-CLICK-PAYOUT-001: جلوگیری ۱۰۰٪ از ثبت پرداخت تکراری تسویه پزشک در دوبارکلیک/دو تب هم‌زمان و قفل دوره بسته', () => {
    const period = { start: '2026-10-23', end: '2026-11-21' }
    const earnedShare = 18_500_000
    const initialSummary = buildDoctorSettlementSummary({
      doctorId: 'doc-mina',
      period,
      earnedShare,
      entries: [],
      closedPeriods: [],
    })
    expect(initialSummary.unpaidBalance).toBe(18_500_000)

    const idempotencyKey = 'payout-doc-mina-1405-08-10000000'
    const firstValidation = validateDoctorPayout({
      summary: initialSummary,
      amount: 10_000_000,
      idempotencyKey,
      existingEntries: [],
    })
    expect(firstValidation.valid).toBe(true)

    const entriesAfterFirst: DoctorSettlementEntry[] = [
      {
        id: 'p1',
        clinic_id: CLINIC_UUID,
        doctor_id: 'doc-mina',
        period_start: period.start,
        period_end: period.end,
        entry_type: 'payout',
        amount: 10_000_000,
        payment_date: '2026-11-05',
        status: 'completed',
        idempotency_key: idempotencyKey,
      },
    ]

    const summaryAfterFirstPayout = buildDoctorSettlementSummary({
      doctorId: 'doc-mina',
      period,
      earnedShare,
      entries: entriesAfterFirst,
      closedPeriods: [],
    })
    expect(summaryAfterFirstPayout.unpaidBalance).toBe(8_500_000)

    const duplicateClick = validateDoctorPayout({
      summary: summaryAfterFirstPayout,
      amount: 10_000_000,
      idempotencyKey,
      existingEntries: entriesAfterFirst,
    })
    expect(duplicateClick.valid).toBe(false)
    expect(duplicateClick.error).toContain('تکراری')

    const overPayout = validateDoctorPayout({
      summary: summaryAfterFirstPayout,
      amount: 9_000_000,
      idempotencyKey: 'payout-doc-mina-over',
      existingEntries: entriesAfterFirst,
    })
    expect(overPayout.valid).toBe(false)
    expect(overPayout.error).toContain('ماندهٔ تسویه‌نشدهٔ پزشک')

    // MD-DOC-SETTLE-STRAND-010: بستن دوره با ماندهٔ پرداخت‌نشده باید رد شود تا طلب پزشک بلاتکلیف نماند
    const strandedClose = validatePeriodClose({ summary: summaryAfterFirstPayout, closedBy: OWNER_UUID })
    expect(strandedClose.valid).toBe(false)
    expect(strandedClose.error).toContain('MD-DOC-SETTLE-STRAND-010')

    // MD-DOC-SETTLE-OVERLAP-014: بازهٔ هم‌پوشان (۲۳ مهر تا ۳۰ آبان) نباید پرداخت دوباره را مجاز کند
    const widerPeriod = { start: '2026-10-23', end: '2026-11-30' }
    const widerSummary = buildDoctorSettlementSummary({
      doctorId: 'doc-mina',
      period: widerPeriod,
      earnedShare: 20_000_000,
      entries: entriesAfterFirst,
      closedPeriods: [],
    })
    expect(widerSummary.unpaidBalance).toBe(20_000_000) // خلاصهٔ بازهٔ متفاوت پرداخت قبلی را نمی‌بیند
    const overlapPayout = validateDoctorPayout({
      summary: widerSummary,
      amount: 20_000_000,
      idempotencyKey: 'payout-wider',
      existingEntries: entriesAfterFirst,
    })
    expect(overlapPayout.valid).toBe(false)
    expect(overlapPayout.error).toContain('MD-DOC-SETTLE-OVERLAP-014')

    // بازهٔ بعدی بدون هم‌پوشانی مجاز است
    const nextSummary = buildDoctorSettlementSummary({
      doctorId: 'doc-mina',
      period: { start: '2026-11-22', end: '2026-12-21' },
      earnedShare: 5_000_000,
      entries: entriesAfterFirst,
      closedPeriods: [],
    })
    expect(
      validateDoctorPayout({
        summary: nextSummary,
        amount: 5_000_000,
        idempotencyKey: 'payout-next',
        existingEntries: entriesAfterFirst,
      }).valid
    ).toBe(true)

    const entriesFull: DoctorSettlementEntry[] = [
      ...entriesAfterFirst,
      {
        id: 'p2',
        clinic_id: CLINIC_UUID,
        doctor_id: 'doc-mina',
        period_start: period.start,
        period_end: period.end,
        entry_type: 'payout',
        amount: 8_500_000,
        payment_date: '2026-11-05',
        status: 'completed',
        idempotency_key: 'payout-2',
      },
    ]
    const closedPeriods: DoctorPeriodCloseRecord[] = [
      {
        id: 'close-1',
        clinic_id: CLINIC_UUID,
        doctor_id: 'doc-mina',
        period_start: period.start,
        period_end: period.end,
        closed_at: '2026-11-05T20:00:00Z',
        closed_by: OWNER_UUID,
        locked_earned_share: earnedShare,
        locked_paid_amount: earnedShare,
      },
    ]

    const closedSummary = buildDoctorSettlementSummary({
      doctorId: 'doc-mina',
      period,
      earnedShare,
      entries: entriesFull,
      closedPeriods,
    })
    expect(closedSummary.isPeriodClosed).toBe(true)
    expect(
      validateDoctorPayout({
        summary: closedSummary,
        amount: 1_000_000,
        idempotencyKey: 'payout-after-close',
        existingEntries: entriesFull,
      }).valid
    ).toBe(false)
    expect(
      validateClosedPeriodAdjustment({ summary: closedSummary, deltaAmount: 500_000, reason: '' }).valid
    ).toBe(false)
    expect(
      validateClosedPeriodAdjustment({
        summary: closedSummary,
        deltaAmount: 500_000,
        reason: 'سند اصلاحی تاییدشده مدیریت بابت کسری لابراتوار',
      }).valid
    ).toBe(true)
  })

  it('MD-STRESS-CHEQUE-LIFECYCLE-002: استرس چرخه چک صیادی (واگذاری -> پاس شدن -> برگشت خوردن) بدون دوباره‌شماری و با سند معکوس REV:CHQ', () => {
    const cheque = {
      id: 'chq-stress-900',
      clinic_id: CLINIC_UUID,
      patient_id: 'pat-900',
      amount: 25_000_000,
      status: 'pending',
      purpose: 'payment' as const,
      cheque_number: '99887766',
      bank_name: 'بانک سامان',
      due_date: '2026-12-01',
      payment_plan_id: null,
    }

    const step1Transfer = planChequeStatusTransition(cheque, 'transferred', [], {
      transferred_to_name: 'لابراتوار دیجیتال پارس',
      transferred_to_type: 'laboratory',
      transferred_date: '1405/08/14',
    })
    expect(step1Transfer.allowed).toBe(true)
    expect(step1Transfer.creditPaymentToCreate).not.toBeNull()
    expect(step1Transfer.creditPaymentToCreate?.payment_method).toBe('cheque_endorsement')

    const endorsementPayment: ChequeLedgerPayment = {
      id: 'pay-endorse-900',
      patient_id: 'pat-900',
      amount: 25_000_000,
      payment_method: 'cheque_endorsement',
      reference: 'CHQ:chq-stress-900',
      status: 'completed',
    }

    const step2ClearAfterTransfer = planChequeStatusTransition(
      { ...cheque, status: 'transferred' },
      'cleared',
      [endorsementPayment]
    )
    expect(step2ClearAfterTransfer.allowed).toBe(true)
    expect(step2ClearAfterTransfer.creditPaymentToCreate).toBeNull()

    const step3Bounce = planChequeStatusTransition(
      { ...cheque, status: 'transferred' },
      'bounced',
      [endorsementPayment]
    )
    expect(step3Bounce.allowed).toBe(true)
    expect(step3Bounce.reversalPaymentToCreate).not.toBeNull()
    expect(step3Bounce.reversalPaymentToCreate?.amount).toBe(-25_000_000)

    const reversalPayment: ChequeLedgerPayment = {
      id: 'pay-rev-900',
      patient_id: 'pat-900',
      amount: -25_000_000,
      payment_method: 'cheque_endorsement',
      reference: 'REV:CHQ:chq-stress-900:pay-endorse-900',
      status: 'completed',
    }

    const step4DuplicateBounce = planChequeStatusTransition(
      { ...cheque, status: 'bounced' },
      'bounced',
      [endorsementPayment, reversalPayment]
    )
    expect(step4DuplicateBounce.reversalPaymentToCreate).toBeNull()

    const cashPayment: ChequeLedgerPayment = {
      id: 'pay-cash-900',
      patient_id: 'pat-900',
      amount: 12_000_000,
      payment_method: 'cash',
      reference: null,
      status: 'completed',
    }
    const flows = separateCashAndEndorsementFlows([cashPayment, endorsementPayment])
    expect(flows.cashAndBankTotal).toBe(12_000_000)
    expect(flows.nonCashEndorsementTotal).toBe(25_000_000)
  })

  it('MD-STRESS-AUTH-SIGNOUT-RELOGIN-003: ورود مدیر، خروج (signOut) و ورود مجدد در زمان اختلال شبکه روی جدول users بدون قفل شدن پروفایل', async () => {
    const fakeSession = {
      access_token: 'real-jwt',
      refresh_token: 'real-refresh',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }
    mockSignInWithPassword.mockResolvedValue({
      data: { session: fakeSession, user: fakeSession.user },
      error: null,
    })

    let usersTableHealthy = true
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockImplementation(async () => {
            if (!usersTableHealthy) {
              return { data: null, error: { message: 'Failed to fetch users', status: 0 } }
            }
            return { data: OWNER_PROFILE, error: null }
          }),
        }),
      }),
    })

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )

    await act(async () => {
      await authRef.signIn('mostafa.hasanvand@gmail.com', 'OwnerSecret!123')
    })
    expect(authRef.profile?.role).toBe('owner')
    expect(localStorage.getItem(LAST_VERIFIED_PROFILE_KEY)).toBeTruthy()

    await act(async () => {
      await authRef.signOut()
    })
    expect(authRef.session).toBeNull()
    expect(authRef.profile).toBeNull()
    expect(localStorage.getItem(CACHED_PROFILE_KEY)).toBeNull()

    usersTableHealthy = false
    await act(async () => {
      await authRef.signIn('mosrafa.hasanvand@gmail.cim', 'OwnerSecret!123')
    })

    await waitFor(() => {
      expect(authRef.profile?.id).toBe(OWNER_UUID)
      expect(authRef.profile?.role).toBe('owner')
    })
  })

  it('MD-STRESS-BUILD-VERSION-3815-004: نسخه بیلد برنامه به 3.8.15+ ارتقا یافته و در تمام فایل‌های انتشار همگام است', () => {
    const appRoot = join(__dirname, '..', '..')
    const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'))
    const versionJson = JSON.parse(readFileSync(join(appRoot, 'public', 'version.json'), 'utf8'))
    const sw = readFileSync(join(appRoot, 'public', 'sw.js'), 'utf8')
    const html = readFileSync(join(appRoot, 'index.html'), 'utf8')

    const parts = APP_VERSION.split('.').map(Number)
    expect(parts[0]).toBe(3)
    expect(parts[1]).toBe(8)
    expect(parts[2]).toBeGreaterThanOrEqual(15)

    expect(pkg.version).toBe(APP_VERSION)
    expect(versionJson.version).toBe(APP_VERSION)
    expect(sw).toContain(`const CACHE_NAME = 'minadent-v${APP_VERSION}'`)
    expect(html).toContain(`/manifest.json?v=${APP_VERSION}`)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-ADVERSARIAL-STRESS-AND-RESILIENCE-LOOP-10')
  })
})
