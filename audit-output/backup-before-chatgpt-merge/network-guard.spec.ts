import { test, expect } from '@playwright/test'
import { installStrictNetworkGuard } from './network-guard'

/**
 * ENA DENTAL AUDIT — NETWORK GUARD SPEC & NEGATIVE CONTROLS
 * MinaDent v1.236.72
 *
 * هدف:
 * اجرای آزمون‌های کنترل منفی جهت راستی‌آزمایی عملکرد Fail-Closed خود گارد
 */

test.describe('گارد ایزولاسیون شبکه — آزمون‌های کنترل منفی (Self-Test)', () => {
  test('آزمون کنترل منفی ۱: تلاش آزمایشی HTTP به دامنه رزروشده invalid مسدود و ثبت می‌شود', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    // ارسال درخواست به یک دامنه شبیه‌سازی‌شده نامعتبر
    const testTarget = 'http://probe-test.supabase.invalid/rest/v1/health'
    let requestFailed = false

    try {
      await page.goto(testTarget, { timeout: 3000 })
    } catch {
      requestFailed = true
    }

    // اثبات کارکرد گارد:
    // الف) درخواست نباید از کلاینت خارج شده و پاسخ موفق گرفته باشد
    expect(requestFailed).toBe(true)
    // ب) تلاش نقض باید در آرایه ثبت شده باشد
    expect(session.violations.some((v) => v.includes(testTarget))).toBe(true)
  })

  test('آزمون کنترل منفی ۲: تلاش آزمایشی WebSocket به مقصد رزروشده invalid مسدود و ثبت می‌شود', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    // تلاش برای اتصال WS به دامنه رزروشده
    const wsTarget = 'ws://realtime-probe.supabase.invalid/socket/websocket'

    await page.evaluate((targetUrl) => {
      return new Promise<void>((resolve) => {
        try {
          const ws = new WebSocket(targetUrl)
          ws.onerror = () => resolve()
          ws.onclose = () => resolve()
          setTimeout(() => resolve(), 1000)
        } catch {
          resolve()
        }
      })
    }, wsTarget)

    // اثبات کارکرد گارد در پایش WebSocket:
    expect(session.violations.some((v) => v.includes(wsTarget) || v.includes('supabase.invalid'))).toBe(true)
  })

  test('آزمون کنترل منفی ۳: ریدارکت احتمالی از سرور محلی به مقصد خارجی مسدود می‌شود', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    // شبیه‌سازی ریدارکت توسط یک مسیر تستی داخلی
    await context.route('http://127.0.0.1:4173/test-external-redirect', (route) => {
      return route.fulfill({
        status: 302,
        headers: {
          Location: 'http://redirect-target.supabase.invalid/escaped',
        },
      })
    })

    let navigationAborted = false

    try {
      await page.goto('http://127.0.0.1:4173/test-external-redirect', { timeout: 3000 })
    } catch {
      navigationAborted = true
    }

    // مرورگر تلاش می‌کند به آدرس Location برود؛ گارد شبکه باید آن مقصد خارجی را مسدود و ثبت کند
    expect(navigationAborted).toBe(true)
    expect(session.violations.some((v) => v.includes('redirect-target.supabase.invalid'))).toBe(true)
  })
})
