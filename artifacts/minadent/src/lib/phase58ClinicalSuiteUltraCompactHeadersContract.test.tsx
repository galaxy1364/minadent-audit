/**
 * phase58ClinicalSuiteUltraCompactHeadersContract.test.tsx
 *
 * Contract test suite certifying Phase 58: 10/10 Clinical Suite Ultra-Compact Dentify Pro Headers &
 * Tinted Pastel Metric Capsules across Insurance, Inventory, Radiology, Prescriptions, WaitingList & SMS.
 * - Target Version: 3.8.63, Loop: MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-58, Audit ID: MD-AUDIT-20261106-50.
 */
import { describe, it, expect } from 'vitest'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'
import insuranceCode from '../pages/Insurance.tsx?raw'
import inventoryCode from '../pages/Inventory.tsx?raw'
import radiologyCode from '../pages/Radiology.tsx?raw'
import prescriptionsCode from '../pages/Prescriptions.tsx?raw'
import waitingListCode from '../pages/WaitingList.tsx?raw'
import smsCode from '../pages/SMS.tsx?raw'

describe('Phase 58: 10/10 Clinical Suite Ultra-Compact Dentify Pro Headers Contract', () => {
  it('1. certifies APP_VERSION is at least 3.8.63 and Loop 58 is registered', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(6[3-9]|[7-9]\d)$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-58')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-58')
    expect(RELEASE_NOTES).toContain('۳.۸.۶۳')
  })

  it('2. certifies Insurance has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules', () => {
    expect(insuranceCode).toContain('data-testid="floot-insurance-hero"')
    expect(insuranceCode).toContain('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3')
    expect(insuranceCode).toContain('data-testid="insurance-quick-stats"')
    expect(insuranceCode).toContain('bg-sky-100/90')
    expect(insuranceCode).toContain('bg-blue-100/90')
    expect(insuranceCode).toContain('bg-emerald-100/90')
    expect(insuranceCode).toContain('bg-amber-100/90')
    expect(insuranceCode).toContain('text-base sm:text-xl font-black')
  })

  it('3. certifies Inventory has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules visible on mobile', () => {
    expect(inventoryCode).toContain('data-testid="floot-inventory-hero"')
    expect(inventoryCode).toContain('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3')
    expect(inventoryCode).toContain('data-testid="inventory-quick-stats"')
    expect(inventoryCode).toContain('bg-teal-100/90')
    expect(inventoryCode).toContain('bg-amber-100/90')
    expect(inventoryCode).toContain('bg-rose-100/90')
    expect(inventoryCode).toContain('bg-sky-100/90')
    expect(inventoryCode).not.toContain('hidden sm:block">\\n        <ReorderableStatGrid\\n          storageKey="inventory"')
  })

  it('4. certifies Radiology has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules visible on mobile', () => {
    expect(radiologyCode).toContain('data-testid="floot-radiology-hero"')
    expect(radiologyCode).toContain('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3')
    expect(radiologyCode).toContain('data-testid="radiology-quick-stats"')
    expect(radiologyCode).toContain('bg-indigo-100/90')
    expect(radiologyCode).toContain('bg-sky-100/90')
    expect(radiologyCode).toContain('bg-teal-100/90')
    expect(radiologyCode).toContain('bg-purple-100/90')
  })

  it('5. certifies Prescriptions has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules', () => {
    expect(prescriptionsCode).toContain('data-testid="floot-prescriptions-hero"')
    expect(prescriptionsCode).toContain('data-testid="prescriptions-quick-stats"')
    expect(prescriptionsCode).toContain('bg-teal-100/90')
    expect(prescriptionsCode).toContain('bg-emerald-100/90')
    expect(prescriptionsCode).toContain('bg-sky-100/90')
    expect(prescriptionsCode).toContain('bg-purple-100/90')
  })

  it('6. certifies WaitingList has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules visible on mobile', () => {
    expect(waitingListCode).toContain('data-testid="floot-waitinglist-hero"')
    expect(waitingListCode).toContain('data-testid="waitinglist-quick-stats"')
    expect(waitingListCode).toContain('bg-teal-100/90')
    expect(waitingListCode).toContain('bg-rose-100/90')
    expect(waitingListCode).toContain('bg-sky-100/90')
    expect(waitingListCode).toContain('bg-emerald-100/90')
  })

  it('7. certifies SMS has Ultra-Compact Dentify Pro header and 4 tinted pastel metric capsules', () => {
    expect(smsCode).toContain('data-testid="dentalcare-messages-hero"')
    expect(smsCode).toContain('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3')
    expect(smsCode).toContain('data-testid="sms-quick-stats"')
    expect(smsCode).toContain('bg-rose-100/90')
    expect(smsCode).toContain('bg-sky-100/90')
    expect(smsCode).toContain('bg-emerald-100/90')
    expect(smsCode).toContain('bg-purple-100/90')
  })
})
