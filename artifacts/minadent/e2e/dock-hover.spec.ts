import { test, expect, Page } from '@playwright/test'
import { signInWithDemoData } from './support/harness'

/**
 * MOD-FIX-023 | داک پایین با موس تکان نمی‌خورد و صفحه کنار نمی‌رود
 *
 * گزارش کاربر روی لپ‌تاپ: «وقتی موس رو داک پایین میارم داک پرپر کی کنه و
 * به سمت راست صفحه لپ تاپ جابجا می‌شود و وقتی موس را می‌برم کنار میاد ویط
 * جایش قرار می‌گیره.»
 *
 * علتش نبودِ یک hover نبود؛ دو declaration رقیب روی `transform` بود. داک روی
 * `sm:` با `left: 50%` + `translateX(-50%)` وسط‌چین می‌شد، و همان لحظه که
 * موس واردش می‌شد `.raised-surface:hover` (index.css) می‌گفت
 * `transform: translateY(-2px)`. `transform` یک خاصیت است نه یک فهرست، پس
 * آن اعلان **جایگزین** شد و `translateX(-50%)` هم رفت. `left: 50%` همان
 * چیزی شد که می‌گوید، و داک به اندازه‌ی نصف عرض خودش — ۳۵۷ پیکسل — به
 * راست پرید، طی ۲۲۰ میلی‌ثانیه `transition: transform`.
 *
 * این تست همان چیزی را می‌سنجد که چشم کاربر می‌بیند: جای افقی داک و عرضش در
 * حالت استراحت، وسط hover و بعد از خروج، ده بار پیاپی، باید یکی باشد.
 *
 * چرا فقط دسکتاپ: این باگ پشت `sm:` (۶۴۰ پیکسل) است. پروژه‌ی `iphone`
 * عرض ۳۹۰ دارد و آن شاخه اصلاً اجرا نمی‌شود.
 */

interface DockGeometry {
  scrollWidth: number
  clientWidth: number
  scrollX: number
  scrollLeft: number
  x: number
  right: number
  width: number
  height: number
  y: number
}

/** هندسه‌ی داک و اسناد، گرد شده تا نوسان زیرپیکسلی پایتختیک نیاید. */
async function readDock(page: Page): Promise<DockGeometry> {
  return page.evaluate(() => {
    const de = document.documentElement
    const nav = document.querySelector('nav.bottom-dock')
    if (!nav) throw new Error('nav.bottom-dock not found')
    const r = nav.getBoundingClientRect()
    const px = (n: number) => Math.round(n * 100) / 100
    return {
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
      scrollX: window.scrollX,
      scrollLeft: de.scrollLeft,
      x: px(r.x),
      right: px(r.right),
      width: px(r.width),
      height: px(r.height),
      y: px(r.y),
    }
  })
}

const hovered = (page: Page) => page.evaluate(() => !!document.querySelector('nav.bottom-dock')?.matches(':hover'))

/**
 * صبر تا hover واقعاً روشن شود، نه یک `waitForTimeout` که گاهی زودتر از
 * رندر می‌رسد. بدون این، تست می‌توانست هرگز hover نکرده و سبز شود — و
 * دقیقاً همان اتفاقی است که با تست‌های این پروژه افتاده است.
 */
async function settleHover(page: Page, want: boolean) {
  await page.waitForFunction(
    (expected) => !!document.querySelector('nav.bottom-dock')?.matches(':hover') === expected,
    want,
    { timeout: 10_000 }
  )
  // بلندتر از ۲۲۰ میلی‌ثانیه‌ی `transition: transform` در `.raised-surface`.
  await page.waitForTimeout(400)
}

