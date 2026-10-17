import { test, expect } from '@playwright/test'
import { installStrictNetworkGuard } from './network-guard'

/**
 * ENA DENTAL AUDIT — ISOLATED SANDBOX RUNTIME SUITE
 * MinaDent v1.236.72
 *
 * الزامات اصلاحی داوری:
 * ۱. حذف قبولی‌های کاذب (False Positives) در IndexedDB و Logout و Navigation
 * ۲. اطمینان از وجود minadent_sandbox_test و نبود قطعی minadent
 * ۳. تایید بارگذاری واقعی محتوای هر ماژول
 */

test.describe('آزمون‌های ایزولاسیون ران‌تایم و سندباکس (Phase A Safe)', () => {
  test('سناریو ۱: بوت تمیز حالت دمو بدون ارسال حتی یک درخواست خارجی', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    // بارگذاری برنامه با فلگ دمو روی سرور محلی پیش‌نمایش
    await page.goto('/?demo=1')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1500)

    // ۱. بررسی عدم ثبت هرگونه تلاش برای خروج از شبکه (Failure on Attempt)
    expect(session.violations, 'هیچ درخواستی به خارج از مبدأ لوکال نباید ارسال یا تلاش شود').toEqual([])
    expect(session.unhandledMockRequests, 'هیچ درخواست ماک مدیریت‌نشده‌ای نباید وجود داشته باشد').toEqual([])

    // ۲. بنر رسمی حالت نمایشی ظاهر شود
    const demoBanner = page.getByRole('status').filter({ hasText: 'حالت نمایشی' })
    await expect(demoBanner).toBeVisible({ timeout: 15_000 })

    // ۳. داده مصنوعی بیمار نمایش یابد
    await page.goto('/?demo=1#/patients')
    await page.waitForTimeout(1000)
    await expect(page.getByText('محمدی').first()).toBeVisible({ timeout: 15_000 })

    // ۴. تایید نهایی سکوت کامل شبکه
    expect(session.violations).toEqual([])
  })

  test('سناریو ۲: پیمایش میان ماژول‌ها همراه با اعتبارسنجی محتوا و تفکیک دیتابیس', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    await page.goto('/?demo=1')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1200)

    // ماژول‌ها و نشانگرهای محتوایی مورد انتظار جهت جلوگیری از تست توخالی:
    const modulesToVerify = [
      { route: 'patients', expectedText: 'پرونده' },
      { route: 'treatments', expectedText: 'درمان' },
      { route: 'billing', expectedText: 'مالی' },
      { route: 'laboratory', expectedText: 'لابراتوار' },
    ]

    for (const mod of modulesToVerify) {
      await page.goto(`/?demo=1#/${mod.route}`)
      await page.waitForLoadState('domcontentloaded')
      await page.waitForTimeout(800)
      // الزام اثبات بارگذاری المان‌های ماژول:
      await expect(page.getByText(new RegExp(mod.expectedText, 'i')).first()).toBeVisible({ timeout: 10_000 })
    }

    // تایید عدم نقض گارد شبکه در کلیه صفحات
    expect(session.violations).toEqual([])

    // بررسی قطعی دیتابیس‌ها (حذف قبولی کاذب):
    const dbNames = await page.evaluate(async () => {
      if ('databases' in indexedDB) {
        const dbs = await indexedDB.databases()
        return dbs.map((d) => d.name).filter(Boolean) as string[]
      }
      return []
    })

    // شرط سخت‌گیرانه: لیست دیتابیس‌ها نباید خالی باشد، حتماً شامل دیتابیس تست باشد و دیتابیس اصلی غایب باشد
    expect(dbNames.length, 'فهرست پایگاه‌های داده نباید خالی باشد').toBeGreaterThan(0)
    expect(dbNames, 'پایگاه داده سندباکس باید ایجاد شده باشد').toContain('minadent_sandbox_test')
    expect(dbNames, 'پایگاه داده اصلی نباید در حالت دمو ایجاد یا باز شود').not.toContain('minadent')
  })

  test('سناریو ۳: بررسی خروج واقعی و الزامی از حالت دمو (حذف قبولی کاذب)', async ({ context }) => {
    const session = await installStrictNetworkGuard(context)
    const page = await context.newPage()

    await page.goto('/?demo=1')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1000)

    // ۱. دکمه خروج باید الزاماً وجود داشته و قابل مشاهده باشد
    const exitButton = page.getByRole('button', { name: 'خروج از حالت نمایشی' })
    await expect(exitButton, 'دکمه خروج از حالت دمو باید حتماً روی صفحه حاضر باشد').toBeVisible({ timeout: 10_000 })

    // ۲. کلیک الزامی روی دکمه خروج
    await exitButton.click()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1500)

    // ۳. بررسی فلگ سشن در مرورگر (باید پاک شده باشد)
    const demoFlag = await page.evaluate(() => window.sessionStorage.getItem('minadent-demo-mode'))
    expect(demoFlag, 'فلگ دمو باید پس از خروج از سشن استوریج حذف شده باشد').toBeNull()

    // ۴. تایید این‌که بنر دمو پس از خروج ناپدید شده است
    const demoBanner = page.getByRole('status').filter({ hasText: 'حالت نمایشی' })
    await expect(demoBanner, 'بنر دمو نباید پس از خروج روی صفحه باشد').toHaveCount(0)

    // ۵. تایید عدم ارسال ترافیک خارجی در تمام این فرآیند
    expect(session.violations).toEqual([])
  })
})
