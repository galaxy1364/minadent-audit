// Phase 70: Operations suite (Staff, Reports, Calendar, Laboratory, Implants, PersonalFinance)
// Ultra-compact Dentify Pro headers + 4 tinted metric capsules, visible on mobile.
import { describe, it, expect } from 'vitest'
import staffCode from '../pages/Staff.tsx?raw'
import reportsCode from '../pages/Reports.tsx?raw'
import calendarCode from '../pages/Calendar.tsx?raw'
import labCode from '../pages/Laboratory.tsx?raw'
import implantsCode from '../pages/Implants.tsx?raw'
import financeCode from '../pages/PersonalFinance.tsx?raw'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES, RELEASE_NOTES } from './appVersion'

function capsuleBlock(code: string, testId: string): string {
  const i = code.indexOf(`data-testid="${testId}"`)
  expect(i, `${testId} missing`).toBeGreaterThan(-1)
  return code.slice(i, i + 4000)
}

describe('Phase 70: Operations Suite Quick Stats Contract', () => {
  it('1. registers version >= 3.8.75 and Loop 70', () => {
    expect(APP_VERSION).toMatch(/^3\.8\.(7[5-9]|[8-9]\d|\d{3,})$/)
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-70')
    expect(RELEASE_NOTES).toContain('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-70')
  })

  it.each([
    ['Staff', staffCode, 'staff-quick-stats'],
    ['Reports', reportsCode, 'reports-quick-stats'],
    ['Calendar', calendarCode, 'calendar-quick-stats'],
    ['Laboratory', labCode, 'lab-quick-stats'],
    ['Implants', implantsCode, 'implants-quick-stats'],
    ['PersonalFinance', financeCode, 'personal-finance-quick-stats'],
  ])('2. %s exposes 4 capsules in a 2-column mobile grid', (_name, code, id) => {
    const block = capsuleBlock(code, id)
    expect(block).toMatch(/grid-cols-2/)
    const opening = block.slice(0, 300)
    expect(opening).not.toContain('hidden sm:')
  })

  it('3. converted heroes use the ultra-compact header scale', () => {
    for (const code of [staffCode, reportsCode, calendarCode, financeCode]) {
      expect(code).toMatch(/rounded-2xl p-3\.5 sm:p-4/)
    }
  })
})

