import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')
}

describe('Phase 25 — P1 SMS Pure Persian Copy, Patient Lifecycle Badges & Concise Reminder Chip', () => {
  it('removes Finglish delivery terminology from SMS.tsx', () => {
    const sms = readSrc('src/pages/SMS.tsx')
    expect(sms).not.toContain('دلیوری')
    expect(sms).not.toContain('در صف دکل')
    expect(sms).not.toContain('تحویل داده شده')
    expect(sms).toContain('نرخ تحویل')
    expect(sms).toContain('تحویل‌شده')
  })

  it('shows calm 1-word جدید / جاری lifecycle chips on MobilePatientsDemo without cluttering completed patients', () => {
    const patients = readSrc('src/components/MobilePatientsDemo.tsx')
    expect(patients).toContain('data-testid="patient-lifecycle-badge"')
    expect(patients).toContain('hasOpenTreatment')
    expect(patients).toContain('جدید')
    expect(patients).toContain('جاری')
  })

  it('shortens Reminders.tsx all chip label to همه', () => {
    const reminders = readSrc('src/pages/Reminders.tsx')
    expect(reminders).not.toContain("label: 'همه یادآوری‌ها'")
    expect(reminders).toContain("{ key: 'all', label: 'همه'")
  })
})
