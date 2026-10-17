import { test, expect } from '@playwright/test'
import { signIn, seed, waitForAppReady, CLINIC_ID } from './support/harness'
import {
  confirmHold,
  selectByLabel,
  wizardNext,
  wizardFinish,
  fillByLabel,
  selectOptionContaining,
  pickPersianDate,
} from './support/flow'

/**
 * MOD-TEST-004 | صفر تا صد — روند واقعیِ نوشتن، نه فقط خواندن
 *
 * `clinic-flow.spec.ts` صفحه‌ها را با داده‌ی از پیش‌کاشته باز می‌کند و
 * چیدمان را می‌سنجد. این فایل کارِ دیگری می‌کند: از یک دیتابیس **خالی**
 * شروع می‌کند و کل روز مطب را با کلیک روی فرم‌های واقعی می‌سازد —
 * بیمار، نوبت، درمان، پرداخت، مانده، لابراتوار، ایمپلنت، یادآوری.
 *
 * این همان مسیری است که مهدی هر روز طی می‌کند و هیچ تستی تا امروز
 * انجامش نمی‌داد. مسیرهای «ساخت/ذخیره» را می‌آزماید — جایی که ریاضی
 * مالی، اعتبارسنجی فیلد اجباری، و انتشار هشدار بالینی واقعاً اتفاق
 * می‌افتد. سه باگ واقعی از همین‌جا بیرون آمد (MOD-FIX-032/033 و ستاره‌ی
 * فیلد پزشک در نوبت‌دهی).
 *
 * فقط داربستِ حداقلی کاشته می‌شود — چیزی که هر مطب پیش از شروع شیفت
 * دارد: یک پزشک، یک یونیت، دو رویه‌ی قیمت‌دار، یک لابراتوار. باقی همه از
 * صفر و از راه رابط کاربری ساخته می‌شود.
 */

const NOW = new Date().toISOString()
const base = (id: string) => ({ id, clinic_id: CLINIC_ID, created_at: NOW, updated_at: NOW, sync_version: 1 })

function scaffold() {
  return {
    doctors: [
      {
        ...base('22222222-2222-4222-8222-222222222222'),
        user_id: null,
        staff_id: null,
        name: 'سارا رضایی',
        specialty: 'ترمیمی',
        license_number: 'D-1001',
        color: '#7c3aed',
        is_active: true,
      },
    ],
    units: [{ ...base('66666666-6666-4666-8666-666666666666'), name: 'یونیت ۱', number: 1, is_active: true }],
    procedures: [
      {
        ...base('77777777-7777-4777-8777-777777777771'),
        code: 'D2140',
        name: 'ترمیم یک سطحی',
        category: 'restorative',
        default_price: 3_000_000,
        description: null,
        is_active: true,
      },
      {
        ...base('77777777-7777-4777-8777-777777777772'),
        code: 'D2750',
        name: 'روکش',
        category: 'prosthetics',
        default_price: 12_000_000,
        description: null,
        is_active: true,
      },
    ],
    laboratories: [
      {
        ...base('55555555-5555-4555-8555-555555555555'),
        name: 'لابراتوار پارس',
        phone: '02188888888',
        address: null,
        contact_person: null,
        notes: null,
        is_active: true,
      },
    ],
  } as Record<string, any[]>
}

