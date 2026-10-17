import { test, expect } from '@playwright/test'
import { AUDIT_ORIGIN, installStrictNetworkGuard } from './network-guard'

// Self-tests use in-memory HTML, not the app build or a network server.
test.describe('Phase A — network containment negative controls', () => {
  test('external HTTP attempt is aborted AND recorded', async ({ context }) => {
    const session = await installStrictNetworkGuard(context, { kind: 'self-test' })
    const page = await context.newPage()
    const target = 'http://probe-test.supabase.invalid/rest/v1/health'
    await expect(page.goto(target, { timeout: 3000 })).rejects.toThrow()
    expect(session.violations).toEqual([`[BLOCKED HTTP ORIGIN/PATH] GET ${target}`])
  })

  test('external WebSocket attempt is closed AND recorded', async ({ context }) => {
    const session = await installStrictNetworkGuard(context, { kind: 'self-test' })
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/`)
    const target = 'ws://realtime-probe.supabase.invalid/socket/websocket'
    await page.evaluate((wsUrl) => {
      const ws = new WebSocket(wsUrl)
      // Resolves regardless of browser's error/close ordering.
      return new Promise<void>((resolve) => {
        ws.addEventListener('error', () => resolve(), { once: true })
        ws.addEventListener('close', () => resolve(), { once: true })
        setTimeout(resolve, 1500)
      })
    }, target)
    await expect.poll(() => session.violations.some(v => v.includes(target))).toBe(true)
  })

  test('script-driven navigation to an external target is aborted AND recorded', async ({ context }) => {
    const session = await installStrictNetworkGuard(context, { kind: 'self-test' })
    const page = await context.newPage()
    await page.goto(`${AUDIT_ORIGIN}/`)
    const target = 'http://redirect-target.supabase.invalid/escaped'
    // No artificial 302 is emitted. A fulfilled 3xx could bypass routing on
    // subsequent redirects, so this probes a fresh external navigation only.
    await page.evaluate((targetUrl) => {
      setTimeout(() => { window.location.href = targetUrl }, 0)
    }, target)
    await expect.poll(() => session.violations.some(v => v.includes(target))).toBe(true)
    expect(session.violations.filter(v => v.includes(target)).length).toBe(1)
  })

  test('unknown local URL is aborted instead of being sent to a local server', async ({ context }) => {
    const session = await installStrictNetworkGuard(context, { kind: 'self-test' })
    const page = await context.newPage()
    const target = `${AUDIT_ORIGIN}/unknown-resource`
    await expect(page.goto(target, { timeout: 3000 })).rejects.toThrow()
    expect(session.violations.some(v => v.includes(target))).toBe(true)
  })
})
