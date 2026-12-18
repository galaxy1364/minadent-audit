import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 24 — P0 Mobile Touch Targets, Responsive Grids & PatientDetail 1-Word Statuses', () => {
  it('enforces 44px touch targets in Dashboard queue tabs, PaymentModal controls, Billing cheque banners, and Staff rule editor', () => {
    const dash = readSrc('src/pages/Dashboard.tsx')
    expect(dash).toContain('min-h-[44px] rounded-lg text-xs font-bold')

    const pay = readSrc('src/components/DentifyProPaymentModal.tsx')
    expect(pay).not.toContain('min-h-[36px] text-2xs font-black text-rose-700')
    expect(pay).not.toContain('min-h-[36px] px-2.5 py-1 rounded-lg text-2xs font-bold')
    expect(pay).toContain('min-h-[44px] min-w-[44px] flex items-center justify-center text-rose-500')

    const billing = readSrc('src/pages/Billing.tsx')
    expect(billing).toContain('grid-cols-3 sm:grid-cols-5 gap-2')
    expect(billing).toContain('min-h-[44px] text-xs px-3 py-2 rounded-lg bg-teal-600')

    const staff = readSrc('src/pages/Staff.tsx')
    expect(staff).not.toContain('min-h-[38px] px-3 py-1.5 rounded-xl bg-white/95')
  })

  it('prevents mobile horizontal crushing in Reminders CRM grid and Settings weekly doctor schedule', () => {
    const reminders = readSrc('src/pages/Reminders.tsx')
    expect(reminders).toContain('grid-cols-2 sm:grid-cols-4 gap-2')

    const settings = readSrc('src/pages/Settings.tsx')
    expect(settings).toContain('flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50')
  })

  it('unifies PatientDetail.tsx status labels to concise 1-word Persian terms', () => {
    const pd = readSrc('src/pages/PatientDetail.tsx')
    expect(pd).not.toContain("label: 'برنامه‌ریزی شده'")
    expect(pd).not.toContain("label: 'در حال انجام'")
    expect(pd).not.toContain("label: 'تکمیل شده'")
    expect(pd).not.toContain("label: 'لغو شده'")
    expect(pd).toContain("{ value: 'planned', label: 'طرح'")
    expect(pd).toContain("{ value: 'in_progress', label: 'جاری'")
    expect(pd).toContain("{ value: 'completed', label: 'تکمیل'")
    expect(pd).toContain("{ value: 'cancelled', label: 'لغو'")
  })
})
