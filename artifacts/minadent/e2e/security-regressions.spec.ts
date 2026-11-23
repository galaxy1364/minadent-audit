import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import { signInWithDemoData, stubNetwork } from './support/harness'
import { buildPrintDocument } from '../src/lib/printDocument'

test('offline owner identifier cannot create an authenticated session', async ({ page }) => {
  await stubNetwork(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }))
  await page.goto('/')
  await page.locator('input[type="email"]').fill('mostafa.hasanvand@gmail.com')
  await page.locator('input[type="password"]').fill('wrong-password')
  await page.locator('button[type="submit"]').click()
  await expect(page.getByText(/ورود جدید به اتصال اینترنت|در حالت آفلاین، ابتدا باید یک بار با اتصال اینترنت/)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('minadent_cached_profile'))).toBeNull()
})

test('signout closes the waiting-room route even with patient rows cached', async ({ page }) => {
  await signInWithDemoData(page)
  await page
    .getByRole('button', { name: /خروج از حساب/ })
    .first()
    .click()
  await page.getByRole('dialog').getByRole('button', { name: 'خروج از حساب', exact: true }).click()
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await page.goto('/#/waiting-room')
  await page.reload()
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await expect(page.getByText('سالن انتظار', { exact: true })).toHaveCount(0)
})

test('print and share controls execute under the exact deployment CSP', async ({ page }) => {
  const config = JSON.parse(readFileSync(resolve(process.cwd(), '../../vercel.json'), 'utf8'))
  const csp = config.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value
  // Use real HTTP: request interception can stall document.write script loads
  // in a newly opened window before Playwright attaches to that window.
  const server = createServer((request, response) => {
    if (request.url === '/print-toolbar.js') {
      response.setHeader('Content-Type', 'text/javascript')
      response.end(readFileSync(resolve(process.cwd(), 'public/print-toolbar.js')))
    } else {
      response.setHeader('Content-Type', 'text/html')
      response.setHeader('Content-Security-Policy', csp)
      response.end('<html><body>Print audit</body></html>')
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address() as { port: number }
    await page.goto(`http://127.0.0.1:${address.port}/audit-csp`)
    const html = buildPrintDocument({
      title: 'رسید ساختگی',
      styles: '',
      bodyHtml: '<p>آزمون</p>',
      shareText: 'نام "ساختگی" <patient>',
    })
    const opened = page.waitForEvent('popup')
    await page.evaluate((content) => {
      const child = window.open('', '_blank')!
      child.document.write(content)
      child.document.close()
    }, html)
    const popup = await opened
    await popup.waitForLoadState('load')
    await expect(popup.locator('html')).toHaveAttribute('data-print-controls', 'ready')
    await popup.evaluate(() => {
      window.print = () => {
        ;(window as any).auditPrinted = true
      }
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: unknown) => {
          ;(window as any).auditShared = data
        },
      })
    })
    await popup.getByRole('button', { name: 'چاپ', exact: true }).click()
    expect(await popup.evaluate(() => (window as any).auditPrinted)).toBe(true)
    await popup.getByRole('button', { name: 'ارسال برای بیمار' }).click()
    expect(await popup.evaluate(() => (window as any).auditShared.text)).toBe('نام "ساختگی" <patient>')
    const closed = popup.waitForEvent('close')
    // Firefox can close this browsing context before the click reply arrives.
    // Accept only that expected closure, while the opener must remain alive.
    await popup
      .getByRole('button', { name: /بازگشت/ })
      .click({ noWaitAfter: true })
      .catch((error) => {
        if (!popup.isClosed() || page.isClosed() || !/closed/i.test(String(error))) throw error
      })
    await closed
    expect(page.isClosed()).toBe(false)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  }
})
