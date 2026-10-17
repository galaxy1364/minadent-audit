/**
 * Demo mode — run the whole app against invented data, on a real phone.
 *
 * WHY THIS EXISTS
 * ---------------
 * This app is offline-first and points at the real clinic database. That makes
 * it genuinely awkward to try on a personal phone: sign in with real
 * credentials and every record you create lands in a patient's actual chart,
 * and every record you read is PHI sitting on an unmanaged device.
 *
 * The e2e suite already solved this — `e2e/support/harness.ts` seeds IndexedDB
 * and stubs the Supabase HTTP surface, so the whole app can be exercised with
 * no credentials and no server. But Playwright's interception happens at the
 * network layer inside a test runner. This is the same idea made available to
 * a human with a phone: open the app with `?demo=1` and it behaves exactly as
 * it does under e2e, with no server and no credentials.
 *
 * WHY IT CANNOT LEAK
 * ------------------
 * The guarantee does not rely on the app remembering not to call the server.
 * It is enforced in two independent layers, either of which alone is enough:
 *
 *   1. `supabase.ts` points the client at a `.invalid` host in demo mode. A
 *      request to that host cannot resolve anywhere, so even if every other
 *      guard were removed, no request could reach the real database.
 *   2. This module replaces `window.fetch` and answers Supabase calls locally,
 *      so the app behaves normally rather than erroring out.
 *
 * Layer 1 is the load-bearing one and deliberately the boring one.
 */

const DEMO_PARAM = 'demo'
const DEMO_FLAG = 'minadent-demo-mode'

/**
 * Host used in place of the real Supabase project. `.invalid` is reserved by
 * RFC 2606 and can never resolve, so this is a dead end rather than a
 * misconfiguration that might point somewhere real.
 */
export const DEMO_SUPABASE_URL = 'http://demo.supabase.invalid'

export const DEMO_DB_NAME = 'minadent_sandbox_test'
export const PROD_DB_NAME = 'minadent'

export function getActiveDatabaseName(): string {
  return isDemoMode() ? DEMO_DB_NAME : PROD_DB_NAME
}

export function isDemoMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(DEMO_PARAM)
    if (fromUrl === '1') {
      window.sessionStorage.setItem(DEMO_FLAG, '1')
      return true
    }
    // Held in sessionStorage so the reload after seeding — and any reload the
    // service worker triggers — stays in demo mode. sessionStorage, not
    // localStorage: closing the tab ends it, so demo mode cannot quietly
    // persist on a shared clinic tablet.
    return window.sessionStorage.getItem(DEMO_FLAG) === '1'
  } catch {
    return false
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let guardInstalled = false

/**
 * Answers every Supabase call locally. Must run before the first request, so
 * `main.tsx` calls this before rendering.
 */
export function installDemoNetworkGuard(): void {
  if (guardInstalled || typeof window === 'undefined') return
  guardInstalled = true

  const realFetch = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url

    if (!isSupabaseUrl(url)) return realFetch(input, init)

    // The fixtures are loaded lazily, so importing them here rather than at
    // module scope keeps them out of the main bundle for everyone else.
    const { demoSession, DEMO_OWNER_ROW } = await import('./demoData')

    if (url.includes('/auth/v1/token')) return jsonResponse(demoSession())
    if (url.includes('/auth/v1/user')) return jsonResponse(demoSession().user)
    if (url.includes('/auth/v1/logout')) return jsonResponse({}, 204)

    if (url.includes('/rest/v1/users')) {
      // maybeSingle()/single() ask for a bare object rather than an array.
      const headers = input instanceof Request ? input.headers : init?.headers
      const accept = new Headers(headers as HeadersInit).get('accept') || ''
      return jsonResponse(accept.includes('pgrst.object') ? DEMO_OWNER_ROW : [DEMO_OWNER_ROW])
    }

    if (url.includes('/functions/v1/')) {
      // Mock Edge Functions (SMS, payments, notifications) to prevent any external outbound traffic
      return jsonResponse({ success: true, message: 'Sandbox mock response' }, 200)
    }

    // Reads return an empty set so the sync loop is a no-op: the data on
    // screen is the seeded IndexedDB, not a fixture a server could overwrite.
    // Writes are accepted and dropped so the push queue still drains — a
    // queue stuck growing would read as a bug that isn't one.
    return jsonResponse([], 200)
  }

  // Realtime opens a WebSocket, which does not go through fetch. Left alone it
  // would retry against the `.invalid` host forever and fill the console.
  const RealWebSocket = window.WebSocket
  window.WebSocket = function (this: WebSocket, ...args: ConstructorParameters<typeof WebSocket>) {
    const target = String(args[0])
    if (isSupabaseUrl(target)) {
      // Close it as soon as it opens so consumers see a clean failure rather
      // than a connection that hangs unresolved.
      queueMicrotask(() => this.dispatchEvent(new Event('error')))
      queueMicrotask(() => this.close())
      return
    }
    return new RealWebSocket(...args)
  } as unknown as typeof WebSocket
  window.WebSocket.prototype = RealWebSocket.prototype
  Object.assign(window.WebSocket, RealWebSocket)
}

function isSupabaseUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url, window.location.origin)
    return hostname.includes('supabase')
  } catch {
    return false
  }
}

/**
 * Writes the fixture rows into the app's own Dexie stores, and makes sure a
 * signed-in session exists so the login gate is not the first thing you see.
 *
 * Dexie has already created its object stores by the time the app has mounted
 * once, so this opens the existing database rather than declaring a schema
 * that could drift from `db.ts`.
 */
export async function seedDemoData(): Promise<void> {
  const { demoData, demoSession } = await import('./demoData')

  // Supabase persists its session under this key (see `auth.storageKey` in
  // supabase.ts). Writing it is what lets the app boot straight into the
  // clinic instead of stopping at the login form.
  try {
    window.localStorage.setItem('minadent-auth', JSON.stringify(demoSession()))
  } catch {
    // A phone in private mode may refuse localStorage. Not fatal — the login
    // form still works with owner@minadent.test / demo-password.
  }

  const { rows } = demoData()

  const dbName = getActiveDatabaseName()
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(dbName)
    req.onsuccess = () => {
      const opened = req.result
      const names = Object.keys(rows).filter((t) => opened.objectStoreNames.contains(t))
      if (names.length === 0) { opened.close(); resolve(); return }
      const tx = opened.transaction(names, 'readwrite')
      tx.oncomplete = () => { opened.close(); resolve() }
      tx.onerror = () => { opened.close(); reject(tx.error) }
      for (const name of names) {
        const store = tx.objectStore(name)
        for (const row of rows[name]) store.put(row)
      }
    }
    req.onerror = () => reject(req.error)
  })
}
