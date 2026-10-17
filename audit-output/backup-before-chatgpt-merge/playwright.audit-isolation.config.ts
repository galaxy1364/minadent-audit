import { defineConfig, devices } from '@playwright/test'

/**
 * ENA DENTAL AUDIT — ISOLATED TEST HARNESS CONFIGURATION
 * MinaDent v1.236.72
 *
 * هدف این کانفیگ:
 * ۱. اجرای آزمون‌های اختصاصی پوشه `e2e-phase-a-safe/` به صورت کاملاً ایزوله
 * ۲. عدم وابستگی به هیچ وب‌سرور خودکار یا اسکریپت e2e-server.mjs
 * ۳. مسدودسازی قطعی Service Worker در سطح کانتکست مرورگر
 * ۴. اعمال محدودیت‌های سخت‌گیرانه زمانی و پردازشی
 */

const port = Number(process.env.E2E_AUDIT_PORT || 4173)
const host = '127.0.0.1'

export default defineConfig({
  testDir: './e2e-phase-a-safe',
  timeout: 30_000,
  workers: 1, // اجرای تک‌رشته‌ای جهت حذف هرگونه همزمانی یا نشت حافظه
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://${host}:${port}/`,
    serviceWorkers: 'block', // مسدودسازی قطعی ثبت و اجرای هرگونه سرویس‌ورکر
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
    // تعریف صریح هدرها و تنظیمات امنیتی کانتکست
    extraHTTPHeaders: {
      'X-Audit-Isolation': 'Phase-A-Safe',
    },
  },
  projects: [
    {
      name: 'isolated-desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        // راه‌اندازی با سوئیچ‌های امنیتی کرومیوم بدون دسترسی به شبکه و سشن
        launchOptions: {
          args: [
            '--disable-background-networking',
            '--disable-default-apps',
            '--disable-extensions',
            '--disable-sync',
            '--no-first-run',
          ],
        },
      },
    },
  ],
  // هیچ webServer خودکاری در این فایل فعال نیست تا راه‌اندازی سرور کاملاً تحت کنترل باشد
})
