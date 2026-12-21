import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({ profile: { full_name: 'دکتر مهدی', role: 'owner' } }),
}))

import { V2SettingsView } from '../v2/components/V2SettingsView'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 33 — Calm v2 Management & Settings View', () => {
  it('renders clean grouped clinic & security rows with zero developer clutter', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2SettingsView, {
        pendingLabs: 2,
        pendingCheques: 1,
        onOpenLegacyRoute: () => {},
      }),
    )

    expect(html).toContain('مدیریت')
    expect(html).toContain('دکتر مهدی')
    expect(html).toContain('درمان‌ها')
    expect(html).toContain('لابراتوار')
    expect(html).toContain('فضای ذخیره‌سازی')
    expect(html).toContain('گزارش ممیزی')
    expect(html).not.toContain('PostgreSQL')
    expect(html).not.toContain('GitHub Pages')
    expect(html).not.toContain('PAT')
  })

  it('keeps V2SettingsView free of sub-12px fonts and specificity overrides', () => {
    const src = readSrc('src/v2/components/V2SettingsView.tsx')
    expect(src).not.toContain('text-[10px]')
    expect(src).not.toContain('text-[11px]')
    expect(src).not.toContain('text-2xs')
    expect(src).not.toContain('text-3xs')
    expect(src).not.toContain('!important')
  })
})
