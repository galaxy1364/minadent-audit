import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed } from './support/harness'
import AxeBuilder from './support/axeBuilder'
import { freezeMotion } from './support/freezeMotion'

test.use({ timezoneId: 'America/Los_Angeles' })

for (const theme of ['light', 'dark'] as const) {
  for (const occupied of [false, true]) {
    test(`MD-WAIT-004 waiting display ${theme}, occupied=${occupied}`, async ({ page }, testInfo) => {
      test.setTimeout(180000)
      const instant = new Date()
      instant.setUTCMilliseconds(0)
      await page.clock.setFixedTime(instant)
      await page.addInitScript((dark) => localStorage.setItem('minadent-dark', String(dark)), theme === 'dark')
      const fixture = await signInWithDemoData(page)
      if (occupied) {
        const day = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Tehran',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(instant)
        const appointment = fixture.rows.appointments[0]
        const patient = fixture.rows.patients[0]
        await seed(page, {
          patients: [
            {
              ...patient,
              id: 'WAIT-TEST-P2',
              first_name: 'آزمون',
              last_name: 'درمان',
              national_id: null,
              file_number: 'WAIT-TEST-P2',
            },
          ],
          appointments: [
            {
              ...appointment,
              date: day,
              status: 'arrived',
              check_in_time: new Date(instant.getTime() - 7 * 60000).toISOString(),
            },
            {
              ...appointment,
              id: 'WAIT-TEST-A2',
              patient_id: 'WAIT-TEST-P2',
              date: day,
              status: 'in_chair',
              chair_entry_time: instant.toISOString(),
            },
          ],
        })
      }
      await page.goto('/#/waiting-room')
      await expect(page.getByText('صف حاضرین در سالن انتظار', { exact: true })).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      const measurements: unknown[] = []
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        await freezeMotion(page)
        const axe = await new AxeBuilder({ page })
          .withRules([
            'color-contrast',
            'heading-order',
            'landmark-main-is-top-level',
            'landmark-no-duplicate-main',
            'landmark-unique',
            'button-name',
          ])
          .analyze()
        expect(axe.violations, `${width} ${theme} occupied=${occupied}`).toEqual([])
        await expect(page.getByRole('main')).toHaveCount(1)
        const display = page.getByRole('region', { name: 'نمایشگر سالن انتظار', exact: true })
        const clock = display.getByLabel('ساعت کلینیک', { exact: true })
        // Independent oracle for Iran's current UTC+03:30 clock; browser is Los Angeles.
        const shifted = new Date(instant.getTime() + 210 * 60000)
        const expected = [shifted.getUTCHours(), shifted.getUTCMinutes(), shifted.getUTCSeconds()]
          .map((value) => String(value).padStart(2, '0'))
          .join(':')
          .replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])
        await expect(clock).toHaveText(expected)
        const bounds = await display.evaluate((element) => {
          const root = element.getBoundingClientRect()
          return [...element.querySelectorAll('header button, time, button')]
            .filter((control) => control.getClientRects().length)
            .map((control) => {
              const box = control.getBoundingClientRect()
              return {
                label: control.getAttribute('aria-label') || control.getAttribute('title') || control.textContent,
                classes: control.getAttribute('class'),
                computedMinWidth: getComputedStyle(control).minWidth,
                computedMinHeight: getComputedStyle(control).minHeight,
                left: box.left,
                right: box.right,
                width: box.width,
                height: box.height,
                headerButton: control.tagName === 'BUTTON' && !!control.closest('header'),
                rootLeft: root.left,
                rootRight: root.right,
              }
            })
        })
        await testInfo.attach(`waiting-bounds-${width}`, {
          body: JSON.stringify(bounds),
          contentType: 'application/json',
        })
        for (const box of bounds) {
          expect(box.left).toBeGreaterThanOrEqual(box.rootLeft - 1)
          expect(box.right).toBeLessThanOrEqual(box.rootRight + 1)
          if (box.headerButton) {
            expect(box.width, JSON.stringify(box)).toBeGreaterThanOrEqual(44)
            expect(box.height, JSON.stringify(box)).toBeGreaterThanOrEqual(44)
          }
        }
        if (occupied) {
          await expect(
            display.getByText(`${fixture.rows.patients[0].first_name} ${fixture.rows.patients[0].last_name}`, {
              exact: true,
            })
          ).toHaveCount(0)
          await expect(display.getByText('آزمون درمان', { exact: true })).toHaveCount(0)
          await expect(display.getByText('پذیرش‌شده', { exact: true })).toBeVisible()
          await expect(display.getByText('در حال درمان', { exact: true })).toBeVisible()
        }
        measurements.push({ width, theme, occupied, controls: bounds })
        await testInfo.attach(`waiting-${width}`, {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        })
      }
      // A direct load uses the standalone display branch, not the shell main.
      const oldDocument = await page.evaluate(() => {
        const marker = crypto.randomUUID()
        Reflect.set(window, '__mdWaitingReloadProbe', marker)
        return marker
      })
      try {
        await page.reload({ waitUntil: 'domcontentloaded' })
      } catch (error) {
        // Known Firefox navigation cancellation: never accept the old document
        // as a reload. The new-document and rendered-state checks below must pass.
        if (testInfo.project.name !== 'firefox' || !String(error).includes('NS_BINDING_ABORTED')) throw error
        await testInfo.attach('firefox-navigation-cancellation', {
          body: String(error),
          contentType: 'text/plain',
        })
      }
      await expect
        .poll(async () => {
          try {
            return await page.evaluate(() => Reflect.get(window, '__mdWaitingReloadProbe'))
          } catch {
            return oldDocument // A changing execution context is not proof of success.
          }
        })
        .not.toBe(oldDocument)
      await expect(page).toHaveURL(/#\/waiting-room$/)
      await expect(page.getByRole('region', { name: 'نمایشگر سالن انتظار', exact: true })).toBeVisible()
      await expect(page.getByRole('main')).toHaveCount(1)
      const direct = await new AxeBuilder({ page })
        .withRules(['landmark-main-is-top-level', 'landmark-no-duplicate-main', 'landmark-unique'])
        .analyze()
      expect(direct.violations).toEqual([])
      await testInfo.attach('waiting-display-metrics', {
        body: JSON.stringify(measurements),
        contentType: 'application/json',
      })
    })
  }
}
