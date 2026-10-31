import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { BrowserContext } from '@playwright/test'

/** Isolate an automation-engine failure from the application's actual worker. */
export async function probeWorkerOfflineCapability(
  context: BrowserContext
): Promise<{ supported: boolean; error?: string }> {
  const worker = `self.addEventListener('install',()=>self.skipWaiting());
    self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
    self.addEventListener('fetch',event=>event.respondWith(new Response('<p>independent worker</p>',{headers:{'Content-Type':'text/html'}})));`
  const server = createServer((request, response) => {
    response.writeHead(200, {
      'Content-Type': request.url === '/sw.js' ? 'application/javascript' : 'text/html',
      'Cache-Control': 'no-store',
    })
    response.end(request.url === '/sw.js' ? worker : '<p>independent worker capability probe</p>')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const probe = await context.newPage()
  try {
    await probe.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
    await probe.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller)
        await new Promise<void>((resolve) => {
          const controlled = () => {
            if (!navigator.serviceWorker.controller) return
            navigator.serviceWorker.removeEventListener('controllerchange', controlled)
            resolve()
          }
          navigator.serviceWorker.addEventListener('controllerchange', controlled)
          controlled()
        })
    })
    await probe.reload({ waitUntil: 'domcontentloaded' })
    await context.setOffline(true)
    try {
      await probe.reload({ waitUntil: 'domcontentloaded', timeout: 10000 })
      return { supported: true }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!message.includes('WebKit encountered an internal error')) throw error
      return { supported: false, error: message }
    }
  } finally {
    await context.setOffline(false)
    await probe.close().catch(() => {})
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}
