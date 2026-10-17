import React from 'react'
import { vi } from 'vitest'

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
