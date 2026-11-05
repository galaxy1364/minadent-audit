// @vitest-environment jsdom
/**
 * PHASE 9 — MD-AUTH-PROFILE-RESILIENCE-LOOP-09
 * تست‌های واقعی شبیه‌سازی کاربر برای:
 * ۱. ورود مدیر (mostafa.hasanvand@gmail.com) و اصلاح خودکار خطای تایپی رایج (mosrafa.hasanvand@gmail.cim)
 * ۲. جلوگیری ۱۰۰٪ از نمایش زودهنگام صفحه «پروفایل معتبر این حساب در دسترس نیست» حین بارگذاری پروفایل از سرور
 * ۳. بازیابی خودکار پروفایل کش‌شده معتبر هنگام باز کردن برنامه در زمان اختلال شبکه در حالت آنلاین (navigator.onLine === true)
 * ۴. رفرش خودکار نشست (refreshSession) هنگام انقضای توکن JWT در زمان باز کردن برنامه و دکمه «تلاش مجدد بارگذاری پروفایل»
 * ۵. مهاجرت امن کش قدیمی (owner-mostafa-001 یا کش بدون مالک اولیه) بدون مسدودسازی ورود مدیر
 * ۶. همگام‌سازی و ارتقای نسخه بیلد (APP_VERSION >= 3.8.14) در تمام فایل‌های انتشار (version.json، sw.js، package.json، index.html)
 */
import 'fake-indexeddb/auto'
import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  AuthProvider,
  useAuth,
  CACHED_PROFILE_KEY,
  OFFLINE_AUTH_KEY,
  normalizeEmailIdentifier,
} from './auth'
import { CACHE_OWNER_KEY, preparePrincipalCache, clearDeviceCacheBoundary } from './cacheBoundary'
import { db } from './db'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'

const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()
const mockSignInWithPassword = vi.fn()
const mockRefreshSession = vi.fn()
const mockSignOut = vi.fn()
const mockFrom = vi.fn()

