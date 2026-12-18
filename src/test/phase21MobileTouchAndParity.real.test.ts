import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 21 — Mobile 44px Touch Targets, Double-Plus Fix & Horizontal Wrap Guard', () => {
  it('fixes double-plus button and 44px card action buttons in Staff.tsx', () => {
    const src = readSrc('src/pages/Staff.tsx')
    expect(src).not.toContain('<span>+ افزودن</span>')
    expect(src).toContain('<span>افزودن</span>')
    expect(src).not.toContain('min-h-[36px] px-3 py-1.5 rounded-xl bg-white/95')
  })

  it('upgrades SMS.tsx header and card action buttons to 44px touch targets', () => {
    const src = readSrc('src/pages/SMS.tsx')
    expect(src).not.toContain('className="w-10 h-10 rounded-2xl bg-white/80')
    expect(src).not.toContain('className="w-9 h-9 flex items-center justify-center rounded-xl')
    expect(src).toContain('w-11 h-11 min-w-[44px] min-h-[44px]')
  })

  it('upgrades Reminders.tsx filter pills to 44px touch targets', () => {
    const src = readSrc('src/pages/Reminders.tsx')
    expect(src).not.toContain('min-h-[38px] px-4 py-1.5 rounded-full')
    expect(src).not.toContain('min-h-[38px] px-3.5 py-1.5 rounded-full')
    expect(src).toContain('min-h-[44px] px-4 py-2 rounded-full')
  })

  it('adds flex-wrap to Settings.tsx FailedSyncTab action row for 390px mobile screens', () => {
    const src = readSrc('src/pages/Settings.tsx')
    expect(src).toContain('<div className="flex flex-wrap gap-2 mt-2">')
  })
})
