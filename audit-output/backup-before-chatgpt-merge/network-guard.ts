import { BrowserContext, WebSocketRoute } from '@playwright/test'

/**
 * ENA DENTAL AUDIT — STRICT FAIL-CLOSED NETWORK GUARD HELPER
 * MinaDent v1.236.72
 *
 * الزامات ممیزی فاز A:
 * ۱. استقرار روی BrowserContext پیش از ساخت هر Page
 * ۲. مهار ۱۰۰٪ اتصالات WebSocket با API تایپ‌شده و عدم فراخوانی connectToServer برای موارد غیرمجاز
 * ۳. تفکیک دقیق URL و مسدودسازی هرگونه خروج یا ریدارکت خارجی
 * ۴. پاسخ کنترل‌شده و تایپ‌شده به ماک‌های لوکال /mock-supabase (بدون کد ۲۰۰ پیش‌فرض عمومی)
 */

export const ALLOWED_ORIGIN = 'http://127.0.0.1:4173'
export const ALLOWED_HOST = '127.0.0.1'
export const ALLOWED_PORT = '4173'
export const ALLOWED_PROTOCOL = 'http:'

export interface NetworkGuardSession {
  violations: string[]
  allowedRequests: string[]
  unhandledMockRequests: string[]
}

/**
 * گارد شبکه Fail-Closed در سطح کانتکست:
 * این تابع باید حتماً پیش از فراخوانی `context.newPage()` اجرا گردد.
 */
export async function installStrictNetworkGuard(context: BrowserContext): Promise<NetworkGuardSession> {
  const session: NetworkGuardSession = {
    violations: [],
    allowedRequests: [],
    unhandledMockRequests: [],
  }

  // ۱. بررسی امکان مسدودسازی WebSocket در سطح کانتکست (عدم سکوت در صورت فقدان API)
  if (typeof context.routeWebSocket !== 'function') {
    throw new Error(
      '[CRITICAL AUDIT FAILURE] context.routeWebSocket is not supported in the active Playwright runtime. Cannot establish fail-closed WebSocket isolation.',
    )
  }

  // ۲. مسدودسازی قطعی WebSocket
  await context.routeWebSocket('**/*', (ws: WebSocketRoute) => {
    const rawUrl = ws.url()
    // ثبت تلاش غیرمجاز
    session.violations.push(`[BLOCKED WS] Unauthorized WebSocket Handshake -> ${rawUrl}`)
    // قطع فوری سوکت بدون اتصال به سرور خارجی
    return ws.close()
  })

  // ۳. پایش و مسدودسازی در سطح پروتکل HTTP / HTTPS
  await context.route('**/*', async (route) => {
    const req = route.request()
    const rawUrl = req.url()

    try {
      const parsed = new URL(rawUrl)
      // تطبیق دقیق پروتکل، هاست و پورت مجاز
      const isLoopbackHttp =
        parsed.protocol === ALLOWED_PROTOCOL &&
        parsed.hostname === ALLOWED_HOST &&
        (parsed.port === ALLOWED_PORT || (parsed.port === '' && ALLOWED_PORT === '80'))

      if (isLoopbackHttp) {
        session.allowedRequests.push(`[ALLOWED] ${req.method()} ${rawUrl}`)

        // مهار و پاسخ کنترل‌شده به اندپوینت‌های شبیه‌سازی‌شده Supabase
        if (parsed.pathname.startsWith('/mock-supabase')) {
          // پاسخ فقط به اندپوینت‌های شناخته‌شده و مجاز
          if (parsed.pathname === '/mock-supabase/auth/v1/user') {
            return route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({
                id: '00000000-0000-4000-a000-000000000000',
                aud: 'authenticated',
                role: 'authenticated',
                email: 'demo@minadent.test',
              }),
            })
          }

          if (parsed.pathname === '/mock-supabase/rest/v1/health') {
            return route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ status: 'sandbox-healthy' }),
            })
          }

          // اگر اندپوینت درون /mock-supabase ناشناخته باشد، به جای کد ۲۰۰ پیش‌فرض، مسدود و گزارش می‌شود
          session.unhandledMockRequests.push(`[UNHANDLED MOCK] ${req.method()} ${rawUrl}`)
          return route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Endpoint not mocked in Phase A sandbox harness' }),
          })
        }

        // سایر درخواست‌های هم‌مبدأ برای استاتیک فایل‌ها (JS/CSS/HTML)
        return route.continue()
      }

      // هرگونه درخواست به خارج از لوپ‌بک، تلاش نقض محسوب شده و ثبت و مسدود می‌شود
      session.violations.push(`[BLOCKED HTTP] ${req.method()} -> ${rawUrl}`)
      return route.abort('blockedbyclient')
    } catch {
      session.violations.push(`[MALFORMED URL BLOCKED] ${rawUrl}`)
      return route.abort('blockedbyclient')
    }
  })

  return session
}
