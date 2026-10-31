import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import * as overlayHistory from './useBackDismiss'

let routerListener: (() => void) | undefined
beforeEach(() => {
  window.history.replaceState({ idx: 7, key: 'billing-route', usr: { patientId: 'synthetic-patient' } }, '')
  vi.spyOn(window.history, 'back').mockImplementation(() => {})
})
afterEach(() => {
  if (routerListener) window.removeEventListener('popstate', routerListener)
  routerListener = undefined
  cleanup()
  window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
  vi.restoreAllMocks()
})

it('preserves the router state envelope while tracking a modal', () => {
  renderHook(() => overlayHistory.useBackDismiss(true, () => {}))
  expect(window.history.state).toMatchObject({ idx: 7, key: 'billing-route', usr: { patientId: 'synthetic-patient' } })
  expect(window.history.state.__overlayId).toBeDefined()
})

it('does not expose a programmatic modal-history unwind to the router', () => {
  routerListener = vi.fn()
  window.addEventListener('popstate', routerListener)
  const modal = renderHook(() => overlayHistory.useBackDismiss(true, () => {}))
  modal.unmount()
  expect(window.history.back).toHaveBeenCalledOnce()
  window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
  expect(routerListener).not.toHaveBeenCalled()
})

it('closes only the top overlay for a real back gesture without navigating the underlying route', () => {
  const outerClose = vi.fn()
  const innerClose = vi.fn()
  const outer = renderHook(() => overlayHistory.useBackDismiss(true, outerClose))
  const outerState = window.history.state
  renderHook(() => overlayHistory.useBackDismiss(true, innerClose))
  routerListener = vi.fn()
  window.addEventListener('popstate', routerListener)
  window.history.replaceState(outerState, '')
  window.dispatchEvent(new PopStateEvent('popstate', { state: outerState }))
  expect(innerClose).toHaveBeenCalledOnce()
  expect(outerClose).not.toHaveBeenCalled()
  expect(routerListener).not.toHaveBeenCalled()
  outer.unmount()
})

it('lets a cross-page handoff wait until its modal-history unwind finishes', async () => {
  const modal = renderHook(() => overlayHistory.useBackDismiss(true, () => {}))
  modal.unmount()
  const wait = (overlayHistory as typeof overlayHistory & { waitForOverlayHistoryIdle: () => Promise<void> })
    .waitForOverlayHistoryIdle
  expect(typeof wait).toBe('function')
  let finished = false
  const pending = wait().then(() => {
    finished = true
  })
  await Promise.resolve()
  expect(finished).toBe(false)
  window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
  await pending
  expect(finished).toBe(true)
})

it('does not undo a hash navigation that carries the old overlay state', () => {
  const modal = renderHook(() => overlayHistory.useBackDismiss(true, () => {}))
  window.history.pushState(window.history.state, '', '#/laboratory')
  modal.unmount()
  expect(window.history.back).not.toHaveBeenCalled()
})

it('allows navigation to a different hash route while a subview is open', () => {
  const close = vi.fn()
  const modal = renderHook(() => overlayHistory.useBackDismiss(true, close))
  routerListener = vi.fn()
  window.addEventListener('popstate', routerListener)
  window.history.pushState(null, '', '#/implants')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
  expect(routerListener).toHaveBeenCalledOnce()
  expect(close).not.toHaveBeenCalled()
  modal.unmount()
})
