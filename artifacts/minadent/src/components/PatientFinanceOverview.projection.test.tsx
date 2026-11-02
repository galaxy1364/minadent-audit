import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PatientFinanceOverview } from './PatientFinanceOverview'
vi.mock('./PatientDebtBar', () => ({
  PatientDebtBar: ({ balance }: { balance: { balance: number } }) => (
    <output aria-label="projected balance">{balance.balance}</output>
  ),
}))
it('MD-FIN-DIR-005: displays the authorized financial projection when clinical rows are unavailable', () => {
  render(
    <PatientFinanceOverview
      patientId="p"
      patientName="Synthetic"
      payments={[]}
      treatments={[]}
      doctors={[]}
      balanceOverride={{ totalCost: 200, paid: 50, balance: 150 }}
    />
  )
  expect(screen.getByLabelText('projected balance').textContent).toBe('150')
})
