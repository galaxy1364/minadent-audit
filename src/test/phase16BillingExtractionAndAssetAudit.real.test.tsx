import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { BillingBalancesTab } from '../components/billing/BillingBalancesTab'

function walkPublicImages(dir: string): number {
  let bytes = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      bytes += walkPublicImages(full)
    } else if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(entry.name)) {
      bytes += fs.statSync(full).size
    }
  }
  return bytes
}

describe('Phase 16 — BillingBalancesTab Extraction (DEF-007) & DS-I02 Asset Budget', () => {
  it('renders empty debtor and creditor states cleanly in SSR', () => {
    const emptyDebtors = renderToStaticMarkup(
      <BillingBalancesTab
        balanceFilter="debtors"
        onFilterChange={() => {}}
        patientBalanceList={[]}
        patientCreditList={[]}
        patientBalancesMap={new Map()}
        outstandingBalance={0}
        clinicTotalCredit={0}
        getPatientName={() => ''}
        getPatientFileNumber={() => undefined}
        onSelectPatient={() => {}}
      />
    )
    expect(emptyDebtors).toContain('مطالبات معوقی وجود ندارد')

    const emptyCreditors = renderToStaticMarkup(
      <BillingBalancesTab
        balanceFilter="creditors"
        onFilterChange={() => {}}
        patientBalanceList={[]}
        patientCreditList={[]}
        patientBalancesMap={new Map()}
        outstandingBalance={0}
        clinicTotalCredit={0}
        getPatientName={() => ''}
        getPatientFileNumber={() => undefined}
        onSelectPatient={() => {}}
      />
    )
    expect(emptyCreditors).toContain('بیمار بستانکاری وجود ندارد')
  })

  it('renders populated debtor and creditor rows with Persian digits and file badge', () => {
    const map = new Map([
      ['p-debt', { balance: 1_500_000, paid: 500_000, totalCost: 2_000_000 }],
      ['p-cred', { balance: -300_000, paid: 1_300_000, totalCost: 1_000_000 }],
    ])

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BillingBalancesTab
          balanceFilter="all"
          onFilterChange={() => {}}
          patientBalanceList={[{ patientId: 'p-debt', balance: 1_500_000 }]}
          patientCreditList={[{ patientId: 'p-cred', balance: -300_000 }]}
          patientBalancesMap={map}
          outstandingBalance={1_500_000}
          clinicTotalCredit={300_000}
          getPatientName={(id) => (id === 'p-debt' ? 'علی رضایی' : 'سارا احمدی')}
          getPatientFileNumber={(id) => (id === 'p-debt' ? '1024' : '1025')}
          onSelectPatient={() => {}}
        />
      </MemoryRouter>
    )

    expect(html).toContain('data-testid="billing-balances-tab"')
    expect(html).toContain('علی رضایی')
    expect(html).toContain('سارا احمدی')
    expect(html).toContain('اعتبار (پیش‌پرداخت / اضافه‌پرداخت)')
    expect(html).toContain('کلیک برای ثبت پرداخت یا تسویه فوری')
    expect(html).toContain('۱۰۲۴')
  })

  it('keeps public/ image assets under 2 MB with zero unused aistudio screenshots (DS-I02)', () => {
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/assets/aistudio'))).toBe(false)
    const totalImageBytes = walkPublicImages(path.resolve(process.cwd(), 'public'))
    expect(totalImageBytes).toBeLessThanOrEqual(2 * 1024 * 1024)
  })
})
