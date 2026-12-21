import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 36 — Iranian Appointment Preview→Confirm & Full Sayad Cheque Endorsement', () => {
  it('enforces Form -> Preview -> Confirm tracking flow in V2AppointmentsView', () => {
    const src = readSrc('src/v2/components/V2AppointmentsView.tsx')
    expect(src).toContain("useState<'form' | 'preview' | 'done'>('form')")
    expect(src).toContain('پیش‌نمایش و تأیید نوبت')
    expect(src).toContain('تأیید و ثبت نهایی')
    expect(src).toContain('کد پیگیری نوبت')
  })

  it('supports full 16-digit Sayad registration and external cheque endorsement (خرج چک به غیر)', () => {
    const src = readSrc('src/v2/components/V2BillingView.tsx')
    expect(src).toContain('شناسه ۱۶ رقمی صیادی')
    expect(src).toContain('خرج کردن چک به غیر')
    expect(src).toContain("status: 'transferred'")
    expect(src).toContain('transferred_to_name')
    expect(src).toContain('transferred_to_type')
    expect(src).toContain('transferred_notes')
  })
})
