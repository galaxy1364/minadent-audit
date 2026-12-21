import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Phase 56 — V2 codebase hygiene & native patient profile actions audit', () => {
  it('contains zero sub-12px fonts, !important hacks, or blocking window dialogs across src/v2/', () => {
    const dir = path.resolve(process.cwd(), 'src/v2/components')
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx'))
    for (const file of files) {
      const src = fs.readFileSync(path.join(dir, file), 'utf8')
      expect(src, file).not.toMatch(/text-\[10px\]|text-\[11px\]|text-2xs|text-3xs/)
      expect(src, file).not.toContain('!important')
      expect(src, file).not.toMatch(/window\.(confirm|alert)\(/)
    }
  })

  it('routes V2PatientProfile core menu actions natively inside V2App', () => {
    const profileSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/components/V2PatientProfile.tsx'), 'utf8')
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/V2App.tsx'), 'utf8')
    expect(profileSrc).toContain('onOpenV2Target')
    expect(profileSrc).not.toContain("onOpenLegacyRoute('/billing')")
    expect(appSrc).toContain('onOpenV2Target=')
  })
})