test.describe('داک پایین', () => {
  test('🔴 hover روی داک هیچ جابه‌جایی افقی و سرریزی نمی‌سازد', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith('iphone'), 'این باگ پشت اسکرین‌کوچک‌تر از ۶۴۰ پیکسل رخ نمی‌دهد')
    test.setTimeout(120_000)

    await signInWithDemoData(page)

    const dock = page.locator('nav.bottom-dock')
    await expect(dock, 'داک باید در حالت واردشده وجود داشته باشد').toBeVisible()

    const box = (await dock.boundingBox())!
    const onX = Math.round(box.x + box.width / 2)
    const onY = Math.round(box.y + box.height / 2)
    // نقطه‌ی بی‌طرف بالای داک، تا هر دوره یک ورود/خروج تازه باشد و مقدار
    // دوره‌ی قبلی نشت نکند به این یکی.
    const offX = onX
    const offY = Math.max(4, onY - Math.round(box.height) - 120)

    const rest = await readDock(page)
    expect(rest.scrollWidth, 'در حالت استراحت هم نباید سرریز افقی باشد').toBeLessThanOrEqual(rest.clientWidth)

    const observed: DockGeometry[] = [rest]

    for (let cycle = 1; cycle <= 10; cycle++) {
      await page.mouse.move(offX, offY)
      await settleHover(page, false)
      const before = await readDock(page)

      await page.mouse.move(onX, onY)
      await settleHover(page, true)
      const during = await readDock(page)

      expect(await hovered(page), `دوره ${cycle}: hover باید روشن باشد`).toBe(true)

      // محور افقی و ابعاد، در هر سه حالت، باید یکی باشند.
      for (const [label, g] of [
        ['استراحت', before],
        ['وسط hover', during],
      ] as const) {
        observed.push(g)
        expect(g.scrollWidth, `دوره ${cycle} (${label}): اسناد از عرض قاب بیرون زده`).toBeLessThanOrEqual(g.clientWidth)
        expect(g.x, `دوره ${cycle} (${label}): لبه‌ی چپ داک جابه‌جا شده`).toBe(rest.x)
        expect(g.right, `دوره ${cycle} (${label}): لبه‌ی راست داک جابه‌جا شده`).toBe(rest.right)
        expect(g.width, `دوره ${cycle} (${label}): عرض داک عوض شده`).toBe(rest.width)
        expect(g.height, `دوره ${cycle} (${label}): ارتفاع داک عوض شده`).toBe(rest.height)
        expect(g.scrollX, `دوره ${cycle} (${label}): صفحه افقی اسکرول شده`).toBe(0)
        expect(g.scrollLeft, `دوره ${cycle} (${label}): اسناد افقی اسکرول شده`).toBe(0)
        // عمودی: زبانِ مشترکِ hover در این پروژه یک بالا‌رفتن ۲ پیکسلی است
        // (`.raised-surface:hover` → translateY(-2px)). این فقط ترنسم است و
        // reflow نیست؛ بیشتر از آن یعنی چیزی دیگر دارد layout را می‌لرزاند.
        expect(
          Math.abs(g.y - rest.y),
          `دوره ${cycle} (${label}): داک بیش از ۲ پیکسل بالا/پایین رفت`
        ).toBeLessThanOrEqual(2)
      }

      await page.mouse.move(offX, offY)
      await settleHover(page, false)
      const after = await readDock(page)
      observed.push(after)
      expect(after.x, `دوره ${cycle}: بعد از خروج برنگشت سر جایش`).toBe(rest.x)
      expect(after.scrollWidth, `دوره ${cycle}: بعد از خروج اسناد سرریز کرد`).toBeLessThanOrEqual(after.clientWidth)
    }

    // یک جمع‌بندی مستقل از حلقه، تا یک دوره‌ی خراب گم نشود: همه‌ی ۳۱ نمونه
    // باید دقیقاً یک شکل داشته باشند. باگ، ۳۵۷ پیکسل جابه‌جایی می‌داد.
    const xs = new Set(observed.map((g) => g.x))
    const rights = new Set(observed.map((g) => g.right))
    expect([...xs], 'داک در طول ۱۰ دوره بیش از یک جا ایستاده است').toEqual([rest.x])
    expect([...rights], 'لبه‌ی راست داک در طول ۱۰ دوره بیش از یک جا بوده است').toEqual([rest.right])
  })
})
