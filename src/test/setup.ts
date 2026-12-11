import React from 'react'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import 'fake-indexeddb/auto'

// Vitest globals are disabled, so Testing Library cannot register its automatic
// cleanup. Keep every test's mounted DOM independent.
afterEach(cleanup)

if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = vi.fn()
}
if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollBy) {
  HTMLElement.prototype.scrollBy = vi.fn()
}

// Universal icon mock for jsdom test runner:
// Maps all named icon exports to standard React 18 SVG elements
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>()
  const mocked: Record<string, any> = {}
  for (const key of Object.keys(actual)) {
    const orig = actual[key]
    if (typeof orig === 'function' || (typeof orig === 'object' && orig !== null)) {
      mocked[key] = (props: any) => React.createElement('svg', { 'data-testid': `icon-${key}`, ...props })
    } else {
      mocked[key] = orig
    }
  }
  return mocked
})
