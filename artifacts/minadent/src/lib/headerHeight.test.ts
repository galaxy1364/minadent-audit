import { afterEach, expect, it, vi } from 'vitest'
import { observeHeaderHeight } from './headerHeight'

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.style.removeProperty('--app-header-measured-h')
})

it('defers resize observer layout writes to a frame and avoids rewriting unchanged heights', () => {
  let callback: () => void = () => {}
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: () => void) {
        callback = fn
      }
      observe() {}
      disconnect() {}
    }
  )
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((fn: FrameRequestCallback) => {
      frames.push(fn)
      return frames.length
    })
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const header = document.createElement('header')
  let height = 70
  header.getBoundingClientRect = () => ({ height }) as DOMRect
  const style = document.documentElement.style
  const write = vi.spyOn(style, 'setProperty')
  const dispose = observeHeaderHeight(header)
  expect(style.getPropertyValue('--app-header-measured-h')).toBe('70px')
  height = 110
  callback()
  callback()
  expect(frames).toHaveLength(1)
  expect(style.getPropertyValue('--app-header-measured-h')).toBe('70px')
  frames.shift()!(0)
  expect(style.getPropertyValue('--app-header-measured-h')).toBe('110px')
  callback()
  frames.shift()!(0)
  expect(write).toHaveBeenCalledTimes(2)
  dispose()
  write.mockRestore()
})

it('cancels pending measurements and clears its height when the shell unmounts', () => {
  const cancel = vi.fn()
  const disconnect = vi.fn()
  let callback: () => void = () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: () => void) {
        callback = fn
      }
      observe() {}
      disconnect = disconnect
    }
  )
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 37)
  )
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const header = document.createElement('header')
  header.getBoundingClientRect = () => ({ height: 90 }) as DOMRect
  const dispose = observeHeaderHeight(header)
  callback()
  dispose()
  expect(cancel).toHaveBeenCalledWith(37)
  expect(disconnect).toHaveBeenCalledOnce()
  expect(document.documentElement.style.getPropertyValue('--app-header-measured-h')).toBe('')
})