vi.mock('./supabase', () => ({
  hasSupabaseCredentials: true,
  supabase: {
    auth: {
      getSession: (...args: any[]) => mockGetSession(...args),
      onAuthStateChange: (...args: any[]) => mockOnAuthStateChange(...args),
      signInWithPassword: (...args: any[]) => mockSignInWithPassword(...args),
      refreshSession: (...args: any[]) => mockRefreshSession(...args),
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

function AuthLayoutGateSimulation() {
  const { session, profile, loading, isOffline, retryProfile, signOut, notice } = useAuth()
  if (loading && !(isOffline && session)) {
    return <div data-testid="auth-spinner">در حال بارگذاری...</div>
  }
  if (!session) {
    return <div data-testid="login-screen">{notice || 'صفحه ورود'}</div>
  }
  if (!profile || profile.id !== session?.user.id) {
    return (
      <div role="alert" data-testid="profile-unavailable-alert">
        <p>{notice || 'پروفایل معتبر این حساب در دسترس نیست؛ اتصال را بررسی و دوباره وارد شوید'}</p>
        <button data-testid="retry-profile-btn" onClick={() => void retryProfile()}>
          تلاش مجدد بارگذاری پروفایل
        </button>
        <button data-testid="signout-btn" onClick={() => void signOut()}>
          خروج و ورود دوباره
        </button>
      </div>
    )
  }
  return (
    <div data-testid="clinic-dashboard">
      خوش آمدید {profile.full_name} ({profile.role})
    </div>
  )
}

let latestAuth: ReturnType<typeof useAuth>
function AuthConsumerWithGate() {
  latestAuth = useAuth()
  return <AuthLayoutGateSimulation />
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

describe('PHASE 9 — MD-AUTH-PROFILE-RESILIENCE-LOOP-09: پایداری ورود مدیریت، بازیابی پروفایل و ارتقای بیلد', () => {
  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    mockGetSession.mockReset().mockResolvedValue({ data: { session: null } })
    mockOnAuthStateChange.mockReset().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } })
    mockSignInWithPassword.mockReset()
    mockRefreshSession.mockReset()
    mockSignOut.mockReset().mockResolvedValue({ error: null })
    mockFrom.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('MD-AUTH-TYPO-001: اصلاح خودکار خطاهای تایپی رایج کیبورد موبایل برای ایمیل مدیر (mosrafa.hasanvand@gmail.cim -> mostafa.hasanvand@gmail.com)', () => {
    expect(normalizeEmailIdentifier('mosrafa.hasanvand@gmail.cim')).toBe('mostafa.hasanvand@gmail.com')
    expect(normalizeEmailIdentifier('  Mostafa.Hasanvand@GMAIL.CON  ')).toBe('mostafa.hasanvand@gmail.com')
    expect(normalizeEmailIdentifier('mostafa.hasanvad@gamil.com')).toBe('mostafa.hasanvand@gmail.com')
    expect(normalizeEmailIdentifier('doctor.alavi@gmail.cim')).toBe('doctor.alavi@gmail.com')
  })

  it('MD-AUTH-RACE-002: هنگام ورود با ایمیل مدیر، تا زمان دریافت پروفایل از سرور هرگز صفحه خطای «پروفایل معتبر این حساب در دسترس نیست» نمایش داده نمی‌شود', async () => {
    let resolveProfileQuery!: (val: any) => void
    const delayedProfilePromise = new Promise((resolve) => {
      resolveProfileQuery = resolve
    })

    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: () => delayedProfilePromise,
        }),
      }),
    })

    const fakeSession = {
      access_token: 'real-jwt-token',
      refresh_token: 'real-refresh-token',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }
    mockSignInWithPassword.mockResolvedValue({
      data: { session: fakeSession, user: fakeSession.user },
      error: null,
    })

    render(
      <AuthProvider>
        <AuthConsumerWithGate />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('login-screen')).toBeTruthy()
    })

    // کاربر با mosrafa.hasanvand@gmail.cim لاگین می‌کند؛ درخواست پروفایل هنوز در حال انتظار است
    let signInPromise!: Promise<{ error: string | null }>
    act(() => {
      signInPromise = latestAuth.signIn('mosrafa.hasanvand@gmail.cim', 'StrongOwnerPass!123')
    })

    // بررسی اینکه ایمیل اصلاح‌شده به Supabase ارسال شده و در حین انتظار، اسپینر نمایش داده می‌شود نه خطای پروفایل!
    await waitFor(() => {
      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: 'mostafa.hasanvand@gmail.com',
        password: 'StrongOwnerPass!123',
      })
    })
    expect(screen.queryByTestId('profile-unavailable-alert')).toBeNull()

    // اکنون پاسخ جدول users از سرور می‌رسد
    await act(async () => {
      resolveProfileQuery({ data: OWNER_PROFILE, error: null })
      await signInPromise
    })

    await waitFor(() => {
      expect(screen.getByTestId('clinic-dashboard').textContent).toContain('مصطفی حسن‌وند')
    })
    expect(screen.queryByTestId('profile-unavailable-alert')).toBeNull()
  })

  it('MD-AUTH-NET-FALLBACK-003: هنگام باز کردن برنامه در حالت آنلاین، اگر جدول users به علت اختلال شبکه خطا بدهد، پروفایل کش‌شده معتبر همان کاربر بازیابی می‌شود', async () => {
    localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(OWNER_PROFILE))
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(OWNER_PROFILE))
    localStorage.setItem(OFFLINE_AUTH_KEY, 'true')

    const fakeSession = {
      access_token: 'valid-jwt',
      refresh_token: 'valid-refresh',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }
    mockGetSession.mockResolvedValue({ data: { session: fakeSession } })

    // شبیه‌سازی قطع یا خطای شبکه در زمان خواندن جدول users در حالی که navigator.onLine هنوز true است
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: null,
            error: { message: 'Failed to fetch (network timeout)', status: 0 },
          }),
        }),
      }),
    })

    render(
      <AuthProvider>
        <AuthConsumerWithGate />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('clinic-dashboard').textContent).toContain('مصطفی حسن‌وند')
    })
    expect(screen.queryByTestId('profile-unavailable-alert')).toBeNull()
  })

  it('MD-AUTH-JWT-REFRESH-004: هنگام باز کردن برنامه با توکن منقضی‌شده (401 JWT expired)، نشست به‌صورت خودکار رفرش شده و پروفایل بارگذاری می‌شود و دکمه تلاش مجدد نیز کار می‌کند', async () => {
    const expiredSession = {
      access_token: 'expired-jwt',
      refresh_token: 'valid-refresh',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }
    const freshSession = {
      access_token: 'fresh-jwt',
      refresh_token: 'fresh-refresh',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }

    mockGetSession.mockResolvedValue({ data: { session: expiredSession } })
    mockRefreshSession.mockResolvedValue({ data: { session: freshSession }, error: null })

    let callCount = 0
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockImplementation(async () => {
            callCount++
            if (callCount === 1) {
              return { data: null, error: { message: 'JWT expired', code: 'PGRST301', status: 401 } }
            }
            return { data: OWNER_PROFILE, error: null }
          }),
        }),
      }),
    })

    render(
      <AuthProvider>
        <AuthConsumerWithGate />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('clinic-dashboard').textContent).toContain('مصطفی حسن‌وند')
    })
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
    expect(callCount).toBe(2)
  })

  it('MD-AUTH-RETRY-BTN-005: اگر در دستگاه جدید بدون کش، اینترنت در لحظه اول قطع باشد و سپس وصل شود، دکمه «تلاش مجدد بارگذاری پروفایل» بدون نیاز به خروج پروفایل را بازیابی می‌کند', async () => {
    const fakeSession = {
      access_token: 'valid-jwt',
      refresh_token: 'valid-refresh',
      user: { id: OWNER_UUID, email: 'mostafa.hasanvand@gmail.com' },
    }
    mockGetSession.mockResolvedValue({ data: { session: fakeSession } })

    let serverReachable = false
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockImplementation(async () => {
            if (!serverReachable) {
              return { data: null, error: { message: 'Network unreachable', status: 503 } }
            }
            return { data: OWNER_PROFILE, error: null }
          }),
        }),
      }),
    })

    render(
      <AuthProvider>
        <AuthConsumerWithGate />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('profile-unavailable-alert')).toBeTruthy()
    })

    // اینترنت وصل می‌شود و کاربر روی دکمه «تلاش مجدد بارگذاری پروفایل» کلیک می‌کند
    serverReachable = true
    fireEvent.click(screen.getByTestId('retry-profile-btn'))

    await waitFor(() => {
      expect(screen.getByTestId('clinic-dashboard').textContent).toContain('مصطفی حسن‌وند')
    })
  })

  it('MD-AUTH-CACHE-MIGRATION-006: مهاجرت بدون خطای کش قدیمی (owner-mostafa-001 یا صف سینک بدون مالک اولیه) هنگام ورود واقعی مدیر', async () => {
    // حالت ۱: کش قدیمی با شناسه مصنوعی owner-mostafa-001 از نسخه‌های قبل
    localStorage.setItem(
      CACHE_OWNER_KEY,
      JSON.stringify({ id: 'owner-mostafa-001', clinic_id: CLINIC_UUID, role: 'owner' })
    )
    await db.patients.put({ id: 'pat-legacy-1', clinic_id: CLINIC_UUID, first_name: 'بیمار', last_name: 'قدیمی' } as any)
    await db.sync_queue.add({
      table_name: 'patients',
      operation: 'update',
      record_id: 'pat-legacy-1',
      data: { first_name: 'بیمار به‌روز' },
      created_at: Date.now(),
      retry_count: 0,
    })

    await expect(
      preparePrincipalCache({ id: OWNER_UUID, clinic_id: CLINIC_UUID, role: 'owner' })
    ).resolves.toBeUndefined()

    expect(JSON.parse(localStorage.getItem(CACHE_OWNER_KEY)!).id).toBe(OWNER_UUID)
    expect(await db.patients.count()).toBe(1)

    // تست پاک‌سازی دستی مرز کش دستگاه
    await clearDeviceCacheBoundary()
    expect(localStorage.getItem(CACHE_OWNER_KEY)).toBeNull()
    expect(await db.patients.count()).toBe(0)
  })

  it('MD-BUILD-VERSION-SYNC-007: نسخه بیلد برنامه (APP_VERSION) ارتقا یافته و در تمام فایل‌های انتشار همگام است', () => {
    const appRoot = join(__dirname, '..', '..')
    const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'))
    const versionJson = JSON.parse(readFileSync(join(appRoot, 'public', 'version.json'), 'utf8'))
    const sw = readFileSync(join(appRoot, 'public', 'sw.js'), 'utf8')
    const html = readFileSync(join(appRoot, 'index.html'), 'utf8')

    const parts = APP_VERSION.split('.').map(Number)
    expect(parts[0]).toBe(3)
    expect(parts[1]).toBe(8)
    expect(parts[2]).toBeGreaterThanOrEqual(14)

    expect(pkg.version).toBe(APP_VERSION)
    expect(versionJson.version).toBe(APP_VERSION)
    expect(sw).toContain(`const CACHE_NAME = 'minadent-v${APP_VERSION}'`)
    expect(html).toContain(`/manifest.json?v=${APP_VERSION}`)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-AUTH-PROFILE-RESILIENCE-LOOP-09')
  })
})
