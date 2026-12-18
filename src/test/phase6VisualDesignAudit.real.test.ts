import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 6 — Visual Design Alignment (Bolt + iOS Reference) & Critical UI/UX Audit', () => {
  it('MD-TST-G06-CAT27-0001: portals ConfirmDialog & ToastContainer above drawers/modals and fixes CSS heading contrast', () => {
    const uiSrc = read('src/components/ui.tsx')
    expect(uiSrc).toContain('z-[110]')
    expect(uiSrc).toContain('createPortal(dialogContent, document.body)')
    expect(uiSrc).toContain('z-[250]')
    expect(uiSrc).toContain('createPortal(toastLayer, document.body)')

    const cssSrc = read('src/styles/deep-teal-glass.css')
    expect(cssSrc).toContain('.dt-cyan-hero-card')
    expect(cssSrc).toContain('.dark body,')
    expect(cssSrc).toContain(':not(.clinical-bento-card h2):not(.module-surface h2)')
    expect(cssSrc).toContain('@media (max-width: 767px)')
  })

  it('MD-TST-G06-CAT34-0001: fixes BeforeAfterViewer RTL mask, DentalRadiologyViewer touch/pointer, and PWA manifest', () => {
    const baSrc = read('src/components/BeforeAfterViewer.tsx')
    expect(baSrc).toContain("right: 'auto'")
    expect(baSrc).toContain('MoveHorizontal')
    expect(baSrc).not.toContain('⮂')

    const radSrc = read('src/components/DentalRadiologyViewer.tsx')
    expect(radSrc).toContain('onPointerDown')
    expect(radSrc).toContain('touch-none')
    expect(radSrc).toContain('max-h-[85dvh]')

    const htmlSrc = read('index.html')
    expect(htmlSrc).toContain('black-translucent')
    expect(htmlSrc).not.toContain('<meta name="theme-color" content="#059669"')

    const manifestSrc = read('public/manifest.json')
    expect(manifestSrc).toContain('"background_color": "#05080f"')
  })

  it('MD-TST-G06-CAT47-0001: eliminates fabricated clinical/insurance fallbacks & silent PublicBooking data loss', () => {
    const treatSrc = read('src/pages/Treatments.tsx')
    expect(treatSrc).not.toContain("firstTreat?.tooth_number || '46'")
    expect(treatSrc).not.toContain("p?.file_number ? toPersianDigits(p.file_number) : '۱'")

    const insSrc = read('src/pages/Insurance.tsx')
    expect(insSrc).not.toContain('DAN-984210')
    expect(insSrc).not.toContain('۰۰۱۸۳۷۴۶۲۱')

    const pubSrc = read('src/pages/PublicBooking.tsx')
    expect(pubSrc).toContain('id="public-booking-form"')
    expect(pubSrc).not.toContain('setSelfBookingModalOpen(true)')
  })

  it('MD-TST-G06-CAT33-0001: fixes Dashboard hero quick actions, WaitingRoomDisplay single privacy mask, and Login branding', () => {
    const dashSrc = read('src/pages/Dashboard.tsx')
    expect(dashSrc).toContain('dt-emerald-hero-card')
    expect(dashSrc).toContain('ثبت پرداخت')
    expect(dashSrc).toContain('بیمار جدید')
    expect(dashSrc).toContain('نوبت جدید')

    const wrSrc = read('src/pages/WaitingRoomDisplay.tsx')
    expect(wrSrc).toContain('patientName: callData.patientName')
    expect(wrSrc).toContain('aria-live="assertive"')

    const loginSrc = read('src/pages/Login.tsx')
    expect(loginSrc).not.toContain('Obsidian & Ivory Clinical OS')
    expect(loginSrc).not.toContain('>minadent-audit<')

    const billingSrc = read('src/pages/Billing.tsx')
    expect(billingSrc).toContain('BoltSaftehTab')
    expect(billingSrc).toContain('dt-top-accent-amber')
    expect(billingSrc).toContain('dt-top-accent-green')

    const saftehSrc = read('src/components/BoltSaftehTab.tsx')
    expect(saftehSrc).toContain('dt-top-accent-indigo')
    expect(saftehSrc).toContain('سفته‌های در جریان')

    const implantsSrc = read('src/pages/Implants.tsx')
    expect(implantsSrc).toContain('data-testid="implant-7-stepper"')

    const layoutSrc = read('src/components/Layout.tsx')
    expect(layoutSrc).toContain('minadent-open-more-drawer')
  })

  it('MD-TST-G06-CAT34-0002: enforces zero 390px Qbank dock overflow, button inline-flex/contrast, PatientDetail Safteh & 7-stepper, mobile quadrant arch', () => {
    const cssSrc = read('src/styles/deep-teal-glass.css')
    expect(cssSrc).toContain('width: 44px;')
    expect(cssSrc).toContain(":not([class*='bg-primary-'])")

    const uiSrc = read('src/components/ui.tsx')
    expect(uiSrc).toContain('inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-button')

    const pdSrc = read('src/pages/PatientDetail.tsx')
    expect(pdSrc).toContain("id: 'safteh'")
    expect(pdSrc).toContain('scopedPatientId={patient.id}')
    const implantsTabSrc = read('src/components/patient-detail/PatientImplantsTab.tsx')
    expect(implantsTabSrc).toContain('data-testid="patient-implant-7stepper"')
    expect(pdSrc).toContain('[unicode-bidi:isolate]')

    const archSrc = read('src/components/ToothArchSelect.tsx')
    expect(archSrc).toContain('فک بالا — راست بیمار')
    expect(archSrc).toContain('فک بالا — چپ بیمار')
  })
})
