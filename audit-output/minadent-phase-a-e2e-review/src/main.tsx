import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { isDemoMode, installDemoNetworkGuard } from './lib/demoMode'

if (isDemoMode()) {
  installDemoNetworkGuard()
}

function isStaleChunkError(message?: string): boolean {
  if (!message) return false
  const lower = message.toLowerCase()
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('unable to preload css') ||
    lower.includes('loading chunk') ||
    lower.includes('dynamically imported module')
  )
}

function recoverFromStaleChunk() {
  const key = 'minadent-chunk-reload'
  const lastReload = sessionStorage.getItem(key)
  const now = Date.now()

  if (lastReload && now - parseInt(lastReload, 10) < 15000) {
    if ('caches' in window) {
      caches.keys().then((names) => {
        names.forEach((name) => caches.delete(name))
      })
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((r) => r.unregister())
      })
    }
    return
  }

  sessionStorage.setItem(key, String(now))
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
      .register('/sw.js')
      .then((registration) => {
        setInterval(() => {
          registration.update().catch(() => {})
        }, 3 * 60 * 1000)

        window.addEventListener('focus', () => {
          registration.update().catch(() => {})
        })
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {})
          }
        })
      })
      .catch(() => {})
  })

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
  </React.StrictMode>,
)
