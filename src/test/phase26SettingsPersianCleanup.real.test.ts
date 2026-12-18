import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

describe('Phase 26 — Settings.tsx Pure Persian UI Cleanup', () => {
  it('removes English developer jargon from visible Settings.tsx labels', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Settings.tsx'), 'utf8')
    expect(src).not.toContain('Pop Chime')
    expect(src).not.toContain('Success Chime')
    expect(src).not.toContain('Warning Chime')
    expect(src).not.toContain('Alarm Chime')
    expect(src).not.toContain('(Zero-Knowledge)')
    expect(src).not.toContain('(Zero-State)')
    expect(src).not.toContain('(Feature Flags)')
    expect(src).not.toContain('(Auto-Update)')
    expect(src).not.toContain('دسترسی نقش‌ها (RBAC)')
    expect(src).toContain('صدای لمس')
    expect(src).toContain('صدای تایید')
    expect(src).toContain('قابلیت‌ها و تنظیمات از راه دور')
  })
})
