import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Phase 49 — Sole unified shell lock (old dashboard shell retired)', () => {
  it('eliminates classic/old dashboard switchers from V2App and V2SettingsView and redirects #/classic to V2App', () => {
    const v2App = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/V2App.tsx'), 'utf8')
    const settings = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/components/V2SettingsView.tsx'), 'utf8')
    const layout = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Layout.tsx'), 'utf8')

    expect(v2App).not.toContain('نمای کلاسیک')
    expect(v2App).not.toContain('نمای قبلی')
    expect(settings).not.toContain('نمای کلاسیک')
    expect(settings).not.toContain('نمای قبلی')
    expect(layout).toContain("currentHash.startsWith('#/classic')")
    expect(layout).not.toContain('path="/classic"')
  })
})
