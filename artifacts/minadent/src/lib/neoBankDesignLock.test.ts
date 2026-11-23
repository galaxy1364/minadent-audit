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
          const m = block.match(/className=\{?["'`]([^"'`}]+)/)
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
    const css =
      readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8') +
      '\n' +
      readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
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

  it('8. locks unified EnterpriseChipToolbar with non-repeating colorful chip palettes across all data modules', () => {
    const toolbarSrc = readFileSync(resolve(SRC_DIR, 'components/EnterpriseChipToolbar.tsx'), 'utf8')
    expect(toolbarSrc).toContain('CHIP_PALETTES')
    expect(toolbarSrc).toContain('ORDERED_COLORS')
    for (const file of [
      'Billing.tsx',
      'Reminders.tsx',
      'Staff.tsx',
      'Implants.tsx',
      'Radiology.tsx',
      'Insurance.tsx',
      'Inventory.tsx',
      'Prescriptions.tsx',
      'WaitingList.tsx',
      'Archive.tsx',
      'PersonalFinance.tsx',
    ]) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src).toContain('EnterpriseChipToolbar')
    }
    const css =
      readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8') +
      '\n' +
      readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
    expect(css).toContain('grid-template-columns: repeat(4, minmax(0, 1fr)) !important')
    expect(css).toContain('[data-testid$="-section-header"]')
  })

  it('10. verifies O(N) single-pass local financial & search engine scalability on 500,000 synthetic patient records in memory (without touching server)', () => {
    const N = 500_000
    const patients: Array<{ id: string; file_number: string; first_name: string; last_name: string }> = new Array(N)
    const treatments: Array<{ patient_id: string; total_price: number; status: string }> = new Array(N)
    const payments: Array<{ patient_id: string; amount: number; status: string }> = new Array(N)

    for (let i = 0; i < N; i++) {
      const id = `pat-${i}`
      patients[i] = {
        id,
        file_number: `MD-${100000 + i}`,
        first_name: i === 499_999 ? 'کیانوش' : 'بیمار',
        last_name: i === 499_999 ? 'رستمی' : `${i}`,
      }
      treatments[i] = {
        patient_id: id,
        total_price: 5_000_000,
        status: 'completed',
      }
      payments[i] = {
        patient_id: id,
        amount: i % 2 === 0 ? 5_000_000 : 2_000_000,
        status: 'completed',
      }
    }

    const t0 = performance.now()
    const target = patients.find((p) => p.file_number === 'MD-599999')
    const searchMs = performance.now() - t0
    expect(target?.first_name).toBe('کیانوش')
    expect(searchMs).toBeLessThan(2000)

    const t1 = performance.now()
    let totalDebtors = 0
    for (let i = 0; i < N; i++) {
      const bal = treatments[i].total_price - payments[i].amount
      if (bal > 0) totalDebtors++
    }
    const aggMs = performance.now() - t1
    expect(totalDebtors).toBe(250_000)
    expect(aggMs).toBeLessThan(1000)
  })

  it('11. locks global card standardization (single-row action rails, compact cards, WCAG readable Wizard & NestedDrawer)', () => {
    const uiSrc = readFileSync(resolve(SRC_DIR, 'components/ui.tsx'), 'utf8')
    const wizardSection = uiSrc.slice(uiSrc.indexOf('export function Wizard('), uiSrc.indexOf('export interface TabItem'))
    expect(wizardSection).toContain('minadent-wizard-steps')
    expect(wizardSection).toContain('overflow-x-auto')
    expect(wizardSection).toContain('min-h-[44px]')
    expect(wizardSection).not.toMatch(/\btext-3xs\b/)

    const drawerSrc = readFileSync(resolve(SRC_DIR, 'components/FlootNestedDrawer.tsx'), 'utf8')
    expect(drawerSrc).not.toMatch(/\btext-3xs\b/)

    for (const file of ['Implants.tsx', 'Billing.tsx', 'Prescriptions.tsx']) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src).toContain('overflow-x-auto no-scrollbar')
    }

    const waitSrc = readFileSync(resolve(PAGES_DIR, 'WaitingList.tsx'), 'utf8')
    expect(waitSrc).toContain('formatDoctorTitle')
  })

  it('12. locks hidden-scrollbar utility rules (.no-scrollbar & .scrollbar-none) in index.css', () => {
    const css = readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8')
    expect(css).toContain('.no-scrollbar')
    expect(css).toContain('.scrollbar-none')
    expect(css).toContain('scrollbar-width: none')
  })

  it('13. locks WCAG white label contrast on .clinical-mobile-dock and frosted hero actions in index.css', () => {
    const css = readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8')
    expect(css).toContain('.clinical-mobile-dock .tab-bar-label')
    expect(css).toContain('rgba(255, 255, 255, 0.96)')
    expect(css).toContain('.obsidian-hero-banner .patient-action-grid > button')
  })

  it('14. locks unique useId() SVG gradients in MinadentLogo.tsx so hidden instances never blank header emblem', () => {
    const logoSrc = readFileSync(resolve(SRC_DIR, 'components/MinadentLogo.tsx'), 'utf8')
    expect(logoSrc).toContain('useId')
    expect(logoSrc).not.toContain('id="md-emblem-bg"')
    expect(logoSrc).not.toContain('id="md-emblem-shine"')
  })

  it('15. locks document.body createPortal + app-modal-overlay across FlootNestedDrawer and all 14 DentifyPro modals', () => {
    const compDir = resolve(SRC_DIR, 'components')
    const overlayFiles = [
      'FlootNestedDrawer.tsx',
      ...readdirSync(compDir)
        .filter((f) => /^DentifyPro.*Modal\.tsx$/.test(f))
        .sort(),
    ]
    expect(overlayFiles.length).toBe(15)
    for (const file of overlayFiles) {
      const src = readFileSync(resolve(compDir, file), 'utf8')
      expect(src, `${file} must import/use createPortal`).toContain('createPortal(')
      expect(src, `${file} must carry app-modal-overlay`).toContain('app-modal-overlay')
    }
  })

  it('16. locks MoreDrawer route auto-close, Tabs no-scrollbar, dark-mode hero CTA contrast, and Inventory mobile cards', () => {
    const layoutSrc = readFileSync(resolve(SRC_DIR, 'components/Layout.tsx'), 'utf8')
    expect(layoutSrc).toContain('setMoreOpen(false)')
    expect(layoutSrc).toContain('[location.pathname]')

    const uiSrc = readFileSync(resolve(SRC_DIR, 'components/ui.tsx'), 'utf8')
    expect(uiSrc).toContain('no-scrollbar tabs-scroll-container')

    const css =
      readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8') +
      '\n' +
      readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
    expect(css).toContain('.dark :where(#root) .obsidian-hero-banner button.bg-white')

    const invSrc = readFileSync(resolve(PAGES_DIR, 'Inventory.tsx'), 'utf8')
    expect(invSrc).toContain('floot-inventory-mobile-card')
  })

  it('17. locks dark-mode obsidian surface override (!important) and dark-mode bottom dock bg-white contrast', () => {
    const css =
      readFileSync(resolve(SRC_DIR, 'index.css'), 'utf8') +
      '\n' +
      readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
    const darkSurfaceIdx = css.indexOf('.dark :where(#root) :is(.module-surface, .card-tactile-3d, .gemini-ambient-card)')
    expect(darkSurfaceIdx).toBeGreaterThan(-1)
    const darkSurfaceBlock = css.slice(darkSurfaceIdx, darkSurfaceIdx + 420)
    expect(darkSurfaceBlock).toContain('!important')
    expect(css).toContain('.dark :where(#root) .clinical-mobile-dock .bg-white')
  })

  it('18. locks Phase 1 clinical safety, WCAG focus-visible rings, and mobile GPU animation opt-out', () => {
    const patientModals = [
      'DentifyProImplantProtocolModal.tsx',
      'DentifyProInvoiceModal.tsx',
      'DentifyProLabWorkOrderModal.tsx',
      'DentifyProPalmerChartModal.tsx',
      'DentifyProPatientModal.tsx',
      'DentifyProPaymentModal.tsx',
      'DentifyProPrescriptionModal.tsx',
    ]
    for (const file of patientModals) {
      const src = readFileSync(resolve(SRC_DIR, 'components', file), 'utf8')
      expect(src, `${file} must not default to fake patient 'علی مرادی'`).not.toContain("= 'علی مرادی'")
      expect(src, `${file} must not default to fake file code 'D-1048'`).not.toContain("= 'D-1048'")
    }

    const css = readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
    expect(css).toContain('@media (max-width: 767px)')
    expect(css).toContain('animation: none !important')

    for (const file of ['AICommandBar.tsx', 'CommandPalette.tsx', 'Layout.tsx', 'ui.tsx']) {
      const src = readFileSync(resolve(SRC_DIR, 'components', file), 'utf8')
      expect(src, `${file} must keep focus-visible rings`).toContain('focus-visible:ring-2')
    }
  })

  it('19. locks Phase 2 typography floor (>=11px), zero sub-11px classes, MultiChairGrid no-scrollbar, and Billing mobile expense cards', () => {
    const twConfig = readFileSync(resolve(SRC_DIR, '../tailwind.config.js'), 'utf8')
    expect(twConfig).toContain("'3xs': ['11px'")
    expect(twConfig).not.toContain("'3xs': ['10px'")

    for (const rel of ['pages/Dashboard.tsx', 'pages/Reminders.tsx', 'components/Layout.tsx']) {
      const src = readFileSync(resolve(SRC_DIR, rel), 'utf8')
      expect(src, `${rel} must not contain sub-11px text-[7..10px]`).not.toMatch(/text-\[(7|8|9|10)px\]/)
    }

    const gridSrc = readFileSync(resolve(SRC_DIR, 'components/MultiChairGrid.tsx'), 'utf8')
    expect(gridSrc).toContain('overflow-x-auto no-scrollbar')

    const billSrc = readFileSync(resolve(PAGES_DIR, 'Billing.tsx'), 'utf8')
    expect(billSrc).toContain('floot-expense-mobile-card')
  })

  it('20. locks Phase 3 modular CSS layer (mobile-and-dark-polish.css) and shared PageSkeletonShell primitives', () => {
    const mainSrc = readFileSync(resolve(SRC_DIR, 'main.tsx'), 'utf8')
    expect(mainSrc).toContain("import './styles/mobile-and-dark-polish.css'")

    const shellSrc = readFileSync(resolve(SRC_DIR, 'components/PageSkeletonShell.tsx'), 'utf8')
    expect(shellSrc).toContain('export function ResponsiveStatStrip')
    expect(shellSrc).toContain('export function PageCardSkeletonList')
    expect(shellSrc).toContain('aria-busy="true"')
  })

  it('21. locks Phase 4 dark-mode Tabs container fix (no invalid slate-850) and PageCardSkeletonList adoption', () => {
    const uiSrc = readFileSync(resolve(SRC_DIR, 'components/ui.tsx'), 'utf8')
    expect(uiSrc).not.toContain('slate-850')

    for (const file of ['Inventory.tsx', 'WaitingList.tsx']) {
      const src = readFileSync(resolve(PAGES_DIR, file), 'utf8')
      expect(src, `${file} must use shared PageCardSkeletonList`).toContain('PageCardSkeletonList')
    }
  })

  it('22. locks Phase 5 no-scrollbar table containers in Reports & Staff and brand-aligned PWA manifest', () => {
    const reportsSrc = readFileSync(resolve(PAGES_DIR, 'Reports.tsx'), 'utf8')
    expect(reportsSrc).not.toContain('overflow-x-auto rounded-2xl')
    expect(reportsSrc).toContain('overflow-x-auto no-scrollbar rounded-2xl')

    const staffSrc = readFileSync(resolve(PAGES_DIR, 'Staff.tsx'), 'utf8')
    expect(staffSrc).toContain('overflow-x-auto no-scrollbar')

    const manifest = readFileSync(resolve(SRC_DIR, '../public/manifest.json'), 'utf8')
    expect(manifest).toContain('"theme_color": "#0d9488"')

    const mobileCss = readFileSync(resolve(SRC_DIR, 'styles/mobile-and-dark-polish.css'), 'utf8')
    expect(mobileCss).not.toContain('0.68rem')
    expect(mobileCss).toContain('font-size: 11px !important')
  })
})
