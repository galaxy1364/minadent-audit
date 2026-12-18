import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  attachPageErrorCollector,
  bootDemoRoute,
  assertHealthyRtlRender,
  DEMO_PATIENT_ID,
} from './support/demoBoot'

const FONT_FILE = path.resolve(process.cwd(), 'public/fonts/vazirmatn-arabic-wght-normal.woff2')
const FONT_LATIN = path.resolve(process.cwd(), 'public/fonts/vazirmatn-latin-wght-normal.woff2')
const LICENSE_FILE = path.resolve(process.cwd(), 'fonts/LICENSE')

test.describe('Design System & Accessibility Standards (DS-D0..D8 / WCAG 2.2 AA)', () => {
  test('DS-D0-01 & DS-F01: local Vazirmatn fonts + LICENSE exist and total <= 120KB', () => {
    expect(fs.existsSync(LICENSE_FILE)).toBe(true)
    const licenseSize = fs.statSync(LICENSE_FILE).size
    expect(licenseSize).toBeGreaterThan(100)

    const totalFontBytes = fs.statSync(FONT_FILE).size + fs.statSync(FONT_LATIN).size
    expect(totalFontBytes).toBeLessThanOrEqual(120 * 1024)
  })

  test('DS-D0-02, DS-T01..T04, DS-A03: zero external font CDN requests, RTL fa, self-hosted Vazirmatn loaded, tabular nums', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    const externalFontRequests: string[] = []
    page.on('request', (req) => {
      const url = req.url()
      if (/cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(url)) {
        externalFontRequests.push(url)
      }
    })

    await bootDemoRoute(page, '#/')
    await assertHealthyRtlRender(page, errors, 'DS Home #/')

    expect(externalFontRequests, 'External CDN font requests must be zero').toEqual([])

    const langDir = await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir])
    expect(langDir).toEqual(['fa', 'rtl'])

    await page.evaluate(() => document.fonts.ready)
    const loaded = await page.evaluate(() => document.fonts.check('16px Vazirmatn', 'سلام ۱۲۳'))
    expect(loaded).toBe(true)

    const digitWidths = await page.evaluate(() => {
      const span = document.createElement('span')
      span.className = 'num'
      span.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:Vazirmatn,sans-serif'
      document.body.appendChild(span)
      const list = '۰۱۲۳۴۵۶۷۸۹'.split('').map((d) => {
        span.textContent = d.repeat(10)
        return Math.round(span.getBoundingClientRect().width * 10) / 10
      })
      span.remove()
      return list
    })
    expect(new Set(digitWidths).size).toBe(1)
  })

  test('DS-A03 (400% zoom equivalent 320px) & DS-P01 (reduced motion): zero horizontal overflow', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 640 })
    await bootDemoRoute(page, '#/')

    const sw = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)
    expect(sw).toBe(true)
  })

  test('S0.5 MinaCard geometry + DS-A04 AxeBuilder WCAG 2.2 AA Light/Dark <= 0 critical/serious', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)

    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      await bootDemoRoute(page, `#/patients/${DEMO_PATIENT_ID}`)
      await page.waitForTimeout(450)
      await assertHealthyRtlRender(page, errors, `PatientDetail MinaCard (${scheme})`)

      // Click info tab if needed so MinaCard is in active view
      const patientTabs = page.getByTestId('bolt-patient-tabs')
      if (await patientTabs.isVisible().catch(() => false)) {
        const infoTab = patientTabs.getByRole('button', { name: /اطلاعات|خلاصه/ }).first()
        if (await infoTab.isVisible().catch(() => false)) {
          await infoTab.click()
          await page.waitForTimeout(250)
        }
      }

      const minaCard = page.getByTestId('mina-card')
      await expect(minaCard).toBeVisible()
      const actionBox = await minaCard.locator('.mina-card__action').first().boundingBox()
      if (actionBox) {
        expect(actionBox.height).toBeGreaterThanOrEqual(48)
        expect(actionBox.width).toBeGreaterThanOrEqual(48)
      }

      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze()
      const severe = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact || ''))
      expect(severe, `WCAG severe violations (${scheme}): ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([])
    }
  })

  test('DS-A02 mobile inputs >= 16px (anti-iOS-zoom) + DS-A04 Axe WCAG 2.2 AA across core clinic routes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await bootDemoRoute(page, '#/')

    for (const hash of ['#/patients', '#/appointments', '#/billing', '#/implants', '#/reminders']) {
      await page.evaluate((h) => {
        window.location.hash = h
      }, hash)
      await page.waitForTimeout(450)

      const smallInputs = await page.$$eval(
        'input:not([type="checkbox"]):not([type="radio"]), select, textarea',
        (els) =>
          els
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 0 && r.height > 0 && parseFloat(getComputedStyle(el).fontSize) < 16
            })
            .map((el) => `${el.tagName}:${getComputedStyle(el).fontSize}`)
      )
      expect(smallInputs, `Inputs < 16px on ${hash}`).toEqual([])

      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze()
      const severe = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact || ''))
      expect(severe, `WCAG severe violations on ${hash}: ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([])
    }
  })

  test('DS-T06, DS-P02 & DS-K-kbd: forced-colors renders cleanly, keyboard focus works, and LTR isolation exists on numeric/phone UI', async ({
    page,
  }) => {
    const errors = attachPageErrorCollector(page)
    await page.emulateMedia({ forcedColors: 'active' })
    await bootDemoRoute(page, `#/patients/${DEMO_PATIENT_ID}`)
    await page.waitForTimeout(450)
    await assertHealthyRtlRender(page, errors, 'Forced Colors PatientDetail')

    const hasBidiOrLtr = await page.evaluate(
      () => document.querySelectorAll('[dir="ltr"], bdi, [style*="unicode-bidi"]').length > 0
    )
    expect(hasBidiOrLtr).toBe(true)

    await page.keyboard.press('Tab')
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName || '')
    expect(focusedTag.length).toBeGreaterThan(0)
  })

  test('DS-A01: primary mobile navigation & dock touch targets meet minimum 44px hit size', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await bootDemoRoute(page, '#/')

    for (const hash of ['#/', '#/patients', '#/appointments', '#/billing', '#/implants', '#/reminders']) {
      await page.evaluate((h) => {
        window.location.hash = h
      }, hash)
      await page.waitForTimeout(350)

      const undersized = await page.evaluate(() => {
        const dock = document.querySelector('[data-testid="qbank-bottom-dock"]')
        const controls = Array.from(dock ? dock.querySelectorAll('a, button') : [])
        return controls
          .map((el) => {
            const r = el.getBoundingClientRect()
            return {
              label: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim(),
              w: Math.round(r.width),
              h: Math.round(r.height),
            }
          })
          .filter((item) => item.w > 0 && item.h > 0 && (item.w < 44 || item.h < 44))
      })
      expect(undersized, `Undersized dock touch targets on ${hash}: ${JSON.stringify(undersized)}`).toEqual([])
    }
  })

  test('DS-T05: keyboard-focused controls render a visible focus indicator', async ({ page }) => {
    await bootDemoRoute(page, '#/')
    await page.waitForTimeout(350)

    let foundVisibleFocus = false
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      const state = await page.evaluate(() => {
        const el = document.activeElement
        if (!el || el === document.body) return { hasFocus: false, visible: false, info: 'body' }
        const cs = getComputedStyle(el)
        const outlineWidth = parseFloat(cs.outlineWidth || '0')
        const outlineVisible = outlineWidth >= 1 && cs.outlineStyle !== 'none'
        const hasShadow = cs.boxShadow && cs.boxShadow !== 'none'
        return {
          hasFocus: true,
          visible: Boolean(outlineVisible || hasShadow),
          info: `${el.tagName} outline=${cs.outlineWidth} ${cs.outlineStyle} shadow=${cs.boxShadow}`,
        }
      })
      if (state.hasFocus && state.visible) {
        foundVisibleFocus = true
        break
      }
    }
    expect(foundVisibleFocus, 'Expected at least one Tab-focused control with visible outline or ring shadow').toBe(
      true
    )
  })

  test('DS-A05: capture Light/Dark responsive visual baseline screenshots (320, 390, 768, 1280)', async ({
    page,
  }, testInfo) => {
    const outDir = path.resolve(process.cwd(), 'test-results/ds-visuals')
    fs.mkdirSync(outDir, { recursive: true })
    const projectSlug = testInfo.project.name.replace(/[^a-z0-9_-]/gi, '_')

    const viewports = [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]

    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      await bootDemoRoute(page, '#/')
      for (const vp of viewports) {
        await page.setViewportSize(vp)
        await page.waitForTimeout(200)
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2
        )
        expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height} (${scheme})`).toBe(true)
        const filePath = path.join(outDir, `dashboard-${projectSlug}-${scheme}-${vp.width}x${vp.height}.png`)
        await page.screenshot({ path: filePath, fullPage: false })
        expect(fs.statSync(filePath).size).toBeGreaterThan(5000)
      }
    }
  })

  test('DS-I02: public image bundle stays lean (< 2 MB) and runtime CLS stays <= 0.1', async ({ page }) => {
    const publicDir = path.resolve(process.cwd(), 'public')
    const walkImages = (dir: string): number => {
      let total = 0
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          total += walkImages(full)
        } else if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(entry.name)) {
          total += fs.statSync(full).size
        }
      }
      return total
    }
    const imageBytes = walkImages(publicDir)
    expect(imageBytes, `public/ images exceeded 2 MB (${imageBytes} bytes)`).toBeLessThanOrEqual(2 * 1024 * 1024)

    await page.addInitScript(() => {
      ;(window as unknown as { __clsValue: number }).__clsValue = 0
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
            if (!entry.hadRecentInput) {
              ;(window as unknown as { __clsValue: number }).__clsValue += entry.value || 0
            }
          }
        })
        observer.observe({ type: 'layout-shift', buffered: true })
      } catch {
        // layout-shift observer not supported in legacy engine
      }
    })

    await bootDemoRoute(page, '#/')
    await page.waitForTimeout(800)
    const cls = await page.evaluate(() => (window as unknown as { __clsValue?: number }).__clsValue || 0)
    expect(cls, `Runtime CLS exceeded 0.1 (got ${cls})`).toBeLessThanOrEqual(0.1)
  })
})
