// Cache name is tied to the app version and rewritten automatically by
// scripts/sync-sw-version.mjs (run as part of `npm run verify`), because
// relying on a human to bump it by hand demonstrably failed: it sat at
// 'minadent-v3' across 61 released versions. A stale cache in a PWA
// means users keep getting an old JS bundle after a deploy, which can
// leave the app failing to load entirely when the cached HTML and the
// new assets no longer match.
const CACHE_NAME = 'minadent-v3.8.250'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/apple-touch-icon.png',
  '/apple-touch-icon-precomposed.png',
  '/favicon-32.png',
  '/badge-96.png',
  '/icon-192.png',
  '/icon-maskable-192.png',
  '/icon-512.png',
  '/fonts/vazirmatn-arabic-wght-normal.woff2',
  '/fonts/vazirmatn-latin-wght-normal.woff2',
]

/**
 * MOD-FIX-029: the font lives on a CDN, and the fetch handler below only
 * ever answered same-origin requests — so the font CSS pre-cached above
 * was cached and then never served, and the .woff2 files it points at
 * were never cached at all. Offline (and any time the CDN is blocked,
 * which for this clinic is routine) the whole app fell back to a system
 * font. Font files never change under a pinned version, so cache-first
 * is right for them: after one successful online load the typeface keeps
 * working with no network.
 */
const FONT_ORIGINS = ['https://cdn.jsdelivr.net', 'https://fonts.gstatic.com']

// MOD-FIX-030: this used to be `cache.addAll(STATIC_ASSETS).catch(() => {})`.
//
// `addAll` is atomic by spec: if any single URL fails, the whole batch is
// rejected and *nothing* is cached. The `.catch(() => {})` then swallowed that
// rejection, so the failure was completely silent — and because the batch
// includes a CDN font URL, blocking that CDN (routine for this clinic, per the
// note above) meant `/` and `/index.html` were never cached either. Offline,
// the navigation fallback below then found no `/index.html` and the app
// rendered a blank page. A font stylesheet was able to take the whole
// application shell offline with it.
//
// Adding each asset independently means a failed font fetch costs the font and
// nothing else. The app shell is what matters offline; the font is cosmetic
// and the CSS already has a system fallback stack.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
            console.warn('[sw] could not precache', url, err)
          })
        )
      )
    )
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  )
  self.clients.claim()
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

// Push notifications handling for clinical alerts, reminders, and bounced cheques.
// Always displays the official Minadent brand logo (icon + badge) and updates the
// Home Screen app badge so mobile users receive persistent live alerts.
self.addEventListener('push', (event) => {
  let data = {
    title: 'مینادنتال — سامانه هوشمند کلینیک',
    body: 'اعلان جدید در سامانه ثبت شد',
    url: '/#/reminders',
    tag: 'minadent-live-alert',
    badgeCount: 1,
  }
  try {
    if (event.data) {
      const parsed = event.data.json()
      data = { ...data, ...parsed }
    }
  } catch {
    if (event.data) {
      data.body = event.data.text()
    }
  }
  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/badge-96.png',
    tag: data.tag || 'minadent-live-alert',
    renotify: true,
    timestamp: Date.now(),
    dir: 'rtl',
    lang: 'fa',
    data: { url: data.url || '/#/reminders' },
    vibrate: [180, 70, 180],
    actions: [{ action: 'open', title: 'مشاهده در مینادنتال', icon: '/icon-192.png' }],
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title, options),
      self.navigator && typeof self.navigator.setAppBadge === 'function'
        ? self.navigator.setAppBadge(Number(data.badgeCount) || 1).catch(() => {})
        : Promise.resolve(),
    ])
  )
})

// Keep live push subscriptions alive when Android/iOS rotates endpoints in the background.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const appKey = event.oldSubscription?.options?.applicationServerKey
        const renewed = appKey
          ? await self.registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: appKey,
            })
          : await self.registration.pushManager.getSubscription()
        if (!renewed) return
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        for (const client of clients) {
          client.postMessage({ type: 'PUSH_SUBSCRIPTION_CHANGED', subscription: renewed.toJSON() })
        }
      } catch {
        // Client will silently re-sync on next app launch via ensureLivePushSubscription().
      }
    })()
  )
})

// Background Sync & Periodic Background Sync (Android Chrome / Desktop PWA):
// Wakes the service worker even when the app is closed so pending writes flush
// and reminders stay live without missing a single alert.
self.addEventListener('sync', (event) => {
  if (event.tag === 'minadent-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'BACKGROUND_SYNC_WAKE', tag: event.tag })
        }
      })
    )
  }
})

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'minadent-reminders-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'BACKGROUND_SYNC_WAKE', tag: event.tag })
        }
      })
    )
  }
})

// Tapping a reminder notification focuses an already-open tab if one
// exists, or opens a new one — standard PWA notification-click
// behavior so the notification actually leads somewhere useful.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const rawData = event.notification.data
  const rawUrl = typeof rawData === 'string' ? rawData : rawData?.url || '/#/reminders'
  const targetUrl = new URL(rawUrl, self.location.origin).href
  event.waitUntil(
    Promise.all([
      self.navigator && typeof self.navigator.clearAppBadge === 'function'
        ? self.navigator.clearAppBadge().catch(() => {})
        : Promise.resolve(),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus()
            if ('navigate' in client && targetUrl) client.navigate(targetUrl)
            return
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
      }),
    ])
  )
})

// Network-first for same-origin requests: always try to fetch the latest
// version first, and only fall back to the cache when the network fails
// (i.e. genuinely offline). This is the opposite of cache-first — it
// guarantees that a new deploy is visible on the very next load instead
// of potentially being masked by an old cached bundle indefinitely.
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        // An opaque (no-cors) response is still worth caching, whereas HTTP 404/500
        // CORS error responses must never be poisoned into the font cache.
        if (response && (response.ok || response.type === 'opaque')) {
          const clone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
        }
        return response
      // Nothing cached and no network: let it fail quietly so the CSS
      // fallback stack takes over instead of the page erroring.
      }).catch(() => Response.error())),
    )
    return
  }

  if (url.origin === self.location.origin) {
    // MOD-UPDATE-001: Never intercept or cache version.json — must always be fetched fresh from network
    if (url.pathname === '/version.json') {
      return
    }

    if (request.mode === 'navigate') {
      // Robust network-first navigation: Always fetch the latest HTML shell so new Vite asset
      // hashes are immediately picked up. Only fall back to cached shell when offline.
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const clone = response.clone()
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
            }
            return response
          })
          .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
      )
      return
    }

    // MOD-PERF-071: Vite emits content-hashed files under /assets/ — a given
    // URL can never change, so the cached copy is always correct. Serving it
    // cache-first removes a network round-trip from every lazy-loaded page.
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.match(request).then((cached) => cached || fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          }
          return response
        }))
      )
      return
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          }
          return response
        })
        .catch(() => caches.match(request))
    )
  }
})
