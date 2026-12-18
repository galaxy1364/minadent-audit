import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 20 — Fullscreen Sheets, More Back Button, Liquid Glass Dock Scrub & 1-Word Status Labels', () => {
  it('wires MoreDrawer bottom search back button to close the sheet and opens MoreDrawer 100dvh fullscreen on mobile', () => {
    const layout = readSrc('src/components/Layout.tsx')
    expect(layout).toContain('data-testid="more-search-back-btn"')
    expect(layout).toContain('aria-label="بازگشت و بستن منوی بیشتر"')
    expect(layout).toContain('h-[100dvh] pt-[env(safe-area-inset-top)]')
  })

  it('supports interactive pointer-drag scrubbing with Liquid Glass sliding pill on qbank-bottom-dock', () => {
    const layout = readSrc('src/components/Layout.tsx')
    expect(layout).toContain('data-testid="dock-scrub-pill"')
    expect(layout).toContain('handleDockPointerDown')
    expect(layout).toContain('handleDockPointerMove')
    expect(layout).toContain('finishDockScrub')
    expect(layout).toContain('touch-none')
  })

  it('opens mobile Modal sheets 100% fullscreen from the top with safe-area padding', () => {
    const ui = readSrc('src/components/ui.tsx')
    expect(ui).toContain('h-[100dvh] max-h-[100dvh] rounded-none pt-[env(safe-area-inset-top)]')
    expect(ui).not.toContain('max-h-[93dvh]')
  })

  it('enforces concise 1-word status labels, zero noise open-work badge, Laboratory 44px touch targets, and 16px mobile search inputs', () => {
    const lab =
      readSrc('src/pages/Laboratory.tsx') +
      '\n' +
      readSrc('src/components/laboratory/LaboratoryConstants.ts')
    expect(lab).toContain("label: 'آماده'")
    expect(lab).toContain("label: 'تحویل'")
    expect(lab).toContain("min-h-[44px]")
    expect(lab).not.toContain("label: 'دریافت‌شده در مطب'")

    const appts = readSrc('src/pages/Appointments.tsx')
    expect(appts).toContain("label: 'صندلی'")
    expect(appts).not.toContain('بدون کار نیمه‌کاره باز')

    const treatments =
      readSrc('src/pages/Treatments.tsx') +
      '\n' +
      readSrc('src/components/treatments/TreatmentsConstants.ts')
    expect(treatments).toContain("label: 'طرح'")
    expect(treatments).toContain("label: 'جاری'")

    const rx = readSrc('src/pages/Prescriptions.tsx')
    expect(rx).not.toContain("label: 'تکمیل شده'")

    const implants =
      readSrc('src/pages/Implants.tsx') +
      '\n' +
      readSrc('src/components/implants/ImplantsConstants.ts')
    expect(implants).toContain("label: 'هیلینگ'")
    expect(implants).not.toContain("label: 'برنامه‌ریزی شده'")

    expect(readSrc('src/pages/SMS.tsx')).toContain('text-base sm:text-sm')
    expect(readSrc('src/pages/Reminders.tsx')).toContain('text-base sm:text-sm')
  })
})
