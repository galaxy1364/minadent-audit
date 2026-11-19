import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SRC_DIR = resolve(__dirname, '..')
const PAGES_DIR = resolve(SRC_DIR, 'pages')
const pageFiles = readdirSync(PAGES_DIR)
  .filter((f) => f.endsWith('.tsx'))
  .sort()

describe('Neo-Bank Design System Lock (Dimensions, Layout & Colors across all 26 modules)', () => {
  it('1. locks WCAG 2.2 AA readable typography: zero text-3xs micro-text across all 26 pages', () => {
    const violations: string[] = []
    for (const file of pageFiles) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      if (/\btext-3xs\b/.test(src)) {
        violations.push(file)
      }
    }
    expect(violations).toEqual([])
  })

  it('2. locks anti-iOS-auto-zoom 16px inputs: every text/select/textarea input uses text-base on mobile', () => {
    const violations: string[] = []
    for (const file of pageFiles) {
      const lines = readFileSync(resolve(PAGES_DIR, file), 'utf8').split(/\r?\n/)
      for (let i = 0; i < lines.length; i++) {
        if (/(<input|<select|<textarea)/.test(lines[i])) {
          const block = lines.slice(i, Math.min(i + 10, lines.length)).join(' ')
          if (/type="(checkbox|radio|hidden|file|range)"/.test(block)) continue
          if (/\btext-(xs|sm|2xs|3xs)\b/.test(block) && !/\btext-base\b/.test(block)) {
            violations.push(`${file}:${i + 1}`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('3. locks 44px+ touch targets: zero explicit sub-44px buttons across all 26 pages', () => {
    const violations: string[] = []
    for (const file of pageFiles) {
      const lines = readFileSync(resolve(PAGES_DIR, file), 'utf8').split(/\r?\n/)
      for (let i = 0; i < lines.length; i++) {
        if (/(<button|<a\s|role="button")/.test(lines[i])) {
          const block = lines.slice(i, Math.min(i + 10, lines.length)).join(' ')
          if (/role="switch"/.test(block)) continue
          const m = block.match(/className=\{?["'`]([^"'`\}]+)/)
          const cls = m ? m[1] : ''
          if (
            /(min-h-\[3[0-9]|min-h-\[4[0-3])/.test(cls) &&
            !/(min-h-\[4[4-9]|min-h-\[5|min-h-11|min-h-12)/.test(cls)
          ) {
            violations.push(`${file}:${i + 1}`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('4. locks RTL-safe overflow-x-clip in Layout.tsx (never overflow-x-hidden)', () => {
    const layout = readFileSync(resolve(SRC_DIR, 'components/Layout.tsx'), 'utf8')
    expect(layout).toContain('overflow-x-clip')
    expect(layout).not.toContain('overflow-x-hidden')
  })

  it('5. locks Luminous Liquid & Ivory neo-bank palette tokens in index.css', () => {
    const css = readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8')
    expect(css.toLowerCase()).toContain('#f8f4ec')
    expect(css.toLowerCase()).toContain('#0d9488')
    expect(css.toLowerCase()).toContain('#0284c7')
    expect(css).toContain('var(--module-color')
    expect(css).toContain('liquid-flow')
    expect(css).toContain('.obsidian-hero-banner')
    expect(css).toContain('.clinical-mobile-dock')
    expect(css).toContain('.clinical-bento-card')
  })

  it('9. locks 100-Point Global Enterprise Standard: single-row Dashboard CTAs with Refresh, 4-col compact Patient chips, and Luminous Nested Drawers', () => {
    const dashSrc = readFileSync(resolve(PAGES_DIR, 'Dashboard.tsx'), 'utf8')
    expect(dashSrc).toContain('obsidian-hero-banner')
    expect(dashSrc).toContain('flex-nowrap')
    expect(dashSrc).toContain('بروزرسانی داشبورد')

    const patientsDemoSrc = readFileSync(resolve(SRC_DIR, 'components/MobilePatientsDemo.tsx'), 'utf8')
    expect(patientsDemoSrc).toContain('grid-cols-4 gap-1')
    expect(patientsDemoSrc).not.toContain('bg-[#0D111A]')

    const nestedDrawerSrc = readFileSync(resolve(SRC_DIR, 'components/FlootNestedDrawer.tsx'), 'utf8')
    expect(nestedDrawerSrc).toContain('from-teal-500/15')

    const css = readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8')
    expect(css).not.toContain('rgba(12, 15, 22, 0.95)')
    expect(css).toContain('animation: liquid-flow 12s ease-in-out infinite !important')
    expect(css).toContain('animation: liquid-flow 10s ease-in-out infinite !important')

    const layoutSrc = readFileSync(resolve(SRC_DIR, 'components/Layout.tsx'), 'utf8')
    expect(layoutSrc).toContain('bg-white text-teal-900 border border-white/80')
  })

  it('6. locks mobile data-first compact hero density and collapsible mobile search in core modules', () => {
    const css = readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8')
    expect(css).toContain('@media (max-width: 639px)')
    expect(css).toContain('.obsidian-hero-banner p')
    for (const file of ['Billing.tsx', 'Reminders.tsx', 'Insurance.tsx', 'Prescriptions.tsx', 'Radiology.tsx', 'Staff.tsx']) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src).toContain('showMobileSearch')
    }
    for (const file of ['Appointments.tsx', 'Treatments.tsx']) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src).toContain('showSearch')
    }
  })

  it('7. locks SMS-only messaging: zero WhatsApp links or labels across all pages and components', () => {
    const compDir = resolve(SRC_DIR, 'components')
    const compFiles = readdirSync(compDir)
      .filter((f) => f.endsWith('.tsx'))
      .sort()
    const violations: string[] = []
    for (const file of pageFiles) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      if (/wa\.me|واتساپ|واتس‌اپ|واتس اپ/i.test(src)) violations.push(`pages/${file}`)
    }
    for (const file of compFiles) {
      const src = readFileSync(resolve(compDir, file), 'utf8')
      if (/wa\.me|واتساپ|واتس‌اپ|واتس اپ/i.test(src)) violations.push(`components/${file}`)
    }
    expect(violations).toEqual([])
  })

  it('8. locks unified EnterpriseChipToolbar with non-repeating colorful chip palettes', () => {
    const toolbarSrc = readFileSync(resolve(SRC_DIR, 'components/EnterpriseChipToolbar.tsx'), 'utf8')
    expect(toolbarSrc).toContain('CHIP_PALETTES')
    expect(toolbarSrc).toContain('ORDERED_COLORS')
    for (const file of ['Billing.tsx', 'Reminders.tsx', 'Staff.tsx']) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src).toContain('EnterpriseChipToolbar')
    }
  })
})
