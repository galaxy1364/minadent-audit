import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 4 RED/GREEN — Mobile iOS/Android UI/UX, Safe Area, PWA & Accessibility', () => {
  it('MD-TST-G05-CAT27-0001: BottomTabBar uses Qbank 5-item labeled dock with MoreDrawer trigger & hides when soft keyboard opens', () => {
    const layoutSrc = readSrc('src/components/Layout.tsx')
    expect(layoutSrc).toContain('setMoreOpen(true)')
    expect(layoutSrc).toContain('visualViewport')
    expect(layoutSrc).toContain('qbankDockPaths')
    expect(layoutSrc).toContain('qbank-bottom-dock')
  })

  it('MD-TST-G05-CAT34-0001: standalone routes PublicBooking & WaitingRoomDisplay are vertically scrollable inside #root', () => {
    const pubSrc = readSrc('src/pages/PublicBooking.tsx')
    const wrSrc = readSrc('src/pages/WaitingRoomDisplay.tsx')
    expect(pubSrc).toMatch(/overflow-y-auto/)
    expect(wrSrc).toMatch(/overflow-y-auto/)
  })

  it('MD-TST-G05-CAT28-0001: usePullToRefresh checks <main> scrollTop instead of only window.scrollY', () => {
    const ptrSrc = readSrc('src/lib/usePullToRefresh.ts')
    expect(ptrSrc).toContain("document.querySelector('main')")
  })

  it('MD-TST-G05-CAT31-0001: BottomSheet uses dvh detents & index.css applies pointer:coarse 16px anti-zoom', () => {
    const bsSrc = readSrc('src/components/BottomSheet.tsx')
    const cssSrc = readSrc('src/index.css')
    expect(bsSrc).toContain("'25dvh'")
    expect(bsSrc).toContain("'50dvh'")
    expect(bsSrc).toContain("'90dvh'")
    expect(cssSrc).toMatch(/@media[^{]*\(pointer:\s*coarse\)/)
  })

  it('MD-TST-G05-CAT32-0001: lite GPU selector matches data-perf-mode, zero invalid dir-ltr class & zero touch-hostile hover-only opacity', () => {
    const glassSrc = readSrc('src/styles/deep-teal-glass.css')
    expect(glassSrc).toContain("html[data-perf-mode='lite'] .gemini-orb")

    const pubSrc = readSrc('src/pages/PublicBooking.tsx')
    const setSrc = readSrc('src/pages/Settings.tsx')
    expect(pubSrc).not.toMatch(/\bdir-ltr\b/)
    expect(setSrc).not.toMatch(/\bdir-ltr\b/)

    for (const rel of [
      'src/components/MultiChairGrid.tsx',
      'src/pages/Inventory.tsx',
      'src/pages/PatientDetail.tsx',
      'src/pages/Radiology.tsx',
    ]) {
      const src = readSrc(rel)
      expect(src).not.toMatch(/(?<![:\w-])opacity-0\s+group-hover:opacity-100/)
    }
  })
})
