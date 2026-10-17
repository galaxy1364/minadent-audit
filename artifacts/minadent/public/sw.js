// Cache name is tied to the app version and rewritten automatically by
// scripts/sync-sw-version.mjs (run as part of `npm run verify`), because
// relying on a human to bump it by hand demonstrably failed: it sat at
// 'minadent-v3' across 61 released versions. A stale cache in a PWA
// means users keep getting an old JS bundle after a deploy, which can
// leave the app failing to load entirely when the cached HTML and the
// new assets no longer match.
const CACHE_NAME = 'minadent-v2.0.4'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/favicon-32.png',
  '/apple-touch-icon.png',
  '/apple-touch-icon-precomposed.png',
  '/apple-touch-icon-180x180.png',
  '/apple-touch-icon-180x180-precomposed.png',
  '/apple-touch-icon-167x167.png',
  '/apple-touch-icon-152x152.png',
  '/apple-touch-icon-120x120.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css',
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

// Push notifications handling for clinical alerts, reminders, and bounced cheques
self.addEventListener('push', (event) => {
  let data = { title: 'مینادنت — کلینیک دندانپزشکی', body: 'اعلان جدید در سامانه ثبت شد', url: '/#/reminders' }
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
    icon: '/icon-192.png',
    badge: '/favicon-32.png',
    dir: 'rtl',
    lang: 'fa',
    data: data.url || '/#/reminders',
    vibrate: [150, 50, 150],
  }
  event.waitUntil(self.registration.showNotification(data.title, options))
})

// Tapping a reminder notification focuses an already-open tab if one
// exists, or opens a new one — standard PWA notification-click
// behavior so the notification actually leads somewhere useful.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data || '/#/reminders'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client && targetUrl) client.navigate(targetUrl)
          return
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
    })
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
        // An opaque (no-cors) response is still worth caching: the
        // browser can replay it for the same request even though this
        // script cannot read it.
        if (response) {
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
      // MOD-PERF-071: network-first with no timeout meant a *slow* (not
      // offline) clinic connection left the user staring at a blank screen
      // until the request eventually failed. Give the network 3s, then
      // serve the cached shell; the fresh response still updates the cache.
      const network = fetch(request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
        }
        return response
      })
      const timeout = new Promise((resolve) => setTimeout(resolve, 3000))
      event.respondWith(
        Promise.race([network, timeout])
          .then((r) => r || caches.match('/index.html').then((c) => c || network))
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
        .catch(() =>
          caches.match(request).then((r) => r || caches.match(request, { ignoreSearch: true }))
        )
    )
  }
})
