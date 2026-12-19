import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 29 — Overlay Shell & Clutter Reset', () => {
  it('removes phantom drag handles from fullscreen Modal and MoreDrawer and raises ToastContainer above ConfirmDialog/AppLock', () => {
    const ui = readSrc('src/components/ui.tsx')
    const layout = readSrc('src/components/Layout.tsx')

    expect(ui).not.toContain('Bolt Dental Care Centered Grab Handle Pill')
    expect(ui).toContain('z-[650]')
    expect(layout).not.toContain('{/* Grab Handle */}')
    expect(layout).not.toContain('data-testid="mobile-dock-more-btn"')
  })

  it('removes duplicate security button on Dashboard Alerts card and duplicate total revenue row on Treatments', () => {
    const dashboard = readSrc('src/pages/Dashboard.tsx')
    const treatments = readSrc('src/pages/Treatments.tsx')

    const securityBtnMatches = dashboard.match(/>[\s\n]*امنیت[\s\n]*</g) || []
    expect(securityBtnMatches.length).toBeLessThanOrEqual(1)

    expect(treatments).toContain('min-h-[44px] px-2.5 rounded-2xl bg-white/85')
    expect(treatments).toContain('data-testid="dentify-palmer-button"')
    expect(treatments).not.toContain('label="کل" unit="ت" size="xs"')
  })

  it('removes global card-soup gradient/shadow base injector from src/index.css', () => {
    const css = readSrc('src/index.css')
    expect(css).not.toContain('0 15px 25px -13px rgba(27, 49, 72, 0.39)')
    expect(css).toContain('Card-soup prevention')
  })
})
