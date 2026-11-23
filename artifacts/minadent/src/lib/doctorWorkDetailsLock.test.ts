import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const billingPath = path.resolve(process.cwd(), 'src/pages/Billing.tsx')

describe('Owner Dual-Ledger Lock: Doctor Shares Tab is Pure Work-Only with Itemized Work Details', () => {
  it('renders expandable itemized work details (completed treatments & lab deductions) inside each doctor card', () => {
    const src = fs.readFileSync(billingPath, 'utf8')
    const start = src.indexOf('const renderDoctorShareTab = () => {')
    const end = src.indexOf('// Render: Modals', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)

    const section = src.slice(start, end)
    expect(section).toContain('جزئیات کارکرد پزشک')
    expect(section).toContain('doctor-work-details-toggle-')
    expect(section).toContain('doctor-work-details-panel-')
    expect(section).toContain("t.status === 'completed'")
  })

  it('never mixes clinic receivables, patient payments, installments, or cheques into doctor share calculation', () => {
    const src = fs.readFileSync(billingPath, 'utf8')
    const start = src.indexOf('const renderDoctorShareTab = () => {')
    const end = src.indexOf('// Render: Modals', start)
    const section = src.slice(start, end)
    const codeOnly = section.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')

    // Must not read payments, cheques, installments, or paymentPlans arrays in doctor share computation
    expect(codeOnly).not.toMatch(/\bpayments\b/)
    expect(codeOnly).not.toMatch(/\bcheques\b/)
    expect(codeOnly).not.toMatch(/\binstallments\b/)
    expect(codeOnly).not.toMatch(/\bpaymentPlans\b/)
  })
})
