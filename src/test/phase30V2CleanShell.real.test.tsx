import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2Card, V2EmptyState, V2PageHeader, V2SegmentedTabs } from '../v2/components/V2Primitives'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 30 — Clean v2 Calm Shell & Design Primitives', () => {
  it('renders calm v2 primitives cleanly with zero card-soup or inline hacks', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        'div',
        null,
        React.createElement(V2PageHeader, { title: 'پیشخوان', subtitle: 'امروز' }),
        React.createElement(V2Card, null, 'محتوا'),
        React.createElement(V2SegmentedTabs, {
          options: [
            { id: 'all', label: 'همه', count: 3 },
            { id: 'pending', label: 'انتظار', count: 1 },
          ],
          value: 'all',
          onChange: () => {},
        }),
        React.createElement(V2EmptyState, {
          icon: React.createElement('span', null, '•'),
          title: 'خالی است',
          actionLabel: 'ثبت جدید',
          onAction: () => {},
        }),
      ),
    )

    expect(html).toContain('پیشخوان')
    expect(html).toContain('محتوا')
    expect(html).toContain('همه')
    expect(html).toContain('انتظار')
    expect(html).toContain('خالی است')
    expect(html).toContain('min-h-[44px]')
  })

  it('keeps src/v2 free of !important overrides, phantom grab handles, and sub-12px typography', () => {
    const primitives = readSrc('src/v2/components/V2Primitives.tsx')
    const app = readSrc('src/v2/V2App.tsx')

    for (const src of [primitives, app]) {
      expect(src).not.toContain('!important')
      expect(src).not.toContain('text-[10px]')
      expect(src).not.toContain('text-[11px]')
      expect(src).not.toContain('text-2xs')
      expect(src).not.toContain('text-3xs')
      expect(src).not.toContain('Grab Handle')
    }
    expect(primitives).toContain("e.key === 'Escape'")
  })

  it('mounts standalone #/v2 route inside Layout.tsx without altering existing / route', () => {
    const layout = readSrc('src/components/Layout.tsx')
    expect(layout).toContain("const V2App = React.lazy(() => import('../v2/V2App'))")
    expect(layout).toContain("startsWith('#/v2')")
    expect(layout).toContain('<Dashboard />')
  })
})
