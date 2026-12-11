import { useEffect, useRef } from 'react'

/**
 * Makes an overlay (modal, bottom sheet, wizard, in-page sub-view) close on
 * the iOS edge-swipe-back gesture or the Android hardware/gesture back
 * button, instead of letting that gesture fall through to the router and
 * navigate the underlying page away (or, with nothing left in history, exit
 * the app).
 *
 * How: pushes one history entry per open overlay onto a shared in-memory
 * stack that mirrors real browser history. A back gesture/button pops the
 * real history entry, which fires exactly one `popstate` — only the
 * top-most tracked overlay reacts to it and closes, leaving anything nested
 * beneath it untouched. Overlays are expected to close top-down (the normal
 * UI pattern: you dismiss what's on top before what's under it).
 */

interface StackEntry {
  id: number
  url: string
  onClose: () => void
}

const overlayStack: StackEntry[] = []
let nextId = 1
let suppressNextPopstate = false
let listenerAttached = false
const idleWaiters = new Set<() => void>()

/** A completed save may navigate after its old modal has asked history to unwind. */
export function waitForOverlayHistoryIdle(): Promise<void> {
  if (!suppressNextPopstate) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const ready = () => {
      clearTimeout(timer)
      idleWaiters.delete(ready)
      resolve()
    }
    const timer = setTimeout(() => {
      idleWaiters.delete(ready)
      reject(new Error('بستن پنجره تکمیل نشد؛ انتقال به صفحهٔ بعد انجام نشد'))
    }, 5000)
    idleWaiters.add(ready)
  })
}

function ensureListener() {
  if (listenerAttached) return
  listenerAttached = true
  window.addEventListener(
    'popstate',
    (event) => {
      if (suppressNextPopstate) {
        suppressNextPopstate = false
        event.stopImmediatePropagation()
        for (const ready of [...idleWaiters]) ready()
        return
      }
      // A real back gesture/button only ever pops one entry — close just the
      // top-most tracked overlay, not everything that happens to be open.
      // Hash navigation also emits popstate in Firefox/WebKit. It must reach
      // the router instead of being mistaken for a back gesture in this view.
      const current = overlayStack[overlayStack.length - 1]
      if (current && current.url !== window.location.href) return
      const top = overlayStack.pop()
      if (top) {
        event.stopImmediatePropagation()
        top.onClose()
      }
    },
    true
  )
}

export function useBackDismiss(open: boolean, onClose: () => void, _label?: string) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    ensureListener()
    const id = nextId++
    window.history.pushState({ ...window.history.state, __overlayId: id }, '')
    const overlayUrl = window.location.href
    const entry: StackEntry = { id, url: overlayUrl, onClose: () => onCloseRef.current() }
    overlayStack.push(entry)

    return () => {
      const idx = overlayStack.indexOf(entry)
      if (idx === -1) {
        // Already consumed by a real popstate (the back gesture closed this
        // overlay itself) — nothing left to undo.
        return
      }
      overlayStack.splice(idx, 1)
      // Only unwind real browser history if our pushed entry is still the
      // current one. If something else navigated in the meantime (e.g. this
      // overlay closed itself while also routing to a new screen), calling
      // history.back() here would undo that navigation instead of just
      // discarding our own bookkeeping entry.
      if (window.history.state?.__overlayId === id && window.location.href === overlayUrl) {
        suppressNextPopstate = true
        window.history.back()
      }
    }
  }, [open])
}