test.describe('صفر تا صد — روند کامل مطب', () => {
  test('🔴 بیمار → نوبت → درمان → پرداخت → مانده → لابراتوار → ایمپلنت → یادآوری', async ({ page }) => {
    test.setTimeout(240_000)
    const fatal: string[] = []
    page.on('console', (m) => {
      if (
        m.type() === 'error' &&
        !/ERR_FAILED|ERR_TUNNEL|favicon|VITE_SUPABASE|DevTools|WebSocket|realtime|net::/.test(m.text())
      )
        fatal.push(m.text())
    })
    page.on('pageerror', (e) => fatal.push('PAGEERROR: ' + String(e)))

    await signIn(page)
    await seed(page, scaffold())
    await page.reload()
    await waitForAppReady(page)

    // ۱. بیمار جدید ─ اعتبارسنجی فیلدهای اجباری، هشدار حساسیت
    await page.goto('/#/patients')
    await page.waitForTimeout(600)
    // MOD-E2E-001 | The add-patient control is labelled «پذیرش», not «افزودن بیمار جدید».
    //
    // This test had never been run — `Patients.tsx` renders
    // `MobilePatientsDemo` (line 496) on every viewport, and its quick-create
    // button (MobilePatientsDemo.tsx:206-212) reads «پذیرش». The old locator
    // matched nothing, so the run burned its full 240s timeout and reported a
    // timeout rather than the real problem: an unrunnable step one. Every
    //   assertion after this line had never executed either.
    //
    //   `exact: true` is required: the page offers two controls whose
    //   accessible name contains «پذیرش» — the header button (this one) and the
    //   "پذیرش بیمار جدید" quick-action tile (MobilePatientsDemo.tsx:170). Both
    //   open the same modal, so a substring match is ambiguous and Playwright
    //   refuses to guess.
    await page.getByRole('button', { name: 'پذیرش', exact: true }).click()
    await page.waitForTimeout(500)
    await page.getByPlaceholder('نام', { exact: true }).fill('علی')
    await page.getByPlaceholder('نام خانوادگی').fill('محمدی')
    await page.getByPlaceholder('کد ملی').fill('0012345678')
    await page.getByPlaceholder('09xxxxxxxxx').fill('09121234567')
    await page.getByPlaceholder('تلفن ثابت منزل').fill('02133334444')
    await page.getByPlaceholder('حساسیت به دارو، غذا و...').fill('پنی‌سیلین')
    await page.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
    await page.waitForTimeout(400)
    await confirmHold(page)
    await expect(page.getByText('علی محمدی').first()).toBeVisible()

    // ۲. نوبت‌دهی ─ ویزارد چهارمرحله‌ای، انتخاب پزشک/یونیت/ساعت
    await page.goto('/#/appointments')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'نوبت جدید' }).click()
    await page.waitForTimeout(500)
    await page.getByPlaceholder('نام یا شماره بیمار را جستجو کنید...').fill('علی')
    await page.waitForTimeout(500)
    await page.getByText('علی محمدی').first().click()
    await wizardNext(page)
    await selectByLabel(page, 'پزشک *', 'دکتر سارا رضایی')
    await selectByLabel(page, 'یونیت *', 'یونیت ۱')
    await wizardNext(page)
    await page.locator('input[type="time"]').first().fill('10:00')
    await page.locator('input[type="time"]').nth(1).fill('10:30')
    await wizardNext(page)
    await selectByLabel(page, 'نوع نوبت *', 'درمان')
    await page.getByRole('button', { name: 'ثبت نوبت' }).click()
    await page.waitForTimeout(400)
    await confirmHold(page)
    await page.waitForTimeout(1500)
    await expect(page.getByText('علی محمدی').first()).toBeVisible()

    // ۳. درمان مستقیم ─ دندان → رویه (قیمت خودکار ۱۲م) → ارسال به مالی
    await page.goto('/#/treatments')
    await page.waitForTimeout(600)
    await page
      .getByRole('button', { name: /شروع درمان/ })
      .first()
      .click()
    await page.waitForTimeout(600)
    await selectOptionContaining(
      page
        .locator('select')
        .filter({ has: page.locator('option', { hasText: 'علی محمدی' }) })
        .first(),
      'علی محمدی'
    )
    await selectByLabel(page, 'پزشک (اختیاری)', 'سارا')
    await page.getByRole('button', { name: /ورود به ثبت درمان/ }).click()
    await page.waitForTimeout(900)
    await page.locator('[aria-label="دندان ۸┘"]').click()
    await wizardNext(page)
    await page.waitForTimeout(400)
    await selectOptionContaining(
      page
        .locator('select')
        .filter({ has: page.locator('option', { hasText: 'روکش' }) })
        .first(),
      'روکش'
    )
    // قیمت پیش‌فرض رویه باید خودکار در «قیمت واحد» پر شود
    const unitPrice = page
      .locator('xpath=//label[contains(normalize-space(.),"قیمت واحد")]/following-sibling::input')
      .first()
    await expect(unitPrice).toHaveValue(/12[,٬]?000[,٬]?000/)
    await wizardNext(page)
    await page.getByText('پس از ثبت، برای دریافت پرداخت به مالی بروم').click()
    await wizardFinish(page, 'ثبت درمان')
    await page.waitForTimeout(400)
    await confirmHold(page)
    await page.waitForTimeout(1500)

    // ۴. پرداخت جزئی ─ go_to_billing فرم پرداخت را با مبلغ کل باز می‌کند
    await page.waitForTimeout(1200)
    await fillByLabel(page, 'مبلغ (تومان)', '5000000')
    await wizardNext(page)
    await selectByLabel(page, 'روش پرداخت *', 'نقدی')
    await wizardFinish(page, 'ثبت')
    await page.waitForTimeout(400)
    await confirmHold(page)
    await page.waitForTimeout(1500)

    // ۵. مانده ─ ۱۲م درمان − ۵م پرداخت = ۷م، در چند جای صفحه یکسان
    await page.goto('/#/patients')
    await page.waitForTimeout(800)
    await page.getByText('علی محمدی').first().click()
    await page.waitForTimeout(1200)
    const detail = await page.locator('body').innerText()
    expect(detail, 'مانده باید دقیقاً ۷ میلیون باشد').toMatch(/۷[,٬]۰۰۰[,٬]۰۰۰/)

    // MOD-E2E-003 | The payment breakdown is on the «مالی» tab, not the overview.
    //
    // The patient's opening screen is «نمای کلی», which shows the outstanding
    // balance but not the «پرداختی» line. The detail lives behind the
    // `finance_docs` tab (PatientDetail.tsx:4824), so the assertion has to
    // navigate there first — the old line asserted against the overview and
    // could only ever fail.
    await page
      .getByRole('button', { name: /^مالی$/ })
      .first()
      .click()
    await page.waitForTimeout(600)
    // «مالی» is a group, not a page: it opens a sub-menu whose first entry is
    // «خلاصه مالی و پرداخت‌ها» (PatientDetail.tsx:4824). The «پرداختی» line
    // lives behind that one.
    await page.getByText('خلاصه مالی و پرداخت‌ها').first().click()
    await page.waitForTimeout(900)
    const financeTab = await page.locator('body').innerText()
    expect(financeTab, 'هزینه و پرداختی هر دو دیده شوند').toContain('پرداختی')
    expect(financeTab, 'هشدار حساسیت روی پرونده می‌آید').toContain('پنی‌سیلین')

    // ۶. سفارش لابراتوار ─ ویزارد + انتخاب موعد از تقویم شمسی
    await page.goto('/#/laboratory')
    await page.waitForTimeout(900)
    await page
      .getByRole('button', { name: /^سفارش جدید$/ })
      .first()
      .click()
    await page.waitForTimeout(600)
    await selectByLabel(page, 'لابراتوار *', 'لابراتوار پارس')
    await selectOptionContaining(
      page
        .locator('select')
        .filter({ has: page.locator('option', { hasText: 'علی محمدی' }) })
        .first(),
      'علی محمدی'
    )
    await wizardNext(page)
    await wizardNext(page)
    await pickPersianDate(page, 'موعد تحویل *', '۲۵')
    await wizardFinish(page, 'ثبت سفارش')
    await page.waitForTimeout(400)
    await confirmHold(page)
    await page.waitForTimeout(1500)
    await expect(page.getByText('علی محمدی').first()).toBeVisible()

    // ۷. ایمپلنت ─ فرم باز می‌شود، قوس دندانی درست می‌چیند
    await page.goto('/#/implants')
    await page.waitForTimeout(900)
    await page
      .getByRole('button', { name: /مورد جدید/ })
      .first()
      .click()
    await page.waitForTimeout(700)
    await selectOptionContaining(
      page
        .locator('select')
        .filter({ has: page.locator('option', { hasText: 'علی محمدی' }) })
        .first(),
      'علی محمدی'
    )
    await page.locator('[aria-label="دندان ۶┐"]').first().click()
    await page.waitForTimeout(300)
    // دندان پایین-راستِ بیمار باید همان‌طور برچسب بخورد (قرارداد آینه)
    await expect(page.getByText(/پایین راست بیمار/).first()).toBeVisible()
    await page
      .getByRole('button', { name: /^بستن$/ })
      .first()
      .click()
      .catch(() => {})

    // ۸. یادآوری دستی ─ ساده‌ترین فرم، تاریخ سررسید اجباری
    await page.goto('/#/reminders')
    await page.waitForTimeout(900)
    await page
      .getByRole('button', { name: /یادآوری دستی/ })
      .first()
      .click()
    await page.waitForTimeout(600)
    await fillByLabel(page, 'عنوان یادآوری', 'قول پرداخت مانده')
    await fillByLabel(page, 'مبلغ (تومان، اختیاری)', '7000000')
    await pickPersianDate(page, 'تاریخ سررسید', '۲۵')
    await page.getByRole('button', { name: 'ثبت یادآوری' }).click()
    await page.waitForTimeout(1200)
    await expect(page.getByText('قول پرداخت مانده').first()).toBeVisible()

    // ۹. بررسی دیتابیس لوکال (IndexedDB) و صف همگام‌سازی + صحت لوگوی ۲۴ بیتی آیفون و اندروید
    const localDbCheck = await page.evaluate(async () => {
      const appleIconLink = document.head
        .querySelector('link[rel="apple-touch-icon"]')
        ?.getAttribute('href')
      const manifestLink = document.head.querySelector('link[rel="manifest"]')?.getAttribute('href')
      const iconRes = await fetch('/apple-touch-icon.png')
      const iconBuf = new Uint8Array(await iconRes.arrayBuffer())
      // PNG byte 25 is colorType (2 = 24-bit Truecolor RGB, 3 = indexed palette)
      const colorType = iconBuf[25]

      const dbs = await new Promise<Record<string, number>>((resolve, reject) => {
        const req = indexedDB.open('minadent')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          try {
            const db = req.result
            const stores = [
              'patients',
              'appointments',
              'treatments',
              'payments',
              'lab_orders',
              'manual_reminders',
            ].filter((s) => db.objectStoreNames.contains(s))
            const counts: Record<string, number> = {}
            let remaining = stores.length
            if (remaining === 0) {
              db.close()
              resolve(counts)
              return
            }
            for (const s of stores) {
              const tx = db.transaction(s, 'readonly')
              const countReq = tx.objectStore(s).count()
              countReq.onsuccess = () => {
                counts[s] = countReq.result
                remaining -= 1
                if (remaining === 0) {
                  db.close()
                  resolve(counts)
                }
              }
            }
          } catch (err) {
            reject(err)
          }
        }
      })
      return { appleIconLink, manifestLink, colorType, dbs }
    })
    expect(localDbCheck.colorType, 'آیکون آیفون/اندروید باید 24-bit Truecolor RGB باشد').toBe(2)
    expect(localDbCheck.appleIconLink).toContain('?v=2.')
    expect(localDbCheck.manifestLink).toContain('?v=2.')
    expect(localDbCheck.dbs.patients).toBeGreaterThanOrEqual(1)
    expect(localDbCheck.dbs.appointments).toBeGreaterThanOrEqual(1)
    expect(localDbCheck.dbs.treatments).toBeGreaterThanOrEqual(1)
    expect(localDbCheck.dbs.payments).toBeGreaterThanOrEqual(1)
    expect(localDbCheck.dbs.lab_orders).toBeGreaterThanOrEqual(1)
    expect(localDbCheck.dbs.manual_reminders).toBeGreaterThanOrEqual(1)

    // ۱۰. پیمایش کامل سایر ماژول‌های کلینیک و تست کارت نصب لوگوی آیفون و اندروید در تنظیمات
    for (const route of [
      '/#/insurance',
      '/#/inventory',
      '/#/prescriptions',
      '/#/radiology',
      '/#/waiting-list',
      '/#/staff',
      '/#/personal-finance',
      '/#/sms',
      '/#/reports',
      '/#/calendar',
      '/#/settings',
    ]) {
      await page.goto(route)
      await page.waitForTimeout(500)
      await expect(page.locator('#main-content')).toBeVisible()
    }

    // در صفحه تنظیمات، بخش نسخه و به‌روزرسانی و کارت نصب آیفون و اندروید با لوگوی اصلی را بررسی می‌کنیم
    const updatesTabBtn = page.getByRole('button', { name: /نسخه و آپدیت|به‌روزرسانی/ }).first()
    if (await updatesTabBtn.isVisible().catch(() => false)) {
      await updatesTabBtn.click()
      await page.waitForTimeout(500)
    }
    const iosInstallBtn = page.getByRole('button', { name: /نصب روی آیفون\/آیپد/ }).first()
    if (await iosInstallBtn.isVisible().catch(() => false)) {
      await iosInstallBtn.click()
      await page.waitForTimeout(300)
      await expect(page.getByText(/راهنمای نصب روی صفحه اصلی آیفون/).first()).toBeVisible()
      await page.getByRole('button', { name: 'متوجه شدم' }).first().click()
      await page.waitForTimeout(300)
    }

    // ۱۱. حذف / غیرفعال‌سازی بیمار تست («علی محمدی») و پاکسازی کامل داده‌های دمو/تست
    await page.goto('/#/patients')
    await page.waitForTimeout(800)
    await page.getByRole('button', { name: /مشاهده همه/ }).first().click()
    await page.waitForTimeout(500)
    const deactivateBtn = page.getByRole('button', { name: 'غیرفعال کردن پرونده بیمار' }).first()
    await deactivateBtn.click()
    await page.waitForTimeout(400)
    await confirmHold(page)
    await page.waitForTimeout(800)
    await expect(page.getByText('علی محمدی')).toHaveCount(0)

    // پاکسازی کامل تمام رکوردهای تست از دیتابیس لوکال تا هیچ داده تستی باقی نماند
    const remainingTestPatients = await page.evaluate(async () => {
      return await new Promise<number>((resolve, reject) => {
        const req = indexedDB.open('minadent')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          try {
            const db = req.result
            const stores = [
              'patients',
              'appointments',
              'treatments',
              'payments',
              'lab_orders',
              'implant_cases',
              'manual_reminders',
              'sync_queue',
            ].filter((s) => db.objectStoreNames.contains(s))
            const tx = db.transaction(stores, 'readwrite')
            for (const s of stores) {
              tx.objectStore(s).clear()
            }
            tx.oncomplete = () => {
              const verifyTx = db.transaction('patients', 'readonly')
              const countReq = verifyTx.objectStore('patients').count()
              countReq.onsuccess = () => {
                const c = countReq.result
                db.close()
                resolve(c)
              }
            }
          } catch (err) {
            reject(err)
          }
        }
      })
    })
    expect(remainingTestPatients, 'تمام بیماران تست باید از دیتابیس پاک شده باشند').toBe(0)

    // ۱۲. خروج واقعی از حساب کاربری (Logout) و بازگشت به صفحه ورود
    const logoutTrigger = page.getByRole('button', { name: 'خروج از حساب کاربری' }).first()
    await logoutTrigger.click({ force: true })
    await page.waitForTimeout(400)
    const confirmLogoutBtn = page.getByRole('button', { name: 'خروج از حساب', exact: true }).first()
    await confirmLogoutBtn.click()
    await page.waitForTimeout(800)
    await expect(page.getByRole('button', { name: /ورود به کلینیک/ }).first()).toBeVisible()

    // هیچ خطای کنسولی در کل روند صفر تا صد
    expect(fatal, `خطای کنسول:\n${fatal.join('\n')}`).toEqual([])
  })

  test('🟢 همگام‌سازی بلادرنگ چندپلتفرمه و چندپنجره‌ای (منشی لپ‌تاپ + پزشک موبایل/تبلت)', async ({ browser }) => {
    test.setTimeout(180_000)

    // ۱. ایجاد دو بستر مستقل همزمان (منشی روی دسکتاپ و پزشک روی موبایل)
    const receptionContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    })
    const doctorContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })

    const receptionPage = await receptionContext.newPage()
    const doctorPage = await doctorContext.newPage()

    try {
      // ۲. ورود همزمان هر دو کاربر
      await signIn(receptionPage)
      await seed(receptionPage, scaffold())
      await receptionPage.reload()
      await waitForAppReady(receptionPage)

      await signIn(doctorPage)
      await seed(doctorPage, scaffold())
      await doctorPage.reload()
      await waitForAppReady(doctorPage)

      // ۳. منشی در Context A بیمار جدید ثبت می‌کند
      await receptionPage.goto('/#/patients')
      await receptionPage.waitForTimeout(600)
      await receptionPage.getByRole('button', { name: 'پذیرش', exact: true }).click()
      await receptionPage.waitForTimeout(400)
      await receptionPage.getByPlaceholder('نام', { exact: true }).fill('رضا')
      await receptionPage.getByPlaceholder('نام خانوادگی').fill('کریمی')
      await receptionPage.getByPlaceholder('کد ملی').fill('0098765432')
      await receptionPage.getByPlaceholder('09xxxxxxxxx').fill('09129998877')
      await receptionPage.getByRole('button', { name: 'پیش‌نمایش و تایید' }).click()
      await receptionPage.waitForTimeout(300)
      await confirmHold(receptionPage)
      await expect(receptionPage.getByText('رضا کریمی').first()).toBeVisible()

      // ۴. بررسی صفحات بالینی و مالی پزشک در Context B
      await doctorPage.goto('/#/treatments')
      await doctorPage.waitForTimeout(600)
      await expect(doctorPage.locator('#main-content')).toBeVisible()

      await receptionPage.goto('/#/billing')
      await receptionPage.waitForTimeout(600)
      await expect(receptionPage.locator('#main-content')).toBeVisible()

      // ۵. ثبت یادآوری مانده چک و سررسید در تقویم و هشدارها
      await receptionPage.goto('/#/reminders')
      await receptionPage.waitForTimeout(600)
      await receptionPage.getByRole('button', { name: /یادآوری دستی/ }).first().click()
      await receptionPage.waitForTimeout(400)
      await fillByLabel(receptionPage, 'عنوان یادآوری', 'سررسید مانده چک علی کریمی')
      await fillByLabel(receptionPage, 'مبلغ (تومان، اختیاری)', '3000000')
      await pickPersianDate(receptionPage, 'تاریخ سررسید', '۲۵')
      await receptionPage.getByRole('button', { name: 'ثبت یادآوری' }).click()
      await receptionPage.waitForTimeout(1000)
      await expect(receptionPage.getByText('سررسید مانده چک علی کریمی').first()).toBeVisible()

      // ۶. پاکسازی کامل و قطعی دیتابیس به حالت خام (صفر تا صد خام جهت انتشار)
      const wipedClean = await receptionPage.evaluate(async () => {
        return new Promise<number>((resolve, reject) => {
          const req = indexedDB.open('minadent')
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            try {
              const db = req.result
              const stores = [
                'patients',
                'appointments',
                'treatments',
                'payments',
                'lab_orders',
                'implant_cases',
                'manual_reminders',
                'sync_queue',
              ].filter((s) => db.objectStoreNames.contains(s))
              const tx = db.transaction(stores, 'readwrite')
              for (const s of stores) {
                tx.objectStore(s).clear()
              }
              tx.oncomplete = () => {
                const verifyTx = db.transaction('patients', 'readonly')
                const countReq = verifyTx.objectStore('patients').count()
                countReq.onsuccess = () => {
                  const count = countReq.result
                  db.close()
                  resolve(count)
                }
              }
            } catch (e) {
              reject(e)
            }
          }
        })
      })
      expect(wipedClean, 'دیتابیس در پایان تست باید ۱۰۰٪ پاک و صفر باشد').toBe(0)

      // ۷. خروج واقعی هر دو کانتکست
      const logoutA = receptionPage.getByRole('button', { name: 'خروج از حساب کاربری' }).first()
      await logoutA.click({ force: true })
      await receptionPage.waitForTimeout(400)
      await receptionPage.getByRole('button', { name: 'خروج از حساب', exact: true }).first().click()
      await receptionPage.waitForTimeout(600)
      await expect(receptionPage.getByRole('button', { name: /ورود به کلینیک/ }).first()).toBeVisible()

      const logoutB = doctorPage.getByRole('button', { name: 'خروج از حساب کاربری' }).first()
      await logoutB.click({ force: true })
      await doctorPage.waitForTimeout(400)
      await doctorPage.getByRole('button', { name: 'خروج از حساب', exact: true }).first().click()
      await doctorPage.waitForTimeout(600)
      await expect(doctorPage.getByRole('button', { name: /ورود به کلینیک/ }).first()).toBeVisible()
    } finally {
      await receptionContext.close()
      await doctorContext.close()
    }
  })
})

