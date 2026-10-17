import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { initGlobalErrorLogging } from './lib/errorLog'
import { initMaterialSystem } from './lib/materials'
import { isDemoMode, installDemoNetworkGuard, seedDemoData } from './lib/demoMode'
import { APP_VERSION } from './lib/appVersion'

initGlobalErrorLogging()

// Capture PWA install prompt early so Settings / Login install buttons can invoke it on demand
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  ;(window as unknown as { __minadentInstallPrompt?: Event }).__minadentInstallPrompt = e
  window.dispatchEvent(new CustomEvent('minadent-install-ready'))
})

// Ensure all apple-touch-icon and favicon links in document.head carry the active APP_VERSION
// query parameter so iOS Safari and Android Chrome never reuse a stale monogram fallback icon.
try {
  const iconLinks = document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"], link[rel="manifest"]'
  )
  iconLinks.forEach((link) => {
    const rawHref = link.getAttribute('href')
    if (rawHref && rawHref.startsWith('/')) {
      const basePath = rawHref.split('?')[0]
      const nextHref = `${basePath}?v=${APP_VERSION}`
      if (rawHref !== nextHref) link.setAttribute('href', nextHref)
    }
  })
} catch {
  // Ignore DOM errors in non-browser environments
}

// Demo mode (`?demo=1`) has to arm itself before the first render, because
// App starts talking to Supabase the moment it mounts. The guard is installed
// synchronously here; the fixture data is seeded after the first paint, then
// the app reloads once so the screens read the seeded stores rather than
// whatever was there a moment ago.
if (isDemoMode()) {
  installDemoNetworkGuard()
}

// MOD-UI-001 — apply the saved (or accessibility-forced) glass level to
// the root element BEFORE first paint, so surfaces never render at the
// default transparency and then visibly snap to the user's setting.
initMaterialSystem()

// Auto-recover from stale-chunk errors: when a background deploy has
// gone out (this app deploys often), a tab that's been open since
// before that deploy can fail to lazy-load a page whose JS filename
// hash no longer exists on the server — "Failed to fetch dynamically
// imported module". Instead of leaving the user stuck on a broken
// page, detect this specific error and reload once, which fetches the
// current index.html and current chunk hashes. Guarded with a
// sessionStorage flag so a genuinely broken/offline network doesn't
// cause an infinite reload loop.
function isStaleChunkError(message: string | undefined): boolean {
  if (!message) return false
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(
    message
  )
}

function recoverFromStaleChunk() {
  const key = 'minadent-stale-chunk-reload'
  if (sessionStorage.getItem(key)) return // already tried once this session — avoid a reload loop
  sessionStorage.setItem(key, '1')
  window.location.reload()
}

window.addEventListener('vite:preloadError', () => recoverFromStaleChunk())
window.addEventListener('unhandledrejection', (event) => {
  if (isStaleChunkError(event.reason?.message)) recoverFromStaleChunk()
})
window.addEventListener('error', (event) => {
  if (isStaleChunkError(event.message)) recoverFromStaleChunk()
})

if ('serviceWorker' in navigator && !isDemoMode()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        const notifySwUpdate = () => {
          window.dispatchEvent(new CustomEvent('minadent-sw-update'))
        }

        if (registration.waiting) {
          notifySwUpdate()
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifySwUpdate()
            }
          })
        })

        // Automatically check for service worker updates every 3 minutes
        setInterval(
          () => {
            registration.update().catch(() => {})
          },
          3 * 60 * 1000
        )

        // Check for updates when the user returns to the app on Android, iOS, or Desktop
        const triggerSwCheck = () => {
          registration.update().catch(() => {})
          window.dispatchEvent(new CustomEvent('minadent-sw-update'))
        }
        window.addEventListener('focus', triggerSwCheck)
        window.addEventListener('pageshow', triggerSwCheck)
        window.addEventListener('online', triggerSwCheck)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            triggerSwCheck()
          }
        })
      })
      .catch(() => {})
  })

  // Only reload on controllerchange if the page was ALREADY controlled by an older service worker.
  // On first visit / un-cached load, navigator.serviceWorker.controller is initially null, so
  // claiming the page must NOT reload the page.
  const hadPreviousController = !!navigator.serviceWorker.controller
  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadPreviousController) return
    if (refreshing) return
    refreshing = true
    window.location.reload()
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

if (isDemoMode()) {
  // Dexie creates its object stores on first mount, so seeding has to wait
  // until after the render. Seeding runs exactly once per tab — the flag is
  // set before the reload so a second pass does not re-seed and reload again,
  // which would otherwise loop.
  const seededKey = 'minadent-demo-seeded'
  if (!window.sessionStorage.getItem(seededKey)) {
    window.sessionStorage.setItem(seededKey, '1')
    seedDemoData().then(() => window.location.reload())
  }
}

// The app rendered without a stale-chunk error — reset the guard so a
// stale-chunk error occurring again later (e.g. after another deploy
// during a long session) can still trigger one more auto-reload.
setTimeout(() => sessionStorage.removeItem('minadent-stale-chunk-reload'), 5000)
