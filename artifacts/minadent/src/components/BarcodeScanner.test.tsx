import React from 'react'
import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BarcodeScanner } from './BarcodeScanner'

const state = vi.hoisted(() => ({ decode: null as null | ((result: { getText: () => string }) => void) }))
vi.mock('@zxing/library', () => ({
  BrowserMultiFormatReader: class {
    decodeFromVideoDevice(_device: unknown, _video: unknown, callback: typeof state.decode) {
      state.decode = callback
      return Promise.resolve()
    }
    reset() {}
  },
}))
vi.mock('../lib/haptics', () => ({ h: { success: vi.fn() } }))
vi.mock('../lib/chimes', () => ({ chimes: { playSuccess: vi.fn(), playWarning: vi.fn() } }))

beforeEach(() => {
  state.decode = null
})
describe('barcode reader callbacks', () => {
  it('accepts only the first decoded frame even before React updates', () => {
    const onScan = vi.fn()
    render(<BarcodeScanner onScan={onScan} onClose={() => {}} />)
    act(() => {
      state.decode!({ getText: () => 'CODE-1' })
      state.decode!({ getText: () => 'CODE-2' })
    })
    expect(onScan).toHaveBeenCalledTimes(1)
    expect(onScan).toHaveBeenCalledWith('CODE-1')
  })
  it('delivers to the current callback after parent props change', () => {
    const old = vi.fn(),
      current = vi.fn()
    const view = render(<BarcodeScanner onScan={old} onClose={() => {}} />)
    view.rerender(<BarcodeScanner onScan={current} onClose={() => {}} />)
    act(() => {
      state.decode!({ getText: () => 'CODE-1' })
    })
    expect(old).not.toHaveBeenCalled()
    expect(current).toHaveBeenCalledWith('CODE-1')
  })
})
