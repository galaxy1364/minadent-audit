import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 9 — Reference Tabs, Lab Arrived Status Fix & Hero Compactness', () => {
  it('MD-TST-G15-0001: PatientDetail lab tab handles arrived/ready/in_try_in and offers one-tap deliver button', () => {
    const src = read('src/components/patient-detail/PatientLabOrdersTab.tsx')
    expect(src).toContain("status === 'arrived' || status === 'ready'")
    expect(src).toContain("badgeText: 'دریافت‌شده'")
    expect(src).toContain("badgeText: 'تحویل بیمار'")
    expect(src).toContain("status === 'in_try_in'")
    expect(src).toContain('data-testid="patient-lab-deliver-btn"')
    expect(src).toContain('رنگ: {o.shade}')
    expect(src).toContain('موعد: {toJalaliStringPretty(o.deadline)}')
  })

  it('MD-TST-G15-0002: PatientDetail implant tab shows stage badge, dimensions, and remaining balance', () => {
    const src = read('src/components/patient-detail/PatientImplantsTab.tsx')
    expect(src).toContain('data-testid="patient-implant-stage-badge"')
    expect(src).toContain("surgery_completed: 'جراحی انجام‌شده'")
    expect(src).toContain("surgery_done: 'جراحی انجام شد'")
    expect(src).toContain('data-testid="patient-implant-remaining"')
    expect(src).toContain('`${c.diameter}×${c.length}`')
    expect(src).toContain('data-testid="patient-implant-7stepper"')
  })

  it('MD-TST-G15-0003: Dashboard hero renders inline revenue unit and compact desktop action row', () => {
    const dash = read('src/pages/Dashboard.tsx')
    expect(dash).toContain('flex items-baseline gap-1.5 min-h-[2.25rem]')
    expect(dash).toContain('sm:max-w-[540px]')
  })

  it('MD-TST-G15-0004: Reminders create modal submit button matches red accentColor', () => {
    const rem = read('src/pages/Reminders.tsx')
    expect(rem).toContain('accentColor="#ef4444"')
    expect(rem).toContain('!bg-rose-500 hover:!bg-rose-600')
  })
})
