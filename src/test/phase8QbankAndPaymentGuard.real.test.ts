import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { canRecordDoctorPerformance, canRecordUnlinkedPayment } from '../lib/permissions'
import { validateCanonicalPayment } from '../lib/unifiedPayment'

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 8 — Role-Gated Doctor Performance Payment, Double-Payment Guard & Qbank Dock/Dashboard', () => {
  it('MD-TST-G08-RBAC-0001: allows clinical/front-desk roles to record doctor performance, restricts unlinked payments to manager/owner', () => {
    for (const role of ['owner', 'manager', 'doctor', 'receptionist', 'assistant', 'hygienist']) {
      expect(canRecordDoctorPerformance(role), `performance for ${role}`).toBe(true)
    }
    for (const role of ['cleaner', 'security', 'other']) {
      expect(canRecordDoctorPerformance(role), `performance denied for ${role}`).toBe(false)
    }

    expect(canRecordUnlinkedPayment('owner')).toBe(true)
    expect(canRecordUnlinkedPayment('manager')).toBe(true)
    for (const role of ['doctor', 'receptionist', 'assistant', 'hygienist', 'accountant', 'other']) {
      expect(canRecordUnlinkedPayment(role), `unlinked denied for ${role}`).toBe(false)
    }
  })

  it('MD-TST-G08-PAY-0002: validateCanonicalPayment blocks unlinked and overpaid entries for non-managers while allowing manager override', () => {
    const base = {
      patient_id: 'p-1',
      doctor_id: 'd-1',
      tooth_number: '16',
      payment_date: '2026-12-18',
      amount: 1500000,
      payment_method: 'pos',
    }

    const blockedUnlinked = validateCanonicalPayment({
      ...base,
      hasLinkedPerformance: false,
      allowUnlinkedOverride: false,
    })
    expect(blockedUnlinked.ok).toBe(false)

    const allowedManagerDeposit = validateCanonicalPayment({
      ...base,
      hasLinkedPerformance: false,
      allowUnlinkedOverride: true,
    })
    expect(allowedManagerDeposit.ok).toBe(true)

    const blockedOverpay = validateCanonicalPayment({
      ...base,
      amount: 2500000,
      hasLinkedPerformance: true,
      linkedPerformanceRemaining: 1000000,
      allowUnlinkedOverride: false,
    })
    expect(blockedOverpay.ok).toBe(false)

    const allowedManagerOverpay = validateCanonicalPayment({
      ...base,
      amount: 2500000,
      hasLinkedPerformance: true,
      linkedPerformanceRemaining: 1000000,
      allowUnlinkedOverride: true,
    })
    expect(allowedManagerOverpay.ok).toBe(true)
  })

  it('MD-TST-G08-UI-0003: enforces double-submit lock, duplicate confirmation checkbox, Qbank labeled 5-item dock, and zero-scroll Dashboard icon grid', () => {
    const payModal = read('src/components/DentifyProPaymentModal.tsx')
    expect(payModal).toContain('submittingRef')
    expect(payModal).toContain('duplicateConfirmed')
    expect(payModal).toContain('payment-performance-guard')
    expect(payModal).toContain('canRecordUnlinkedPayment')

    const layout = read('src/components/Layout.tsx')
    expect(layout).toContain('data-testid="qbank-bottom-dock"')
    expect(layout).toContain('data-testid="qbank-dock-more-btn"')
    expect(layout).toContain('grid-cols-5')

    const css = read('src/styles/deep-teal-glass.css')
    expect(css).toMatch(/\.dock-label\s*\{[^}]*opacity:\s*1/)

    const dash = read('src/pages/Dashboard.tsx')
    expect(dash).toContain('data-testid="qbank-dashboard-icon-grid"')
    expect(dash).toContain('grid-cols-4 lg:grid-cols-8')
    expect(dash).toContain('مطالبات باز بیماران')

    const finOverview = read('src/components/PatientFinanceOverview.tsx')
    expect(finOverview).toContain('بیعانه / پیش‌پرداخت (بدون کار ثبت‌شده)')
    expect(finOverview).toContain('PalmerToothBadge')
  })
})
